import { isNotificationKind, type ChannelEnvelope, type CohubClient, type InboxChangedEvent, type InboxItem, type InboxReadTarget, type InboxSummary, type Notice } from "@neta-art/cohub";
import type { QueryClient } from "@tanstack/react-query";
import type { Translate } from "@/src/i18n/core";
import { formatUsd } from "./space-wallet";
import { markdownPlainText } from "./markdown-plain";
import { mentionDisplayText } from "./space-mentions";

export type InboxFilter = "all" | "unread";
export type InboxPage = { items: InboxItem[]; cursor: string | null };
type InboxChange = InboxChangedEvent["payload"];

export const INBOX_FILTERS: readonly InboxFilter[] = ["all", "unread"];
export const INBOX_PAGE_SIZE = 30;
export const INBOX_SUMMARY_KEY = ["inbox:summary"] as const;
export const inboxListKey = (filter: InboxFilter) => ["inbox:list", filter] as const;
const isInboxQuery = (key: readonly unknown[]) => typeof key[0] === "string" && key[0].startsWith("inbox:");

/** Kinds this build cannot word are left out, so a newer server never shows a blank row. */
export const knownInboxItems = (items: readonly InboxItem[]) => items.filter((item) => isNotificationKind(item.kind));

const byRecent = (a: InboxItem, b: InboxItem) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt) || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0);

export function isInboxChanged(event: ChannelEnvelope): event is ChannelEnvelope & { payload: InboxChange } {
  return event.type === "inbox.changed" && typeof (event.payload as Partial<InboxChange> | null)?.summary?.unread === "number";
}

/** Upserts realtime items into one filter's loaded list; the unread filter drops items that are read. */
export function upsertInboxItems(page: InboxPage, items: readonly InboxItem[], filter: InboxFilter): InboxPage {
  if (items.length === 0) return page;
  const byId = new Map(page.items.map((item) => [item.id, item]));
  for (const item of items) {
    const current = byId.get(item.id);
    // A replayed or late event never undoes a newer revision, or a read already applied to the same one.
    const kept = current && (current.revision > item.revision || (current.revision === item.revision && current.readAt)) ? current : item;
    if (filter === "unread" && kept.readAt) byId.delete(item.id);
    else byId.set(item.id, kept);
  }
  return { ...page, items: [...byId.values()].sort(byRecent) };
}

function matchesRead(item: InboxItem, target: InboxReadTarget, readAt: string | null) {
  if (item.readAt) return false;
  // A grouped item that changed after the server's read is news that read did not cover.
  if (readAt && Date.parse(item.updatedAt) > Date.parse(readAt)) return false;
  if ("ids" in target) return target.ids.includes(item.id);
  if ("sessionId" in target) return item.sessionId === target.sessionId;
  return true;
}

/** Marks the matching items read; the unread filter drops them. `serverReadAt` is set only for a read the server reported. */
export function applyInboxRead(page: InboxPage, target: InboxReadTarget, filter: InboxFilter, readAt: string, serverReadAt: string | null = null): { page: InboxPage; cleared: string[] } {
  const cleared = page.items.filter((item) => matchesRead(item, target, serverReadAt)).map((item) => item.id);
  if (cleared.length === 0) return { page, cleared };
  const ids = new Set(cleared);
  const items = filter === "unread"
    ? page.items.filter((item) => !ids.has(item.id))
    : page.items.map((item) => ids.has(item.id) ? { ...item, readAt } : item);
  return { page: { ...page, items }, cleared };
}

// Each summary write takes a generation; a read's response only lands if nothing newer did meanwhile.
const summaryGenerations = new WeakMap<QueryClient, number>();
function nextSummaryGeneration(queryClient: QueryClient) {
  const generation = (summaryGenerations.get(queryClient) ?? 0) + 1;
  summaryGenerations.set(queryClient, generation);
  return generation;
}

function readLoadedLists(queryClient: QueryClient, target: InboxReadTarget, readAt: string, serverReadAt: string | null) {
  const cleared = new Set<string>();
  for (const filter of INBOX_FILTERS) {
    queryClient.setQueryData<InboxPage>(inboxListKey(filter), (page) => {
      if (!page) return page;
      const result = applyInboxRead(page, target, filter, readAt, serverReadAt);
      for (const id of result.cleared) cleared.add(id);
      return result.page;
    });
  }
  return cleared.size;
}

function loadedUnread(queryClient: QueryClient) {
  const ids = new Set<string>();
  for (const filter of INBOX_FILTERS) for (const item of queryClient.getQueryData<InboxPage>(inboxListKey(filter))?.items ?? []) if (!item.readAt) ids.add(item.id);
  return ids;
}

/** Unread items the summary counts that no loaded page shows, and so could belong to any Chat. */
function unknownUnread(queryClient: QueryClient) {
  const summary = queryClient.getQueryData<InboxSummary>(INBOX_SUMMARY_KEY);
  return Math.max(0, (summary?.unread ?? 0) - loadedUnread(queryClient).size);
}

export function applyInboxChanged(queryClient: QueryClient, change: InboxChange) {
  nextSummaryGeneration(queryClient);
  const upserted = knownInboxItems(change.upserted ?? []);
  for (const filter of INBOX_FILTERS) queryClient.setQueryData<InboxPage>(inboxListKey(filter), (page) => page ? upsertInboxItems(page, upserted, filter) : page);
  if (change.read) readLoadedLists(queryClient, change.read, change.read.readAt, change.read.readAt);
  queryClient.setQueryData<InboxSummary>(INBOX_SUMMARY_KEY, change.summary);
}

/**
 * Marks items read at once and reconciles with the server's count. A failed write throws after
 * refetching the inbox, which undoes the optimistic read. Without a client the read stays local.
 */
export async function markInboxRead(client: CohubClient | null, queryClient: QueryClient, target: InboxReadTarget) {
  const summary = queryClient.getQueryData<InboxSummary>(INBOX_SUMMARY_KEY);
  const unseen = unknownUnread(queryClient);
  const cleared = readLoadedLists(queryClient, target, new Date().toISOString(), null);
  const elsewhere = "ids" in target ? target.ids.length : "all" in target ? summary?.unread ?? 0 : unseen;
  if (cleared === 0 && elsewhere === 0) return;
  if (summary) queryClient.setQueryData<InboxSummary>(INBOX_SUMMARY_KEY, { unread: "all" in target ? 0 : Math.max(0, summary.unread - cleared) });
  const generation = nextSummaryGeneration(queryClient);
  if (!client) return;
  try {
    const result = await client.inbox.markRead(target);
    if (summaryGenerations.get(queryClient) === generation) queryClient.setQueryData<InboxSummary>(INBOX_SUMMARY_KEY, result.summary);
  } catch (error) {
    await queryClient.invalidateQueries({ predicate: (query) => isInboxQuery(query.queryKey) });
    throw error;
  }
}

/** Whether opening this Chat may clear inbox items: a loaded one names it, or unloaded ones could. */
export function hasInboxUnreadFor(queryClient: QueryClient, sessionId: string) {
  for (const filter of INBOX_FILTERS) {
    if (queryClient.getQueryData<InboxPage>(inboxListKey(filter))?.items.some((item) => !item.readAt && item.sessionId === sessionId)) return true;
  }
  return unknownUnread(queryClient) > 0;
}

export function inboxUnreadLabel(unread: number, cap: number) {
  return unread > cap ? `${cap}+` : String(unread);
}

export function inboxCopy(notice: Notice, t: Translate): { title: string; body: string } | null {
  if (!isNotificationKind(notice.kind)) return null;
  if (notice.kind === "gift") {
    const { event, amountUsd, message } = notice.payload;
    return { title: t(`inbox.gift.${event}`, { amount: formatUsd(amountUsd) }), body: message?.trim() ?? "" };
  }
  const where = mentionDisplayText(notice.payload.sessionTitle || notice.payload.spaceTitle || "").replace(/\s+/g, " ").trim();
  if (notice.kind === "input.requested") return {
    title: t(notice.payload.held ? "ask.held" : "ask.waiting"),
    body: [where, notice.payload.title?.trim()].filter(Boolean).join(" · "),
  };
  const body = markdownPlainText(mentionDisplayText(notice.payload.preview ?? "")).replace(/\s+/g, " ").trim();
  if (notice.kind === "mention") {
    const actor = notice.actors[0]?.displayName || t("inbox.someone");
    const machine = notice.payload.machine;
    if (machine) return { title: t("inbox.machineShared", { actor, machine }), body: "" };
    const provider = notice.payload.byokProvider;
    if (provider) return { title: t("inbox.byokShared", { actor, provider }), body: "" };
    return { title: where ? t("inbox.mentionedIn", { actor, where }) : t("inbox.mentioned", { actor }), body };
  }
  const subject = where || t("inbox.yourTask");
  return { title: t(notice.payload.status === "failed" ? "inbox.turnFailed" : "inbox.turnFinished", { subject }), body };
}

export type InboxTarget =
  | { kind: "chat"; sessionId: string; spaceId: string | null }
  | { kind: "space"; spaceId: string }
  | { kind: "settings"; section: "byok" }
  | null;

export function inboxTarget(notice: Pick<Notice, "spaceId" | "sessionId"> & { payload?: Notice["payload"] }): InboxTarget {
  if (notice.payload && "byokProvider" in notice.payload && notice.payload.byokProvider) return { kind: "settings", section: "byok" };
  if (notice.sessionId) return { kind: "chat", sessionId: notice.sessionId, spaceId: notice.spaceId };
  return notice.spaceId ? { kind: "space", spaceId: notice.spaceId } : null;
}
