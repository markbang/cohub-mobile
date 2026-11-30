import type { InboxItem, NotificationActor, UserSessionListItem } from "@neta-art/cohub";

const HOUR_MS = 3_600_000;

const HANA: NotificationActor = { userUuid: "7d3c0000-0000-4000-8000-000000000001", username: "hana", displayName: "Hana Ito", avatarUrl: null };
const SAM: NotificationActor = { userUuid: "7d3c0000-0000-4000-8000-000000000002", username: "sam", displayName: "Sam Patel", avatarUrl: null };
const ALEX_MENTION = "@[Alex Morgan](cohub://users/7d3c0000-0000-4000-8000-000000000000)";

type Spec = { session: number; hours: number; read?: true; count?: number } & (
  | { kind: "mention"; actor: NotificationActor; preview: string }
  | { kind: "turn.finished"; status: "completed" | "failed"; preview: string }
);

// Newest first: unread mentions and finished tasks above read ones, one grouped item, one failure.
const SPECS: Spec[] = [
  { kind: "mention", session: 2, hours: 0.2, actor: HANA, preview: `${ALEX_MENTION} can you confirm the board deck numbers before 2pm?` },
  { kind: "turn.finished", session: 3, hours: 1.5, status: "completed", count: 3, preview: "Eleven transcripts coded. The strongest theme is setup friction on the second day." },
  { kind: "turn.finished", session: 6, hours: 4, status: "failed", preview: "The billing API refused the request. Reconnect the account and run it again." },
  { kind: "mention", session: 1, hours: 20, read: true, actor: SAM, preview: "Looks good to me. **Ship the short one** to the store." },
  { kind: "turn.finished", session: 0, hours: 30, read: true, status: "completed", preview: "Queued for Finance. I'll check the bank export again on Monday." },
];

/** Inbox items over the seeded Chats, so a tapped row opens a Chat with history. */
export function fixtureInbox(sessions: readonly UserSessionListItem[], now: number): InboxItem[] {
  return SPECS.map((spec, index) => {
    const session = sessions[spec.session];
    if (!session) throw new Error(`The fixture inbox names Chat ${spec.session}, which the fixture Chats do not have.`);
    const at = new Date(now - spec.hours * HOUR_MS).toISOString();
    const base = {
      id: `9a1b0000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
      groupKey: `${spec.kind}:${session.id}`,
      spaceId: session.spaceId,
      sessionId: session.id,
      turnId: null,
      createdAt: at,
      updatedAt: at,
      count: spec.count ?? 1,
      revision: 1,
      readAt: spec.read ? at : null,
    };
    const where = { spaceTitle: session.space?.name ?? null, sessionTitle: session.title };
    return spec.kind === "mention"
      ? { ...base, kind: "mention", actors: [spec.actor], payload: { ...where, preview: spec.preview } }
      : { ...base, kind: "turn.finished", actors: [], payload: { ...where, preview: spec.preview, status: spec.status, durationMs: null, stepCount: null } };
  });
}
