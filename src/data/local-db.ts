import { openDatabaseAsync, type SQLiteDatabase } from "expo-sqlite";
import type { MessageRecord, SessionListFork, SessionTurnRecord, SpaceRecord, UserSessionListItem } from "@neta-art/cohub";
import { turnSequenceForMessage } from "./session-history";
import type { SessionSeenEntry, SessionSeenState } from "./chat-read-state";

export type CachedHome = {
  spaces: SpaceRecord[];
  sessions: UserSessionListItem[];
  forks: SessionListFork[];
};

export type ComposerDraftScope =
  | { kind: "new" }
  | { kind: "session"; sessionId: string };

const COMPOSER_DRAFT_TTL_MS = 30 * 24 * 60 * 60 * 1000;

function composerDraftKey(spaceId: string, scope: ComposerDraftScope) {
  return JSON.stringify([spaceId, scope.kind, scope.kind === "session" ? scope.sessionId : null]);
}

let databasePromise: Promise<SQLiteDatabase> | null = null;

function database(): Promise<SQLiteDatabase> {
  databasePromise ??= initializeDatabase();
  return databasePromise;
}

async function initializeDatabase(): Promise<SQLiteDatabase> {
  const db = await openDatabaseAsync("cohub-mobile.db");
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    DROP TABLE IF EXISTS config_theme_cache;
    CREATE TABLE IF NOT EXISTS space_list_cache (
      user_key TEXT PRIMARY KEY NOT NULL,
      payload TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS bot_list_cache (
      user_key TEXT NOT NULL,
      space_id TEXT NOT NULL,
      payload TEXT NOT NULL,
      PRIMARY KEY (user_key, space_id)
    );
    CREATE TABLE IF NOT EXISTS running_session_cache (
      user_key TEXT NOT NULL,
      source TEXT NOT NULL,
      payload TEXT NOT NULL,
      scanned_at INTEGER NOT NULL,
      PRIMARY KEY (user_key, source)
    );
    CREATE TABLE IF NOT EXISTS space_visits (
      user_key TEXT NOT NULL,
      space_id TEXT NOT NULL,
      timestamp INTEGER NOT NULL,
      PRIMARY KEY (user_key, space_id)
    );
    CREATE TABLE IF NOT EXISTS spaces (
      user_key TEXT NOT NULL,
      space_id TEXT NOT NULL,
      payload TEXT NOT NULL,
      updated_at INTEGER NOT NULL,
      PRIMARY KEY (user_key, space_id)
    );
    CREATE TABLE IF NOT EXISTS sessions (
      user_key TEXT NOT NULL,
      session_id TEXT NOT NULL,
      space_id TEXT NOT NULL,
      payload TEXT NOT NULL,
      updated_at INTEGER NOT NULL,
      PRIMARY KEY (user_key, session_id)
    );
    CREATE TABLE IF NOT EXISTS session_forks (
      user_key TEXT NOT NULL,
      child_session_id TEXT NOT NULL,
      payload TEXT NOT NULL,
      updated_at INTEGER NOT NULL,
      PRIMARY KEY (user_key, child_session_id)
    );
    CREATE TABLE IF NOT EXISTS messages (
      user_key TEXT NOT NULL,
      session_id TEXT NOT NULL,
      message_id TEXT NOT NULL,
      sequence INTEGER NOT NULL,
      payload TEXT NOT NULL,
      updated_at INTEGER NOT NULL,
      PRIMARY KEY (user_key, session_id, message_id)
    );
    CREATE INDEX IF NOT EXISTS messages_session_sequence
      ON messages (user_key, session_id, sequence);
    CREATE TABLE IF NOT EXISTS turns (
      user_key TEXT NOT NULL,
      session_id TEXT NOT NULL,
      sequence INTEGER NOT NULL,
      payload TEXT NOT NULL,
      updated_at INTEGER NOT NULL,
      PRIMARY KEY (user_key, session_id, sequence)
    );
    CREATE TABLE IF NOT EXISTS session_read_state (
      user_key TEXT NOT NULL,
      session_id TEXT NOT NULL,
      sequence INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      PRIMARY KEY (user_key, session_id)
    );
    CREATE TABLE IF NOT EXISTS session_seen (
      user_key TEXT NOT NULL,
      session_id TEXT NOT NULL,
      message_id TEXT,
      seen_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      PRIMARY KEY (user_key, session_id)
    );
    CREATE TABLE IF NOT EXISTS session_seen_baseline (
      user_key TEXT PRIMARY KEY NOT NULL,
      baseline INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS composer_drafts (
      user_key TEXT NOT NULL,
      draft_key TEXT NOT NULL,
      text TEXT NOT NULL,
      updated_at INTEGER NOT NULL,
      PRIMARY KEY (user_key, draft_key)
    );
    CREATE TABLE IF NOT EXISTS inbox_cache (
      user_key TEXT NOT NULL,
      scope TEXT NOT NULL,
      payload TEXT NOT NULL,
      PRIMARY KEY (user_key, scope)
    );
    CREATE TABLE IF NOT EXISTS debug_sessions (
      session_id TEXT PRIMARY KEY NOT NULL,
      started_at TEXT NOT NULL,
      updated_at INTEGER NOT NULL,
      closed_at TEXT,
      uploaded_at TEXT
    );
    CREATE TABLE IF NOT EXISTS debug_events (
      session_id TEXT NOT NULL,
      sequence INTEGER NOT NULL,
      timestamp TEXT NOT NULL,
      name TEXT NOT NULL,
      payload TEXT NOT NULL,
      PRIMARY KEY (session_id, sequence)
    );
    CREATE INDEX IF NOT EXISTS debug_events_session_time
      ON debug_events (session_id, timestamp);
  `);
  // v0 rows sort by per-step sequence and would keep outranking newer Turns; v1 sorts by timeline.
  const version = await db.getFirstAsync<{ user_version: number }>("PRAGMA user_version");
  if ((version?.user_version ?? 0) < 1) await db.execAsync("DELETE FROM messages; PRAGMA user_version = 1;");
  return db;
}

let transactionTail: Promise<void> = Promise.resolve();

/**
 * Transactions share the one connection, so a BEGIN while another is open fails, and that caller's
 * ROLLBACK then ends the other's transaction mid-write. They run one at a time instead.
 */
function writeTransaction(db: SQLiteDatabase, task: () => Promise<void>): Promise<void> {
  const run = transactionTail.then(() => db.withTransactionAsync(task));
  transactionTail = run.catch(() => undefined);
  return run;
}

function parse<T>(value: string): T | null {
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}

export async function hydrateHome(userKey: string): Promise<CachedHome> {
  const db = await database();
  const [spaceRows, sessionRows, forkRows] = await Promise.all([
    db.getAllAsync<{ payload: string }>(
      "SELECT payload FROM spaces WHERE user_key = ? ORDER BY updated_at DESC",
      userKey,
    ),
    db.getAllAsync<{ payload: string }>(
      "SELECT payload FROM sessions WHERE user_key = ? ORDER BY updated_at DESC",
      userKey,
    ),
    db.getAllAsync<{ payload: string }>("SELECT payload FROM session_forks WHERE user_key = ?", userKey),
  ]);
  return {
    spaces: spaceRows.flatMap((row) => {
      const value = parse<SpaceRecord>(row.payload);
      return value ? [value] : [];
    }),
    sessions: sessionRows.flatMap((row) => {
      const value = parse<UserSessionListItem>(row.payload);
      return value ? [value] : [];
    }),
    forks: forkRows.flatMap((row) => {
      const value = parse<SessionListFork>(row.payload);
      return value ? [value] : [];
    }),
  };
}

async function writeSpaces(db: SQLiteDatabase, userKey: string, spaces: readonly SpaceRecord[], now: number) {
  if (spaces.length === 0) return;
  const statement = await db.prepareAsync(
    `INSERT OR REPLACE INTO spaces (user_key, space_id, payload, updated_at) VALUES (?, ?, ?, ?)`,
  );
  try {
    for (const space of spaces) {
      await statement.executeAsync(userKey, space.id, JSON.stringify(space), now);
    }
  } finally {
    await statement.finalizeAsync();
  }
}

async function writeSessions(db: SQLiteDatabase, userKey: string, sessions: readonly UserSessionListItem[], now: number) {
  if (sessions.length === 0) return;
  const statement = await db.prepareAsync(
    `INSERT OR REPLACE INTO sessions (user_key, session_id, space_id, payload, updated_at) VALUES (?, ?, ?, ?, ?)`,
  );
  try {
    for (const session of sessions) {
      await statement.executeAsync(userKey, session.id, session.spaceId, JSON.stringify(session), now);
    }
  } finally {
    await statement.finalizeAsync();
  }
}

async function writeSessionForks(db: SQLiteDatabase, userKey: string, forks: readonly SessionListFork[], now: number) {
  if (forks.length === 0) return;
  const statement = await db.prepareAsync(
    `INSERT OR REPLACE INTO session_forks (user_key, child_session_id, payload, updated_at) VALUES (?, ?, ?, ?)`,
  );
  try {
    for (const fork of forks) {
      await statement.executeAsync(userKey, fork.childSessionId, JSON.stringify(fork), now);
    }
  } finally {
    await statement.finalizeAsync();
  }
}

export async function saveHome(userKey: string, home: CachedHome) {
  const db = await database();
  const now = Date.now();
  await writeTransaction(db, async () => {
    await writeSpaces(db, userKey, home.spaces, now);
    await writeSessions(db, userKey, home.sessions, now);
    await writeSessionForks(db, userKey, home.forks, now);
  });
}

/** Persist individual Spaces without rewriting the rest of the home cache. */
export async function saveSpaces(userKey: string, spaces: readonly SpaceRecord[]) {
  if (spaces.length === 0) return;
  const db = await database();
  const now = Date.now();
  await writeTransaction(db, () => writeSpaces(db, userKey, spaces, now));
}

/** Persist individual Chats without rewriting the rest of the home cache. */
export async function saveSessions(userKey: string, sessions: readonly UserSessionListItem[], forks: readonly SessionListFork[] = []) {
  if (sessions.length === 0 && forks.length === 0) return;
  const db = await database();
  const now = Date.now();
  await writeTransaction(db, async () => {
    await writeSessions(db, userKey, sessions, now);
    await writeSessionForks(db, userKey, forks, now);
  });
}

/** Drop cached chat rows last written before the cutoff (cache retention). */
export async function pruneUserCache(userKey: string, cutoff: number) {
  const db = await database();
  await writeTransaction(db, async () => {
    await db.runAsync("DELETE FROM messages WHERE user_key = ? AND updated_at < ?", userKey, cutoff);
    await db.runAsync("DELETE FROM turns WHERE user_key = ? AND updated_at < ?", userKey, cutoff);
    await db.runAsync("DELETE FROM sessions WHERE user_key = ? AND updated_at < ?", userKey, cutoff);
    await db.runAsync("DELETE FROM session_forks WHERE user_key = ? AND updated_at < ?", userKey, cutoff);
    await db.runAsync("DELETE FROM session_read_state WHERE user_key = ? AND updated_at < ?", userKey, cutoff);
    // Chats whose seen row is pruned fall back to the baseline, so it moves up to keep them read.
    await db.runAsync("DELETE FROM session_seen WHERE user_key = ? AND updated_at < ?", userKey, cutoff);
    await db.runAsync("UPDATE session_seen_baseline SET baseline = MAX(baseline, ?) WHERE user_key = ?", cutoff, userKey);
  });
}

/** Covers the first server page (30 Turns), so landing it never prepends rows above an opened tail. */
export const MESSAGE_CACHE_LIMIT = 60;

export async function loadMessages(userKey: string, sessionId: string) {
  const db = await database();
  const rows = await db.getAllAsync<{ payload: string }>(
    "SELECT payload FROM messages WHERE user_key = ? AND session_id = ? ORDER BY sequence DESC LIMIT ?",
    userKey,
    sessionId,
    MESSAGE_CACHE_LIMIT,
  );
  // Query newest-first so the limit keeps the tail, then restore ascending order for rendering.
  rows.reverse();
  return rows.flatMap((row) => {
    const value = parse<MessageRecord>(row.payload);
    return value ? [value] : [];
  });
}

/** One row per Turn and role, in timeline order; a record's own sequence counts every agent step. */
function cachedMessageRow(message: MessageRecord) {
  const turnId = message.meta?.turnId;
  const turnSequence = turnSequenceForMessage(message);
  return {
    key: typeof turnId === "string" ? `${turnId}:${message.role}` : message.id,
    order: turnSequence === null ? message.sequence : turnSequence * 2 - (message.role === "user" ? 1 : 0),
  };
}

export async function saveMessages(userKey: string, sessionId: string, messages: MessageRecord[]) {
  const db = await database();
  const now = Date.now();
  await writeTransaction(db, async () => {
    if (messages.length === 0) return;
    const statement = await db.prepareAsync(
      `INSERT OR REPLACE INTO messages (user_key, session_id, message_id, sequence, payload, updated_at) VALUES (?, ?, ?, ?, ?, ?)`,
    );
    try {
      for (const message of messages) {
        // Agent steps belong to the execution trace. Unaccepted sends, queued follow-ups included, are
        // kept so a cold start can settle them into failed sends instead of losing them.
        if (message.meta?.messageKind === "assistant_intermediate") continue;
        const meta = message.meta ? { ...message.meta } : null;
        if (meta) delete meta._mobileLive;
        const persistable = { ...message, meta };
        const row = cachedMessageRow(message);
        await statement.executeAsync(userKey, sessionId, row.key, row.order, JSON.stringify(persistable), now);
      }
    } finally {
      await statement.finalizeAsync();
    }
  });
}

/** Only for local rows (unaccepted sends), whose cache key is the message id. */
export async function deleteMessages(userKey: string, sessionId: string, messageIds: readonly string[]) {
  const db = await database();
  for (const messageId of messageIds) {
    await db.runAsync("DELETE FROM messages WHERE user_key = ? AND session_id = ? AND message_id = ?", userKey, sessionId, messageId);
  }
}

/**
 * The newest Turns of a Chat whose page reads only what came after them (a Bot's page). The view is built
 * from Turns, so the Turns are what restores it; cached messages alone only stand in until a page lands.
 * One unbroken run is kept, so the next open continues from its newest Turn.
 */
export async function saveTurns(userKey: string, sessionId: string, turns: readonly SessionTurnRecord[]) {
  const kept = turns.slice(-MESSAGE_CACHE_LIMIT);
  const first = kept[0];
  const last = kept.at(-1);
  if (!first || !last) return;
  const db = await database();
  const now = Date.now();
  await writeTransaction(db, async () => {
    await db.runAsync("DELETE FROM turns WHERE user_key = ? AND session_id = ? AND (sequence < ? OR sequence > ?)", userKey, sessionId, first.sequence, last.sequence);
    const statement = await db.prepareAsync("INSERT OR REPLACE INTO turns (user_key, session_id, sequence, payload, updated_at) VALUES (?, ?, ?, ?, ?)");
    try {
      for (const turn of kept) await statement.executeAsync(userKey, sessionId, turn.sequence, JSON.stringify(turn), now);
    } finally {
      await statement.finalizeAsync();
    }
  });
}

export async function loadTurns(userKey: string, sessionId: string) {
  const db = await database();
  const rows = await db.getAllAsync<{ payload: string }>("SELECT payload FROM turns WHERE user_key = ? AND session_id = ? ORDER BY sequence", userKey, sessionId);
  return rows.flatMap((row) => {
    const value = parse<SessionTurnRecord>(row.payload);
    return value ? [value] : [];
  });
}

export async function loadSessionReadSequence(userKey: string, sessionId: string): Promise<number | null> {
  const db = await database();
  const row = await db.getFirstAsync<{ sequence: number }>(
    "SELECT sequence FROM session_read_state WHERE user_key = ? AND session_id = ?",
    userKey,
    sessionId,
  );
  return row?.sequence ?? null;
}

export async function saveSessionReadSequence(userKey: string, sessionId: string, sequence: number) {
  const db = await database();
  await db.runAsync(
    "INSERT OR REPLACE INTO session_read_state (user_key, session_id, sequence, updated_at) VALUES (?, ?, ?, ?)",
    userKey,
    sessionId,
    sequence,
    Date.now(),
  );
}

/** The first load for a user sets the baseline, so Chats from before read tracking start read. */
export async function loadSessionSeen(userKey: string, now: number): Promise<SessionSeenState> {
  const db = await database();
  await db.runAsync("INSERT OR IGNORE INTO session_seen_baseline (user_key, baseline) VALUES (?, ?)", userKey, now);
  const row = await db.getFirstAsync<{ baseline: number }>("SELECT baseline FROM session_seen_baseline WHERE user_key = ?", userKey);
  if (!row) throw new Error("Could not load read state for Chats. Restart the app to retry.");
  const rows = await db.getAllAsync<{ sessionId: string; messageId: string | null; seenAt: number }>(
    "SELECT session_id AS sessionId, message_id AS messageId, seen_at AS seenAt FROM session_seen WHERE user_key = ?",
    userKey,
  );
  return { baseline: row.baseline, entries: Object.fromEntries(rows.map(({ sessionId, messageId, seenAt }) => [sessionId, { messageId, seenAt }])) };
}

/** Every Chat counts as read up to `now`: seen rows fall back to the moved baseline, as when they are pruned. */
export async function markAllSessionsSeen(userKey: string, now: number) {
  const db = await database();
  await writeTransaction(db, async () => {
    await db.runAsync("DELETE FROM session_seen WHERE user_key = ?", userKey);
    await db.runAsync("INSERT OR IGNORE INTO session_seen_baseline (user_key, baseline) VALUES (?, ?)", userKey, now);
    await db.runAsync("UPDATE session_seen_baseline SET baseline = MAX(baseline, ?) WHERE user_key = ?", now, userKey);
  });
}

export async function saveSessionSeen(userKey: string, sessionId: string, entry: SessionSeenEntry) {
  const db = await database();
  await db.runAsync(
    "INSERT OR REPLACE INTO session_seen (user_key, session_id, message_id, seen_at, updated_at) VALUES (?, ?, ?, ?, ?)",
    userKey,
    sessionId,
    entry.messageId,
    entry.seenAt,
    Date.now(),
  );
}

export async function loadComposerDraft(userKey: string, spaceId: string, scope: ComposerDraftScope) {
  const db = await database();
  const draftKey = composerDraftKey(spaceId, scope);
  const row = await db.getFirstAsync<{ text: string; updatedAt: number }>(
    "SELECT text, updated_at AS updatedAt FROM composer_drafts WHERE user_key = ? AND draft_key = ?",
    userKey,
    draftKey,
  );
  if (!row) return "";
  if (typeof row.text !== "string" || !Number.isFinite(row.updatedAt) || Date.now() - row.updatedAt > COMPOSER_DRAFT_TTL_MS) {
    await db.runAsync("DELETE FROM composer_drafts WHERE user_key = ? AND draft_key = ?", userKey, draftKey);
    return "";
  }
  return row.text;
}

export async function saveComposerDraft(userKey: string, spaceId: string, scope: ComposerDraftScope, text: string) {
  const db = await database();
  const draftKey = composerDraftKey(spaceId, scope);
  if (!text.trim()) {
    await db.runAsync("DELETE FROM composer_drafts WHERE user_key = ? AND draft_key = ?", userKey, draftKey);
    return;
  }
  await db.runAsync(
    "INSERT OR REPLACE INTO composer_drafts (user_key, draft_key, text, updated_at) VALUES (?, ?, ?, ?)",
    userKey,
    draftKey,
    text,
    Date.now(),
  );
}

export async function clearComposerDraft(userKey: string, spaceId: string, scope: ComposerDraftScope) {
  const db = await database();
  await db.runAsync(
    "DELETE FROM composer_drafts WHERE user_key = ? AND draft_key = ?",
    userKey,
    composerDraftKey(spaceId, scope),
  );
}

/** Clears the draft only while it still holds `expected`, so text written since by another screen survives. */
export async function clearComposerDraftIf(userKey: string, spaceId: string, scope: ComposerDraftScope, expected: string) {
  const db = await database();
  await db.runAsync(
    "DELETE FROM composer_drafts WHERE user_key = ? AND draft_key = ? AND text = ?",
    userKey,
    composerDraftKey(spaceId, scope),
    expected,
  );
}

/** Per-session cap; interactions and network events are high-volume, so keep a full app round. */
export const DEBUG_EVENT_LIMIT = 12_000;
export type DebugSessionRow = { sessionId: string; startedAt: string; updatedAt: number; closedAt: string | null; uploadedAt: string | null };
export type DebugEventRow = { sessionId: string; sequence: number; timestamp: string; name: string; payload: string };

export async function upsertDebugSession(session: DebugSessionRow) {
  const db = await database();
  await db.runAsync("INSERT OR REPLACE INTO debug_sessions (session_id, started_at, updated_at, closed_at, uploaded_at) VALUES (?, ?, ?, ?, ?)", session.sessionId, session.startedAt, session.updatedAt, session.closedAt, session.uploadedAt);
}

export async function saveDebugEvent(event: DebugEventRow) {
  const db = await database();
  await db.runAsync("INSERT OR REPLACE INTO debug_events (session_id, sequence, timestamp, name, payload) VALUES (?, ?, ?, ?, ?)", event.sessionId, event.sequence, event.timestamp, event.name, event.payload);
  await db.runAsync("DELETE FROM debug_events WHERE session_id = ? AND sequence <= (SELECT MAX(sequence) - ? FROM debug_events WHERE session_id = ?)", event.sessionId, DEBUG_EVENT_LIMIT - 1, event.sessionId);
}

export async function loadDebugSessions(): Promise<DebugSessionRow[]> {
  const db = await database();
  return db.getAllAsync<DebugSessionRow>("SELECT session_id AS sessionId, started_at AS startedAt, updated_at AS updatedAt, closed_at AS closedAt, uploaded_at AS uploadedAt FROM debug_sessions ORDER BY updated_at DESC LIMIT 10");
}

export async function loadDebugEvents(sessionId: string): Promise<DebugEventRow[]> {
  const db = await database();
  return db.getAllAsync<DebugEventRow>("SELECT session_id AS sessionId, sequence, timestamp, name, payload FROM debug_events WHERE session_id = ? ORDER BY sequence ASC", sessionId);
}

/** Keep the newest `keep` sessions and drop the rest. The subquery is materialized before
the delete, so the session rows are still all visible when events are pruned. */
export async function pruneDebugSessions(keep: number) {
  const db = await database();
  await writeTransaction(db, async () => {
    await db.runAsync("DELETE FROM debug_events WHERE session_id NOT IN (SELECT session_id FROM debug_sessions ORDER BY updated_at DESC LIMIT ?)", keep);
    await db.runAsync("DELETE FROM debug_sessions WHERE session_id NOT IN (SELECT session_id FROM debug_sessions ORDER BY updated_at DESC LIMIT ?)", keep);
  });
}

/** Drop every session, live or retained: used when recording is turned off. */
export async function clearAllDebugSessions() {
  const db = await database();
  await writeTransaction(db, async () => {
    await db.runAsync("DELETE FROM debug_events");
    await db.runAsync("DELETE FROM debug_sessions");
  });
}

export async function clearUserCache(userKey: string) {
  const db = await database();
  await writeTransaction(db, async () => {
    await db.runAsync("DELETE FROM messages WHERE user_key = ?", userKey);
    await db.runAsync("DELETE FROM turns WHERE user_key = ?", userKey);
    await db.runAsync("DELETE FROM sessions WHERE user_key = ?", userKey);
    await db.runAsync("DELETE FROM session_forks WHERE user_key = ?", userKey);
    await db.runAsync("DELETE FROM spaces WHERE user_key = ?", userKey);
    await db.runAsync("DELETE FROM session_read_state WHERE user_key = ?", userKey);
    await db.runAsync("DELETE FROM session_seen WHERE user_key = ?", userKey);
    await db.runAsync("DELETE FROM session_seen_baseline WHERE user_key = ?", userKey);
    await db.runAsync("DELETE FROM composer_drafts WHERE user_key = ?", userKey);
    await db.runAsync("DELETE FROM space_list_cache WHERE user_key = ?", userKey);
    await db.runAsync("DELETE FROM bot_list_cache WHERE user_key = ?", userKey);
    await db.runAsync("DELETE FROM running_session_cache WHERE user_key = ?", userKey);
    await db.runAsync("DELETE FROM space_visits WHERE user_key = ?", userKey);
    await db.runAsync("DELETE FROM inbox_cache WHERE user_key = ?", userKey);
  });
}

export async function loadSpaceListCache(userKey: string): Promise<import("@neta-art/cohub").PaletteOverviewResponse | null> {
  const db = await database();
  const row = await db.getFirstAsync<{ payload: string }>("SELECT payload FROM space_list_cache WHERE user_key = ?", userKey);
  return row ? parse<import("@neta-art/cohub").PaletteOverviewResponse>(row.payload) : null;
}

export async function saveSpaceListCache(userKey: string, overview: import("@neta-art/cohub").PaletteOverviewResponse): Promise<void> {
  const db = await database();
  await db.runAsync("INSERT OR REPLACE INTO space_list_cache (user_key, payload) VALUES (?, ?)", userKey, JSON.stringify(overview));
}

/** Each Bot's last read row (its `bot.json` and the last thing it said), so the Bots view paints before the reads return. */
export async function loadBotListCache<T>(userKey: string): Promise<Map<string, T>> {
  const db = await database();
  const rows = await db.getAllAsync<{ spaceId: string; payload: string }>("SELECT space_id AS spaceId, payload FROM bot_list_cache WHERE user_key = ?", userKey);
  return new Map(rows.flatMap((row) => { const value = parse<T>(row.payload); return value ? [[row.spaceId, value] as const] : []; }));
}

export async function saveBotListCache(userKey: string, spaceId: string, row: unknown): Promise<void> {
  const db = await database();
  await db.runAsync("INSERT OR REPLACE INTO bot_list_cache (user_key, space_id, payload) VALUES (?, ?, ?)", userKey, spaceId, JSON.stringify(row));
}

/** Refreshes a Bot's `bot.json` for the Chat page without touching the note the Bots view saved for its row. */
export async function saveBotFileCache(userKey: string, spaceId: string, file: unknown): Promise<void> {
  const db = await database();
  const row = await db.getFirstAsync<{ payload: string }>("SELECT payload FROM bot_list_cache WHERE user_key = ? AND space_id = ?", userKey, spaceId);
  const previous = row ? parse<{ note?: unknown }>(row.payload) : null;
  await db.runAsync("INSERT OR REPLACE INTO bot_list_cache (user_key, space_id, payload) VALUES (?, ?, ?)", userKey, spaceId, JSON.stringify({ file, note: previous?.note ?? null }));
}

/** Last complete Running scan per source, so the filter paints before the account scan finishes. */
export async function loadRunningSessionCache(userKey: string, source: string): Promise<{ payload: string; scannedAt: number } | null> {
  const db = await database();
  return db.getFirstAsync<{ payload: string; scannedAt: number }>("SELECT payload, scanned_at AS scannedAt FROM running_session_cache WHERE user_key = ? AND source = ?", userKey, source);
}

export async function saveRunningSessionCache(userKey: string, source: string, sessions: readonly UserSessionListItem[]): Promise<void> {
  const db = await database();
  await db.runAsync(
    "INSERT OR REPLACE INTO running_session_cache (user_key, source, payload, scanned_at) VALUES (?, ?, ?, ?)",
    userKey,
    source,
    JSON.stringify(sessions),
    Date.now(),
  );
}

export async function loadSpaceVisits(userKey: string): Promise<import("./space-list").SpaceVisit[]> {
  const db = await database();
  return db.getAllAsync("SELECT space_id AS spaceId, timestamp FROM space_visits WHERE user_key = ? ORDER BY timestamp DESC LIMIT 10", userKey);
}

export async function saveSpaceVisit(userKey: string, spaceId: string, timestamp: number): Promise<void> {
  const db = await database();
  await db.runAsync("INSERT OR REPLACE INTO space_visits (user_key, space_id, timestamp) VALUES (?, ?, ?)", userKey, spaceId, timestamp);
  await db.runAsync("DELETE FROM space_visits WHERE user_key = ? AND space_id NOT IN (SELECT space_id FROM space_visits WHERE user_key = ? ORDER BY timestamp DESC LIMIT 10)", userKey, userKey);
}

export type CacheStats = {
  spaces: number;
  sessions: number;
  messages: number;
  readStates: number;
};

/** Row counts for the authenticated user's local cache, for the debug inspector. */
export async function cacheStats(userKey: string): Promise<CacheStats> {
  const db = await database();
  const row = await db.getFirstAsync<CacheStats>(
    `SELECT
      (SELECT COUNT(*) FROM spaces WHERE user_key = ?) AS spaces,
      (SELECT COUNT(*) FROM sessions WHERE user_key = ?) AS sessions,
      (SELECT COUNT(*) FROM messages WHERE user_key = ?) AS messages,
      (SELECT COUNT(*) FROM session_read_state WHERE user_key = ?) AS readStates`,
    userKey,
    userKey,
    userKey,
    userKey,
  );
  return row ?? { spaces: 0, sessions: 0, messages: 0, readStates: 0 };
}

/** The inbox's unread count and the first page of each filter, so the badge and the list paint before the reads return. */
export async function loadInboxCache(userKey: string): Promise<Map<string, unknown>> {
  const db = await database();
  const rows = await db.getAllAsync<{ scope: string; payload: string }>("SELECT scope, payload FROM inbox_cache WHERE user_key = ?", userKey);
  return new Map(rows.flatMap((row) => { const value = parse<unknown>(row.payload); return value === null ? [] : [[row.scope, value] as const]; }));
}

export async function saveInboxCache(userKey: string, scope: string, payload: unknown): Promise<void> {
  const db = await database();
  await db.runAsync("INSERT OR REPLACE INTO inbox_cache (user_key, scope, payload) VALUES (?, ?, ?)", userKey, scope, JSON.stringify(payload));
}
