import type { CohubClient, SessionInitiator, UserSessionListItem } from "@neta-art/cohub";
import { isActiveTurnStatus } from "./chat-stream";

export type RunningSessionsSnapshot = {
  sessions: UserSessionListItem[];
  loading: boolean;
  loaded: boolean;
  error: string | null;
};

export const emptyRunningSessions: RunningSessionsSnapshot = { sessions: [], loading: false, loaded: false, error: null };

/** The last complete account scan for one initiator filter, replayed before the next scan finishes. */
export type CachedRunningSessions = {
  sessions: UserSessionListItem[];
  scannedAt: number;
};

/** Known list rows remain usable while account-wide discovery fills the older pages. */
export function runningSessionCandidates(discovered: UserSessionListItem[], known: UserSessionListItem[]): UserSessionListItem[] {
  const sessions = new Map(discovered.map((session) => [session.id, session]));
  for (const session of known) {
    const previous = sessions.get(session.id);
    if (!previous || Date.parse(session.updatedAt) > Date.parse(previous.updatedAt)) sessions.set(session.id, session);
  }
  return [...sessions.values()];
}

/** The SDK has no active-session filter; scan the authoritative user list without a recency cutoff. */
export async function loadRunningSessions(
  client: CohubClient,
  options: { initiator?: readonly SessionInitiator[]; signal: AbortSignal; onPage?: (sessions: UserSessionListItem[]) => void },
): Promise<UserSessionListItem[]> {
  const sessions = new Map<string, UserSessionListItem>();
  const cursors = new Set<string>();
  let cursor: string | undefined;
  do {
    if (options.signal.aborted) throw new Error("Running Chat discovery was cancelled.");
    const controller = new AbortController();
    const abort = () => controller.abort();
    options.signal.addEventListener("abort", abort, { once: true });
    const timeout = setTimeout(abort, 15_000);
    const requestFetch: typeof fetch = (input, init) => fetch(input, { ...init, signal: controller.signal });
    try {
      const response = await client.user.listSessions({ limit: 60, ...(cursor ? { cursor } : {}), ...(options.initiator ? { initiator: options.initiator } : {}) }, requestFetch);
      if (options.signal.aborted) throw new Error("Running Chat discovery was cancelled.");
      if (controller.signal.aborted) throw new Error("Running Chat discovery timed out. Check your connection and retry.");
      for (const session of response.sessions) {
        if (!session.id || !session.spaceId || !Number.isFinite(Date.parse(session.updatedAt)) || (session.lastMessageAt !== null && !Number.isFinite(Date.parse(session.lastMessageAt)))) {
          throw new Error("Invalid Chat record during Running discovery. Refresh Chats and retry.");
        }
        // Missing projection is not an empty result. Do not claim a complete Running list.
        if (session.activeTurn === undefined || (session.activeTurn !== null && (!session.activeTurn.id || !isActiveTurnStatus(session.activeTurn.status)))) {
          throw new Error("The server did not return valid activeTurn state. Update the Cohub server to enable account-wide Running discovery.");
        }
        const previous = sessions.get(session.id);
        if (!previous || Date.parse(previous.updatedAt) <= Date.parse(session.updatedAt)) sessions.set(session.id, session);
      }
      if (!response.pageInfo || typeof response.pageInfo.hasMore !== "boolean") {
        throw new Error("The server did not return Chat pagination information. Account-wide Running discovery cannot finish.");
      }
      const next = response.pageInfo.hasMore ? response.pageInfo.nextCursor : null;
      if (response.pageInfo.hasMore && (!next || cursors.has(next))) throw new Error("Running Chat discovery pagination did not advance. Refresh Chats and retry.");
      options.onPage?.(response.sessions);
      if (!next) break;
      cursors.add(next);
      cursor = next;
    } finally {
      clearTimeout(timeout);
      options.signal.removeEventListener("abort", abort);
    }
  } while (cursor);
  return [...sessions.values()].filter((session) => session.activeTurn !== null);
}

const MAX_CACHED_RUNNING_SESSIONS = 500;
const MAX_CACHE_AGE_MS = 30 * 24 * 60 * 60 * 1000;

/** Older rows are the most likely to have settled while the app was closed, so drop them. */
export function runningSessionsForCache(sessions: readonly UserSessionListItem[]): UserSessionListItem[] {
  return [...sessions]
    .sort((a, b) => (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0))
    .slice(0, MAX_CACHED_RUNNING_SESSIONS);
}

export function parseCachedRunningSessions(value: string | null, scannedAt: number, now = Date.now()): CachedRunningSessions | null {
  if (scannedAt <= 0 || now - scannedAt > MAX_CACHE_AGE_MS) return null;
  let parsed: unknown;
  try {
    parsed = value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
  if (!Array.isArray(parsed)) return null;
  // A stale row only means a settled Chat can show briefly until the background scan reconciles it.
  const sessions = parsed.filter((session): session is UserSessionListItem => Boolean(session && typeof session === "object" && typeof (session as UserSessionListItem).id === "string" && typeof (session as UserSessionListItem).spaceId === "string" && Number.isFinite(Date.parse((session as UserSessionListItem).updatedAt)) && (session as UserSessionListItem).activeTurn !== undefined));
  return { sessions, scannedAt };
}

/** Newer server rows win; cached rows only fill scans that have not finished yet. */
export function reconcileRunningSessions(current: readonly UserSessionListItem[], cached: readonly UserSessionListItem[]): UserSessionListItem[] {
  const merged = new Map(cached.map((session) => [session.id, session]));
  for (const session of current) {
    const previous = merged.get(session.id);
    merged.set(session.id, previous && Date.parse(previous.updatedAt) > Date.parse(session.updatedAt) ? previous : session);
  }
  return [...merged.values()].filter((session) => session.activeTurn !== null);
}
