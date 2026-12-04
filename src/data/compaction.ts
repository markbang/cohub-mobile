import type { CohubClient, ContentBlock, SessionTurnRecord } from "@neta-art/cohub";

export type CompactionInfo = {
  /** Summary the runtime stored for the compacted context; empty when absent or not yet loaded. */
  summary: string;
  /** Server compaction metadata (message counts, token counts) when present. */
  meta: Record<string, unknown>;
};

export type CompactionStats = {
  summarizedMessageCount: number | null;
  tokensBefore: number | null;
  tokensAfter: number | null;
};

type SystemNoteBlock = Extract<ContentBlock, { type: "system_note" }>;

function isCompactedSystemNote(block: ContentBlock): block is SystemNoteBlock {
  return block.type === "system_note" && block.note_type === "compacted";
}

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function finiteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/**
 * Compaction ("context") turns and messages are identified by a `compacted`
 * system note, a `compacted` messageKind, or turn metadata. Regular messages
 * return null so callers can render them untouched.
 */
export function compactionFromMessage(
  message: { content?: ContentBlock[] | null; meta?: Record<string, unknown> | null },
): CompactionInfo | null {
  const note = (message.content ?? []).find(isCompactedSystemNote);
  const meta = record(message.meta?.compaction);
  const kind = message.meta?.messageKind;
  if (!note && !meta && kind !== "compacted") return null;
  return { summary: note?.text?.trim() ?? "", meta: meta ?? {} };
}

export function compactionStats(meta: Record<string, unknown>): CompactionStats {
  return {
    summarizedMessageCount: finiteNumber(meta.summarizedMessageCount),
    tokensBefore: finiteNumber(meta.tokensBefore),
    tokensAfter:
      finiteNumber(meta.estimatedTokensAfter) ?? finiteNumber(meta.tokensAfter),
  };
}

export function isCompactionMessage(message: { meta?: Record<string, unknown> | null }): boolean {
  return message.meta?.messageKind === "compacted";
}

export function turnCompactionCount(turn: Pick<SessionTurnRecord, "intermediateSummary">): number {
  return turn.intermediateSummary?.compaction?.count ?? 0;
}

/**
 * Compaction info for a Turn that triggered context compaction during execution.
 * Uses the latest loaded or live compaction message when present (it already folds earlier ones),
 * otherwise falls back to the Turn's archived summary counters until the user expands it.
 */
export function compactionFromTurn(
  turn: Pick<SessionTurnRecord, "intermediateSummary">,
  messages?: readonly { content: ContentBlock[]; meta?: Record<string, unknown> | null }[],
): CompactionInfo | null {
  const latest = messages?.filter(isCompactionMessage).at(-1);
  if (latest) {
    const info = compactionFromMessage(latest);
    if (info) return info;
  }
  const stats = turn.intermediateSummary?.compaction;
  if (!stats || stats.count <= 0) return null;
  return {
    summary: "",
    meta: {
      ...(typeof stats.summarizedMessageCountTotal === "number" ? { summarizedMessageCount: stats.summarizedMessageCountTotal } : {}),
      ...(typeof stats.last?.tokensBefore === "number" ? { tokensBefore: stats.last.tokensBefore } : {}),
      ...(typeof stats.last?.estimatedTokensAfter === "number" ? { estimatedTokensAfter: stats.last.estimatedTokensAfter } : {}),
    },
  };
}

/** Reads the latest compaction summary from a Turn's archived intermediate file on first expand. */
export function turnCompactionQuery(client: CohubClient | null, spaceId: string, turn: SessionTurnRecord) {
  const objectKey = turn.intermediateIndex?.messagesObjectKey;
  return {
    queryKey: ["turn-compaction", turn.sessionId, turn.id, objectKey],
    queryFn: async ({ signal }: { signal: AbortSignal }): Promise<CompactionInfo | null> => {
      const api = client!.space(spaceId).session(turn.sessionId).turns.intermediate;
      const file = await api.get(turn.id, objectKey!, { signal });
      return compactionFromTurn(turn, file?.messages ?? []);
    },
    staleTime: Infinity,
  };
}
