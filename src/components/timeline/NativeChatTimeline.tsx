import { canForkTurn, type CohubClient, type MessageRecord, type SessionRecord, type SessionTurnRecord } from "@neta-art/cohub";
import { useQueries } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { Platform, View, useWindowDimensions, type LayoutChangeEvent } from "react-native";
import type { ChatTimelineViewRef, TimelineFlight, TimelineNode, TimelineRowSpec, TimelineScrollEvent, TimelineState } from "@/modules/cohub-chat-timeline";
import { useOpenMessageLink } from "@/src/components/MessageContent";
import { turnStepsQuery } from "@/src/components/TurnProcess";
import { isCatchUpArrival } from "@/src/components/use-chat-catch-up";
import { useElapsedSeconds } from "@/src/components/use-elapsed";
import { useRevealedStreamText } from "@/src/components/useRevealedStreamText";
import { arrivalAnimations, assistantMessageNode, backgroundCommandsNode, GALLERY_THUMB_RADIUS, botExchangeNode, botNoteNode, botPlacedNode, compactionNode, EMPTY_NODE, forkDividerNode, loadMoreNode, replyImagePaths, SEND_FLIGHT_EASING, sentByNode, sentFromNode, sentToNode, streamCardNode, streamingProcessNode, systemMessageNode, turnProcessNode, UNREAD_DIVIDER_PAD, unreadDividerNode, userMessageNode, type NodeContext, type StepsState } from "@/src/components/timeline/nodes";
import { answerBlocks, thinkingBlocks } from "@/src/data/chat-rendering";
import { isDeliveredMessage } from "@/src/data/chat-read-state";
import { messageRowKey } from "@/src/data/session-history";
import { BOT_BUBBLE_INSET, botExchange, botMessageSpace, botPlacements, botVoice, type BotPeer } from "@/src/data/bot-mode";
import { CHAT_PAGE_THRESHOLD, CHAT_TAIL_LEAVE_THRESHOLD, CHAT_TAIL_THRESHOLD, chatTimelineSettledOffset } from "@/src/data/chat-scroll";
import { isActiveTurnStatus } from "@/src/data/chat-stream";
import { timelineRows, timelineTargetKey, visibleTimelineMessages, type TimelineRow } from "@/src/data/chat-timeline-rows";
import { compactionFromMessage, compactionFromTurn, isCompactionMessage, turnCompactionQuery, type CompactionInfo } from "@/src/data/compaction";
import type { BackgroundCommandsState } from "@/src/data/use-background-commands";
import { useAppSelector, useSessionStream } from "@/src/data/context";
import { debugAlias, record as recordDebugEvent } from "@/src/data/debug-session";
import { setImageViewerPayload, type ImageViewerOrigin, type ImageViewerRect } from "@/src/data/image-viewer";
import { sentBy, sentFrom, sentSessions, type RelatedSessionRef } from "@/src/data/related-sessions";
import { isSpeakableTurn } from "@/src/data/turn-speech";
import { useTurnSpeechState } from "@/src/platform/turn-speech";
import { useRelatedSessions } from "@/src/data/use-related-session";
import { useSandboxImageUrls } from "@/src/data/use-message-images";
import { useTranslation } from "@/src/i18n";
import { ChatTimelineView } from "@/src/platform/chat-timeline";
import { motion } from "@/src/motion";
import { edgeChrome, useAppTheme } from "@/src/theme";
import { usePaneWidth } from "@/src/ui/pane";
import { contentText, displaySessionTitle, hasRenderableMessage, messageText } from "@/src/utils";

const COPIED_MS = 1600;
const TURN_START_PADDING = 8;
const TARGET_POSITION = { viewPosition: 0.15, viewOffset: 8 };
// The header bar's frosted layer reaches `edgeChrome.topFade` below the header. The open at unread puts the divider's
// label 8 pt below that, so the row top sits the divider's own padding above it.
const UNREAD_OPEN_POSITION = { viewPosition: 0, viewOffset: edgeChrome.topFade + 8 - UNREAD_DIVIDER_PAD };
const IDLE_STEPS: StepsState = { status: "idle", content: null, error: null };
const EMPTY_SET: ReadonlySet<string> = new Set();
const ROWS_RETRY_MAX_MS = 1000;
const SCROLL_LOG_MS = 250;

export type NativeChatTimelineHandle = {
  scrollToEnd(animated: boolean): void;
  /** Resolves false when the message has no row yet. */
  scrollToMessage(messageKey: string, animated: boolean): Promise<boolean>;
  /** Debug: the native state and the first row's measured frame, to tell a layout fault from a paint fault. */
  inspect(): Promise<{ rows: number; firstKey: string | null; state: TimelineState | null; firstFrame: { x: number; y: number; width: number; height: number } | null; rowsFailures: number; rowsError: string | null }>;
};

export type VisibleMessage = { message: MessageRecord; index: number; key: string };

type Props = {
  sessionId: string;
  spaceId: string;
  client: CohubClient | null;
  messages: MessageRecord[];
  /** The message the New Messages divider sits above, or null when the Chat has nothing unread to show. */
  unreadMessageId: string | null;
  /** Before the first load, the timeline is placed on this message's row at the top of the viewport; null places it at the tail. */
  initialMessageId: string | null;
  turnsById: ReadonlyMap<string, SessionTurnRecord>;
  turnsBySequence: ReadonlyMap<number, SessionTurnRecord[]>;
  streamTurnId: string | null;
  replyAnchor: string | null;
  liveStream: boolean;
  forkOrigin: { sequence: number; ref: RelatedSessionRef } | null;
  hasMoreOlder: boolean;
  hasMoreNewer: boolean;
  loadingOlder: boolean;
  loadingNewer: boolean;
  /** Until the server history lands, a cached failed row may be a send it already accepted. */
  retryDisabled: boolean;
  /** A send is out and its reply has not started yet. */
  pendingReply: boolean;
  arrivalBaseline: ReadonlySet<string> | null;
  forkingTurnId: string | null;
  /** The just-sent message flies from the composer onto its bubble. */
  flight: { matches: (message: MessageRecord) => boolean; source: { x: number; y: number; width: number; height: number } } | null;
  headerHeight: number;
  footerHeight: number;
  keyboardCoveredInset: number;
  keyboardFrozen: boolean;
  reducedMotion: boolean;
  lookupSession: (sessionId: string) => SessionRecord | null;
  onOpenRelated: (ref: RelatedSessionRef) => void;
  onCopy: (text: string) => Promise<void>;
  /** Replies offer read aloud only once the viewer has a voice in this Space. */
  speechEnabled: boolean;
  onSpeak: (turnId: string) => void;
  onRetry: (message: MessageRecord) => void;
  onDiscard: (message: MessageRecord) => void;
  backgroundCommands?: BackgroundCommandsState;
  onStopCommand?: (taskRunId: string) => void;
  onFork: (message: MessageRecord) => void;
  onLoadOlder: () => void;
  onLoadNewer: () => void;
  onFollowingChange: (following: boolean) => void;
  onVisibleMessages: (visible: VisibleMessage[]) => void;
  onNearEdge: (edge: "older" | "newer") => void;
  onLoad: () => void;
  onDragBegin: () => void;
  onFlightEnd: () => void;
  onScrollOffset: (offsetY: number) => void;
  onWidth: (width: number) => void;
  /** iOS pulls to refresh natively; Android wraps the view in `BrandRefreshArea`. */
  refreshing: boolean;
  onRefresh: () => void;
  /** On a Bot's page, the Bot: what it said with `say` sits on its side. */
  bot?: BotPeer | null;
  /** Other Bots that may write on a Bot's page, by Space. */
  botPeers: ReadonlyMap<string, BotPeer>;
  /** The face on a message between Bots opens the Bot at the other end. */
  onOpenBot?: (spaceId: string) => void;
};

type Cached = { deps: unknown[]; spec: TimelineRowSpec; visible: boolean };

function sameDeps(left: unknown[], right: unknown[]) {
  return left.length === right.length && left.every((value, index) => Object.is(value, right[index]));
}

/** The bridge rejects `undefined` inside an object; builders use it freely for absent props. */
function withoutUndefined<T>(value: T): T {
  if (Array.isArray(value)) return value.map(withoutUndefined) as T;
  if (value === null || typeof value !== "object") return value;
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) if (entry !== undefined) out[key] = withoutUndefined(entry);
  return out as T;
}

/** The expanded disclosures that live in one row, as a cache key for that row only. */
function expandedIn(expanded: ReadonlySet<string>, scopes: readonly string[]) {
  let signature = "";
  for (const id of expanded) if (scopes.some((scope) => id.includes(scope))) signature += `${id}|`;
  return signature;
}

/**
 * Android's Chat timeline, drawn by the native `CohubChatTimeline` view. This component turns the
 * Chat's state into row descriptions and reacts to the view's events; the view recycles, lays out,
 * scrolls, follows the tail, and animates. Only rows whose description changed cross to native.
 */
export const NativeChatTimeline = forwardRef<NativeChatTimelineHandle, Props>(function NativeChatTimeline(props, ref) {
  const { sessionId, spaceId, client, messages, unreadMessageId, initialMessageId, turnsById, turnsBySequence, streamTurnId, replyAnchor, forkOrigin, lookupSession, bot = null, botPeers } = props;
  const NativeView = ChatTimelineView!;
  const theme = useAppTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const openLink = useOpenMessageLink(spaceId || null);
  const { fontScale } = useWindowDimensions();
  const paneWidth = usePaneWidth();
  const [width, setWidth] = useState(0);
  // Whole points: the measured width differs from the pane width by a fraction, which would rebuild every row once.
  const rowWidth = Math.round(width || paneWidth);
  const nativeRef = useRef<ChatTimelineViewRef>(null);
  const frameRef = useRef<View>(null);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set());
  const [toggles, setToggles] = useState<ReadonlyMap<string, number>>(() => new Map());
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  useEffect(() => {
    if (!copiedKey) return;
    const timer = setTimeout(() => setCopiedKey(null), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copiedKey]);

  // Stream batches re-render this component only; rows other than the live ones keep their cached descriptions.
  const stream = useSessionStream(sessionId);
  const streamStartedAt = useAppSelector(({ state }) => {
    const turn = stream?.turnId ? state.sessionViews[sessionId]?.turns.find((item) => item.id === stream.turnId) : undefined;
    return turn ? turn.startedAt ?? turn.createdAt : null;
  });
  const { pendingReply } = props;
  const liveAnswer = useMemo(() => answerBlocks(stream?.contentBlocks), [stream?.contentBlocks]);
  const liveTextBlock = liveAnswer.findLast((block) => block.type === "text");
  const liveStatus = stream?.status ?? "";
  const pacedText = useRevealedStreamText(liveTextBlock?.type === "text" ? liveTextBlock.text : "", liveStatus === "pending" || liveStatus === "streaming");
  const streaming = Boolean(props.liveStream && stream && (liveStatus === "pending" || liveStatus === "streaming"));
  const elapsed = useElapsedSeconds(streaming ? streamStartedAt : null, streaming || (!(props.liveStream && stream) && pendingReply));

  const liveCompactionTurnId = useMemo(
    () => (stream?.turnId && stream.intermediateMessages.some(isCompactionMessage) ? stream.turnId : null),
    [stream?.intermediateMessages, stream?.turnId],
  );

  const rows = useMemo(() => timelineRows({
    messages,
    turnsBySequence,
    forkSequence: forkOrigin?.sequence ?? null,
    replyAnchor,
    streamTurnId,
    liveCompactionTurnId,
    isActiveTurn: (turn) => isActiveTurnStatus(turn.status),
    hasMoreOlder: props.hasMoreOlder,
    hasMoreNewer: props.hasMoreNewer,
  }), [forkOrigin?.sequence, liveCompactionTurnId, messages, props.hasMoreNewer, props.hasMoreOlder, replyAnchor, streamTurnId, turnsBySequence]);
  const rowsRef = useRef<TimelineRow[]>(rows);
  rowsRef.current = rows;

  // The native list places itself on this row before its first load, so opening at unread shows no tail first.
  const initialRowKey = useMemo(() => {
    const message = initialMessageId ? messages.find((item) => item.id === initialMessageId) : undefined;
    return message ? timelineTargetKey(rows, messageRowKey(message)) : null;
  }, [initialMessageId, messages, rows]);
  const initialTarget = useMemo(() => initialRowKey ? { key: initialRowKey, viewPosition: UNREAD_OPEN_POSITION.viewPosition, viewOffset: UNREAD_OPEN_POSITION.viewOffset } : null, [initialRowKey]);

  const relatedRefs = useMemo(() => {
    const refs: RelatedSessionRef[] = [];
    for (const row of rows) {
      if (row.kind === "sentFrom") { const source = sentFrom(row.turn); if (source) refs.push(source); }
      if (row.kind === "sentTo") refs.push(...sentSessions(row.turn, spaceId));
    }
    if (forkOrigin) refs.push(forkOrigin.ref);
    return refs;
  }, [forkOrigin, rows, spaceId]);
  const relatedView = useRelatedSessions(client, relatedRefs, lookupSession);

  // On a Bot's page, the Bot that wrote a note: this one, or another; null for the user's notes.
  const noteWriter = useCallback((message: MessageRecord) => bot ? botMessageSpace(message, typeof message.meta?.turnId === "string" ? turnsById.get(message.meta.turnId) : null) : null, [bot, turnsById]);
  const imagePaths = useMemo(() => {
    const paths = new Set<string>();
    for (const row of rows) if (row.kind === "message" && (row.message.role !== "user" || noteWriter(row.message) !== null)) for (const path of replyImagePaths(row.message)) paths.add(path);
    return [...paths];
  }, [noteWriter, rows]);
  const sandboxImages = useSandboxImageUrls(client, spaceId || null, imagePaths);

  const expandedTurns = useMemo(() => [...expanded].flatMap((id) => {
    if (!id.startsWith("steps:")) return [];
    const turn = turnsById.get(id.slice("steps:".length));
    return turn?.intermediateIndex?.messagesObjectKey ? [turn] : [];
  }), [expanded, turnsById]);
  const stepQueries = useQueries({ queries: expandedTurns.map((turn) => ({ ...turnStepsQuery(client, spaceId, turn), enabled: Boolean(client) })) });
  const stepsByTurn = new Map<string, StepsState>();
  expandedTurns.forEach((turn, index) => {
    const query = stepQueries[index];
    if (!query) return;
    stepsByTurn.set(turn.id, { status: query.data ? "ready" : query.error && !query.isFetching ? "error" : "loading", content: query.data ?? null, error: query.error?.message ?? null });
  });
  const stepsSignature = expandedTurns.map((turn) => `${turn.id}:${stepsByTurn.get(turn.id)?.status}:${stepsByTurn.get(turn.id)?.content?.length ?? -1}`).join("|");

  const expandedCompactions = useMemo(() => [...expanded].flatMap((id) => {
    if (!id.startsWith("compaction:turn-compaction:")) return [];
    const turn = turnsById.get(id.slice("compaction:turn-compaction:".length));
    return turn?.intermediateIndex?.messagesObjectKey ? [turn] : [];
  }), [expanded, turnsById]);
  const compactionQueries = useQueries({ queries: expandedCompactions.map((turn) => ({ ...turnCompactionQuery(client, spaceId, turn), enabled: Boolean(client) })) });
  const compactionByTurn = new Map<string, { info: CompactionInfo | null; loading: boolean }>();
  expandedCompactions.forEach((turn, index) => {
    const query = compactionQueries[index];
    if (!query) return;
    compactionByTurn.set(turn.id, { info: query.data ?? null, loading: query.isFetching });
  });
  const compactionSignature = expandedCompactions.map((turn) => `${turn.id}:${compactionByTurn.get(turn.id)?.loading}:${compactionByTurn.get(turn.id)?.info?.summary.length ?? -1}`).join("|");

  const ctx = useMemo<NodeContext>(() => ({ theme, t, width: rowWidth, fontScale, reducedMotion: props.reducedMotion, expanded, toggles }), [expanded, fontScale, props.reducedMotion, rowWidth, t, theme, toggles]);
  const cacheRef = useRef(new Map<string, Cached>());
  // The row the Delivered line sits under, as the last build found it.
  const deliveredRef = useRef<string | null>(null);
  const { flight, forkingTurnId, retryDisabled, arrivalBaseline, speechEnabled } = props;
  const speechState = useTurnSpeechState();
  const specs = useMemo(() => {
    const buildSpecs = (deliveredId: string | null) => {
      const cache = cacheRef.current;
      const next = new Map<string, Cached>();
      const out: Record<string, TimelineRowSpec> = {};
      const base = [theme, t, rowWidth, fontScale, props.reducedMotion];
      const firstOfOwner = new Set<string>();
      const appear = arrivalAnimations(props.reducedMotion);
      const messageByKey = new Map<string, MessageRecord>();
      for (const row of rows) if (row.kind === "message") messageByKey.set(row.key, row.message);
      // A Bot's page spaces its bubbles by side and time instead of by Turn.
      const placed = bot ? [...messageByKey.values()] : [];
      const voice = (message: MessageRecord) => { const writer = noteWriter(message); return botVoice(writer ? botExchange(message, writer, spaceId) : null, writer); };
      const placements = new Map(botPlacements(placed, (message) => message.role !== "user" ? spaceId : voice(message)).map((placement, index) => [placed[index]!, placement]));
      // The last row that renders anything decides the Delivered line: a reply, steps, or a pending reply below the prompt replace it.
      let candidate: string | null = null;
      for (const row of rows) {
        const owner = row.owner ? messageByKey.get(row.owner) : undefined;
        const turnStart = !bot && row.owner !== null && !firstOfOwner.has(row.owner) && owner?.role === "user";
        if (row.owner) firstOfOwner.add(row.owner);
        const arrival = owner ? isCatchUpArrival(arrivalBaseline, owner) : false;
        const placement = row.kind === "message" ? placements.get(row.message) : undefined;
        const unseen = row.kind === "message" && row.message.id === unreadMessageId;
        const delivered = row.kind === "message" && row.message.id === deliveredId;
        // The row a Delivered line would sit under, if nothing renders after it; see `candidate` below.
        const eligible = row.kind === "message" && isDeliveredMessage(row.message) && hasRenderableMessage(row.message) && noteWriter(row.message) === null ? row.message.id : null;
        const build = (deps: unknown[], make: () => { type: string; node: TimelineNode | null; flight?: TimelineFlight; anchor?: false }) => {
          const all = [...base, turnStart, arrival, unseen, delivered, placement?.time, placement?.gap, ...deps];
          const cached = cache.get(row.key);
          if (cached && sameDeps(cached.deps, all)) {
            next.set(row.key, cached);
            out[row.key] = cached.spec;
            if (cached.visible) candidate = eligible;
            return;
          }
          const made = make();
          const visible = made.node !== null;
          if (visible) candidate = eligible;
          const node = made.node ?? EMPTY_NODE;
          const positioned = turnStart ? { type: "view" as const, style: { paddingTop: TURN_START_PADDING }, children: [node] } : placement ? botPlacedNode(ctx, made.node, placement) ?? EMPTY_NODE : node;
          const spec: TimelineRowSpec = {
            type: made.type,
            ...(made.anchor === false ? { anchor: false } : {}),
            node: unseen ? { type: "view", children: [unreadDividerNode(ctx), positioned] } : positioned,
            ...(arrival ? { appear } : {}),
            ...(made.flight ? { flight: made.flight } : {}),
          };
          next.set(row.key, { deps: all, spec, visible });
          out[row.key] = spec;
        };
        switch (row.kind) {
          case "older":
          case "newer": {
            const loading = row.kind === "older" ? props.loadingOlder : props.loadingNewer;
            build([loading], () => ({ type: "capsule", node: loadMoreNode(ctx, row.kind, loading), anchor: false }));
            break;
          }
          case "message": {
            const message = row.message;
            const sig = expandedIn(expanded, [message.id, row.key]);
            const writer = noteWriter(message);
            const exchange = writer ? botExchange(message, writer, spaceId) : null;
            if (exchange && bot) {
              const peer = botPeers.get(exchange.peer) ?? null;
              build([message, sandboxImages, sig, bot.name, peer?.name, peer?.avatarUrl], () => ({ type: "botExchange", node: botExchangeNode(ctx, message.id, exchange, bot, peer, sandboxImages) }));
            } else if (writer) {
              build([message, sandboxImages], () => ({ type: "botNote", node: botNoteNode(ctx, message, sandboxImages) }));
            } else if (message.role === "user") {
              const flies = flight && flight.matches(message) ? flight.source : null;
              build([message, retryDisabled, sig, flies], () => ({
                type: "user",
                node: hasRenderableMessage(message) ? userMessageNode(ctx, message, { local: message.meta?.optimistic === true, retryDisabled, delivered, topPadding: 0, inset: placement ? BOT_BUBBLE_INSET : undefined }) : null,
                flight: flies ? { nodeId: "bubble", ...flies, duration: motion.sendBubble.duration, easing: SEND_FLIGHT_EASING } : undefined,
              }));
            } else {
              const turnId = typeof message.meta?.turnId === "string" ? message.meta.turnId : null;
              const turn = turnId ? turnsById.get(turnId) ?? null : null;
              const canFork = Boolean(turn && canForkTurn(turn));
              const copied = copiedKey === row.key;
              const forking = forkingTurnId !== null && forkingTurnId === turnId;
              const images = replyImagePaths(message).map((path) => sandboxImages.get(path) ?? "").join("\n");
              const speech = speechEnabled && isSpeakableTurn(turn) ? (speechState.turnId === turnId ? speechState.phase : "idle") : null;
              build([message, sig, canFork, copied, forkingTurnId !== null, forking, images, speech], () => {
                const compaction = compactionFromMessage(message);
                if (compaction && (message.content ?? []).every((block) => block.type === "system_note")) return { type: "compaction", node: compactionNode(ctx, row.key, compaction) };
                if (!hasRenderableMessage(message)) return { type: "empty", node: null };
                if (message.role === "system") return { type: "system", node: systemMessageNode(ctx, message) };
                return { type: "assistant", node: assistantMessageNode(ctx, row.key, message, { copied, canFork, forkDisabled: forkingTurnId !== null, forking, sandboxImages, speech }) };
              });
            }
            break;
          }
          case "sentFrom": {
            // On a Bot's page every `say` comes from the Bot's working Chat; that link is not shown.
            const source = bot ? null : sentFrom(row.turn);
            const view = source ? relatedView(source.sessionId) : null;
            const by = bot ? null : sentBy(row.turn);
            build([source?.sessionId, view, by], () => ({ type: "related", node: source && view ? sentFromNode(ctx, source, view, displaySessionTitle) : by ? sentByNode(ctx, by) : null }));
            break;
          }
          case "sentTo": {
            const sessions = sentSessions(row.turn, spaceId);
            const views = sessions.map((session) => relatedView(session.sessionId));
            build([row.turn.meta, expandedIn(expanded, [`sentTo:${row.turn.id}`]), ...views], () => ({ type: "related", node: sentToNode(ctx, row.turn.id, sessions, relatedView, displaySessionTitle) }));
            break;
          }
          case "fork": {
            const view = forkOrigin ? relatedView(forkOrigin.ref.sessionId) : null;
            build([forkOrigin?.ref, view], () => ({ type: "fork", node: forkOrigin && view ? forkDividerNode(ctx, forkOrigin.ref, view, displaySessionTitle) : null }));
            break;
          }
          case "turnCompaction": {
            const turn = row.turn;
            const sig = expandedIn(expanded, [row.key]);
            const loaded = compactionByTurn.get(turn.id);
            const liveMessages = stream?.turnId === turn.id ? stream.intermediateMessages : undefined;
            const info = loaded?.info ?? compactionFromTurn(turn, liveMessages);
            const loading = Boolean(loaded?.loading);
            const canExpand = Boolean(info && (info.summary.length > 0 || (turn.intermediateIndex?.messagesObjectKey && client)));
            build([turn, sig, info?.summary ?? "", loading, canExpand], () => ({
              type: "compaction",
              node: info ? compactionNode(ctx, row.key, info, { canExpand, loading }) : null,
            }));
            break;
          }
          case "process": {
            const turn = row.turn;
            const sig = expandedIn(expanded, [turn.id]);
            const thinking = row.live && stream?.turnId === turn.id ? thinkingBlocks(stream.contentBlocks) : [];
            const runningCommands = props.backgroundCommands?.runningByTurn.get(turn.id) ?? [];
            const stoppingIds = props.backgroundCommands?.stoppingIds ?? EMPTY_SET;
            const bgSig = runningCommands.map((run) => `${run.id}:${run.status}:${stoppingIds.has(run.id)}`).join("|");
            const combine = (processNode: TimelineNode | null): TimelineNode | null => {
              const commandsNode = backgroundCommandsNode(ctx, runningCommands, stoppingIds);
              if (processNode && commandsNode) return { type: "view", children: [processNode, commandsNode] };
              return processNode ?? commandsNode;
            };
            if (row.live && stream?.turnId === turn.id && (stream.intermediateMessages.length > 0 || thinking.length > 0)) {
              // Collapsed, only the step count shows, so token batches do not touch this row.
              const open = expanded.has(`steps:${turn.id}`);
              build([stream.intermediateMessages, open ? stream.contentBlocks : thinking.length > 0, sig, bgSig, "live"], () => ({ type: "process", node: combine(streamingProcessNode(ctx, turn.id, stream.intermediateMessages, thinking)) }));
            } else {
              const steps = stepsByTurn.get(turn.id) ?? IDLE_STEPS;
              build([turn, sig, steps.status, steps.content, Boolean(client), bgSig], () => ({ type: "process", node: combine(turnProcessNode(ctx, turn, steps, Boolean(client))) }));
            }
            break;
          }
          case "live": {
            const show = props.liveStream && stream;
            build([show ? stream : null, show ? pacedText : null, pendingReply, row.processInRow, elapsed, expandedIn(expanded, ["live", stream?.turnId ?? "-"])], () => {
              if (show) {
                const live = stream.status === "pending" || stream.status === "streaming";
                const card = streamCardNode(ctx, { content: stream.contentBlocks, status: stream.status, runtimePhase: stream.runtimePhase, runtimeModel: stream.runtimeModel, elapsedSeconds: elapsed, streamingText: live ? pacedText : null });
                const process = row.processInRow ? null : streamingProcessNode(ctx, stream.turnId ?? "live", stream.intermediateMessages, thinkingBlocks(stream.contentBlocks));
                return { type: "live", node: { type: "view", children: process ? [process, card] : [card] } };
              }
              return { type: "live", node: pendingReply ? streamCardNode(ctx, { content: [], status: "pending", runtimePhase: null, runtimeModel: null, elapsedSeconds: elapsed, streamingText: null }) : null };
            });
            break;
          }
        }
      }
      cacheRef.current = next;
      cacheRef.current = next;
      return { keys: rows.map((row) => row.key), rows: out, candidate };
    };
    // Usually the last guess still holds, so one pass builds the rows; a changed candidate rebuilds them once more.
    let built = buildSpecs(deliveredRef.current);
    if (built.candidate !== deliveredRef.current) built = buildSpecs(built.candidate);
    deliveredRef.current = built.candidate;
    return { keys: built.keys, rows: built.rows };
    // `stepsByTurn` is summarized by `stepsSignature`; `compactionByTurn` by `compactionSignature`; `ctx` by its parts in `base`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, unreadMessageId, ctx, bot, botPeers, noteWriter, expanded, copiedKey, flight, forkingTurnId, retryDisabled, arrivalBaseline, relatedView, stream, pacedText, pendingReply, elapsed, stepsSignature, compactionSignature, props.backgroundCommands?.runningByTurn, props.backgroundCommands?.stoppingIds, props.loadingOlder, props.loadingNewer, props.liveStream, client, spaceId, forkOrigin, turnsById, sandboxImages, speechEnabled, speechState]);

  // Only descriptions whose identity changed cross the bridge.
  const sentRef = useRef(new Map<string, TimelineRowSpec>());
  const sentKeysRef = useRef<string[]>([]);
  // A call made before the native view mounts is rejected; nothing else may change to resend it.
  const [resend, setResend] = useState(0);
  const rowsFailuresRef = useRef(0);
  const rowsErrorRef = useRef<string | null>(null);
  const rowsRetryRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (rowsRetryRef.current) clearTimeout(rowsRetryRef.current); }, []);
  useEffect(() => {
    const view = nativeRef.current;
    if (!view) return;
    const changed: Record<string, TimelineRowSpec> = {};
    let any = false;
    for (const key of specs.keys) {
      const spec = specs.rows[key]!;
      if (sentRef.current.get(key) !== spec) {
        changed[key] = withoutUndefined(spec);
        any = true;
      }
    }
    const previous = sentKeysRef.current;
    const sameKeys = previous.length === specs.keys.length && previous.every((key, index) => key === specs.keys[index]);
    if (!any && sameKeys) return;
    const sent = new Map<string, TimelineRowSpec>();
    for (const key of specs.keys) sent.set(key, specs.rows[key]!);
    sentRef.current = sent;
    sentKeysRef.current = specs.keys;
    view.setRows(specs.keys, changed).then(() => { rowsFailuresRef.current = 0; rowsErrorRef.current = null; }, (error: unknown) => {
      rowsErrorRef.current = error instanceof Error ? error.message.slice(0, 300) : String(error).slice(0, 300);
      // Native kept its previous rows, so the next attempt sends every row again.
      sentRef.current = new Map();
      sentKeysRef.current = [];
      const attempt = ++rowsFailuresRef.current;
      // The first failures are logged, then every tenth: a long stall retries once a second.
      if (attempt <= 3 || attempt % 10 === 0) recordDebugEvent("chat.timeline.rows_failed", { attempt, message: error instanceof Error ? error.message.slice(0, 200) : "unknown" });
      if (rowsRetryRef.current) clearTimeout(rowsRetryRef.current);
      rowsRetryRef.current = setTimeout(() => {
        rowsRetryRef.current = null;
        setResend((count) => count + 1);
      }, Math.min(ROWS_RETRY_MAX_MS, 16 * 2 ** (attempt - 1)));
    });
  }, [specs, resend]);

  /**
   * A row node's frame in the window: the view reports it in its own coordinates. Android's frame leaves out
   * the list's lift over the keyboard (it is a translation), so that comes off here.
   */
  const measureInWindow = useCallback(async (key: string, nodeId: string): Promise<ImageViewerRect | null> => {
    const view = nativeRef.current;
    const frame = frameRef.current;
    if (!view || !frame) return null;
    const [node, offset, lift] = await Promise.all([
      view.measureNode(key, nodeId),
      new Promise<{ x: number; y: number }>((resolve) => frame.measureInWindow((x, y) => resolve({ x, y }))),
      Platform.OS === "android" ? view.getState().then((state) => state.keyboardLift) : 0,
    ]);
    return node ? { x: offset.x + node.x, y: offset.y + node.y - lift, width: node.width, height: node.height } : null;
  }, []);

  const { onCopy, onRetry, onDiscard, onFork, onSpeak, onOpenRelated, onOpenBot, onLoadOlder, onLoadNewer, onStopCommand } = props;
  const handleAction = useCallback(({ nativeEvent }: { nativeEvent: { key: string | null; action: string; nodeId: string | null; payload: Record<string, unknown> | null } }) => {
    const { key, action, nodeId, payload } = nativeEvent;
    const row = key ? rowsRef.current.find((item) => item.key === key) : undefined;
    const message = row?.kind === "message" ? row.message : undefined;
    switch (action) {
      case "toggle": {
        const id = payload?.id;
        if (typeof id !== "string") return;
        setExpanded((current) => {
          const next = new Set(current);
          if (!next.delete(id)) next.add(id);
          return next;
        });
        setToggles((current) => new Map(current).set(id, (current.get(id) ?? 0) + 1));
        return;
      }
      case "copy":
        if (message && key) {
          const text = thinkingBlocks(message.content).length > 0 ? contentText(answerBlocks(message.content)).trim() : messageText(message);
          void onCopy(text).then(() => setCopiedKey(key), () => setCopiedKey(null));
        }
        return;
      case "fork":
        if (message) onFork(message);
        return;
      case "speak":
        if (typeof message?.meta?.turnId === "string") onSpeak(message.meta.turnId);
        return;
      case "retry":
        if (message) onRetry(message);
        return;
      case "discard":
        if (message) onDiscard(message);
        return;
      case "openSession":
        if (payload && typeof payload.sessionId === "string" && typeof payload.spaceId === "string") onOpenRelated({ spaceId: payload.spaceId, sessionId: payload.sessionId, turnId: typeof payload.turnId === "string" ? payload.turnId : "" });
        return;
      case "openBot":
        if (typeof payload?.spaceId === "string") onOpenBot?.(payload.spaceId);
        return;
      case "stopTask":
        if (typeof payload?.taskRunId === "string") onStopCommand?.(payload.taskRunId);
        return;
      case "loadOlder":
        onLoadOlder();
        return;
      case "loadNewer":
        onLoadNewer();
        return;
      case "link":
        if (typeof payload?.url === "string") openLink(payload.url);
        return;
      case "openImage":
        if (Array.isArray(payload?.uris) && typeof payload.index === "number") {
          const uris = payload.uris as string[];
          // The viewer grows out of the thumbnail it was opened from; one it cannot measure opens with a fade.
          const origin: ImageViewerOrigin | undefined = key && nodeId
            ? { radius: GALLERY_THUMB_RADIUS, fit: "cover", thumbnail: typeof payload.thumbnail === "string" ? payload.thumbnail : uris[payload.index] ?? "", measure: () => measureInWindow(key, nodeId).catch(() => null) }
            : undefined;
          setImageViewerPayload({ uris, index: payload.index, zoom: false, origin });
          router.push("/image-viewer");
        }
        return;
      case "imageError":
        recordDebugEvent("chat.timeline.image_failed", { session: debugAlias("session", sessionId), stage: payload?.stage ?? null, scheme: payload?.scheme ?? null, host: payload?.host ?? null, status: payload?.status ?? null, error: payload?.error ?? null });
        return;
      case "stepsRetry":
        // A failed query refetches when its disclosure opens again.
        if (typeof payload?.turnId === "string") {
          const id = `steps:${payload.turnId}`;
          setExpanded((current) => { const next = new Set(current); next.delete(id); return next; });
          setTimeout(() => setExpanded((current) => new Set(current).add(id)), 0);
        }
        return;
    }
  }, [measureInWindow, onCopy, onDiscard, onFork, onSpeak, onLoadNewer, onLoadOlder, onOpenBot, onOpenRelated, onRetry, onStopCommand, openLink, router, sessionId]);

  useImperativeHandle(ref, () => ({
    scrollToEnd: (animated) => { void nativeRef.current?.scrollToEnd(animated); },
    scrollToMessage: async (messageKey, animated) => {
      const key = timelineTargetKey(rowsRef.current, messageKey);
      if (!key || !nativeRef.current) return false;
      return nativeRef.current.scrollToKey(key, { animated, ...TARGET_POSITION });
    },
    inspect: async () => {
      const firstKey = rowsRef.current[0]?.key ?? null;
      const native = nativeRef.current;
      return {
        rows: rowsRef.current.length,
        firstKey,
        state: native ? await native.getState() : null,
        firstFrame: native && firstKey ? await native.measureNode(firstKey, null) : null,
        rowsFailures: rowsFailuresRef.current,
        rowsError: rowsErrorRef.current,
      };
    },
  }), []);

  const { onVisibleMessages, onFollowingChange, onNearEdge, onLoad, onDragBegin, onFlightEnd, onScrollOffset, onWidth } = props;
  const scrollLogRef = useRef({ at: 0, y: 0 });
  const handleScroll = useCallback(({ nativeEvent }: { nativeEvent: TimelineScrollEvent }) => {
    onScrollOffset(chatTimelineSettledOffset(nativeEvent));
    const now = Date.now();
    if (now - scrollLogRef.current.at < SCROLL_LOG_MS) return;
    // The fields of the JS list's event, so logs from before and after the native timeline compare.
    recordDebugEvent("chat.list.scroll", {
      session: debugAlias("session", sessionId),
      offsetY: Math.round(nativeEvent.offsetY),
      deltaY: Math.round(nativeEvent.offsetY - scrollLogRef.current.y),
      contentHeight: Math.round(nativeEvent.contentHeight),
      viewportHeight: Math.round(nativeEvent.viewportHeight),
      following: nativeEvent.following,
      distanceToLatest: nativeEvent.distanceToLatest === null ? null : Math.round(nativeEvent.distanceToLatest),
      dragging: nativeEvent.dragging,
      momentum: nativeEvent.momentum,
    });
    scrollLogRef.current = { at: now, y: nativeEvent.offsetY };
  }, [onScrollOffset, sessionId]);
  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    setWidth(event.nativeEvent.layout.width);
    onWidth(event.nativeEvent.layout.width);
  }, [onWidth]);
  const contentInset = useMemo(() => ({ top: props.headerHeight + 12, bottom: props.footerHeight + 12 }), [props.footerHeight, props.headerHeight]);
  const viewportInset = useMemo(() => ({ top: props.headerHeight, bottom: props.footerHeight }), [props.footerHeight, props.headerHeight]);
  const thresholds = useMemo(() => ({ follow: CHAT_TAIL_THRESHOLD, leave: CHAT_TAIL_LEAVE_THRESHOLD, page: CHAT_PAGE_THRESHOLD, visibleFraction: 0.2, scrollEventThrottle: 100 }), []);
  const keyboard = useMemo(() => ({ enabled: !props.keyboardFrozen, coveredInset: props.keyboardCoveredInset }), [props.keyboardCoveredInset, props.keyboardFrozen]);

  return <View ref={frameRef} className="flex-1" onLayout={handleLayout} collapsable={false}>
    <NativeView
      ref={nativeRef}
      style={{ flex: 1 }}
      initialTarget={initialTarget}
      contentInset={contentInset}
      viewportInset={viewportInset}
      thresholds={thresholds}
      detached={props.hasMoreNewer}
      keyboard={keyboard}
      onRowAction={handleAction}
      onVisibleRows={({ nativeEvent }) => onVisibleMessages(visibleTimelineMessages(rowsRef.current, nativeEvent.keys))}
      onFollowingChange={({ nativeEvent }) => onFollowingChange(nativeEvent.following)}
      onNearEdge={({ nativeEvent }) => onNearEdge(nativeEvent.edge)}
      onTimelineLoad={() => onLoad()}
      onScrollPhase={({ nativeEvent }) => { if (nativeEvent.phase === "dragBegin") onDragBegin(); }}
      onFlightEnd={() => onFlightEnd()}
      onTimelineScroll={handleScroll}
      {...(Platform.OS === "ios" ? { refreshEnabled: true, refreshing: props.refreshing, onRefresh: props.onRefresh } : null)}
    />
  </View>;
});
