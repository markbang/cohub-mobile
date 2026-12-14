import type { InboxItem } from "@neta-art/cohub";
import { useAppSelector } from "@/src/data/context";
import { inboxCopy } from "@/src/data/inbox";
import { useRelativeTime } from "@/src/data/use-relative-time";
import { useTranslation } from "@/src/i18n";
import { Avatar } from "@/src/ui";
import { AvatarStatus, LIST_AVATAR_SIZE, ListRow } from "@/src/ui/ListRow";
import { SwipeActions } from "@/src/ui/SwipeActions";

/** One inbox item: who or where on the left, what happened on line 1, the preview on line 2. */
export function InboxRow({ item, onOpen, onMarkRead }: { item: InboxItem; onOpen: (item: InboxItem) => void; onMarkRead: (item: InboxItem) => void }) {
  const { t } = useTranslation();
  const age = useRelativeTime(item.updatedAt);
  const space = useAppSelector(({ state }) => item.spaceId ? state.spaces.find((entry) => entry.id === item.spaceId) ?? null : null);
  const copy = inboxCopy(item, t);
  if (!copy) return null;
  const unread = !item.readAt;
  const actor = item.actors[0] ?? null;
  const failed = item.kind === "turn.finished" && item.payload.status === "failed";
  const spaceName = item.kind === "gift" ? copy.title : space?.name?.trim() || item.payload.spaceTitle?.trim() || t("space.fallbackName");
  // A person's face is round, a Space's is the squircle the Chats list shows.
  const avatar = actor
    ? <Avatar name={actor.displayName} uri={actor.avatarUrl} size={LIST_AVATAR_SIZE} round />
    : <Avatar name={spaceName} uri={space?.publicProfile?.avatarUrl} size={LIST_AVATAR_SIZE} />;
  const merged = item.count > 1 ? t("inbox.merged", { count: item.count }) : null;
  const markRead = () => onMarkRead(item);
  const row = <ListRow
    leading={<AvatarStatus status={failed ? "failed" : null} size={LIST_AVATAR_SIZE} round={Boolean(actor)}>{avatar}</AvatarStatus>}
    title={copy.title}
    meta={age}
    subtitle={[merged, copy.body].filter(Boolean).join(" · ") || undefined}
    unread={unread}
    accessibilityLabel={[copy.title, unread ? t("session.unread") : null, merged, copy.body, age].filter(Boolean).join(", ")}
    accessibilityActions={unread ? [{ name: "markRead", label: t("session.markRead") }] : undefined}
    onAccessibilityAction={(event) => { if (event.nativeEvent.actionName === "markRead") markRead(); }}
    onPress={() => onOpen(item)}
  />;
  // Mail marks read from the leading edge, as the Chats list does.
  return unread ? <SwipeActions leading={[{ icon: "check-check", label: t("session.read"), tone: "accent", onPress: markRead }]}>{row}</SwipeActions> : row;
}
