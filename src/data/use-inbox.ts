import { INBOX_UNREAD_CAP, NOTIFICATION_DEFAULTS, type InboxItem, type InboxReadTarget, type InboxSummary, type NotificationChannel, type NotificationConfig, type NotificationKind, type NotificationPreferences } from "@neta-art/cohub";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { isAppActive, subscribeAppActive } from "@/src/platform/app-lifecycle";
import { useScreenVisible } from "@/src/ui/pane";
import { useAppActions } from "./context";
import { fixtureSeed, usesFixtures } from "./fixtures";
import { hasInboxUnreadFor, INBOX_FILTERS, INBOX_PAGE_SIZE, INBOX_SUMMARY_KEY, inboxListKey, inboxUnreadLabel, knownInboxItems, markInboxRead, type InboxFilter, type InboxPage } from "./inbox";
import { loadInboxCache, saveInboxCache } from "./local-db";
import { usePagedQuery, useScreenQuery } from "./query";

// Realtime keeps the inbox current; the poll only reconciles events a dropped socket missed.
const SUMMARY_POLL_MS = 60_000;

const hydrated = new WeakSet<QueryClient>();

/** Paints the badge and the first page from disk; the copies stay stale, so the reads still run. */
async function hydrateInboxCache(queryClient: QueryClient, userKey: string) {
  if (!userKey || hydrated.has(queryClient)) return;
  hydrated.add(queryClient);
  let cached: Map<string, unknown>;
  try {
    cached = await loadInboxCache(userKey);
  } catch (error) {
    hydrated.delete(queryClient);
    throw error;
  }
  const summary = cached.get("summary") as InboxSummary | undefined;
  if (typeof summary?.unread === "number" && queryClient.getQueryData(INBOX_SUMMARY_KEY) === undefined) {
    queryClient.setQueryData<InboxSummary>(INBOX_SUMMARY_KEY, { unread: summary.unread }, { updatedAt: 0 });
  }
  for (const filter of INBOX_FILTERS) {
    const items = cached.get(filter);
    if (Array.isArray(items) && queryClient.getQueryData(inboxListKey(filter)) === undefined) {
      // The disk copy has no cursor: paging starts once the first fresh page replaces it.
      queryClient.setQueryData<InboxPage>(inboxListKey(filter), { items: knownInboxItems(items as InboxItem[]), cursor: null }, { updatedAt: 0 });
    }
  }
}

function useInboxCache(scope: "summary" | InboxFilter, data: unknown) {
  const { userKey } = useAppActions();
  const queryClient = useQueryClient();
  const fixtures = usesFixtures();
  useEffect(() => {
    if (fixtures) return;
    void hydrateInboxCache(queryClient, userKey).catch((error: unknown) => console.warn("[inbox] cache hydration failed", error));
  }, [fixtures, queryClient, userKey]);
  useEffect(() => {
    if (fixtures || !userKey || data === undefined) return;
    void saveInboxCache(userKey, scope, data).catch(() => undefined);
  }, [data, fixtures, scope, userKey]);
}

function fixtureInboxPage(filter: InboxFilter): InboxPage {
  const items = fixtureSeed().inbox;
  return { items: filter === "unread" ? items.filter((item) => !item.readAt) : items, cursor: null };
}

/** The unread count, and its badge label (capped as the server caps it). */
export function useInboxSummary() {
  const { client } = useAppActions();
  const fixtures = usesFixtures();
  const query = useScreenQuery<InboxSummary>({
    queryKey: INBOX_SUMMARY_KEY,
    queryFn: () => fixtures ? Promise.resolve({ unread: fixtureInboxPage("unread").items.length }) : client!.inbox.summary(),
    enabled: Boolean(client) || fixtures,
    staleTime: 30_000,
    intervalMs: SUMMARY_POLL_MS,
  });
  useInboxCache("summary", query.data);
  const unread = query.data?.unread ?? 0;
  return { unread, label: inboxUnreadLabel(unread, INBOX_UNREAD_CAP) };
}

export function useInboxList(filter: InboxFilter) {
  const { client } = useAppActions();
  const fixtures = usesFixtures();
  const list = usePagedQuery<InboxItem>({
    queryKey: inboxListKey(filter),
    enabled: Boolean(client) || fixtures,
    id: (item) => item.id,
    fetchPage: async (cursor) => {
      if (fixtures) return fixtureInboxPage(filter);
      const page = await client!.inbox.list({ unread: filter === "unread", cursor, limit: INBOX_PAGE_SIZE });
      return { items: knownInboxItems(page.items), cursor: page.pageInfo.hasMore ? page.pageInfo.nextCursor : null };
    },
  });
  useInboxCache(filter, list.items?.slice(0, INBOX_PAGE_SIZE));
  return list;
}

export function useMarkInboxRead() {
  const { client } = useAppActions();
  const queryClient = useQueryClient();
  const fixtures = usesFixtures();
  return useCallback((target: InboxReadTarget) => markInboxRead(fixtures ? null : client, queryClient, target), [client, fixtures, queryClient]);
}

function useAppActive() {
  return useSyncExternalStore(subscribeAppActive, isAppActive, isAppActive);
}

/**
 * While a Chat is on screen and the app is in front, its inbox items are read: on open, and as
 * new ones arrive (each changes the unread count this watches).
 */
export function useInboxReadWhileViewing(sessionId: string | null) {
  const { unread } = useInboxSummary();
  const queryClient = useQueryClient();
  const markRead = useMarkInboxRead();
  const visible = useScreenVisible();
  const active = useAppActive();
  useEffect(() => {
    if (!sessionId || !visible || !active || !hasInboxUnreadFor(queryClient, sessionId)) return;
    void markRead({ sessionId }).catch((error: unknown) => console.warn("[inbox] mark Chat read failed", error));
  }, [active, markRead, queryClient, sessionId, unread, visible]);
}

const PREFERENCES_KEY = ["notifications:preferences"] as const;
const CONFIG_KEY = ["notifications:config"] as const;
let preferenceWrites = 0;
const FIXTURE_CONFIG: NotificationConfig = { email: true, push: { webpush: null, fcm: false, apns: false } };

export function useNotificationPreferences() {
  const { client } = useAppActions();
  const queryClient = useQueryClient();
  const fixtures = usesFixtures();
  const enabled = Boolean(client) || fixtures;
  const preferences = useScreenQuery<NotificationPreferences>({
    queryKey: PREFERENCES_KEY,
    queryFn: () => fixtures ? Promise.resolve({ kinds: NOTIFICATION_DEFAULTS }) : client!.notifications.preferences(),
    enabled,
  });
  const config = useScreenQuery<NotificationConfig>({
    queryKey: CONFIG_KEY,
    queryFn: () => fixtures ? Promise.resolve(FIXTURE_CONFIG) : client!.notifications.config(),
    enabled,
    staleTime: 10 * 60_000,
  });
  const update = useCallback(async (kind: NotificationKind, channel: NotificationChannel, value: boolean) => {
    const current = queryClient.getQueryData<NotificationPreferences>(PREFERENCES_KEY);
    if (current) queryClient.setQueryData<NotificationPreferences>(PREFERENCES_KEY, { kinds: { ...current.kinds, [kind]: { ...current.kinds[kind], [channel]: value } } });
    if (fixtures || !client) return;
    // Toggles in flight together must not land out of order, so only the newest write's answer is kept.
    await queryClient.cancelQueries({ queryKey: PREFERENCES_KEY });
    const generation = ++preferenceWrites;
    try {
      const next = await client.notifications.updatePreferences({ kinds: { [kind]: { [channel]: value } } });
      if (generation === preferenceWrites) queryClient.setQueryData<NotificationPreferences>(PREFERENCES_KEY, next);
    } catch (error) {
      await queryClient.invalidateQueries({ queryKey: PREFERENCES_KEY });
      throw error;
    }
  }, [client, fixtures, queryClient]);
  return {
    preferences: preferences.data ?? null,
    config: config.data ?? null,
    error: preferences.error,
    loading: preferences.isPending && enabled,
    reload: preferences.refetch,
    update,
  };
}
