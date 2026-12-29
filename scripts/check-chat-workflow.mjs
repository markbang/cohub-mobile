import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { Buffer } from "node:buffer";
import { mock } from "node:test";
import ts from "typescript";
import { isDeliveredMessage, isSessionUnread, latestMessageId, latestUnreadAssistantIndex, readThrough, reachesUnread, unreadAssistantTurnCount, unreadStart } from "../src/data/chat-read-state.ts";
import { markdownPlainText } from "../src/data/markdown-plain.ts";
import { sessionActivity } from "../src/data/session-activity.ts";
import { ChatScrollTrace, setDebugTraceSink } from "../src/data/chat-scroll-trace.ts";
import { isSpeakableTurn, mergeTurnSpeech, speechIcon, speechLabelKey, turnSpeechStep } from "../src/data/turn-speech.ts";
import { composerInsertion, isLargeComposerPaste, pastedTextFileName } from "../src/data/composer-paste.ts";
import { MessageMeasurements, answerBlocks, createStreamBatch, liveReplyAnchor, rowHeightMeasurement, streamingSteps, thinkingBlocks, turnProcessSummary, viewportReferences } from "../src/data/chat-rendering.ts";
import { CHAT_FOLLOW_TAIL_ANIMATE_THRESHOLD, CHAT_FOLLOW_TAIL_MAINTAIN_THRESHOLD, CHAT_TAIL_THRESHOLD, chatFollowPinAnimated, chatListDistances, chatListViewOffset, chatMaintainScrollAtEnd, chatTailDisplaced, chatTailScrolledAway, chatTailStalled, chatTimelineSettledOffset, isChatRowVisible, nextChatTailFollowing } from "../src/data/chat-scroll.ts";
import { StreamRevealController } from "../src/data/stream-reveal.ts";
import { formatElapsed, formatMessageClock, formatThreadTime } from "../src/data/chat-format.ts";
import { shimmerGlyphs, shimmerWave } from "../src/components/shimmer.ts";
import { getComposerActionState } from "../src/data/composer-state.ts";
import { msUntilRelativeTimeChange, relativeTime } from "../src/data/relative-time.ts";
import { createForegroundGate } from "../src/data/foreground-handoff.ts";
import { delayedStatusDeadline, shownDelayedStatus, stepDelayedStatus } from "../src/data/delayed-status.ts";
import { createAttachmentUploads } from "../src/data/attachment-uploads.ts";
import { launcherShortcuts, launcherShortcutsKey } from "../src/data/launcher-shortcuts.ts";
import { incomingShareFromItems, isShareIntentPath } from "../src/data/incoming-share.ts";
import { chatLinkNavigation } from "../src/data/chat-link-navigation.ts";
import { chatOpenAction, dropRepeatedTopPush, focusedRouteKeys, leftPaneWidth, selectedChatId, showsPaneBack, splitMode, splitRoutes } from "../src/data/split-navigation.ts";
import { RADIUS, TEXT_RAMP, darkPalette, lightPalette, pureBlackOverrides } from "../src/design/tokens.ts";
import { imageViewerFlightStart, imageViewerOriginUsable, imageViewerPageIndex } from "../src/data/image-viewer.ts";
import { arrivedKeys, listContinuityChange, withLeavingRows } from "../src/data/list-continuity.ts";
import { collapsedComposerHeight, composerColumnsPerLine, COMPOSER_CHROME_HEIGHT, COMPOSER_CONTROL_ROW_HEIGHT, COMPOSER_CONTROL_SIZE, COMPOSER_ONE_ROW_HEIGHT, COMPOSER_ROW_GAP, COMPOSER_TEXT_PADDING, COMPOSER_TOP_PADDING, composerCapsuleRadius, composerFieldPaddingX, composerTextMeasure, estimateComposerContentHeight, getComposerLayout, shouldAutoExpandComposer } from "../src/ui/composer-layout.ts";
import { BUBBLE_META_GAP, bubbleTextLines, getBubbleMaxWidth, getBubbleMetaLayout, getReplyContentWidth, getReplyRowWidth } from "../src/ui/message-bubble-layout.ts";
import { getComposerMenuLayout } from "../src/ui/composer-menu-layout.ts";
import { isUsableKeyboardFrame, keyboardOverlap } from "../src/ui/keyboard-frame.ts";
import { getAnchoredMenuLayout } from "../src/ui/anchored-menu-layout.ts";
import { collapsedTitlePlacement } from "../src/ui/large-title-layout.ts";
import { createNewChatDraft } from "../src/data/new-chat-draft.ts";
import { BOT_BUBBLE_INSET, BOT_TIME_GAP_MS, BOT_TURN_GAP, botContextWindow, botContextWindowFrom, botDirectory, botEntries, botExchange, botExchangeText, botMessageSpace, botModelFrom, botNoteSpace, botPlacements, botVoice, isBotSpace, latestBotNote, pinnedBotEntries, PRIMARY_BOT_SLUG, relayContent, turnModelSelection } from "../src/data/bot-mode.ts";
import { firstCatalogModel } from "../src/model-catalog.ts";
import { createSendFlight, interpolateSendBubbleRect, isSendBubbleMessage, measureSendBubbleSource } from "../src/ui/send-bubble-motion.ts";
import { PREVIEW_EDGE, previewLayout, previewPosition, previewWords } from "../src/ui/text-preview-layout.ts";
import { motion } from "../src/motion.ts";
import { getResourcePinState, invalidateResourcePinReads, isResourcePinned, setResourcePin } from "../src/data/resource-pins.ts";
import { createOptimisticWrites } from "../src/data/optimistic-write.ts";
import { canForkTurn, createCohubClient } from "@neta-art/cohub";
import { watchDisplay } from "../src/data/live-display.ts";
import { createDisplayTouch, DISPLAY_TOUCH } from "../src/data/display-touch.ts";
import { containedRect, FIT_CAMERA, followCamera, hitsField, moveCursor, revealField, toDisplayPoint, toSurfacePoint, typedEvents, zoomCamera } from "../src/data/display-control.ts";
import { hasFinalAssistantForTurn, isActiveTurnStatus, isTerminalTurnStatus, liveStreamStatusFromPatch, pendingStreamForTurn, shouldShowLiveStream, streamRecoveryFromTail } from "../src/data/chat-stream.ts";
import { fetchSessionLabels, fetchLabelSessionIds, formatLabelRef, toUserSessionLabels } from "../src/data/session-labels.ts";
import { sessionAttribution, sessionInitiatorFilterKeys, sessionInitiatorOf } from "../src/data/session-initiator.ts";
import { chatThreadPlaceholder, claimedFailedSends, compactionInsertsTurn, isCompactionRecord, failedSendDraft, failedSendMessage, isAwaitingSubmit, isFailedSend, isLocalSend, isSubmittingSend, placeAwaitingSends, settleInterruptedSends, submitAwaitingSend, mergeDisplayMessages, mergeTurnWindows, messageIndexForTurn, messageRowKey, messagesFromTurns, messagesInWindow, nextTurnSequence, noteWindowTail, turnFitsWindow, turnSequenceForMessage, turnWindowsJoin, withFallbackUserContent, withTurnSequences } from "../src/data/session-history.ts";
import { compactionFromMessage, compactionFromTurn, compactionStats, isCompactionMessage, turnCompactionCount } from "../src/data/compaction.ts";
import { createDictationQueue } from "../src/data/dictation-queue.ts";
import { estimateGeneration, generate, generationTaskIds, textGenerationModels } from "../src/data/chat-generation.ts";
import { askAnswers, asksKey, rememberAsk, resolveAsk, togglePick } from "../src/data/session-asks.ts";
import { appendVoiceText } from "../src/data/voice-append.ts";
import { mapRemoteSearchResults, normalizeSearchQuery } from "../src/data/session-search.ts";
import { DEVICE_CLI, deviceCliStateKey, shouldInstallDeviceCli } from "../src/data/device-cli.ts";
import { accessTokenExpiresAt, conflictedDeviceRuntimes, deviceDisplayStateKey, deviceFolderName, deviceRuntimeRefusalKey, deviceRuntimeStateKey, isDeviceRuntimeRunning, runtimeGatewayOrigin } from "../src/data/device-runtime.ts";
import { applySpaceToSessionSummaries, listAllSpaces, selectSpaceList, recentSpaceVisits, SPACE_VISIT_MAX_AGE_MS } from "../src/data/space-list.ts";
import { createSessionLifecycle } from "../src/data/session-lifecycle.ts";
import { reconcileSessionHead } from "../src/data/session-list-sync.ts";
import { invalidateScopes } from "../src/data/query-scopes.ts";
import { backgroundCommandToolCall, isCommandRunning, mergeTaskRuns, refreshTaskRuns, runCommandTermination, runCommandText } from "../src/data/task-sync.ts";
import { createStore } from "zustand/vanilla";
import { focusManager, keepPreviousData, onlineManager, QueryClient, QueryObserver } from "@tanstack/react-query";
import { emptyRunningSessions, loadRunningSessions, parseCachedRunningSessions, reconcileRunningSessions, runningSessionCandidates } from "../src/data/running-sessions.ts";
import { createSpaceRealtime } from "../src/data/space-realtime.ts";
import { spaceRealtimeChange, userSessionRealtimeChange } from "../src/data/space-realtime-events.ts";
import { DEFAULT_SESSION_FILTER_MINUTES, getSessionStatus, sessionListStatus, hasMoreRecentSessions, isSessionInFilterWindow, latestTurn, loadSessionLatestTurns, parseSessionFilterMinutes, reconcileLatestTurn, reconcileTurnStatusPatch, sessionFilterCutoff, sessionPageState } from "../src/data/session-status.ts";
import { createSendQueue, followupPreviewText, isQueuedMessageTurn, joinReturnedDraft, queuedFollowupTurns, queuedTurnDraftText, followupQueueItems, isOptimisticFollowup, isSendQueueItem, shouldQueueFollowup } from "../src/data/followup-queue.ts";
import { classifySaveConflict, isEditableTextFile, isFileConflictError, isMarkdownFile } from "../src/data/code-file.ts";
import { detectCodeLanguage, resolveCodeLanguage } from "../src/data/code-language.ts";
import { StreamingCodeTokenizer } from "../src/data/code-highlight-stream.ts";
import { connectionDisplayState, createRealtimeRecovery, createSessionResyncCoordinator, isTransportRecovery } from "../src/data/session-reconnect.ts";
import { PANEL_SWIPE_ACTIVATION_PX, PANEL_SWIPE_VERTICAL_SLOP_PX, panelForScrollOffset, panelSwipeTarget } from "../src/data/space-panel-pager.ts";
import { createLimiter } from "../src/data/space-session-counts.ts";
import { cacheRetentionCutoff, DEFAULT_CACHE_RETENTION } from "../src/data/cache-retention.ts";
import { changedFiles, diffRuns, editDiffLines, formatToolCallCaption, summarizeToolCall, toolCallPreview, toolInputDetails } from "../src/data/tool-call.ts";
import { forkPoint, forkSessionTurn } from "../src/data/session-fork.ts";
import { buildSessionForkTree, mergeSessionForks, realtimeSessionFork } from "../src/data/session-fork-tree.ts";
import { SETUP_STATUS, sandboxSetupInfo, sandboxSetupLogPaths, sandboxSetupStatus } from "../src/data/sandbox-setup.ts";
import { isMachineRootPath, isOwnedMachine, machineFolderName, machinePlatformName, machineRunState, machineSpaceState, parseMachinePort } from "../src/data/machines.ts";
import { appendWalletActivity, formatUsd, walletProductBalanceUsd } from "../src/data/space-wallet.ts";
import { nextCronRuns, parseCron, summarizeCron } from "../src/data/cron.ts";
import { EMPTY_ACCOUNT_REGISTRY, accountIdFor, accountUserKey, getActiveAccount, hasDevAccount, parseAccountRegistry, removeAccount, serializeAccountRegistry, sortAccounts, switchActiveAccount, updateAccountProfile, upsertAccount, vaultSlotFor } from "../src/auth/accounts.ts";
import { appDevicesRequest, appHostScript, appNavigationRequest, appRuntimeSignal, readAppHostMessage } from "../src/data/app-host.ts";
import { dailyViews, promotionUrl, withCohubBar } from "../src/data/app-manage.ts";
import { imageThumbnailUrl, modelFormat } from "../src/data/media.ts";
import { createRelatedSessionStore, sentBy, sentFrom, sentSessions } from "../src/data/related-sessions.ts";
import { fileImageUri, resolveSandboxImage, sandboxImageQuery } from "../src/data/sandbox-images.ts";
import { COHUB_WEB_ORIGIN_SOURCE as MESSAGE_LINK_ORIGIN_SOURCE, messageMarkdownImages, resolveMessageLink, workspaceFilePath } from "../src/data/message-links.ts";
import { isSvgImageUrl, parseMarkdownFrontmatter, parseSvgDimensions, prepareMarkdownDocument, resolveDocumentLink, resolveDocumentWorkspacePath } from "../src/data/markdown-document.ts";
import { applyInboxChanged, applyInboxRead, hasInboxUnreadFor, INBOX_SUMMARY_KEY, inboxCopy, inboxListKey, inboxTarget, inboxUnreadLabel, isInboxChanged, markInboxRead, upsertInboxItems } from "../src/data/inbox.ts";
import { applyComposerDisplayEdit, COHUB_WEB_ORIGIN_SOURCE, draftMentions, extractSpaceMentions, machineSuggestions, mentionDisplayText, detectSpaceMentionTrigger, findCohubLinks, restoreDraftMentions, insertSpaceMention, replaceCohubLinks, selectSpaceMentionSuggestions, textMatchScore } from "../src/data/space-mentions.ts";
import { androidUpdateApkUrl, selectYaotaAndroidUpdate, validateAndroidUpdateAsset, verifyAndroidUpdateIntegrity } from "../src/data/update-assets.ts";
import { isSettingsSection, settingsMenu } from "../src/data/settings-navigation.ts";
import { colorWithOpacity } from "../src/design/color.ts";
import { parseBrowserPreference } from "../src/data/browser-preference.ts";
import { authorizationInput, channelHealthState, createSettingsChannel, createAuthorizationPoller, isChannelProvider, missingChannelField } from "../src/data/channel-settings.ts";

import { activityContributorName, activityRange, localDateKey, tokenDays } from "../src/data/activity.ts";
import { installSpaceMod } from "../src/data/space-mods.ts";
import { detectSlashCommandTrigger, insertSlashCommand, selectSlashCommandItems, slashCommandLabel, slashCommandText, slashCommandTriggerGlyph } from "../src/data/slash-commands.ts";
import { approvalModeFromTurns, canUseRuntimeHarness, continuesSessionRequest, fastServiceTier, harnessOptions, localCommandsForHarness, requestedRuntimeModel, runtimeHarnessFromTurn, usageLimitsForHarness } from "../src/data/runtime.ts";
import { RELEASE_GRACE_MS, ToastClock, pushToast, toastDuration } from "../src/data/toast-queue.ts";

const flushSync = async () => { for (let tick = 0; tick < 20; tick++) await Promise.resolve(); };
mock.timers.enable({ apis: ["setTimeout", "Date"], now: 0 });
try {
  const expired = [];
  const clock = new ToastClock((key) => expired.push(key));
  clock.start("first", 3200);
  clock.mount("card-a");
  clock.hold("card-a", true);
  // iOS remounts the overlay for a new toast mid-press: the old card's unmount runs before its queued hold lands.
  clock.unmount("card-a");
  clock.hold("card-a", true);
  clock.mount("card-b");
  clock.start("second", 3200);
  mock.timers.tick(3200);
  assert.deepEqual(expired, ["first", "second"], "a hold reported after its card unmounted cannot pause toasts forever");

  clock.start("held", 3200);
  mock.timers.tick(3000);
  clock.hold("card-b", true);
  clock.mount("card-c");
  clock.hold("card-c", true);
  clock.unmount("card-c");
  mock.timers.tick(10000);
  assert.deepEqual(expired, ["first", "second"], "the clock stays paused while any mounted card still holds it");
  clock.hold("card-b", false);
  mock.timers.tick(RELEASE_GRACE_MS - 1);
  assert.deepEqual(expired, ["first", "second"], "a toast nearly out of time when released still gets the grace period");
  mock.timers.tick(1);
  assert.deepEqual(expired, ["first", "second", "held"], "releasing the last hold resumes with at least the grace period");
  clock.stopAll();
} finally { mock.timers.reset(); }

const runningFixture = { id: "ancient", spaceId: "space", title: "Old running Chat", lastMessageAt: "2020-01-01T00:00:00Z", updatedAt: "2020-01-01T00:00:00Z", activeTurn: { id: "active", status: "running" } };
const slowRunningTail = Promise.withResolvers();
const runningProgress = [];
const progressiveRunning = loadRunningSessions({ user: { listSessions: async (options) => options.cursor ? slowRunningTail.promise : { sessions: [runningFixture], pageInfo: { hasMore: true, nextCursor: "slow-tail" } } } }, {
  signal: new AbortController().signal,
  onPage: (page) => runningProgress.push(page),
});
await flushSync();
assert.equal(runningProgress.length, 1, "the first Running page publishes without waiting for historical pages");
assert.deepEqual(runningProgress[0], [runningFixture]);
slowRunningTail.resolve({ sessions: [], pageInfo: { hasMore: false, nextCursor: null } });
assert.deepEqual(await progressiveRunning, [runningFixture]);
const discoveryPages = [];
const accountRunning = await loadRunningSessions({ user: { listSessions: async (options) => {
  discoveryPages.push(options);
  if (!options.cursor) return { sessions: Array.from({ length: 60 }, (_, index) => ({ ...runningFixture, id: String(index), activeTurn: null })), pageInfo: { hasMore: true, nextCursor: "older" } };
  if (options.cursor === "older") return { sessions: [], pageInfo: { hasMore: true, nextCursor: "oldest" } };
  return { sessions: [runningFixture], pageInfo: { hasMore: false, nextCursor: null } };
} } }, { initiator: ["human"], signal: new AbortController().signal });
assert.deepEqual(accountRunning, [runningFixture], "Running discovery reaches older pages and never stops at a time window");
assert.equal(discoveryPages.length, 3);
assert.ok(discoveryPages.every((page) => page.initiator[0] === "human"), "initiator membership is filtered by the server on every page");
for (const malformed of [
  { sessions: [{ ...runningFixture, activeTurn: undefined }], pageInfo: { hasMore: false } },
  { sessions: [runningFixture] },
  { sessions: [], pageInfo: { hasMore: true, nextCursor: null } },
]) await assert.rejects(loadRunningSessions({ user: { listSessions: async () => malformed } }, { signal: new AbortController().signal }), /server|pagination/);
await assert.rejects(loadRunningSessions({ user: { listSessions: async () => ({ sessions: [], pageInfo: { hasMore: true, nextCursor: "same" } }) } }, { signal: new AbortController().signal }), /did not advance/);
const discoveryAbort = new AbortController();
let discoveryReads = 0;
await assert.rejects(loadRunningSessions({ user: { listSessions: async () => {
  discoveryReads++;
  discoveryAbort.abort();
  return { sessions: [runningFixture], pageInfo: { hasMore: true, nextCursor: "next" } };
} } }, { signal: discoveryAbort.signal }), /cancelled/);
assert.equal(discoveryReads, 1, "background/account cancellation stops after the in-flight page without publishing partial results");

const cacheScanAt = Date.parse("2026-10-20T00:00:00Z");
const cachedRunning = parseCachedRunningSessions(JSON.stringify([
  runningFixture,
  { ...runningFixture, id: "settled", activeTurn: null },
  { id: "broken" },
]), cacheScanAt, cacheScanAt + 1000);
assert.equal(cachedRunning.sessions.length, 2);
assert.equal(parseCachedRunningSessions(JSON.stringify([runningFixture]), cacheScanAt, cacheScanAt + 31 * 24 * 60 * 60 * 1000), null, "stale Running snapshots are ignored");
assert.equal(parseCachedRunningSessions("not json", cacheScanAt, cacheScanAt), null);
assert.deepEqual(
  reconcileRunningSessions(
    [{ ...runningFixture, id: "web", source: "web", updatedAt: "2026-10-20T00:00:00Z" }],
    [{ ...runningFixture, id: "web", source: "web", updatedAt: "2026-10-19T00:00:00Z" }, { ...runningFixture, id: "older", source: "web" }],
  ).map((session) => [session.id, session.updatedAt]),
  [["web", "2026-10-20T00:00:00Z"], ["older", "2020-01-01T00:00:00Z"]],
  "server rows win and cached rows fill an unfinished scan",
);
assert.deepEqual(reconcileRunningSessions([], [{ ...runningFixture, activeTurn: null }]), [], "settled cached rows are not candidates");

const roomListeners = new Map();
const roomJoins = [];
const roomLeaves = [];
const roomEvents = [];
const roomErrors = [];
const realtime = createSpaceRealtime({
  subscribe: (id, listener) => { roomJoins.push(id); roomListeners.set(id, listener); return () => roomLeaves.push(id); },
  event: (event) => roomEvents.push(event), error: (error) => roomErrors.push(error),
});
const closeRoomA = realtime.watch(["space", "space"]);
const closeRoomB = realtime.watch(["space"]);
assert.equal(roomJoins.length, 0, "inactive apps do not join Space rooms");
realtime.setActive(true);
assert.deepEqual(roomJoins, ["space"], "multiple focused readers share one SDK subscription");
const removedRoomListener = roomListeners.get("space");
closeRoomA();
assert.equal(roomLeaves.length, 0);
realtime.setActive(false);
removedRoomListener({ type: "space.fs.changed", spaceId: "space", payload: {} });
assert.equal(roomEvents.length, 0, "released/background callbacks cannot update state");
realtime.setActive(true);
assert.equal(roomJoins.length, 2);
roomListeners.get("space")({ type: "system.subscribe.error", payload: { rejected: [{ room: "space:space" }] } });
assert.match(roomErrors.at(-1), /access was rejected/);
const releaseMany = realtime.watch(Array.from({ length: 12 }, (_, id) => `room-${id}`));
assert.equal(roomJoins.length - roomLeaves.length, 10, "room budget counts distinct Space IDs");
closeRoomB();
assert.equal(roomJoins.length - roomLeaves.length, 10, "freeing one room admits the next interested Space");
releaseMany();
realtime.dispose();
assert.equal(roomJoins.length, roomLeaves.length);
assert.deepEqual(spaceRealtimeChange({ type: "session.turn.patch", spaceId: "space", sessionId: "chat", payload: {} }), { exact: [], prefixes: [] }, "token patches never trigger HTTP invalidations");
const fileChange = spaceRealtimeChange({ type: "space.fs.changed", spaceId: "space", payload: {} });
assert.deepEqual(fileChange.prefixes, ["space:space:files:"]);
assert.equal(fileChange.exact.length, 0, "file changes do not refetch unrelated task/resource sections");
const finishedTask = spaceRealtimeChange({ type: "task.updated", spaceId: "space", payload: { task: { id: "task", status: "completed" } } });
assert.ok(finishedTask.exact.includes("task:task") && finishedTask.exact.includes("space:space:resources"));
assert.deepEqual(spaceRealtimeChange({ type: "app.domain.updated", spaceId: "space", payload: { domain: { id: "d", appId: "app" } } }).exact, ["app:app:domains"]);
assert.deepEqual(spaceRealtimeChange({ type: "app.domain.removed", spaceId: "space", payload: { appId: "app", domainId: "d" } }).exact, ["app:app:domains"]);
assert.throws(() => spaceRealtimeChange({ type: "app.domain.removed", spaceId: "space", payload: {} }), /Invalid realtime App domain/);
const statusChange = spaceRealtimeChange({ type: "session.turn.updated", spaceId: "space", sessionId: "chat", payload: { turn: { id: "turn", sequence: 2, status: "running", updatedAt: "2026-09-16T00:00:00Z" } } });
assert.equal(statusChange.turn.status, "running");
const failedTurn = spaceRealtimeChange({ type: "session.turn.updated", spaceId: "space", sessionId: "chat", payload: { turn: { id: "turn", sequence: 2, status: "failed", errorMessage: "model overloaded" } } });
assert.equal(failedTurn.turn.errorMessage, "model overloaded", "a settled Turn carries its reason to the row instead of the empty preview");
// The list row reads the elapsed clock and reason from the Turn already fetched for its status.
const t = (key, vars = {}) => key + (Object.keys(vars).length ? ` ${JSON.stringify(vars)}` : "");
const running = sessionActivity({ activeTurn: { id: "turn", sequence: 2, status: "running", provider: null, model: null, startedAt: "2026-01-01T00:00:00Z", anchorUserMessageId: null } }, { status: "running", latestTurn: null, live: null, t, now: Date.parse("2026-01-01T03:05:00Z") });
assert.equal(running.text, 'ui.status.running session.activity.elapsedHours {"hours":3}', "running rows show elapsed buckets");
assert.equal(sessionActivity({ activeTurn: null }, { status: "failed", latestTurn: { id: "turn", sequence: 2, status: "failed", updatedAt: "2026-01-01T00:00:00Z", errorMessage: "model overloaded" }, live: null, t }).text, "ui.status.failed · model overloaded", "the fetched Turn explains a failed row");
assert.equal(sessionActivity({ activeTurn: null, lastTurnIssue: { turnId: "turn", sequence: 2, status: "interrupted", reason: "billing", errorMessage: null } }, { status: "stopped", latestTurn: null, live: null, t }).text, "session.activity.billingStopped", "a run stopped for an empty balance says why");
assert.equal(approvalModeFromTurns([{ executionKind: "agent", meta: { harness: "codex", approvalMode: "read_only" } }, { executionKind: "note", meta: { harness: "codex", approvalMode: "auto" } }], "codex"), "read_only", "notes never set the approval mode");
const settledLocalTurn = { executionKind: "agent", provider: "anthropic", model: "claude-opus-4-8-20261101", meta: { harness: "claude", provider: "claude", model: "opus", requestedThinkingLevel: "high" } };
assert.deepEqual(requestedRuntimeModel([settledLocalTurn], "claude"), { provider: "claude", id: "opus", thinkingLevel: "high" }, "a settled local Turn restores the model it asked for, not the id the Harness reported");
assert.equal(requestedRuntimeModel([settledLocalTurn, { executionKind: "agent", provider: "anthropic", model: "claude-sonnet-5", meta: { harness: "claude" } }], "claude"), null, "a request that named no model leaves the Harness default");
assert.deepEqual(requestedRuntimeModel([settledLocalTurn, { executionKind: "note", meta: { harness: "claude" } }, { executionKind: "agent", meta: { harness: "codex", provider: "openai", model: "gpt-5" } }], "claude"), { provider: "claude", id: "opus", thinkingLevel: "high" }, "notes and other Harnesses do not change a Harness's model");
assert.deepEqual([fastServiceTier({ defaultServiceTier: "priority" }, false), fastServiceTier(null, false), fastServiceTier(null, true)], ["default", undefined, "priority"], "turning Fast off only says so where it is the default");
assert.deepEqual(spaceRealtimeChange({ type: "space.session.approvals.changed", spaceId: "space", sessionId: "chat", payload: { sessionId: "chat" } }).exact, ["session:chat:approvals"]);
assert.equal(sessionActivity({ activeTurn: null, lastTurnIssue: null }, { status: "idle", latestTurn: { id: "turn", sequence: 2, status: "completed", updatedAt: "2026-01-01T00:00:00Z", assistantText: "done" }, live: null, t }), null, "finished rows fall back to the preview");
assert.ok(statusChange.prefixes.includes("chats") && !statusChange.prefixes.includes("running:"), "Turn events update Running in place instead of rescanning the account");
assert.throws(() => spaceRealtimeChange({ type: "session.updated", spaceId: "space", sessionId: "chat", payload: { session: { id: "other", spaceId: "space" } } }), /Invalid realtime/);
assert.throws(() => spaceRealtimeChange({ type: "session.turn.updated", spaceId: "space", sessionId: "chat", payload: { turn: { id: "turn", status: "bogus" } } }), /Invalid realtime/);
const userTurnProjection = { type: "session.turn.updated", spaceId: "unwatched", sessionId: "chat", payload: { turn: { id: "turn", sessionId: "chat", sequence: 3, status: "completed", executionKind: "agent", updatedAt: "2026-10-12T00:00:00Z", errorMessage: null, summary: {}, meta: { userMessageId: null } } } };
const listedUserTurn = userSessionRealtimeChange(userTurnProjection, (id) => id === "chat");
assert.deepEqual(listedUserTurn.turn, { id: "turn", sequence: 3, status: "completed", updatedAt: "2026-10-12T00:00:00Z", errorMessage: null }, "user-room Turn projections update status for Chats in unwatched Spaces");
assert.deepEqual([listedUserTurn.exact, listedUserTurn.prefixes], [[], []], "a held Chat reconciles a user-room projection without HTTP reads");
assert.deepEqual(userSessionRealtimeChange(userTurnProjection, () => false).prefixes, ["chats"], "an unloaded Chat refreshes the list head; Running admits it with a single Chat read");
const userSnapshot = userSessionRealtimeChange({ type: "session.updated", spaceId: "unwatched", sessionId: "chat", payload: { session: { id: "chat", spaceId: "unwatched", updatedAt: "2026-10-12T00:00:01Z", latestMessageText: "done", lastMessageAt: "2026-10-12T00:00:01Z" } } }, () => true);
assert.equal(userSnapshot.session.latestMessageText, "done");
{
  const session = { ...userSnapshot.session, initiator: "human", originInitiator: "agent", awaitingInput: { approval: null, asks: { count: 1, expiresAt: null } }, awaitingInputReadAt: userSnapshot.session.updatedAt };
  const changed = userSessionRealtimeChange({ type: "session.updated", spaceId: session.spaceId, sessionId: session.id, payload: { session, changed: ["awaitingInput"] } }, () => true);
  assert.deepEqual(changed.exact, ["session:chat:asks", "session:chat:approvals"]);
  assert.equal(sessionActivity(changed.session, { status: "idle", t }).text, "ask.waiting");
  assert.deepEqual([sessionInitiatorOf(changed.session), sessionAttribution(changed.session)], ["human", "agent"], "a human reply moves the Chat but keeps the Agent badge");
  const suspended = userSessionRealtimeChange({ ...userTurnProjection, payload: { turn: { ...userTurnProjection.payload.turn, status: "suspended" } } }, () => true).turn;
  assert.equal(getSessionStatus(suspended.status), "running");
  assert.equal(isActiveTurnStatus(suspended.status), true);
  assert.equal(shouldQueueFollowup([suspended]), true);
  assert.equal(sessionActivity({ activeTurn: suspended }, { status: "running", t }).text, "ask.waiting");
  assert.deepEqual(spaceRealtimeChange({ type: "space.runtime.changed", spaceId: "s" }).exact, ["space:s:runtime"]);
}
assert.deepEqual(userSessionRealtimeChange({ type: "space.fs.changed", spaceId: "unwatched", payload: {} }, () => false), { exact: [], prefixes: [] }, "user-room handling ignores Space-only events delivered on the shared socket");
assert.deepEqual(userSessionRealtimeChange({ type: "session.turn.patch", spaceId: "unwatched", sessionId: "chat", payload: {} }, () => false), { exact: [], prefixes: [] }, "assistant stream patches never reach list status");
assert.throws(() => userSessionRealtimeChange({ ...userTurnProjection, payload: { turn: { id: "turn", status: "bogus" } } }, () => true), /Invalid realtime/);
const activeTurnPatch = { type: "session.updated", spaceId: "unwatched", sessionId: "chat", payload: { session: { id: "chat", spaceId: "unwatched", activeTurn: { id: "turn", sequence: 4, status: "running" }, activeTurnSequence: 4, lastTurnIssue: null }, changed: ["activeTurn", "activeTurnSequence", "lastTurnIssue"] } };
assert.equal(spaceRealtimeChange(activeTurnPatch).session, undefined, "an activeTurn-only update has no revision to order metadata");
assert.deepEqual(userSessionRealtimeChange(activeTurnPatch, () => true), { exact: [], prefixes: [], sessionId: "chat" }, "an activeTurn-only update is accepted, not reported as invalid metadata");
assert.throws(() => spaceRealtimeChange({ ...activeTurnPatch, payload: { session: { ...activeTurnPatch.payload.session, updatedAt: "not-a-date" } } }), /Invalid realtime Chat metadata/);
assert.equal(spaceRealtimeChange({ type: "session.updated", spaceId: "space", sessionId: "chat", payload: { session: { id: "chat", spaceId: "space", updatedAt: "2026-11-06T00:00:00Z", archivedAt: "2026-11-06T00:00:00Z" } } }).session.archivedAt, "2026-11-06T00:00:00Z", "archive state reaches held rows");

const syncRows = Array.from({ length: 120 }, (_, index) => ({ id: String(1000 - index), spaceId: "space", lastMessageAt: new Date(200000 - index * 1000).toISOString(), updatedAt: new Date(200000 - index * 1000).toISOString() }));
const newHeadRow = { ...syncRows[0], id: "new", lastMessageAt: new Date(201000).toISOString(), updatedAt: new Date(201000).toISOString() };
const mergedHead = reconcileSessionHead(syncRows, [newHeadRow, ...syncRows.slice(0, 59)], true, 300000);
assert.equal(mergedHead.length, 121, "refreshing the first page retains loaded older pages");
assert.ok(mergedHead.some((row) => row.id === syncRows.at(-1).id));
const removedHead = reconcileSessionHead(syncRows, syncRows.slice(1, 61), true, 300000);
assert.ok(!removedHead.some((row) => row.id === syncRows[0].id), "missing rows within the authoritative head boundary are removed");
const eventRow = { ...syncRows[0], updatedAt: new Date(400000).toISOString(), title: "newer event" };
assert.equal(reconcileSessionHead([eventRow], [syncRows[0]], false, 300000)[0].title, "newer event");
assert.equal(reconcileSessionHead([eventRow], [], false, 300000).length, 1, "an event received after the read started survives an empty snapshot");
assert.equal(reconcileSessionHead(syncRows, [], false, 300000).length, 0);
assert.equal(reconcileSessionHead(syncRows, [], true, 300000), syncRows, "an empty nonterminal page cannot prove that cached rows were deleted");

assert.equal(isSettingsSection("channels"), true);
for (const invalid of [undefined, ["channels"], "constructor", "__proto__", "appearance"]) assert.equal(isSettingsSection(invalid), false);
const settingsItems = settingsMenu.flatMap((group) => group.items);
assert.equal(new Set(settingsItems.map((item) => item.href)).size, settingsItems.length);
assert.ok(settingsItems.some((item) => item.href === "/settings/storage"));
assert.ok(settingsItems.some((item) => item.href === "/settings/channels"));
assert.ok(settingsItems.some((item) => item.href === "/settings/browser"));
assert.equal(parseBrowserPreference(null), "system");
assert.equal(parseBrowserPreference("in-app"), "in-app");
assert.throws(() => parseBrowserPreference("embedded"), /Invalid browser preference/);
assert.ok(!readFileSync(new URL("../src/components/SettingsScreen.tsx", import.meta.url), "utf8").includes('accessibilityRole="tab"'));
assert.equal(isChannelProvider("wechat"), true);
for (const invalid of ["web", "unknown", ["discord"], undefined]) assert.equal(isChannelProvider(invalid), false);
const channelDraft = { name: " My bot ", token: " token ", appId: " app ", secret: " secret ", brand: "lark" };
assert.equal(missingChannelField("discord", { ...channelDraft, name: " " }), "name");
assert.equal(missingChannelField("discord", { ...channelDraft, token: " " }), "token");
assert.equal(missingChannelField("qq", { ...channelDraft, appId: " " }), "appId");
assert.equal(missingChannelField("feishu", { ...channelDraft, secret: " " }), "secret");
assert.equal(missingChannelField("wechat", { ...channelDraft, token: "", appId: "", secret: "" }), null);
const channelCreates = [];
const channelClient = { connections: { create: async (input) => channelCreates.push(input) } };
for (const provider of ["discord", "feishu", "qq"]) await createSettingsChannel(channelClient, provider, channelDraft);
assert.deepEqual(channelCreates, [
  { connector: "discord_bot", fields: { token: "token" } },
  { connector: "feishu_bot", fields: { appId: "app", appSecret: "secret", brand: "lark" } },
  { connector: "qq_bot", fields: { appId: "app", clientSecret: "secret" } },
]);
await assert.rejects(createSettingsChannel(channelClient, "discord", { ...channelDraft, token: "" }), /token is required/);
assert.equal(channelCreates.length, 3, "invalid channel credentials never reach the SDK");
await createSettingsChannel(channelClient, "telegram", channelDraft);
await createSettingsChannel(channelClient, "dingtalk", channelDraft);
assert.deepEqual(channelCreates.slice(3), [{ connector: "telegram_bot", fields: { token: "token" } }, { connector: "dingtalk_bot", fields: { clientId: "app", clientSecret: "secret" } }]);
for (const [provider, connector] of [["slack", "slack_bot"], ["google", "google"], ["github", "github"]]) assert.deepEqual(authorizationInput(provider, channelDraft), { connector });
assert.deepEqual(authorizationInput("feishu_user", channelDraft), { connector: "feishu", fields: { appId: "app", appSecret: "secret", brand: "lark" } });
assert.equal(channelHealthState({ status: "active", channels: [] }), "unbound");
assert.equal(channelHealthState({ status: "active", channels: [{ spaceId: "space" }] }), "connecting");
assert.equal(channelHealthState({ status: "needs_reauth", channels: [] }), "error");
assert.equal(channelHealthState({ health: { state: "error" } }), "error");

const loginEvents = [];
const loginRequests = [];
const loginRequest = (sessionKey, verifyCode) => new Promise((resolve, reject) => loginRequests.push({ input: { sessionKey, verifyCode }, resolve, reject }));
const loginPoller = createAuthorizationPoller({ getAuthorization: loginRequest, submitAuthorizationCode: loginRequest });
const reportLogin = (status) => loginEvents.push(status);
const reportLoginError = (error) => loginEvents.push(error);
const flushLogin = async () => { await Promise.resolve(); await Promise.resolve(); };
mock.timers.enable({ apis: ["setTimeout", "Date"], now: 1000 });
loginPoller.start("old", 20000, reportLogin, reportLoginError);
loginPoller.stop();
loginRequests[0].resolve({ state: "completed" });
await flushLogin();
assert.equal(loginEvents.length, 0, "leaving the screen suppresses a late success");
loginPoller.start("new", 20000, reportLogin, reportLoginError);
loginRequests[1].resolve({ state: "code_required" });
await flushLogin();
mock.timers.tick(1200);
assert.equal(loginRequests.length, 2, "verification pauses polling");
loginPoller.start("new", 20000, reportLogin, reportLoginError, "123456");
assert.deepEqual(loginRequests[2].input, { sessionKey: "new", verifyCode: "123456" });
loginRequests[2].resolve({ state: "consented" });
await flushLogin();
mock.timers.tick(1200);
assert.deepEqual(loginRequests[3].input, { sessionKey: "new", verifyCode: undefined }, "verification codes are sent once");
loginRequests[3].resolve({ state: "completed" });
await flushLogin();
mock.timers.tick(1200);
assert.equal(loginRequests.length, 4, "successful login stops polling");
loginPoller.start("expired", 1000, reportLogin, reportLoginError);
assert.equal(loginEvents.at(-1).state, "expired");
assert.equal(loginRequests.length, 4, "expired logins make no network request");
loginPoller.start("failed", 20000, reportLogin, reportLoginError);
const loginError = new Error("Network unavailable");
loginRequests[4].reject(loginError);
await flushLogin();
assert.equal(loginEvents.at(-1), loginError);
loginPoller.stop();
mock.timers.reset();

{
  const sent = [];
  const finals = [];
  const socket = { send: (raw) => sent.push(JSON.parse(raw)), close() {} };
  const queue = createDictationQueue({ connect: () => socket, token: async () => "test", partial() {}, final: (text) => finals.push(text), done() {}, fail: assert.fail });
  const event = (type, requestId, text) => socket.onmessage({ data: JSON.stringify({ type, requestId, payload: { text } }) });
  queue.start("first");
  queue.audio("first", "early");
  queue.stop("first");
  queue.start("second");
  queue.audio("second", "next");
  socket.onopen(); await Promise.resolve();
  event("system.auth.ok");
  event("asr.started", "first");
  assert.deepEqual(sent.map((message) => message.type), ["auth", "asr.start", "asr.audio", "asr.stop"]);
  event("asr.final", "first", "First");
  event("asr.done", "first");
  event("asr.started", "second");
  event("asr.final", "first", "Late");
  queue.stop("second");
  event("asr.final", "second", "Second");
  event("asr.done", "second");
  assert.deepEqual(finals, ["First", "Second"]);
  assert.deepEqual(sent.filter((msg) => msg.type === "asr.audio").map((msg) => [msg.requestId, msg.payload.audio]), [["first", "early"], ["second", "next"]]);
  queue.close();
}
{
  const requests = [];
  const client = { space: () => ({ prompt: async (input) => { requests.push(input); return { mode: "immediate", session: { id: "s" }, execution: { taskRunIds: ["a", "b"] } }; } }) };
  const input = { spaceId: "space", sessionId: "s", clientMessageId: "m", text: "Sky", model: "image", count: 2 };
  assert.deepEqual((await generate(client, input)).ids, ["a", "b"]);
  assert.deepEqual(requests[0].generation, { model: "image", count: 2, content: [{ type: "text", text: "Sky" }] });
  const signal = new AbortController().signal;
  const estimate = await estimateGeneration({ generations: { estimate: (request, options) => {
    assert.deepEqual(request, { spaceId: "space", ...requests[0].generation });
    assert.equal(options.signal, signal);
    return { amountUsd: 0, listAmountUsd: 1 };
  } } }, input, signal);
  assert.equal(estimate.amountUsd, 0, "a quota-covered task is not an unknown price");
  const ask = { id: "ask", sessionId: "s" };
  assert.deepEqual(await generate({ space: () => ({ prompt: async () => ({ mode: "held", sessionId: "s", ask }) }) }, input), { sessionId: "s", ids: [], ask });
  for (const count of [0, 17, 1.5]) await assert.rejects(generate(client, { ...input, count }));
  assert.equal(requests.length, 1);
  assert.deepEqual(generationTaskIds([{ executionKind: "direct_generation", meta: { generationTaskIds: ["a", "b"] } }, { executionKind: "direct_generation", meta: { generationTaskId: "b" } }]), ["a", "b"]);
  const model = { content: { input: [{ type: "text" }] } };
  assert.deepEqual(textGenerationModels([model, { ...model, hidden: true }, { content: { input: [{ type: "text" }, { type: "image", required: true }] } }]), [model]);
}

const activityNow = new Date(2026, 8, 12, 12);
const range = activityRange(activityNow);
assert.equal(range.from.getDay(), 0);
const activityDays = tokenDays([
  { bucketStartAt: new Date(2026, 8, 11, 1).toISOString(), totalTokens: 10 },
  { bucketStartAt: new Date(2026, 8, 11, 2).toISOString(), totalTokens: 30 },
  { bucketStartAt: new Date(2026, 8, 12, 1).toISOString(), totalTokens: 10 },
], range.from, range.to);
assert.equal(activityDays.length, 91);
assert.deepEqual(activityDays.at(-2), { date: "2026-09-11", tokens: 40, level: 4 });
assert.deepEqual(activityDays.at(-1), { date: localDateKey(activityNow), tokens: 10, level: 1 });
assert.equal(activityDays[0].level, 0);
assert.throws(() => tokenDays([{ bucketStartAt: "bad", totalTokens: 1 }], range.from, range.to), /Invalid token/);
assert.throws(() => tokenDays([{ bucketStartAt: activityNow.toISOString(), totalTokens: -1 }], range.from, range.to), /Invalid token/);

// Exercise the shared chrome's real JSX and callbacks without pretending to test native layout.
function loadChromeComponent(path, name, scope) {
  const source = ts.createSourceFile(path, readFileSync(new URL(path, import.meta.url), "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const statements = source.statements.filter((statement) =>
    (ts.isFunctionDeclaration(statement) && statement.name?.text === name) ||
    (ts.isVariableStatement(statement) && statement.declarationList.declarations.some((declaration) => [name, "styles"].includes(declaration.name.getText(source))))
  ).map((statement) => statement.getText(source).replace(/^export (?:default )?/, ""));
  const code = ts.transpileModule(`${statements.join("\n")}\nreturn ${name};`, { compilerOptions: { target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React } }).outputText;
  return new Function(...Object.keys(scope), code)(...Object.values(scope));
}
// The provider's split hooks over one flat fixture: selectors run against it as they would against the store.
let contextHelpers;
function appHooks(read) {
  contextHelpers ??= {
    shallowEqual: loadChromeComponent("../src/data/context.tsx", "shallowEqual", {}),
  };
  return {
    ...contextHelpers,
    useModelCatalog: () => { const app = read(); return { models: app.models, modelsLoading: app.modelsLoading, modelsError: app.modelsError, modelStatus: app.modelStatus, modelStatusLoading: app.modelStatusLoading, modelStatusError: app.modelStatusError }; },
    useSpaceList: () => read().spaceList,
    useSyncQuery: () => {},
    useAppActions: () => read(),
    useAppSelector: (select) => select(read()),
    useAppStateGetter: () => () => read().state,
    useSessionStream: (id) => read().state?.sessionViews?.[id]?.stream ?? null,
    usePersonalSpaceActivity: () => new Map(),
  };
}
// className utilities as a set, for asserting the styling contract without a native renderer.
const classes = (node) => new Set(String(node.props.className ?? "").split(/\s+/).filter(Boolean));
// theme.ts builds its themes from the token module; evaluated in isolation, they need it in scope.
const themeTokenScope = { lightPalette, darkPalette, pureBlackOverrides, spacing: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 }, radius: { sm: RADIUS.sm, md: RADIUS.md, lg: RADIUS.lg, pill: 999 } };
function chromeNodes(node) {
  if (Array.isArray(node)) return node.flatMap(chromeNodes);
  if (!node || typeof node !== "object") return [];
  return [node, ...chromeNodes(node.props?.children)];
}
const chatsRoute = "../app/(tabs)/(chats)/index.tsx";
const chatItemKey = loadChromeComponent(chatsRoute, "chatItemKey", {});
const chatItemGroups = loadChromeComponent(chatsRoute, "chatItemGroups", { chatItemKey });
const holdOrder = loadChromeComponent(chatsRoute, "holdOrder", { chatItemKey, chatItemGroups });
const ORDER_SETTLE_MS = loadChromeComponent(chatsRoute, "ORDER_SETTLE_MS", {});
const ORDER_HOLD_MAX_MS = loadChromeComponent(chatsRoute, "ORDER_HOLD_MAX_MS", {});
const spaceItemKey = loadChromeComponent("../app/(tabs)/(spaces)/spaces.tsx", "spaceItemKey", {});
const chromeScope = {
  useChatPins: () => ({ sessions: [], ready: false, refresh: () => {} }),
  createOptimisticWrites,
  MAX_FONT_SCALE: { control: 1.3, badge: 1.15, glyph: 1 },
  React: { createElement: (type, props, ...children) => ({ type, props: { ...props, children } }), Fragment: "Fragment" },
  View: "View", Text: "Text", TextInput: "TextInput", Pressable: "Pressable", IconButton: "IconButton", AppIcon: "AppIcon", TopBar: "TopBar",
  // Design-system primitives render as named placeholders, like the components above.
  Field: "Field", FIELD_INPUT_CLASS: "", Segmented: "Segmented", ListRow: "ListRow", Meta: "Meta", Tag: "Tag", AvatarStatus: "AvatarStatus", LIST_AVATAR_SIZE: 46, FilterChip: "FilterChip",
  StyleSheet: { create: (styles) => styles },
  COMPOSER_TEXT_PADDING,
  COMPOSER_TOP_PADDING,
  COMPOSER_ONE_ROW_HEIGHT,
  COMPOSER_CONTROL_ROW_HEIGHT,
  COMPOSER_CONTROL_SIZE,
  COMPOSER_ROW_GAP,
  composerFieldPaddingX,
  colorWithOpacity,
  edgeChrome: { headerMinHeight: 56, fade: 24 },
  recordDebugEvent: () => {},
  traceAction: () => {},
  setDialogOpen: () => {},
  nativeContextMenus: false, NativeContextMenu: "NativeContextMenu",
  nativeHeaders: false, useNativeHeader: () => {}, NAVIGATION_BAR_INSETS: {}, useEmptyListFill: (empty) => ({ style: empty ? { flexGrow: 1 } : undefined }), uiSnapshots: false,
  ROUNDED_TITLE: undefined, Mascot: "Mascot", AppSwitch: "AppSwitch",
  // Bot mode is off unless a check turns it on, so every other screen renders as before.
  botOnly: false, useBotMode: () => ({ enabled: false, loaded: true, error: null }), isBotSpace: () => false, PRIMARY_BOT_SLUG: "cohubbot",
  useBots: () => ({ entries: [], loading: false, loadingIds: new Set(), error: null, openChat: async () => "", refetch: async () => {} }), BotRow: "BotRow", PinnedBots: "PinnedBots", pinnedBotEntries, BotTitle: "BotTitle",
  usePaneBack: () => true, useDesktopSplit: () => false, usePaneWidth: () => 402, useScreenVisible: () => true, useScreenVisibleEffect: () => {}, useOpenChat: () => () => {}, useSplitLayout: () => ({ mode: "compact", selectedChatId: null, paneTopName: undefined }),
  LargeTitleBar: "LargeTitleBar", LargeTitle: "LargeTitle", LargeTitleSearch: "LargeTitleSearch", SearchField: "SearchField", EdgeBlurTarget: "EdgeBlurTarget",
  largeTitleScroll: () => ({ hold: 0, collapsed: 52, edge: [8, 48] }), useLargeTitleSnap: () => ({}),
  useLargeTitleSearch: () => ({ active: false, held: false, listHeaderStyle: undefined, progress: { get: () => 0 }, lift: 0, inputRef: { current: null }, begin() {}, cancel() {}, onRowLayout() {} }),
  LargeTitleSearchLift: "LargeTitleSearchLift", spaceItemKey,
  // Rows pass through unchanged; the continuity rules themselves are checked on `src/data/list-continuity.ts`.
  useListContinuity: ({ items }) => ({ data: items, rows: { leaving: new Set(), arriving: new Set() }, itemLayoutAnimation: undefined, onHeaderLayout() {}, onListLayout() {}, setVisibleKeys() {} }),
  ListContinuityProvider: "ListContinuityProvider", ListContinuityRow: "ListContinuityRow", AnimatedLegendList: "LegendList",
  BrandRefreshArea: "BrandRefreshArea",
  useBrandRefresh: ({ refreshing, onRefresh }) => ({ listProps: { refreshControl: { type: "AppRefreshControl", props: { refreshing, onRefresh } } }, header: null, onScroll: () => {}, onScrollBeginDrag: () => {} }),
  useTranslation: () => ({ t: (key) => key, locale: "en" }),
  formatUsd, billingStatusLabel: (status) => status, chatItemKey, holdOrder, ORDER_SETTLE_MS, ORDER_HOLD_MAX_MS, ConnectionBanner: "ConnectionBanner",
  typography: { heading: { fontSize: 17 }, caption: { fontSize: 12 }, body: { fontSize: 15 }, code: { fontSize: 12, lineHeight: 16 } },
  Keyboard: { addListener: () => ({ remove() {} }) }, Platform: { OS: "android" },
  AppRefreshControl: "AppRefreshControl",
  listRefreshProps: (options) => ({ refreshControl: { type: "AppRefreshControl", props: options } }),
  useAppTheme: () => ({ colors: { background: "background", text: "text", textMuted: "muted", textSecondary: "secondary", accent: "accent", accentSoft: "selected", surfacePressed: "pressed" } }),
};
// The Android ScrollView clones the refresh control and passes the list as children; the wrapper must forward them.
{
  const renderRefresh = loadChromeComponent("../src/ui/AppRefreshControl.tsx", "AppRefreshControl", {
    ...chromeScope,
    RefreshControl: "RefreshControl",
    React: { createElement: (type, props, ...children) => ({ type, props: { ...props, ...(children.length === 0 ? null : { children: children.length === 1 ? children[0] : children }) } }) },
  });
  const list = { type: "List" };
  const control = renderRefresh({ refreshing: false, onRefresh() {}, progressViewOffset: 103, children: list });
  assert.equal(control.type, "RefreshControl");
  assert.equal(control.props.children, list, "the wrapped list must reach the native refresh control");
  assert.equal(control.props.progressViewOffset, 103);
  assert.equal(control.props.colors[0], "accent");
}
// A minimal hook runner exercises real screen callbacks, not native layout or gestures.
function createScreenHooks() {
  let cursor = 0;
  const slots = [];
  const effects = [];
  const changed = (previous, deps) => !previous || !deps || deps.some((value, index) => value !== previous.deps[index]);
  // Real query-core observers, so migrated screens run against actual cache, dedupe, and invalidation semantics.
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity, staleTime: 2_000 } } });
  const observe = (Observer, options) => {
    const index = cursor++;
    const defaulted = queryClient.defaultQueryOptions(options);
    const slot = slots[index] ??= { observer: new Observer(queryClient, defaulted) };
    slot.observer.setOptions(defaulted);
    slot.cleanup ??= slot.observer.subscribe(() => {});
    return slot.observer.getOptimisticResult(defaulted);
  };
  // Intervals are recorded, not run, so assertions drive refreshes explicitly.
  const screenOptions = ({ intervalMs, ...options }) => ({ ...options, refetchInterval: undefined, _interval: intervalMs });
  const hooks = {
    useQueryClient: () => queryClient,
    useScreenQuery: (options) => observe(QueryObserver, screenOptions(options)),
    useSyncQuery: (key, run, _interval, enabled = true) => { observe(QueryObserver, { queryKey: [key], queryFn: async () => { await run(); return Date.now(); }, enabled }); },
    keepPreviousData,
    useState(initial) {
      const index = cursor++;
      if (!(index in slots)) {
        const slot = { value: typeof initial === "function" ? initial() : initial };
        slot.set = (next) => { slot.value = typeof next === "function" ? next(slot.value) : next; };
        slots[index] = slot;
      }
      return [slots[index].value, slots[index].set];
    },
    useRef(current) { const index = cursor++; return slots[index] ??= { current }; },
    useMemo(factory, deps) {
      const index = cursor++;
      if (changed(slots[index], deps)) slots[index] = { deps, value: factory() };
      return slots[index].value;
    },
    useCallback(callback, deps) { return hooks.useMemo(() => callback, deps); },
    useEffect(callback, deps) {
      const index = cursor++;
      if (changed(slots[index], deps)) effects.push(() => {
        slots[index]?.cleanup?.();
        slots[index] = { deps, cleanup: callback() };
      });
    },
  };
  return {
    hooks,
    render(run) { cursor = 0; const result = run(); while (effects.length) effects.shift()(); return result; },
    unmount() { for (const slot of slots) slot?.cleanup?.(); queryClient.clear(); },
    queryClient,
  };
}
const translateForScreen = (key) => key;
const resourceKeys = ["env", "config", "ports", "allowedSpec", "members", "invitations", "mods", "schedules"];
const formScope = {
  ...chromeScope,
  useTranslation: () => ({ t: translateForScreen, locale: "en" }),
  useAppTheme: () => ({ colors: {}, spacing: { md: 12, lg: 16 }, radius: { md: 12 } }),
  Screen: "Screen", ScrollView: "ScrollView", Avatar: "Avatar", PrimaryButton: "PrimaryButton",
  LoadingRows: "LoadingRows", LoadingFlatRows: "LoadingFlatRows", LoadingDocument: "LoadingDocument", LoadingSections: "LoadingSections", LoadingBlock: "LoadingBlock", DataError: "DataError", InlineError: "InlineError",
  SettingsGroup: "SettingsGroup", SettingsRow: "SettingsRow", SectionHeader: "SectionHeader", Metric: "Metric",
};

// A saved choice includes its reasoning level and belongs to one account and harness.
{
  const modulePath = "../src/data/use-model-pins.ts";
  const id = loadChromeComponent(modulePath, "modelPinId", {});
  const cache = new QueryClient();
  const storage = new Map();
  const renderPins = loadChromeComponent(modulePath, "useModelPins", {
    AsyncStorage: { getItem: (key) => storage.get(key), setItem: (key, value) => storage.set(key, value) },
    useQueryClient: () => cache,
    useQuery: ({ queryKey }) => ({ data: cache.getQueryData(queryKey) }),
    useMutation: ({ mutationFn }) => ({ mutate: mutationFn }),
  });
  const key = ["model-pins", "alice", "cohub"];
  cache.setQueryData(key, []);
  const model = { provider: "p", id: "m" };
  const low = id({ ...model, thinkingLevel: "low" });
  const high = id({ ...model, thinkingLevel: "high" });
  await renderPins("alice", "cohub").toggle(low);
  await renderPins("alice", "cohub").toggle(high);
  assert.deepEqual(renderPins("alice", "cohub").ids, [high, low]);
  assert.equal(renderPins("bob", "cohub").ids, undefined);
  assert.equal(renderPins("alice", "codex").ids, undefined);
  await renderPins("alice", "cohub").toggle(low);
  assert.deepEqual(JSON.parse(storage.get(JSON.stringify(key))), [high]);
  cache.clear();
}

// Adding a Mod must open a real input on Android too; Alert.prompt is iOS-only.
{
  let cursor = 0;
  const slots = [];
  const requests = [];
  const alerts = [];
  let mods = [];
  const client = { space: () => ({ mods: { create: (input) => {
    const pending = Promise.withResolvers(); requests.push({ input, ...pending }); return pending.promise;
  } } }) };
  const renderSettings = loadChromeComponent("../app/space/[spaceId]/settings.tsx", "SpaceSettingsScreen", {
    ...chromeScope,
    useState: (initial) => { const index = cursor++; if (!(index in slots)) slots[index] = typeof initial === "function" ? initial() : initial; return [slots[index], (value) => { slots[index] = typeof value === "function" ? value(slots[index]) : value; }]; },
    useRef: (current) => { const index = cursor++; if (!(index in slots)) slots[index] = { current }; return slots[index]; },
    useEffect: () => {}, useFocusEffect: () => {}, useCallback: (callback) => callback, useRouter: () => ({}), useLocalSearchParams: () => ({ spaceId: "space" }),
    ...appHooks(() => ({ client })), useToast: () => (notice) => alerts.push(notice),
    SettingsRow: "SettingsRow", SETUP_STATUS, sandboxSetupInfo, sandboxSetupStatus, formatUsd, cronSummaryText: (_summary, expression) => expression, summarizeCron,
    useSpaceSettings: () => ({ env: [], config: null, ports: {}, allowedSpec: "standard", members: [], invitations: [], mods, setMods: (next) => { mods = next(mods); }, schedules: [], resources: Object.fromEntries(resourceKeys.map((key) => [key, { loaded: true, loading: false, error: null }])), loadResource: async () => {} }),
    ResourceStatus: "ResourceStatus",
    useAppTheme: () => ({ colors: {}, spacing: { md: 12 }, radius: { md: 12 } }),
    installSpaceMod,
    Alert: { prompt: () => {}, alert: (...args) => alerts.push(args) },
    Screen: "Screen", ScrollView: "ScrollView", SpecOptionList: "SpecOptionList", ActionButton: "ActionButton", Switch: "Switch", AppSwitch: "AppSwitch",
    AdaptiveSheet: "AdaptiveSheet", PrimaryButton: "PrimaryButton", Loader: "Loader", LoadingState: "LoadingState", ListEdgeLoader: "ListEdgeLoader",
    DEFAULT_IDLE_TTL_SECONDS: 43200, MIN_IDLE_TTL_SECONDS: 60, MAX_IDLE_TTL_SECONDS: 2592000, CUSTOM_TTL_UNITS: { minutes: 60, hours: 3600, days: 86400 },
    specNeedsRestart: () => false, idleTtlChoices: () => [], formatIdleTtl: String,
    deviceRuntimeSupported: false, DeviceRuntimeSection: "DeviceRuntimeSection",
    SettingsGroup: "SettingsGroup", GroupRow: "GroupRow", GroupAddRow: "GroupAddRow", GroupTile: "GroupTile", GroupSlot: "GroupSlot", GROUP_TILE: 30, MemberMenu: "MemberMenu", ImageOptionList: "ImageOptionList", EnvironmentRow: "EnvironmentRow", ScheduleRow: "ScheduleRow",
    SettingsSelectRow: "SettingsSelectRow", ConfirmSheet: "ConfirmSheet",
  });
  const render = () => { cursor = 0; return chromeNodes(renderSettings()); };
  const add = render().find((node) => node.props?.label === "space.settings.addMod" || String(node.props?.onPress).includes("Alert.prompt"));
  assert.ok(add, "Mods has an accessible Add control");
  add.props.onPress();
  const sheet = () => render().find((node) => node.type === "AdaptiveSheet");
  const input = () => render().find((node) => node.props.testID === "space-add-mod-input");
  // The sheet carries its confirm in the bar; its fields match the button it replaced.
  const submit = () => ({ props: sheet().props.confirm });
  assert.ok(sheet()?.props.visible, "Android Add opens the cross-platform Mod input instead of the unsupported Alert.prompt");
  assert.equal(submit().props.disabled, true, "an empty Mod ID cannot be submitted");
  sheet().props.onClose();
  assert.equal(sheet().props.visible, false, "Cancel dismisses without creating a Mod");
  assert.equal(requests.length, 0);
  add.props.onPress();
  const modId = "7a316e62-207b-480d-9cb0-7b62564129dc";
  input().props.onChangeText(`  ${modId}  `);
  const send = submit().props.onPress;
  send(); send();
  assert.equal(requests.length, 1, "rapid taps cannot install the same Mod twice");
  assert.deepEqual(requests[0].input, { modSpaceId: modId });
  assert.equal(input().props.editable, false);
  assert.equal(sheet().props.dismissible, false);
  assert.equal(submit().props.loading, true);
  requests[0].reject(new Error("Permission denied"));
  await flushSync();
  assert.equal(input().props.value, `  ${modId}  `, "a failed install keeps the entered ID for retry");
  assert.equal(sheet().props.dismissible, true);
  assert.ok(render().some((node) => node.type === "Text" && node.props.children.includes("Permission denied")));
  submit().props.onPress();
  const installed = { id: "mod", name: "Project tools", mountSlug: "tools", mountPath: "/mods/tools", modSpaceId: modId, enabled: true };
  requests[1].resolve({ item: installed, sandboxRestarting: true });
  await flushSync();
  assert.equal(sheet().props.visible, false, "successful installation closes the input sheet");
  assert.ok(render().some((node) => node.type === "GroupRow" && node.props.title === installed.name), "the accepted Mod appears without another list request");
  assert.equal(alerts.at(-1).message, "space.settings.modRestarting");
  add.props.onPress();
  assert.equal(input().props.value, "");
  await assert.rejects(installSpaceMod(client, "space", "  "), /Mod Space ID/);
  assert.equal(requests.length, 2, "invalid input never reaches the SDK");
}

// Edit Space avatar flow: permission, cancellation, normalization, failures, and cache upsert.
{
  class MockAvatarFile {
    constructor(...parts) { this.parts = parts; }
    async write(bytes) { writes.push(bytes); }
    delete() {}
  }
  const writes = [];
  const hooks = createScreenHooks();
  const alerts = [];
  const toasts = [];
  const uploads = [];
  const profileCalls = [];
  const upserts = [];
  let space = { id: "space", name: "My Space", description: "", publicProfile: { avatarUrl: "https://old" } };
  let permissionGranted = true;
  let pickerResult = { canceled: true, assets: [] };
  let byteLength = 3;
  let uploadError = null;
  const client = {
    publicAssets: { upload: async (input) => { if (uploadError) throw uploadError; uploads.push(input); return { publicUrl: "https://new" }; } },
    space: () => ({ profile: async (body) => { profileCalls.push(body); return { space: { ...space, publicProfile: { avatarUrl: body.avatarUrl } } }; } }),
  };
  const renderEdit = loadChromeComponent("../app/space/[spaceId]/edit.tsx", "EditSpaceScreen", {
    ...chromeScope,
    ...hooks.hooks,
    useLocalSearchParams: () => ({ spaceId: "space" }),
    useRouter: () => ({ back() {} }),
    useToast: () => (notice) => toasts.push(notice),
    useAppActions: () => ({ client, upsertSpace: (next) => { upserts.push(next); space = next; } }),
    useAppSelector: (select) => select({ state: { spaces: [space] } }),
    useTranslation: () => ({ t: (key) => key }),
    useAppTheme: () => ({ colors: {} }),
    Avatar: "Avatar", PrimaryButton: "PrimaryButton", Screen: "Screen", TopBar: "TopBar", FIELD_INPUT_CLASS: "", Loader: "Loader",
    ScrollView: "ScrollView", View: "View", Text: "Text", TextInput: "TextInput", Pressable: "Pressable",
    withForegroundHandoff: (task) => task(),
    ImagePicker: { requestMediaLibraryPermissionsAsync: async () => ({ granted: permissionGranted }), launchImageLibraryAsync: async () => pickerResult },
    ExpoFile: MockAvatarFile, Paths: { cache: "/cache" },
    toUint8Array: () => ({ byteLength }),
    Alert: { alert: (...args) => alerts.push(args) },
    AVATAR_MAX_BYTES: 4 * 1024 * 1024,
    isForbidden: (error) => error?.status === 403,
  });
  const render = () => chromeNodes(hooks.render(renderEdit));
  const avatarUri = () => render().find((node) => node.type === "Avatar").props.uri;
  const pressAvatar = () => render().find((node) => node.props?.accessibilityLabel === "space.edit.changePhoto").props.onPress();
  assert.equal(avatarUri(), "https://old", "the edit screen starts from the cached Space avatar");

  permissionGranted = false;
  pressAvatar();
  await flushSync();
  assert.deepEqual(alerts.at(-1), ["space.edit.photoOffTitle", "space.edit.photoOffBody"]);
  assert.equal(uploads.length, 0);

  permissionGranted = true;
  pickerResult = { canceled: true, assets: [] };
  const alertCount = alerts.length;
  pressAvatar();
  await flushSync();
  assert.equal(alerts.length, alertCount, "cancelling the picker is silent");
  assert.equal(uploads.length, 0);
  assert.equal(avatarUri(), "https://old", "cancelling keeps the existing avatar");

  pickerResult = { canceled: false, assets: [{ uri: "file:///avatar.png" }] };
  pressAvatar();
  await flushSync();
  assert.deepEqual(alerts.at(-1), ["space.edit.photoError", "space.edit.photoUnreadable"]);

  pickerResult = { canceled: false, assets: [{ uri: "file:///avatar.png", base64: "avatar" }] };
  byteLength = 4 * 1024 * 1024 + 1;
  pressAvatar();
  await flushSync();
  assert.deepEqual(alerts.at(-1), ["space.edit.photoError", "space.edit.photoTooLarge"]);
  assert.equal(uploads.length, 0);

  byteLength = 3;
  uploadError = Object.assign(new Error("forbidden"), { status: 403 });
  pressAvatar();
  await flushSync();
  assert.deepEqual(alerts.at(-1), ["space.edit.photoError", "space.edit.photoForbidden"]);
  assert.equal(upserts.length, 0);
  assert.equal(avatarUri(), "https://old", "a failed upload keeps the existing avatar");

  uploadError = null;
  pressAvatar();
  await flushSync();
  assert.equal(uploads.length, 1);
  assert.equal(uploads[0].purpose, "space_avatar");
  assert.equal(uploads[0].spaceId, "space");
  assert.equal(uploads[0].mimeType, "image/jpeg", "PNG/WebP/GIF picks are normalized to JPEG before upload");
  assert.equal(uploads[0].filename, "avatar.jpg");
  assert.ok(uploads[0].file instanceof MockAvatarFile);
  assert.ok(writes.length >= 1, "the normalized JPEG is written before upload");
  assert.deepEqual(profileCalls.at(-1), { avatarUrl: "https://new" });
  assert.equal(upserts.length, 1);
  assert.equal(upserts[0].publicProfile.avatarUrl, "https://new", "the returned Space record replaces the cache entry");
  assert.equal(toasts.at(-1).title, "space.edit.photoUpdated");
  assert.equal(avatarUri(), "https://new", "the edit screen reflects the uploaded avatar immediately");
}

// Session rows resolve the avatar and name from canonical Space state, not a stale query snapshot.
{
  const state = {
    spaces: [{ id: "space", name: "Renamed Space", publicProfile: { avatarUrl: "https://new" } }],
    sessionViews: {}, sessionLatestTurns: {}, sessionTurnStatuses: {},
  };
  let sessionSeen = { baseline: null, entries: {} };
  const renderSessionRow = loadChromeComponent("../src/components/SessionRow.tsx", "SessionRow", {
    ...chromeScope,
    ...appHooks(() => ({ state, sessionSeen })),
    useToast: () => () => {}, isSessionUnread,
    React: { createElement: (type, props, ...children) => ({ type, props: { ...props, children } }), Fragment: "Fragment" },
    useState: () => [null, () => {}], useReducer: () => [0, () => {}], useEffect: () => {},
    Avatar: "Avatar", AvatarStatus: "AvatarStatus", ListRow: "ListRow", Tag: "Tag", AppIcon: "AppIcon",
    LIST_AVATAR_SIZE: 46, AVATAR_SIZE: 46, BRANCH_COLUMN: 16, TREE_STEP: 12,
    ContextMenu: "ContextMenu", NativeContextMenu: "NativeContextMenu", SwipeActions: "SwipeActions",
    haptics: { longPress() {} }, debugAlias: (_kind, id) => id,
    sessionListStatus, sessionActivity, sessionAttribution, SESSION_SOURCE_NAMES: { scheduled_task: "Scheduled Task" },
    displayForkSessionTitle: () => "Chat", useRelativeTime: () => "now", previewText: () => "",
  });
  const staleSession = {
    id: "chat", spaceId: "space", title: "Chat", updatedAt: "2026-01-01T00:00:00Z", lastMessageAt: "2026-01-01T00:00:00Z",
    space: { id: "space", name: "Old Space", slug: null, publicProfile: { avatarUrl: "https://old" } },
  };
  const row = chromeNodes(renderSessionRow({ session: staleSession, onPress() {} })).find((node) => node.type === "ListRow");
  const avatar = chromeNodes(row.props.leading).find((node) => node.type === "Avatar");
  assert.equal(avatar.props.name, "Renamed Space");
  assert.equal(avatar.props.uri, "https://new", "a cached Chat row shows the latest Space avatar");
  assert.equal(row.props.unread, false);
  assert.equal(row.props.selected, false);
  assert.equal(row.props.subtitle, "Renamed Space · session.noMessages", "a Chat started in a Cohub app names no entry point");
  const scheduledRow = chromeNodes(renderSessionRow({ session: { ...staleSession, source: "scheduled_task", meta: {} }, onPress() {} })).find((node) => node.type === "ListRow");
  assert.equal(scheduledRow.props.subtitle, "Renamed Space · Scheduled Task · session.noMessages", "a scheduled Chat names where it came in");
  const agentRow = chromeNodes(renderSessionRow({ session: { ...staleSession, source: "mobile", initiator: "agent", meta: {} }, onPress() {} })).find((node) => node.type === "ListRow");
  assert.equal(agentRow.props.subtitle, "Renamed Space · chats.source.agent · session.noMessages", "a Chat another Agent started says so");
  assert.equal(chromeNodes(renderSessionRow({ session: staleSession, onPress() {}, selected: true })).find((node) => node.type === "ListRow").props.selected, true, "the Chat open in the right pane marks its row");
  const swipe = chromeNodes(renderSessionRow({ session: staleSession, onPress() {} })).find((node) => node.type === "SwipeActions");
  assert.deepEqual(swipe.props.leading.map((action) => action.label), ["session.unread"], "a read Chat swipes to unread from the leading edge");
  assert.equal(chromeNodes(renderSessionRow({ session: staleSession, onPress() {}, swipeToRead: false })).some((node) => node.type === "SwipeActions" && node.props.leading.length > 0), false, "inside the Space pager the leading swipe stays the pager's");
  sessionSeen = { baseline: Date.parse("2025-12-31T00:00:00Z"), entries: {} };
  const unreadRow = chromeNodes(renderSessionRow({ session: { ...staleSession, lastMessageId: "m1" }, onPress() {} })).find((node) => node.type === "ListRow");
  assert.equal(unreadRow.props.unread, true, "a message after the baseline marks a never-opened Chat unread");
  assert.match(unreadRow.props.accessibilityLabel, /session\.unread/, "unread is announced, not only drawn");
}

// The Space contributor renderer must show a human name, including when the API uses a UUID placeholder.
{
  const source = ts.createSourceFile("space.tsx", readFileSync(new URL("../app/space/[spaceId]/index.tsx", import.meta.url), "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let expression;
  function findContributors(node) {
    if (ts.isCallExpression(node) && node.expression.getText(source) === "activity.contributors.items.slice(0, 5).map") expression = node.getText(source);
    ts.forEachChild(node, findContributors);
  }
  findContributors(source);
  assert.ok(expression);
  const scope = { ...chromeScope, Avatar: "Avatar", Meta: "Meta", formatNumber: String, activityContributorName, t: (key) => key, theme: { colors: {}, spacing: { sm: 8 } } };
  const render = new Function(...Object.keys(scope), "activity", ts.transpileModule(`return (${expression});`, { compilerOptions: { target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React } }).outputText);
  const uuid = "7a316e62-207b-480d-9cb0-7b62564129dc";
  for (const [profile, expected] of [
    [{ displayName: "  Alice Chen  ", username: "alice" }, "Alice Chen"],
    [{ displayName: uuid, username: "alice" }, "alice"],
    [{ displayName: " ", username: "  alice  " }, "alice"],
    [{ displayName: uuid.toUpperCase(), username: uuid }, "space.activity.unknownContributor"],
    [null, "space.activity.unknownContributor"],
  ]) {
    const nodes = chromeNodes(render(...Object.values(scope), { contributors: { items: [{ userUuid: uuid, profile, requests: 42 }] } }));
    assert.equal(nodes.find((node) => node.type === "Avatar").props.name, expected);
    assert.ok(nodes.some((node) => node.type === "Text" && node.props.children.includes(expected)), "the name must be visible, not only passed to Avatar");
    assert.ok(!nodes.some((node) => node.type === "Text" && node.props.children.includes(uuid)));
    assert.equal(nodes.find((node) => node.type === "Text" && node.props.children.includes(expected)).props.numberOfLines, 1, "long names cannot overlap the request count");
  }
}

mock.timers.enable({ apis: ["Date"], now: activityNow.getTime() });
try {
  for (const [accent, border] of [["#b85427", "#e1e3df"], ["#f08349", "#2d333c"]]) {
    const renderHeatmap = loadChromeComponent("../src/components/ActivityHeatmap.tsx", "ActivityHeatmap", {
      ...chromeScope, memo: (component) => component, useMemo: (factory) => factory(),
      useAppTheme: () => ({ colors: { accent, border }, spacing: { xs: 4, sm: 8 } }),
      useTranslation: () => ({ locale: "en", t: (key) => key }), localDateKey,
      LEGEND_CELL_SIZE: 11, CELL_GAP: 3, DAYS_IN_WEEK: 7,
    });
    for (const days of [7, 30, 91]) {
      const tree = renderHeatmap({ hourly: [], days });
      const nodes = chromeNodes(tree);
      assert.ok(classes(tree).has("self-stretch"));
      const grid = nodes.find((node) => node.props.testID === (days === 7 ? "activity-heatmap-week" : "activity-heatmap-grid"));
      assert.ok(grid);
      if (days > 7) assert.equal(grid.props.style.flex, 1, "the grid fills the width remaining beside weekday labels");
      const columns = grid.props.children.flat().filter(Boolean);
      const flexFill = (node) => node.props.style ? node.props.style.flex === 1 && node.props.style.width === undefined : classes(node).has("flex-1") && ![...classes(node)].some((name) => /^w-/.test(name));
      assert.ok(columns.every(flexFill), "columns divide all available width instead of staying 11px wide");
      const cells = chromeNodes(grid).filter((node) => node.props.style?.aspectRatio === 1);
      assert.ok(cells.every((node) => node.props.style.width === undefined && node.props.style.height === undefined));
      assert.equal(cells.filter((node) => node.props.accessible).length, days, "only requested dates are active; calendar padding remains blank");
      if (days === 7) assert.equal(columns.length, 7, "a short range uses one full-width row, not oversized vertical weeks");
      assert.ok(cells.filter((node) => node.props.accessible).every((node) => node.props.style.backgroundColor === border), "an empty dataset remains an empty grid in either theme");
    }
    const populated = chromeNodes(renderHeatmap({ hourly: [{ bucketStartAt: activityNow.toISOString(), totalTokens: 20 }], days: 7 }));
    assert.equal(populated.find((node) => node.props.accessibilityLabel?.includes(": 20 tokens")).props.style.backgroundColor, accent);
  }
} finally { mock.timers.reset(); }

// Data requests triggered by tab focus must not activate the pull-to-refresh control.
for (const [tab, component, expectedRequests] of [
  ["(activity)/activity", "ActivityScreen", ["activity", "subscriptions"]],
  ["(spaces)/spaces", "SpacesScreen", ["home", "spaces"]],
  ["(chats)/index", "ChatsScreen", ["home"]],
]) {
  let cursor = 0;
  const slots = [];
  const requests = [];
  let pending = Promise.withResolvers();
  const request = (resource) => { requests.push(resource); return pending.promise; };
  const state = { booting: false, refreshing: true, spaces: [], sessions: [], sessionForks: {}, sessionViews: {}, sessionLatestTurns: {}, sessionTurnStatuses: {}, runningSessions: {}, sessionStatusRequests: 0 };
  const spaceList = { loading: true, overview: {}, visits: [], refresh: () => request("spaces") };
  const activityData = { loading: true, credits: { data: { netUsd: 1 }, error: null }, days: { data: [], error: null }, activity: { data: { hourly: [], days: 91 }, error: null }, refresh: () => request("activity") };
  const pinnedChats = [];
  const renderTab = loadChromeComponent(`../app/(tabs)/${tab}.tsx`, component, {
    ...chromeScope,
    useChatPins: () => ({ sessions: pinnedChats, ready: true, refresh: () => {} }),
    useState: (initial) => {
      const index = cursor++;
      if (!(index in slots)) slots[index] = typeof initial === "function" ? initial() : initial;
      return [slots[index], (value) => { slots[index] = typeof value === "function" ? value(slots[index]) : value; }];
    },
    useRef: (initial) => {
      const index = cursor++;
      if (!(index in slots)) slots[index] = { current: initial };
      return slots[index];
    },
    useCallback: (callback) => callback, useMemo: (factory) => factory(), useEffect: () => {}, useFocusEffect: () => {}, useSpaceRealtime: () => {},
    useRouter: () => ({}), useIsFocused: () => true, useScrollToTop: () => {}, useFloatingTabBarInset: () => 80,
    useEdgeChrome: () => ({ headerHeight: 103, onHeaderLayout: () => {} }), EdgeHeader: "EdgeHeader",
    ...appHooks(() => ({ state, spaceList, sessionSeen: { baseline: null, entries: {} }, userUuid: "user", client: {}, connectionState: "open", refreshHome: () => request("home") })),
    useActivity: () => activityData, useBillingHistory: () => ({ data: null, loading: true, load: () => request("subscriptions") }),
    useAppTheme: () => ({ colors: {}, spacing: {} }),
    useRemoteSearch: () => ({ query: "", sessions: [], spaces: [] }), useSpaceSessionCounts: () => ({}),
    useInboxSummary: () => ({ unread: 0, label: "0" }), useSourceSessions: () => ({ sessions: [], loading: false, loadingMore: false, error: null, hasMore: false, initialized: true, loadMore: () => {}, reload: () => {} }),
    useSessionFilterPreference: () => ({ loaded: true, minutes: 30 }), loadSessionFilterMinutes: async () => 30,
    useSessionSourcePreference: () => ({ filter: "all", loaded: true, error: null }), saveSessionSourcePreference: async () => {}, loadSessionSourcePreference: async () => "all",
    useToast: () => () => {},
    useDeviceRuntimeInstances: () => null, deviceRuntimeSupported: false, startDeviceRuntime: async () => null,
    useDeviceFolderBrowser: () => ({ listing: null, loading: false, failure: null, load: async () => {} }), DeviceFolderBrowser: "DeviceFolderBrowser",
    isDeviceRuntimeRunning, deviceFolderName, deviceRuntimeRefusalKey,
    sessionFilterCutoff, normalizeSearchQuery, buildSessionForkTree, selectSpaceList: () => [], personalSpaceActivity: () => new Map(), emptyRunningSessions, runningSessionCandidates, sessionListStatus, isSessionUnread,
    CHAT_SEARCH_TYPES: ["chat", "space"], SPACE_SEARCH_TYPES: ["space"],
    Screen: "Screen", ScrollView: "ScrollView", LegendList: "LegendList", RefreshControl: "RefreshControl",
    AccountAvatar: "AccountAvatar", TokenHeatmap: "TokenHeatmap", ActivityHeatmap: "ActivityHeatmap", PressableScale: "PressableScale",
    ConnectionBanner: "ConnectionBanner", DataError: "DataError", LoadingRows: "LoadingRows", SectionHeader: "SectionHeader",
    EmptyState: "EmptyState", Loader: "Loader", LoadingState: "LoadingState", ListEdgeLoader: "ListEdgeLoader",
    AdaptiveSheet: "AdaptiveSheet", PrimaryButton: "PrimaryButton", FilterChip: "FilterChip", Segmented: "Segmented",
    AnchoredActionMenu: "AnchoredActionMenu", MenuPresence: "MenuPresence", MenuAnchor: "MenuAnchor", SettingsGroup: "SettingsGroup", SettingsRow: "SettingsRow", Field: "Field", FIELD_INPUT_CLASS: "",
    nativeMenus: false, NativeMenuButton: "NativeMenuButton",
  });
  const render = () => { cursor = 0; return chromeNodes(renderTab()); };
  const surface = () => render().find((node) => node.type === (tab.endsWith("activity") ? "ScrollView" : "LegendList"));
  const refresh = () => surface().props.refreshControl;
  const scrollSurface = surface();
  if (component === "ChatsScreen") {
    state.sessions = [{ id: "recent", spaceId: "s" }, { id: "pinned", spaceId: "s", title: "new title" }];
    pinnedChats.push({ id: "pinned", spaceId: "s" }, { id: "outside-page", spaceId: "s" });
    const rows = surface().props.data;
    assert.deepEqual(rows.map(({ session }) => session.id), ["pinned", "outside-page", "recent"]);
    assert.equal(rows[0].session.title, "new title");
    state.sessions = [];
    pinnedChats.length = 0;
  }
  assert.equal(render().find((node) => node.type === "Screen").props.edgeToEdge, true);
  assert.equal(scrollSurface.props.contentContainerStyle.paddingTop, 103, `${tab}: initial content clears the measured header`);
  assert.equal(scrollSurface.props.contentContainerStyle.paddingBottom, 80, `${tab}: the last item clears the floating tabs`);
  assert.equal(refresh().props.refreshing, false, `${tab}: automatic loading must not show the pull-to-refresh spinner`);
  assert.equal(requests.length, 0, `${tab}: rendering the refresh control does not start a request`);
  for (const failed of [false, true]) {
    pending = Promise.withResolvers();
    const task = refresh().props.onRefresh();
    assert.equal(refresh().props.refreshing, true, `${tab}: the pull gesture immediately shows feedback, even during automatic loading`);
    for (let tick = 0; tick < 5; tick++) await Promise.resolve();
    assert.deepEqual(requests.splice(0), expectedRequests);
    if (failed) {
      state.error = "Unable to refresh";
      activityData.credits.error = state.error;
    }
    pending.resolve(); // Data hooks report failures in their resource state.
    await task;
    assert.equal(refresh().props.refreshing, false, `${tab}: completion stops the spinner on success and failure`);
    if (failed) {
      const emptyRetry = tab.endsWith("activity") ? null : surface().props.ListEmptyComponent?.props.action;
      const banners = render().filter((node) => node.type === "DataError").length;
      assert.ok(banners > 0 || emptyRetry, `${tab}: refresh errors remain actionable`);
      if (emptyRetry) assert.equal(banners, 0, `${tab}: an empty list shows its error once, in place of the content`);
    }
  }
  state.error = null;
  if (tab === "(chats)/index") {
    // Replay the installed list's anchor algorithm with the real screen props.
    // This checks automatic scroll requests, not native navigation/layout itself.
    const legendSource = ts.createSourceFile("legend.js", readFileSync(new URL("../node_modules/@legendapp/list/react-native.js", import.meta.url), "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
    const mvcpCode = ["normalizeMaintainVisibleContentPosition", "prepareMVCP", "updateAnchorLock", "shouldQueueNativeMVCPAdjust"].map((name) => {
      const declaration = legendSource.statements.find((node) => ts.isFunctionDeclaration(node) && node.name?.text === name);
      assert.ok(declaration, `installed LegendList has ${name}`);
      return declaration.getText(legendSource);
    }).join("\n");
    for (const platform of ["ios", "android"]) {
      for (const scroll of [0, 228]) {
        for (const change of ["status", "reorder", "prepend", "append", "remove", "empty"]) {
          state.sessions = Array.from({ length: 12 }, (_, index) => ({ ...runningFixture, id: `chat-${index}` }));
          const before = surface().props;
          const adjustments = [];
          const scope = {
            Platform: { OS: platform }, MVCP_POSITION_EPSILON: 0.1,
            getContentSize: ({ state: listState }) => listState.props.data.length * before.estimatedItemSize + 153,
            requestAdjust: (_ctx, amount) => adjustments.push(amount),
          };
          const { prepareMVCP, normalizeMaintainVisibleContentPosition } = new Function(...Object.keys(scope), `${mvcpCode}\nreturn { prepareMVCP, normalizeMaintainVisibleContentPosition };`)(...Object.values(scope));
          const firstVisible = Math.floor(scroll / before.estimatedItemSize);
          const listState = {
            props: { data: before.data, maintainVisibleContentPosition: normalizeMaintainVisibleContentPosition(before.maintainVisibleContentPosition) },
            idsInView: before.data.slice(firstVisible, firstVisible + 7).map(before.keyExtractor),
            indexByKey: new Map(before.data.map((row, index) => [before.keyExtractor(row), index])),
            positions: before.data.map((_, index) => index * before.estimatedItemSize),
            scroll, scrollLength: 600, didContainersLayout: true,
          };
          const restore = prepareMVCP({ state: listState }, true);
          const sessions = state.sessions;
          const newSession = { ...runningFixture, id: "new-chat" };
          state.sessions = change === "reorder" ? [sessions[2], sessions[0], sessions[1], ...sessions.slice(3)]
            : change === "prepend" ? [newSession, ...sessions]
            : change === "append" ? [...sessions, newSession]
            : change === "remove" ? sessions.slice(1)
            : change === "empty" ? []
            : sessions.map((session) => ({ ...session, activeTurn: null }));
          const after = surface().props;
          listState.props.data = after.data;
          listState.indexByKey.clear();
          after.data.forEach((row, index) => { listState.indexByKey.set(after.keyExtractor(row), index); listState.positions[index] = index * after.estimatedItemSize; });
          restore?.();
          assert.deepEqual(adjustments, [], `${platform}/${change} at ${scroll}: Chats updates must not scroll the filter header or change the user's offset`);
        }
      }
    }
  }
  if (tab === "(spaces)/spaces") {
    const list = surface();
    assert.notEqual(list.props.ListEmptyComponent.type, "LoadingRows", "returning to a loaded empty Spaces list must not flash skeletons");
    spaceList.overview = null;
    assert.equal(surface().props.ListEmptyComponent.type, "LoadingRows", "the first Spaces load still has a placeholder");
    assert.equal(refresh().props.refreshing, false, "the first Spaces load is not a pull gesture");
  }
}

// Independent settings reads retain successful sections and only retry the failed resource.
{
  const runner = createScreenHooks();
  let ports = Promise.withResolvers();
  let portReads = 0;
  let memberReads = 0;
  const client = {
    space: () => ({
      env: { list: async () => ({ env: [{ name: "MODE", value: "test" }] }) },
      getConfig: async () => ({ config: { sandbox: { spec: "boost" } } }),
      sandbox: { ports: () => { portReads++; return ports.promise; } },
      members: { list: async () => { memberReads++; return { items: [{ userId: "member" }] }; } },
      invitations: { list: async () => ({ items: [] }) }, mods: { list: async () => ({ items: [] }) },
    }),
    billing: { getFeatureEntitlement: async () => ({ enabled: true }) },
    cronJobs: { list: async () => ({ jobs: [] }) },
  };
  const useSettings = loadChromeComponent("../src/data/use-space-settings.ts", "useSpaceSettings", { ...formScope, ...runner.hooks, spaceSettingsKey: (spaceId, key) => [`space:${spaceId}:settings:${key}`], NO_ENV: [], NO_PORTS: {}, NO_MEMBERS: [], NO_INVITATIONS: [], NO_MODS: [], NO_SCHEDULES: [] });
  const render = () => runner.render(() => useSettings(client, "space"));
  render(); await flushSync();
  assert.equal(render().resources.members.loaded, true, "a slow port read does not delay members");
  assert.equal(render().resources.ports.loading, true);
  ports.reject(new Error("Ports unavailable")); await flushSync();
  assert.equal(render().resources.ports.error, "Ports unavailable");
  assert.equal(render().resources.ports.loaded, false, "a failed first read is not an empty success");
  assert.equal(render().members.length, 1);
  ports = Promise.withResolvers();
  const retry = render().loadResource("ports");
  assert.equal(render().resources.ports.error, null);
  ports.resolve({ endpoints: { app: { port: 3000 } } }); await retry;
  assert.equal(render().ports.app.port, 3000);
  assert.equal(portReads, 2); assert.equal(memberReads, 1, "retry does not reload unrelated sections");
  const older = Promise.withResolvers(); ports = older;
  const first = render().loadResource("ports");
  ports = Promise.withResolvers();
  const second = render().loadResource("ports");
  ports.resolve({ endpoints: { app: { port: 4000 } } }); await second;
  older.resolve({ endpoints: { app: { port: 2000 } } }); await first;
  assert.equal(render().ports.app.port, 4000, "a late read cannot overwrite a newer retry");
  runner.unmount();
}

// Paged lists: a refresh reads only the head, and a page that started before a refresh cannot append.
{
  const runner = createScreenHooks();
  const usePagedQuery = loadChromeComponent("../src/data/query.ts", "usePagedQuery", { ...runner.hooks, useLayoutEffect: (callback) => callback() });
  const pages = { null: { items: ["a", "b"], cursor: "2" }, 2: { items: ["c"], cursor: "3" }, 3: { items: ["d"], cursor: null } };
  const reads = [];
  let gate = null;
  const fetchPage = async (cursor) => { reads.push(cursor); if (gate) await gate.promise; return pages[cursor]; };
  const render = () => runner.render(() => usePagedQuery({ queryKey: ["paged"], enabled: true, fetchPage, id: (item) => item, mergeHead: (loaded, head) => ({ items: [...head.items, ...loaded.items.filter((item) => !head.items.includes(item))], cursor: loaded.cursor }) }));
  render(); await flushSync();
  await render().loadMore();
  assert.deepEqual(render().items, ["a", "b", "c"]);
  pages.null = { items: ["new", "a", "b"], cursor: "2" };
  await runner.queryClient.refetchQueries({ queryKey: ["paged"] });
  assert.deepEqual([render().items, reads.at(-1)], [["new", "a", "b", "c"], null], "a refresh reconciles the head into loaded pages without re-walking them");
  gate = Promise.withResolvers();
  const stale = render().loadMore();
  runner.queryClient.setQueryData(["paged"], { items: ["x"], cursor: "9" });
  gate.resolve(); await stale;
  assert.deepEqual(render().items, ["x"], "a page whose cursor was replaced is discarded");
  runner.unmount();
}

// Navigation-level file protection shares the toolbar's editing/confirmation behavior.
{
  const runner = createScreenHooks();
  let guard;
  const alerts = [];
  let write = Promise.withResolvers();
  const file = { kind: "text", encoding: "utf-8", content: "original", size: 8, mtimeMs: 1 };
  const client = { space: () => ({ files: { read: async () => file, write: () => write.promise } }) };
  let filePath = "notes.txt";
  const renderFile = loadChromeComponent("../app/space/[spaceId]/file.tsx", "FileScreen", {
    ...formScope, ...runner.hooks,
    useRouter: () => ({ back() {} }), useLocalSearchParams: () => ({ spaceId: "space", path: filePath }),
    firstParam: (value) => value ?? "", ...appHooks(() => ({ client })), useToast: () => () => {},
    usePreventRemove: (enabled, callback) => { guard = { enabled, callback }; },
    fileImageUri, modelFormat, FileImagePreview: "FileImagePreview", UrlFilePreview: "UrlFilePreview",
    Alert: { alert: (...args) => alerts.push(args) }, detectCodeLanguage: () => "text", isEditableTextFile, isFileConflictError, classifySaveConflict, isMarkdownFile, isSpaceFsSymlink: (value) => value.kind === "symlink",
    MenuPresence: "MenuPresence", MenuAnchor: "MenuAnchor", AnchoredActionMenu: "AnchoredActionMenu", MAX_EDITABLE_CODE_BYTES: 512 * 1024, CodeBlock: "CodeBlock", CodeEditor: "CodeEditor", MarkdownDocument: "MarkdownDocument", SaveBanner: "SaveBanner", FileError: "FileError", Loader: "Loader", LoadingState: "LoadingState", ListEdgeLoader: "ListEdgeLoader",
  });
  const render = () => chromeNodes(runner.render(renderFile));
  const actions = () => chromeNodes(render().find((node) => node.type === "TopBar").props.actions);
  render(); await flushSync(); render();
  assert.equal(render().some((node) => node.type === "MarkdownDocument"), false, "non-Markdown files keep the code preview");
  assert.equal(guard.enabled, false, "read-only files do not block navigation");
  actions().find((node) => node.props.label === "file.edit").props.onPress(); render();
  assert.equal(guard.enabled, true);
  guard.callback({ data: { action: { type: "GO_BACK" } } });
  assert.equal(render().some((node) => node.type === "CodeEditor"), false, "the first system back exits clean editing");
  actions().find((node) => node.props.label === "file.edit").props.onPress();
  render().find((node) => node.type === "CodeEditor").props.onChangeText("unsaved"); render();
  guard.callback({ data: { action: { type: "GO_BACK" } } });
  assert.equal(alerts.at(-1)[0], "file.discard.title");
  assert.equal(render().find((node) => node.type === "CodeEditor").props.value, "unsaved", "canceling removal keeps edits");
  actions().find((node) => node.props.label === "file.save").props.onPress(); render();
  const alertCount = alerts.length;
  guard.callback({ data: { action: { type: "GO_BACK" } } });
  assert.equal(alerts.length, alertCount, "saving blocks removal without offering to discard an in-flight write");
  write.reject(new Error("offline")); await flushSync();
  assert.equal(render().find((node) => node.type === "CodeEditor").props.value, "unsaved");
  write = Promise.withResolvers();
  actions().find((node) => node.props.label === "file.save").props.onPress();
  write.resolve({ size: 7, mtimeMs: 2 }); await flushSync(); render();
  assert.equal(guard.enabled, false, "a successful save releases navigation protection");
  actions().find((node) => node.props.label === "file.edit").props.onPress();
  render().find((node) => node.type === "CodeEditor").props.onChangeText("discard me"); render();
  guard.callback({ data: { action: { type: "GO_BACK" } } });
  alerts.at(-1)[2].find((button) => button.style === "destructive").onPress(); render();
  assert.equal(guard.enabled, false, "confirmed discard returns to the file preview");
  filePath = "AGENTS.md";
  render(); await flushSync();
  assert.deepEqual(render().filter((node) => ["MarkdownDocument", "CodeBlock"].includes(node.type)).map((node) => [node.type, node.props.markdown]), [["MarkdownDocument", file.content]], "Markdown files preview rendered");
  actions().find((node) => node.props.label === "file.edit").props.onPress();
  assert.equal(render().find((node) => node.type === "CodeEditor").props.value, file.content, "Markdown files edit their source");
  actions().find((node) => node.props.label === "file.cancelEditing").props.onPress();
  Object.assign(file, { kind: "binary", encoding: "base64", mimeType: "image/png", content: "AAAA", delivery: "inline" });
  filePath = "small.png";
  render(); await flushSync();
  assert.equal(render().find((node) => node.type === "FileImagePreview").props.uri, "data:image/png;base64,AAAA");
  assert.equal(actions().some((node) => node.props.label === "file.openExternally"), false);
  Object.assign(file, { content: "", delivery: "url", url: "https://example.com/stream" });
  filePath = "large.png";
  render(); await flushSync();
  assert.equal(render().find((node) => node.type === "FileImagePreview").props.uri, file.url);
  runner.unmount();
}

// Inline content stays in the viewer payload, never in a navigation URL.
{
  const runner = createScreenHooks();
  const uri = "data:image/png;base64,AAAA";
  const routes = [];
  let payload;
  let retries = 0;
  const preview = loadChromeComponent("../src/components/MediaViewers.tsx", "FileImagePreview", {
    ...formScope, ...runner.hooks, Image: "Image", Pressable: "Pressable", Loader: "Loader",
    useRouter: () => ({ push: (route) => routes.push(route) }), setImageViewerPayload: (value) => { payload = value; },
  });
  const render = () => chromeNodes(runner.render(() => preview({ uri, path: "small.png", onRetry: () => retries++ })));
  const image = () => render().find((node) => node.type === "Image");
  assert.equal(image().props.source.uri, uri);
  image().props.onError();
  render().find((node) => node.type === "PrimaryButton").props.onPress();
  assert.equal(retries, 1);
  image().props.onLoad();
  assert.equal(render().some((node) => node.type === "Loader"), false);
  render().find((node) => node.type === "Pressable").props.onPress();
  assert.deepEqual(routes, ["/image-viewer"]);
  assert.deepEqual(payload, { uris: [uri], index: 0 });
  runner.unmount();
}

// A failed profile mutation leaves the real form and Save action available, without reloading.
{
  const runner = createScreenHooks();
  let fail = true;
  let reads = 0;
  const writes = [];
  const profile = { displayName: "Old name", username: "old" };
  const client = { user: {
    getMe: async () => { reads++; return { profile, uuid: "user" }; },
    updateProfile: async (input) => { writes.push(input); if (fail) throw new Error("offline"); return { profile: input }; },
  } };
  const getClaims = async () => ({});
  const showNotice = () => {};
  const renderProfile = loadChromeComponent("../src/components/SettingsScreen.tsx", "ProfileSection", {
    ...formScope, ...runner.hooks, useProfileSession: () => ({ getClaims }), PROFILE_KEY: ["profile"], EMPTY_PROFILE: { profile: null, email: null, uuid: "" },
  });
  const render = () => chromeNodes(runner.render(() => renderProfile({ client, onNotice: showNotice })));
  render(); await flushSync();
  render().find((node) => node.props.placeholder === "settings.profile.displayNamePlaceholder").props.onChangeText("New name");
  render().find((node) => node.type === "PrimaryButton").props.onPress(); await flushSync();
  assert.equal(render().some((node) => node.type === "InlineError"), false, "save errors cannot replace the form with a reload action");
  assert.equal(render().find((node) => node.props.placeholder === "settings.profile.displayNamePlaceholder").props.value, "New name");
  assert.ok(render().some((node) => node.props.accessibilityRole === "alert" && node.props.children.includes("offline")));
  fail = false;
  render().find((node) => node.type === "PrimaryButton").props.onPress(); await flushSync();
  assert.deepEqual(writes.map((input) => input.displayName), ["New name", "New name"]);
  assert.equal(reads, 1, "retry saves the draft rather than fetching the old profile");
  runner.unmount();
}

// Returning from Work editing reloads authoritative metadata, retaining content if refresh fails.
{
  const runner = createScreenHooks();
  const requests = [];
  const client = { apps: { get: () => { const pending = Promise.withResolvers(); requests.push(pending); return pending.promise; } }, user: { likes: { isLiked: async () => false } } };
  const renderWork = loadChromeComponent("../app/work/[appId].tsx", "WorkScreen", {
    ...formScope, ...runner.hooks, useToast: () => () => {},
    useRouter: () => ({}), useLocalSearchParams: () => ({ appId: "work" }), ...appHooks(() => ({ client })), AppHostWebView: "AppHostWebView", LoadingState: "LoadingState",
  });
  const render = () => chromeNodes(runner.render(renderWork));
  const detail = (title) => ({ app: { id: "work", meta: { title } }, space: { name: "Space" }, content: { url: "https://example.com/work" } });
  const edited = () => runner.queryClient.invalidateQueries({ queryKey: ["app:work:detail"] });
  render();
  requests[0].resolve(detail("Old title")); await flushSync(); render();
  void edited(); await flushSync();
  requests[1].resolve(detail("Saved title")); await flushSync();
  assert.equal(render().find((node) => node.type === "TopBar").props.title, "Saved title");
  void edited(); await flushSync();
  requests[2].reject(new Error("offline")); await flushSync();
  assert.ok(render().some((node) => node.type === "AppHostWebView"), "refresh errors do not hide cached Work content");
  render().find((node) => node.type === "DataError").props.onRetry(); await flushSync();
  requests[3].resolve(detail("Retried title")); await flushSync();
  assert.equal(render().some((node) => node.type === "DataError"), false);
  assert.equal(render().find((node) => node.type === "TopBar").props.title, "Retried title");
  runner.unmount();
}

// The real refresh entry point must bootstrap discovery after an uncached Chat failed to open.
{
  const source = ts.createSourceFile("context.tsx", readFileSync(new URL("../src/data/context.tsx", import.meta.url), "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let callback;
  function findRefresh(node) {
    if (ts.isVariableDeclaration(node) && node.name.getText(source) === "refreshSession") callback = node.initializer.getText(source);
    ts.forEachChild(node, findRefresh);
  }
  findRefresh(source); assert.ok(callback);
  let loads = 0;
  const scope = {
    useCallback: (fn) => fn, client: {}, dispatch: () => {}, userKey: "user", queryClient: { setQueryData: () => undefined }, cacheTurnWindow: () => {},
    stateRef: { current: { sessionViews: {}, sessions: [] } },
    sessionLoadRef: { current: async (id) => { assert.equal(id, "uncached"); loads++; } },
  };
  const refresh = new Function(...Object.keys(scope), ts.transpileModule(`return (${callback});`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText)(...Object.values(scope));
  await refresh("uncached");
  assert.equal(loads, 1, "Retry must start the complete load, not return without a request");
  scope.stateRef.current.sessionViews.uncached = { session: { id: "uncached", spaceId: "space" }, space: null };
  await refresh("uncached");
  assert.equal(loads, 2, "a cached summary still needs the missing Space context and subscription setup");
}

// Subscription loading/failure is not "no subscription", and the card opens the matching history.
{
  const runner = createScreenHooks();
  const routes = [];
  let retries = 0;
  const subscriptions = { data: null, loading: true, error: null, load: async () => { retries++; } };
  const renderActivity = loadChromeComponent("../app/(tabs)/(activity)/activity.tsx", "ActivityScreen", {
    ...formScope, ...runner.hooks,
    useRouter: () => ({ push: (route) => routes.push(route) }), useScrollToTop: () => {}, useFloatingTabBarInset: () => 80,
    useEdgeChrome: () => ({ headerHeight: 100 }), ...appHooks(() => ({ connectionState: "open" })),
    useActivity: () => ({ credits: { data: null, error: null }, activity: { data: null, error: null }, refresh: async () => {} }),
    useBillingHistory: () => subscriptions,
    EdgeHeader: "EdgeHeader", AccountAvatar: "AccountAvatar", RefreshControl: "RefreshControl", ConnectionBanner: "ConnectionBanner", PressableScale: "PressableScale", ActivityHeatmapSkeleton: "ActivityHeatmapSkeleton", SettingsGroup: "SettingsGroup", SettingsRow: "SettingsRow",
  });
  const render = () => chromeNodes(runner.render(renderActivity));
  const subscriptionRow = () => render().find((node) => node.type === "SettingsRow" && node.props.title === "activity.subscription.title");
  const empty = () => subscriptionRow().props.detail === "activity.subscription.none";
  assert.equal(empty(), false);
  subscriptions.loading = false; subscriptions.error = "offline";
  assert.equal(empty(), false, "an unsuccessful first read cannot become an empty subscription");
  render().find((node) => node.type === "DataError").props.onRetry();
  assert.equal(retries, 1);
  subscriptions.error = null; subscriptions.data = { kind: "subscriptions", list: { items: [] } };
  assert.equal(empty(), true, "only a resolved empty response displays no subscription");
  subscriptions.data.list.items = [{ status: "active", productName: "Current plan" }]; subscriptions.error = "refresh failed";
  assert.equal(subscriptionRow().props.detail, "Current plan", "refresh failure retains the last known subscription");
  subscriptionRow().props.onPress();
  assert.deepEqual(routes[0], { pathname: "/settings/billing-history", params: { kind: "subscriptions" } });
  const route = loadChromeComponent("../app/settings/billing-history.tsx", "BillingHistoryRoute", { ...chromeScope, useLocalSearchParams: () => routes[0].params, BillingHistoryScreen: "BillingHistoryScreen" });
  assert.equal(route().props.kind, "subscriptions");
}

// New Chat preserves cached spaces, separates initial loading/error/empty, and offers a next step.
{
  const runner = createScreenHooks();
  const state = { spaces: [], sessions: [], booting: true, refreshing: false, spacesError: null, error: null };
  const visits = [];
  let retries = 0;
  let destination;
  const renderNewChat = loadChromeComponent("../app/new-chat.tsx", "NewChatScreen", {
    ...formScope, ...runner.hooks, EmptyState: "EmptyState", SearchField: "SearchField", FlatList: "FlatList",
    useLocalSearchParams: () => ({}), useRouter: () => ({ dismissTo: (path) => { destination = path; } }),
    ...appHooks(() => ({ state, refreshHome: async () => { retries++; }, spaceVisits: visits })), displaySpaceName: (space) => space.name,
    selectSpaceList, normalizeSearchQuery, useSafeAreaInsets: () => ({ bottom: 0 }),
  });
  const render = () => {
    const nodes = chromeNodes(runner.render(renderNewChat));
    const list = nodes.find((node) => node.type === "FlatList");
    return list.props.data.length === 0 ? [...nodes, ...chromeNodes(list.props.ListEmptyComponent)] : nodes;
  };
  assert.ok(render().some((node) => node.type === "LoadingFlatRows"));
  assert.equal(render().some((node) => node.type === "SearchField"), false, "no search field before there is anything to search");
  state.booting = false; state.spacesError = "offline";
  assert.equal(render().some((node) => node.type === "EmptyState"), false);
  render().find((node) => node.type === "DataError").props.onRetry(); assert.equal(retries, 1);
  state.spaces = [{ id: "space", name: "Cached Space" }];
  const list = render().find((node) => node.type === "FlatList");
  assert.deepEqual(list.props.data.map((space) => space.name), ["Cached Space"], "cached choices stay usable during a refresh failure");
  assert.ok(render().some((node) => node.type === "SearchField"));

  // Recently used Spaces come first, and the query filters the full list.
  const now = Date.now();
  state.spaces = [{ id: "stale", name: "Stale Space" }, { id: "fresh", name: "Fresh Space" }];
  visits.push({ spaceId: "fresh", timestamp: now - 60_000 });
  assert.deepEqual(render().find((node) => node.type === "FlatList").props.data.map((space) => space.id), ["fresh", "stale"], "the picker leads with recently used Spaces");
  const field = render().find((node) => node.type === "SearchField");
  field.props.onChangeText("stale");
  assert.deepEqual(render().find((node) => node.type === "FlatList").props.data.map((space) => space.id), ["stale"], "the query filters Spaces by name or description");
  field.props.onChangeText("missing");
  assert.ok(render().some((node) => node.type === "EmptyState"), "an unmatched query offers an empty state instead of a blank list");
  field.props.onChangeText("");

  state.spaces = []; state.spacesError = null;
  render().find((node) => node.type === "EmptyState").props.action.onPress();
  assert.equal(destination, "/(tabs)/(spaces)/spaces");
}

// Tap targets remain usable with large text, and empty-state actions have visible labels.
{
  const chip = loadChromeComponent("../src/components/FilterChip.tsx", "StandaloneChip", formScope)({ label: "Long filter label", selected: false, onPress() {} });
  assert.ok(classes(chip).has("min-h-12") && classes(chip).has("min-w-12"), "chips keep a 48pt touch target");
  assert.equal([...classes(chip)].some((name) => /^h-/.test(name)), false, "fixed height cannot clip enlarged text");
  let pressed = 0;
  const empty = loadChromeComponent("../src/ui.tsx", "EmptyState", formScope)({ icon: "search", title: "No results", action: { icon: "x", label: "Clear filters", onPress: () => { pressed++; } } });
  const action = chromeNodes(empty).find((node) => node.type === "PrimaryButton");
  assert.equal(action.props.label, "Clear filters", "action text must be visible, not only an accessibility label");
  action.props.onPress(); assert.equal(pressed, 1);
}

// Filters are compact capsules inside full-sized touch targets; theme colors come from tokens.
{
  const renderChip = loadChromeComponent("../src/components/FilterChip.tsx", "StandaloneChip", formScope);
  for (const selected of [false, true]) {
    let taps = 0;
    const chip = renderChip({ label: "Completed", selected, onPress: () => { taps++; } });
    assert.equal(chip.props.accessibilityState.selected, selected);
    assert.equal([...classes(chip)].some((name) => name.startsWith("bg-")), false, "the touch target must not become the visible surface");
    const surface = classes(chip.props.children[0]({ pressed: false }));
    assert.ok(surface.has("min-h-9"));
    assert.equal([...surface].some((name) => /^h-/.test(name)), false, "the label must still grow with larger text");
    assert.ok(surface.has("rounded-full"), "filters must remain fully rounded, not rounded rectangles");
    assert.ok(surface.has("overflow-hidden"), "clip the capsule surface to its rounded bounds");
    assert.equal([...surface].some((name) => name.startsWith("border")), false);
    assert.equal(surface.has("bg-accent"), selected, "the selected filter is the filled accent capsule");
    assert.ok(classes(chip.props.children[0]({ pressed: true })).has(selected ? "bg-accent-pressed" : "bg-surface-pressed"));
    chip.props.onPress();
    assert.equal(taps, 1);
  }
}

// In a group, one capsule slides between chips: a chip draws its own capsule only until the group has placed it,
// and the accent label laid over the plain one stays out of the accessibility tree.
{
  const renderGrouped = loadChromeComponent("../src/components/FilterChip.tsx", "GroupedChip", {
    ...formScope, Animated: { View: "Animated.View" }, ChipContent: "ChipContent",
    useId: () => "chip", useRef: (current) => ({ current }), useLayoutEffect() {}, useEffect() {},
    useDerivedValue: (compute) => ({ get: compute }), useAnimatedStyle: (style) => style(),
  });
  const edges = { left: { get: () => 0 }, right: { get: () => 0 }, update() {} };
  for (const selected of [false, true]) {
    const unplaced = renderGrouped({ label: "Agent", selected, onPress() {}, group: { ...edges, rects: new Map() } });
    assert.equal(unplaced.props.accessibilityRole, "tab");
    assert.equal(unplaced.props.accessibilityState.selected, selected);
    assert.ok(classes(unplaced).has("min-h-12") && classes(unplaced).has("min-w-12"), "grouped chips keep a 48pt touch target");
    assert.ok(classes(unplaced.props.children[0]({ pressed: false })).has(selected ? "bg-accent" : "bg-surface"), "an unmeasured chip draws its own capsule");
    const placed = renderGrouped({ label: "Agent", selected, onPress() {}, group: { ...edges, rects: new Map([["chip", { x: 0, y: 6, width: 80, height: 36 }]]) } });
    const surface = placed.props.children[0]({ pressed: false });
    assert.equal([...classes(surface)].some((name) => name.startsWith("bg-")), false, "a placed chip leaves its capsule to the group");
    const accent = chromeNodes(surface).find((node) => node.props?.accessibilityElementsHidden);
    assert.equal(accent?.props.importantForAccessibility, "no-hide-descendants", "the accent label is drawn once for sight, not read twice");
    assert.equal([...classes(accent)].some((name) => /^px-/.test(name)), false, "the accent overlay centers across the full capsule so subpixel rounding on Android never wraps short labels");
  }
}

// A delivered own bubble has no meta; a send in flight or failed has one row the bubble must fit, since a wrapping row pushed the receipt outside a short bubble.
{
  const renderMeta = loadChromeComponent("../src/components/MessageContent.tsx", "BubbleMeta", { ...formScope, useAppTheme: () => ({ colors: { userBubbleMeta: "meta", textFaint: "faint" } }) });
  assert.equal(renderMeta({ local: false, failed: false, t: (key) => key }), null, "a delivered bubble shows no clock or receipt");
  for (const flags of [{ local: true, failed: false }, { local: false, failed: true }]) {
    const row = renderMeta({ ...flags, t: (key) => key });
    assert.equal(row.props.style?.flexWrap, undefined, "the meta row never wraps");
    assert.ok(classes(row).has("flex-row") && classes(row).has("shrink-0") && !classes(row).has("flex-wrap"), "the status stays on one row the bubble must fit");
  }
}

// Check the actual light/dark bubble tokens, including alpha-composited timestamps.
{
  const rgb = (hex) => hex.slice(1).match(/../g).map((value) => parseInt(value, 16));
  const luminance = (color) => color.map((value) => { const s = value / 255; return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4; }).reduce((sum, value, index) => sum + value * [.2126, .7152, .0722][index], 0);
  const ratio = (left, right) => (Math.max(luminance(left), luminance(right)) + .05) / (Math.min(luminance(left), luminance(right)) + .05);
  for (const name of ["lightTheme", "darkTheme"]) {
    const { colors } = loadChromeComponent("../src/theme.ts", name, themeTokenScope);
    const background = rgb(colors.userBubble);
    for (const key of ["userBubbleText", "userBubbleLink", "userBubbleMeta"]) {
      const color = colors[key];
      const [r, g, b, alpha] = color.startsWith("rgba") ? color.match(/[\d.]+/g).map(Number) : [...rgb(color), 1];
      const foreground = [r, g, b].map((value, index) => value * alpha + background[index] * (1 - alpha));
      assert.ok(ratio(foreground, background) >= 4.5, `${name}.${key} must meet 4.5:1 contrast for small text`);
    }
  }
}

// Real ChatPanel refresh callbacks: server-created label filters and memberships update while open.
{
  const runner = createScreenHooks();
  let remoteLabels = [];
  let remoteMembers = [];
  let labelsFetches = 0;
  const client = { space: () => ({
    labels: {
      list: async () => { labelsFetches++; return { labels: remoteLabels }; },
      listItems: async () => ({ items: remoteMembers.map((resourceRef) => ({ resourceRef })) }),
    },
    sessions: { list: async () => ({ sessions: [], pageInfo: { hasMore: false, nextCursor: null } }) },
  }) };
  // Held, as the store and search hooks hold them, so re-renders see the same references.
  const panelApp = { state: { sessionForks: {} }, prefetchSession() {}, refreshSessionStatuses: async () => {}, rememberSessionForks() {} };
  const panelSearch = { query: "", sessions: [], loading: false };
  const renderPanel = loadChromeComponent("../src/components/SpacePanels.tsx", "ChatPanel", {
    ...chromeScope, ...runner.hooks,
    invalidateScopes, EMPTY_LABELS: [], EMPTY_IDS: new Set(), EMPTY_SESSIONS: [], reconcileSessionHead,
    ...appHooks(() => panelApp),
    useRemoteSearch: () => panelSearch,
    buildSessionForkTree, fetchSessionLabels, fetchLabelSessionIds, formatLabelRef, toUserSessionLabels, sessionInitiatorOf, normalizeSearchQuery,
    mergePanelSessions: (current, incoming) => [...current, ...incoming],
    usePagedQuery: () => ({ query: { error: null, refetch: async () => {} }, items: null, hasMore: false, loadingMore: false, loadMoreError: null, loadMore: async () => {} }),
    Avatar: "Avatar", PrimaryButton: "PrimaryButton", SearchField: "SearchField", ScrollView: "ScrollView", AnimatedLegendList: "AnimatedLegendList", SessionLabelSheet: "SessionLabelSheet", Loader: "Loader", LoadingState: "LoadingState", ListEdgeLoader: "ListEdgeLoader", KeyboardAvoidingView: "KeyboardAvoidingView", PANEL_FILL: {},
    FilterChipGroup: "FilterChipGroup", ListContinuityProvider: "ListContinuityProvider", ListContinuityRow: "ListContinuityRow",
    chatPanelItemKey: loadChromeComponent("../src/components/SpacePanels.tsx", "chatPanelItemKey", {}),
    useAnimatedRef: () => ({ current: null }), useScrollOffset() {}, useSharedValue: (value) => ({ get: () => value, set() {} }),
    // Row motion is checked on its own; here the panel's items pass through it untouched.
    useListContinuity: ({ items }) => ({ data: items, rows: {}, itemLayoutAnimation: undefined, onHeaderLayout() {}, onListLayout() {}, setVisibleKeys() {} }),
  });
  const props = { spaceId: "space", spaceName: "Space", sessions: [runningFixture], client, onChipsTouchChange() {}, onClose() {}, onNewChat() {}, onOpenSession() {} };
  const render = () => chromeNodes(runner.render(() => renderPanel(props)));
  const interval = (key) => runner.queryClient.getQueryCache().find({ queryKey: [key] })?.observers[0]?.options._interval;
  const realtime = async (event) => { invalidateScopes(runner.queryClient, spaceRealtimeChange(event)); await flushSync(); };
  render(); await flushSync();
  // cfeed 01M6XJVJD42A3BJ9KGBMPJMQE3: focus changes and the page's menu re-render the mounted panel; with new
  // items every time, LegendList redrew every row and Space pushes stalled twice as long once the panel had opened.
  const listData = () => render().find((node) => node.type === "AnimatedLegendList").props.data;
  assert.equal(listData(), listData(), "a re-render with unchanged inputs keeps the Chats panel's list items");
  assert.equal(interval("space:space:labels"), 15000, "label definitions participate in foreground polling");
  remoteLabels = [{ id: "web-label", name: "Created on web", source: "user", systemKey: null }];
  await realtime({ type: "label.assignments.updated", spaceId: "space", payload: {} });
  const chip = render().find((node) => node.type === "FilterChip" && node.props.label === "Created on web");
  assert.ok(chip, "new remote filters appear without closing the panel or pulling to refresh");
  assert.equal(labelsFetches, 2);
  chip.props.onPress();
  render(); await flushSync();
  assert.equal(interval("space:space:label-members:Created on web"), 15000);
  assert.equal(render().find((node) => node.type === "AnimatedLegendList").props.data.length, 0);
  remoteMembers = [runningFixture.id];
  await realtime({ type: "label.assignments.updated", spaceId: "space", payload: {} });
  assert.equal(render().find((node) => node.type === "AnimatedLegendList").props.data[0].session.id, runningFixture.id, "label assignments made on the web update the current filtered list");
  runner.unmount();
}

for (const success of ["#238552", "#62c994"]) {
  let selected = null;
  const renderHeatmap = loadChromeComponent("../src/components/TokenHeatmap.tsx", "TokenHeatmap", {
    ...chromeScope,
    useState: () => [selected, (value) => { selected = value; }],
    useAppTheme: () => ({ colors: { success, text: "text", textMuted: "muted", surfaceRaised: "empty" }, spacing: { xs: 4, sm: 8, lg: 16 } }),
  });
  const grid = renderHeatmap({ days: activityDays.slice(0, -2) });
  const cells = chromeNodes(grid).filter((node) => node.type === "Pressable");
  assert.equal(cells.length, 91);
  assert.equal(cells.filter((cell) => cell.props.disabled).length, 2, "future days are blank and disabled");
  assert.equal(cells[0].props.style.aspectRatio, 1, "heatmap cells stay square");
  cells[0].props.onPress();
  assert.equal(selected, activityDays[0].date);
  assert.equal(chromeNodes(renderHeatmap({ days: activityDays })).find((node) => node.type === "Pressable").props.accessibilityState.selected, true);
}
for (const background of ["#f7f7f5", "#0f1114", "#000000", "#12345680"]) {
  const backEvents = [];
  const renderTopBar = loadChromeComponent("../src/ui.tsx", "TopBar", { ...chromeScope, useState: (initial) => [initial, () => {}], BarButtonContext: { Provider: "BarButtonContext.Provider" }, useAppTheme: () => ({ colors: { background } }), recordDebugEvent: (name) => backEvents.push(name), GlassBackground: "GlassBackground", GlassBackdrop: "GlassBackdrop", TITLE_CAPSULE: { minHeight: 44, borderRadius: 22 }, BACK_GLYPH: undefined, DRAWN_BACK_GLYPH: undefined, DRAWN_BAR_TAIL: null });
  let backCount = 0;
  const header = renderTopBar({ title: "A long inline title", subtitle: "Space / file.ts", onBack: () => backCount++, actions: { type: "actions" } });
  const headerClasses = classes(header);
  assert.ok(headerClasses.has("bg-background"), "an opaque header paints the screen background token");
  const transparentHeader = renderTopBar({ title: "Chats", transparent: true });
  assert.equal([...classes(transparentHeader)].some((name) => name.startsWith("bg-")), false, "a transparent header paints nothing");
  assert.ok(chromeNodes(transparentHeader).some((node) => node.type === "GlassBackground"), "a title over scrolling content sits on a capsule");
  assert.equal(chromeNodes(header).some((node) => node.type === "GlassBackground"), false, "an opaque bar needs no capsule");
  const renderScrim = loadChromeComponent("../src/ui/EdgeChrome.tsx", "EdgeScrim", { ...chromeScope, LinearGradient: "LinearGradient", SCRIM_CURVES: { top: [{ at: 0, alpha: 1 }, { at: 0.5, alpha: 0.5 }, { at: 1, alpha: 0 }], bottom: [{ at: 0, alpha: 1 }, { at: 0.6, alpha: 0.5 }, { at: 1, alpha: 0 }] }, useAppTheme: () => ({ colors: { background } }) });
  for (const edge of ["top", "bottom"]) {
    const root = renderScrim({ edge, solid: edge === "top" ? 24 : 0 });
    const scrim = chromeNodes(root).find((node) => node.type === "LinearGradient");
    assert.equal(scrim.props.colors[0], colorWithOpacity(background, 1));
    assert.equal(scrim.props.colors.at(-1), colorWithOpacity(background, 0));
    assert.equal(scrim.props.colors.length, scrim.props.locations.length);
    assert.ok(scrim.props.colors.every((color) => /^#[\da-f]{6}(?:[\da-f]{2})?$/.test(color)), "custom alpha colors must not become invalid ten-digit gradient colors");
    assert.equal(root.props.pointerEvents, "none", "the fade never intercepts scrolling or button presses");
    assert.equal(chromeNodes(root).some((node) => node.props?.style?.height === 24), edge === "top", "the status bar stays opaque");
    assert.equal(scrim.props.start.y, edge === "top" ? 0 : 1);
    assert.equal(scrim.props.end.y, edge === "top" ? 1 : 0);
  }
  assert.equal(header.props.style[0].minHeight, 56);
  assert.equal(header.props.style[0].maxHeight, undefined, "large text must be able to increase header height");
  assert.equal([...headerClasses].some((name) => /^(max-h-|h-|border)/.test(name)), false, "no fixed height or bottom border");
  const headerNodes = chromeNodes(header);
  assert.equal(headerNodes.find((node) => node.props?.accessibilityRole === "header").props.numberOfLines, 1);
  const backButton = headerNodes.find((node) => node.type === "IconButton");
  backButton.props.onPressIn();
  backButton.props.onPressOut();
  backButton.props.onTouchCancel();
  backButton.props.onPress();
  assert.equal(backCount, 1);
  assert.deepEqual(backEvents, ["navigation.back.press_in", "navigation.back.press_out", "navigation.back.touch_cancel", "navigation.back.dispatch"]);
  assert.ok(headerNodes.some((node) => node.type === "actions"));
  const paneRootBar = loadChromeComponent("../src/ui.tsx", "TopBar", { ...chromeScope, usePaneBack: () => false, useState: (initial) => [initial, () => {}], BarButtonContext: { Provider: "BarButtonContext.Provider" }, useAppTheme: () => ({ colors: { background } }), GlassBackground: "GlassBackground", GlassBackdrop: "GlassBackdrop", TITLE_CAPSULE: { minHeight: 44, borderRadius: 22 }, BACK_GLYPH: undefined, DRAWN_BACK_GLYPH: undefined, DRAWN_BAR_TAIL: null });
  assert.equal(chromeNodes(paneRootBar({ title: "Chat", onBack: () => {}, transparent: true })).some((node) => node.type === "IconButton"), false, "the right pane's first screen draws no back button");
  const searchHeader = renderTopBar({ title: "Chats", children: { type: "search-input" } });
  assert.ok(chromeNodes(searchHeader).some((node) => node.type === "search-input"));
  assert.ok(!chromeNodes(searchHeader).some((node) => node.props?.accessibilityRole === "header"), "search replaces the title instead of crowding it");
}
const scrimCurve = loadChromeComponent("../src/ui/EdgeChrome.tsx", "scrimCurve", { SCRIM_STEPS: 10 });
for (const hold of [0, 0.2]) {
  const curve = scrimCurve(hold);
  assert.deepEqual(curve[0], { at: 0, alpha: 1 }, "the fade starts opaque, so it meets the solid status bar without a line");
  assert.deepEqual(curve.at(-1), { at: 1, alpha: 0 });
  assert.ok(curve.every((point, index) => index === 0 || (point.at > curve[index - 1].at && point.alpha <= curve[index - 1].alpha)), "stops are distinct and never brighten");
}
for (const topInset of [24, 103, 160]) {
  const offset = chatListViewOffset(0.15, 8, topInset);
  assert.equal(offset, 8 + Math.max(0, Math.round(topInset * 0.85)), "a jumped-to turn lands below the overlaid chrome");
  assert.equal(chatListDistances(0, 1400 + topInset, 800).distanceToOldest, 0, "the oldest edge is the top of a chronological list");
  assert.equal(chatListDistances(1400 + topInset - 800, 1400 + topInset, 800).distanceToLatest, 0, "the newest edge is the bottom of a chronological list");
}
assert.equal(isChatRowVisible(0, 80, 103, 500), false, "a row behind the header is not read");
assert.equal(isChatRowVisible(610, 80, 103, 500), false, "a row behind the composer is not read");
assert.equal(isChatRowVisible(200, 80, 103, 500), true);
assert.equal(isChatRowVisible(588, 80, 103, 500), false, "less than 20 percent visible is not read");
assert.equal(isChatRowVisible(587, 80, 103, 500), true);
assert.equal(isChatRowVisible(-500, 4000, 103, 500), true, "a long message filling the readable viewport is visible");
assert.equal(isChatRowVisible(200, 0, 103, 500), false);
assert.equal(isChatRowVisible(200, 80, 103, 0), false);

const visibleRowEvents = [];
let viewportHeight = 800;
let rowTop = 680;
const measureRequests = [];
const visibilityCleanups = [];
const renderVisibleRows = loadChromeComponent("../src/components/use-chat-visible-rows.ts", "useChatVisibleRows", {
  useRef: (current) => ({ current }), useCallback: (callback) => callback,
  useEffect: (effect) => { visibilityCleanups.push(effect()); }, isChatRowVisible,
});
const visibleRows = renderVisibleRows({
  viewportRef: { current: { measureInWindow: (callback) => callback(0, 0, 390, viewportHeight) } },
  topInset: 103, bottomInset: 150,
  onVisible: ({ viewableItems }) => visibleRowEvents.push(viewableItems.map((item) => item.key)),
});
visibleRows.trackRow("row", { measureInWindow: (callback) => measureRequests.push(() => callback(0, rowTop, 390, 80)) });
visibleRows.onViewableItemsChanged({ viewableItems: [{ key: "row", isViewable: true, index: 0 }] });
measureRequests.shift()();
assert.deepEqual(visibleRowEvents.at(-1), [], "native measurements exclude a row covered by the composer");
rowTop = 540;
visibleRows.measureVisibleRows();
measureRequests.shift()();
assert.deepEqual(visibleRowEvents.at(-1), ["row"], "scrolling into the readable region updates visibility without a new FlatList candidate event");
viewportHeight = 600;
visibleRows.measureVisibleRows();
measureRequests.shift()();
assert.deepEqual(visibleRowEvents.at(-1), [], "keyboard resize updates the readable viewport");
const previousVisibilityEvents = visibleRowEvents.length;
visibleRows.measureVisibleRows();
visibleRows.onViewableItemsChanged({ viewableItems: [] });
measureRequests.shift()();
assert.equal(visibleRowEvents.length, previousVisibilityEvents + 1, "stale measurements cannot restore outdated read candidates");
visibleRows.onViewableItemsChanged({ viewableItems: [{ key: "row", isViewable: true, index: 0 }] });
visibilityCleanups.forEach((cleanup) => cleanup());
measureRequests.shift()();
assert.equal(visibleRowEvents.length, previousVisibilityEvents + 1, "unmount cancels pending visibility callbacks");

const chatMenuInput = { anchor: { x: 338, y: 63, width: 44, height: 44 }, viewport: { x: 0, y: 47, width: 390, height: 763 }, bottomInset: 34 };
const chatMenuLayout = getAnchoredMenuLayout(chatMenuInput);
assert.deepEqual(chatMenuLayout, { left: 132, top: 16, width: 250, maxHeight: 705 });
assert.equal(getAnchoredMenuLayout({ ...chatMenuInput, viewport: { ...chatMenuInput.viewport, width: 160 } }).width, 144, "narrow screens take precedence over the menu width");
assert.equal(chatMenuLayout.left + chatMenuLayout.width, chatMenuInput.anchor.x + chatMenuInput.anchor.width, "a trailing trigger's menu aligns to its right edge");
assert.equal(getAnchoredMenuLayout({ ...chatMenuInput, anchor: { ...chatMenuInput.anchor, x: 16 } }).left, 16, "a leading trigger's menu aligns to its left edge");
assert.equal(chatMenuLayout.top + chatMenuInput.viewport.y, chatMenuInput.anchor.y, "the menu opens over its trigger, which it replaces");
assert.deepEqual(getAnchoredMenuLayout({ ...chatMenuInput, anchor: { ...chatMenuInput.anchor, x: 358, y: 93 }, viewport: { ...chatMenuInput.viewport, x: 20, y: 77 } }), chatMenuLayout, "screen-local coordinates account for safe areas and window offsets");
for (const width of [240, 320, 390, 844]) {
  for (const height of [180, 260, 763]) {
    const layout = getAnchoredMenuLayout({ anchor: { x: width - 52, y: 6, width: 44, height: 44 }, viewport: { x: 0, y: 0, width, height }, bottomInset: 0 });
    assert.ok(layout.left >= 8);
    assert.ok(layout.left + layout.width <= width - 8);
    assert.ok(layout.top + layout.maxHeight <= height - 8);
    assert.ok(layout.maxHeight > 0, "landscape/keyboard-constrained menus must retain scrollable space");
  }
}
const chatMenuEvents = [];
const menuExited = () => undefined;
let menuBackHandler;
let menuBackRemoved = false;
let menuFocused = true;
let menuPredictiveBackBlocked = null;
const menuCleanups = [];
// The rows live in their own component; it is expanded in place so the assertions below still reach them.
let menuTicks = 0;
const menuLit = [];
const menuDrags = [];
const renderMenuContent = loadChromeComponent("../src/components/AnchoredActionMenu.tsx", "AnchoredMenuContent", {
  ...chromeScope, ScrollView: "ScrollView", Fragment: "Fragment",
  useMenuRowHighlight: () => ({ light: (row) => menuLit.push(row?.frame ?? null), plate: null }),
  useRef: (current) => ({ current }), useState: (initial) => [initial, () => undefined],
  useMenuDrag: () => null, dragMenu: (_drag, dx, dy) => menuDrags.push([dx, dy]),
  useImperativeHandle: (ref, factory) => { if (ref) ref.current = factory(); },
  useMemo: (factory) => factory(), useEffect: (effect) => effect(),
  menuScrub: { slack: 24 }, haptics: { selection: () => { menuTicks += 1; } },
});
const renderChatMenu = loadChromeComponent("../src/components/AnchoredActionMenu.tsx", "AnchoredActionMenu", {
  ...chromeScope,
  React: { ...chromeScope.React, createElement: (type, props, ...children) => type === "AnchoredMenuContent" ? renderMenuContent(props) : chromeScope.React.createElement(type, props, ...children) },
  AnchoredMenuContent: "AnchoredMenuContent",
  ScrollView: "ScrollView",
  MorphMenuSurface: "MorphMenuSurface",
  useRef: () => ({ current: null }),
  useState: () => [chatMenuLayout, () => undefined],
  useMenuPresence: () => ({ open: true, onExited: menuExited }),
  useCallback: (callback) => callback,
  useLayoutEffect: () => undefined,
  useEffect: (effect) => { menuCleanups.push(effect()); },
  useSafeAreaInsets: () => ({ bottom: 34 }),
  useWindowDimensions: () => ({ width: 390, height: 844 }),
  useScreenVisible: () => menuFocused,
  BackHandler: { addEventListener: (name, callback) => { assert.equal(name, "hardwareBackPress"); menuBackHandler = callback; return { remove: () => { menuBackRemoved = true; } }; } },
  usePredictiveBackBlock: (active) => { menuPredictiveBackBlocked = active; },
  getAnchoredMenuLayout,
});
const chatMenuProps = {
  anchorRef: { current: null }, title: "Current chat", testID: "chat-actions-menu", onClose: () => chatMenuEvents.push("close"),
  actions: [
    { icon: "share", title: "Share", onPress: () => chatMenuEvents.push("share") },
    { icon: "tag", title: "Labels", disabled: true, onPress: () => chatMenuEvents.push("labels") },
  ],
};
const menuNodes = chromeNodes(renderChatMenu(chatMenuProps));
const menuItems = menuNodes.filter((node) => node.props?.accessibilityRole === "menuitem");
assert.deepEqual(menuNodes.filter((node) => node.type === "Text").flatMap((node) => node.props.children), ["Share", "Labels"], "action menus show only action names, not a duplicate chat or space title");
assert.equal(menuNodes.find((node) => node.props?.accessibilityRole === "menu").props.accessibilityLabel, "Current chat", "the menu retains its screen-reader context");
assert.equal(menuNodes.find((node) => node.props?.accessibilityRole === "menu").props.testID, "chat-actions-menu");
assert.equal(menuItems.length, 2);
assert.equal(menuItems[1].props.accessibilityActions, undefined, "a disabled item offers no activate action");
assert.equal(menuItems[1].props.accessibilityState.disabled, true);
menuItems[0].props.onAccessibilityAction({ nativeEvent: { actionName: "activate" } });
assert.deepEqual(chatMenuEvents.splice(0), ["close", "share"], "close the menu before executing Share or opening another surface");
// A finger picks the row it lifts on; sliding through rows ticks once per row, and a disabled row is never picked.
{
  const scrubEvents = [];
  const scrubNodes = chromeNodes(renderMenuContent({ testID: "scrub-menu", onClose: () => scrubEvents.push("close"), sections: [{ actions: [
    { icon: "share", title: "Share", onPress: () => scrubEvents.push("share") },
    { icon: "pencil", title: "Rename", onPress: () => scrubEvents.push("rename") },
    { icon: "tag", title: "Labels", disabled: true, onPress: () => scrubEvents.push("labels") },
  ] }] }));
  scrubNodes.filter((node) => node.props?.accessibilityRole === "menuitem").forEach((row, index) => row.props.onLayout({ nativeEvent: { layout: { y: index * 42, height: 42 } } }));
  const rows = scrubNodes.find((node) => node.props?.pointerEvents === "box-only");
  rows.props.onLayout({ nativeEvent: { layout: { width: 250, height: 126 } } });
  const at = (x, y) => ({ nativeEvent: { locationX: x, locationY: y, pageX: 100 + x, pageY: 300 + y } });
  rows.props.onResponderGrant(at(40, 20));
  rows.props.onResponderRelease(at(40, 24));
  assert.deepEqual(scrubEvents.splice(0), ["close", "share"], "a tap picks the row under it");
  menuTicks = 0;
  rows.props.onResponderGrant(at(40, 20));
  rows.props.onResponderMove(at(40, 60));
  rows.props.onResponderMove(at(40, 110));
  assert.equal(menuTicks, 1, "a slide ticks on reaching a new row, not over a disabled one");
  rows.props.onResponderRelease(at(40, 110));
  assert.deepEqual(scrubEvents.splice(0), [], "lifting on a disabled row picks nothing");
  rows.props.onResponderGrant(at(40, 20));
  rows.props.onResponderMove(at(40, 60));
  rows.props.onResponderRelease(at(40, 60));
  assert.deepEqual(scrubEvents.splice(0), ["close", "rename"], "a slide picks the row it lifts on");
  rows.props.onResponderGrant(at(40, 20));
  rows.props.onResponderMove(at(300, 60));
  rows.props.onResponderRelease(at(300, 60));
  assert.deepEqual(scrubEvents.splice(0), [], "lifting off the menu picks nothing");
  rows.props.onResponderGrant(at(40, 20));
  rows.props.onResponderTerminate();
  assert.deepEqual(scrubEvents.splice(0), [], "a scroll that takes the touch cancels the pick");
  assert.deepEqual(menuDrags.at(-1), [0, 0], "the panel springs back once the finger lets go");
  assert.deepEqual(menuLit.slice(-2), [{ top: 0, height: 42 }, null], "the lit row's capsule goes once the touch is cancelled");
  // A press held on a select row drives the open menu in window coordinates: it lights rows, and picks the one it lifts on.
  const driveRef = { current: null };
  const drivenNodes = chromeNodes(renderMenuContent({ testID: "select-menu", onDrive: (drive) => { driveRef.current = drive; }, onClose: () => scrubEvents.push("close"), sections: [{ actions: [
    { title: "System browser", checked: true, onPress: () => scrubEvents.push("system") },
    { title: "In-app browser", checked: false, onPress: () => scrubEvents.push("in-app") },
  ] }] }));
  drivenNodes.filter((node) => node.props?.accessibilityRole === "menuitem").forEach((row, index) => row.props.onLayout({ nativeEvent: { layout: { y: index * 42, height: 42 } } }));
  const drivenRows = drivenNodes.find((node) => node.props?.pointerEvents === "box-only");
  drivenRows.props.onLayout({ nativeEvent: { layout: { width: 250, height: 84 } } });
  drivenRows.props.ref.current = { measureInWindow: (callback) => callback(100, 300) };
  assert.ok(!drivenNodes.some((node) => node.type === "AppIcon" && node.props.name !== "check"), "a picker's choices have no glyph column");
  menuLit.length = 0;
  driveRef.current.move(150, 360);
  assert.deepEqual(menuLit.at(-1), { top: 42, height: 42 }, "a held press slid onto a choice lights it");
  driveRef.current.release(500, 360);
  assert.deepEqual(scrubEvents.splice(0), [], "lifted off the menu, a held press picks nothing and leaves it open");
  driveRef.current.release(150, 360);
  assert.deepEqual(scrubEvents.splice(0), ["close", "in-app"], "lifted on a choice, a held press picks it");
}
menuNodes.find((node) => node.props?.accessibilityRole === "button").props.onPress();
assert.deepEqual(chatMenuEvents.splice(0), ["close"]);
menuNodes.find((node) => node.props?.accessibilityRole === "menu").props.onAccessibilityEscape();
assert.deepEqual(chatMenuEvents.splice(0), ["close"]);
assert.equal(menuBackHandler(), true);
assert.deepEqual(chatMenuEvents.splice(0), ["close"], "Android back dismisses the menu without navigating away");
assert.equal(menuPredictiveBackBlocked, true, "an open menu keeps the back gesture from previewing the screen underneath");
assert.equal(menuNodes.find((node) => node.props?.accessibilityRole === "menu").props.onClosed, menuExited, "the menu unmounts once it has shrunk back into its trigger");
assert.equal(menuNodes.find((node) => node.type === "ScrollView").props.keyboardShouldPersistTaps, "always");
assert.ok(!menuNodes.some((node) => node.type === "Modal"), "opening a native share sheet must not compete with another Modal");
const barMenuNodes = chromeNodes(renderChatMenu({ ...chatMenuProps, heading: "All", actions: [{ icon: "messages", title: "All", checked: true, onPress: () => undefined }] }));
assert.deepEqual(barMenuNodes.find((node) => node.props?.accessibilityRole === "header").props.children, ["All"], "a navigation-bar menu shows its heading, as UIKit's does");
assert.deepEqual(barMenuNodes.filter((node) => node.type === "AppIcon").map((node) => node.props.name), ["check", "messages"], "a navigation-bar menu keeps the glyph and checks in its own column");
const choiceMenuNodes = chromeNodes(renderChatMenu({ ...chatMenuProps, actions: [{ icon: "messages", title: "All", checked: true, onPress: () => undefined }, { icon: "archive", title: "Archived", checked: false, onPress: () => undefined }] }));
assert.deepEqual(choiceMenuNodes.filter((node) => node.type === "AppIcon").map((node) => node.props.name), ["check", "messages", "archive"], "a menu of choices keeps its checks in their own column, before the glyphs");
menuCleanups[0]();
assert.equal(menuBackRemoved, true);
menuFocused = false;
renderChatMenu(chatMenuProps);
assert.deepEqual(chatMenuEvents.splice(0), ["close"], "leaving the chat must dismiss its menu");
assert.equal(menuPredictiveBackBlocked, false);

// A composer menu stays mounted after its owner closes it, until it has shrunk back into its button.
let presenceMounted;
const renderPresence = loadChromeComponent("../src/ui/MorphMenuSurface.tsx", "MenuPresence", {
  ...chromeScope,
  menuScrub: { plateInset: 8 },
  useState: (initial) => { presenceMounted ??= initial; return [presenceMounted, (next) => { presenceMounted = next; }]; },
  useMemo: (factory) => factory(),
  PresenceContext: { Provider: "PresenceProvider" },
});
// A render-phase state update re-renders at once, as React does.
const presence = (open) => { renderPresence({ open, children: "menu" }); return renderPresence({ open, children: "menu" }); };
assert.equal(presence(false), null);
assert.equal(presence(true).props.value.open, true);
const closingPresence = presence(false);
assert.equal(closingPresence?.props.value.open, false, "a closed menu stays mounted while it shrinks back");
assert.deepEqual([closingPresence.props.children].flat(), ["menu"]);
closingPresence.props.value.onExited();
assert.equal(presence(false), null, "the menu unmounts once it is back in its button");

// Read the actual Space menu declaration so the migration cannot silently drop an operation.
const spaceMenuSource = ts.createSourceFile("space.tsx", readFileSync(new URL("../app/space/[spaceId]/index.tsx", import.meta.url), "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
let spaceMenuElement;
function findSpaceMenu(node) {
  if (ts.isJsxSelfClosingElement(node) && node.tagName.getText(spaceMenuSource) === "AnchoredActionMenu") spaceMenuElement = node;
  ts.forEachChild(node, findSpaceMenu);
}
findSpaceMenu(spaceMenuSource);
assert.ok(spaceMenuElement);
// The menu takes a named list (the iOS system menu shares it), so follow the name to its declaration.
const spaceMenuActionsName = spaceMenuElement.attributes.properties.find((prop) => ts.isJsxAttribute(prop) && prop.name.getText(spaceMenuSource) === "sections").initializer.expression.getText(spaceMenuSource);
let spaceMenuActions;
function findSpaceMenuActions(node) {
  if (ts.isVariableDeclaration(node) && node.name.getText(spaceMenuSource) === spaceMenuActionsName) spaceMenuActions = node.initializer.getText(spaceMenuSource);
  ts.forEachChild(node, findSpaceMenuActions);
}
findSpaceMenuActions(spaceMenuSource);
assert.ok(spaceMenuActions, "the Space menu's sections are declared in the screen");
const buildSpaceActions = new Function("space", "t", "setActivePanel", "togglePin", "router", "checkpointing", "createCheckpoint", ts.transpileModule(`return (${spaceMenuActions});`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText);
for (const isPinned of [false, true]) {
  const events = [];
  const sections = buildSpaceActions({ id: "space-123", isPinned }, (key) => key, (panel) => events.push(panel), () => events.push("togglePin"), { push: (route) => events.push(route) }, false, () => events.push("checkpoint"));
  assert.deepEqual(sections.map((section) => section.actions.map((action) => action.icon)), [["messages", "folder-open"], ["square-pen", isPinned ? "pin-off" : "pin", "bookmark"]]);
  const actions = sections.flatMap((section) => section.actions);
  assert.equal(actions[3].title, isPinned ? "space.unpin" : "space.pin");
  assert.equal(actions[3].disabled, undefined, "a pin in flight never blocks the next tap");
  menuFocused = true;
  const spaceMenu = renderChatMenu({ anchorRef: { current: null }, title: "Space", testID: "space-actions-menu", onClose: () => events.push("close"), sections });
  assert.equal(chromeNodes(spaceMenu).find((node) => node.props?.accessibilityRole === "menu").props.testID, "space-actions-menu");
  const items = chromeNodes(spaceMenu).filter((node) => node.props?.accessibilityRole === "menuitem");
  const activate = (item) => item.props.onAccessibilityAction({ nativeEvent: { actionName: "activate" } });
  activate(items[0]);
  assert.deepEqual(events.splice(0), ["close", "chat"]);
  activate(items[1]);
  assert.deepEqual(events.splice(0), ["close", { pathname: "/space/[spaceId]/files", params: { spaceId: "space-123" } }]);
  activate(items[2]);
  assert.deepEqual(events.splice(0), ["close", { pathname: "/space/[spaceId]/edit", params: { spaceId: "space-123" } }]);
  activate(items[3]);
  assert.deepEqual(events.splice(0), ["close", "togglePin"]);
}

// cfeed 01M6XJVJD42A3BJ9KGBMPJMQE3: the drawn Space menu's open state lived in the screen, so opening and closing
// it re-rendered the whole page and its mounted panels. Only the menu's own host may change.
{
  const spaceRoute = "../app/space/[spaceId]/index.tsx";
  const elementNodes = (node) => {
    if (Array.isArray(node)) return node.flatMap(elementNodes);
    if (!node || typeof node !== "object" || !("type" in node)) return [];
    return [node, ...Object.values(node.props ?? {}).flatMap(elementNodes)];
  };
  const hookRunner = () => {
    const writes = [];
    const base = createScreenHooks();
    const useState = (initial) => { const [value, set] = base.hooks.useState(initial); return [value, (next) => { writes.push(next); set(next); }]; };
    return { writes, hooks: { ...base.hooks, useState }, render: base.render };
  };
  const query = { data: undefined, error: null, isFetching: false, isPending: false, isError: false, refetch() {} };
  const space = { id: "space", name: "Space", slug: "space", isPinned: false, status: "running" };
  const screen = hookRunner();
  const renderScreen = loadChromeComponent(spaceRoute, "SpaceScreen", {
    ...chromeScope, ...screen.hooks,
    useRouter: () => ({ back() {}, push() {} }), useLocalSearchParams: () => ({ spaceId: "space" }), useSpaceRealtime: () => {}, useSpaceRuntime: () => ({ status: null }), useSafeAreaInsets: () => ({ top: 0, bottom: 0 }), useToast: () => () => {},
    useAppActions: () => ({ client: {}, refreshHome: async () => {}, refreshSessionStatuses: async () => {}, refreshSpacePin: async () => false, toggleSpacePin: async () => {}, upsertSpace() {}, prefetchSession() {}, recordSpaceVisit() {} }),
    useAppSelector: (select) => select({ state: { booting: false, refreshing: false, realtimeError: null, spaces: [space], sessions: [] } }),
    shallowEqual: (left, right) => JSON.stringify(left) === JSON.stringify(right), useFocusEffect: () => {}, useQueryClient: () => ({}),
    useScreenQuery: () => query, useSyncQuery: () => {}, usePagedQuery: () => ({ query, items: null, hasMore: false, loadingMore: false, loadMore: async () => {} }),
    SPACE_REFRESH_INTERVAL_MS: 60_000, SPACE_SESSION_COUNT_PAGE_SIZE: 20, NO_SESSIONS: [], NO_CHECKPOINTS: [], NO_APPS: [], NO_TASKS: [],
    sortByRecent: (items) => items, displaySpaceName: (item) => item.name, preferRecentSession: (_current, incoming) => incoming,
    Screen: "Screen", ScrollView: "ScrollView", SpacePanels: "SpacePanels", SessionRow: "SessionRow", Avatar: "Avatar", ActivityHeatmap: "ActivityHeatmap", SectionHeader: "SectionHeader", PrimaryButton: "PrimaryButton", LoadingState: "LoadingState", ResourceRow: "ResourceRow", ResourceEmpty: "ResourceEmpty",
    NativeMenuButton: "NativeMenuButton", nativeMenus: false, AnchoredActionMenu: "AnchoredActionMenu", MenuPresence: "MenuPresence", MenuAnchor: "MenuAnchor",
    SpaceActionsHost: "SpaceActionsHost", SpaceActionsTrigger: "SpaceActionsTrigger",
  });
  const page = screen.render(renderScreen);
  const host = elementNodes(page).find((node) => node.type === "SpaceActionsHost");
  const hostRunner = hookRunner();
  let provided = null;
  const SpaceActionsContext = { Provider: "SpaceActionsContext.Provider" };
  const hostScope = { ...chromeScope, ...hostRunner.hooks, SpaceActionsContext, MenuPresence: "MenuPresence" };
  const renderHost = host ? loadChromeComponent(spaceRoute, "SpaceActionsHost", hostScope) : null;
  const drawHost = () => {
    const tree = hostRunner.render(() => renderHost(host.props));
    provided = tree.props.value;
    return tree;
  };
  if (host) drawHost();
  const renderTrigger = host ? loadChromeComponent(spaceRoute, "SpaceActionsTrigger", { ...chromeScope, SpaceActionsContext, useContext: () => provided, MenuAnchor: "MenuAnchor" }) : null;
  // The trigger sits in the bar inside the page; on a screen without the host it is an inline button.
  const triggerNodes = () => {
    const trigger = elementNodes(page).find((node) => node.type === "SpaceActionsTrigger");
    return trigger ? elementNodes(renderTrigger(trigger.props)) : elementNodes(page);
  };
  triggerNodes().find((node) => node.type === "IconButton" && node.props.label === "space.actions").props.onPress();
  assert.deepEqual(screen.writes, [], "opening the Space menu must not re-render the Space page");
  assert.ok(host, "the Space menu's state lives in its own host");
  const opened = drawHost();
  const [content, presence] = opened.props.children;
  assert.equal(content.props.children[0], host.props.children, "the open menu reuses the page element the screen built, so React skips the page");
  assert.equal(content.props.accessibilityElementsHidden, true, "the page under the open menu is hidden from assistive technology");
  assert.equal(presence.props.open, true);
  const menu = presence.props.children[0];
  assert.deepEqual([menu.type, menu.props.testID, menu.props.sections.flatMap((section) => section.actions).length], ["AnchoredActionMenu", "space-actions-menu", 5]);
  assert.equal(triggerNodes().find((node) => node.type === "MenuAnchor").props.open, true, "the trigger hides while the menu stands in its place");
  menu.props.onClose();
  const closed = drawHost();
  assert.deepEqual(screen.writes, [], "closing the Space menu must not re-render the Space page");
  assert.equal(closed.props.children[1].props.open, false, "closing hands the menu to its presence to shrink away");
  assert.equal(drawHost().props.children[1].props.children[0].props.onClose, menu.props.onClose, "the menu's close handler stays stable, so its back-handler effect does not resubscribe");
}

// Spaces uses the capsule for the create sheet's Cloud / This device choice.
for (const [path, labels, chips] of [
  ["../app/(tabs)/(spaces)/spaces.tsx", ["Recent", "All", "Pinned"], 2],
]) {
  const source = readFileSync(new URL(path, import.meta.url), "utf8");
  assert.match(source, /import \{ FilterChip, FilterChipGroup \} from "@\/src\/components\/FilterChip"/);
  assert.equal((source.match(/<FilterChip\s/g) ?? []).length, chips, "all filters must use the shared capsule");
  const theme = loadChromeComponent("../src/theme.ts", "darkTheme", themeTokenScope);
  const renderChip = loadChromeComponent("../src/components/FilterChip.tsx", "StandaloneChip", { ...chromeScope, useAppTheme: () => theme });
  for (const label of labels) {
    for (const selected of [false, true]) {
      let pressed = false;
      const chip = renderChip({ label, selected, icon: label === "Pinned" ? "pin" : undefined, onPress: () => { pressed = true; } });
      assert.equal(chip.props.accessibilityRole, "tab");
      assert.equal(chip.props.accessibilityState.selected, selected);
      assert.equal(chip.props.accessibilityLabel, label);
      const content = chip.props.children[0]({ pressed: false });
      assert.deepEqual(chromeNodes(content).filter((node) => node.type === "Text").flatMap((node) => node.props.children), [label], "filter names must be visible without long-pressing");
      if (label === "Pinned") assert.ok(chromeNodes(content).some((node) => node.type === "AppIcon" && node.props.name === "pin"));
      chip.props.onPress();
      assert.equal(pressed, true);
    }
  }
}
// This device lists the Spaces it serves, including one no longer loaded, and leads to creating one.
{
  const screen = createScreenHooks();
  const pushes = [];
  let instances = [
    { spaceId: "space-a", root: "/storage/emulated/0/Notes", label: "Internal storage/Notes", state: "ready", error: null },
    { spaceId: "space-gone", root: "/storage/emulated/0/Old", label: "Internal storage/Old", state: "stopped", error: null },
  ];
  const state = { booting: false, spaces: [{ id: "space-a", name: "Field notes", description: null, isPinned: false }, { id: "space-b", name: "Cloud", isPinned: false }], sessions: [], sessionViews: {} };
  const created = [];
  const toasts = [];
  let startDevice = async () => null;
  const renderSpaces = loadChromeComponent("../app/(tabs)/(spaces)/spaces.tsx", "SpacesScreen", {
    ...chromeScope, ...screen.hooks,
    useFocusEffect: () => {}, useScrollToTop: () => {}, useFloatingTabBarInset: () => 80,
    useRouter: () => ({ push: (route) => pushes.push(route) }),
    useEdgeChrome: () => ({ headerHeight: 0, onHeaderLayout: () => {} }), EdgeHeader: "EdgeHeader",
    ...appHooks(() => ({ state, spaceList: { loading: false, overview: { spaces: [] }, visits: [], refresh: async () => {} }, userUuid: "user", client: {}, refreshHome: async () => {}, createSpace: async (name) => { created.push(name); return { id: `space-new-${created.length}`, name }; } })),
    useAppTheme: () => ({ colors: {}, spacing: {} }),
    useRemoteSearch: (_client, _query, options) => ({ query: "", spaces: [], enabled: options.enabled }), useSpaceSessionCounts: () => ({}),
    useToast: () => (toast) => toasts.push(toast),
    useDeviceRuntimeInstances: () => instances, deviceRuntimeSupported: true, startDeviceRuntime: (...args) => startDevice(...args),
    useDeviceFolderBrowser: () => ({ listing: { path: "/storage/emulated/0/Drafts", label: "Internal storage/Drafts", spaceId: null }, loading: false, failure: null }), DeviceFolderBrowser: "DeviceFolderBrowser", DeviceSpaceRow: "DeviceSpaceRow",
    isDeviceRuntimeRunning, deviceFolderName, deviceRuntimeRefusalKey, normalizeSearchQuery, displaySpaceName: (space) => space.name,
    selectSpaceList: ({ spaces }) => spaces, personalSpaceActivity: () => new Map(), SPACE_SEARCH_TYPES: ["space"],
    Screen: "Screen", LegendList: "LegendList", AccountAvatar: "AccountAvatar", DataError: "DataError", LoadingRows: "LoadingRows", Field: "Field", FIELD_INPUT_CLASS: "",
    EmptyState: "EmptyState", Loader: "Loader", LoadingState: "LoadingState", ListEdgeLoader: "ListEdgeLoader",
    AdaptiveSheet: "AdaptiveSheet", PrimaryButton: "PrimaryButton", FilterChip: "FilterChip", FilterChipGroup: "FilterChipGroup", SpaceRow: "SpaceRow", SpaceSearchRow: "SpaceSearchRow",
    nativeMenus: false, NativeMenuButton: "NativeMenuButton", AnchoredActionMenu: "AnchoredActionMenu", MenuPresence: "MenuPresence", MenuAnchor: "MenuAnchor",
  });
  const render = () => chromeNodes(screen.render(() => renderSpaces()));
  const list = () => render().find((node) => node.type === "LegendList");
  chromeNodes(render().find((node) => node.type === "LargeTitleBar").props.actions).find((node) => node.props?.name === "filter").props.onPress();
  const deviceAction = () => render().find((node) => node.type === "AnchoredActionMenu").props.actions.find((action) => action.title.startsWith("deviceRuntime.thisDevice"));
  deviceAction().onPress();
  assert.equal(deviceAction().checked, true);
  assert.deepEqual(list().props.data.map((item) => [item.kind, item.instance.spaceId, item.space?.name ?? null]), [["device", "space-a", "Field notes"], ["device", "space-gone", null]], "only served Spaces are listed; an unloaded one stays manageable");
  const row = chromeNodes(list().props.renderItem({ item: list().props.data[0] })).find((node) => node.type !== "ListContinuityRow");
  assert.equal(row.type, "DeviceSpaceRow");
  row.props.onPress();
  assert.deepEqual(pushes.splice(0), [{ pathname: "/space/[spaceId]", params: { spaceId: "space-a" } }]);
  const searchField = () => chromeNodes(list().props.ListHeaderComponent).find((node) => node.type === "LargeTitleSearch").props.field;
  searchField().onChangeText("old");
  assert.deepEqual(list().props.data.map((item) => item.instance.spaceId), ["space-gone"], "a query also matches the folder");
  searchField().onChangeText("");
  instances = [];
  const empty = list().props.ListEmptyComponent;
  assert.equal(empty.props.title, "spaces.empty.device.title");
  empty.props.action.onPress();
  const sheet = render().find((node) => node.type === "AdaptiveSheet");
  assert.equal(sheet.props.visible, true);
  assert.ok(chromeNodes(sheet).some((node) => node.type === "FilterChip" && node.props.icon === "smartphone" && node.props.selected), "creating from the empty state starts on this device");
  // Once created, a Space whose folder fails to connect is entered with the error; the sheet cannot create it twice.
  const createSheet = () => render().find((node) => node.type === "AdaptiveSheet");
  chromeNodes(createSheet()).find((node) => node.type === "Pressable" && node.props.accessibilityLabel === "deviceRuntime.chooseFolder").props.onPress();
  createSheet().props.confirm.onPress();
  startDevice = async () => { throw new Error("native start failed"); };
  createSheet().props.confirm.onPress();
  await flushSync();
  assert.deepEqual(created, ["Drafts"]);
  assert.equal(createSheet().props.visible, false, "the sheet closes once the Space exists");
  assert.deepEqual(pushes.splice(0), [{ pathname: "/space/[spaceId]", params: { spaceId: "space-new-1" } }]);
  assert.deepEqual(toasts.map((toast) => toast.tone), ["danger"], "the connection failure is reported, not swallowed");
  screen.unmount();
}
// The Chats order holds while the list moves under a finger, then takes the new order once it settles.
// Gestures whose end event never arrives (Android ACTION_CANCEL) still release, and forks stay under their parent.
mock.timers.enable({ apis: ["setTimeout"] });
try {
  const screen = createScreenHooks();
  let focusEffect = () => undefined;
  const chat = (id) => ({ id, spaceId: "space", title: id });
  const state = { booting: false, spaces: [], sessions: ["a", "b", "c"].map(chat), sessionForks: {}, sessionLatestTurns: {}, sessionTurnStatuses: {} };
  const renderChats = loadChromeComponent(chatsRoute, "ChatsScreen", {
    ...chromeScope, ...screen.hooks,
    useRouter: () => ({}), useScrollToTop: () => {}, useFloatingTabBarInset: () => 80, useSpaceRealtime: () => {},
    useScreenVisibleEffect: (callback) => { focusEffect = callback; },
    useEdgeChrome: () => ({ headerHeight: 0, onHeaderLayout: () => {}, onScroll: () => {} }), EdgeHeader: "EdgeHeader",
    ...appHooks(() => ({ state, sessionSeen: { baseline: null, entries: {} }, client: {}, connectionUnavailable: false, refreshHome: async () => {}, refreshChats: async () => {}, refreshSessionStatuses: async () => {}, loadMoreSessions: async () => {}, prefetchSession: () => {} })),
    useRemoteSearch: () => ({ query: "", sessions: [], spaces: [] }), useSpaceSessionCounts: () => ({}),
    useInboxSummary: () => ({ unread: 0, label: "0" }), useSourceSessions: () => ({ sessions: [], loading: false, loadingMore: false, error: null, initialized: true, loadMore: () => {}, reload: () => {} }),
    useSessionSourcePreference: () => ({ filter: "all", error: null }), saveSessionSourcePreference: async () => {}, loadSessionSourcePreference: async () => "all",
    useToast: () => () => {}, normalizeSearchQuery, buildSessionForkTree, sessionListStatus, isSessionUnread, CHAT_SEARCH_TYPES: ["chat", "space"],
    Screen: "Screen", LegendList: "LegendList", DataError: "DataError", EmptyState: "EmptyState", LoadingRows: "LoadingRows", LoadingState: "LoadingState", ListEdgeLoader: "ListEdgeLoader",
    nativeMenus: false, AnchoredActionMenu: "AnchoredActionMenu", MenuPresence: "MenuPresence", MenuAnchor: "MenuAnchor",
  });
  const list = () => chromeNodes(screen.render(() => renderChats())).find((node) => node.type === "LegendList");
  const order = () => list().props.data.map((item) => item.session.id);
  assert.deepEqual(order(), ["a", "b", "c"]);
  list().props.onScrollBeginDrag({});
  state.sessions = ["c", "a", "b"].map(chat);
  assert.deepEqual(order(), ["a", "b", "c"], "a drag holds the row order");
  list().props.onScrollEndDrag();
  mock.timers.tick(500);
  list().props.onScroll({});
  mock.timers.tick(500);
  state.sessions = ["c", "a", "b", "d"].map(chat);
  assert.deepEqual(order(), ["a", "b", "c", "d"], "a fling keeps holding; arrivals append below held rows");
  mock.timers.tick(299);
  assert.deepEqual(order(), ["a", "b", "c", "d"], "the order holds briefly after the list settles");
  mock.timers.tick(1);
  assert.deepEqual(order(), ["c", "a", "b", "d"], "the held order releases to recent activity");
  const holdFrom = (ids, next) => {
    state.sessions = ids.map(chat);
    order();
    list().props.onScrollBeginDrag({});
    state.sessions = next.map(chat);
    assert.deepEqual(order(), ids, "a drag holds the row order");
  };
  holdFrom(["a", "b", "c"], ["c", "a", "b"]);
  mock.timers.tick(ORDER_HOLD_MAX_MS - 1);
  assert.deepEqual(order(), ["a", "b", "c"], "a cancelled drag holds until the cap");
  mock.timers.tick(1);
  assert.deepEqual(order(), ["c", "a", "b"], "a drag whose end never arrives still releases at the cap");
  holdFrom(["a", "b", "c"], ["b", "c", "a"]);
  list().props.onMomentumScrollEnd();
  mock.timers.tick(ORDER_SETTLE_MS - 1);
  assert.deepEqual(order(), ["a", "b", "c"]);
  mock.timers.tick(1);
  assert.deepEqual(order(), ["b", "c", "a"], "momentum end settles a hold without a drag end");
  holdFrom(["a", "b", "c"], ["c", "b", "a"]);
  const blur = focusEffect();
  assert.deepEqual(order(), ["a", "b", "c"]);
  blur();
  assert.deepEqual(order(), ["c", "b", "a"], "leaving the tab releases at once");
  holdFrom(["a", "b"], ["a", "b"]);
  state.sessions = ["b", "a", "a1"].map(chat);
  state.sessionForks = { a1: { childSessionId: "a1", parentSessionId: "a", rootSessionId: "a", depth: 1 } };
  assert.deepEqual(order(), ["a", "a1", "b"], "a fork that arrives during a hold lands under its parent, not at the end");
  assert.equal(list().props.data[1].tree.depth, 1);
  screen.unmount();
} finally { mock.timers.reset(); }
// Bot mode in Chats: the Bots view is one row per Bot, each opening the user's Chat with it; Bot Chats leave the other views.
{
  const screen = createScreenHooks();
  const opened = [];
  const chat = (id, spaceId) => ({ id, spaceId, title: id });
  const state = { booting: false, spaces: [{ id: "bot", slug: "cohubbot" }, { id: "work", slug: "work" }], sessions: [chat("bot-work", "bot"), chat("plain", "work")], sessionForks: {}, sessionLatestTurns: {}, sessionTurnStatuses: {} };
  let filter = "bots";
  const entry = { space: { id: "bot", slug: "cohubbot-bot", name: "Cohub" }, note: null, chatId: "talk", running: false, needsYou: false };
  const pinned = { space: { id: "pin", slug: "cohubbot-pin", name: "Pinned", isPinned: true }, note: null, chatId: "pin-talk", running: false, needsYou: false };
  const toggled = [];
  let watched = [];
  const renderChats = loadChromeComponent(chatsRoute, "ChatsScreen", {
    ...chromeScope, ...screen.hooks,
    useRouter: () => ({ push: () => {} }), useScrollToTop: () => {}, useFloatingTabBarInset: () => 80, useSpaceRealtime: (ids) => { watched = ids; },
    useOpenChat: () => (target) => opened.push(target.sessionId),
    useEdgeChrome: () => ({ headerHeight: 0, onHeaderLayout: () => {}, onScroll: () => {} }), EdgeHeader: "EdgeHeader",
    ...appHooks(() => ({ state, sessionSeen: { baseline: null, entries: {} }, client: {}, userUuid: "user", connectionUnavailable: false, refreshHome: async () => {}, refreshChats: async () => {}, refreshSessionStatuses: async () => {}, loadMoreSessions: async () => {}, prefetchSession: () => {}, loadComposerDraft: async () => "", saveComposerDraft: async () => {}, toggleSpacePin: async (spaceId) => { toggled.push(spaceId); } })),
    botOnly: false, useBotMode: () => ({ enabled: true, loaded: true, error: null }), isBotSpace,
    useBots: () => ({ entries: [entry, pinned], loading: false, loadingIds: new Set(), error: null, openChat: async (spaceId) => ({ bot: "talk", pin: "pin-talk" })[spaceId] ?? "", refetch: async () => {} }),
    displaySpaceName: (space) => space.name ?? "",
    useRemoteSearch: () => ({ query: "", sessions: [], spaces: [] }), useSpaceSessionCounts: () => ({}),
    useInboxSummary: () => ({ unread: 0, label: "0" }), useSourceSessions: () => ({ sessions: [], loading: false, loadingMore: false, error: null, initialized: true, loadMore: () => {}, reload: () => {} }),
    useSessionSourcePreference: () => ({ filter, error: null }), saveSessionSourcePreference: async () => {}, loadSessionSourcePreference: async () => filter,
    useToast: () => () => {}, normalizeSearchQuery, buildSessionForkTree, sessionListStatus, isSessionUnread, CHAT_SEARCH_TYPES: ["chat", "space"],
    Screen: "Screen", LegendList: "LegendList", DataError: "DataError", EmptyState: "EmptyState", LoadingRows: "LoadingRows", LoadingState: "LoadingState", ListEdgeLoader: "ListEdgeLoader",
    nativeMenus: false, AnchoredActionMenu: "AnchoredActionMenu", MenuPresence: "MenuPresence", MenuAnchor: "MenuAnchor",
  });
  const list = () => chromeNodes(screen.render(() => renderChats())).find((node) => node.type === "LegendList");
  assert.deepEqual(list().props.data.map((item) => [item.kind, item.entry?.space.id]), [["bot", "bot"]], "the Bots view lists Bots, not Chats");
  const row = chromeNodes(list().props.renderItem({ item: list().props.data[0] })).find((node) => node.type !== "ListContinuityRow");
  assert.equal(row.type, "BotRow");
  row.props.onPress();
  await flushSync();
  assert.deepEqual(opened, ["talk"], "a Bot opens the user's Chat with it");
  // A pinned Bot is a face above the rows, not also a row; a search lists it as a row again.
  const header = () => chromeNodes(list().props.ListHeaderComponent);
  const faces = () => header().find((node) => node.type === "PinnedBots").props;
  assert.deepEqual(faces().entries.map((item) => item.space.id), ["pin"]);
  assert.deepEqual(watched, ["pin"], "a pinned Bot is on screen, so realtime reaches it");
  faces().onPress(pinned);
  row.props.onTogglePin();
  faces().onTogglePin(pinned);
  await flushSync();
  assert.deepEqual([opened, toggled], [["talk", "pin-talk"], ["bot", "pin"]], "a face opens its Bot; a row and a face both toggle the Bot's Space pin");
  entry.space.isPinned = true;
  assert.equal(list().props.ListEmptyComponent, null, "with every Bot pinned the faces stand alone, not over an empty state");
  const search = (query) => header().find((node) => node.type === "LargeTitleSearch").props.field.onChangeText(query);
  search("pin");
  assert.deepEqual([list().props.data.map((item) => item.entry.space.id), faces().entries], [["pin"], []]);
  search("");
  filter = "all";
  assert.deepEqual(list().props.data.map((item) => item.session.id), ["plain"], "with Bot mode on, Bot Chats leave the other views");
  screen.unmount();
}
{
  // A Bot's row and pinned face say every state they show, and offer the pin a hold opens as a named action.
  const toggled = [];
  const readBot = loadChromeComponent("../src/components/BotRow.tsx", "useBot", { ...chromeScope, ...appHooks(() => ({ sessionSeen: { baseline: 0, entries: {} } })), useState: (initial) => [initial, () => {}], displaySpaceName: (space) => space.name, isSessionUnread, haptics: {}, ContextMenu: "ContextMenu" });
  const read = (slug) => readBot({ entry: { space: { id: "bot", slug, name: "Cohub", isPinned: true }, note: { messageId: "m", at: "2026-11-11T00:00:00Z" }, chatId: "talk", running: true, needsYou: true }, onPress: () => {}, onTogglePin: () => toggled.push("bot") });
  const bot = read("cohubbot-bot");
  assert.equal(bot.press.accessibilityLabel, "ui.openNamed, bots.running, bots.needsYou, session.unread, space.pinned");
  assert.deepEqual(bot.press.accessibilityActions, [{ name: "togglePin", label: "bots.unpin" }]);
  bot.press.onAccessibilityAction({ nativeEvent: { actionName: "togglePin" } });
  assert.deepEqual(toggled, ["bot"]);
  assert.equal(read(PRIMARY_BOT_SLUG).press.accessibilityActions, undefined, "the primary Bot's place is not a pin, so it offers none");
}
{
  // A message between Bots says who told whom in the Bots list and on the Bot's page, in both timelines; it is two lines until tapped.
  const peerId = "5b0c2d4e-6f70-4a81-9b92-a3b4c5d6e7f8";
  const t = (key, params) => params ? `${key}(${Object.values(params).join(", ")})` : key;
  const flat = (value) => value.replace(/\s+/g, " ");
  const previewOf = (note) => chromeNodes(loadChromeComponent("../src/components/BotRow.tsx", "BotRow", { ...chromeScope, ...appHooks(() => ({ state: { spaces: [{ id: peerId, name: "Writer" }] } })), useTranslation: () => ({ t }), useBot: () => ({ name: "Cohub", primary: false, unread: false, press: {}, menu: (view) => view }), useRelativeTime: () => "now", previewText: flat, displaySpaceName: (space) => space.name, BOT_ROW_AVATAR_SIZE: 52, Avatar: "Avatar", PrimaryStar: "PrimaryStar" })({ entry: { space: { id: "bot" }, note: { text: "Deck sent.", at: "", messageId: "m", ...note }, running: false, needsYou: false }, onPress: () => {} })).find((node) => node.type === "ListRow").props.subtitle;
  assert.deepEqual([previewOf({ from: peerId }), previewOf({ from: null, to: peerId }), previewOf({ from: "gone" }), previewOf({ from: null })], ["bots.preview.from(Writer, Deck sent.)", "bots.preview.to(Writer, Deck sent.)", "bots.preview.from(bots.otherBot, Deck sent.)", "Deck sent."]);

  const bot = { name: "Cohub", avatarUrl: null };
  const peer = { name: "Writer", avatarUrl: null };
  const exchange = (outgoing) => ({ peer: peerId, outgoing, content: [{ type: "text", text: "Check the deck.\n\nThen report." }] });
  let open = false;
  const opened = [];
  const row = (props) => chromeNodes(loadChromeComponent("../src/components/BotBubbles.tsx", "BotExchangeRow", { ...chromeScope, useTranslation: () => ({ t }), useState: () => [open, (next) => { open = next(open); }], useMemo: (make) => make(), getBubbleMaxWidth: (width) => width, previewText: flat, botExchangeText, BOT_EXCHANGE_AVATAR_SIZE: 20, BOT_EXCHANGE_PREVIEW: 280, BOT_BUBBLE_INSET, Avatar: "Avatar", AppIcon: "AppIcon", MessageContent: "MessageContent", BubbleContext: { Provider: "BubbleContext" }, BubbleContentWidth: { Provider: "BubbleContentWidth" } })({ bot, peer, spaceId: null, onOpenBot: (id) => opened.push(id), ...props }));
  const closed = row({ exchange: exchange(false) });
  const words = (node) => [node.props.children].flat().join("");
  const lines = closed.filter((node) => node.type === "Text").map((node) => [words(node), node.props.numberOfLines]);
  assert.deepEqual(lines, [["bots.exchange(Writer, Cohub)", 1], ["Check the deck. Then report.", 2]], "who told whom, then two lines of what was said");
  const [whole, face] = closed.filter((node) => node.type === "Pressable");
  face.props.onPress();
  whole.props.onPress();
  assert.deepEqual([opened, open, whole.props.accessibilityState], [[peerId], true, { expanded: false }], "the face opens the other Bot; a tap opens the message");
  const openRow = row({ exchange: exchange(true) });
  assert.deepEqual([openRow.find((node) => node.type === "MessageContent").props.content[0].text, words(openRow.find((node) => node.type === "Text"))], ["Check the deck.\n\nThen report.", "bots.exchange(Cohub, Writer)"], "opened, it shows the whole message; one this Bot sent reads the other way round");
  assert.equal(row({ exchange: exchange(false), peer: null }).filter((node) => node.type === "Pressable").length, 1, "a Bot whose Space is not loaded has a face that opens nothing");

  const text = (value, _style, options) => ({ type: "text", value, ...options });
  const disclosureMotion = loadChromeComponent("../src/components/timeline/nodes.ts", "disclosureMotion", { continuity: { disclosureTurn: { duration: 240 }, disclosureReveal: { duration: 150 } }, curves: { easeOut: [0.23, 1, 0.32, 1] } });
  const chevron = loadChromeComponent("../src/components/timeline/nodes.ts", "chevron", { disclosureMotion, icon: (name) => ({ type: "icon", name }) });
  const node = (expanded, known = peer, motion = {}) => loadChromeComponent("../src/components/timeline/nodes.ts", "botExchangeNode", { getBubbleMaxWidth: (width) => width, previewText: flat, botExchangeText, BOT_EXCHANGE_AVATAR_SIZE: 20, BOT_EXCHANGE_PREVIEW: 280, BOT_BUBBLE_INSET, STEP_RULE: 1, color: (value) => value, text, textStyle: () => ({}), icon: (name) => ({ type: "icon", name }), chevron, disclosureMotion, botAvatar: () => ({ type: "avatar" }), contentNodes: (_ctx, scope, content) => [{ type: "content", scope, content }] })({ theme: { colors: {} }, t, width: 390, expanded: new Set(expanded), toggles: new Map(), reducedMotion: false, ...motion }, "m1", exchange(false), bot, known, {}).children[0];
  const [head, body] = node([]).children;
  assert.deepEqual([node([]).action, node([]).payload, head.children[0].action, head.children[0].payload, head.children[1].value, head.children[2].name, body.children[0].value, body.children[0].numberOfLines], ["toggle", { id: "exchange:m1" }, "openBot", { spaceId: peerId }, "bots.exchange(Writer, Cohub)", "chevron-right", "Check the deck. Then report.", 2], "the native timeline draws the same row");
  assert.deepEqual([node(["exchange:m1"]).children[1].children[0].type, node(["exchange:m1"]).accessibilityState, node([], null).children[0].children[0].action], ["content", { expanded: true }, undefined]);
  // A disclosure the reader toggles turns its chevron from the old direction and fades its contents in, keyed per
  // toggle so the native timeline plays each once; one never toggled, or a rebuilt row, draws at rest.
  {
    assert.deepEqual([node([]).children[0].children[2].animations, node(["exchange:m1"]).children[1].animations], [undefined, undefined], "an untoggled disclosure does not animate");
    const opened = node(["exchange:m1"], peer, { toggles: new Map([["exchange:m1", 1]]) });
    assert.deepEqual(opened.children[0].children[2].animations.map(({ property, keyframes, once }) => [property, keyframes.map((frame) => frame.value), once]), [["rotate", [-90, 0], "exchange:m1#1:chevron"]], "opening turns the down chevron in from pointing right");
    assert.deepEqual(opened.children[1].animations.map(({ property, keyframes, once }) => [property, keyframes.map((frame) => frame.value), once]), [["opacity", [0, 1], "exchange:m1#1:contents"]], "opened contents fade in once");
    const closed = node([], peer, { toggles: new Map([["exchange:m1", 2]]) });
    assert.deepEqual([closed.children[0].children[2].name, closed.children[0].children[2].animations[0].keyframes.map((frame) => frame.value), closed.children[0].children[2].animations[0].once, closed.children[1].animations], ["chevron-right", [90, 0], "exchange:m1#2:chevron", undefined], "closing turns the right chevron in from pointing down, under a new key");
    const reduced = node(["exchange:m1"], peer, { toggles: new Map([["exchange:m1", 1]]), reducedMotion: true });
    assert.deepEqual([reduced.children[0].children[2].animations, reduced.children[1].animations?.[0].property], [undefined, "opacity"], "Reduce Motion keeps the fade and drops the turn");
  }
}
const fadeAnimation = { duration: () => fadeAnimation };
const renderConnectionBanner = loadChromeComponent("../src/ui.tsx", "ConnectionBanner", { ...chromeScope, Animated: { View: "Animated.View" }, FadeIn: fadeAnimation, FadeOut: fadeAnimation, motion: { fade: { duration: 150 } }, useOutageAnnouncement: () => undefined, useDelayedStatus: (_key, value) => value });
assert.equal(renderConnectionBanner({ visible: false }), null, "routine connection states must not show a banner");
{
  const nodes = chromeNodes(renderConnectionBanner({ visible: true }));
  assert.ok(classes(nodes[0]).has("absolute"), "the banner overlays content instead of resizing the header");
  assert.ok(nodes.every((node) => node.props?.accessibilityRole !== "alert"), "the banner is announced once by its hook, not re-read as a live alert");
  assert.ok(nodes.some((node) => node.type === "Mascot" && node.props.mood === "worried"), "an outage shows the worried mascot");
  assert.deepEqual(nodes.filter((node) => node.type === "Text").flatMap((node) => node.props.children), ["ui.banner.unavailable"], "actual connection failures remain visible");
}
const scrollTrace = new ChatScrollTrace();
scrollTrace.record("ignored", "test");
assert.equal(scrollTrace.snapshot().entries.length, 0);
assert.throws(() => scrollTrace.resume(), /Start a recording/);
const debugTraceEvents = [];
setDebugTraceSink((name, fields) => debugTraceEvents.push({ name, fields }));
scrollTrace.start({ platform: "android" });
assert.equal(debugTraceEvents[0].name, "chat.scroll.recording.start");
assert.equal(debugTraceEvents[0].fields.source, "recorder");
assert.equal(scrollTrace.alias("session", "private-session-id"), "session-1");
assert.equal(scrollTrace.alias("session", "private-session-id"), "session-1");
assert.equal(scrollTrace.alias("message", "private-message-id"), "message-1");
for (let index = 0; index < 4010; index++) scrollTrace.record("list.scroll", "test", { y: index });
let traceSnapshot = scrollTrace.snapshot();
assert.equal(traceSnapshot.entries.length, 4000);
assert.equal(traceSnapshot.dropped, 11);
assert.equal(traceSnapshot.entries[0].sequence, 12);
assert.equal(traceSnapshot.entries.at(-1).fields.y, 4009);
assert.ok(traceSnapshot.entries.every((entry, index, entries) => index === 0 || entry.elapsedMs >= entries[index - 1].elapsedMs));
scrollTrace.pause();
const pausedSequence = scrollTrace.snapshot().entries.at(-1).sequence;
scrollTrace.record("ignored", "test");
assert.equal(scrollTrace.snapshot().entries.at(-1).sequence, pausedSequence);
scrollTrace.resume();
assert.equal(scrollTrace.snapshot().entries.at(-1).event, "recording.resume");
const exportedTrace = scrollTrace.export();
assert.equal(exportedTrace.includes("private-session-id"), false);
assert.equal(exportedTrace.includes("private-message-id"), false);
const exportedLines = exportedTrace.split("\n").map((line) => JSON.parse(line));
assert.equal(exportedLines.length, 4001);
assert.equal(exportedLines[0].metadata.platform, "android");
assert.equal(exportedLines[1].sequence, 14);
scrollTrace.reset();
setDebugTraceSink(null);
traceSnapshot = scrollTrace.snapshot();
assert.equal(traceSnapshot.entries.length, 0);
assert.equal(traceSnapshot.recording, false);
assert.equal(traceSnapshot.startedAt, null);
assert.equal(scrollTrace.export().includes("android"), false);
scrollTrace.start({ platform: "ios" });
assert.equal(scrollTrace.alias("session", "different-account"), "session-1");
assert.equal(scrollTrace.snapshot().entries[0].sequence, 1);

const bubbleMeta = { width: 48, height: 16 };
const shortBubble = { width: 40, height: 23, lines: [{ x: 0, y: 0, width: 30, height: 23 }] };
assert.deepEqual(getBubbleMetaLayout(null, bubbleMeta, 280), { minWidth: 0, marginTop: 2, inline: false });
assert.equal(getBubbleMetaLayout(shortBubble, null, 280).inline, false);
const shortLayout = getBubbleMetaLayout(shortBubble, bubbleMeta, 280);
assert.equal(shortLayout.minWidth, 86, "short text may grow to accommodate timestamp and status");
assert.equal(shortLayout.inline, false, "wait for actual expanded width before overlapping the footer row");
assert.deepEqual(getBubbleMetaLayout({ ...shortBubble, width: 86 }, bubbleMeta, 280), { minWidth: 86, marginTop: -14, inline: true });
assert.equal(getBubbleMetaLayout({ ...shortBubble, width: 85.5 }, bubbleMeta, 280).inline, false, "fractional overlap must wrap");
const multiBubble = { width: 260, height: 69, lines: [{ x: 0, y: 0, width: 258, height: 23 }, { x: 0, y: 23, width: 255, height: 23 }, { x: 0, y: 46, width: 60, height: 23 }] };
assert.deepEqual(getBubbleMetaLayout(multiBubble, bubbleMeta, 280), { minWidth: 0, marginTop: -14, inline: true });
assert.equal(getBubbleMetaLayout({ ...multiBubble, lines: [...multiBubble.lines.slice(0, 2), { x: 0, y: 46, width: 250, height: 23 }] }, bubbleMeta, 280).inline, false);
assert.equal(getBubbleMetaLayout({ ...shortBubble, width: 280, lines: [{ x: 230, y: 0, width: 50, height: 23 }] }, bubbleMeta, 280).inline, false, "right-aligned/RTL text cannot be covered by right-aligned metadata");
assert.equal(getBubbleMetaLayout(shortBubble, { width: 290, height: 48 }, 280).minWidth, 280);
assert.equal(getBubbleMetaLayout(shortBubble, { width: 0, height: 0 }, 280).inline, false);
assert.equal(getBubbleMetaLayout({ width: 200, height: 0, lines: [] }, bubbleMeta, 280).inline, false);
// A native text-layout callback must not throw on a missing payload: an uncaught throw there
// is fatal on the new architecture, and an empty measurement keeps the footer in its own row.
assert.deepEqual(bubbleTextLines(undefined), [], "a Text without a lines payload measures as no lines");
assert.deepEqual(bubbleTextLines(null), []);
assert.deepEqual(bubbleTextLines([{ x: 1, y: 2, width: 3, height: 4, ascender: 9 }]), [{ x: 1, y: 2, width: 3, height: 4 }], "only the geometry is kept");
assert.equal(getBubbleMetaLayout({ width: 200, height: 0, lines: bubbleTextLines(null) }, bubbleMeta, 280).inline, false);
// A paginated gallery cannot derive a NaN page from a missing width, and a rubber-band
// offset cannot point past the loaded pages.
assert.equal(imageViewerPageIndex(0, 402, 3), 0);
assert.equal(imageViewerPageIndex(805, 402, 3), 2, "the last page keeps its own offset");
assert.equal(imageViewerPageIndex(5000, 402, 3), 2, "a rubber-band offset stays on the last page");
assert.equal(imageViewerPageIndex(NaN, 402, 3), null, "a missing offset leaves the page alone");
assert.equal(imageViewerPageIndex(402, 0, 3), null, "a page width is required before deriving the page");
assert.equal(imageViewerPageIndex(402, 402, 0), null);
// The viewer grows out of a cropped thumbnail: its first frame is the thumbnail's frame and corners, with the
// image scaled to cover it around the same center; a letterboxed tile starts around the image it shows.
{
  const thumb = { x: 20, y: 300, width: 164, height: 164 };
  const cover = imageViewerFlightStart({ rect: thumb, radius: 12, fit: "cover" }, 378, 600, 402, 874);
  assert.equal(cover.clipWidth, 164);
  assert.equal(cover.clipHeight, 164);
  assert.equal(cover.radius, 12);
  assert.equal(cover.scale, 164 / 378, "a portrait image covers a square by its width");
  assert.ok(378 * cover.scale >= 164 && 600 * cover.scale >= 164, "the scaled image fills the crop");
  assert.equal(cover.dx, 20 + 82 - 201);
  assert.equal(cover.dy, 300 + 82 - 437);
  const contain = imageViewerFlightStart({ rect: { x: 16, y: 100, width: 370, height: 320 }, radius: 12, fit: "contain" }, 378, 600, 402, 874);
  assert.equal(contain.scale, 320 / 600);
  assert.equal(contain.clipWidth, 378 * contain.scale, "a letterboxed image starts unclipped");
  assert.equal(contain.clipHeight, 320);
  assert.equal(contain.radius, 0);
  assert.ok(imageViewerOriginUsable(thumb, 402, 874));
  assert.equal(imageViewerOriginUsable(null, 402, 874), false, "an unmeasured thumbnail falls back to the fade");
  assert.equal(imageViewerOriginUsable({ ...thumb, y: -100 }, 402, 874), false, "a thumbnail scrolled under the top edge does not fly");
  assert.equal(imageViewerOriginUsable({ ...thumb, width: 0 }, 402, 874), false);
  assert.equal(imageViewerOriginUsable({ ...thumb, x: NaN }, 402, 874), false);
}
// List continuity: only a change to the same list animates, never its first rows, an appended page, or a change
// under a finger; rows that left stay where they stood until they have faded.
{
  const moving = { sameList: true, quiet: false, fadeOnly: false };
  assert.equal(listContinuityChange(["a", "b"], ["a", "b"], moving), "instant");
  assert.equal(listContinuityChange([], ["a", "b"], moving), "instant", "the first rows land in place");
  assert.equal(listContinuityChange(["a", "b"], ["a", "b", "c"], moving), "instant", "a page appended at the end moves nothing");
  assert.equal(listContinuityChange(["a", "b"], ["c", "d"], { ...moving, sameList: false }), "instant", "another filter is another list");
  assert.equal(listContinuityChange(["a", "b"], ["b", "a"], { ...moving, quiet: true }), "instant", "a held or refreshing list changes in place");
  assert.equal(listContinuityChange(["a", "b"], ["b", "a"], moving), "move");
  assert.equal(listContinuityChange(["a", "b"], ["a"], moving), "move");
  assert.equal(listContinuityChange(["a"], ["r", "a"], { ...moving, fadeOnly: true }), "fade", "remote results only fade in");
  assert.equal(listContinuityChange([], ["r"], { ...moving, fadeOnly: true }), "fade", "remote results fade into an empty search");
  assert.equal(listContinuityChange(["a"], ["a", "r"], { ...moving, fadeOnly: true }), "fade", "remote results after the local rows fade in");
  const key = (item) => item.id;
  const left = withLeavingRows([{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }], [{ id: "d" }, { id: "a" }], key, new Set(["a", "b", "c", "d"]));
  assert.deepEqual(left.items.map(key), ["d", "a", "b", "c"], "rows that left follow the row above them");
  assert.deepEqual([...left.leaving], ["b", "c"]);
  assert.deepEqual(withLeavingRows([{ id: "a" }, { id: "b" }], [{ id: "b" }], key, new Set(["a", "b"])).items.map(key), ["a", "b"], "a first row that left keeps the top");
  // Off-screen leaving rows, zero high, drove LegendList past React's nested-update limit on a cold start.
  const cachedRows = Array.from({ length: 400 }, (_, index) => ({ id: `s${index}` }));
  const trimmed = withLeavingRows(cachedRows, cachedRows.filter((_, index) => index % 7 === 0), key, new Set(["s0", "s1", "s2", "s3"]));
  assert.deepEqual([...trimmed.leaving], ["s1", "s2", "s3"], "only rows on screen stay to fade out");
  assert.deepEqual(trimmed.items.map(key).slice(0, 5), ["s0", "s1", "s2", "s3", "s7"], "rows off screen leave at once");
  assert.deepEqual([...arrivedKeys(["a"], ["b", "a", "c"])], ["b", "c"]);
}
for (const viewport of [240, 320, 360, 390, 768]) {
  assert.ok(getBubbleMaxWidth(viewport) <= viewport - 24);
  for (const scale of [1, 1.3, 2]) {
    for (const lastWidth of [0, 30, 100, 180, 250]) {
      const text = { width: getBubbleMaxWidth(viewport) - 24, height: 46 * scale, lines: [{ x: 0, y: 0, width: 100, height: 23 * scale }, { x: 0, y: 23 * scale, width: lastWidth, height: 23 * scale }] };
      const meta = { width: 48 * scale, height: 16 * scale };
      const result = getBubbleMetaLayout(text, meta, text.width);
      assert.equal(result.minWidth, 0, "multi-line text never changes width for the timestamp");
      if (result.inline) {
        assert.ok(lastWidth + BUBBLE_META_GAP + meta.width <= text.width);
        assert.ok(text.height + result.marginTop >= text.lines[1].y, "tall metadata cannot overlap previous lines");
      } else assert.ok(result.marginTop >= 0);
    }
  }
}

// Execute the real JSX composition to catch a dropped footer between the bubble layers.
const bubbleSource = ts.createSourceFile("MessageContent.tsx", readFileSync(new URL("../src/components/MessageContent.tsx", import.meta.url), "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const bubbleFunctionNames = new Set(["enrichedMarkdownStyle", "TextBlock", "Block", "MessageContent", "MarkdownDocument"]);
const bubbleFunctions = bubbleSource.statements.filter((statement) =>
  ts.isFunctionDeclaration(statement) && bubbleFunctionNames.has(statement.name?.text)
).map((statement) => statement.getText(bubbleSource).replace(/^export /, ""));
assert.equal(bubbleFunctions.length, 5);
const bubbleScope = {
  React: { createElement: (type, props, ...children) => ({ type, props: { ...props, children } }), Fragment: "Fragment" },
  memo: (component) => component,
  useMemo: (factory) => factory(),
  useState: (factory) => [factory()],
  useContext: () => 240,
  useAppTheme: () => ({ mode: "light", colors: { text: "#1d2024", textMuted: "muted", accentBorder: "border", accent: "accent", border: "border", surfaceRaised: "raised" } }),
  typography: { chatBody: { fontSize: 15, lineHeight: 23 }, caption: { fontSize: 12, lineHeight: 17 }, code: { fontSize: 12, lineHeight: 19 } },
  scaleFontSize: (size) => size,
  colorWithOpacity,
  Platform: { OS: "android" },
  EnrichedMarkdownText: "EnrichedMarkdownText",
  useOpenMessageLink: () => () => {},
  useRouter: () => ({ push: () => {} }),
  useRevealedStreamText: (text) => text,
  useAppActions: () => ({ client: null }),
  useSandboxImageUrls: () => new Map(),
  messageMarkdownImages,
  prepareMarkdownDocument,
  setImageViewerPayload: () => {},
  DOCUMENT_MD4C_FLAGS: { latexMath: true, admonitions: true, highlight: true },
  FrontmatterCard: "FrontmatterCard",
  DocumentImageGroup: "DocumentImageGroup",
  TEXT_FAMILY: undefined,
  NO_PATHS: [],
  BubbleContext: null,
  BubbleContentWidth: null,
  View: "View", Text: "Text", BubbleText: "BubbleText",
  ImageGallery: "ImageGallery", ToolCall: "ToolCall", SystemNoteRow: "SystemNoteRow", ViewportReferences: "ViewportReferences", viewportReferences,
  imageUri: (block) => block.source?.type === "url" ? block.source.url : null,
};
const bubbleModule = new Function(...Object.keys(bubbleScope), ts.transpileModule(`${bubbleFunctions.join("\n")}\nreturn { MessageContent, MarkdownDocument, enrichedMarkdownStyle };`, { compilerOptions: { target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React } }).outputText)(...Object.values(bubbleScope));
const bubbleRender = bubbleModule.MessageContent;
const docTree = bubbleModule.MarkdownDocument({ markdown: "- [ ] task\n\n![Remote](https://cdn.example/pic.png)", spaceId: "space" });
const docChildren = docTree.props.children.flat();
const docMarkdownNode = docChildren.find((child) => child?.type === "EnrichedMarkdownText");
const docImageGroupNode = docChildren.find((child) => child?.type === "DocumentImageGroup");
assert.equal(docMarkdownNode?.props.enableTaskListItemToggle, false, "a file preview cannot toggle tasks it would not save");
assert.equal(typeof docMarkdownNode?.props.onImagePress, "function", "tapping an inline image in a file preview opens the image viewer");
assert.equal(docImageGroupNode?.props.items[0]?.uri, "https://cdn.example/pic.png", "standalone remote images render via DocumentImageGroup");
assert.equal(docImageGroupNode?.props.items[0]?.alt, "Remote");
const markdownTheme = { mode: "dark", colors: { text: "#f7f8fa", textMuted: "muted", textSecondary: "secondary", borderStrong: "border-strong", accentBorder: "accent-border", accent: "accent", border: "border", surfaceRaised: "raised", userBubbleCodeBackground: "user-code" } };
const userInlineCode = bubbleModule.enrichedMarkdownStyle(markdownTheme, "#fff6f0", "user-link", true).code;
assert.equal(userInlineCode.color, "#fff6f0", "inline code on a user bubble keeps the bubble foreground");
assert.equal(userInlineCode.backgroundColor, "user-code", "inline code on a user bubble uses its theme surface");
const assistantInlineCode = bubbleModule.enrichedMarkdownStyle(markdownTheme, "body-text", "link", false).code;
assert.equal(assistantInlineCode.color, "#f7f8fa");
assert.equal(assistantInlineCode.backgroundColor, colorWithOpacity("#f7f8fa", 0.1), "inline code is a faint wash of the text, since the renderer paints it to the full line height");
assert.equal(assistantInlineCode.borderColor, "transparent");
const assistantList = bubbleModule.enrichedMarkdownStyle(markdownTheme, "body-text", "link", false).list;
assert.ok(assistantList.marginLeft < 8 && assistantList.gapWidth <= 8, "list markers hang inside the bubble's padding, not at a document indent");
function footerPlacements(node, footer, found = []) {
  if (Array.isArray(node)) { node.forEach((child) => footerPlacements(child, footer, found)); return found; }
  if (!node || typeof node !== "object") return found;
  if (typeof node.type === "function") return footerPlacements(node.type(node.props), footer, found);
  if (node === footer || node.props?.footer === footer) found.push(node.type);
  footerPlacements(node.props?.children, footer, found);
  return found;
}
const footerMarker = { type: "timestamp", props: {} };
for (const text of ["你好", "First paragraph.\n\nLast paragraph.", "## Heading", "> Quote", "- First\n- Last", "**Bold** and `code`.", "---", "https://example.com/a.mp4", "![image](https://example.com/image)", "```ts\nconst x = 1;\n```", "| A | B |\n| --- | --- |\n| 1 | 2 |"]) {
  for (const active of [false, true]) {
    assert.deepEqual(footerPlacements(bubbleRender({ content: [{ type: "text", text }], active, footer: footerMarker }), footerMarker), ["timestamp"], `native markdown keeps the clock on a sibling row: ${text}`);
  }
}
{
  const asked = [
    { type: "text", text: "What is in the corner?" },
    { type: "text", text: "Referenced views:\n- image: `out/plot.png`", _meta: { attachmentKind: "viewport", viewports: [{ kind: "media", path: "out/plot.png" }, { kind: "app", appId: "app", key: "k", label: "Dashboard", content: "" }] } },
  ];
  assert.deepEqual(viewportReferences(asked[1]), [{ kind: "media", label: "plot.png" }, { kind: "app", label: "Dashboard" }], "references name the image and App, not the text the Agent reads");
  assert.equal(viewportReferences(asked[0]), null);
  assert.equal(viewportReferences({ type: "text", text: "x", _meta: { attachmentKind: "viewport", viewports: [{ kind: "unknown" }] } }), null, "unreadable references show as text");
  const rendered = bubbleRender({ content: asked, footer: footerMarker });
  assert.deepEqual(footerPlacements(rendered, footerMarker), ["timestamp"], "the clock follows references once, on its own row");
  const rendersOf = (node, type, found = []) => {
    if (Array.isArray(node)) { node.forEach((child) => rendersOf(child, type, found)); return found; }
    if (!node || typeof node !== "object") return found;
    if (typeof node.type === "function") return rendersOf(node.type(node.props), type, found);
    if (node.type === type) found.push(node);
    rendersOf(node.props?.children, type, found);
    return found;
  };
  assert.equal(rendersOf(rendered, "ViewportReferences").length, 1, "references draw as rows instead of their reference text");
}
{
  const speech = { voice: "v", segments: [{ taskId: "a", status: "completed", url: "https://a" }, { taskId: "b", status: "pending" }] };
  assert.deepEqual([turnSpeechStep(speech, 0), turnSpeechStep(speech, 1), turnSpeechStep(speech, 2)], [{ kind: "play", url: "https://a" }, { kind: "wait" }, { kind: "done" }], "segments play in order and wait while rendering");
  assert.deepEqual(turnSpeechStep({ voice: "v", segments: [{ taskId: "a", status: "failed" }] }, 0), { kind: "fail" });
  const settled = mergeTurnSpeech(speech, { voice: "v", segments: [{ taskId: "a", status: "pending" }, { taskId: "b", status: "completed", url: "https://b" }] });
  assert.deepEqual(settled.segments.map((segment) => segment.status), ["completed", "completed"], "a late response never returns a settled segment to pending");
  assert.equal(mergeTurnSpeech(speech, { voice: "other", segments: [] }).voice, "other", "a new voice replaces the old segments");
  assert.deepEqual([isSpeakableTurn({ status: "completed", executionKind: "agent", assistantText: "Hi" }), isSpeakableTurn({ status: "running", assistantText: "Hi" }), isSpeakableTurn({ status: "completed", executionKind: "generation", assistantText: "Hi" }), isSpeakableTurn({ status: "completed", assistantText: "  " })], [true, false, false, false], "only a finished Agent reply with text reads aloud");
}
{
  assert.equal(isLargeComposerPaste("x".repeat(19_999)), false);
  assert.equal(isLargeComposerPaste("x".repeat(20_000)), true);
  assert.equal(isLargeComposerPaste("line\n".repeat(499)), true, "500 lines is long however short each is");
  assert.deepEqual(composerInsertion("Look at this: ", `Look at this: ${"{}"}`), { inserted: "{}", rest: "Look at this: " });
  assert.deepEqual(composerInsertion("a [selected] b", "a PASTE b"), { inserted: "PASTE", rest: "a  b" }, "a paste over a selection drops the selection too");
  assert.equal(composerInsertion("abc", "ab"), null, "a deletion inserts nothing");
  const stamp = new Date(2026, 10, 20, 9, 5, 7);
  assert.deepEqual(pastedTextFileName('{"a":1}', stamp), { name: "pasted-20261120-090507.json", mimeType: "application/json" });
  assert.deepEqual(pastedTextFileName("{not json", stamp), { name: "pasted-20261120-090507.txt", mimeType: "text/plain" });
}
const streamedFooterSample = "你好，逐字增长。\n\n## Heading\n\n- First\n- Last\n\nDone.";
for (let length = 1; length <= streamedFooterSample.length; length++) {
  const content = [{ type: "thinking", thinking: "Earlier thought." }, { type: "text", text: streamedFooterSample.slice(0, length) }];
  assert.deepEqual(footerPlacements(bubbleRender({ content, active: true, footer: footerMarker }), footerMarker), ["timestamp"], `append ${length} must not remeasure inline metadata`);
}
const bubbleImage = { type: "image", source: { type: "url", url: "fixture://image" } };
assert.deepEqual(footerPlacements(bubbleRender({ content: [bubbleImage], footer: footerMarker }), footerMarker), ["timestamp"]);
assert.deepEqual(footerPlacements(bubbleRender({ content: [bubbleImage, { type: "text", text: "Caption" }], footer: footerMarker }), footerMarker), ["timestamp"]);
assert.deepEqual(footerPlacements(bubbleRender({ content: [{ type: "text", text: "Text" }, { type: "text", text: "  " }], footer: footerMarker }), footerMarker), ["timestamp"]);
assert.deepEqual(footerPlacements(bubbleRender({ content: [{ type: "tool_use", id: "tool", name: "read", input: {} }, { type: "tool_result", tool_use_id: "tool", content: "result" }], footer: footerMarker }), footerMarker), ["timestamp"]);
assert.deepEqual(footerPlacements(bubbleRender({ content: [{ type: "text", text: "No footer" }] }), footerMarker), []);

// A reply has no bubble; its actions, Turn, model, usage, and time share one line under it.
{
  const replyT = (key, values) => key === "message.tokens.cached" ? `${values.count} cached` : key;
  const mc = "../src/components/MessageContent.tsx";
  const formatTokenCount = loadChromeComponent(mc, "formatTokenCount", {});
  assert.deepEqual([245_200, 12_345, 2_100, 1_234_567].map(formatTokenCount), ["245K", "12.3K", "2.1K", "1.2M"], "past three digits the decimal is noise");
  const replyDetailParts = loadChromeComponent(mc, "replyDetailParts", { turnSequenceForMessage, formatTokenCount, DETAIL_SEPARATOR: " · ", requestedThinkingLevel: (meta) => meta?.requestedThinkingLevel ?? null, formatThinkingLevel: (level) => level });
  const estimateTextWidth = loadChromeComponent(mc, "estimateTextWidth", {});
  const fitReplyDetails = loadChromeComponent(mc, "fitReplyDetails", { estimateTextWidth, DETAIL_SEPARATOR: " · " });
  // The reported line: #2 · deepseek-flash with 245.2K in (245.0K cached) and 2.1K out, 246pt left for it on a 375pt phone.
  const reported = { model: "deepseek-flash", usage: { input: 200, cacheRead: 245_000, output: 2_100 }, meta: { turnId: "turn", turnSequence: 2 } };
  const { identity, parts } = replyDetailParts(reported, replyT);
  assert.deepEqual([identity, parts], ["#2 · deepseek-flash", ["↑245K", "↓2.1K", "245K cached"]]);
  assert.equal(fitReplyDetails(identity, parts, 246, 11), "#2 · deepseek-flash · ↑245K · ↓2.1K", "parts that do not fit drop whole, from the least important, never cut mid-word");
  assert.equal(fitReplyDetails(identity, parts, 400, 11), "#2 · deepseek-flash · ↑245K · ↓2.1K · 245K cached");
  assert.equal(fitReplyDetails(identity, parts, 100, 11), identity, "the Turn and model always show");
  assert.ok(estimateTextWidth("#2 · deepseek-flash · ↑245.2K 245.0K cached", 11) >= 245, "the estimate covers the 245pt the reported line measured on device");
  const reply = { model: "claude-sonnet", usage: { input: 1200, cacheRead: 8000, output: 1500 }, meta: { turnId: "turn", turnSequence: 12, requestedThinkingLevel: "high" } };
  const ReplyMeta = loadChromeComponent(mc, "ReplyMeta", {
    ...chromeScope, replyDetailParts, fitReplyDetails, estimateTextWidth, formatTokenCount, turnSequenceForMessage, DETAIL_SEPARATOR: " · ", REPLY_META_HEIGHT: 44, Loader: "Loader",
    requestedThinkingLevel: (meta) => meta?.requestedThinkingLevel ?? null, formatThinkingLevel: (level) => level,
    getReplyContentWidth, getReplyRowWidth, typography: { micro: { fontSize: 11 } }, useWindowDimensions: () => ({ fontScale: 1 }),
    useAppTheme: () => ({ colors: { textFaint: "faint", accent: "accent", warning: "warning" } }), useTranslation: () => ({ t: replyT }), useState: (value) => [value, () => {}], useEffect: () => {},
    useTurnSpeechPhase: (turnId) => turnId === "playing-turn" ? "playing" : "idle", speechIcon, speechLabelKey,
  });
  const line = ReplyMeta({ message: { ...reply, usage: null }, clock: "14:32", copyText: "answer", availableWidth: 390, onCopy: () => {}, onFork: () => {}, forkDisabled: false, forking: false });
  const buttons = chromeNodes(line).filter((node) => node.type === "Pressable" && classes(node).has("size-8"));
  assert.deepEqual([line.props.style.minHeight, buttons.length], [44, 2], "copy and fork share the reply's one line");
  for (const button of buttons) assert.ok(classes(button).has("size-8") && button.props.hitSlop === 6, "32pt buttons reach 44pt touch targets inside their 44pt line, since hitSlop never extends past a parent");
  const spoken = [];
  const speaking = ReplyMeta({ message: { ...reply, usage: null, meta: { ...reply.meta, turnId: "playing-turn" } }, clock: "14:32", copyText: "answer", availableWidth: 390, onCopy: () => {}, forkDisabled: false, forking: false, onSpeak: (turnId) => spoken.push(turnId) });
  const speakButton = chromeNodes(speaking).filter((node) => node.type === "Pressable" && classes(node).has("size-8")).at(-1);
  assert.equal(speakButton.props.accessibilityState.selected, true, "the reply reading aloud shows its pause control");
  speakButton.props.onPress();
  assert.deepEqual(spoken, ["playing-turn"], "the control toggles its own Turn");
  const detailsText = chromeNodes(line).find((node) => node.type === "Text" && classes(node).has("flex-1"));
  assert.deepEqual([detailsText.props.numberOfLines, detailsText.props.selectable], [1, undefined], "the details stay on one line; selectable text on Android ignores the line limit and wraps out of the row");
  const narrow = ReplyMeta({ message: reported, clock: "12:09", copyText: "answer", availableWidth: 375, onCopy: () => {}, onFork: () => {}, forkDisabled: false, forking: false });
  const reveal = chromeNodes(narrow).find((node) => node.type === "Pressable" && node.props.accessibilityState?.expanded === false);
  assert.ok(reveal && classes(reveal).has("self-stretch"), "dropped parts are a full-height tap away");
  assert.equal(reveal.props.accessibilityLabel, "#2 · deepseek-flash · ↑245K · ↓2.1K · 245K cached", "screen readers always get every part");
  assert.equal(chromeNodes(reveal).find((node) => node.type === "Text").props.children.join(""), "#2 · deepseek-flash · ↑245K · ↓2.1K");
  const StreamCard = loadChromeComponent("../src/components/MessageContent.tsx", "StreamCard", {
    ...chromeScope, REPLY_INSET_X: 16, REPLY_META_HEIGHT: 44, getReplyContentWidth, getReplyRowWidth, formatElapsed,
    useElapsedSeconds: (startedAt, running) => running ? startedAt ? 72 : 3 : null,
    useWindowDimensions: () => ({ width: 390 }), useTranslation: () => ({ t: replyT }), hasRenderableContent: (content) => content.length > 0,
    BubbleContentWidth: { Provider: "BubbleContentWidthProvider" }, MessageContent: "MessageContent", LiveDot: "LiveDot", ShimmerText: "ShimmerText", TypingIndicator: "TypingIndicator", answerBlocks, thinkingBlocks,
  });
  for (const [content, status] of [[[{ type: "text", text: "partial" }], "streaming"], [[], "pending"], [[], "failed"]]) {
    const card = StreamCard({ content, status });
    assert.equal(chromeNodes(card).find((node) => node.props?.style?.height !== undefined)?.props.style.height, 44, `the ${status} reply's status line matches the finished reply's line, so the swap at the end of a Turn moves nothing`);
  }
  const statusText = (status) => chromeNodes(StreamCard({ content: [], status })).find((node) => node.type === "Text" && classes(node).has("text-caption"));
  assert.deepEqual([classes(statusText("interrupted")).has("text-fg-muted"), classes(statusText("failed")).has("text-danger")], [true, true], "a reply the user stopped is quiet; only a failure is red");
  const liveClock = (props) => chromeNodes(StreamCard({ content: [], status: "streaming", ...props })).find((node) => node.type === "Text" && classes(node).has("tabular-nums"))?.props.children.join("");
  assert.equal(liveClock({ startedAt: "2026-10-31T09:00:00.000Z" }), "1m 12s", "the live line counts how long the Turn has run");
  assert.equal(liveClock({}), "3s", "a Turn not yet known counts from when the reply appeared");
  assert.equal(chromeNodes(StreamCard({ content: [], status: "failed", startedAt: "2026-10-31T09:00:00.000Z" })).some((node) => node.type === "Text" && classes(node).has("tabular-nums")), false, "a finished reply stops counting");
  assert.deepEqual(shimmerGlyphs("waiting claude…"), ["w", "a", "i", "t", "i", "n", "g", " c", "l", "a", "u", "d", "e", "…"], "a space leads the glyph after it, so no glyph ends in whitespace");
  assert.equal(shimmerGlyphs("正在思考…").join(""), "正在思考…");
  const shortWave = shimmerWave(9);
  const longWave = shimmerWave(60);
  assert.ok(shortWave.keyframes.every((frame, index, frames) => index === 0 || frame.at > frames[index - 1].at) && shortWave.keyframes.at(-1).at === 1, "the keyframes run once through a pass");
  assert.ok(shortWave.stagger * 8 < shortWave.duration && longWave.stagger * 59 <= 1000 && longWave.stagger < shortWave.stagger, "the light crosses a short label at its pace and a long one within the sweep, leaving a rest before the next pass");
  // Only the answer is the reply; the thinking belongs to the Turn's steps, live and finished alike.
  const thought = { type: "thinking", thinking: "Weighing options" };
  const answer = { type: "text", text: "Done." };
  const thinkingOnly = chromeNodes(StreamCard({ content: [thought], status: "streaming" }));
  assert.deepEqual([thinkingOnly.some((node) => node.type === "MessageContent"), thinkingOnly.some((node) => node.type === "ShimmerText" && node.props.label === "message.stream.thinking")], [false, true], "while only thinking streams, the status line says so instead of showing it");
  assert.deepEqual(chromeNodes(StreamCard({ content: [thought, answer], status: "streaming" })).find((node) => node.type === "MessageContent").props.content, [answer]);
  const MessageBubble = loadChromeComponent("../src/components/MessageContent.tsx", "MessageBubble", {
    ...chromeScope, memo: (component) => component, useMemo: (factory) => factory(), useSyncExternalStore: () => false, useTraceTouches: () => ({}),
    chatScrollTrace: { subscribe: () => () => {}, isRecording: () => false }, useAppTheme: () => ({ mode: "dark", colors: { assistantBubbleText: "text" } }), useTranslation: () => ({ t: replyT }),
    useWindowDimensions: () => ({ width: 390 }), compactionFromMessage: () => null, hasRenderableMessage: () => true, hasRenderableContent: (content) => content.some((block) => block.type !== "shell_command"), formatMessageClock: () => "14:32",
    getReplyContentWidth, getReplyRowWidth, REPLY_INSET_X: 16, answerBlocks, thinkingBlocks, typography: { chatBody: { fontSize: 17 } },
    contentText: (content) => content.map((block) => block.text ?? block.thinking).join("\n\n"), messageText: (message) => message.text ?? "",
    BubbleContext: { Provider: "BubbleContext" }, BubbleTraceMessage: { Provider: "BubbleTraceMessage" }, BubbleContentWidth: { Provider: "BubbleContentWidth" },
    MessageContent: "MessageContent", TextBlock: "TextBlock", ReplyMeta: "ReplyMeta",
  });
  const finished = chromeNodes(MessageBubble({ message: { id: "reply", role: "assistant", text: null, content: [thought, answer], meta: {} }, onCopy: () => {} }));
  assert.deepEqual([finished.find((node) => node.type === "MessageContent").props.content, finished.find((node) => node.type === "ReplyMeta").props.copyText], [[answer], "Done."], "a finished reply shows and copies only its answer");
  const thoughtOnly = chromeNodes(MessageBubble({ message: { id: "reply", role: "assistant", text: "Weighing options", content: [thought], meta: {} }, onCopy: () => {} }));
  assert.deepEqual([thoughtOnly.some((node) => node.type === "TextBlock" || node.type === "MessageContent"), thoughtOnly.find((node) => node.type === "ReplyMeta").props.copyText], [false, ""], "a history row's text derived from the thinking does not bring it back");
  assert.equal(chromeNodes(MessageBubble({ message: { id: "reply", role: "assistant", text: "$ ls", content: [{ type: "shell_command", command: "ls" }], meta: {} } })).find((node) => node.type === "TextBlock")?.props.value, "$ ls", "a reply that did not think keeps its text fallback");
  const TurnProcess = loadChromeComponent("../src/components/TurnProcess.tsx", "TurnProcess", {
    ...chromeScope, useTranslation: () => ({ t: replyT }), useState: (value) => [value, () => {}], useQuery: () => ({ data: undefined, error: null, isFetching: false }), useMemo: (factory) => factory(),
    turnStepsQuery: () => ({}), thinkingBlocks, turnProcessSummary, ProcessDisclosure: "ProcessDisclosure", ChangedFiles: "ChangedFiles", MessageContent: "MessageContent", Loader: "Loader",
  });
  const thoughtTurn = { id: "turn", sessionId: "session", intermediateIndex: null, intermediateSummary: null, durationMs: 12_000, assistantContent: [thought, answer] };
  const capsule = TurnProcess({ turn: thoughtTurn, client: null, spaceId: "space" });
  assert.deepEqual([capsule?.type, capsule?.props.process.items.map((item) => item.icon), chromeNodes(capsule).find((node) => node.type === "MessageContent").props.content], ["ProcessDisclosure", ["brain"], [thought]], "a Turn that only thought still folds its thinking into its summary");
  assert.equal(TurnProcess({ turn: { ...thoughtTurn, assistantContent: [answer] }, client: null, spaceId: "space" }), null, "no steps and no thinking, no capsule");
}

// Configuration guard, not a native gesture test: the timeline is chronological (no inversion).
const focusPolicySource = ts.createSourceFile("chat.tsx", readFileSync(new URL("../app/chat/[sessionId].tsx", import.meta.url), "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
let timelineElement;
function findTimelineElement(node) {
  if (ts.isJsxSelfClosingElement(node) && node.tagName.getText(focusPolicySource) === "KeyboardAwareLegendList" && node.attributes.properties.some((prop) => ts.isJsxAttribute(prop) && prop.name.getText(focusPolicySource) === "data" && ts.isJsxExpression(prop.initializer) && prop.initializer.expression?.getText(focusPolicySource) === "messages")) timelineElement = node;
  ts.forEachChild(node, findTimelineElement);
}
findTimelineElement(focusPolicySource);
assert.ok(timelineElement, "the chat timeline renders messages chronologically through the keyboard-aware LegendList");
const timelineProp = (name) => timelineElement.attributes.properties.find((prop) => ts.isJsxAttribute(prop) && prop.name.getText(focusPolicySource) === name);
assert.ok(focusPolicySource.text.includes("timelineReady"), "the timeline waits for a tail before mounting so initialScrollAtEnd still applies");
assert.ok(focusPolicySource.text.includes("reserveComposer: true"), "the first paint reserves composer height so the tail does not jump");
assert.ok(timelineProp("alignItemsAtEnd"), "short timelines stick to the bottom");
assert.equal(timelineProp("inverted"), undefined, "the timeline must not be inverted");
assert.equal(timelineProp("experimental_hideItemsUntilMeasured"), undefined, "hiding rows until measured makes the timeline jitter on open");
const initialScrollAtEndProp = timelineProp("initialScrollAtEnd");
assert.ok(initialScrollAtEndProp && ts.isJsxExpression(initialScrollAtEndProp.initializer), "the timeline must start at the tail");
assert.equal(initialScrollAtEndProp.initializer.expression?.getText(focusPolicySource), "!hasInitialTurnTarget || listGeneration !== mountGeneration", "deep links own the first scroll; a fresh newest window lands at the tail");
const listKeyProp = timelineProp("key");
assert.equal(listKeyProp?.initializer.expression?.getText(focusPolicySource), "listGeneration", "the newest page replacing the loaded turns mounts a fresh list that places itself like an open");
const itemTypeProp = timelineProp("getItemType");
assert.ok(itemTypeProp && ts.isJsxExpression(itemTypeProp.initializer), "user and assistant rows need separate size averages");
assert.equal(itemTypeProp.initializer.expression?.getText(focusPolicySource), "getMessageItemType");
const onLoadProp = timelineProp("onLoad");
assert.ok(onLoadProp && ts.isJsxExpression(onLoadProp.initializer), "the live card attaches after the history rows are measured");
assert.equal(onLoadProp.initializer.expression?.getText(focusPolicySource), "handleListLoad");
const maintainThresholdProp = timelineProp("maintainScrollAtEndThreshold");
assert.ok(maintainThresholdProp && ts.isJsxExpression(maintainThresholdProp.initializer), "following must keep pinning through a burst larger than Legend's 10% default");
assert.equal(maintainThresholdProp.initializer.expression?.getText(focusPolicySource), "CHAT_FOLLOW_TAIL_MAINTAIN_THRESHOLD");
const focusScrollProp = timelineProp("scrollsChildToFocus");
assert.ok(focusScrollProp && ts.isJsxExpression(focusScrollProp.initializer), "timeline must explicitly disable native focus scrolling");
assert.equal(focusScrollProp.initializer.expression.kind, ts.SyntaxKind.FalseKeyword);
assert.equal(timelineProp("freeze")?.initializer.expression?.getText(focusPolicySource), "listKeyboardFrozen", "composer menu Modals replay a keyboard close on Android; the timeline must hold its keyboard lift meanwhile");
for (const trigger of ["onAttach", "onModelPress", "onHarnessPress"]) assert.match(focusPolicySource.text, new RegExp(`${trigger}=\\{\\(\\) => \\{ freezeListForComposerMenu\\(\\);`), `${trigger} freezes the timeline before its menu Modal mounts`);

const scrollDebugSource = ts.createSourceFile("chat-scroll.tsx", readFileSync(new URL("../app/debug/chat-scroll.tsx", import.meta.url), "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
let scrollFixtureFunction;
function findScrollFixture(node) {
  if (ts.isFunctionExpression(node) && node.name?.text === "ScrollFixture") scrollFixtureFunction = node.getText(scrollDebugSource);
  ts.forEachChild(node, findScrollFixture);
}
findScrollFixture(scrollDebugSource);
assert.ok(scrollFixtureFunction);
let fixtureState;
const scrollFixtureScope = {
  React: bubbleScope.React,
  useRef: (current) => ({ current }),
  useCallback: (callback) => callback,
  useChatScrollTrace: (_source, getState) => { fixtureState = getState; return { recording: false, log: () => {} }; },
  useTraceTouches: () => ({}),
  FlatList: "FlatList", MessageBubble: "MessageBubble",
};
const renderScrollFixture = new Function(...Object.keys(scrollFixtureScope), ts.transpileModule(`return (${scrollFixtureFunction});`, { compilerOptions: { target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React } }).outputText)(...Object.values(scrollFixtureScope));
for (const enabled of [true, false]) {
  const element = renderScrollFixture({ inverted: true, scrollsChildToFocus: enabled, message: { id: "fixture", sequence: 1 } });
  assert.equal(element.props.scrollsChildToFocus, enabled, "focus toggle reaches the native list prop");
  assert.equal(fixtureState().scrollsChildToFocus, enabled, "fixture trace snapshots record the native focus-scroll setting");
  assert.equal(element.props.inverted, true);
  assert.equal(element.props.scrollEventThrottle, 100);
}

const forkCalls = [];
const forkClient = {
  space: (spaceId) => ({
    session: (sessionId) => ({
      turn: (turnId) => ({
        fork: async () => {
          forkCalls.push({ spaceId, sessionId, turnId });
          return { session: { id: "forked-session" }, fork: {} };
        },
      }),
    }),
  }),
};
const forkedSession = await forkSessionTurn(forkClient, "space-1", "session-1", { id: "child-turn", sourceTurnId: "source-turn" });
assert.equal(forkedSession.session.id, "forked-session");
assert.deepEqual(forkCalls, [{ spaceId: "space-1", sessionId: "session-1", turnId: "source-turn" }]);
await assert.rejects(() => forkSessionTurn(forkClient, "", "session-1", { id: "turn-1", sourceTurnId: null }), /Cannot fork/);

const inherited = (sequence, source = "parent") => ({ id: `t${sequence}`, sequence, sourceSessionId: source, sourceTurnId: `src${sequence}` });
const own = (sequence) => ({ id: `t${sequence}`, sequence, sourceSessionId: "child" });
assert.deepEqual(forkPoint([inherited(1), inherited(2), own(3)], "child", true), { sequence: 2, sessionId: "parent", turnId: "src2" }, "the fork point sits after the inherited prefix");
assert.deepEqual(forkPoint([inherited(1), inherited(2)], "child", false), { sequence: 2, sessionId: "parent", turnId: "src2" }, "a fresh fork ends at its anchor");
assert.equal(forkPoint([inherited(1), inherited(2)], "child", true), null, "an unloaded newer page may still be inherited");

const at = (minutes) => new Date(Date.UTC(2026, 0, 1, 0, minutes)).toISOString();
const chat = (id, minutes) => ({ id, lastMessageAt: at(minutes), updatedAt: at(minutes) });
const edge = (childSessionId, parentSessionId, extra = {}) => ({ childSessionId, parentSessionId, ...extra });
const forks = mergeSessionForks({}, [edge("fork-a", "parent"), edge("fork-b", "parent"), edge("nested", "fork-a"), edge("orphan", "unlisted"), edge("hidden", null)]);
const tree = buildSessionForkTree([chat("recent", 50), chat("nested", 40), chat("parent", 30), chat("fork-b", 20), chat("orphan", 10), chat("fork-a", 5), chat("hidden", 1)], forks);
assert.deepEqual(tree.map((row) => [row.session.id, row.tree.depth]), [["recent", 0], ["parent", 0], ["fork-a", 1], ["nested", 2], ["fork-b", 1], ["orphan", 0], ["hidden", 0]], "forks nest under their listed parent, ordered by latest activity in each branch");
assert.deepEqual(tree.slice(2, 5).map((row) => [row.tree.rails, row.tree.last, row.tree.hasChildren]), [[[], false, true], [[true], true, false], [[], true, false]], "a nested fork keeps its ancestor's rail while a later sibling follows");
const deepForks = mergeSessionForks({}, ["d1", "d2", "d3", "d4"].map((id, index) => edge(id, index ? `d${index}` : "root")));
assert.deepEqual(buildSessionForkTree([chat("root", 9), chat("d1", 8), chat("d2", 7), chat("d3", 6), chat("d4", 5)], deepForks, { expanded: new Set(["root"]) }).map((row) => row.tree?.depth), [0, 1, 2, 3, 3, undefined], "forks past three levels flatten into the third on a phone");
const wideForks = mergeSessionForks({}, ["w1", "w2", "w3", "w4", "w5"].map((id) => edge(id, "root")));
const wideChats = [chat("root", 1), chat("w1", 50), chat("w2", 40), chat("w3", 30), chat("w4", 20), chat("w5", 10)];
const collapsed = buildSessionForkTree(wideChats, wideForks, { keep: (session) => session.id === "w5" });
assert.deepEqual(collapsed.map((entry) => entry.type === "toggle" ? `toggle:${entry.hidden}` : entry.session.id), ["root", "w1", "w2", "w5", "toggle:2"], "a busy fork group shows its latest and running forks, then a toggle");
assert.equal(collapsed[3].tree.lastInGroup, false, "the toggle closes the group's card");
assert.deepEqual(buildSessionForkTree(wideChats, wideForks, { expanded: new Set(["root"]) }).map((entry) => entry.type === "toggle" ? `toggle:${entry.expanded}` : entry.session.id), ["root", "w1", "w2", "w3", "w4", "w5", "toggle:true"], "an expanded group lists every fork and can fold back");
assert.equal(buildSessionForkTree(wideChats.slice(0, 4), wideForks).some((entry) => entry.type === "toggle"), false, "hiding a single fork is not worth a toggle");
const liveFork = { childSessionId: "fresh", parentSessionId: "fork-a", depth: 2, anchorSequence: 4 };
assert.deepEqual(spaceRealtimeChange({ type: "session.created", spaceId: "space", sessionId: "fresh", payload: { session: { id: "fresh", spaceId: "space" }, fork: liveFork } }).fork, { spaceId: "space", ...liveFork }, "realtime creation events carry the fork lineage");
assert.equal(spaceRealtimeChange({ type: "session.created", spaceId: "space", sessionId: "fresh", payload: { session: { id: "fresh", spaceId: "space" }, fork: { ...liveFork, childSessionId: "other" } } }).fork, undefined, "a lineage for another Chat is ignored");
const seeded = realtimeSessionFork(forks, "space", liveFork, "Fork A");
assert.equal(seeded.parentSessionId, "fork-a");
assert.equal(seeded.parentTitle, "Fork A");
assert.equal(realtimeSessionFork(forks, "space", { ...liveFork, childSessionId: "fork-b" }, null), null, "a known edge is never replaced by a partial realtime one");

// Schedules: cron reading, DST-safe next runs in the schedule's own zone, and summaries.
assert.equal(parseCron("0 9 * * *") !== null, true);
assert.equal(parseCron("0 9 * *"), null, "four fields are not a schedule");
assert.equal(parseCron("61 * * * *"), null, "out-of-range minutes are rejected");
const fromUtc = Date.UTC(2026, 9, 24, 0, 30);
assert.deepEqual(nextCronRuns("0 9 * * *", "Asia/Shanghai", 2, fromUtc).map((date) => date.toISOString()), ["2026-10-24T01:00:00.000Z", "2026-10-25T01:00:00.000Z"]);
assert.deepEqual(nextCronRuns("30 1 * * 0", "UTC", 1, fromUtc).map((date) => date.toISOString()), ["2026-10-25T01:30:00.000Z"], "Sunday is weekday 0");
assert.deepEqual(nextCronRuns("0 0 31 2 *", "UTC", 1, fromUtc), [], "an impossible date ends the search instead of looping");
assert.deepEqual(summarizeCron("0 9 * * 1-5"), { kind: "preset", id: "weekdays", time: "09:00" });
assert.deepEqual(summarizeCron("*/15 * * * *"), { kind: "minutes", every: 15 });
assert.deepEqual(summarizeCron("0 9 1 * *"), { kind: "custom" });

// Space wallet and startup report readers.
assert.equal(formatUsd(1.23456, 4), "$1.2346");
assert.equal(formatUsd(-3.2), "-$3.20");
assert.equal(formatUsd(-0.001), "$0.00");
assert.equal(formatUsd(1234.5), "$1,234.50");
assert.equal(walletProductBalanceUsd({ display: { creditBenefits: [], creditsAmount: 500_000_000 }, pricing: { amountUsd: 9 } }), 5, "credits convert at 1e-8 USD");
assert.deepEqual(appendWalletActivity([{ id: "a" }], { items: [{ id: "a" }, { id: "b" }], nextCursor: null }).map((item) => item.id), ["a", "b"]);
assert.equal(sandboxSetupStatus(null), "unavailable");
assert.equal(sandboxSetupStatus({ ran: true, exitCode: 2 }), "failed", "reports without a status fall back to the exit code");
assert.equal(sandboxSetupInfo({ setup: { ran: "yes" } }), null, "a malformed report reads as none");
assert.equal(sandboxSetupLogPaths(".cohub/logs/setup/1/").stderr, ".cohub/logs/setup/1/stderr.log");
assert.ok(SETUP_STATUS.running.label);

// App host relay: only the App's own origin speaks, and untrusted targets never reach the router.
const appOrigin = "https://works.cohub.run";
const relayed = (message) => JSON.stringify({ cohubHost: 1, message });
assert.deepEqual(readAppHostMessage(relayed({ type: "cohub.app.context", requestId: "r1" }), `${appOrigin}/w/demo`, appOrigin), { type: "cohub.app.context", requestId: "r1" });
assert.equal(readAppHostMessage(relayed({ type: "cohub.app.token", requestId: "r2" }), "https://evil.example/w", appOrigin), null, "another origin cannot ask for tokens");
assert.equal(readAppHostMessage(JSON.stringify({ type: "cohub.app.token" }), `${appOrigin}/`, appOrigin), null, "only the relay envelope is accepted");
assert.ok(appHostScript(appOrigin).includes(JSON.stringify(appOrigin)), "the relay installs only on the App's origin");
assert.equal(appRuntimeSignal({ protocol: "cohub.app.runtime", version: 1, type: "ready" }), "ready");
assert.deepEqual(appDevicesRequest({ type: "cohub.app.devices.request", requestId: "d", devices: "microphone, camera, keyboard" }), { requestId: "d", devices: ["camera", "microphone"] });
const space = "00000000-0000-4000-8000-000000000001";
const nav = (target, extra = {}) => appNavigationRequest({ protocol: "cohub.app.navigation", version: 1, type: "open", requestId: "n", target, ...extra })?.route ?? null;
assert.deepEqual(nav({ kind: "file", spaceId: space, path: "docs/a.md" }), { pathname: "/space/[spaceId]/file", params: { spaceId: space, path: "docs/a.md" } });
assert.equal(nav({ kind: "file", spaceId: space, path: "../secrets" }), null, "paths cannot climb out of the workspace");
assert.equal(nav({ kind: "session", spaceId: "not-a-uuid", sessionId: space }), null);
assert.equal(nav({ kind: "app", ref: space }, { call: { method: "x" } }), null, "method calls on other Apps are unsupported");

// Work management helpers.
assert.equal(withCohubBar({ presentation: { hideCohubBar: true } }, false), null, "clearing the only presentation flag drops the empty meta");
assert.deepEqual(withCohubBar({ title: "A" }, true), { title: "A", presentation: { hideCohubBar: true } });
assert.equal(promotionUrl("https://cohub.live/u/s/w/app?x=1", { id: "p1", parameters: { utm_source: "ig" } }), "https://cohub.live/u/s/w/app?x=1&cohub_campaign=p1&utm_source=ig");
const views = dailyViews({ daily: [{ date: "2026-10-24", views: 3 }] }, 3, Date.UTC(2026, 9, 24, 12));
assert.deepEqual(views.map((day) => day.views), [0, 0, 3]);

// Media previews.
assert.equal(modelFormat("models/robot.GLB"), "glb");
assert.equal(modelFormat("download?id=1", "model/stl"), "stl");
assert.equal(modelFormat("scene.usdz"), null);
assert.equal(imageThumbnailUrl("data:image/png;base64,AAAA", 100, 3), "data:image/png;base64,AAAA", "inline images are never rewritten");
assert.equal(mergeSessionForks(forks, [edge("fork-a", "parent")]), forks, "an unchanged read keeps the edge map identity");

const relatedId = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [callerSpace, callerChat, callerTurn, reviewChat, otherSpace, docsChat] = [1, 2, 3, 4, 5, 6].map(relatedId);
assert.deepEqual(sentFrom({ sessionId: reviewChat, meta: { origin: { kind: "prompt", spaceId: callerSpace, sessionId: callerChat, turnId: callerTurn } } }), { spaceId: callerSpace, sessionId: callerChat, turnId: callerTurn }, "prompted Turns link back to the caller Turn");
assert.equal(sentFrom({ sessionId: callerChat, meta: { origin: { kind: "prompt", spaceId: callerSpace, sessionId: callerChat, turnId: callerTurn } } }), null, "self follow-ups are already in the timeline");
assert.equal(sentBy({ sessionId: reviewChat, meta: { origin: { kind: "prompt", spaceId: callerSpace, sessionId: callerChat, turnId: callerTurn } } }), null, "a message linked to its calling Chat names that Chat instead");
assert.equal(sentBy({ sessionId: reviewChat, meta: { initiator: "automation", source: "scheduled_task" } }), "automation", "a scheduled message names its sender");
assert.equal(sentBy({ sessionId: reviewChat, meta: { initiator: "human", source: "mobile" } }), null, "a person's message carries no sender label");
assert.deepEqual(sentSessions({ sessionId: callerChat, meta: { messagesSent: [
  { sessionId: reviewChat, turnId: relatedId(11), kind: "prompt" },
  { spaceId: otherSpace, sessionId: docsChat, turnId: relatedId(12), kind: "prompt" },
  { sessionId: reviewChat, turnId: relatedId(13), kind: "prompt" },
  { sessionId: callerChat, turnId: relatedId(14), kind: "prompt" },
] } }, callerSpace), [
  { spaceId: callerSpace, sessionId: reviewChat, turnId: relatedId(13), count: 2 },
  { spaceId: otherSpace, sessionId: docsChat, turnId: relatedId(12), count: 1 },
], "fan-out folds repeat prompts onto the latest child Turn and skips self follow-ups");

const relatedGets = [];
const relatedStore = createRelatedSessionStore({ space: (spaceId) => ({ session: (sessionId) => ({ get: async () => {
  relatedGets.push(sessionId);
  if (sessionId === "denied") throw Object.assign(new Error("Forbidden"), { status: 403 });
  if (sessionId === "offline") throw new Error("Network request failed");
  return { space: { id: spaceId }, session: { id: sessionId, title: "Review" } };
} }) }) });
for (const sessionId of ["ok", "ok", "denied", "offline"]) relatedStore.request({ spaceId: callerSpace, sessionId });
await flushSync();
assert.deepEqual(relatedGets, ["ok", "denied", "offline"], "related Chat lookups dedupe in-flight requests");
assert.equal(relatedStore.get({ sessionId: "ok" }).session.title, "Review");
assert.equal(relatedStore.get({ sessionId: "denied" }).status, "unavailable", "403 renders as an unavailable Chat, not a link");
assert.equal(relatedStore.get({ sessionId: "offline" }).status, "unknown");
relatedStore.request({ spaceId: callerSpace, sessionId: "offline" });
relatedStore.request({ spaceId: callerSpace, sessionId: "denied" });
await flushSync();
assert.deepEqual(relatedGets.slice(3), ["offline"], "transient failures retry; access denials stay settled");

const measurements = new MessageMeasurements();
const measuredRows = [{ id: "a", revision: "1" }, { id: "b", revision: "1" }];
measurements.configure("360:1:light", measuredRows);
measurements.measure(measuredRows[0], 200);
assert.equal(measurements.estimateOffset(measuredRows, 2, 80), 280);
const revisedRows = [{ id: "a", revision: "2" }, measuredRows[1]];
assert.equal(measurements.estimateOffset(revisedRows, 2, 80), 160);
measurements.configure("720:1:light", measuredRows);
assert.equal(measurements.estimateOffset(measuredRows, 2, 80), 160);
measurements.measure(measuredRows[0], 200);
measurements.configure("720:1:light", []);
assert.equal(measurements.estimateOffset(measuredRows, 1, 80), 80);
assert.throws(() => measurements.measure(measuredRows[0], NaN), /positive and finite/);
// A stale row closure must not reach measure(): an uncaught throw inside a native event
// handler is fatal on the new architecture and freezes the screen until restart.
assert.equal(rowHeightMeasurement(measuredRows, 5, measuredRows[0].id, 200), null, "an out-of-range closure index is skipped, not thrown");
assert.equal(rowHeightMeasurement(measuredRows, 0, "recycled", 200), null, "a recycled row whose id no longer matches the entry is skipped");
assert.equal(rowHeightMeasurement(measuredRows, 0, measuredRows[0].id, 0), null, "recycled zero-height layouts are skipped");
assert.equal(rowHeightMeasurement(measuredRows, 0, measuredRows[0].id, Number.NaN), null, "unsized NaN layouts are skipped");
assert.equal(rowHeightMeasurement(measuredRows, -1, measuredRows[0].id, 200), null);
assert.deepEqual(rowHeightMeasurement(measuredRows, 1, measuredRows[1].id, 120), { message: measuredRows[1], height: 120 }, "valid measurements still record");

mock.timers.enable({ apis: ["setTimeout"] });
try {
  const published = [];
  const batch = createStreamBatch((value) => published.push(value));
  batch.push("first");
  batch.push("latest");
  mock.timers.tick(31);
  assert.deepEqual(published, []);
  mock.timers.tick(1);
  assert.deepEqual(published, ["latest"]);
  batch.push("before lifecycle");
  batch.flush();
  assert.deepEqual(published, ["latest", "before lifecycle"]);
  batch.push("stale after completion");
  batch.cancel();
  mock.timers.tick(100);
  assert.deepEqual(published, ["latest", "before lifecycle"]);
} finally {
  mock.timers.reset();
}

mock.timers.enable({ apis: ["setTimeout", "Date"] });
const revealed = new StreamRevealController();
const revealedValues = [];
revealed.subscribe(() => revealedValues.push(revealed.getDisplayed()));
try {
  // First content is authoritative and shows whole instead of animating from empty.
  revealed.setTarget("你好");
  assert.deepEqual(revealedValues, ["你好"]);
  // A ZWJ emoji arrives as one grapheme; a multi-grapheme append paces in commits.
  revealed.setTarget("你好👩🏽‍💻");
  mock.timers.tick(50);
  assert.equal(revealed.getDisplayed(), "你好👩🏽‍💻");
  revealed.setTarget("你好👩🏽‍💻abcdefghij");
  const beforePacing = revealedValues.length;
  mock.timers.tick(50);
  assert.ok(revealedValues.length > beforePacing, "appends commit over multiple frames");
  mock.timers.tick(50);
  assert.ok(revealedValues.length > beforePacing + 1, "a long append takes more than one commit");
  for (const value of revealedValues) assert.ok(revealed.getDisplayed().startsWith(value), `revealed value is a prefix: ${value}`);
  mock.timers.tick(600);
  assert.equal(revealed.getDisplayed(), "你好👩🏽‍💻abcdefghij");
  // Never split a grapheme across commits.
  for (const value of revealedValues) assert.ok(!value.endsWith("\u200d") && !/[\u{1F3FB}-\u{1F3FF}]$/u.test(value), `commit splits a grapheme: ${value}`);
  // An append that extends the trailing grapheme completes that unit first.
  revealed.setTarget("a");
  revealed.setTarget("a\u{1F3FD}");
  mock.timers.tick(600);
  assert.equal(revealed.getDisplayed(), "a\u{1F3FD}");
  // A correction is authoritative; it must not replay the obsolete suffix.
  revealed.setTarget("corrected");
  assert.equal(revealed.getDisplayed(), "corrected");
  // Completion drains immediately.
  revealed.setTarget("corrected answer");
  revealed.flush();
  assert.equal(revealed.getDisplayed(), "corrected answer");
  mock.timers.tick(500);
  assert.equal(revealedValues.at(-1), "corrected answer");
} finally {
  revealed.stop();
  mock.timers.reset();
}
for (const streaming of [true, false]) {
  const updates = [];
  const layoutEffects = [];
  const revealText = loadChromeComponent("../src/components/useRevealedStreamText.ts", "useRevealedStreamText", {
    StreamRevealController,
    useState: (initial) => [typeof initial === "function" ? initial() : initial, (value) => updates.push(value)],
    useLayoutEffect: (effect) => layoutEffects.push(effect),
  });
  const firstFrame = revealText("你好", streaming);
  for (const effect of layoutEffects) effect();
  assert.deepEqual([firstFrame, updates], ["你好", []], `mounting ${streaming ? "streaming" : "finished"} text shows whole and schedules no update; a re-render per mounted block kept list fills synchronous until React's nested-update limit ended the runtime`);
}

const finalReply = { id: "final", role: "assistant", sequence: 2, meta: { turnId: "turn-1" }, text: "Final reply" };
const intermediateReply = { id: "step", role: "assistant", sequence: 1, meta: { turnId: "turn-1", messageKind: "assistant_intermediate" }, text: "Working" };
assert.deepEqual(mergeDisplayMessages([finalReply], [intermediateReply]), [finalReply]);
assert.deepEqual(mergeDisplayMessages([], [intermediateReply, finalReply]), [finalReply]);
const optimisticUser = { id: "local-1", role: "user", sequence: 1, meta: { optimistic: true, clientMessageId: "c1", turnSequence: 1 }, text: "hi" };
const confirmedUser = { id: "t1:user", role: "user", sequence: 1, meta: { turnId: "t1", turnSequence: 1, clientMessageId: "c1" }, text: "hi" };
assert.deepEqual(mergeDisplayMessages([confirmedUser], [optimisticUser]).map((message) => message.id), ["t1:user"]);
assert.equal(nextTurnSequence([{ sequence: 4 }], [{ meta: { turnSequence: 4 } }]), 5);
assert.equal(withTurnSequences([{ id: "u", role: "user", sequence: 19, meta: { turnId: "t10" }, text: "hi" }], [{ id: "t10", sequence: 10 }])[0]?.meta?.turnSequence, 10);
assert.equal(mergeDisplayMessages(
  [{ id: "t10:user", role: "user", sequence: 19, meta: { turnId: "t10", turnSequence: 10 }, text: "hi" }],
  [{ id: "live-user", role: "user", sequence: 19, meta: { turnId: "t10", clientMessageId: "c1" }, text: "hi" }],
)[0]?.meta?.turnSequence, 10);
// Persisted message sequences and turn-projected sequences are independent counters.
const orderingTurn = { id: "ordering-turn", sessionId: "s1", sequence: 10, status: "running", userText: "Question", userContent: [], assistantContent: [], meta: { optimistic: true } };
assert.equal(messagesFromTurns([orderingTurn])[0]?.meta?.optimistic, undefined, "confirmed turn projection never keeps the sending state");
assert.deepEqual(
  messagesFromTurns([{ ...orderingTurn, status: "completed", assistantText: "Answer", createdAt: "2026-10-21T12:59:28Z", updatedAt: "2026-10-21T13:02:41Z", completedAt: "2026-10-21T13:02:40Z" }]).map((message) => message.createdAt),
  ["2026-10-21T12:59:28Z", "2026-10-21T13:02:40Z"],
  "assistant reply clock shows turn completion, not send time",
);
for (const sequence of [2, 12, 80]) {
  const persistedFinal = { id: "persisted-final", sessionId: "s1", role: "assistant", sequence, text: "Answer", content: [], meta: { turnId: orderingTurn.id, messageKind: "assistant_final" } };
  for (const finalized of [false, true]) {
    const turns = [{ ...orderingTurn, ...(finalized ? { status: "completed", assistantText: "Answer" } : {}) }];
    for (const meta of [persistedFinal.meta, { ...persistedFinal.meta, turnSequence: 10 }]) {
      const display = withTurnSequences(mergeDisplayMessages(messagesFromTurns(turns), [{ ...persistedFinal, meta }]), turns);
      assert.deepEqual(display.map((message) => message.role), ["user", "assistant"], "a committed final reply stays after its question before and after turn finalization");
      assert.deepEqual(display.map((message) => message.sequence), [19, 20]);
      assert.equal(display.filter((message) => message.role === "assistant").length, 1);
      assert.equal(shouldShowLiveStream({ status: "streaming", turnId: orderingTurn.id }, display), false);
    }
  }
  assert.equal(persistedFinal.sequence, sequence, "display projection does not mutate the SDK record");
}
const turnWithoutImage = { id: "t1", sessionId: "s1", sequence: 1, userContent: [{ type: "text", text: "photo" }], userText: "photo" };
const imageContent = [{ type: "image", source: { type: "url", url: "file://shot.jpg" } }];
assert.equal(withFallbackUserContent(turnWithoutImage, imageContent, "photo").userContent, imageContent);
assert.equal(withFallbackUserContent({ ...turnWithoutImage, userContent: imageContent }, [{ type: "text", text: "photo" }], "photo").userContent, imageContent);
assert.equal(chatThreadPlaceholder({ messageCount: 0, historyLoaded: false }), "opening");
assert.equal(chatThreadPlaceholder({ messageCount: 0, historyLoaded: false, error: "Unable to open Chat" }), null);
assert.equal(chatThreadPlaceholder({ messageCount: 0, historyLoaded: true }), "empty");
assert.equal(chatThreadPlaceholder({ messageCount: 2, historyLoaded: false }), null);

// Compaction ("context") turns project to a message whose text is the summary,
// not an empty assistant reply; the notice reads its stats from the turn meta.
const compactTurn = {
  id: "compact-turn",
  sessionId: "s1",
  sequence: 3,
  status: "completed",
  intent: "compact",
  userContent: [],
  userText: null,
  assistantContent: [{ type: "system_note", note_type: "compacted", text: "Earlier context summary" }],
  assistantText: null,
  provider: "deepseek",
  model: "deepseek-flash",
  stopReason: null,
  errorMessage: null,
  finalUsage: { input: 372_700, output: 1_200, cacheRead: 372_000 },
  totalUsage: null,
  meta: { compaction: { summarizedMessageCount: 12, tokensBefore: 372_700, estimatedTokensAfter: 44_000 } },
  userUuid: null,
  authorProfile: null,
  startedAt: null,
  completedAt: null,
  durationMs: 8_200,
  createdAt: "2026-09-10T09:12:00.000Z",
};
const compactMessages = messagesFromTurns([compactTurn]);
assert.equal(compactMessages.length, 1, "Compaction turns must project to exactly one message");
assert.equal(compactMessages[0]?.text, "Earlier context summary");
const compactInfo = compactionFromMessage(compactMessages[0]);
assert.equal(compactInfo?.summary, "Earlier context summary");
assert.equal(compactInfo?.meta.summarizedMessageCount, 12);
assert.deepEqual(compactionStats(compactInfo?.meta ?? {}), { summarizedMessageCount: 12, tokensBefore: 372_700, tokensAfter: 44_000 });
assert.equal(compactionFromMessage({ content: [{ type: "text", text: "hello" }], meta: {} }), null, "Regular messages are not compaction");
assert.equal(compactionFromMessage({ content: [], meta: { messageKind: "compacted" } })?.summary, "", "Compacted system messages still render a notice");
{
  const laterTurn = { ...compactTurn, id: "turn-after-compact", sequence: 4, intent: "followup", userText: "Next question", userContent: [{ type: "text", text: "Next question" }], assistantText: "Answer", assistantContent: [{ type: "text", text: "Answer" }], meta: {} };
  const record = { id: "msg-compaction", sessionId: "session-1", role: "system", content: [{ type: "system_note", note_type: "compacted", text: "Earlier context summary" }], text: null, sequence: 262, meta: { messageKind: "compacted", turnId: compactTurn.id, turnSequence: 3, compaction: { scope: "between_turns" }, _mobileLive: true }, createdAt: "2026-09-10T09:12:00.000Z" };
  assert.equal(isCompactionRecord(record), true);
  assert.equal(compactionInsertsTurn(record), true);
  assert.equal(compactionInsertsTurn({ meta: { compaction: { scope: "within_turn" } } }), false);
  assert.equal(isCompactionRecord(compactMessages[0]), false, "The compact Turn's projected row is the compaction notice");
  const merged = mergeDisplayMessages(messagesFromTurns([compactTurn, laterTurn]), [record]);
  assert.deepEqual(merged.map((message) => message.id), [`${compactTurn.id}:assistant`, "turn-after-compact:user", "turn-after-compact:assistant"], "A compaction stays at its Turn; the record's message counter must not sink it below newer Turns");
}
assert.equal(chatThreadPlaceholder({ messageCount: 0, historyLoaded: false, hasLiveActivity: true }), null);
assert.equal(liveStreamStatusFromPatch("idle"), null);
assert.equal(liveStreamStatusFromPatch("completed"), null);
assert.equal(liveStreamStatusFromPatch("pending"), "pending");
assert.equal(liveStreamStatusFromPatch("streaming"), "streaming");
assert.equal(hasFinalAssistantForTurn([finalReply], "turn-1"), true);
assert.equal(hasFinalAssistantForTurn([intermediateReply], "turn-1"), false);
const liveStream = { status: "streaming", contentBlocks: [{ type: "thinking", thinking: "working" }], intermediateMessages: [], turnId: "turn-1", messageId: null, runtimePhase: null, runtimeProvider: null, runtimeModel: null };
assert.equal(shouldShowLiveStream(liveStream, [finalReply]), false);
assert.equal(shouldShowLiveStream(liveStream, []), true);
assert.equal(shouldShowLiveStream({ ...liveStream, status: "pending" }, [finalReply]), false);

// Stream overlay vs. authoritative tail after a reconnect/foreground gap.
const runningTail = [{ id: "turn-2", sequence: 2, status: "running" }];
const finishedTail = [{ id: "turn-2", sequence: 2, status: "completed" }];
const twoTurns = [{ id: "turn-1", sequence: 1, status: "completed" }, { id: "turn-2", sequence: 2, status: "completed" }];
assert.equal(streamRecoveryFromTail({ stream: { turnId: "turn-2" }, tail: finishedTail[0], turns: finishedTail, messages: [] }), "clear");
assert.equal(streamRecoveryFromTail({ stream: { turnId: "turn-1" }, tail: twoTurns[1], turns: twoTurns, messages: [] }), "clear");
assert.equal(streamRecoveryFromTail({ stream: { turnId: null }, tail: finishedTail[0], turns: finishedTail, messages: [] }), "clear");
assert.equal(streamRecoveryFromTail({ stream: { turnId: "turn-2" }, tail: runningTail[0], turns: runningTail, messages: [] }), null);
assert.equal(streamRecoveryFromTail({ stream: null, tail: runningTail[0], turns: runningTail, messages: [] }), "pending");
assert.equal(streamRecoveryFromTail({ stream: null, tail: runningTail[0], turns: runningTail, messages: [{ ...finalReply, meta: { turnId: "turn-2" } }] }), null);
assert.equal(streamRecoveryFromTail({ stream: null, tail: null, turns: [], messages: [] }), null);
// An overlay already tracking a turn newer than the fetched tail must survive.
assert.equal(streamRecoveryFromTail({ stream: { turnId: "turn-3" }, tail: twoTurns[1], turns: twoTurns, messages: [] }), null);

const runningTurn = { id: "t9", sequence: 9, status: "running", updatedAt: "2026-09-01T00:00:00.000Z" };
const completedTurn = { ...runningTurn, status: "completed", updatedAt: "2026-09-01T00:01:00.000Z" };
assert.equal(latestTurn([{ sequence: 3, status: "completed" }, runningTurn, { sequence: 4, status: "failed" }]), runningTurn);
assert.equal(latestTurn([runningTurn, { ...completedTurn, sequence: 10 }])?.status, "completed");
assert.equal(latestTurn([]), null);
assert.equal(getSessionStatus(runningTurn.status), "running");
assert.equal(getSessionStatus("queued"), "running");
assert.equal(getSessionStatus("abort_requested"), "running");
assert.equal(sessionListStatus({ activeTurn: { id: "older-active" } }, completedTurn, {}), "running", "an older active execution can outlive the latest completed turn");
assert.equal(sessionListStatus({ activeTurn: { id: "older-active" } }, completedTurn, { "older-active": { ...completedTurn, id: "older-active" } }), "completed", "a stale activeTurn snapshot cannot resurrect a known terminal turn");
assert.equal(sessionListStatus({ activeTurn: null }, undefined, {}), "idle", "no active turn does not imply completion");
for (const status of ["in_progress", "pending", "needs_input", "waiting", "completed", "failed", "interrupted", "merged", "cancelled", null, undefined]) {
  assert.notEqual(getSessionStatus(status), "running");
}
assert.equal(reconcileLatestTurn(completedTurn, runningTurn), completedTurn);
assert.equal(reconcileLatestTurn(completedTurn, { ...runningTurn, updatedAt: completedTurn.updatedAt }), completedTurn);
assert.equal(reconcileLatestTurn(completedTurn, { ...runningTurn, sequence: 8, updatedAt: "2026-09-02T00:00:00.000Z" }), completedTurn);
assert.equal(reconcileLatestTurn(completedTurn, { ...runningTurn, sequence: 10 })?.status, "running");
assert.equal(reconcileLatestTurn(undefined, null), null);
assert.equal(reconcileLatestTurn(completedTurn, null), completedTurn);
assert.equal(reconcileLatestTurn(completedTurn, { ...completedTurn }), completedTurn, "a restated Turn keeps its identity so the store can skip the update");
assert.deepEqual(reconcileTurnStatusPatch(runningTurn, { id: "t9", status: "completed", updatedAt: completedTurn.updatedAt }), completedTurn);
assert.equal(reconcileTurnStatusPatch(completedTurn, { id: "t8", status: "running" }), completedTurn);
assert.deepEqual(reconcileTurnStatusPatch(null, runningTurn), runningTurn);

mock.timers.enable({ apis: ["Date"], now: new Date("2026-09-08T12:00:00.000Z") });
try {
  const recentStatusCalls = [];
  const recentStatusResults = [];
  const recentStatusClient = { space: () => ({ session: (id) => ({ turns: { listPaginated: async () => {
    recentStatusCalls.push(id);
    return { turns: [runningTurn] };
  } } }) }) };
  const sessions = [
    { id: "recent", spaceId: "space1", createdAt: "2026-01-01T00:00:00.000Z", lastMessageAt: "2026-09-08T11:59:00.000Z" },
    { id: "boundary", spaceId: "space1", lastMessageAt: "2026-09-08T11:30:00.000Z" },
    { id: "old", spaceId: "space1", status: "running", lastMessageAt: "2026-09-08T11:29:59.999Z", updatedAt: "2026-09-08T11:59:00.000Z" },
    { id: "no-messages", spaceId: "space1", lastMessageAt: null },
  ];
  await loadSessionLatestTurns(recentStatusClient, sessions, (id) => recentStatusResults.push(id));
  assert.deepEqual(recentStatusCalls, ["recent", "boundary"]);
  assert.deepEqual(recentStatusResults, ["recent", "boundary"]);
  recentStatusCalls.length = 0;
  await loadSessionLatestTurns(recentStatusClient, [sessions[2]], () => assert.fail("Old sessions must not publish a status"));
  assert.deepEqual(recentStatusCalls, []);
  await assert.rejects(loadSessionLatestTurns(recentStatusClient, [{ id: "invalid", spaceId: "space1", lastMessageAt: "not-a-date" }], () => assert.fail("Invalid activity dates must not publish a status")), /Invalid lastMessageAt for Chat invalid/);
  assert.deepEqual(recentStatusCalls, []);
  await loadSessionLatestTurns(recentStatusClient, sessions, () => undefined, 60);
  assert.deepEqual(recentStatusCalls, ["recent", "boundary", "old"], "a wider setting queries older message activity");
  recentStatusCalls.length = 0;
  await loadSessionLatestTurns(recentStatusClient, sessions, () => undefined, 5);
  assert.deepEqual(recentStatusCalls, ["recent"], "a shorter setting narrows status requests");
  recentStatusCalls.length = 0;
  mock.timers.tick(31 * 60 * 1000);
  await loadSessionLatestTurns(recentStatusClient, sessions, () => assert.fail("The recent window must advance on every refresh"));
  assert.deepEqual(recentStatusCalls, []);
} finally {
  mock.timers.reset();
}

assert.equal(DEFAULT_SESSION_FILTER_MINUTES, 30);
assert.equal(parseSessionFilterMinutes(" 45 "), 45);
assert.equal(parseSessionFilterMinutes("1"), 1);
assert.equal(parseSessionFilterMinutes("1440"), 1440);
for (const invalid of ["", "0", "-1", "1.5", "1441", "1e2", "30minutes", "Infinity"]) {
  assert.throws(() => parseSessionFilterMinutes(invalid), /whole number of minutes/);
}
const filterNow = Date.parse("2026-09-10T12:00:00.000Z");
const filterCutoff = sessionFilterCutoff(30, filterNow);
const recentBoundary = { lastMessageAt: "2026-09-10T11:30:00.000Z" };
const oldBoundary = { lastMessageAt: "2026-09-10T11:29:59.999Z" };
assert.equal(isSessionInFilterWindow(recentBoundary, filterCutoff), true);
assert.equal(isSessionInFilterWindow(oldBoundary, filterCutoff), false);
assert.equal(isSessionInFilterWindow({ lastMessageAt: null }, filterCutoff), false);
assert.equal(isSessionInFilterWindow(oldBoundary, sessionFilterCutoff(60, filterNow)), true);
assert.equal(isSessionInFilterWindow(recentBoundary, sessionFilterCutoff(30, filterNow + 1)), false, "entries expire as time advances");
const recentPaging = { hasMore: true, cursor: "next-page", boundary: recentBoundary, cutoff: filterCutoff };
assert.equal(hasMoreRecentSessions(recentPaging), true);
assert.equal(hasMoreRecentSessions({ ...recentPaging, boundary: oldBoundary }), false, "an old page stops filtered pagination even if older history remains");
assert.equal(hasMoreRecentSessions({ ...recentPaging, cursor: null }), false, "no unserviceable loading indicator without a cursor");
assert.equal(hasMoreRecentSessions({ ...recentPaging, hasMore: false }), false);
assert.equal(hasMoreRecentSessions({ ...recentPaging, boundary: { lastMessageAt: null } }), false, "null activity rows are last in server order");
assert.equal(hasMoreRecentSessions({ ...recentPaging, boundary: null }), true, "an empty permission-filtered page may still have recent results beyond it");
const recentPage = sessionPageState({ sessions: [recentBoundary], pageInfo: { hasMore: true, nextCursor: "recent-cursor" } });
const emptyVisiblePage = sessionPageState({ sessions: [], pageInfo: { hasMore: true, nextCursor: "gap-cursor" } }, recentPage.cursor, recentPage.boundary);
assert.deepEqual(emptyVisiblePage, { hasMore: true, cursor: "gap-cursor", boundary: recentBoundary });
const oldPage = sessionPageState({ sessions: [oldBoundary], pageInfo: { hasMore: true, nextCursor: "old-cursor" } }, emptyVisiblePage.cursor, emptyVisiblePage.boundary);
assert.equal(hasMoreRecentSessions({ ...oldPage, cutoff: filterCutoff }), false, "recent, permission-gap, old-page traversal terminates");
assert.equal(oldPage.hasMore, true, "All still has access to older pages");
assert.throws(() => sessionPageState({ sessions: [], pageInfo: { hasMore: true, nextCursor: null } }), /pagination did not advance/);
assert.throws(() => sessionPageState({ sessions: [], pageInfo: { hasMore: true, nextCursor: "same" } }, "same"), /pagination did not advance/);
assert.throws(() => sessionPageState({ sessions: [{ id: "broken", lastMessageAt: "not-a-date" }] }), /Invalid lastMessageAt/);
assert.deepEqual(sessionPageState({ sessions: [], pageInfo: { hasMore: false, nextCursor: null } }), { hasMore: false, cursor: null, boundary: null });

// Exercise the provider's real pagination callback with React's child-before-parent passive effect order.
const contextSource = ts.createSourceFile("context.tsx", readFileSync(new URL("../src/data/context.tsx", import.meta.url), "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
let paginationCallback;
let refreshChatsCallback;
let stateSyncHook;
let timeoutSource;
const sessionCallbacks = {};
function inspectPagination(node) {
  if (ts.isVariableDeclaration(node) && ["openSession", "closeSession", "loadSession", "releaseSession", "sendMessage", "sendNewMessage", "refreshSession", "loadLatestWindow", "waitForSendHistory", "watchAcceptedTurn", "attachSessionRealtime"].includes(node.name.getText(contextSource))) {
    const callback = node.initializer;
    if (ts.isCallExpression(callback) && callback.expression.getText(contextSource) === "useCallback") sessionCallbacks[node.name.getText(contextSource)] = callback.arguments[0].getText(contextSource);
  }
  if (ts.isVariableDeclaration(node) && node.name.getText(contextSource) === "loadMoreSessions") paginationCallback = node.initializer.arguments[0].getText(contextSource);
  if (ts.isVariableDeclaration(node) && node.name.getText(contextSource) === "refreshChats") refreshChatsCallback = node.initializer.arguments[0].getText(contextSource);
  if (ts.isCallExpression(node) && ["useEffect", "useLayoutEffect"].includes(node.expression.getText(contextSource)) && node.arguments[0]?.getText(contextSource).includes("stateRef.current = state;")) stateSyncHook = node.expression.getText(contextSource);
  // The provider stages its snapshot during render; `stateRef` reads that staged state.
  if (ts.isFunctionDeclaration(node) && node.name?.text === "AppProvider" && /const next = reducer\(current, action\);\s*if \(next !== current\) store\.setState\(\{ state: next \}\);/.test(node.getText(contextSource)) && /const \[stateRef\] = useState\(\(\) => \(\{ get current\(\) \{ return store\.getState\(\)\.state; \} \}\)\);/.test(node.getText(contextSource))) stateSyncHook = "store";
  if (ts.isFunctionDeclaration(node) && node.name?.text === "withTimeout") timeoutSource = node.getText(contextSource);
  ts.forEachChild(node, inspectPagination);
}
inspectPagination(contextSource);
assert.ok(paginationCallback && stateSyncHook && timeoutSource);
const listReducerSource = contextSource.statements.find((statement) => ts.isFunctionDeclaration(statement) && statement.name?.text === "reducer");
const latestStatusSource = contextSource.statements.find((statement) => ts.isFunctionDeclaration(statement) && statement.name?.text === "updateLatestTurn");
const reducerHelperSources = ["isListedSession", "preferNewerSession", "mergeSessionItem", "placeRunningSession"].map((name) => contextSource.statements.find((statement) => ts.isFunctionDeclaration(statement) && statement.name?.text === name).getText(contextSource)).join("\n");
const reduceListSync = new Function("sortByRecent", "reconcileSessionHead", "reconcileLatestTurn", "reconcileTurnStatusPatch", "emptyRunningSessions", "isActiveTurnStatus", "sessionListStatus", "sessionInitiatorOf", "mergeSessionForks", ts.transpileModule(`${latestStatusSource.getText(contextSource)}\n${reducerHelperSources}\n${listReducerSource.getText(contextSource)}\nreturn reducer;`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText)(
  (rows) => [...rows].sort((left, right) => Date.parse(right.lastMessageAt) - Date.parse(left.lastMessageAt)), reconcileSessionHead, reconcileLatestTurn, reconcileTurnStatusPatch, emptyRunningSessions, isActiveTurnStatus, sessionListStatus, sessionInitiatorOf, mergeSessionForks,
);
const listSyncState = {
  sessions: syncRows, sessionsPagesLoaded: 2, sessionsHasMore: true, sessionsCursor: "tail-cursor", sessionsPageBoundary: { lastMessageAt: syncRows.at(-1).lastMessageAt },
  sessionsLoadingMore: false, sessionViews: { chat: { messages: ["optimistic"], oldestCursor: 20, newestCursor: 50 } }, sessionLatestTurns: {}, sessionTurnStatuses: {}, runningSessions: {}, realtimeError: null, sessionStatusRequests: 0,
};
const refreshedList = reduceListSync(listSyncState, { type: "sessions-head-success", sessions: [newHeadRow, ...syncRows.slice(0, 59)], hasMore: true, cursor: "new-head-cursor", boundary: { lastMessageAt: syncRows[58].lastMessageAt }, requestStartedAt: 300000 });
assert.equal(refreshedList.sessionsCursor, "tail-cursor");
assert.equal(refreshedList.sessionsPageBoundary, listSyncState.sessionsPageBoundary);
assert.equal(refreshedList.sessions.length, 121);
assert.equal(refreshedList.sessionViews, listSyncState.sessionViews, "list polling never replaces an open Chat history window or optimistic messages");
const completeHead = reduceListSync(listSyncState, { type: "sessions-head-success", sessions: syncRows.slice(0, 5), hasMore: false, cursor: null, boundary: { lastMessageAt: syncRows[4].lastMessageAt }, requestStartedAt: 300000 });
const lateTail = reduceListSync(completeHead, { type: "sessions-more-success", sessions: syncRows.slice(60), hasMore: false, cursor: null, boundary: listSyncState.sessionsPageBoundary });
assert.equal(lateTail.sessions, completeHead.sessions, "an old in-flight tail cannot restore rows removed by a complete head snapshot");
const archivedRow = reduceListSync(listSyncState, { type: "session-realtime-meta", sessionId: syncRows[0].id, session: { id: syncRows[0].id, updatedAt: new Date(300000).toISOString(), archivedAt: new Date(300000).toISOString() } });
assert.equal(archivedRow.sessions.some((session) => session.id === syncRows[0].id), false, "an archived Chat leaves the default list");
assert.equal(reduceListSync(archivedRow, { type: "session-upsert", session: { ...syncRows[0], archivedAt: null, updatedAt: new Date(300001).toISOString() } }).sessions[0].id, syncRows[0].id, "unarchiving lists the Chat again");
const backgroundStatusStart = reduceListSync(listSyncState, { type: "session-status-start", silent: true });
assert.equal(backgroundStatusStart.sessionStatusRequests, 0, "automatic status probes do not flash empty-list skeletons");
assert.equal(reduceListSync(backgroundStatusStart, { type: "session-status-end", silent: true }).sessionStatusRequests, 0);
const newerOutcome = reduceListSync(listSyncState, { type: "session-latest-turn", sessionId: "chat", turn: { ...completedTurn, sequence: 10 } });
const olderOutcome = reduceListSync(newerOutcome, { type: "session-latest-turn", sessionId: "chat", turn: { ...completedTurn, id: "older", sequence: 9 } });
assert.equal(olderOutcome.sessionLatestTurns.chat.sequence, 10);
assert.equal(reduceListSync(newerOutcome, { type: "session-latest-turn", sessionId: "chat", turn: { ...completedTurn, sequence: 10 } }), newerOutcome, "an unchanged status read or repeated realtime Turn leaves the state untouched");
assert.equal(olderOutcome.sessionTurnStatuses.older.status, "completed", "older active-turn reconciliation records its terminal state without replacing the latest outcome");
const partialRunningState = reduceListSync(listSyncState, { type: "running-success", source: "all", sessions: [runningFixture], changedSessionIds: [], complete: false });
assert.equal(partialRunningState.runningSessions.all.loading, true);
assert.equal(partialRunningState.runningSessions.all.loaded, false, "a first page must not claim account-wide coverage");
assert.deepEqual(partialRunningState.runningSessions.all.sessions, [runningFixture]);
const cancelledPartial = reduceListSync(partialRunningState, { type: "running-end", source: "all" });
assert.deepEqual(cancelledPartial.runningSessions.all.sessions, [runningFixture]);
assert.equal(cancelledPartial.runningSessions.all.loading, false);
const idleRunningPage = reduceListSync(partialRunningState, { type: "running-success", source: "all", sessions: [{ ...runningFixture, activeTurn: null }], changedSessionIds: [], complete: false });
assert.equal(idleRunningPage.runningSessions.all.sessions.length, 0, "a scanned idle row removes only that row from a partial snapshot");
const partialError = reduceListSync(partialRunningState, { type: "running-end", source: "all", error: "older page failed" });
assert.equal(partialError.runningSessions.all.loaded, false);
assert.equal(partialError.runningSessions.all.sessions.length, 1, "a failed historical page retains already discovered running rows");
const discoveredState = reduceListSync(listSyncState, { type: "running-success", source: "all", sessions: [runningFixture], changedSessionIds: [] });
assert.equal(discoveredState.sessions, listSyncState.sessions, "discovery must not contaminate the ordinary paginated list");
assert.equal(discoveredState.sessionsCursor, "tail-cursor");
const finalEventState = reduceListSync(discoveredState, { type: "session-realtime-turn", sessionId: runningFixture.id, turn: { ...completedTurn, id: "active" } });
const lateScanState = reduceListSync(finalEventState, { type: "running-success", source: "all", sessions: [runningFixture], changedSessionIds: [runningFixture.id] });
assert.equal(sessionListStatus(lateScanState.runningSessions.all.sessions[0], lateScanState.sessionLatestTurns[runningFixture.id], lateScanState.sessionTurnStatuses), "completed", "an old scan cannot resurrect a turn finalized by realtime");
const failedScanState = reduceListSync(discoveredState, { type: "running-end", source: "all", error: "discovery failed" });
assert.equal(failedScanState.runningSessions.all.sessions, discoveredState.runningSessions.all.sessions);
assert.equal(failedScanState.runningSessions.all.error, "discovery failed");
const unrelatedEvent = reduceListSync(discoveredState, { type: "session-realtime-turn", sessionId: "other-user-chat", turn: runningTurn });
assert.deepEqual(unrelatedEvent.runningSessions.all.sessions, discoveredState.runningSessions.all.sessions, "Space room membership alone does not admit a Chat into the user inbox");
assert.equal(unrelatedEvent.runningSessions, discoveredState.runningSessions, "an unknown Chat leaves Running untouched until it is read");
const settledEventState = reduceListSync(discoveredState, { type: "session-realtime-turn", sessionId: runningFixture.id, turn: { id: "active", sequence: 9, status: "completed", updatedAt: completedTurn.updatedAt } });
assert.deepEqual(settledEventState.runningSessions.all.sessions, [], "a settled Turn removes its Chat from Running without waiting for a scan");
const sourceBuckets = { ...listSyncState, runningSessions: { all: { ...emptyRunningSessions, loaded: true }, human: { ...emptyRunningSessions, loaded: true }, automation: { ...emptyRunningSessions, loaded: true } } };
const cliChat = { ...runningFixture, id: "cron-chat", source: "scheduled_task", meta: {}, activeTurn: null };
const foundState = reduceListSync(sourceBuckets, { type: "running-session-found", session: { ...cliChat, activeTurn: { id: "cron-turn", sequence: 1, status: "running" } } });
assert.deepEqual([foundState.runningSessions.all.sessions.map((item) => item.id), foundState.runningSessions.automation.sessions.map((item) => item.id), foundState.runningSessions.human.sessions.length], [["cron-chat"], ["cron-chat"], 0], "a Chat read after a live Turn joins All and its own initiator bucket");
assert.equal(reduceListSync(sourceBuckets, { type: "running-session-found", session: cliChat }).runningSessions, sourceBuckets.runningSessions, "an idle Chat read does not join Running");
const listedWebChat = { ...syncRows[0], source: null, activeTurn: null };
const liveListedState = reduceListSync({ ...sourceBuckets, sessions: [listedWebChat] }, { type: "session-realtime-turn", sessionId: listedWebChat.id, turn: { id: "web-turn", sequence: 2, status: "running", updatedAt: "2026-10-12T00:00:00Z" } });
assert.deepEqual([liveListedState.runningSessions.all.sessions.length, liveListedState.runningSessions.human.sessions.length, liveListedState.runningSessions.automation.sessions.length], [1, 1, 0], "a loaded legacy web Chat joins the human bucket live");
const followupState = reduceListSync(reduceListSync(liveListedState, { type: "session-realtime-turn", sessionId: listedWebChat.id, turn: { id: "web-followup", sequence: 3, status: "queued", updatedAt: "2026-10-12T00:00:01Z" } }), { type: "session-realtime-turn", sessionId: listedWebChat.id, turn: { id: "web-turn", sequence: 2, status: "completed", updatedAt: "2026-10-12T00:00:02Z" } });
assert.equal(followupState.runningSessions.all.sessions.length, 1, "a queued follow-up keeps the Chat in Running after the earlier Turn settles");
const noScanBucket = reduceListSync({ ...listSyncState, sessions: [listedWebChat] }, { type: "session-realtime-turn", sessionId: listedWebChat.id, turn: { id: "web-turn", sequence: 2, status: "running", updatedAt: "2026-10-12T00:00:00Z" } });
assert.deepEqual([noScanBucket.runningSessions.all.loaded, noScanBucket.runningSessions.human], [false, undefined], "live rows never claim scan coverage or create unscanned initiator buckets");
assert.deepEqual([
  { initiator: "agent", source: "web", meta: {} },
  { source: "scheduled_task", meta: {} },
  { source: "web", meta: { createdBy: "cronjob" } },
  { source: "feishu:group", meta: {} },
  { source: "cli" },
].map(sessionInitiatorOf), ["agent", "automation", "automation", "human", "human"], "initiator buckets mirror the server's Initiator label");
const pageTimeout = new Function("HOME_REQUEST_TIMEOUT_MS", "translate", `${ts.transpileModule(timeoutSource, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText}; return withTimeout;`)(15000, (_key, values) => `Timed out: ${values.label}`);
function paginationHarness(listSessions) {
  const stateRef = { current: { sessionsLoadingMore: true, sessionsHasMore: true, sessionsCursor: "old-page", refreshing: false, sessionsPageBoundary: recentBoundary } };
  const calls = [];
  const actions = [];
  const requestRef = { current: null };
  const generationRef = { current: 1 };
  const client = { user: { listSessions: (options) => { calls.push(options.cursor); return listSessions(options); } } };
  const load = new Function("stateRef", "client", "sessionsMoreRequestRef", "homeRefreshGenerationRef", "dispatch", "withTimeout", "sessionPageState", "refreshSessionStatuses", "saveSessions", "userKey", "errorMessage", "translate", `return ${paginationCallback}`)(stateRef, client, requestRef, generationRef, (action) => actions.push(action), pageTimeout, sessionPageState, () => {}, async () => {}, "test-user", (error) => error.message, (key) => key);
  return { load, calls, actions, requestRef, generationRef, stateRef };
}
// Provider effects can be cleaned up and restarted without recreating useState controllers.
let spaceRealtimeEffect;
function inspectSyncEffects(node) {
  if (ts.isCallExpression(node) && node.expression.getText(contextSource) === "useEffect" && node.arguments[1]?.getText(contextSource) === "[spaceRealtime]") spaceRealtimeEffect = node.arguments[0].getText(contextSource);
  ts.forEachChild(node, inspectSyncEffects);
}
inspectSyncEffects(contextSource);
mock.timers.enable({ apis: ["setTimeout", "Date"], now: 10000 });
try {
  const scope = { isAppActive: () => true, subscribeAppActive: () => () => {} };

  let events = 0;
  let listener;
  let subscribed = 0;
  const spaceRealtime = createSpaceRealtime({
    subscribe: (_id, callback) => { listener = callback; subscribed++; return () => { subscribed--; }; },
    event: () => { events++; }, error: () => {},
  });
  const restartEffect = new Function("spaceRealtime", "isAppActive", "subscribeAppActive", `return (${spaceRealtimeEffect});`)(spaceRealtime, scope.isAppActive, scope.subscribeAppActive);
  restartEffect()();
  const stopEffect = restartEffect();
  const stopRoom = spaceRealtime.watch(["visible-space"]);
  assert.equal(subscribed, 1, "restarting provider effects must restore Space subscriptions");
  listener({ type: "session.created", spaceId: "visible-space" });
  assert.equal(events, 1);
  stopRoom();
  stopEffect();
  assert.equal(subscribed, 0, "unmount releases native room listeners");
} finally { mock.timers.reset(); }

// Exercise the actual provider callback across consecutive scheduled reads.
mock.timers.enable({ apis: ["setTimeout", "Date"], now: 10000 });
try {
  for (const statusFailure of ["forbidden", "slow"]) {
    let reads = 0;
    const actions = [];
    const slowStatus = Promise.withResolvers();
    const scope = {
      homeRefreshRequestRef: { current: null }, chatsRefreshRequestRef: { current: null }, homeRefreshGenerationRef: { current: 0 },
      client: { user: { listSessions: async () => ({ sessions: [{ ...syncRows[0], id: `web-created-${++reads}` }], pageInfo: { hasMore: false, nextCursor: null } }) } },
      withTimeout: pageTimeout, sessionPageState, dispatch: (action) => actions.push(action), saveSessions: async () => {}, userKey: "test",
      errorMessage: (error) => error.message, translate: (key) => key,
      refreshSessionStatuses: async (_sessions, options) => {
        if (statusFailure === "slow") return slowStatus.promise;
        if (options.throwOnError) throw new Error("one Chat status is forbidden", { cause: { status: 403 } });
      },
    };
    const refresh = new Function(...Object.keys(scope), ts.transpileModule(`return (${refreshChatsCallback});`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText)(...Object.values(scope));
    await refresh().catch(() => undefined);
    await flushSync();
    await refresh().catch(() => undefined);
    await flushSync();
    assert.equal(reads, 2, `${statusFailure}: status enrichment must not stop discovery of new web Chats`);
    assert.equal(actions.filter((action) => action.type === "sessions-head-success").at(-1).sessions[0].id, "web-created-2");
    assert.ok(!actions.some((action) => action.type === "sessions-head-error"), "status errors do not become list errors");
    slowStatus.resolve();
    await flushSync();
  }
} finally { mock.timers.reset(); }

const handoff = paginationHarness(async () => ({ sessions: [], pageInfo: { hasMore: false, nextCursor: null } }));
const nextPageState = { ...handoff.stateRef.current, sessionsLoadingMore: false, sessionsCursor: "next-page" };
if (stateSyncHook === "useLayoutEffect" || stateSyncHook === "store") handoff.stateRef.current = nextPageState;
await handoff.load();
if (stateSyncHook === "useEffect") handoff.stateRef.current = nextPageState;
assert.deepEqual(handoff.calls, ["next-page"], "a completed page must request the next page instead of leaving a spinner with no active request");
assert.equal(handoff.actions.at(-1).type, "sessions-more-success");
assert.equal(handoff.requestRef.current, null);

mock.timers.enable({ apis: ["setTimeout"] });
try {
  const stalledPage = paginationHarness(() => new Promise(() => {}));
  stalledPage.stateRef.current = nextPageState;
  const pendingPage = stalledPage.load();
  mock.timers.tick(15000);
  await pendingPage;
  assert.equal(stalledPage.actions.at(-1).type, "sessions-more-error");
  assert.match(stalledPage.actions.at(-1).message, /Timed out/);
  assert.equal(stalledPage.requestRef.current, null, "timeouts release the pagination request for retry");
} finally {
  mock.timers.reset();
}
let resolveStalePage;
const stalePage = paginationHarness(() => new Promise((resolve) => { resolveStalePage = resolve; }));
stalePage.stateRef.current = nextPageState;
const pendingStalePage = stalePage.load();
stalePage.generationRef.current += 1;
resolveStalePage({ sessions: [oldBoundary], pageInfo: { hasMore: false, nextCursor: null } });
await pendingStalePage;
assert.deepEqual(stalePage.actions.map((action) => action.type), ["sessions-more-start"], "an old page cannot replace a newly refreshed list or cursor");

// Space first paint must not wait for optional pin metadata or the slowest resource endpoint.
const spaceScreenSource = ts.createSourceFile("space.tsx", readFileSync(new URL("../app/space/[spaceId]/index.tsx", import.meta.url), "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const spaceQueries = new Map();
function inspectSpaceQueries(node) {
  if (ts.isCallExpression(node) && ["useScreenQuery", "usePagedQuery"].includes(node.expression.getText(spaceScreenSource)) && ts.isObjectLiteralExpression(node.arguments[0])) {
    const props = Object.fromEntries(node.arguments[0].properties.filter(ts.isPropertyAssignment).map((prop) => [prop.name.getText(spaceScreenSource), prop.initializer.getText(spaceScreenSource)]));
    spaceQueries.set(props.queryKey, props);
  }
  ts.forEachChild(node, inspectSpaceQueries);
}
inspectSpaceQueries(spaceScreenSource);
const spaceDetail = spaceQueries.get("[`space:${spaceId}:detail`]");
assert.equal(spaceDetail.enabled, "ready && !cachedSpace", "a cached Space does not block its first render on a duplicate metadata request");
const slowPin = Promise.withResolvers();
const paintedSpaces = [];
const loadSpaceDetail = new Function("client", "spaceId", "refreshSpacePin", "upsertSpace", "console", ts.transpileModule(`return (${spaceDetail.queryFn});`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText)(
  { spaces: { get: async () => ({ id: "space", name: "Fast Space" }) } }, "space", () => slowPin.promise, (space) => paintedSpaces.push(space), console,
);
const detail = await loadSpaceDetail();
assert.deepEqual([detail.name, paintedSpaces.length], ["Fast Space", 1], "Space shell paints when its detail request resolves, without waiting for pin metadata");
slowPin.resolve(false); await flushSync();
assert.equal(paintedSpaces.at(-1).isPinned, false, "late pin metadata still lands on the Space");
for (const key of ["[`space:${spaceId}:resources`, \"checkpoints\"]", "[`space:${spaceId}:resources`, \"apps\"]", "[`space:${spaceId}:resources`, \"activity\"]", "[`space:${spaceId}:tasks`]"]) {
  assert.ok(spaceQueries.has(key), `${key}: each Space resource is its own query, so Saves and Tasks render before a slower Works request settles`);
}

// Reopening hydrated history must not read and replace it with the older disk cache.
const reopenActions = [];
let reopenCacheReads = 0;
let reopenRefreshes = 0;
let reopenAttachments = 0;
const reopenView = { historyLoaded: true, messages: [{ id: "live" }], session: { id: "session", spaceId: "space" }, space: { id: "space" } };
const reopenScope = {
  client: { space: () => ({ session: () => ({ turns: { listPaginated: async () => ({ turns: [], hasMore: false }) } }) }) },
  openTokens: { current: new Map() },
  stateRef: { current: { sessions: [reopenView.session], spaces: [reopenView.space], sessionViews: { session: reopenView } } },
  dispatch: (action) => reopenActions.push(action),
  loadMessages: async () => { reopenCacheReads += 1; return []; },
  settleInterruptedSends, claimedFailedSends, deleteMessages: async () => {},
  userKey: "test-user",
  recordSpaceVisit: () => {},
  attachSessionRealtime: () => { reopenAttachments += 1; },
  refreshSession: async (_id, options) => { assert.equal(options.silent, true); assert.equal(options.catchUp, true, "a warm open shows the catch-up state while the tail reconciles"); reopenRefreshes += 1; },
  messagesFromTurns: () => [],
  isLiveMessage: () => false,
  mergeDisplayMessages: (messages) => messages,
  loadTurnIndex: async () => {},
  saveMessages: async () => {},
  markChatEntry: () => {},
  startChatEntry: () => {},
  translate: (key) => key,
  withTimeout: pageTimeout,
};
const reopenSource = sessionCallbacks.loadSession ?? sessionCallbacks.openSession;
const reopen = new Function(...Object.keys(reopenScope), ts.transpileModule(`return (${reopenSource});`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText)(...Object.values(reopenScope));
await reopen("session");
assert.equal(reopenCacheReads, 0, "warm opens must not rehydrate the entire SQLite history");
assert.equal(reopenActions.some((action) => action.type === "session-start"), false, "warm opens keep historyLoaded and pagination available");
assert.equal(reopenAttachments, 1, "after subscription release, warm opens still recover the authoritative stream");
assert.equal(reopenRefreshes, 1, "memory reuse still reconciles the server tail");

// The loaded turns stay one contiguous window: a gap would never be paged in by either cursor.
const turnRange = (from, to) => Array.from({ length: to - from + 1 }, (_, index) => ({ id: `turn-${from + index}`, sessionId: "session", sequence: from + index, status: "completed", userText: `ask ${from + index}`, userContent: [], assistantText: null, assistantContent: null, meta: null }));
const windowSequences = (window) => window.turns.map((turn) => turn.sequence);
const windowOf = (from, to, hasMoreOlder, hasMoreNewer) => ({ turns: turnRange(from, to), hasMoreOlder, hasMoreNewer });
{
  const overlapping = mergeTurnWindows(windowOf(1, 40, false, false), windowOf(21, 50, true, false));
  assert.deepEqual([windowSequences(overlapping).length, overlapping.hasMoreOlder], [50, false], "a head the loaded turns reach keeps the older pages");
  assert.equal(mergeTurnWindows(windowOf(1, 30, false, false), windowOf(51, 80, true, false)), null, "windows with turns missing between them never join");
  const detached = windowOf(1, 25, true, true);
  assert.deepEqual([26, 27, 0].map((sequence) => turnFitsWindow(detached, sequence)), [true, false, true], "only Turns inside or next to a detached window join it");
  const live = [{ id: "in", meta: { turnSequence: 25 } }, { id: "past", meta: { turnSequence: 101 } }, { id: "unknown", meta: {} }];
  assert.deepEqual(messagesInWindow(live, detached).map((message) => message.id), ["in"], "a detached window shows only its own Turns, not records from the running tail");
}
async function refreshWith(view, head, overrides = {}, options = {}) {
  const actions = [];
  const refreshScope = {
    client: { space: () => ({ session: () => ({ turns: { listPaginated: async () => ({ session: view.session, turns: head.turns, hasMore: head.hasMoreOlder }) } }) }) },
    stateRef: { current: { sessionViews: { session: view } } },
    sessionLoadRef: { current: async () => {} },
    openTokens: { current: new Map() },
    paginationRequestsRef: { current: new Map() },
    markChatEntry: () => {},
    dispatch: (action) => actions.push(action),
    withTimeout: pageTimeout,
    mergeTurnWindows, mergeDisplayMessages, messagesFromTurns, noteWindowTail,
    isLiveMessage: () => false,
    saveMessages: async () => {},
    claimedFailedSends, deleteMessages: async () => {},
    userKey: "test-user",
    translate: (key) => key,
    ...overrides,
  };
  const refresh = new Function(...Object.keys(refreshScope), ts.transpileModule(`return (${sessionCallbacks.refreshSession});`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText)(...Object.values(refreshScope));
  await refresh("session", { silent: true, catchUp: true, ...options });
  return actions.find((action) => action.type === "session-refresh-end");
}
{
  const loadedView = (window) => ({ ...window, messages: [], session: { id: "session", spaceId: "space" }, space: { id: "space" } });
  const outrun = await refreshWith(loadedView(windowOf(1, 30, false, false)), windowOf(51, 80, true, false));
  assert.deepEqual([outrun.turns[0].sequence, outrun.turns.length, outrun.hasMoreOlder, outrun.hasMoreNewer], [51, 30, true, false], "a head that outran the loaded tail replaces it instead of leaving a gap");
  const pagedAway = await refreshWith(loadedView(windowOf(1, 25, false, true)), windowOf(71, 100, true, false));
  assert.deepEqual([pagedAway.turns.at(-1).sequence, pagedAway.hasMoreNewer], [25, true], "a reader paged away from the tail keeps their window");
  const paged = await refreshWith(loadedView(windowOf(1, 40, false, false)), windowOf(21, 50, true, false));
  assert.deepEqual([paged.turns.length, paged.hasMoreOlder], [50, false], "the tail refresh keeps pages loaded above it");
  // A Bot's page reads only the notes after the newest one it holds; they join the window like any page.
  const noteRange = (from, to) => turnRange(from, to).map((turn) => ({ ...turn, executionKind: "note" }));
  const reads = [];
  const stored = [];
  const notes = (turns) => ({ space: () => ({ session: () => ({ turns: { listPaginated: async (read) => (reads.push(read), { session: { id: "session", spaceId: "space" }, turns, hasMore: false }) } }) }) });
  const poll = (window, turns) => refreshWith(loadedView(window), null, { client: notes(turns), queryClient: { setQueryData: () => undefined }, cacheTurnWindow: (_session, kept) => stored.push(kept.at(-1).sequence) }, { notesOnly: true });
  const joined = await poll({ ...windowOf(10, 40, true, false), turns: noteRange(10, 40) }, noteRange(41, 42));
  assert.deepEqual([reads, windowSequences(joined).at(0), windowSequences(joined).at(-1), joined.hasMoreOlder, joined.hasMoreNewer, stored], [[{ cursor: 40, direction: "newer", limit: 100 }], 10, 42, true, false, [42]], "the tail poll of a Bot's page adds its new notes below the window and stores it");
  await poll(windowOf(10, 40, true, false), turnRange(11, 40));
  assert.deepEqual(reads.at(-1), { limit: 30 }, "a window with an agent Turn reads the last page again, because that Turn can still change");
  assert.equal(noteWindowTail(turnRange(1, 2)), null, "and is never stored as notes");
}
{
  const actions = [];
  const requests = [];
  const view = { ...windowOf(1, 25, false, true), session: { id: "session", spaceId: "space" } };
  const latestScope = {
    stateRef: { current: { sessions: [], sessionViews: { session: view } } },
    clientRef: { current: { space: () => ({ session: () => ({ turns: { listPaginated: async (options) => (requests.push(options), { session: view.session, turns: turnRange(71, 100), hasMore: true }) } }) }) } },
    openTokens: { current: new Map() }, withTimeout: pageTimeout, mergeTurnWindows, messagesFromTurns,
    dispatch: (action) => actions.push(action), saveMessages: async () => {}, userKey: "test-user", translate: (key) => key,
  };
  const loadLatest = new Function(...Object.keys(latestScope), ts.transpileModule(`return (${sessionCallbacks.loadLatestWindow});`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText)(...Object.values(latestScope));
  const landed = await loadLatest("session");
  assert.deepEqual([requests, landed.replaced, landed.turns[0].sequence, actions[0].newest, actions[0].hasMoreNewer], [[{ limit: 30 }], true, 71, true, false], "jumping to latest from an old Turn is one request for the newest page, not a walk through every page between");
  latestScope.stateRef.current.sessionViews.session = { ...windowOf(71, 100, true, false), session: view.session };
  assert.deepEqual([(await loadLatest("session")).replaced, requests.length], [false, 1], "a window at the tail needs no request");
}

// A cold open must fail visibly instead of waiting forever on a stalled history request.
mock.timers.enable({ apis: ["setTimeout"] });
try {
  const coldActions = [];
  const coldScope = {
    client: { space: () => ({ session: () => ({ turns: { listPaginated: () => new Promise(() => {}) } }) }) },
    openTokens: { current: new Map() },
    stateRef: { current: { sessions: [{ id: "session", spaceId: "space" }], spaces: [{ id: "space" }], sessionViews: { session: { messages: [], session: { id: "session", spaceId: "space" }, space: { id: "space" } } } } },
    dispatch: (action) => coldActions.push(action),
    loadMessages: async () => [],
    settleInterruptedSends, claimedFailedSends, deleteMessages: async () => {},
    userKey: "test-user",
    recordSpaceVisit: () => {},
    attachSessionRealtime: () => {},
    refreshSession: async () => {},
    messagesFromTurns: () => [],
    isLiveMessage: () => false,
    mergeDisplayMessages: (messages) => messages,
    loadTurnIndex: async () => {},
    saveMessages: async () => {},
    markChatEntry: () => {},
    startChatEntry: () => {},
    translate: (key) => key,
    withTimeout: pageTimeout,
    displaySpaceName: (space) => space.name,
  };
  const cold = new Function(...Object.keys(coldScope), ts.transpileModule(`return (${reopenSource});`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText)(...Object.values(coldScope));
  const pendingCold = cold("session");
  await flushSync();
  mock.timers.tick(15000);
  await pendingCold;
  assert.equal(coldActions.at(-1).type, "session-error", "a stalled cold history request must fail instead of hanging the Chat");
  assert.match(coldActions.at(-1).message, /Timed out/);
} finally {
  mock.timers.reset();
}

const preferenceSource = ts.transpileModule(readFileSync(new URL("../src/data/session-filter-preference.ts", import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
function loadPreferenceModule(storage) {
  const exports = {};
  new Function("require", "exports", preferenceSource)((name) => {
    if (name === "@react-native-async-storage/async-storage") return storage;
    if (name === "react") return {};
    if (name === "./bot-mode-preference") return { botOnly: false };
    throw new Error(`Unexpected preference dependency: ${name}`);
  }, exports);
  return exports;
}
let storedSource = null;
const sourceStorage = { getItem: async () => storedSource, setItem: async (_key, value) => { storedSource = value; } };
const sourcePreference = loadPreferenceModule(sourceStorage);
assert.equal(await sourcePreference.loadSessionSourcePreference(), "all", "missing source preference defaults to all");
assert.equal(sourcePreference.parseSessionSourceFilter("web"), "human", "the retired Web source filter reads as Human, as on the web");
assert.equal(sourcePreference.parseSessionSourceFilter("other"), "all", "the retired Other source filter widens to every Chat");
assert.equal(sourcePreference.parseSessionSourceFilter("automation"), "automation");
assert.equal(sourcePreference.parseSessionSourceFilter("nonsense"), "all");
await sourcePreference.saveSessionSourcePreference("agent");
assert.equal(storedSource, "agent");
assert.equal(await sourcePreference.loadSessionSourcePreference(), "agent");
assert.equal(await loadPreferenceModule(sourceStorage).loadSessionSourcePreference(), "agent", "a new module instance restores the saved filter");
let finishSourceRead;
const concurrentSource = loadPreferenceModule({ ...sourceStorage, getItem: () => new Promise((resolve) => { finishSourceRead = resolve; }), setItem: async () => {} });
const pendingSourceRead = concurrentSource.loadSessionSourcePreference();
await concurrentSource.saveSessionSourcePreference("human");
finishSourceRead("automation");
assert.equal(await pendingSourceRead, "human", "a late stored snapshot cannot overwrite a user filter save");

const statusCalls = [];
const statusResults = new Map();
const recentSession = { spaceId: "space1", lastMessageAt: new Date().toISOString() };
const statusClient = { space: (spaceId) => ({ session: (sessionId) => ({ turns: { listPaginated: async (options) => {
  statusCalls.push({ spaceId, sessionId, options });
  return { turns: sessionId === "empty" ? [] : [runningTurn] };
} } }) }) };
await loadSessionLatestTurns(statusClient, [{ ...recentSession, id: "s1", status: "idle" }, { ...recentSession, id: "empty", status: "running" }], (id, turn) => statusResults.set(id, turn));
assert.equal(statusResults.get("s1")?.status, "running");
assert.equal(statusResults.get("empty"), null);
assert.deepEqual(statusCalls[0], { spaceId: "space1", sessionId: "s1", options: { limit: 1, direction: "older" } });

let inFlightStatuses = 0;
let maxInFlightStatuses = 0;
let completedStatuses = 0;
await loadSessionLatestTurns({ space: () => ({ session: () => ({ turns: { listPaginated: async () => {
  inFlightStatuses += 1;
  maxInFlightStatuses = Math.max(maxInFlightStatuses, inFlightStatuses);
  await new Promise((resolve) => setTimeout(resolve, 0));
  inFlightStatuses -= 1;
  return { turns: [runningTurn] };
} } }) }) }, Array.from({ length: 15 }, (_, id) => ({ ...recentSession, id: String(id) })), () => { completedStatuses += 1; });
assert.equal(maxInFlightStatuses, 2);
assert.equal(completedStatuses, 15);

let sharedRequests = 0;
let sharedRunning = 0;
let sharedPeak = 0;
const sharedStatusClient = { space: () => ({ session: () => ({ turns: { listPaginated: async () => {
  sharedRequests++;
  sharedRunning++;
  sharedPeak = Math.max(sharedPeak, sharedRunning);
  await new Promise((resolve) => setTimeout(resolve, 0));
  sharedRunning--;
  return { turns: [runningTurn] };
} } }) }) };
const sharedSessions = Array.from({ length: 4 }, (_, id) => ({ ...recentSession, id: `shared-${id}` }));
await Promise.all([
  loadSessionLatestTurns(sharedStatusClient, sharedSessions, () => {}),
  loadSessionLatestTurns(sharedStatusClient, sharedSessions.slice(0, 2), () => {}),
]);
assert.equal(sharedRequests, 4, "overlapping screen/status refreshes share per-session requests");
assert.equal(sharedPeak, 2, "the status concurrency limit is shared across batches");
await loadSessionLatestTurns(sharedStatusClient, sharedSessions, () => {}, 30, { cached: true });
assert.equal(sharedRequests, 4, "unchanged outcomes are reused during automatic list polling");
await loadSessionLatestTurns(sharedStatusClient, sharedSessions, () => {}, 30, { shouldContinue: () => false });
assert.equal(sharedRequests, 4, "account disposal/background stops the remaining status batch");
for (let round = 0; round < 3; round++) {
  await Promise.all([
    loadSessionLatestTurns(sharedStatusClient, sharedSessions, () => {}),
    loadSessionLatestTurns(sharedStatusClient, sharedSessions.slice(2), () => {}),
  ]);
}
assert.equal(sharedPeak, 2, "repeated waiter handoffs retain the shared concurrency limit");

const oldActiveReads = [];
const oldActiveSession = { id: "old-chat", spaceId: "space", lastMessageAt: "2020-01-01T00:00:00Z", activeTurn: { id: "old-turn" } };
const oldActiveClient = { space: () => ({ session: () => ({ turns: {
  get: async (id) => { oldActiveReads.push(id); return { turn: { ...completedTurn, id } }; },
  listPaginated: () => assert.fail("An old known execution must be checked by turn ID"),
} }) }) };
await loadSessionLatestTurns(oldActiveClient, [oldActiveSession], () => {}, 30, { activeOnly: true });
assert.deepEqual(oldActiveReads, ["old-turn"], "active executions outside the recency window remain tracked");
await loadSessionLatestTurns(oldActiveClient, [oldActiveSession], () => {}, 30, {
  activeOnly: true,
  knownTurns: { "old-chat": { ...runningTurn, id: "new-turn" } },
  turnStatuses: { "old-turn": { ...completedTurn, id: "old-turn" } },
});
assert.deepEqual(oldActiveReads, ["old-turn", "new-turn"], "a stale active snapshot must not prevent checking the newer running turn");

const activeTasks = Array.from({ length: 105 }, (_, id) => ({ id: `task-${id}`, status: "running", createdAt: new Date(id * 1000).toISOString(), updatedAt: new Date(id * 1000).toISOString() }));
const taskBatches = [];
const nextTasks = await refreshTaskRuns({ tasks: {
  list: async () => ({ runs: [{ ...activeTasks[0], status: "completed", updatedAt: new Date(200000).toISOString() }] }),
  getMany: async (ids) => { taskBatches.push(ids); return { runs: ids.map((id) => ({ ...activeTasks.find((task) => task.id === id), status: "completed", updatedAt: new Date(200000).toISOString() })) }; },
} }, "space", activeTasks);
assert.deepEqual(taskBatches.map((batch) => batch.length), [100, 4]);
assert.equal(new Set(nextTasks.map((task) => task.id)).size, 105, "known active tasks outside the first page are not dropped");
const mergedTasks = mergeTaskRuns(activeTasks, nextTasks);
assert.ok(mergedTasks.every((task) => task.status === "completed"));
assert.equal(mergeTaskRuns(mergedTasks, activeTasks)[0].status, "completed", "late task pages cannot undo a newer status");
const failedStatusResults = [];
await assert.rejects(loadSessionLatestTurns({ space: () => ({ session: (id) => ({ turns: { listPaginated: async () => {
  if (id === "failed") throw new Error("Network unavailable");
  return { turns: [runningTurn] };
} } }) }) }, [{ ...recentSession, id: "failed", status: "running" }, { ...recentSession, id: "ok" }], (id) => failedStatusResults.push(id)), /Could not refresh 1 Chat status/);
assert.deepEqual(failedStatusResults, ["ok"]);

let resolveOldStatus;
let reconciledStatus = runningTurn;
const staleStatusRequest = loadSessionLatestTurns({ space: () => ({ session: () => ({ turns: { listPaginated: () => new Promise((resolve) => { resolveOldStatus = resolve; }) } }) }) }, [{ ...recentSession, id: "s1" }], (_id, turn) => { reconciledStatus = reconcileLatestTurn(reconciledStatus, turn); });
reconciledStatus = reconcileTurnStatusPatch(reconciledStatus, completedTurn);
resolveOldStatus({ turns: [runningTurn] });
await staleStatusRequest;
assert.equal(reconciledStatus.status, "completed");
mock.timers.enable({ apis: ["setTimeout"] });
try {
  const timedOutStatuses = loadSessionLatestTurns({ space: () => ({ session: () => ({ turns: { listPaginated: () => new Promise(() => {}) } }) }) }, [{ ...recentSession, id: "s1" }], () => assert.fail("A timeout must not publish a status"));
  const rejection = assert.rejects(timedOutStatuses, /Could not refresh 1 Chat status/);
  mock.timers.tick(15_000);
  await rejection;
} finally {
  mock.timers.reset();
}
assert.equal(isTransportRecovery("reconnecting", "open"), true);
assert.equal(isTransportRecovery("closed", "open"), true);
assert.equal(isTransportRecovery("error", "open"), true);
assert.equal(isTransportRecovery("idle", "open"), false);
assert.equal(isTransportRecovery("connecting", "open"), false);
assert.equal(isTransportRecovery("open", "open"), false);
assert.equal(isTransportRecovery("open", "reconnecting"), false);
// A recoverable realtime error keeps the socket open: never show it as an outage.
assert.equal(connectionDisplayState({ state: "error", recoverable: true }), null);
assert.equal(connectionDisplayState({ state: "error", recoverable: false }), "error");
assert.equal(connectionDisplayState({ state: "closed", willReconnect: true }), "reconnecting");
assert.equal(connectionDisplayState({ state: "closed", willReconnect: false }), "closed");
assert.equal(connectionDisplayState({ state: "open" }), "open");
assert.equal(connectionDisplayState({ state: "connecting" }), "connecting");
assert.equal(connectionDisplayState({ state: "reconnecting" }), "reconnecting");

mock.timers.enable({ apis: ["setTimeout"] });
try {
  let reconnects = 0;
  const unavailable = [];
  const recovery = createRealtimeRecovery({
    reconnect: () => { reconnects += 1; },
    onUnavailableChange: (value) => unavailable.push(value),
    graceMs: 5_000,
  });
  recovery.update({ state: "closed", willReconnect: true });
  mock.timers.tick(60_000);
  assert.equal(reconnects, 0, "SDK-managed reconnects need no app retry");
  recovery.update({ state: "closed", willReconnect: false });
  mock.timers.tick(2_000);
  recovery.update({ state: "open" });
  mock.timers.tick(10_000);
  assert.deepEqual([reconnects, unavailable], [0, []], "a quick recovery never shows the banner");
  recovery.foreground();
  assert.equal(reconnects, 1, "foreground probes even a seemingly open socket");
  recovery.update({ state: "closed", willReconnect: false });
  mock.timers.tick(8_000);
  assert.deepEqual([reconnects, unavailable], [1, [true]], "no retry loop after the SDK stops");
  recovery.foreground();
  recovery.update({ state: "open" });
  assert.deepEqual([reconnects, unavailable], [2, [true, false]]);
  recovery.dispose();
} finally {
  mock.timers.reset();
}

mock.timers.enable({ apis: ["setTimeout"] });
try {
  const resyncRuns = [];
  const resyncResolvers = [];
  const resync = createSessionResyncCoordinator({
    debounceMs: 250,
    run: (sessionId, reason) => new Promise((resolve) => {
      resyncRuns.push({ sessionId, reason });
    resyncResolvers.push(resolve);
    }),
  });
  // `open` and `active` firing back-to-back collapse into one run with the latest reason.
  resync.request("s1", "transport-open");
  resync.request("s1", "foreground");
  mock.timers.tick(249);
  assert.deepEqual(resyncRuns, []);
  mock.timers.tick(1);
  assert.deepEqual(resyncRuns, [{ sessionId: "s1", reason: "foreground" }]);
  // A trigger during an in-flight resync queues exactly one follow-up.
  resync.request("s1", "out-of-sync");
  resync.request("s1", "transport-open");
  mock.timers.tick(250);
  assert.equal(resyncRuns.length, 1);
  resyncResolvers.shift()();
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
  assert.deepEqual(resyncRuns.at(-1), { sessionId: "s1", reason: "transport-open" });
  assert.equal(resyncRuns.length, 2);
  // Other sessions are independent.
  resync.request("s2", "foreground");
  mock.timers.tick(250);
  assert.equal(resyncRuns.length, 3);
  // Cancel drops a pending trigger; a rejected run must not break later runs.
  resync.request("s3", "foreground");
  resync.cancel("s3");
  mock.timers.tick(250);
  assert.equal(resyncRuns.filter((run) => run.sessionId === "s3").length, 0);
  const failing = createSessionResyncCoordinator({ debounceMs: 0, run: async () => { throw new Error("boom"); } });
  failing.request("s4", "foreground");
  mock.timers.tick(0);
  await Promise.resolve();
  await Promise.resolve();
  failing.request("s4", "foreground");
  mock.timers.tick(0);
  // Disposal cancels pending triggers and ignores new ones.
  resync.request("s5", "foreground");
  resync.dispose();
  resync.request("s6", "foreground");
  mock.timers.tick(250);
  assert.equal(resyncRuns.filter((run) => run.sessionId === "s5" || run.sessionId === "s6").length, 0);
  for (const resolve of resyncResolvers) resolve();
} finally {
  mock.timers.reset();
}

mock.timers.enable({ apis: ["setTimeout"] });
try {
  const flush = async () => { for (let index = 0; index < 4; index += 1) await Promise.resolve(); };
  let clock = 1_000;
  const gatedRuns = [];
  const gated = createSessionResyncCoordinator({
    debounceMs: 0,
    cooldowns: { "out-of-sync": 15_000 },
    now: () => clock,
    run: async (sessionId, reason) => { gatedRuns.push({ sessionId, reason }); },
  });
  assert.equal(gated.request("s7", "out-of-sync"), true);
  mock.timers.tick(0);
  await flush();
  assert.deepEqual(gatedRuns, [{ sessionId: "s7", reason: "out-of-sync" }]);
  // Repeated drift inside the window is suppressed so a broken server cannot loop snapshots.
  assert.equal(gated.request("s7", "out-of-sync"), false);
  mock.timers.tick(0);
  await flush();
  assert.equal(gatedRuns.length, 1);
  // The window is per session.
  assert.equal(gated.request("s8", "out-of-sync"), true);
  mock.timers.tick(0);
  await flush();
  assert.equal(gatedRuns.length, 2);
  // Reconnect recovery is never throttled, even right after a re-seed.
  assert.equal(gated.request("s7", "transport-open"), true);
  mock.timers.tick(0);
  await flush();
  assert.deepEqual(gatedRuns.at(-1), { sessionId: "s7", reason: "transport-open" });
  // Once the window elapses another drift re-seed is allowed.
  clock += 15_000;
  assert.equal(gated.request("s7", "out-of-sync"), true);
  mock.timers.tick(0);
  await flush();
  assert.deepEqual(gatedRuns.at(-1), { sessionId: "s7", reason: "out-of-sync" });
  // Closing the Chat clears the window so reopening can re-seed immediately.
  gated.request("s7", "out-of-sync");
  gated.cancel("s7");
  assert.equal(gated.request("s7", "out-of-sync"), true);
  mock.timers.tick(0);
  await flush();
  assert.equal(gatedRuns.filter((run) => run.sessionId === "s7" && run.reason === "out-of-sync").length, 3);
  gated.dispose();
} finally {
  mock.timers.reset();
}

assert.equal(sessionInitiatorFilterKeys("all"), null);
assert.deepEqual(sessionInitiatorFilterKeys("human"), ["human"]);
assert.deepEqual(toUserSessionLabels([
  { id: "src", name: "Source", source: "system", systemKey: null, children: [{ id: "web", name: "Web App", source: "system", systemKey: "session-source:web", children: [] }] },
  { id: "work", name: "Work", source: "user", systemKey: null, children: [{ id: "urgent", name: "Urgent", source: "user", systemKey: null, children: [] }] },
]).map((label) => label.ref), ["Work/Urgent", "Work"]);
assert.equal(normalizeSearchQuery("  server   result  "), "server result");
assert.equal(isResourcePinned([{ labelSystemKey: "user:pinned" }]), true);
assert.equal(isResourcePinned([{ labelSystemKey: "other" }]), false);
const listNow = Date.parse("2026-09-11T12:00:00Z");
const spaceListInput = {
  spaces: [{ id: "old", updatedAt: "2026-01-01", isPinned: true }, { id: "new", updatedAt: "2026-09-11" }],
  sessions: [{ spaceId: "old", lastMessageAt: "2026-09-11T11:00:00Z" }],
  overview: { spaces: [{ id: "new", lastParticipatedAt: null }, { id: "old", lastParticipatedAt: "2026-09-10" }] },
  visits: [], personalActivity: new Map(), now: listNow,
};
const spaceIds = (options) => selectSpaceList({ ...spaceListInput, ...options }).map((space) => space.id);
assert.deepEqual(spaceIds({ filter: "recent" }), ["old", "new"], "Recent uses personal participation, not Space updatedAt");
assert.deepEqual(spaceIds({ filter: "all" }), ["old", "new"], "All includes session activity");
assert.deepEqual(spaceIds({ filter: "pinned" }), ["old"]);
assert.deepEqual(spaceIds({ filter: "recent", visits: [{ spaceId: "new", timestamp: listNow }] }), ["new", "old"]);
assert.deepEqual(spaceIds({ filter: "recent", personalActivity: new Map([["new", listNow]]) }), ["new", "old"]);
assert.deepEqual(spaceIds({ filter: "recent", overview: null }), [], "No server or cached overview is not a fabricated recent list");
assert.equal(recentSpaceVisits(Array.from({ length: 12 }, (_, i) => ({ spaceId: String(i), timestamp: listNow - i })), listNow).length, 10);
assert.deepEqual(recentSpaceVisits([{ spaceId: "expired", timestamp: listNow - SPACE_VISIT_MAX_AGE_MS - 1 }], listNow), []);
assert.throws(() => recentSpaceVisits([{ spaceId: "", timestamp: listNow }], listNow), /Invalid Space visit/);

mock.timers.enable({ apis: ["setTimeout"] });
try {
  let loads = 0;
  const releases = [];
  const lifecycle = createSessionLifecycle({ load: async () => { loads += 1; }, release: (id) => releases.push(id), releaseDelayMs: 1000 });
  await lifecycle.open("running");
  for (let i = 0; i < 100; i += 1) {
    lifecycle.close("running");
    mock.timers.tick(100);
    await lifecycle.open("running");
  }
  assert.equal(loads, 1, "Rapid navigation reuses one load and live subscription");
  assert.deepEqual(releases, []);
  await lifecycle.open("running");
  lifecycle.close("running");
  mock.timers.tick(1001);
  assert.deepEqual(releases, [], "Another reader still owns the stream");
  lifecycle.close("running");
  mock.timers.tick(1000);
  assert.deepEqual(releases, ["running"]);
  await lifecycle.open("running");
  assert.equal(loads, 2, "A released session reconciles when reopened");
  lifecycle.close("running");
  lifecycle.clear();
  mock.timers.tick(1000);
  assert.deepEqual(releases, ["running", "running"], "Account cleanup releases once and cancels timers");

  let primedLoads = 0;
  const primedReleases = [];
  const primed = createSessionLifecycle({ load: async () => { primedLoads += 1; }, release: (id) => primedReleases.push(id), releaseDelayMs: 1000 });
  primed.prime("warm");
  primed.prime("warm");
  assert.equal(primedLoads, 1, "press-in prefetch shares one load");
  await primed.open("warm");
  assert.equal(primedLoads, 1, "opening a primed Chat reuses the in-flight load");
  mock.timers.tick(1000);
  assert.deepEqual(primedReleases, [], "an owned Chat does not release on the prefetch timer");
  primed.close("warm");
  mock.timers.tick(1000);
  assert.deepEqual(primedReleases, ["warm"]);
  primed.prime("cancel");
  mock.timers.tick(1000);
  assert.deepEqual(primedReleases, ["warm", "cancel"], "a cancelled press-in still releases");
} finally {
  mock.timers.reset();
}
assert.equal(panelForScrollOffset(0, 360, 760), "chat");
assert.equal(panelForScrollOffset(360, 360, 760), null);
assert.equal(panelForScrollOffset(760, 360, 760), "files");
assert.equal(panelForScrollOffset(150, 360, 760), "chat");
assert.equal(panelForScrollOffset(620, 360, 760), "files");
assert.equal(panelSwipeTarget(344, 200, 0, 344), 344, "a short slow drag snaps back closed");
assert.equal(panelSwipeTarget(344, 150, 0, 344), 0, "dragging past halfway opens Chats");
assert.equal(panelSwipeTarget(344, 400, -1200, 344), 688, "a leftward flick opens Files");
assert.equal(panelSwipeTarget(0, 300, -5000, 344), 344, "a flick from an open panel closes it instead of crossing to the other panel");

// The pages are positioned by a transform alone. Android repaints a scrolled view a frame after
// its scroll event, so any native scroll paired with the transform flashed a panel on open.
const panelsSource = ts.createSourceFile("SpacePanels.tsx", readFileSync(new URL("../src/components/SpacePanels.tsx", import.meta.url), "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
let panelPager;
function findPanelPager(node) {
  if (!panelPager && ts.isJsxOpeningElement(node) && node.tagName.getText(panelsSource) === "ScrollView" && node.attributes.properties.some((attribute) => ts.isJsxAttribute(attribute) && attribute.name.getText(panelsSource) === "horizontal")) panelPager = node;
  ts.forEachChild(node, findPanelPager);
}
findPanelPager(panelsSource);
assert.ok(panelPager, "Space panels keep their horizontal container");
const pagerAttributes = new Map(panelPager.attributes.properties.filter(ts.isJsxAttribute).map((attribute) => [attribute.name.getText(panelsSource), attribute.initializer?.getText(panelsSource)]));
assert.equal(pagerAttributes.get("scrollEnabled"), "{false}", "the container never drags by itself; a slanted scroll cannot pull a panel out");
assert.equal(pagerAttributes.get("scrollsChildToFocus"), "{false}", "focus must not scroll the container off the transform-positioned page");
for (const name of ["onScroll", "contentOffset", "ref"]) assert.equal(pagerAttributes.has(name), false, `the container is never scrolled (${name})`);
assert.equal(/scrollTo\(/.test(panelsSource.text), false, "no native scroll may position the pages");
let panelsPredictiveBackBlocked = null;
function panelPagerHarness(initialPanel = null) {
  const slots = [];
  let cursor = 0;
  const effects = [];
  let viewportWidth = 400;
  const commits = [];
  let props = { spaceId: "space", spaceName: "Space", sessions: [], client: null, activePanel: initialPanel, onActivePanelChange: (panel) => { commits.push(panel); props = { ...props, activePanel: panel }; }, children: { type: "ChatContent" } };
  const diagnostics = [];
  const slot = (create) => { const index = cursor++; if (!(index in slots)) slots[index] = create(); return [index, slots[index]]; };
  const effect = (callback, deps) => {
    const [index, previous] = slot(() => null);
    if (!previous || deps.some((value, index) => value !== previous[index])) { effects.push(callback); slots[index] = deps; }
  };
  const reactions = [];
  const springs = [];
  const flushReactions = () => {
    for (const reaction of reactions) {
      const value = reaction.prepare();
      if (Object.is(value, reaction.previous)) continue;
      const previous = reaction.previous;
      reaction.previous = value;
      reaction.react(value, previous);
    }
  };
  const gestureBuilder = () => {
    const gesture = { config: {}, handlers: {} };
    for (const name of ["enabled", "activeOffsetX", "failOffsetY", "hitSlop"]) gesture[name] = (value) => { gesture.config[name] = value; return gesture; };
    for (const name of ["onStart", "onUpdate", "onEnd"]) gesture[name] = (handler) => { gesture.handlers[name] = handler; return gesture; };
    return gesture;
  };
  const renderPanels = loadChromeComponent("../src/components/SpacePanels.tsx", "SpacePanels", {
    ...chromeScope,
    useState: (initial) => { const [index, value] = slot(() => typeof initial === "function" ? initial() : initial); return [value, (next) => { slots[index] = typeof next === "function" ? next(slots[index]) : next; }]; },
    useRef: (initial) => slot(() => ({ current: initial }))[1],
    useSharedValue: (initial) => slot(() => ({ value: initial, get() { return this.value; }, set(value) { this.value = value; } }))[1],
    useEffect: effect, useLayoutEffect: effect,
    useCallback: (callback, deps) => {
      const [index, previous] = slot(() => null);
      if (!previous || deps.some((value, index) => value !== previous.deps[index])) slots[index] = { callback, deps };
      return slots[index].callback;
    },
    useMemo: (factory, deps) => {
      const [index, previous] = slot(() => null);
      if (!previous || deps.some((value, index) => value !== previous.deps[index])) slots[index] = { value: factory(), deps };
      return slots[index].value;
    },
    usePaneWidth: () => viewportWidth, useSafeAreaInsets: () => ({ top: 0, bottom: 0 }), useIsFocused: () => true,
    useAnimatedStyle: (style) => ({ animated: style }),
    useAnimatedReaction: (prepare, react) => { const [, reaction] = slot(() => { const created = { previous: undefined }; reactions.push(created); return created; }); reaction.prepare = prepare; reaction.react = react; },
    cancelAnimation: () => {}, withSpring: (target, _config, callback) => { springs.push(callback); return target; }, ReduceMotion: { System: "system" },
    Gesture: { Pan: gestureBuilder }, GestureDetector: "GestureDetector",
    scheduleOnRN: (callback, ...args) => callback(...args),
    interpolate: (value, input, output) => Math.min(output[1], Math.max(output[0], value / input[1])), Extrapolation: { CLAMP: "clamp" },
    ScrollView: "Pager", Reanimated: { View: "AnimatedView" }, BackHandler: { addEventListener: () => ({ remove() {} }) },
    usePredictiveBackBlock: (active) => { panelsPredictiveBackBlocked = active; },
    PANEL_WIDTH_RATIO: 0.86, MAX_PANEL_WIDTH: 360, PANEL_SWIPE_SPRING: {},
    PANEL_SWIPE_ACTIVATION_PX, PANEL_SWIPE_VERTICAL_SLOP_PX, panelForScrollOffset, panelSwipeTarget, recordDebugEvent: (name, fields) => diagnostics.push({ name, fields }), ChatPanel: "ChatPanel", FilesPanel: "FilesPanel",
  });
  let tree;
  const render = () => {
    cursor = 0;
    tree = renderPanels(props);
    while (effects.length) effects.shift()();
    flushReactions();
  };
  render();
  const swipe = () => chromeNodes(tree).find((node) => node.type === "GestureDetector").props.gesture;
  const style = (node) => Object.assign({}, ...[node.props.style].flat(Infinity).filter(Boolean).map((value) => value.animated ? value.animated() : value));
  const pager = () => chromeNodes(tree).find((node) => node.type === "Pager");
  const harness = {
    commits, diagnostics: () => diagnostics, render,
    resize: (width) => { viewportWidth = width; render(); },
    nodes: () => chromeNodes(tree),
    pager,
    contentShift: () => (style(pager().props.children[0]).transform?.[0]?.translateX ?? 0) + 0,
    swipe,
    swipeEnabled: () => swipe().config.enabled,
    drag: (translationX, velocityX = 0) => {
      const { handlers } = swipe();
      handlers.onStart({ translationX: Math.sign(translationX) * PANEL_SWIPE_ACTIVATION_PX });
      flushReactions();
      handlers.onUpdate({ translationX });
      flushReactions();
      const shift = harness.contentShift();
      handlers.onEnd({ translationX, velocityX });
      flushReactions();
      return shift;
    },
    landSpring: () => { while (springs.length) springs.shift()(true); flushReactions(); render(); },
    setPanel: (panel) => { props = { ...props, activePanel: panel }; render(); },
  };
  return harness;
}
const pagerHarness = panelPagerHarness();
assert.equal(pagerHarness.contentShift(), -344, "the closed page is in place from the first render, before any layout event");
assert.equal(pagerHarness.swipeEnabled(), true, "the swipe needs no native handshake");
// A device trace (cfeed 01M6RSD6H1SPQ7VG3WBVZJFR72) put 0.5–1.2 s JS stalls right after the panels' own
// queries answered while a Chat opened, so they mount on first use rather than with the Chat.
assert.equal(pagerHarness.nodes().some((node) => node.type === "ChatPanel" || node.type === "FilesPanel"), false, "opening a Chat does not mount, fetch, or render the hidden panels");
assert.deepEqual(pagerHarness.swipe().config.activeOffsetX, [-PANEL_SWIPE_ACTIVATION_PX, PANEL_SWIPE_ACTIVATION_PX]);
assert.deepEqual(pagerHarness.swipe().config.failOffsetY, [-PANEL_SWIPE_VERTICAL_SLOP_PX, PANEL_SWIPE_VERTICAL_SLOP_PX], "vertical travel hands the touch to the timeline");
assert.deepEqual(pagerHarness.swipe().config.hitSlop, { top: -56 }, "header touches never start the swipe, so the back button and iOS edge-back keep working");
assert.equal(panelsPredictiveBackBlocked, false, "a closed pager lets the back gesture preview the screen underneath");
{
  const swiped = panelPagerHarness();
  swiped.swipe().handlers.onStart({ translationX: -PANEL_SWIPE_ACTIVATION_PX });
  // The drag-begin reaction runs after a render; its state update renders again.
  swiped.render();
  swiped.render();
  assert.deepEqual(["ChatPanel", "FilesPanel"].map((type) => swiped.nodes().some((node) => node.type === type)), [true, true], "the first drag mounts both panels, so the one it reveals renders under the finger");
  assert.deepEqual(["ChatPanel", "FilesPanel"].map((type) => panelPagerHarness("files").nodes().some((node) => node.type === type)), [true, true], "a panel opened from a menu mounts at once");
}
pagerHarness.setPanel("chat");
assert.equal(panelsPredictiveBackBlocked, true, "an open panel closes on back, so the gesture must not preview a pop");
pagerHarness.setPanel(null);
pagerHarness.landSpring();
// cohub-predictive-back matches routes by the name before the last ":" of the native screenId
// (the route key). Fail here if an Expo Router upgrade changes how it mints route keys.
const { createRouteKeyMinter } = createRequire(import.meta.url)("expo-router/build/react-navigation/routers/stateKeys.js");
for (const stateKey of ["navigator:root", "navigator:2-0"]) {
  const routeKey = createRouteKeyMinter({ key: stateKey, routeKeySeq: 7 }).mint("chat/[sessionId]");
  assert.equal(routeKey.slice(0, routeKey.lastIndexOf(":")), "chat/[sessionId]", `route keys keep their route name before the last ":" (${routeKey})`);
}
for (let cycle = 0; cycle < 2; cycle++) {
  assert.equal(pagerHarness.drag(-120, -1200), -(344 + 120 - PANEL_SWIPE_ACTIVATION_PX), "the swipe follows the finger without jumping by the activation travel");
  assert.equal(pagerHarness.commits.at(-1), null, "releasing does not commit before the spring lands");
  pagerHarness.landSpring();
  assert.equal(pagerHarness.commits.at(-1), "files", "a released flick settles once the spring lands");
  assert.equal(pagerHarness.contentShift(), -688);
  assert.ok(pagerHarness.diagnostics().some(({ name }) => name === "navigation.pager.drag_begin"), "pager drags are visible to diagnostics");
  pagerHarness.nodes().find((node) => node.type === "FilesPanel").props.onClose();
  pagerHarness.landSpring();
  assert.equal(pagerHarness.commits.at(-1), null, "closing settles back on the Chat");
  assert.equal(pagerHarness.contentShift(), -344);
  assert.ok(pagerHarness.nodes().some((node) => node.type === "FilesPanel"), "closing keeps Files warm for the next swipe");
}
pagerHarness.setPanel("chat");
assert.equal(pagerHarness.contentShift(), 0, "external menu commands still open the requested panel");
pagerHarness.landSpring();
assert.equal(pagerHarness.commits.at(-1), "chat");
pagerHarness.setPanel(null);
pagerHarness.landSpring();
pagerHarness.resize(800);
assert.equal(pagerHarness.contentShift(), -360, "a width change keeps the closed page in place");
for (const [initialPanel, shift] of [["chat", 0], ["files", -688]]) {
  assert.equal(panelPagerHarness(initialPanel).contentShift(), shift, "mounting with a panel open shows that panel from the first render");
}
assert.equal(panelsSource.text.includes("usePanelGestureBlocker"), false, "The pager must not be disabled for every message that happens to contain a fence");
const markdownAndroid = "../modules/react-native-enriched-markdown/android/src/main/java/com/swmansion/enriched/markdown/segments/";
const markdownPatch = ["NestedHorizontalScrollView.kt", "CodeBlockContainerView.kt", "TableContainerView.kt"].map((file) => readFileSync(new URL(markdownAndroid + file, import.meta.url), "utf8")).join("\n");
assert.ok(markdownPatch.includes("NestedHorizontalScrollView"), "Code-block scrolling must use a nested HorizontalScrollView that can claim the drag");
assert.ok(markdownPatch.includes("dispatchTouchEvent"), "Code-block scrolling must claim in dispatchTouchEvent; OnTouchListener never sees ACTION_DOWN");
assert.equal(markdownPatch.includes("setOnTouchListener {"), false, "OnTouchListener never sees ACTION_DOWN once the code TextView consumes it");
assert.doesNotMatch(markdownPatch, /ACTION_DOWN -> \{[^}]*requestDisallowInterceptTouchEvent/, "claiming on ACTION_DOWN cancels the panel swipe even at a code block's edge");
for (const file of ["../src/components/FloatingTabBar.tsx", "../src/components/SettingsSelectRow.tsx"]) {
  const gestureSource = ts.createSourceFile(file, readFileSync(new URL(file, import.meta.url), "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const cancelCallbacks = [];
  const findCancel = (node) => {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === "onTouchesCancelled") cancelCallbacks.push(node.arguments[0].getText(gestureSource));
    ts.forEachChild(node, findCancel);
  };
  findCancel(gestureSource);
  assert.ok(cancelCallbacks.length > 0, `${file} still handles cancelled touches`);
  for (const callback of cancelCallbacks) assert.doesNotMatch(callback, /manager\.(fail|end|activate)\(/, `${file}: changing state from onTouchesCancelled re-enters the handler's own cancellation and crashes RNGH 3.3 on Android`);
}
const messageContent = readFileSync(new URL("../src/components/MessageContent.tsx", import.meta.url), "utf8");
assert.equal(messageContent.includes("usePanelGestureBlocker"), false, "Message markdown must not blanket-block the panel swipe");
assert.equal(messageContent.includes("holdsPanelGesture"), false, "Message markdown must not blanket-block the panel swipe");
assert.ok(panelsSource.text.includes("prefetchSession"), "opening a Chat from the space panel starts the load on press-in");
assert.ok(readFileSync(new URL("../app/(tabs)/(chats)/index.tsx", import.meta.url), "utf8").includes("prefetchSession"), "opening a Chat from Chats starts the load on press-in");
assert.match(readFileSync(new URL("../src/data/context.tsx", import.meta.url), "utf8"), /useLayoutEffect\(\(\) => \{\s*\/\/ [^\n]*\n\s*if \(!sessionId\) return;\s*void openSession\(sessionId, \{ notesOnly \}\);/, "Chat open must attach before paint so a prefetch can win the first frame");

// Space Chat counts come from a cached probe of the Space's first page.
const countListCalls = [];
let countInFlight = 0;
let countMaxInFlight = 0;
const countClient = {
  space: (spaceId) => ({
    sessions: {
      list: async ({ limit } = {}) => {
        countListCalls.push({ spaceId, limit });
        countInFlight += 1;
        countMaxInFlight = Math.max(countMaxInFlight, countInFlight);
        await new Promise((resolve) => setTimeout(resolve, 1));
        countInFlight -= 1;
        const total = spaceId === "small" ? 3 : 25;
        const count = Math.min(total, limit ?? 20);
        return {
          sessions: Array.from({ length: count }, (_, index) => ({ id: `${spaceId}-${index}` })),
          pageInfo: { hasMore: total > count, nextCursor: null },
        };
      },
    },
  }),
};
const countLimit = createLimiter(4);
await Promise.all(Array.from({ length: 9 }, (_, index) => countLimit(() => countClient.space(`space-${index}`).sessions.list())));
assert.ok(countMaxInFlight <= 4, "Space count probes must stay within the concurrency cap");
assert.equal(countListCalls.length, 9, "queued probes are not starved");

// Cache retention prunes by cache write time; the default window is one week.
assert.equal(DEFAULT_CACHE_RETENTION, "7d");
const retentionNow = Date.UTC(2026, 0, 10);
assert.equal(cacheRetentionCutoff("1d", retentionNow), retentionNow - 24 * 60 * 60 * 1000);
assert.equal(cacheRetentionCutoff("7d", retentionNow), retentionNow - 7 * 24 * 60 * 60 * 1000);
assert.equal(cacheRetentionCutoff("30d", retentionNow), retentionNow - 30 * 24 * 60 * 60 * 1000);
assert.equal(cacheRetentionCutoff("forever", retentionNow), null);

let fakePinned = false;
const pinCalls = [];
const fakeClient = {
  user: {
    labels: {
      getResourceLabels: async () => ({ assignments: fakePinned ? [{ labelSystemKey: "user:pinned" }] : [] }),
      patchResourceLabels: async (_resourceType, _resourceRef, input) => {
        pinCalls.push(input);
        fakePinned = Boolean(input.addLabelRefs);
        return { assignments: fakePinned ? [{ labelSystemKey: "user:pinned" }] : [] };
      },
    },
  },
};
assert.equal(await getResourcePinState(fakeClient, "session", "session-1", { force: true }), false);
assert.equal(await setResourcePin(fakeClient, "session", "session-1", true), true);
assert.equal(await setResourcePin(fakeClient, "session", "session-1", true), true, "a repeated pin stays pinned");
assert.deepEqual(pinCalls, [{ addLabelRefs: ["Pinned"] }, { addLabelRefs: ["Pinned"] }]);

let resolveRaceRead;
let racePinned = false;
const raceRead = new Promise((resolve) => {
  resolveRaceRead = resolve;
});
const raceClient = {
  user: {
    labels: {
      getResourceLabels: async () => raceRead,
      patchResourceLabels: async (_resourceType, _resourceRef, input) => {
        racePinned = Boolean(input.addLabelRefs);
        return { assignments: racePinned ? [{ labelSystemKey: "user:pinned" }] : [] };
      },
    },
  },
};
const staleRead = getResourcePinState(raceClient, "session", "race-1", { force: true });
const raceMutation = setResourcePin(raceClient, "session", "race-1", true);
resolveRaceRead({ assignments: [] });
assert.equal(await staleRead, false);
assert.equal(await raceMutation, true);
assert.equal(await getResourcePinState(raceClient, "session", "race-1"), true);

// Local-first writes: a pin shows on the tap, its request answers 3 s later, and only the latest intent counts.
mock.timers.enable({ apis: ["setTimeout"] });
try {
  const pinStore = (answer = (value) => value) => {
    const store = { pinned: false, server: false, applied: [], sent: [], failures: 0, writes: createOptimisticWrites() };
    store.tap = () => store.writes.run("space-pin:bot", {
      value: !store.pinned,
      confirmed: store.pinned,
      apply: (value) => { store.pinned = value; store.applied.push(value); },
      send: (value) => {
        store.sent.push(value);
        return new Promise((resolve, reject) => setTimeout(() => {
          const result = answer(value);
          if (result instanceof Error) return reject(result);
          store.server = result;
          resolve(result);
        }, 3000));
      },
    }).catch(() => { store.failures += 1; });
    return store;
  };

  const slow = pinStore();
  const settledPin = slow.tap();
  assert.equal(slow.pinned, true, "the pin shows synchronously on the tap, before the request answers");
  assert.equal(slow.writes.pending("space-pin:bot"), true);
  mock.timers.tick(2999);
  await flushSync();
  assert.deepEqual([slow.pinned, slow.server], [true, false], "the row stays pinned while the request is out");
  mock.timers.tick(1);
  await settledPin;
  assert.deepEqual([slow.pinned, slow.server, slow.sent, slow.applied], [true, true, [true], [true]]);
  assert.equal(slow.writes.pending("space-pin:bot"), false);

  const failing = pinStore(() => new Error("offline"));
  const failedPin = failing.tap();
  assert.equal(failing.pinned, true);
  mock.timers.tick(3000);
  await failedPin;
  assert.deepEqual([failing.pinned, failing.applied, failing.failures], [false, [true, false], 1], "a failure rolls back and raises one error for the toast");

  const coalesced = pinStore();
  const taps = [coalesced.tap(), coalesced.tap(), coalesced.tap()];
  assert.deepEqual(coalesced.applied, [true, false, true], "each tap shows its intent at once");
  mock.timers.tick(3000);
  await Promise.all(taps);
  assert.deepEqual([coalesced.pinned, coalesced.server, coalesced.sent, coalesced.applied], [true, true, [true], [true, false, true]], "taps made while a request is out wait for it, and one already matching is not sent");

  const interleaved = pinStore();
  const first = interleaved.tap();
  mock.timers.tick(1000);
  const second = interleaved.tap();
  mock.timers.tick(2000);
  await flushSync();
  assert.deepEqual([interleaved.pinned, interleaved.server, interleaved.sent], [false, true, [true, false]], "the first answer is not applied over the newer unpin, which goes next");
  mock.timers.tick(500);
  const third = interleaved.tap();
  mock.timers.tick(2500);
  await flushSync();
  assert.deepEqual([interleaved.pinned, interleaved.server, interleaved.sent], [true, false, [true, false, true]], "a stale unpin answer is not applied over the last pin");
  mock.timers.tick(3000);
  await Promise.all([first, second, third]);
  assert.deepEqual([interleaved.pinned, interleaved.server, interleaved.applied, interleaved.failures], [true, true, [true, false, true], 0], "tap-tap-tap ends at the last intent with no server answer painted in between");

  const failingRun = pinStore(() => new Error("offline"));
  const runTaps = [failingRun.tap(), failingRun.tap(), failingRun.tap()];
  mock.timers.tick(3000);
  await Promise.all(runTaps);
  assert.deepEqual([failingRun.pinned, failingRun.failures], [false, 1], "a failed run of taps rolls back to the confirmed state with one toast");

  const refused = pinStore(() => false);
  const refusedPin = refused.tap();
  mock.timers.tick(3000);
  await refusedPin;
  assert.deepEqual([refused.pinned, refused.applied], [false, [true, false]], "the server's answer to the latest intent stands");

  const cleared = pinStore();
  const dropped = cleared.tap();
  cleared.writes.clear();
  mock.timers.tick(3000);
  await flushSync();
  assert.deepEqual([cleared.applied, cleared.writes.pending("space-pin:bot")], [[true], false], "an answer after sign out is ignored");
  void dropped;
} finally { mock.timers.reset(); }

let invalidationReadCount = 0;
let resolveHangingRead;
const invalidationClient = {
  user: {
    labels: {
      getResourceLabels: async () => {
        invalidationReadCount += 1;
        if (invalidationReadCount === 1) return { assignments: [{ labelSystemKey: "user:pinned" }] };
        if (invalidationReadCount === 2) return new Promise((resolve) => { resolveHangingRead = resolve; });
        return { assignments: [] };
      },
    },
  },
};
assert.equal(await getResourcePinState(invalidationClient, "session", "retry-1"), true);
const hangingRead = getResourcePinState(invalidationClient, "session", "retry-1", { force: true });
await new Promise((resolve) => setTimeout(resolve, 0));
invalidateResourcePinReads(invalidationClient, "session", ["retry-1"]);
assert.equal(await getResourcePinState(invalidationClient, "session", "retry-1"), false);
resolveHangingRead({ assignments: [{ labelSystemKey: "user:pinned" }] });
assert.equal(await hangingRead, true);
assert.equal(invalidationReadCount, 3);

const searchResult = (overrides = {}) => ({
  type: "chat",
  id: "session-1",
  spaceId: "space-1",
  sessionId: "session-1",
  title: "A remote Chat",
  excerpt: "A server-side match",
  hit: { turnId: "turn-1", sequence: 7, excerpt: "Matched prompt", highlights: [] },
  matchCount: 2,
  spaceName: "Research",
  spaceProfile: null,
  matchedField: "userText",
  href: "/spaces/space-1/sessions/session-1?turn=7",
  score: 0.4,
  textScore: 0.9,
  recencyScore: 0.2,
  typePriorityScore: 0.2,
  updatedAt: "2026-09-01T00:00:00.000Z",
  source: "remote",
  ...overrides,
});

assert.deepEqual(
  getComposerActionState({ text: "follow up", hasAttachment: false, disabled: false, sending: false, running: true, hasStopHandler: true }),
  { blocked: false, hasDraft: true, canSend: true, canStop: false, queues: true, glyph: "send" },
);
assert.deepEqual(
  getComposerActionState({ text: "", hasAttachment: false, disabled: false, sending: false, running: true, hasStopHandler: true }),
  { blocked: false, hasDraft: false, canSend: false, canStop: true, queues: false, glyph: "stop" },
);
assert.deepEqual(
  getComposerActionState({ text: "", hasAttachment: true, disabled: false, sending: false, running: true, hasStopHandler: true }),
  { blocked: false, hasDraft: true, canSend: true, canStop: false, queues: true, glyph: "send" },
);
assert.deepEqual(
  getComposerActionState({ text: "follow up", hasAttachment: false, disabled: false, sending: true, running: true, hasStopHandler: true }),
  { blocked: true, hasDraft: true, canSend: false, canStop: false, queues: false, glyph: "sending" },
);
assert.equal(getComposerActionState({ text: "hi", hasAttachment: false, disabled: false, sending: false, running: false, hasStopHandler: true }).queues, false, "an idle Chat sends instead of queueing");
assert.equal(getComposerActionState({ text: "", hasAttachment: false, disabled: false, sending: false, running: false, hasStopHandler: true, sendFeedback: "success" }).glyph, "sent");
assert.equal(getComposerActionState({ text: "", hasAttachment: false, disabled: false, sending: false, running: true, hasStopHandler: true, sendFeedback: "success" }).glyph, "stop", "a running turn shows stop over the sent check");
const composerLayoutInput = { text: "hello", measure: { inline: 30, wide: 30 }, lineHeight: 22, textPadding: COMPOSER_TEXT_PADDING, availableHeight: 800, expanded: false, wrapped: false };
assert.deepEqual(getComposerLayout({ ...composerLayoutInput, text: "" }), {
  expanded: false, twoRows: false, showExpandButton: false, height: 42, scrollEnabled: false,
});
assert.deepEqual(getComposerLayout(composerLayoutInput), {
  expanded: false, twoRows: false, showExpandButton: false, height: 42, scrollEnabled: false,
});
assert.equal(getComposerLayout({ ...composerLayoutInput, text: "hello\n" }).showExpandButton, true, "explicit newline is expandable before native measurement");
assert.deepEqual(getComposerLayout({ ...composerLayoutInput, measure: { inline: 64, wide: 64 } }), {
  expanded: false, twoRows: true, showExpandButton: true, height: 64, scrollEnabled: false,
}, "soft-wrapped text grows and exposes expansion, in whole lines (2 × 22 + 20)");
// The default cap is 120 pt: 4 whole lines (4 × 22 + 20 = 108) plus the padding. A draft that fills them scrolls past them.
assert.deepEqual(getComposerLayout({ ...composerLayoutInput, measure: { inline: 600, wide: 600 } }), {
  expanded: false, twoRows: true, showExpandButton: true, height: 108, scrollEnabled: true,
});
assert.equal(getComposerLayout({ ...composerLayoutInput, measure: { inline: 108, wide: 108 } }).scrollEnabled, false, "four lines that fill the cap do not scroll");
assert.equal(getComposerLayout({ ...composerLayoutInput, measure: { inline: 130, wide: 130 } }).scrollEnabled, true, "a fifth line, one whole line past the cap, scrolls: it is reachable, not clipped away");
assert.deepEqual(getComposerLayout({ ...composerLayoutInput, measure: { inline: 600, wide: 600 }, expanded: true }), {
  expanded: true, twoRows: true, showExpandButton: true, height: 306, scrollEnabled: true,
});
assert.equal(getComposerLayout({ ...composerLayoutInput, measure: { inline: 66, wide: 66 }, expanded: true }).height, 306, "an expanded editor keeps its height even when the content fits, in whole lines (13 at 22 pt: 13 × 22 + 20)");
assert.equal(getComposerLayout({ ...composerLayoutInput, measure: { inline: 66, wide: 66 }, expanded: true }).scrollEnabled, true, "an expanded editor stays scrollable because the estimate may undershoot real wraps");
assert.equal(getComposerLayout({ ...composerLayoutInput, expanded: true }).showExpandButton, true, "collapse remains available after deleting back to one line");
// A wrapped draft keeps its two rows: the full-width row measures shorter, which would flip a one-row draft back and forth.
assert.equal(getComposerLayout({ ...composerLayoutInput, wrapped: true }).showExpandButton, true, "a wrapped draft stays in two rows while its text is kept");
assert.equal(getComposerLayout({ ...composerLayoutInput, wrapped: true, text: "" }).showExpandButton, false, "clearing the draft returns to one row");
assert.deepEqual(getComposerLayout({ ...composerLayoutInput, text: "", measure: { inline: 30, wide: 30 }, expanded: true }), {
  expanded: false, twoRows: false, showExpandButton: false, height: 42, scrollEnabled: false,
}, "clearing or sending lays the empty field out from the placeholder, not the stale text measurement");
assert.equal(getComposerLayout({ ...composerLayoutInput, availableHeight: 400, expanded: true }).height, 174, "expanded input leaves room above the keyboard, in whole lines (7 × 22 + 20)");
// The 45% cap (a tablet pane, or a short window) is rounded too: a line that does not fit is never cut through.
for (const availableHeight of [500, 777, 1100]) {
  const expandedHeight = getComposerLayout({ ...composerLayoutInput, availableHeight, measure: { inline: 900, wide: 900 }, expanded: true }).height;
  assert.equal((expandedHeight - COMPOSER_TEXT_PADDING) % 22, 0, `the expanded cap at ${availableHeight} pt is whole lines`);
  const collapsedHeight = getComposerLayout({ ...composerLayoutInput, availableHeight, measure: { inline: 900, wide: 900 } }).height;
  assert.equal((collapsedHeight - COMPOSER_TEXT_PADDING) % 22, 0, `the collapsed cap at ${availableHeight} pt is whole lines`);
}
// The two-row field is whole lines and nothing else: a measurement that runs part of a line past the lines shows only the lines, at any text size.
assert.equal(getComposerLayout({ ...composerLayoutInput, measure: { inline: 80, wide: 80 } }).height, 64, "a measurement 16 pt past two lines shows two whole lines and clips the third");
assert.equal(getComposerLayout({ ...composerLayoutInput, availableHeight: 180, measure: { inline: 600, wide: 600 } }).height, 64, "short viewports constrain the default input to whole lines");
assert.equal(getComposerLayout({ ...composerLayoutInput, lineHeight: 44, textPadding: 40, measure: { inline: 52, wide: 52 } }).showExpandButton, false, "a large-font single line is not mistaken for multiline");
assert.equal(getComposerLayout({ ...composerLayoutInput, lineHeight: 44, textPadding: 40, measure: { inline: 120, wide: 120 } }).showExpandButton, true);
assert.equal(getComposerLayout({ ...composerLayoutInput, lineHeight: 44, textPadding: 40, measure: { inline: 84, wide: 84 } }).height, 84);
assert.equal(getComposerLayout({ ...composerLayoutInput, lineHeight: 44, textPadding: 40, measure: { inline: 0, wide: 0 } }).height, 84, "a large-font field is never shorter than one line and its padding");
// A dictation final can land after the mic already stopped, so auto-expansion keys off the
// JS-driven append (no onChangeText round-trip), not off active recording.
const autoExpandInput = { value: "hello", expanded: false, scrollEnabled: true, lastUserText: "hello", autoExpandedFor: null };
assert.equal(shouldAutoExpandComposer(autoExpandInput), false, "user-typed text never auto-expands");
assert.equal(shouldAutoExpandComposer({ ...autoExpandInput, value: "a very long dictation transcript" }), true, "a JS-appended overflowing transcript expands even after the mic stopped");
assert.equal(shouldAutoExpandComposer({ ...autoExpandInput, value: "a very long dictation transcript", scrollEnabled: false }), false, "a short append that fits the collapsed box stays collapsed");
assert.equal(shouldAutoExpandComposer({ ...autoExpandInput, value: "a very long dictation transcript", autoExpandedFor: "a very long dictation transcript" }), false, "the append expands once so a manual collapse sticks while the transcript is reviewed");
assert.equal(shouldAutoExpandComposer({ ...autoExpandInput, value: "first sentence. a longer final sentence.", lastUserText: "first sentence.", autoExpandedFor: "first sentence." }), true, "the next dictation final re-arms the expansion");
assert.equal(shouldAutoExpandComposer({ ...autoExpandInput, value: "a very long dictation transcript", expanded: true }), false, "an already-expanded editor needs no expansion");
// Android's stale-watcher deadlock: a JS-driven final leaves the native measurement stale, so
// the text-derived estimate must expose the overflow and raise the collapsed height on its own.
const lineHeight = 22;
assert.equal(estimateComposerContentHeight("", lineHeight, COMPOSER_TEXT_PADDING), 0, "empty text measures nothing");
assert.equal(estimateComposerContentHeight("word ".repeat(45), lineHeight, COMPOSER_TEXT_PADDING), 8 * lineHeight + COMPOSER_TEXT_PADDING, "the estimate wraps long prose into multiple lines");
assert.equal(estimateComposerContentHeight("这是一段比较长的中文语音转写内容，".repeat(6), lineHeight, COMPOSER_TEXT_PADDING), 7 * lineHeight + COMPOSER_TEXT_PADDING, "CJK glyphs count double so Chinese lines are not under-counted");
assert.equal(estimateComposerContentHeight("a\nb\nc", lineHeight, COMPOSER_TEXT_PADDING), 3 * lineHeight + COMPOSER_TEXT_PADDING, "explicit newlines each take a line");
assert.equal(estimateComposerContentHeight("a short dictation transcript", lineHeight, COMPOSER_TEXT_PADDING), lineHeight + COMPOSER_TEXT_PADDING, "a short append still estimates one line");
assert.equal(estimateComposerContentHeight("word ".repeat(45), lineHeight, 2 * COMPOSER_TEXT_PADDING), 8 * lineHeight + 2 * COMPOSER_TEXT_PADDING, "the estimate takes the scaled padding, so large text keeps its margin");
const overflowInput = { text: "word ".repeat(45), lineHeight, textPadding: COMPOSER_TEXT_PADDING, availableHeight: 800, expanded: false, wrapped: false };
const overflowHeight = Math.max(30, estimateComposerContentHeight("word ".repeat(45), lineHeight, COMPOSER_TEXT_PADDING));
assert.equal(getComposerLayout({ ...overflowInput, measure: { inline: overflowHeight, wide: overflowHeight } }).scrollEnabled, true, "the estimate alone unsticks the overflow signal when the native measurement is stale");
assert.equal(getComposerLayout({ ...overflowInput, measure: { inline: overflowHeight, wide: overflowHeight } }).height, 108, "the estimated overflow still respects the collapsed height cap, in whole lines");
{
  const sizes = [{ fontSize: 15, lineHeight: 21 }, { fontSize: 20, lineHeight: 28 }];
  const { runs, stride, lines } = previewLayout(previewWords("On the road", false), [24, 32, 44], 6, 96, sizes);
  assert.deepEqual(lines, [1, 2]);
  assert.deepEqual(runs.map((run) => run.text), ["On the", "road"]);
  const position = (progress, copy = 0) => previewPosition(runs[1].offsets, stride, progress, copy);
  assert.deepEqual(position(0), { x: 51, line: 0 });
  assert.deepEqual(position(1), { x: 0, line: 1 });
  assert.ok(position(0.75).x > 96 && position(0.75, 1).x < 0, "the word crosses opposite edges, never diagonally through the paragraph");
  assert.equal(position(0.75, 1).line, position(0.75).line + 1, "the incoming text must not cover the beginning of its outgoing line");
  assert.equal(position(0.75).x - position(0.75, 1).x, stride);
  assert.ok(position(0.5).x < position(0.75).x, "shrinking retraces the same path");
  assert.deepEqual(previewWords("行舟，入夜。", true), ["行", "舟，", "入", "夜。"]);

  // Only the style worklet's own captured inputs wake the native mapper between React renders.
  const run = loadChromeComponent("../src/components/TextSizePreview.tsx", "MovingRun", { memo: (render) => render });
  const { transformSync } = createRequire(import.meta.url)("@babel/core");
  const { code } = transformSync(run.toString(), {
    filename: "src/components/TextSizePreview.tsx", plugins: ["react-native-worklets/plugin"], configFile: false, babelrc: false,
  });
  let frame = 0;
  const progress = { get: () => frame };
  const subscribers = [];
  const scope = {
    React: chromeScope.React, Animated: { Text: "Text" }, PREVIEW_EDGE, previewPosition,
    useAnimatedStyle(update) { if (update.__closure.includes(progress)) subscribers.push(update); },
  };
  const render = new Function(...Object.keys(scope), `${code}\nreturn MovingRun;`)(...Object.values(scope));
  render({ ...runs[1], sizes, stride, progress, fontScale: 1 });
  assert.equal(subscribers.length, 2, "both edge copies must subscribe to animation frames");
  for (const p of [0, 0.25, 0.75, 0.5, 1]) {
    frame = p;
    for (const [copy, style] of subscribers.entries()) {
      const { x, line } = position(p, copy);
      const { translateX, translateY } = Object.assign({}, ...style().transform);
      assert.equal(translateX, x + PREVIEW_EDGE);
      assert.equal(translateY, line * (21 + 7 * p));
    }
  }
}

// The capsule: one row is 48 pt, and a corner is half the shorter of the capsule and the 24 pt corner.
assert.equal(COMPOSER_ONE_ROW_HEIGHT, 48);
assert.equal(COMPOSER_CONTROL_ROW_HEIGHT, 44);
assert.equal(COMPOSER_CONTROL_SIZE, 36);
assert.equal(composerCapsuleRadius(48), 24, "the one-row capsule is fully round");
assert.equal(composerCapsuleRadius(30), 15, "a shorter capsule keeps its ends fully round");
assert.equal(composerCapsuleRadius(120), 24, "a two-row capsule keeps the 24 pt corner");
assert.equal(composerFieldPaddingX(false, 1), 8, "one row: the text sits 12 pt from the controls, 4 pt of which is the row gap");
assert.equal(composerFieldPaddingX(true, 1), 10, "two rows: the text sits 14 pt from the edge, 4 pt of which is the capsule's inset");
assert.equal(composerFieldPaddingX(false, 2), 20, "the one-row gap scales with Dynamic Type");
assert.equal(composerFieldPaddingX(true, 2), 10, "two rows keep the 14 pt text inset at any Dynamic Type size, so the wrapped text keeps full width");
// Two widths: the inline row decides the wrap (its controls keep their width, so it holds fewer columns as the glyphs
// grow), and the full two-row line sizes the field (about twice the columns). At the default size the wrap is unchanged.
const fitMeasure = (text, fontScale) => {
  const lineHeight = 22 * fontScale;
  const textPadding = COMPOSER_TEXT_PADDING * fontScale;
  return {
    inline: estimateComposerContentHeight(text, lineHeight, textPadding, composerColumnsPerLine(fontScale)),
    wide: estimateComposerContentHeight(text, lineHeight, textPadding, composerColumnsPerLine(fontScale, true)),
  };
};
assert.equal(composerColumnsPerLine(1), 30, "the default inline row holds the calibrated 30 columns");
assert.equal(composerColumnsPerLine(2), 15, "a text size twice as large holds half the inline columns");
assert.equal(composerColumnsPerLine(2, true), 30, "the full two-row line holds twice the inline columns, at any size");
assert.equal(getComposerLayout({ ...composerLayoutInput, text: "Looks good, send it", measure: fitMeasure("Looks good, send it", 1) }).twoRows, false, "the default draft stays on one row");
assert.equal(getComposerLayout({ ...composerLayoutInput, text: "", measure: fitMeasure("Message the Agent", 1) }).twoRows, false, "the default placeholder stays on one row");
const longDraft = "word ".repeat(51);
assert.equal(getComposerLayout({ ...composerLayoutInput, text: longDraft, measure: fitMeasure(longDraft, 1) }).height, 108, "the default long draft shows four whole lines");
// A value set from JS (a restored draft, a dictation final) never reports a native content size, so its text layout is the measure.
const jsDraft = "word ".repeat(20).trim();
const jsDraftEstimate = fitMeasure(jsDraft, 1);
assert.equal(getComposerLayout({ ...composerLayoutInput, text: jsDraft, measure: jsDraftEstimate }).height, 64, "the estimate counts two wide lines for the JS-set draft");
const jsDraftLaidOut = composerTextMeasure({ typed: false, ios: true, nativeHeight: 0, layoutHeight: 3 * 22 + 20, estimate: jsDraftEstimate });
assert.equal(getComposerLayout({ ...composerLayoutInput, text: jsDraft, measure: jsDraftLaidOut }).height, 86, "a JS-set draft shows the three lines its text layout measured, not the two the estimate counts");
assert.deepEqual(composerTextMeasure({ typed: false, ios: true, nativeHeight: 0, layoutHeight: null, estimate: jsDraftEstimate }), jsDraftEstimate, "before its first layout report a JS-set draft is the estimate");
assert.deepEqual(composerTextMeasure({ typed: true, ios: false, nativeHeight: 40, layoutHeight: 86, estimate: jsDraftEstimate }), { inline: 40, wide: 40 }, "Android typing keeps its native measurement");
for (const lines of [2, 3, 4, 5]) {
  const measure = composerTextMeasure({ typed: true, ios: true, nativeHeight: 42, layoutHeight: lines * 22 + 20, estimate: jsDraftEstimate });
  const layout = getComposerLayout({ ...composerLayoutInput, text: "字".repeat(30), wrapped: lines > 2, measure });
  assert.deepEqual([layout.twoRows, layout.height, layout.scrollEnabled], [true, Math.min(lines, 4) * 22 + 20, lines > 4], `iOS typing at ${lines} soft-wrapped lines with a stale one-line input frame`);
}
assert.equal(getComposerLayout({ ...composerLayoutInput, text: jsDraft, measure: composerTextMeasure({ typed: false, ios: true, nativeHeight: 0, layoutHeight: 5 * 22 + 20, estimate: jsDraftEstimate }) }).scrollEnabled, true, "a laid-out draft one line past the collapsed cap scrolls to its end");
const largeMetrics = { lineHeight: 44, textPadding: 40 };
const largeDraft = (text) => ({ ...composerLayoutInput, ...largeMetrics, text, measure: fitMeasure(text, 2) });
assert.deepEqual(getComposerLayout(largeDraft("Looks good, send it")), {
  expanded: false, twoRows: true, showExpandButton: true, height: 84, scrollEnabled: false,
}, "a large-text draft that does not fit the inline row wraps, and its full-width line is one line");
assert.equal(getComposerLayout(largeDraft("Looks good,")).twoRows, false, "a large-text draft that fits the inline row stays on one row");
assert.deepEqual(getComposerLayout({ ...composerLayoutInput, ...largeMetrics, text: "", measure: fitMeasure("Message the Agent", 2) }), {
  expanded: false, twoRows: true, showExpandButton: false, height: 84, scrollEnabled: false,
}, "a large-text placeholder that does not fit the inline row wraps, with no expand control on an empty field");
assert.equal(getComposerLayout(largeDraft(longDraft)).height, 172, "a large-text draft shows three whole lines");
assert.equal(getComposerLayout(largeDraft(longDraft)).scrollEnabled, true, "a large-text draft scrolls past its whole lines");
assert.equal(getComposerLayout({ ...largeDraft(longDraft), measure: { inline: 150, wide: 150 } }).height, 128, "at a large text size the field clips to whole lines: 2 × 44 + 40");
// The chrome: 8 pt above the capsule, and a bottom gap that matches the floating tab bar.
assert.equal(COMPOSER_CHROME_HEIGHT, 56);
assert.equal(collapsedComposerHeight(34, true), 76, "iOS: the bar's 20 pt bottom gap under a 34 pt home-indicator inset");
assert.equal(collapsedComposerHeight(0, true), 72, "iOS: the bar's 16 pt minimum gap without an inset");
assert.equal(collapsedComposerHeight(34, false), 78, "Android: the bar's 22 pt gap with gesture navigation");
assert.equal(collapsedComposerHeight(-1, true), 72, "a negative inset does not shrink the gap");
assert.equal(keyboardOverlap({ screenY: 620, height: 336 }, 956), 336, "a docked keyboard covers its own height");
assert.equal(keyboardOverlap({ screenY: 0, height: 0 }, 956), 0, "the iOS resume frame must not cover the whole screen");
assert.equal(keyboardOverlap({ screenY: 0, height: 956 }, 956), 0, "a zero-origin frame is never a docked keyboard");
assert.equal(isUsableKeyboardFrame({ screenY: 0, height: 336 }), false);
assert.equal(isUsableKeyboardFrame(undefined), false);
assert.equal(keyboardOverlap({ screenY: 900, height: 336 }, 956), 56, "overlap stops at the window edge");
const composerMenuInput = { anchor: { x: 20, y: 740, width: 44, height: 44 }, windowWidth: 390, windowHeight: 844, topInset: 47, bottomInset: 34, keyboardTop: null, preferredWidth: 360 };
assert.deepEqual(getComposerMenuLayout(composerMenuInput), { left: 18, bottom: 60, width: 360, maxHeight: 480 }, "the menu covers the button that opened it, growing up from its bottom edge");
assert.equal(getComposerMenuLayout({ ...composerMenuInput, preferredWidth: 240 }).width, 240, "attachments use a compact menu");
assert.equal(getComposerMenuLayout({ ...composerMenuInput, windowWidth: 320 }).width, 296, "menu fits narrow screens");
assert.equal(getComposerMenuLayout({ ...composerMenuInput, anchor: { ...composerMenuInput.anchor, x: 300 } }).left, 18, "menu stays inside the right edge");
const iosKeyboardMenu = getComposerMenuLayout({ ...composerMenuInput, keyboardTop: 500, bottomInset: 0 });
assert.deepEqual(iosKeyboardMenu, { left: 18, bottom: 344, width: 360, maxHeight: 441 }, "iOS menu clears the keyboard without resizing the modal window");
const androidKeyboardMenu = getComposerMenuLayout({ ...composerMenuInput, windowHeight: 500, keyboardTop: 500, bottomInset: 0 });
assert.deepEqual(androidKeyboardMenu, { left: 18, bottom: 12, width: 360, maxHeight: 429 }, "Android uses the resized modal height without double-subtracting the keyboard");
const tallDraftMenu = getComposerMenuLayout({ ...composerMenuInput, anchor: { ...composerMenuInput.anchor, y: 280 }, windowHeight: 400, keyboardTop: 400, bottomInset: 0 });
assert.equal(tallDraftMenu.maxHeight, 265, "a tall draft constrains the menu above its button");
assert.ok(400 - tallDraftMenu.bottom - tallDraftMenu.maxHeight >= composerMenuInput.topInset + 12);
assert.equal(nextChatTailFollowing({ currentlyFollowing: true, distanceToBottom: 420, userInteracting: false, pendingTarget: false }), true);
assert.equal(nextChatTailFollowing({ currentlyFollowing: false, distanceToBottom: 420, userInteracting: false, pendingTarget: false }), false);
assert.equal(nextChatTailFollowing({ currentlyFollowing: true, distanceToBottom: 420, userInteracting: true, pendingTarget: false }), false);
assert.equal(nextChatTailFollowing({ currentlyFollowing: false, distanceToBottom: 20, userInteracting: true, pendingTarget: false }), true);
assert.equal(nextChatTailFollowing({ currentlyFollowing: true, distanceToBottom: 20, userInteracting: false, pendingTarget: true }), false);
assert.equal(nextChatTailFollowing({ currentlyFollowing: false, distanceToBottom: 20, userInteracting: false, pendingTarget: true }), false);
assert.equal(nextChatTailFollowing({ currentlyFollowing: true, distanceToBottom: 0, userInteracting: false, pendingTarget: false, detached: true }), false, "the end of a window paged away from the tail is not the tail; following it chained every newer page in");
// Growth (or an animated programmatic pin) must not read as the user scrolling away.
assert.equal(chatTailScrolledAway({ dragging: false, momentum: false, contentGrew: false, offsetDelta: 0 }), false);
assert.equal(chatTailScrolledAway({ dragging: true, momentum: false, contentGrew: false, offsetDelta: -40 }), true);
assert.equal(chatTailScrolledAway({ dragging: false, momentum: true, contentGrew: false, offsetDelta: -40 }), true);
assert.equal(chatTailScrolledAway({ dragging: false, momentum: true, contentGrew: true, offsetDelta: -40 }), false, "a streamed burst keeps the tail");
assert.equal(chatTailScrolledAway({ dragging: true, momentum: true, contentGrew: true, offsetDelta: -40 }), false, "growth under the finger still keeps the tail");
assert.equal(chatTailScrolledAway({ dragging: false, momentum: true, contentGrew: false, offsetDelta: 80 }), false, "the animated pin catching up is not a scroll-away");
assert.equal(chatTailScrolledAway({ dragging: true, momentum: true, contentGrew: false, offsetDelta: 80 }), false, "a programmatic pin must not look like a drag-away");
assert.equal(chatTailScrolledAway({ dragging: true, momentum: false, contentGrew: false, offsetDelta: 0 }), false, "holding still at the tail is not leaving");
assert.equal(chatFollowPinAnimated(0), true);
assert.equal(chatFollowPinAnimated(CHAT_FOLLOW_TAIL_ANIMATE_THRESHOLD), true);
assert.equal(chatFollowPinAnimated(CHAT_FOLLOW_TAIL_ANIMATE_THRESHOLD + 1), false, "a burst larger than the pin window snaps instead of chasing");
assert.equal(chatFollowPinAnimated(CHAT_FOLLOW_TAIL_ANIMATE_THRESHOLD, false), false, "stay snapped until back on the tail");
assert.equal(chatFollowPinAnimated(CHAT_TAIL_THRESHOLD, false), true);
assert.equal(chatFollowPinAnimated(CHAT_TAIL_THRESHOLD + 1, false), false);
assert.equal(chatTailStalled(0, true), false, "on the tail with a frozen pin is fine");
assert.equal(chatTailStalled(CHAT_FOLLOW_TAIL_ANIMATE_THRESHOLD, true), false, "a gap inside the pin window still animates");
assert.equal(chatTailStalled(CHAT_FOLLOW_TAIL_ANIMATE_THRESHOLD + 1, true), true, "a frozen pin with an outgrown gap must recover");
assert.equal(chatTailStalled(CHAT_FOLLOW_TAIL_ANIMATE_THRESHOLD + 1, false), false, "a moving pin is catching up, not stalled");
const displacedReset = { dragging: false, momentum: false, contentGrew: false, offsetDelta: -8844, distanceToLatest: 8844 };
assert.equal(chatTailDisplaced(displacedReset), true, "a list reset to the oldest row while following must re-pin the tail");
assert.equal(chatTailDisplaced({ ...displacedReset, dragging: true }), false, "a user drag toward older messages is a scroll-away");
assert.equal(chatTailDisplaced({ ...displacedReset, offsetDelta: 40 }), false, "a pin catching up toward the tail is not displaced");
const grownShortChat = { offsetY: 0, distanceToLatest: 1114, following: true, dragging: false, momentum: false };
assert.equal(chatTimelineSettledOffset(grownShortChat), 1114, "a short chat that grew past the viewport is on its pinned tail, not at the top the pull may claim");
assert.equal(chatTimelineSettledOffset({ ...grownShortChat, distanceToLatest: 0 }), 0, "a chat that fits the viewport stays at the top for an explicit pull");
assert.deepEqual(chatMaintainScrollAtEnd(true), { animated: true }, "sending must not disable the moving tail");
assert.deepEqual(chatMaintainScrollAtEnd(true, false), { animated: false }, "first-row measurement and reduced motion must not animate the pin");
assert.equal(chatMaintainScrollAtEnd(false), false);
const sendRect = { x: 10, y: 20, width: 100, height: 40 };
assert.deepEqual(interpolateSendBubbleRect(sendRect, { x: 110, y: 220, width: 180, height: 60 }, 0.5), { x: 60, y: 120, width: 140, height: 50 });
{
  let measured;
  measureSendBubbleSource({ measureInWindow: (callback) => callback(20, 30, 100, 40) }, { measureInWindow: (callback) => callback(5, 10, 300, 500) }, 6, (source) => { measured = source; });
  assert.deepEqual(measured, { x: 15, y: 20, width: 100, height: 40, scrollY: 6 }, "a synchronous measurement is ready before the send inserts its bubble");
  measureSendBubbleSource({ measureInWindow: (callback) => callback(0, 0, 0, 0) }, { measureInWindow: (callback) => callback(5, 10, 300, 500) }, 0, (source) => { measured = source; });
  assert.equal(measured, null, "a source with no size is not a place to fly from");
}
{
  // The flight binds to its own message and starts only before that bubble's first frame.
  const message = { id: "local-a", sessionId: "session", role: "user", meta: { clientMessageId: "a" } };
  const source = { x: 1, y: 2, width: 3, height: 4, scrollY: 0 };
  const run = (steps) => {
    const started = [];
    const flight = createSendFlight((sent, from) => started.push([sent.meta.clientMessageId, from]));
    for (const step of steps) step(flight);
    return started;
  };
  assert.deepEqual(run([(f) => f.measured(source), (f) => f.inserted(message)]), [["a", source]], "measured before the insert: the bubble flies from the first frame");
  assert.deepEqual(run([(f) => f.inserted(message), (f) => f.measured(source)]), [["a", source]], "measured after the insert but before its frame: still one flight");
  assert.deepEqual(run([(f) => f.inserted(message), (f) => f.expire(), (f) => f.measured(source)]), [], "measured after the bubble was shown: no hide-and-fly, the bubble stays");
  assert.deepEqual(run([(f) => f.measured(null), (f) => f.inserted(message)]), [], "an invalid source skips the flight");
  assert.deepEqual(run([(f) => f.measured(source), (f) => f.inserted(message), (f) => f.measured(source)]), [["a", source]], "a flight starts once");
}
const sentMessage = { id: "local", sessionId: "session", role: "user", meta: { clientMessageId: "same" } };
assert.equal(isSendBubbleMessage({ ...sentMessage, id: "server", meta: { clientMessageId: "same" } }, sentMessage), true);
assert.equal(isSendBubbleMessage({ ...sentMessage, id: "server", sessionId: "created" }, { ...sentMessage, sessionId: "" }), true, "a new Chat's first bubble stays the same flight when the created Chat's Turn takes its place");
assert.ok(motion.sendBubble.duration < 500, "send bubble handoff stays within a short interaction window");
const renderSendOverlay = loadChromeComponent("../src/components/SendBubbleOverlay.tsx", "SendBubbleOverlay", {
  ...chromeScope,
  useAppTheme: () => ({ radius: { md: 20 }, colors: {} }),
  Animated: { View: "AnimatedView" }, MessageBubble: "MessageBubble", QueuedFollowupRow: "QueuedFollowupRow", AttachmentChip: "AttachmentChip",
  useAnimatedRef: () => ({ current: null }), useSharedValue: (value) => ({ get: () => value }),
  useEffect: () => {}, useFrameCallback: () => {}, useAnimatedStyle: (callback) => callback(),
  interpolateSendBubbleRect, getBubbleMaxWidth, interpolate: () => 0, interpolateColor: () => "color", Extrapolation: { CLAMP: "clamp" },
});
for (const destination of ["bubble", "queue"]) {
  for (const attachments of [[], [{ uri: "file:///photo.png", name: "photo.png", mimeType: "image/png", size: 20 }], [{ uri: "file:///file.pdf", name: "file.pdf", mimeType: "application/pdf", size: 30 }]]) {
    const overlay = renderSendOverlay({
      transition: { message: sentMessage, text: attachments.length ? "" : "Hello", attachments, source: { ...sendRect, scrollY: 0 }, destination },
      message: sentMessage, queueItem: destination === "queue" ? { preview: "Queued", turn: null } : null,
      rootRef: {}, targetRef: {}, availableWidth: 390, spaceId: "space", onComplete: () => {},
    });
    const nodes = chromeNodes(overlay);
    assert.equal(nodes.filter((node) => node.type === "MessageBubble").length, destination === "bubble" ? 1 : 0, "queue animations must never render a bubble copy");
    assert.equal(nodes.filter((node) => node.type === "QueuedFollowupRow").length, destination === "queue" ? 1 : 0);
    assert.equal(nodes.filter((node) => node.type === "AttachmentChip").length, attachments.length, "attachment sources keep their visible file/image previews");
  }
}
// An unmounted destination row makes Reanimated's measure throw. Worklets does not catch an
// exception raised inside a UI-thread frame callback, so a throw here would abort the process
// (the 2.2.12 send-bubble crash): an unmeasurable view must read as not ready instead.
const measureView = loadChromeComponent("../src/components/SendBubbleOverlay.tsx", "measureView", {
  ...chromeScope,
  measure: () => { throw new Error("Value is null, expected an Object"); },
});
assert.equal(measureView({}), null, "an unattached destination ref is not ready, not fatal");
const measuredRect = { x: 1, y: 2, width: 3, height: 4, pageX: 5, pageY: 6 };
const measureMountedView = loadChromeComponent("../src/components/SendBubbleOverlay.tsx", "measureView", { ...chromeScope, measure: () => measuredRect });
assert.deepEqual(measureMountedView({}), measuredRect, "a mounted view still reports its measurement");
assert.ok(CHAT_FOLLOW_TAIL_MAINTAIN_THRESHOLD >= 1, "a streamed card can grow more than 10% of the screen in one layout");
assert.ok(CHAT_FOLLOW_TAIL_ANIMATE_THRESHOLD > CHAT_TAIL_THRESHOLD, "the smooth pin has room to catch a few lines before snapping");
const chatSource = readFileSync(new URL("../app/chat/[sessionId].tsx", import.meta.url), "utf8");
assert.match(chatSource, /abortSession\(bot && botWork \? botWork\.id : sessionId/, "Stop on a Bot's page ends the Chat the Bot works in");
assert.match(chatSource, /bot \? botWorking : running/, "the Bot's Stop button follows its working Chat");
assert.ok(chatSource.includes("offsetDelta"), "the pin catching up is distinguished from scrolling toward older messages");
assert.ok(chatSource.includes("chatTailStalled"), "content growth must run the stall fallback so an opened-while-streaming chat recovers without a manual nudge");
assert.ok(chatSource.includes("chatTailDisplaced"), "a non-user scroll away from a followed tail must re-pin instead of hiding the jump-to-latest control");
assert.ok(chatSource.includes("chatFollowPinAnimated"), "a burst larger than the pin window must snap");
const runningRowMessages = [
  { id: "user-a", role: "user", meta: { turnId: "turn-a", turnSequence: 1 } },
  { id: "queued-b", role: "user", meta: { optimistic: true, turnSequence: 2 } },
];
assert.equal(liveReplyAnchor(runningRowMessages, "turn-a"), "user-a", "a queued send must not take ownership of the running turn's reply");
assert.equal(liveReplyAnchor(runningRowMessages, null), "queued-b", "a send without a turn id follows its optimistic user row");
assert.equal(liveReplyAnchor([], "turn-a"), null);
assert.equal(liveReplyAnchor(runningRowMessages, "not-yet-loaded", false), "queued-b", "unloaded history retains the live reply at the loaded tail");
assert.equal(liveReplyAnchor(runningRowMessages, "not-yet-loaded", true), null, "a window paged away from the tail does not show the tail's running reply under its last Turn");

// The native timeline splits a message's attachments into rows that still belong to it.
const timelineScope = { messageRowKey, turnSequenceForMessage, turnCompactionCount };
const timelineRows = loadChromeComponent("../src/data/chat-timeline-rows.ts", "timelineRows", timelineScope);
const visibleTimelineMessages = loadChromeComponent("../src/data/chat-timeline-rows.ts", "visibleTimelineMessages", timelineScope);
const timelineTargetKey = loadChromeComponent("../src/data/chat-timeline-rows.ts", "timelineTargetKey", timelineScope);
const forwardedTurn = { id: "turn-a", sequence: 1, status: "running", meta: {} };
const timelineMessages = [
  { id: "user-a", role: "user", meta: { turnId: "turn-a", turnSequence: 1 } },
  { id: "reply-a", role: "assistant", meta: { turnId: "turn-a", turnSequence: 1 } },
];
const timelineInput = { messages: timelineMessages, turnsBySequence: new Map([[1, [forwardedTurn]]]), forkSequence: 1, replyAnchor: "user-a", streamTurnId: "turn-a", isActiveTurn: () => true, hasMoreOlder: true, hasMoreNewer: false };
const builtRows = timelineRows(timelineInput);
assert.deepEqual(builtRows.map((row) => row.key), ["older", "from:1:user", "1:user", "process:turn-a", "to:turn-a", "live", "1:assistant", "fork"], "a turn's rows follow its user message, the live reply sits under its steps, and the fork boundary closes the turn");
assert.equal(builtRows.find((row) => row.kind === "live").processInRow, true, "the streaming turn's steps render in their own row, not twice");
assert.equal(builtRows.find((row) => row.kind === "process").live, true);
assert.equal(timelineTargetKey(builtRows, "1:user"), "from:1:user", "a turn jump lands on the first row of the message, above its sent-from link");
assert.deepEqual(visibleTimelineMessages(builtRows, ["live", "process:turn-a", "1:assistant"]).map((item) => item.key), ["1:user", "1:assistant"], "visible attachment rows report their message once, in order");
assert.deepEqual(timelineRows({ ...timelineInput, messages: [], replyAnchor: null }).map((row) => row.key), ["older", "live"], "an empty Chat still has a live row for its first reply");
assert.ok(!timelineRows({ ...timelineInput, hasMoreNewer: true }).some((row) => row.key === "live" && row.owner === null), "a detached window does not append an ownerless live row");

// Gallery thumbnails: CDN variant with the original as fallback, data: URIs as is, and on Android a glyph the image covers until it fails.
for (const OS of ["android", "ios"]) {
  const pressable = loadChromeComponent("../src/components/timeline/nodes.ts", "pressable", {});
  const gallery = loadChromeComponent("../src/components/timeline/nodes.ts", "gallery", { pressable, GALLERY_THUMB_RADIUS: 12, Platform: { OS }, PixelRatio: { get: () => 3 }, color: (value) => value, icon: (name) => ({ type: "vector", name }), imageThumbnailUrl: (uri) => uri.startsWith("https:") ? `${uri}?variant` : uri });
  const uris = ["https://cdn.example/a.png", "data:image/png;base64,AAAA"];
  const frame = gallery({ width: 375, t: (key) => key, theme: { colors: { surfaceRaised: "raised", textMuted: "muted" } } }, uris, 300);
  assert.equal(frame.style.overflow, "hidden", "a multi-image strip sits in a clipping frame, so scrolled thumbnails stay inside the bubble");
  const strip = frame.children[0];
  assert.equal(strip.type, "scroll");
  assert.equal(strip.style.height, undefined, "a multi-image strip takes its height from its content, so Android measures and lays it out");
  const thumbs = strip.children;
  assert.deepEqual(thumbs.map((thumb) => [thumb.action, thumb.payload.index]), [["openImage", 0], ["openImage", 1]], "every thumbnail opens the viewer at its own image");
  const images = thumbs.map((thumb) => thumb.children.at(-1));
  assert.deepEqual(images.map((image) => [image.type, image.uri, image.fallbackUri]), [["image", "https://cdn.example/a.png?variant", uris[0]], ["image", uris[1], uris[1]]]);
  assert.equal(thumbs[0].children.length, OS === "android" ? 2 : 1, "only Android draws the failure glyph, under the image");
}

// Row delivery: a rejected setRows (the view tag not resolvable yet) resends every row until one lands, with nothing else changing.
{
  const timelineSource = ts.createSourceFile("timeline.tsx", readFileSync(new URL("../src/components/timeline/NativeChatTimeline.tsx", import.meta.url), "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let deliverySource;
  (function find(node) {
    if (ts.isCallExpression(node) && node.expression.getText(timelineSource) === "useEffect" && node.arguments[1]?.getText(timelineSource) === "[specs, resend]") deliverySource = node.arguments[0].getText(timelineSource);
    ts.forEachChild(node, find);
  })(timelineSource);
  assert.ok(deliverySource, "the row delivery effect retries on its own resend counter");
  const calls = [];
  let failures = 9;
  let resends = 0;
  const view = { setRows: (keys, rows) => { calls.push([keys, Object.keys(rows)]); return failures-- > 0 ? Promise.reject(new Error("tag")) : Promise.resolve(); } };
  const specs = { keys: ["a", "b"], rows: { a: { type: "user" }, b: { type: "assistant" } } };
  const scope = { nativeRef: { current: view }, sentRef: { current: new Map() }, sentKeysRef: { current: [] }, rowsFailuresRef: { current: 0 }, rowsErrorRef: { current: null }, rowsRetryRef: { current: null }, setResend: () => { resends += 1; }, withoutUndefined: (value) => value, recordDebugEvent: () => {}, ROWS_RETRY_MAX_MS: 1000, specs };
  const deliver = new Function(...Object.keys(scope), ts.transpileModule(`return (${deliverySource});`, { compilerOptions: { target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React } }).outputText)(...Object.values(scope));
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    deliver();
    for (let attempt = 0; attempt < 20 && resends < 9; attempt += 1) {
      const before = resends;
      await new Promise((resolve) => queueMicrotask(resolve));
      await new Promise((resolve) => queueMicrotask(resolve));
      mock.timers.tick(1000);
      if (resends > before) deliver();
    }
    await new Promise((resolve) => queueMicrotask(resolve));
    assert.equal(calls.length, 10, "delivery keeps retrying past any fixed budget until the view accepts");
    assert.ok(calls.every(([keys, rows]) => keys.join() === "a,b" && rows.join() === "a,b"), "every attempt sends every row");
    assert.equal(scope.rowsRetryRef.current, null, "no retry is left pending once a call lands");
    deliver();
    assert.equal(calls.length, 10, "delivered rows are not sent again");
  } finally { mock.timers.reset(); }
}

// Execute the production renderItem: the reply must be a normal-flow sibling of
// the user bubble inside the SAME measured row, including after tool expansion.
const chatAst = ts.createSourceFile("chat.tsx", chatSource, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
let renderMessageSource;
function findChatRender(node) {
  if (ts.isVariableDeclaration(node) && node.name.getText(chatAst) === "renderMessage") renderMessageSource = node.initializer.arguments[0].getText(chatAst);
  ts.forEachChild(node, findChatRender);
}
findChatRender(chatAst);
const liveRowScope = {
  ...chromeScope, messages: runningRowMessages, sendTransition: null, replyAnchor: "user-a", liveStream: true,
  turnSequenceForMessage: (message) => message.meta?.turnSequence ?? null,
  turnIndexBySequence: new Map(), turnsById: new Map(), turnsBySequence: new Map(),
  chatScrollTrace: { isRecording: () => false }, trackRow: () => {},
  MessageBubble: "MessageBubble", LiveReply: "LiveReply", TURN_START_STYLE: { paddingTop: 8 },
  rowWidth: 390, WEB_COLUMN: undefined, windowWidth: 390, sessionId: "fixture", spaceId: "space", streamTurnId: "turn-a",
  handleCopyMessage: () => {}, retryRow: () => {}, retryDisabled: false, pendingReply: false, discardSend: () => {}, view: { historyLoaded: true }, forkMessage: () => {}, forkingTurnId: null, forkOrigin: null, ForkedFromDivider: "ForkedFromDivider",
  speechVoice: null, speakTurn: () => {}, isSpeakableTurn, unreadMessageId: null, deliveredMessageId: null, UnreadDivider: "UnreadDivider",
  ArrivalRow: "ArrivalRow", arrivalBaseline: null, reducedMotion: false, isCatchUpArrival: () => false, messageRowKey,
  turnCompactionCount, TurnCompactionNotice: "TurnCompactionNotice",
  backgroundCommands: { runningByTurn: new Map(), stoppingIds: new Set(), stop: async () => {} },
  handleStopBackgroundCommand: () => {},
  bot: null, botLayout: null, botPeers: new Map(), botMessageSpace, botExchange, openPeerBot: () => {}, BotNoteBubble: "BotNoteBubble", BotExchangeRow: "BotExchangeRow", BotTimeDivider: "BotTimeDivider", BOT_BUBBLE_INSET,
};
const compileRenderMessage = (scope) => new Function(...Object.keys(scope), ts.transpileModule(`return (${renderMessageSource});`, { compilerOptions: { target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React } }).outputText)(...Object.values(scope));
const renderLiveRow = compileRenderMessage(liveRowScope);
{
  const forkMessages = [
    { id: "inherited-user", role: "user", meta: { turnSequence: 1 } },
    { id: "inherited-reply", role: "assistant", meta: { turnSequence: 1 } },
    { id: "own-user", role: "user", meta: { turnSequence: 2 } },
  ];
  const renderForkRow = compileRenderMessage({ ...liveRowScope, client: null, lookupSession: () => null, openRelatedSession: () => {}, messages: forkMessages, replyAnchor: null, forkOrigin: { sequence: 1, ref: { spaceId: "space", sessionId: "parent", turnId: "anchor" } } });
  const dividers = forkMessages.map((item, index) => chromeNodes(renderForkRow({ item, index })).filter((node) => node.type === "ForkedFromDivider").length);
  assert.deepEqual(dividers, [0, 1, 0], "the fork divider closes the anchor Turn's last row, before the fork's own Turns");
}
{
  const unreadMessages = [
    { id: "read", role: "user", meta: { turnSequence: 1 } },
    { id: "unread", role: "user", meta: { turnSequence: 2 } },
  ];
  const renderUnreadRow = compileRenderMessage({ ...liveRowScope, client: null, lookupSession: () => null, openRelatedSession: () => {}, messages: unreadMessages, replyAnchor: null, forkOrigin: null, unreadMessageId: "unread", deliveredMessageId: "unread" });
  const dividers = unreadMessages.map((item, index) => chromeNodes(renderUnreadRow({ item, index })).filter((node) => node.type === "UnreadDivider").length);
  assert.deepEqual(dividers, [0, 1], "the New Messages divider opens the first unseen row");
  const delivered = unreadMessages.map((item, index) => chromeNodes(renderUnreadRow({ item, index })).find((node) => node.type === "MessageBubble")?.props.delivered);
  assert.deepEqual(delivered, [false, true], "only the newest own message the server accepted carries the Delivered line");
}
const BOT_SAY_ORIGIN = { kind: "prompt", depth: 1, turnId: "e130c767-6785-4f62-9ff8-1ffecbd10b96", spaceId: "0aec405e-90c4-4a99-840c-d890a67f60f5", sessionId: "79e168c0-c2e4-4815-abf0-65c41a1074bc", toolCallId: "4f3eb83c-ff0f-4bf0-8f3e-bb7e4907d8c7" };
const PEER_SPACE_ID = "5b0c2d4e-6f70-4a81-9b92-a3b4c5d6e7f8";
// A Bot's page: what the Bot `say`s sits on its side; a message between Bots is its own row; the user's notes stay the user's. Ordinary Chats unchanged.
{
  const said = { id: "said", sequence: 1, status: "completed", executionKind: "note", sourceTurnId: "said", meta: { origin: BOT_SAY_ORIGIN } };
  const told = { id: "told", sequence: 1, status: "completed", executionKind: "note", sourceTurnId: "told", meta: { origin: { ...BOT_SAY_ORIGIN, spaceId: PEER_SPACE_ID } } };
  const typed = { id: "typed", sequence: 1, status: "completed", executionKind: "note", sourceTurnId: "typed", meta: { clientMessageId: "c1" } };
  const row = (bot, turn, meta = {}, botLayout = null, botPeers = new Map()) => chromeNodes(compileRenderMessage({ ...liveRowScope, bot, botLayout, botPeers, spaceId: BOT_SAY_ORIGIN.spaceId, client: null, streamTurnId: null, replyAnchor: null, turnsBySequence: new Map([[1, [turn]]]), turnsById: new Map([[turn.id, turn]]), TurnProcess: "TurnProcess", LiveTurnProcess: "LiveTurnProcess", SentToList: "SentToList", SentFromLink: "SentFromLink", isActiveTurnStatus, canForkTurn, lookupSession: () => null, openRelatedSession: () => {} })({ item: { id: `${turn.id}:user`, role: "user", text: turn.userText ?? "Deck checked.", content: [], meta: { turnSequence: 1, turnId: turn.id, ...turn.meta, ...meta } }, index: 0 }));
  const bot = { name: "Cohub", avatarUrl: null };
  const botNote = row(bot, said).find((node) => node.type === "BotNoteBubble");
  assert.ok(botNote && !row(bot, said).some((node) => node.type === "MessageBubble" || node.type === "BotExchangeRow"), "a `say` note is the Bot's bubble");
  // What another Bot told this one, and what this one told it back, are the same row with the direction turned round.
  const peers = new Map([[PEER_SPACE_ID, { name: "Writer", avatarUrl: "https://a/x.png" }]]);
  const between = (turn, known = peers) => { const nodes = row(bot, turn, {}, null, known); const found = nodes.find((node) => node.type === "BotExchangeRow")?.props; return found && !nodes.some((node) => node.type === "BotNoteBubble") ? [found.exchange.peer, found.exchange.outgoing, found.exchange.content[0].text, found.peer?.name ?? null, found.bot.name] : null; };
  assert.deepEqual(between(told), [PEER_SPACE_ID, false, "Deck checked.", "Writer", "Cohub"], "another Bot's note is a message between Bots, from the Bot that wrote it");
  const reported = { ...said, id: "reported", userText: `@[Writer](cohub://spaces/${PEER_SPACE_ID}) Deck sent.` };
  assert.deepEqual(between(reported), [PEER_SPACE_ID, true, "Deck sent.", "Writer", "Cohub"], "the Bot's own note that opens with a mention of another Bot is its message to that Bot, without the mention");
  assert.equal(between({ ...said, id: "self", userText: `@[Cohub](cohub://spaces/${BOT_SAY_ORIGIN.spaceId}) Deck sent.` }), null, "a mention of itself addresses no one");
  assert.equal(between({ ...said, id: "aside", userText: `Ask @[Writer](cohub://spaces/${PEER_SPACE_ID}) about the deck.` }), null, "a mention further in is part of what the Bot says");
  assert.deepEqual(between(told, new Map()), [PEER_SPACE_ID, false, "Deck checked.", null, "Cohub"], "a Bot whose Space is not loaded has no face to open");
  assert.deepEqual([botVoice(botExchange({ text: "Hi", content: [] }, PEER_SPACE_ID, "page"), PEER_SPACE_ID), botVoice(null, "page"), botVoice(null, null)], [`tell:${PEER_SPACE_ID}`, "page", null], "both ways of an exchange with one Bot space as one voice, apart from the Bot's own");
  const userNote = row(bot, typed).find((node) => node.type === "MessageBubble");
  assert.equal(userNote.props.rowInset, BOT_BUBBLE_INSET, "the user's bubbles on a Bot's page sit as close as the Bot's");
  const timed = new Map([["said:user", { time: "2026-11-11T08:00:00Z", gap: 0 }]]);
  assert.equal(row(bot, said, {}, timed).find((node) => node.type === "BotTimeDivider")?.props.at, "2026-11-11T08:00:00Z", "the time row sits above the message it dates");
  assert.equal(row(bot, said).some((node) => node.type === "BotTimeDivider"), false);
  const placedRow = (layout) => compileRenderMessage({ ...liveRowScope, bot, botLayout: layout, client: null, streamTurnId: null, replyAnchor: null, turnsBySequence: new Map([[1, [typed]]]), turnsById: new Map([[typed.id, typed]]) })({ item: { id: "typed:user", role: "user", meta: { turnSequence: 1, turnId: typed.id } }, index: 0 });
  assert.equal(placedRow(new Map([["typed:user", { time: null, gap: BOT_TURN_GAP }]])).props.style.paddingTop, BOT_TURN_GAP, "a change of side opens the gap above the bubble");
  assert.equal(placedRow(new Map([["typed:user", { time: null, gap: 0 }]])).props.style, undefined, "a Bot's page drops the Turn opening space");
  assert.equal(row(null, typed).find((node) => node.type === "MessageBubble").props.rowInset, undefined, "an ordinary Chat keeps its bubble spacing");
  assert.ok(userNote && !row(bot, typed).some((node) => node.type === "BotNoteBubble" || node.type === "TurnProcess" || node.type === "SentFromLink"), "the user's note is the user's bubble, without steps or links");
  assert.equal(typeof userNote.props.onDiscard, "function");
  assert.ok(row(null, said).some((node) => node.type === "MessageBubble") && !row(null, said).some((node) => node.type === "BotNoteBubble"), "an ordinary Chat shows every note as before");

  const timelineAst = ts.createSourceFile("timeline.tsx", readFileSync(new URL("../src/components/timeline/NativeChatTimeline.tsx", import.meta.url), "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let writerSource;
  (function find(node) {
    if (ts.isVariableDeclaration(node) && node.name.getText(timelineAst) === "noteWriter") writerSource = node.initializer.arguments[0].getText(timelineAst);
    ts.forEachChild(node, find);
  })(timelineAst);
  const nativeWriter = (bot) => new Function("bot", "turnsById", "botMessageSpace", ts.transpileModule(`return (${writerSource});`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText)(bot, new Map([[said.id, said], [typed.id, typed], [told.id, told]]), botMessageSpace);
  const note = (turn) => ({ id: `${turn.id}:user`, role: "user", meta: { turnId: turn.id } });
  assert.deepEqual([said, told, typed].map((turn) => nativeWriter(bot)(note(turn))), [BOT_SAY_ORIGIN.spaceId, PEER_SPACE_ID, null], "the native timeline tells the Bot's notes, another Bot's, and the user's apart as the JS list does");
  assert.equal(nativeWriter(null)(note(said)), null, "an ordinary Chat's native timeline draws no Bot notes");
}
const ownerRow = renderLiveRow({ item: runningRowMessages[0], index: 0 });
assert.equal(ownerRow.type, "View");
assert.equal(typeof ownerRow.props.onLayout, "function");
assert.equal(ownerRow.props.children.length, 1, "the measured row has one content wrapper, so the catch-up fade never remounts its children");
assert.deepEqual(chromeNodes(ownerRow.props.children[0]).filter((child) => child?.type === "MessageBubble" || child?.type === "LiveReply").map((child) => child.type), ["MessageBubble", "LiveReply"]);
assert.equal(ownerRow.props.style?.paddingTop, 8, "a prompt opens its Turn with space above it, in place of the #N divider");
{
  const reply = { id: "reply-a", role: "assistant", meta: { turnId: "turn-a", turnSequence: 1 } };
  const renderReply = (scope) => compileRenderMessage({ ...liveRowScope, messages: [...runningRowMessages, reply], replyAnchor: null, ...scope })({ item: reply, index: 2 });
  assert.equal(renderReply({}).props.style, undefined, "a reply continues its Turn without the opening space");
  const replyBubble = (scope) => chromeNodes(renderReply(scope)).find((node) => node.type === "MessageBubble").props;
  assert.equal(replyBubble({ forkingTurnId: "turn-a" }).forking, true, "the fork spinner follows the forked Turn, not the lazily loaded Turn index");
}
assert.equal(chromeNodes(renderLiveRow({ item: runningRowMessages[1], index: 1 })).filter((node) => node.type === "LiveReply").length, 0);
const liveView = { stream: { turnId: "turn", intermediateMessages: [] }, messages: [], turns: [{ id: "turn", startedAt: "2026-10-31T09:00:00.000Z", createdAt: "2026-10-31T08:59:59.000Z" }] };
const renderLiveReply = loadChromeComponent("../app/chat/[sessionId].tsx", "LiveReply", {
  ...chromeScope, ...appHooks(() => ({ state: { sessionViews: { fixture: liveView } } })),
  StreamingTurnProcess: "StreamingTurnProcess", StreamCard: "StreamCard", isOptimisticFollowup, thinkingBlocks,
});
assert.equal(chromeNodes(renderLiveReply({ sessionId: "fixture", showStream: true, processInRow: true, availableWidth: 390 })).filter((node) => node.type === "StreamCard").length, 1);
assert.equal(chromeNodes(renderLiveReply({ sessionId: "fixture", showStream: true, processInRow: true, availableWidth: 390 })).find((node) => node.type === "StreamCard").props.startedAt, "2026-10-31T09:00:00.000Z", "the live reply is stamped with its Turn's start");
assert.equal(renderLiveReply({ sessionId: "fixture", showStream: false, processInRow: true, availableWidth: 390 }), null, "completed replies leave no stale live duplicate");
assert.equal(renderLiveReply({ sessionId: "fixture", showStream: false, pending: true, processInRow: false, availableWidth: 390 }).props.status, "pending", "a send that is out shows the pending reply until its stream starts");
const renderLiveProcess = loadChromeComponent("../app/chat/[sessionId].tsx", "LiveTurnProcess", {
  ...chromeScope,
  ...appHooks(() => ({ state: { sessionViews: { fixture: { stream: { turnId: "turn", intermediateMessages: [] } } } } })),
  StreamingTurnProcess: "StreamingTurnProcess", TurnProcess: "TurnProcess", thinkingBlocks,
});
const pendingProcess = renderLiveProcess({ sessionId: "fixture", turn: { id: "turn", intermediateSummary: { messageCount: 4, toolCallCount: 4 } }, client: null, spaceId: "space" });
assert.equal(pendingProcess.type, "TurnProcess", "reconnecting with an empty stream must not remove the cached execution summary and collapse its row");
assert.ok(!chatSource.includes('traceEnd("initial.latest"'), "Legend initialScrollAtEnd owns initial placement, without a competing app scroll");
assert.ok(!chatSource.includes("transition_cleanup_scheduled"), "animation completion, not a click-time timer, owns handoff");
assert.ok(!chatSource.includes("Keyboard.dismiss()"), "sending keeps the keyboard open");
assert.ok(chatSource.includes("hidden={isTransitionMessage}"), "the list reserves geometry without displaying a duplicate bubble");
assert.ok(!/ListFooterComponent=\{[^\n]*ListEdgeLoader/.test(chatSource), "the catch-up loader must not resize the list under a followed tail");
assert.ok(chatSource.includes("chatMaintainScrollAtEnd(followingTail, openSettled && "), "opening snaps the tail pin; only a settled timeline animates it");
assert.deepEqual(chatListDistances(0, 4000, 700), { distanceToLatest: 3300, distanceToOldest: 0 });
assert.deepEqual(chatListDistances(3280, 4000, 700), { distanceToLatest: 20, distanceToOldest: 3280 });
assert.equal(chatListDistances(3584, 4000, 700, 284).distanceToLatest, 0, "a list lifted by the settled keyboard inset is at its tail");
assert.equal(chatListDistances(3384, 4000, 700, 284).distanceToLatest, 200, "scrolling up with the keyboard open counts the inset still below");
assert.ok(chatSource.includes("<EdgeFooter keyboard "), "the composer rides the keyboard instead");

const messages = [
  { role: "assistant", meta: { turnSequence: 6 } },
  { role: "user", meta: { turnSequence: 7 } },
  { role: "assistant", meta: { turnSequence: 7 } },
  { role: "user", meta: { turnSequence: 8 } },
];
assert.equal(messageIndexForTurn(messages, 7), 1);
assert.equal(messageIndexForTurn(messages, 8), 3);
assert.equal(messageIndexForTurn([{ role: "assistant", meta: { turnSequence: 9 } }], 9), 0);
assert.equal(messageIndexForTurn(messages, 99), -1);
assert.equal(latestUnreadAssistantIndex(messages, null), 2);
assert.equal(latestUnreadAssistantIndex(messages, 6), 2);
assert.equal(latestUnreadAssistantIndex(messages, 7), -1);
assert.equal(latestUnreadAssistantIndex([{ role: "assistant", sequence: 1, meta: null }], null), -1);
// The jump button counts turns, not messages: a turn's two assistant messages are one reply.
assert.equal(unreadAssistantTurnCount(messages, 6), 1, "only the turn after the read sequence is unread");
assert.equal(unreadAssistantTurnCount([...messages, { role: "assistant", meta: { turnSequence: 9 } }, { role: "assistant", meta: { turnSequence: 9 } }, { role: "assistant", meta: { turnSequence: 10 } }], 7), 2, "two newer turns count once each");
assert.equal(unreadAssistantTurnCount(messages, 7), 0, "a read sequence at the newest turn leaves nothing to count");
assert.equal(unreadStart(messages, null), null);
assert.equal(unreadStart(messages, 6)?.turnSequence, 7, "the Turn's user message opens the run");
assert.equal(unreadStart(messages, 6)?.atEnd, false);
assert.equal(unreadStart(messages, 8), null);
assert.equal(unreadStart([{ id: "last", role: "user", meta: { turnSequence: 9 } }], 8)?.atEnd, true, "a run that is only the last message opens at the tail");
assert.equal(reachesUnread(messages, 5), true);
assert.equal(reachesUnread([{ meta: { turnSequence: 40 } }], 10), false, "a window that starts past the Turn after the read sequence does not reach the unread run");
assert.equal(readThrough(null, []), null);
assert.equal(readThrough(7, [{ role: "user", meta: { turnSequence: 9 } }]), 7, "user messages never advance the read sequence");
assert.equal(readThrough(7, [{ role: "assistant", meta: { turnSequence: 9 } }, { role: "assistant", meta: { turnSequence: 8 } }]), 9);
assert.equal(readThrough(9, [{ role: "assistant", meta: { turnSequence: 8 } }]), 9, "the read sequence never moves back");
assert.equal(isDeliveredMessage({ role: "user", meta: null }), true);
assert.equal(isDeliveredMessage({ role: "user", meta: { optimistic: true } }), false, "a send in flight is not delivered");
assert.equal(isDeliveredMessage({ role: "user", meta: { sendFailed: true } }), false, "a failed send is not delivered");
assert.equal(isDeliveredMessage({ role: "assistant", meta: null }), false);
{
  const at = (iso) => Date.parse(iso);
  const chat = (lastMessageId, lastMessageAt) => ({ id: "s1", lastMessageId, lastMessageAt });
  const seen = (entries, baseline = at("2026-11-03T08:00:00Z")) => ({ baseline, entries });
  // Not hydrated, or no messages: never unread.
  assert.equal(isSessionUnread(chat("m1", "2026-11-03T09:00:00Z"), { baseline: null, entries: {} }), false);
  assert.equal(isSessionUnread(chat(null, null), seen({})), false);
  // Never opened here: only messages after the baseline count.
  assert.equal(isSessionUnread(chat("m1", "2026-11-03T07:00:00Z"), seen({})), false);
  assert.equal(isSessionUnread(chat("m1", "2026-11-03T09:00:00Z"), seen({})), true);
  // Seen message id, a newer message, and a list that learns the id after the Chat closed.
  assert.equal(isSessionUnread(chat("m1", "2026-11-03T09:00:00Z"), seen({ s1: { messageId: "m1", seenAt: at("2026-11-03T09:01:00Z") } })), false);
  assert.equal(isSessionUnread(chat("m2", "2026-11-03T09:05:00Z"), seen({ s1: { messageId: "m1", seenAt: at("2026-11-03T09:01:00Z") } })), true);
  assert.equal(isSessionUnread(chat("m2", "2026-11-03T09:00:30Z"), seen({ s1: { messageId: "m1", seenAt: at("2026-11-03T09:01:00Z") } })), false);
  // Mark as unread survives until the Chat is opened again.
  assert.equal(isSessionUnread(chat("m1", "2026-11-03T07:00:00Z"), seen({ s1: { messageId: null, seenAt: 0 } })), true);
  assert.equal(latestMessageId({ lastMessageId: "m1", lastMessageAt: "2026-11-03T09:00:00Z" }, { lastMessageId: "m2", lastMessageAt: "2026-11-03T09:05:00Z" }), "m2");
  assert.equal(latestMessageId(null, { lastMessageId: null, lastMessageAt: null }), null);
}
// Row previews read as words: Markdown markers, including ones left open by truncation, never show.
{
  const plain = (text) => markdownPlainText(text).replace(/\s+/g, " ").trim();
  assert.equal(plain("I released **v2.90.2** today"), "I released v2.90.2 today");
  assert.equal(plain("加 `meta.runStatus` 字段"), "加 meta.runStatus 字段");
  assert.equal(plain("主要是：\n- lint\n1. typecheck"), "主要是： lint typecheck");
  assert.equal(plain("PR 已开：[#423](https://github.com/x/y/pull/423)"), "PR 已开：#423");
  assert.equal(plain("## Summary\n> quoted\n```ts\nconst x = 1\n```"), "Summary quoted const x = 1");
  assert.equal(plain("cut off **v2.9"), "cut off v2.9");
  assert.equal(plain("snake_case_name and 2 * 3 * 4"), "snake_case_name and 2 * 3 * 4");
}

// Accent presets replace the base accent tokens in every mode and keep the default's contrast.
{
  const load = (path, dependencies) => {
    const moduleExports = {};
    const source = ts.transpileModule(readFileSync(new URL(path, import.meta.url), "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    }).outputText;
    new Function("require", "exports", source)((name) => dependencies[name], moduleExports);
    return moduleExports;
  };
  const tokens = { lightPalette, darkPalette, pureBlackOverrides, RADIUS, TEXT_RAMP };
  const accents = load("../src/design/accents.ts", { "@/src/design/tokens": tokens });
  const storage = new Map();
  const themeExports = load("../src/theme.ts", {
    "@react-native-async-storage/async-storage": { __esModule: true, default: { setItem: async (key, value) => storage.set(key, value), getItem: async (key) => storage.get(key) ?? null } },
    "react-native": { useColorScheme: () => "light" },
    react: { useEffect: () => {}, useMemo: (factory) => factory(), useState: (value) => [value, () => {}], useSyncExternalStore: (_, snapshot) => snapshot() },
    "@/src/design/accents": accents,
    "@/src/design/color": { colorWithOpacity },
    "@/src/design/tokens": tokens,
  });
  assert.equal(colorWithOpacity("#12345680", 0.5), "#12345640");
  assert.equal(colorWithOpacity("#123456", 0.2), "#12345633");
  assert.equal(themeExports.getAppThemeColors("light", false), lightPalette, "the default accent is the base palette itself");
  await themeExports.setAccentPreference("blue");
  assert.equal(storage.get("cohub:mobile:accent:v1"), "blue");
  const blueBlack = themeExports.getAppThemeColors("dark", true);
  assert.equal(blueBlack.accent, accents.ACCENTS.blue.dark.accent);
  assert.equal(blueBlack.background, pureBlackOverrides.background, "an accent keeps the pure black surfaces");
  assert.equal(accents.isAccentId("blue"), true);
  assert.equal(accents.isAccentId("custom"), false, "a stored id from a removed preset falls back to the default");
  const luminance = (hex) => {
    const channels = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255).map((value) => value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  };
  const contrast = (a, b) => { const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (high + 0.05) / (low + 0.05); };
  for (const id of accents.ACCENT_IDS) {
    for (const [mode, base] of [["light", lightPalette], ["dark", darkPalette]]) {
      const preset = accents.ACCENTS[id][mode];
      for (const [label, foreground, background] of [
        ["accent on surface", preset.accent, base.surface],
        ["accentText on accent", preset.accentText, preset.accent],
        ["bubble text", preset.userBubbleText, preset.userBubble],
        ["bubble link", preset.userBubbleLink, preset.userBubble],
      ]) assert.ok(contrast(foreground, background) >= 4.5, `${id} ${mode}: ${label} must keep 4.5:1`);
    }
  }
}

// Environment selection resolves API and gateway from JS defaults, so endpoint changes ride OTA.
{
  const source = ts.transpileModule(readFileSync(new URL("../src/config.ts", import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;
  const extra = JSON.parse(readFileSync(new URL("../app.json", import.meta.url), "utf8")).expo.extra;
  function loadConfig(env = {}, configuredExtra = extra) {
    const exports = {};
    new Function("require", "exports", "process", source)((name) => {
      if (name === "expo-constants") return { __esModule: true, default: { expoConfig: { extra: configuredExtra } } };
      if (name === "expo-linking") return { createURL: (path) => `cohub://${path}` };
      throw new Error(`Unexpected config dependency: ${name}`);
    }, exports, { env });
    return exports;
  }
  const module = loadConfig();
  assert.equal(module.defaultEnvironment, "prod");
  assert.deepEqual([module.BOT_CONTEXT_WINDOW, module.BOT_CONTEXT_WINDOWS], [200_000, [100_000, 200_000, 400_000, 500_000, 600_000, 800_000]], "a Bot's profile offers six windows and starts at 200k");
  assert.equal(module.config.apiOrigin, "https://api.cohub.live");
  assert.equal(module.config.gatewayOrigin, "wss://gateway.cohub.live/ws");
  const reference = module.config;
  module.setActiveEnvironment("dev");
  assert.equal(module.config, reference, "environment switches retain the shared config identity");
  assert.equal(module.config.apiOrigin, "https://api-dev.cohub.live");
  assert.equal(module.config.gatewayOrigin, "wss://gateway-dev.cohub.live/ws");
  assert.equal(module.config.authEndpoint, "https://dev-auth.neta.art/");
  assert.equal(module.config.logtoAppId, "vpikk7sl9zwvefiptowtn");
  assert.equal(module.config.apiResource, "https://api.talesofai");
  module.setActiveEnvironment("prod");
  assert.equal(module.config.authEndpoint, "https://auth.neta.art/");
  assert.equal(module.config.logtoAppId, "16ai0wao2mud3xqkbzqo0");
  assert.equal(loadConfig({ EXPO_PUBLIC_COHUB_ENV: "dev" }).config.apiOrigin, "https://api-dev.cohub.live");
  assert.equal(loadConfig({}, {}).config.gatewayOrigin, "wss://gateway.cohub.live/ws", "JS defaults resolve without Expo extra");
  assert.equal(loadConfig({}, { ...extra, apiOrigin: "https://stale.example", gatewayOrigin: "wss://stale.example/ws" }).config.apiOrigin, "https://api.cohub.live", "app.json endpoints cannot change the OTA fingerprint");
  const overridden = loadConfig({ EXPO_PUBLIC_API_ORIGIN: " https://api.example.test ", EXPO_PUBLIC_GATEWAY_ORIGIN: " wss://gateway.example.test/ws " });
  for (const environment of ["prod", "dev"]) {
    const resolved = overridden.resolveConfig(environment);
    assert.equal(resolved.apiOrigin, "https://api.example.test");
    assert.equal(resolved.gatewayOrigin, "wss://gateway.example.test/ws");
  }
}

// Device Runtime: relays live at the gateway root, and tokens carry their expiry to native.
{
  const source = ts.transpileModule(readFileSync(new URL("../src/platform/device-runtime.ts", import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;
  const calls = [];
  let enabled = true;
  const nativeRuntime = {
    isAvailable: () => true,
    isControlKeepAliveEnabled: () => enabled,
    setControlKeepAliveEnabled: (value) => { enabled = value; calls.push(value); },
  };
  function loadPlatform(os, runtime) {
    const exports = {};
    const dependencies = {
      react: {},
      "react-native": { Platform: { OS: os } },
      "@/modules/cohub-device-runtime": { __esModule: true, default: runtime },
      "@/src/config": { config: {} },
      "@/src/data/device-runtime": {},
      "@/src/data/device-cli": { DEVICE_CLI, shouldInstallDeviceCli },
    };
    new Function("require", "exports", source)((name) => {
      assert.ok(name in dependencies, `Unexpected device Runtime dependency: ${name}`);
      return dependencies[name];
    }, exports);
    return exports;
  }
  const platform = loadPlatform("android", nativeRuntime);
  assert.deepEqual(calls, [false], "JS startup disables idle keep-alive even before sign-in");
  assert.equal(platform.isDeviceControlKeepAliveEnabled(), false);
  platform.setDeviceControlKeepAliveEnabled(true);
  assert.equal(platform.isDeviceControlKeepAliveEnabled(), true);
  platform.setDeviceControlKeepAliveEnabled(false);
  assert.deepEqual(calls, [false, true, false], "policy changes cross the native interface immediately");
  const unavailable = loadPlatform("android", { isAvailable: () => false });
  assert.throws(() => unavailable.setDeviceControlKeepAliveEnabled(true), /cannot serve a Space/);
  const ios = loadPlatform("ios", nativeRuntime);
  assert.equal(ios.deviceRuntimeSupported, false);
  assert.throws(() => ios.isDeviceControlKeepAliveEnabled(), /cannot serve a Space/);
  assert.deepEqual(calls, [false, true, false], "unsupported platforms do not configure native services");
}
{
  const cli = (status, version = null, error = null) => ({ status, version, progress: null, error });
  assert.equal(shouldInstallDeviceCli(cli("absent"), false), false, "the CLI downloads only while this device serves a Space");
  assert.equal(shouldInstallDeviceCli(cli("absent"), true), true);
  assert.equal(shouldInstallDeviceCli(cli("ready", DEVICE_CLI.version), true), false, "the pinned version is not downloaded again");
  assert.equal(shouldInstallDeviceCli(cli("ready", "0.0.1"), true), true, "a new pin replaces the installed version");
  assert.equal(shouldInstallDeviceCli(cli("installing"), true), false);
  assert.equal(shouldInstallDeviceCli(cli("unsupported"), true), false, "phones without the launcher (not arm64) never download");
  assert.equal(deviceCliStateKey(cli("ready", "0.0.1", "checksum_mismatch")), "deviceRuntime.cli.failed", "a failed update says so even with an older version in place");
  assert.equal(deviceCliStateKey(cli("unsupported")), null);
  for (const url of [DEVICE_CLI.nodeUrl, DEVICE_CLI.cliUrl]) assert.match(url, /^https:\/\/github\.com\/markbang\/cohub-mobile\/releases\/download\/android-cli-v/);
  for (const sha of [DEVICE_CLI.nodeSha256, DEVICE_CLI.cliSha256]) assert.match(sha, /^[0-9a-f]{64}$/);
}
assert.equal(runtimeGatewayOrigin("wss://gateway.cohub.live/ws"), "wss://gateway.cohub.live");
assert.equal(runtimeGatewayOrigin("wss://gateway-dev.cohub.live/ws/"), "wss://gateway-dev.cohub.live");
for (const invalid of ["ws://gateway.cohub.live/ws", "wss://gateway.cohub.live", "wss://gateway.cohub.live/realtime"]) assert.throws(() => runtimeGatewayOrigin(invalid), /wss:\/\/<host>\/ws/);
const jwt = (payload) => `e30.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.sig`;
assert.equal(accessTokenExpiresAt(jwt({ exp: 1_800_000_000 })), 1_800_000_000_000);
assert.equal(accessTokenExpiresAt(jwt({ sub: "user" })), null);
assert.equal(accessTokenExpiresAt("opaque-token"), null);
assert.equal(isDeviceRuntimeRunning({ state: "connecting" }), true);
assert.equal(isDeviceRuntimeRunning({ state: "error" }), false);
assert.equal(isDeviceRuntimeRunning(null), false);
assert.equal(deviceFolderName({ label: "Internal storage/Documents/Notes" }), "Notes");
assert.equal(deviceFolderName({ label: "Internal storage" }), "Internal storage");
assert.equal(deviceRuntimeStateKey(null), "deviceRuntime.notConnected");
assert.equal(deviceRuntimeStateKey({ state: "error", error: "conflict" }), "deviceRuntime.error.conflict");
assert.equal(deviceRuntimeStateKey({ state: "error", error: null }), "deviceRuntime.error.failed");
assert.deepEqual(conflictedDeviceRuntimes([
  { spaceId: "conflict", state: "error", error: "conflict" },
  { spaceId: "forbidden", state: "error", error: "forbidden" },
  { spaceId: "failed", state: "error", error: null },
  { spaceId: "stopped", state: "stopped", error: null },
  { spaceId: "ready", state: "ready", error: null },
]).map((instance) => instance.spaceId), ["conflict"], "only a lost lease reconnects on its own; forbidden and user-stopped Spaces stay stopped");
assert.equal(deviceRuntimeRefusalKey("declined"), "deviceRuntime.accessRequired");
assert.equal(deviceRuntimeRefusalKey("space_in_use"), "deviceRuntime.spaceInUse");
assert.equal(deviceDisplayStateKey({ sharedWith: null, control: true, error: null }, "space-1"), "deviceRuntime.display.notShared");
assert.equal(deviceDisplayStateKey({ sharedWith: "space-2", control: false, error: null }, "space-1"), "deviceRuntime.display.notShared");
assert.equal(deviceDisplayStateKey({ sharedWith: "space-1", control: false, error: null }, "space-1"), "deviceRuntime.display.sharing");
assert.equal(deviceDisplayStateKey({ sharedWith: "space-1", control: true, error: null }, "space-1"), "deviceRuntime.display.sharingControl");

const spaceListCalls = [];
const pagedSpaces = await listAllSpaces({ spaces: { list: async (options) => {
  spaceListCalls.push(options);
  return options.cursor
    ? { items: [{ id: "space-2" }], pageInfo: { nextCursor: "ignored", hasMore: false } }
    : { items: [{ id: "space-1" }], pageInfo: { nextCursor: "page-2", hasMore: true } };
} } });
assert.deepEqual(pagedSpaces.map((space) => space.id), ["space-1", "space-2"]);
assert.deepEqual(spaceListCalls.map(({ filter, cursor, limit }) => ({ filter, cursor, limit })), [
  { filter: "all", cursor: null, limit: 100 },
  { filter: "all", cursor: "page-2", limit: 100 },
]);

const renamedSpace = { id: "space-1", name: "Renamed", slug: "renamed", publicProfile: { avatarUrl: "https://cdn.example/avatar.jpg" } };
const cachedSession = { id: "chat-1", spaceId: "space-1", space: { id: "space-1", name: "Old", slug: null, publicProfile: { avatarUrl: null } } };
const otherSpaceSession = { id: "chat-2", spaceId: "space-2", space: { id: "space-2", name: "Other", slug: null, publicProfile: null } };
const patchedSessions = applySpaceToSessionSummaries([cachedSession, otherSpaceSession], renamedSpace);
assert.equal(patchedSessions[0].space.name, "Renamed");
assert.equal(patchedSessions[0].space.publicProfile.avatarUrl, "https://cdn.example/avatar.jpg");
assert.equal(patchedSessions[1], otherSpaceSession, "updates never touch another Space's session summaries");
assert.equal(applySpaceToSessionSummaries(patchedSessions, renamedSpace), patchedSessions, "an unchanged Space keeps the cached session array");
assert.equal(applySpaceToSessionSummaries(patchedSessions, { ...renamedSpace, name: null })[0].space.name, "Renamed", "a missing Space name keeps the cached name");

const mapped = mapRemoteSearchResults([
  searchResult({ score: 0.99, title: "Remote Chat", hit: { turnId: "turn-7", sequence: 7, excerpt: "Matched prompt", highlights: [] } }),
  searchResult({ id: "session-2", sessionId: "session-2", title: "Title only", excerpt: null, hit: null, score: 0.3 }),
  searchResult({ type: "label", id: "label-1", sessionId: null, score: 0.9 }),
]);
assert.equal(mapped.sessions.length, 2);
assert.equal(mapped.sessions[0]?.sessionId, "session-1");
assert.equal(mapped.sessions[0]?.title, "Remote Chat");
assert.equal(mapped.sessions[0]?.preview, "Matched prompt");
assert.equal(mapped.sessions[0]?.turnSequence, 7);
assert.equal(mapped.sessions[0]?.turnId, "turn-7");
assert.equal(mapped.sessions[1]?.preview, null);
assert.equal(mapped.sessions[1]?.turnSequence, null);

assert.equal(toolCallPreview("skill_view", { skill: "github-pr-workflow" }), "github-pr-workflow");
assert.equal(toolCallPreview("terminal", { command: "git status --short --branch && git rebase" }), "git status --short --branch && git rebase");
assert.equal(toolCallPreview("bash", { command: { preview: "git pull --rebase origin main" } }), "git pull --rebase origin main");
assert.equal(toolCallPreview("read", { path: "src/app.ts" }), "src/app.ts");
assert.equal(toolCallPreview("unknown", {}), "");
assert.equal(formatToolCallCaption("skill_view", { skill: "github-pr-workflow" }), "skill_view: \"github-pr-workflow\"");
assert.equal(formatToolCallCaption("terminal", {}), "terminal");
// A tool row names its verb and one target; a file edit carries the lines it changed, not the context it repeats.
assert.deepEqual(summarizeToolCall("bash", { command: "npm run typecheck" }), { kind: "run", target: "npm run typecheck", path: null, delta: null });
assert.deepEqual(summarizeToolCall("read", { path: "/workspace/src/data/tool-call.ts", offset: 1 }), { kind: "read", target: "tool-call.ts", path: "src/data/tool-call.ts", delta: null }, "a file reads by its name; the path drops the sandbox root");
assert.deepEqual(summarizeToolCall("ls", { path: "/workspace/src/" }).target, "src/", "a listed folder keeps its path");
assert.equal(summarizeToolCall("grep", { pattern: "useElapsed", path: "src" }).target, "useElapsed", "a search names its pattern");
assert.deepEqual(summarizeToolCall("write", { path: "/workspace/a.md", content: "one\ntwo" }).delta, { added: 2, removed: 0 });
const contextEdit = { path: "/workspace/a.ts", edits: [{ oldText: "a\nb\nc\nd\ne", newText: "a\nb\nC\nd\ne" }, { oldText: "x", newText: "x\ny" }] };
assert.deepEqual(summarizeToolCall("edit", contextEdit).delta, { added: 2, removed: 1 }, "an edit counts only its changed lines");
assert.deepEqual(summarizeToolCall("mcp__github__create_issue", { title: "Bug" }), { kind: "other", target: "Bug", path: null, delta: null }, "an unknown tool keeps its name and the usual preview");
const longContext = Array.from({ length: 8 }, (_, index) => `line ${index}`);
assert.deepEqual(editDiffLines(longContext.join("\n"), [...longContext.slice(0, 4), "changed", ...longContext.slice(5)].join("\n")).map((line) => `${line.sign}${line.text}`),
  [" line 1", " line 2", " line 3", "-line 4", "+changed", " line 5", " line 6", " line 7"], "the diff keeps three lines of context either side");
assert.deepEqual(diffRuns(editDiffLines("a\nb", "a\nB\nC")), [{ sign: " ", text: "  a" }, { sign: "-", text: "- b" }, { sign: "+", text: "+ B\n+ C" }], "lines of one sign draw as one run");
const editDetails = toolInputDetails("edit", { ...contextEdit, dryRun: true });
assert.equal(editDetails.primary, "a.ts");
assert.equal(editDetails.diffs.length, 2);
assert.equal(editDetails.rest, JSON.stringify({ dryRun: true }, null, 2), "the details repeat no input the diff already shows");
assert.deepEqual(toolInputDetails("bash", { command: "ls" }), { primary: "$ ls", diffs: [], body: null, rest: null });
assert.deepEqual(changedFiles([
  { type: "tool_use", id: "e1", name: "edit", input: contextEdit },
  { type: "tool_use", id: "w1", name: "write", input: { path: "/workspace/b.md", content: "x" } },
  { type: "tool_use", id: "e2", name: "edit", input: { path: "/workspace/a.ts", edits: [{ oldText: "q", newText: "" }] } },
  { type: "tool_use", id: "e3", name: "edit", input: { path: "/workspace/c.ts", edits: [{ oldText: "q", newText: "r" }] } },
  { type: "tool_result", tool_use_id: "e3", content: "No match", is_error: true },
  { type: "tool_use", id: "r1", name: "read", input: { path: "/workspace/d.ts" } },
]), [{ path: "a.ts", name: "a.ts", delta: { added: 2, removed: 2 } }, { path: "b.md", name: "b.md", delta: { added: 1, removed: 0 } }], "changed files sum per path in first-touched order; failed edits and reads change nothing");

// A Turn's process summary reads as Meta items; the spoken label keeps the words.
const say = (key, values) => `${key}${values ? JSON.stringify(values) : ""}`;
assert.deepEqual(turnProcessSummary(say, { hasSteps: true, steps: 3, tools: 5, durationMs: 72_400 }), { items: [{ icon: "list-tree", value: "3" }, { icon: "wrench", value: "5" }, { icon: "clock", value: "1m 12s" }], label: 'turn.steps{"steps":3,"tools":5} · 1m 12s' });
assert.deepEqual(turnProcessSummary(say, { hasSteps: true, steps: 2, tools: 0, durationMs: null }).items, [{ icon: "list-tree", value: "2" }], "no tools and no duration leave only the steps");
assert.deepEqual(turnProcessSummary(say, { hasSteps: false, steps: null, tools: null, durationMs: 4_000 }), { items: [{ icon: "brain", value: 'turn.thoughtFor{"duration":"4s"}' }], label: 'turn.thoughtFor{"duration":"4s"}' });
assert.deepEqual(streamingSteps([{ content: [{ type: "tool_use", id: "a", name: "read", input: {} }] }, { content: [], text: "Done" }, { content: [], text: "" }]), { content: [{ type: "tool_use", id: "a", name: "read", input: {} }, { type: "text", text: "Done" }], tools: 1 });
assert.deepEqual([0, 999, 8_000, 59_999, 60_000, 65_000, 3_599_000, 3_720_000, -5].map(formatElapsed), ["0s", "0s", "8s", "59s", "1m 00s", "1m 05s", "59m 59s", "1h 02m", "0s"]);
const evening = new Date(2026, 0, 1, 19, 3).toISOString();
assert.equal(formatMessageClock(evening, "en"), "7:03 PM", "English keeps the 12-hour clock");
assert.equal(formatMessageClock(evening, "zh"), "19:03", "a 24-hour locale pads the hour");
assert.equal(formatMessageClock(new Date(2026, 0, 1, 9, 41).toISOString(), "en"), "9:41 AM", "ICU's narrow no-break space is plain spacing");
assert.equal(formatMessageClock(new Date(2026, 0, 1, 9, 41).toISOString(), "zh"), "09:41");
assert.equal(formatMessageClock("not a date"), "");
assert.equal(formatMessageClock("not-a-date"), "");

const apkOrigin = "https://mobile.talesofai.com";
const apkRelease = {
  version: "1.6.1",
  downloadUrl: androidUpdateApkUrl(apkOrigin, "1.6.1", "arm64-v8a"),
  downloadName: "cohub-v1.6.1-android-arm64-v8a.apk",
  downloadSize: 123,
  downloadSha256: "A".repeat(64),
};
for (const abi of ["arm64-v8a", "armeabi-v7a", "x86", "x86_64"]) {
  const name = `cohub-v1.6.1-android-${abi}.apk`;
  const url = androidUpdateApkUrl(apkOrigin, "1.6.1", abi);
  assert.deepEqual(validateAndroidUpdateAsset({ ...apkRelease, downloadName: name, downloadUrl: url }, apkOrigin), {
    name, url, size: 123, sha256: "a".repeat(64),
  });
}
for (const invalid of [
  { version: "1.6.1-beta" },
  { downloadUrl: "https://github.com/markbang/cohub-mobile/releases/download/v1.6.1/cohub-v1.6.1-android-arm64-v8a.apk" },
  { downloadUrl: apkRelease.downloadUrl.replace("https:", "http:") },
  { downloadUrl: `${apkRelease.downloadUrl}?redirect=elsewhere` },
  { downloadName: "../update.apk" },
  { downloadName: "cohub-v1.6.0-android-arm64-v8a.apk" },
  { downloadSize: 0 },
  { downloadSize: NaN },
  { downloadSize: 1.5 },
  { downloadSha256: null },
  { downloadSha256: "invalid" },
]) assert.throws(() => validateAndroidUpdateAsset({ ...apkRelease, ...invalid }, apkOrigin));
assert.equal(selectYaotaAndroidUpdate({
  apks: [
    { version: "1.6.0", arch: "arm64-v8a", size: 100, sha256: "b".repeat(64), url: androidUpdateApkUrl(apkOrigin, "1.6.0", "arm64-v8a"), status: "Available", createdAt: "2026-01-01T00:00:00.000Z" },
    { version: "1.6.1", arch: "arm64-v8a", size: 123, sha256: "a".repeat(64), url: androidUpdateApkUrl(apkOrigin, "1.6.1", "arm64-v8a"), status: "Available", createdAt: "2026-01-02T00:00:00.000Z" },
    { version: "1.7.0", arch: "x86_64", size: 123, sha256: "c".repeat(64), url: androidUpdateApkUrl(apkOrigin, "1.7.0", "x86_64"), status: "Available", createdAt: "2026-01-03T00:00:00.000Z" },
  ],
}, apkOrigin, "arm64-v8a")?.version, "1.6.1");
const apkAsset = validateAndroidUpdateAsset(apkRelease, apkOrigin);
assert.doesNotThrow(() => verifyAndroidUpdateIntegrity(apkAsset, { size: 123, sha256: "a".repeat(64) }));
assert.throws(() => verifyAndroidUpdateIntegrity(apkAsset, { size: 124, sha256: apkAsset.sha256 }), /verification/);
assert.throws(() => verifyAndroidUpdateIntegrity(apkAsset, { size: 123, sha256: "b".repeat(64) }), /verification/);

const queuedFollowup = (id, sequence, overrides = {}) => ({ id, sequence, status: "queued", intent: "followup", userText: `Follow-up ${id}`, createdAt: "2026-09-01T00:00:00.000Z", ...overrides });
const activeQueueTurn = queuedFollowup("active", 1, { status: "running" });
assert.equal(shouldQueueFollowup([activeQueueTurn], null), true);
assert.equal(shouldQueueFollowup([], { status: "streaming" }), true);
assert.equal(shouldQueueFollowup([], { status: "pending" }), true);
assert.equal(shouldQueueFollowup([queuedFollowup("finished", 1, { status: "completed" })], { status: "completed" }), false);
const photoDraft = { uri: "file:///photo.png", name: "photo.png", mimeType: "image/png", size: 20 };
const fileDraft = { uri: "file:///report.pdf", name: "report.pdf", mimeType: "application/pdf", size: 30 };
// The provider's real send path (`sendMessage`, `waitForSendHistory`, `optimisticSend`) against a
// small view store that applies the send actions with the real history helpers.
const contextFunctionSource = (name) => contextSource.statements.find((statement) => ts.isFunctionDeclaration(statement) && statement.name?.text === name).getText(contextSource);
const compileCallback = (source, scope) => new Function(...Object.keys(scope), ts.transpileModule(`return (${source});`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText)(...Object.values(scope));
const releaseSettledFailures = new Function("isFailedSend", ts.transpileModule(`${contextFunctionSource("releaseSettledFailures")}; return releaseSettledFailures;`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText)(isFailedSend);
const optimisticSendFn = new Function("mentionTextBlock", ts.transpileModule(`${contextFunctionSource("optimisticSend")}; return optimisticSend;`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText)((blockText) => ({ type: "text", text: blockText }));
function sendHarness({ view = {}, prompt, buildPromptContent = async (text) => [{ type: "text", text }], loadLatestWindow = async () => ({ turns: [], replaced: false }), saveMessages = async () => {}, deleteMessages = async () => {}, ids = ["client"] } = {}) {
  const listeners = new Set();
  const state = { sessions: [], sessionViews: { fixture: { session: { spaceId: "space" }, turns: [], messages: [], stream: null, historyLoaded: true, hasMoreNewer: false, loading: false, error: null, ...view } } };
  const actions = [];
  const prompts = [];
  const notify = () => listeners.forEach((listener) => listener({ state }));
  const update = (patch) => {
    const current = state.sessionViews.fixture;
    const next = { ...current, ...patch };
    next.messages = placeAwaitingSends(next.messages, next.turns);
    state.sessionViews.fixture = next;
    notify();
  };
  const dispatch = (action) => {
    actions.push(action);
    const current = state.sessionViews.fixture;
    const byClient = (message) => message.meta?.clientMessageId;
    if (action.type === "message-optimistic") update({ messages: [...current.messages.filter((message) => byClient(message) !== byClient(action.message)), action.message].sort((a, b) => a.sequence - b.sequence) });
    if (action.type === "send-submit") update({ messages: submitAwaitingSend(current.messages, action.clientMessageId, action.turnSequence, action.queuedFollowup) });
    if (action.type === "send-failed") update({ messages: current.messages.map((message) => byClient(message) === action.clientMessageId && typeof message.meta?.turnId !== "string" ? failedSendMessage(message, action.message) : message) });
    if (action.type === "send-discard") update({ messages: current.messages.filter((message) => !(message.id === action.messageId && isFailedSend(message))) });
    // The accepted Turn's projection takes the local row's place.
    if (action.type === "turn-upsert") update({ turns: [...current.turns, action.turn], messages: current.messages.filter((message) => byClient(message) !== action.turn.meta?.clientMessageId) });
  };
  const client = { space: () => ({ prompt: async (body) => { prompts.push(body); return prompt(body, prompts.length); } }) };
  const store = { getState: () => ({ state }), subscribe: (listener) => { listeners.add(listener); return () => listeners.delete(listener); } };
  const clientRef = { current: client };
  const queue = createSendQueue();
  // The provider's own subscription: a failed row that leaves the view releases the sends it held.
  store.subscribe(({ state: current }) => releaseSettledFailures(queue, current));
  const readers = [];
  const sessionLifecycleRef = { current: { open: (id) => { readers.push(["open", id]); return Promise.resolve(); }, close: (id) => { readers.push(["close", id]); } } };
  const waitForSendHistory = compileCallback(sessionCallbacks.waitForSendHistory, { store, clientRef, translate: (key) => key });
  const watchAcceptedTurn = compileCallback(sessionCallbacks.watchAcceptedTurn, { store, turnClientMessageId: (turn) => turn.meta?.clientMessageId ?? null });
  const nextId = [...ids];
  const queryClient = new QueryClient();
  const send = compileCallback(sessionCallbacks.sendMessage, {
    stateRef: { get current() { return state; } }, client, translate: (key) => key, newId: () => nextId.shift() ?? `client-${actions.length}`, nextTurnSequence,
    userUuid: "user", userKey: "user", shouldQueueFollowup, recordDebugEvent: () => {}, dispatch, saveMessages, deleteMessages, failedSendMessage,
    buildPromptContent, attachmentUploads: null, claimAttachmentUpload: () => {}, withFallbackUserContent: (turn) => turn, queryClient, rememberAsk,
    optimisticSend: optimisticSendFn, isLocalSend, isFailedSend, isAwaitingSubmit, lastSendOrderRef: { current: 0 }, sendQueueRef: { current: queue }, sessionLifecycleRef, waitForSendHistory, watchAcceptedTurn, loadLatestWindow,
  });
  const row = (clientMessageId) => state.sessionViews.fixture.messages.find((message) => message.meta?.clientMessageId === clientMessageId);
  return { send, state, actions, prompts, queue, update, row, readers, queryClient };
}
const acceptedTurn = (body, sequence, status = "running") => ({ mode: "immediate", turn: queuedFollowup(`accepted-${body.clientMessageId}`, sequence, { status, meta: { clientMessageId: body.clientMessageId } }) });
for (const busy of [false, true]) {
  for (const [text, attachments] of [["Hello", []], ["", [photoDraft]], ["", [fileDraft]], ["Review these", [photoDraft, fileDraft]]]) {
    const uploads = Promise.withResolvers();
    let optimistic;
    const turns = busy ? [activeQueueTurn] : [];
    const harness = sendHarness({ view: { turns }, buildPromptContent: () => uploads.promise, prompt: (body) => acceptedTurn(body, busy ? 2 : 1, busy ? "queued" : "running") });
    const request = harness.send("fixture", text, attachments, { model: { provider: "openai", id: "gpt-5", thinkingLevel: "low" }, harness: "codex", onOptimistic: (message) => { optimistic = message; } });
    assert.ok(optimistic, "the animation destination exists before uploads complete");
    assert.equal(isOptimisticFollowup(optimistic), busy);
    assert.equal(optimistic.content.filter((block) => block.type === "image").length, attachments.filter((file) => file.mimeType.startsWith("image/")).length);
    if (attachments.includes(fileDraft)) assert.ok(optimistic.content.some((block) => block.type === "text" && block.text.includes("report.pdf")), "files stay visible even with a text caption");
    const localQueue = followupQueueItems(turns, busy ? "active" : null, [optimistic]);
    assert.equal(localQueue.length, busy ? 1 : 0, "queued uploads render as queue items; idle uploads render as messages");
    if (busy) {
      assert.equal(isSendQueueItem(localQueue[0], optimistic), true);
      assert.equal(isSendQueueItem({ ...localQueue[0], clientMessageId: "other" }, optimistic), false);
      assert.equal(localQueue[0].turn, null);
    }
    uploads.resolve(optimistic.content);
    await request;
    assert.equal(harness.prompts[0].thinkingLevel, "low", "local Harness turns forward the selected thinking level like web");
    const accepted = harness.actions.find((action) => action.type === "turn-upsert").turn;
    const acceptedQueue = followupQueueItems([...turns, accepted], busy ? "active" : accepted.id, [optimistic]);
    assert.equal(acceptedQueue.length, busy ? 1 : 0, "acceptance replaces the optimistic queue item, never duplicates it");
    if (busy) {
      assert.equal(isSendQueueItem(acceptedQueue[0], optimistic), true);
      assert.equal(followupQueueItems([{ ...activeQueueTurn, status: "completed" }, { ...accepted, status: "running" }], accepted.id, [optimistic]).length, 0, "a started turn leaves the queue even if an optimistic snapshot is still present");
    }
  }
}
{
  // A send lands after the newest Turn: a window paged away from it shows the bubble at once, loads the tail, then submits.
  for (const fails of [false, true]) {
    let optimistic;
    const harness = sendHarness({
      view: { ...windowOf(1, 25, false, true) },
      loadLatestWindow: async () => { if (fails) throw new Error("offline"); return { turns: turnRange(71, 100), replaced: true }; },
      prompt: (body) => acceptedTurn(body, 101),
    });
    const request = harness.send("fixture", "Next", [], { onOptimistic: (message) => { optimistic = message; } });
    assert.ok(optimistic && isAwaitingSubmit(optimistic), "the bubble is drawn before the newest page is requested");
    assert.deepEqual(messagesInWindow([optimistic], harness.state.sessionViews.fixture).map((message) => message.id), [optimistic.id], "a detached window keeps the unsubmitted bubble at its end");
    if (fails) {
      await assert.rejects(request, /offline/);
      assert.deepEqual([harness.prompts.length, isFailedSend(harness.row("client"))], [0, true], "a send that cannot reach the tail fails on its bubble and is never submitted");
    } else {
      await flushSync();
      assert.equal(harness.actions.find((action) => action.type === "send-submit").turnSequence, 101, "the send takes the Turn after the newest one, not after the old window");
      await request;
    }
  }
}
assert.deepEqual(
  [["", "hello"], ["Draft", "more words"], ["First line\n", "second"], ["Ends with space ", "next"], ["今天", "天气不错"], ["你好，", "世界"], ["Use", "中文"], ["中文", "API"], ["keep", "  "]].map(([current, dictated]) => appendVoiceText(current, dictated)),
  ["hello", "Draft more words", "First line\nsecond", "Ends with space next", "今天天气不错", "你好，世界", "Use 中文", "中文 API", "keep"],
  "dictation keeps the user's line breaks and joins CJK without a space",
);
{
  const ask = { id: "ask", spaceId: "space", sessionId: "fixture", status: "pending", continuation: { status: "pending" } };
  const harness = sendHarness({ prompt: async () => ({ mode: "held", sessionId: "fixture", ask }) });
  await harness.send("fixture", "hold this");
  assert.deepEqual(harness.queryClient.getQueryData(asksKey("fixture")), [ask]);
  assert.equal(harness.actions.find((action) => action.type === "send-accepted").held, true);
  assert.equal(harness.actions.some((action) => action.type === "turn-upsert" || action.type === "send-failed"), false);
  const questions = { confirm: { type: "noul" }, score: { type: "score" }, tools: { type: "choice", multiple: true }, note: { type: "choice" } };
  const drafts = new Map([["confirm", { picks: [false] }], ["score", { picks: [0] }]]);
  assert.equal(askAnswers(questions, drafts), null, "every question needs an answer");
  const picks = togglePick(questions.tools, ["a"], "b");
  assert.deepEqual(togglePick(questions.tools, picks, "a"), ["b"]);
  drafts.set("tools", { picks, text: " both " });
  drafts.set("note", { text: " custom " });
  const answers = { confirm: { type: "noul", noul: false }, score: { type: "score", score: 0 }, tools: { type: "choices", choices: ["a", "b"], text: "both" }, note: { type: "text", text: "custom" } };
  assert.deepEqual(askAnswers(questions, drafts), answers);
  const stalled = { ...ask, status: "answered", answers, continuation: { status: "failed" } };
  rememberAsk(harness.queryClient, stalled);
  assert.deepEqual(harness.queryClient.getQueryData(asksKey("fixture")), [stalled]);
  const retry = { space: () => ({ session: () => ({ answerAsk: (id, value) => { assert.equal(id, ask.id); assert.deepEqual(value, answers); return { ...stalled, continuation: { status: "completed" } }; } }) }) };
  rememberAsk(harness.queryClient, await resolveAsk(retry, stalled, "retry", new Map()));
  assert.deepEqual(harness.queryClient.getQueryData(asksKey("fixture")), []);
}
{
  // Follow-ups: each send is its own bubble at once; they go out one at a time, each after the previous was accepted.
  const accepts = [];
  const harness = sendHarness({ ids: ["a", "b"], prompt: (body) => new Promise((resolve) => accepts.push(() => resolve(acceptedTurn(body, accepts.length)))) });
  const first = harness.send("fixture", "one");
  const second = harness.send("fixture", "two");
  assert.deepEqual([Boolean(harness.row("a")), Boolean(harness.row("b"))], [true, true], "both bubbles are on screen before the server answers either");
  assert.equal(isOptimisticFollowup(harness.row("b")), true, "a send behind another unaccepted one waits as a follow-up");
  await flushSync();
  assert.deepEqual(harness.prompts.map((body) => body.clientMessageId), ["a"], "the second send waits until the first is accepted");
  accepts[0]();
  await first;
  await flushSync();
  assert.deepEqual(harness.prompts.map((body) => body.clientMessageId), ["a", "b"], "the server receives the sends in the order they were made");
  assert.equal(harness.row("b").meta.optimistic, true, "accepting the first send leaves the second one's mark alone");
  accepts[1]();
  await second;
}
{
  // Realtime can bring the accepted Turn while the prompt response is still on its way: the next send goes then.
  const responses = [];
  const harness = sendHarness({ ids: ["a", "b"], prompt: (body) => body.clientMessageId === "a" ? new Promise((_resolve, reject) => responses.push(reject)) : acceptedTurn(body, 2) });
  const first = harness.send("fixture", "one");
  const second = harness.send("fixture", "two");
  await flushSync();
  harness.update({ turns: [queuedFollowup("turn-a", 1, { status: "running", meta: { clientMessageId: "a" } })], messages: harness.state.sessionViews.fixture.messages.filter((message) => message.meta?.clientMessageId !== "a") });
  await first;
  await second;
  assert.deepEqual(harness.prompts.map((body) => body.clientMessageId), ["a", "b"], "the realtime Turn counts as acceptance");
  responses[0](new Error("socket closed"));
  await flushSync();
  assert.equal(harness.actions.some((action) => action.type === "send-failed"), false, "a response that fails after its Turn arrived does not fail the send");
}
{
  // A failure stays on its bubble and holds the sends behind it until the user retries or deletes it.
  for (const action of ["delete", "retry"]) {
    let fail = true;
    const harness = sendHarness({ ids: ["a", "b", "retry"], prompt: async (body, count) => { if (body.clientMessageId === "a" && fail) throw new Error("Network down"); return acceptedTurn(body, count); } });
    const first = harness.send("fixture", "one");
    const second = harness.send("fixture", "two");
    await assert.rejects(first, /Network down/);
    await flushSync();
    assert.deepEqual([isFailedSend(harness.row("a")), harness.row("b").meta.optimistic, harness.row("b").meta.awaitingSubmit, harness.prompts.length], [true, true, true, 1], "the failed send does not take the next one down or let it go out on its own");
    fail = false;
    if (action === "delete") {
      harness.update({ messages: harness.state.sessionViews.fixture.messages.filter((message) => message.meta?.clientMessageId !== "a") });
    } else {
      void harness.send("fixture", "one", [], { retryOf: harness.row("a") });
    }
    await second;
    assert.deepEqual(harness.prompts.map((body) => body.clientMessageId), action === "delete" ? ["a", "b"] : ["a", "retry", "b"], action === "delete" ? "deleting the failed send lets the next one go" : "a retry goes out in the failed send's place, before the sends it held");
  }
}
{
  // While a Chat opens, a send shows its bubble but waits for complete history before it is numbered and submitted.
  const harness = sendHarness({ view: { historyLoaded: false, loading: true, turns: [] }, prompt: (body) => acceptedTurn(body, 4) });
  const request = harness.send("fixture", "early");
  await flushSync();
  assert.deepEqual([Boolean(harness.row("client")), harness.prompts.length], [true, 0], "the bubble is inserted, nothing is submitted from an incomplete history");
  assert.deepEqual(harness.readers, [["open", "fixture"]], "the waiting send holds the Chat open, so leaving the screen does not strand it");
  harness.update({ historyLoaded: true, loading: false, turns: turnRange(1, 3) });
  assert.equal(turnSequenceForMessage(harness.row("client")), 4, "history arriving late places the waiting bubble after it");
  await request;
  assert.deepEqual(harness.readers, [["open", "fixture"], ["close", "fixture"]], "and lets go once history is in");
  assert.equal(harness.actions.find((action) => action.type === "send-submit").turnSequence, 4);
}
{
  // An open that fails fails the waiting send on its bubble instead of leaving it sending forever.
  const harness = sendHarness({ view: { historyLoaded: false, loading: true }, prompt: (body) => acceptedTurn(body, 1) });
  const request = harness.send("fixture", "early");
  harness.update({ loading: false, error: "Loading Chat timed out" });
  await assert.rejects(request, /timed out/);
  assert.equal(isFailedSend(harness.row("client")), true);
}
{
  // Cache transitions of one send: its in-flight row becomes a failed row on failure and is removed on acceptance.
  for (const fails of [false, true]) {
    const saved = [];
    const deleted = [];
    const harness = sendHarness({
      prompt: (body) => { if (fails) throw new Error("Network down"); return acceptedTurn(body, 1); },
      saveMessages: async (_user, _session, rows) => { saved.push(rows); }, deleteMessages: async (_user, _session, ids) => { deleted.push(...ids); },
    });
    const request = harness.send("fixture", " Hello ", [photoDraft], { model: { provider: "openai", id: "gpt-5" }, harness: "codex" });
    if (!fails) {
      await request;
      assert.deepEqual(deleted, ["local-client"], "an accepted send removes its local cache row; the Turn's row replaces it");
      continue;
    }
    await assert.rejects(request, /Network down/);
    assert.deepEqual(harness.actions.map((action) => action.type), ["message-optimistic", "send-submit", "message-optimistic", "send-failed"]);
    const cachedFailure = saved.at(-1).at(-1);
    assert.deepEqual([cachedFailure.id, cachedFailure.meta.optimistic, isFailedSend(cachedFailure), cachedFailure.errorMessage, deleted.length], ["local-client", undefined, true, "Network down", 0], "the cache records the failure, so a restart shows a failed send instead of one stuck sending");
    assert.deepEqual(failedSendDraft(cachedFailure), { text: "Hello", attachments: [photoDraft], model: { provider: "openai", id: "gpt-5" }, harness: "codex" }, "retry resends the original text, attachments, model, and Harness");
  }
  // Retrying replaces the failed row: the cache upserts, so the send path must not write back the
  // view snapshot that still holds the row the retry just deleted.
  for (const fails of [false, true]) {
    const rowKey = (message) => typeof message.meta?.turnId === "string" ? `${message.meta.turnId}:${message.role}` : message.id;
    const failedRow = failedSendMessage({ id: "local-old", sessionId: "fixture", role: "user", sequence: 1, text: "Hello", content: [], meta: { optimistic: true, clientMessageId: "old", turnSequence: 1, sendDraft: { text: "Hello", attachments: [], model: null, harness: null } } }, "Network down");
    const cache = new Map([[rowKey(failedRow), failedRow]]);
    const write = async (_user, _session, rows) => { await null; for (const row of rows) cache.set(rowKey(row), row); };
    const remove = async (_user, _session, ids) => { await null; for (const id of ids) cache.delete(id); };
    const harness = sendHarness({ ids: ["new"], view: { messages: [failedRow] }, saveMessages: write, deleteMessages: remove, prompt: (body) => { if (fails) throw new Error("Still down"); return acceptedTurn(body, 1); } });
    const draft = failedSendDraft(failedRow);
    const retry = harness.send("fixture", draft.text, draft.attachments, { retryOf: failedRow });
    const again = harness.send("fixture", draft.text, draft.attachments, { retryOf: failedRow });
    if (fails) await assert.rejects(retry); else await retry;
    await again;
    await flushSync();
    assert.equal(harness.prompts.length, 1, "a second tap on the same retry sends nothing");
    assert.equal(cache.has("local-old"), false, "after a retry the cache no longer holds the old failed row, so a cold start cannot resend it");
    assert.deepEqual([...cache.keys()], fails ? ["local-new"] : [], fails ? "a retry that fails again leaves only its own failed row" : "an accepted retry leaves only the server's rows");
  }
  {
    // Cold open: a send accepted before the process died is claimed by its cached Turn row and leaves the cache.
    const deleted = [];
    const accepted = { id: "turn-3:user", role: "user", sequence: 5, meta: { turnId: "turn-3", turnSequence: 3, clientMessageId: "killed" } };
    const killed = { id: "local-killed", role: "user", sequence: 5, meta: { optimistic: true, clientMessageId: "killed", turnSequence: 3, sendDraft: { text: "hi", attachments: [], model: null, harness: null } } };
    const actions = [];
    const scope = {
      client: { space: () => ({ session: () => ({ turns: { listPaginated: () => new Promise(() => {}) } }) }) },
      openTokens: { current: new Map() },
      stateRef: { current: { sessions: [{ id: "session", spaceId: "space" }], spaces: [{ id: "space" }], sessionViews: { session: { messages: [], session: { id: "session", spaceId: "space" }, space: { id: "space" } } } } },
      dispatch: (action) => actions.push(action), loadMessages: async () => [accepted, killed],
      settleInterruptedSends, claimedFailedSends, mergeDisplayMessages, deleteMessages: async (_user, _session, ids) => { deleted.push(...ids); },
      isLocalSend, isFailedSend, sendQueueRef: { current: createSendQueue() },
      userKey: "test-user", recordSpaceVisit: () => {}, attachSessionRealtime: () => {}, refreshSession: async () => {}, messagesFromTurns: () => [],
      isLiveMessage: () => false, saveMessages: async () => {}, markChatEntry: () => {}, startChatEntry: () => {}, translate: (key) => key,
      withTimeout: (promise) => promise, displaySpaceName: (space) => space.name,
    };
    const open = new Function(...Object.keys(scope), ts.transpileModule(`return (${sessionCallbacks.loadSession});`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText)(...Object.values(scope));
    void open("session");
    await flushSync();
    assert.deepEqual(deleted, ["local-killed"], "the claimed failed row is removed from the cache, so later cold starts do not flash it");
  }
  // A process killed mid-send leaves its row marked in flight; the next cold open settles it.
  const inFlight = { id: "local-a", role: "user", sequence: 9, errorMessage: null, meta: { optimistic: true, clientMessageId: "a", turnSequence: 5, sendDraft: { text: "hi", attachments: [], model: null, harness: null } } };
  const legacy = { id: "local-b", role: "user", sequence: 11, meta: { optimistic: true, clientMessageId: "b" } };
  const history = { id: "turn:user", role: "user", sequence: 7, meta: { turnId: "turn" } };
  const settled = settleInterruptedSends([history, inFlight, legacy], "data.messageSendFailed");
  assert.deepEqual(settled.map((message) => [message.id, isFailedSend(message), message.meta.optimistic]), [["turn:user", false, undefined], ["local-a", true, undefined]], "no cached message stays sending forever: retryable ones fail, ones without a draft drop");
}
const reducerFunction = contextSource.statements.find((statement) => ts.isFunctionDeclaration(statement) && statement.name?.text === "reducer");
const reduceQueueFailure = new Function("failedSendMessage", "isFailedSend", "isLocalSend", "isAwaitingSubmit", "submitAwaitingSend", "mergeDisplayMessages", "recordDebugEvent", "updateView", "emptyView", ts.transpileModule(`${reducerFunction.getText(contextSource)}; return reducer;`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText)(failedSendMessage, isFailedSend, isLocalSend, isAwaitingSubmit, submitAwaitingSend, mergeDisplayMessages, () => {}, (state, id, patch) => ({ ...state, sessionViews: { ...state.sessionViews, [id]: { ...state.sessionViews[id], ...patch } } }), () => ({ messages: [] }));
{
  // Each send is confirmed on its own row: accepting one never clears another send's mark.
  const local = (id, extra = {}) => ({ id: `local-${id}`, role: "user", sequence: 9, meta: { optimistic: true, clientMessageId: id, turnSequence: 5, ...extra } });
  const two = { sessionViews: { fixture: { messages: [local("a"), local("b", { awaitingSubmit: true })], turns: [] } } };
  const held = reduceQueueFailure(two, { type: "send-accepted", sessionId: "fixture", clientMessageId: "a", held: true }).sessionViews.fixture.messages;
  assert.deepEqual(held.map((message) => message.id), ["local-b"], "a held prompt leaves no phantom Turn or failed send");
  const accepted = reduceQueueFailure(two, { type: "send-accepted", sessionId: "fixture", clientMessageId: "a" }).sessionViews.fixture.messages;
  assert.deepEqual(accepted.map((message) => [message.id, message.meta.optimistic]), [["local-a", undefined], ["local-b", true]], "only the accepted send loses its in-flight mark");
  const submitted = reduceQueueFailure(two, { type: "send-submit", sessionId: "fixture", clientMessageId: "b", turnSequence: 7, queuedFollowup: true }).sessionViews.fixture.messages.find((message) => message.id === "local-b");
  assert.deepEqual([submitted.meta.awaitingSubmit, submitted.meta.turnSequence, submitted.sequence, submitted.meta.queuedFollowup], [undefined, 7, 13, true], "submitting fixes the send's Turn number against complete history");
  // Leaving a paged-away window resets it, but a send's rows are only the send flow's to remove.
  const failed = failedSendMessage(local("c"), "x");
  const released = reduceQueueFailure({ sessionViews: { fixture: { hasMoreNewer: true, messages: [{ id: "turn:user", role: "user", meta: { turnId: "turn" } }, local("a"), failed] } } }, { type: "session-release", sessionId: "fixture" }).sessionViews.fixture.messages;
  assert.deepEqual(released.map((message) => message.id), ["local-a", "local-c"], "releasing a detached window keeps sends in flight and failed sends");
  const cachedCopy = { ...local("a"), meta: { ...local("a").meta, turnSequence: 2 } };
  const hydrated = reduceQueueFailure({ sessionViews: { fixture: { messages: [local("a")] } } }, { type: "session-cache", sessionId: "fixture", messages: [cachedCopy, { id: "cached", role: "assistant", sequence: 1, meta: {} }] }).sessionViews.fixture.messages;
  assert.deepEqual(hydrated.map((message) => [message.id, message.meta.turnSequence ?? null]), [["cached", null], ["local-a", 5]], "the cache never replaces a send this process still owns");
}
const failedQueuedMessage = { id: "upload", role: "user", sequence: 5, meta: { optimistic: true, queuedFollowup: true, clientMessageId: "failed", turnSequence: 3 } };
{
  // A failed send is one bubble that carries its own retry: no banner, no composer refill, no queue item.
  const failed = reduceQueueFailure({ sessionViews: { fixture: { messages: [failedQueuedMessage], error: null } } }, { type: "send-failed", sessionId: "fixture", clientMessageId: "failed", message: "Upload failed" }).sessionViews.fixture;
  const [bubble] = failed.messages;
  assert.deepEqual([failed.error, bubble.errorMessage, isFailedSend(bubble), bubble.meta.optimistic, bubble.meta.queuedFollowup, bubble.meta.turnSequence], [null, "Upload failed", true, undefined, undefined, undefined], "a failed send leaves the queue and the Turn order as one failed bubble, without a view error");
  assert.equal(followupQueueItems([], null, failed.messages).length, 0, "a failed follow-up is not still waiting in the queue");
  assert.equal(nextTurnSequence([], failed.messages), 1, "a failed send does not hold on to the Turn number the next accepted send gets");
  assert.equal(reduceQueueFailure({ sessionViews: { fixture: { messages: [], error: null } } }, { type: "send-failed", sessionId: "fixture", clientMessageId: "none", message: "offline" }).sessionViews.fixture.error, null, "a send that failed before its bubble existed does not raise the loading banner");
  assert.deepEqual(reduceQueueFailure({ sessionViews: { fixture: { messages: [bubble, { id: "kept", role: "user", meta: {} }] } } }, { type: "send-discard", sessionId: "fixture", messageId: "upload" }).sessionViews.fixture.messages.map((message) => message.id), ["kept"], "deleting a failed send removes only that bubble");
  assert.deepEqual(reduceQueueFailure({ sessionViews: { fixture: { messages: [{ id: "kept", role: "user", meta: {} }] } } }, { type: "send-discard", sessionId: "fixture", messageId: "kept" }).sessionViews.fixture.messages.length, 1, "only failed sends can be discarded locally");
  // A send the server accepted but whose response was lost comes back as a Turn and replaces the failed bubble.
  const accepted = { id: "turn-3:user", role: "user", sequence: 5, meta: { turnId: "turn-3", turnSequence: 3, clientMessageId: "failed" } };
  assert.deepEqual(mergeDisplayMessages([accepted], [bubble]).map((message) => message.id), ["turn-3:user"]);
  assert.deepEqual(mergeDisplayMessages([{ ...accepted, meta: { ...accepted.meta, clientMessageId: "other" } }], [bubble]).map((message) => message.id).sort(), ["turn-3:user", "upload"], "an unrelated Turn with the same number keeps the failed bubble");
  // Failure is matched by clientMessageId alone, never on a row the server already accepted.
  const cleared = { id: "local-c", role: "user", sequence: 5, meta: { clientMessageId: "c" } };
  const afterClear = reduceQueueFailure({ sessionViews: { fixture: { messages: [cleared, { ...accepted, meta: { ...accepted.meta, clientMessageId: "c" } }] } } }, { type: "send-failed", sessionId: "fixture", clientMessageId: "c", message: "Network down" }).sessionViews.fixture.messages;
  assert.deepEqual(afterClear.map((message) => [message.id, isFailedSend(message)]), [["local-c", true], ["turn-3:user", false]], "a send whose in-flight mark was cleared still fails visibly; the server's Turn row is untouched");
  // A cold open shows the cache before the server answers: an accepted send must not sit beside its settled failed row.
  const cachedFailed = failedSendMessage({ id: "local-failed", role: "user", sequence: 5, meta: { optimistic: true, clientMessageId: "failed", turnSequence: 3, sendDraft: { text: "hi", attachments: [], model: null, harness: null } } }, "x");
  const coldCache = reduceQueueFailure({ sessionViews: { fixture: { messages: [] } } }, { type: "session-cache", sessionId: "fixture", messages: [accepted, cachedFailed] }).sessionViews.fixture.messages;
  assert.deepEqual(coldCache.map((message) => message.id), ["turn-3:user"], "the cached Turn row claims its failed send before the network answers");
  assert.deepEqual(claimedFailedSends([accepted, cachedFailed], coldCache), ["local-failed"], "a claimed failed row is identified for deletion from the cache");
}
const cachedOpen = reduceQueueFailure({ sessionViews: { fixture: { messages: [], catchingUp: false } } }, { type: "session-cache", sessionId: "fixture", messages: [{ id: "cached", sequence: 1 }] });
assert.equal(cachedOpen.sessionViews.fixture.catchingUp, true, "cached history on screen waits visibly for the server tail");
assert.equal(reduceQueueFailure(cachedOpen, { type: "session-start", sessionId: "fixture" }).sessionViews.fixture.catchingUp, false, "a restarted open does not inherit an abandoned catch-up");
assert.equal(reduceQueueFailure({ sessionViews: { fixture: { catchingUp: false } } }, { type: "session-refresh-start", sessionId: "fixture", silent: true, catchUp: true }).sessionViews.fixture.catchingUp, true);
assert.equal(reduceQueueFailure({ sessionViews: { fixture: { catchingUp: false } } }, { type: "session-refresh-start", sessionId: "fixture", silent: true }).sessionViews.fixture.catchingUp, false, "the periodic tail poll must not flash the catch-up loader");
assert.equal(reduceQueueFailure({ sessionViews: { fixture: { catchingUp: true } } }, { type: "session-error", sessionId: "fixture", message: "x" }).sessionViews.fixture.catchingUp, false);
{
  const pagedAway = { ...windowOf(1, 25, false, true), messages: [{ id: "old" }], historyLoaded: true, oldestCursor: 1, newestCursor: 25, session: { id: "fixture" } };
  const released = reduceQueueFailure({ sessionViews: { fixture: pagedAway } }, { type: "session-release", sessionId: "fixture" }).sessionViews.fixture;
  assert.deepEqual([released.turns.length, released.messages.length, released.historyLoaded, released.hasMoreNewer, released.newestCursor], [0, 0, false, false, null], "leaving a Chat paged away from the tail reopens it on the latest turns");
  assert.equal(released.session, pagedAway.session);
  const atTail = { sessionViews: { fixture: { ...windowOf(1, 25, false, false), messages: [], historyLoaded: true } } };
  assert.equal(reduceQueueFailure(atTail, { type: "session-release", sessionId: "fixture" }), atTail, "a window at the tail stays warm for the next open");
  assert.equal(reduceQueueFailure({ sessionViews: { fixture: { ...pagedAway, refreshing: true } } }, { type: "session-release", sessionId: "fixture" }).sessionViews.fixture.refreshing, false, "a release also drops the spinner of a paged-away window");
  const contextFunction = (name) => contextSource.statements.find((statement) => ts.isFunctionDeclaration(statement) && statement.name?.text === name).getText(contextSource);
  const viewScope = {
    emptyView: () => ({ messages: [], turns: [], hasMoreOlder: false, hasMoreNewer: false, windowGeneration: 0, stream: null }),
    mergeTurnWindows, turnWindowsJoin, turnFitsWindow, latestTurn, mergeDisplayMessages, messagesFromTurns, turnSequenceForMessage,
    isTerminalTurnStatus, isActiveTurnStatus, pendingStreamForTurn, streamRecoveryFromTail,
    preferNewerSession: (_current, incoming) => incoming, isListedSession: (session) => !session.archivedAt,
    updateView: (state, id, patch) => ({ ...state, sessionViews: { ...state.sessionViews, [id]: { ...state.sessionViews[id], ...patch } } }),
    updateLatestTurn: (state, id, turn) => ({ ...state, sessionLatestTurns: { ...state.sessionLatestTurns, [id]: turn ?? state.sessionLatestTurns?.[id] } }),
    isLiveMessage: (message) => message.meta?.optimistic === true || message.meta?._mobileLive === true || isFailedSend(message),
    failedSendMessage, isFailedSend,
    recordDebugEvent: () => {}, sortByRecent: (rows) => rows,
  };
  const reduceView = new Function(...Object.keys(viewScope), ts.transpileModule(`${contextFunction("turnClientMessageId")}\n${contextFunction("mergeTurnRecords")}\n${reducerFunction.getText(contextSource)}; return reducer;`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText)(...Object.values(viewScope));
  const viewOf = (window) => ({ sessionViews: { fixture: { ...window, messages: [], windowGeneration: 0, stream: null } }, sessionLatestTurns: {} });
  // A finalized turn's refresh is still in flight when the closed Chat is released; its end is dropped as stale.
  const orphaned = [
    { type: "session-refresh-start", sessionId: "fixture" },
    { type: "session-release", sessionId: "fixture" },
    { type: "session-refresh-start", sessionId: "fixture", silent: true, catchUp: true },
    { type: "session-refresh-end", sessionId: "fixture", silent: true },
  ].reduce(reduceView, viewOf(windowOf(71, 100, true, false))).sessionViews.fixture;
  assert.equal(orphaned.refreshing, false, "a release drops the pull spinner of a refresh whose end it orphaned, so the reopened Chat settles");
  const tailView = viewOf(windowOf(71, 100, true, false));
  const jumped = reduceView(tailView, { type: "session-window-success", sessionId: "fixture", turns: turnRange(1, 25), hasMoreOlder: false, hasMoreNewer: true }).sessionViews.fixture;
  assert.deepEqual([jumped.turns[0].sequence, jumped.turns.at(-1).sequence, jumped.hasMoreNewer, jumped.newestCursor, jumped.windowGeneration], [1, 25, true, 25, 0], "a jump far from the loaded turns pages forward from its own window, not across a gap; the turn jump places it itself");
  const latest = reduceView(viewOf(windowOf(1, 25, false, true)), { type: "session-window-success", sessionId: "fixture", turns: turnRange(71, 100), hasMoreOlder: true, hasMoreNewer: false, newest: true }).sessionViews.fixture;
  assert.deepEqual([latest.turns[0].sequence, latest.turns.length, latest.hasMoreOlder, latest.hasMoreNewer, latest.windowGeneration], [71, 30, true, false, 1], "jumping to latest loads the newest page in one request and lays it out fresh");
  const reattached = reduceView(viewOf(windowOf(60, 80, true, true)), { type: "session-window-success", sessionId: "fixture", turns: turnRange(71, 100), hasMoreOlder: true, hasMoreNewer: false, newest: true }).sessionViews.fixture;
  assert.deepEqual([reattached.turns.length, reattached.hasMoreNewer, reattached.windowGeneration], [41, false, 0], "a newest page that reaches the window extends it in place");
  const outrun = reduceView(viewOf(windowOf(1, 30, false, false)), { type: "session-refresh-end", sessionId: "fixture", silent: true, turns: turnRange(51, 80), messages: [], hasMoreOlder: true, hasMoreNewer: false }).sessionViews.fixture;
  assert.equal(outrun.windowGeneration, 1, "a tail refresh that replaced an outrun window lays the new one out fresh");
  const running = { ...turnRange(101, 101)[0], status: "running" };
  const detachedUpsert = reduceView(viewOf(windowOf(1, 25, false, true)), { type: "turn-upsert", sessionId: "fixture", turn: running });
  assert.deepEqual([detachedUpsert.sessionViews.fixture.turns.length, detachedUpsert.sessionViews.fixture.turns.at(-1).sequence, detachedUpsert.sessionViews.fixture.stream?.turnId, detachedUpsert.sessionLatestTurns.fixture.sequence], [25, 25, running.id, 101], "a Turn past a window paged away from the tail waits for the page that reaches it; status and the live reply still follow it");
  assert.equal(reduceView(tailView, { type: "turn-upsert", sessionId: "fixture", turn: running }).sessionViews.fixture.turns.at(-1).sequence, 101, "a window at the tail grows with new Turns");

  // Selector subscriptions: a token batch may only reach this Chat's stream subscribers.
  const storeSource = ["shallowEqual", "sameSessionViewSummary", "summarizeSessionView", "sameViewHistories", "createSelectionCache"].map((name) => contextFunction(name).replace(/^export /, "")).join("\n");
  const { shallowEqual, sameSessionViewSummary, summarizeSessionView, sameViewHistories, createSelectionCache } = new Function("LOADING_VIEW", "translate", ts.transpileModule(`${storeSource}\nreturn { shallowEqual, sameSessionViewSummary, summarizeSessionView, sameViewHistories, createSelectionCache };`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText)({ loading: true }, (key) => key);
  const streamScope = { ...viewScope, liveStreamStatusFromPatch, hasFinalAssistantForTurn, displaySpaceName: (item) => item.name };
  const reduceStream = new Function(...Object.keys(streamScope), ts.transpileModule(`${contextFunction("turnClientMessageId")}\n${contextFunction("mergeTurnRecords")}\n${contextFunction("mergeSessionItem")}\n${reducerFunction.getText(contextSource)}; return reducer;`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText)(...Object.values(streamScope));
  const liveStream = { status: "streaming", turnId: "turn-live", messageId: null, contentBlocks: [{ type: "text", text: "Hel" }], intermediateMessages: [], runtimePhase: null, runtimeProvider: null, runtimeModel: null };
  const before = { ...viewOf(windowOf(1, 25, false, false)), sessions: [{ id: "fixture" }], spaces: [], sessionForks: {}, sessionTurnStatuses: {}, sessionLatestTurns: { fixture: { id: "turn-live", status: "running" } } };
  before.sessionViews.fixture.stream = liveStream;
  const batch = reduceStream(before, { type: "stream-state", sessionId: "fixture", stream: { ...liveStream, contentBlocks: [{ type: "text", text: "Hello" }] } });
  assert.notEqual(batch.sessionViews.fixture.stream, liveStream, "the batch reaches the stream subscribers");
  for (const key of ["sessions", "spaces", "sessionForks", "sessionLatestTurns", "sessionTurnStatuses"]) assert.equal(batch[key], before[key], `a stream batch keeps state.${key}, so list and tab selectors skip it`);
  assert.ok(sameSessionViewSummary(summarizeSessionView(before.sessionViews.fixture), summarizeSessionView(batch.sessionViews.fixture)), "the Chat body skips a batch that keeps the stream's turn and phase");
  assert.ok(sameViewHistories(before.sessionViews, batch.sessionViews), "personal Space activity skips stream-only updates");
  const settled = reduceStream(batch, { type: "stream-state", sessionId: "fixture", stream: { ...liveStream, status: "failed" } });
  assert.equal(sameSessionViewSummary(summarizeSessionView(batch.sessionViews.fixture), summarizeSessionView(settled.sessionViews.fixture)), false, "a stream phase change re-renders the Chat body");
  const cleared = reduceStream(batch, { type: "stream-clear", sessionId: "fixture" });
  assert.equal(sameSessionViewSummary(summarizeSessionView(batch.sessionViews.fixture), summarizeSessionView(cleared.sessionViews.fixture)), false, "clearing the stream re-renders the Chat body");
  const grown = reduceStream(batch, { type: "turn-upsert", sessionId: "fixture", turn: { ...turnRange(26, 26)[0], id: "turn-live", status: "running" } });
  assert.equal(sameSessionViewSummary(summarizeSessionView(batch.sessionViews.fixture), summarizeSessionView(grown.sessionViews.fixture)), false, "turn history changes still re-render the Chat body");
  assert.equal(sameViewHistories(batch.sessionViews, grown.sessionViews), false);
  assert.equal(summarizeSessionView(undefined).loading, true, "an unopened Chat renders as loading");

  const store = createStore(() => ({ state: before }));
  let notified = 0;
  const unsubscribe = store.subscribe(() => notified++);
  const cache = createSelectionCache();
  const selectRow = ({ state }) => ({ latest: state.sessionLatestTurns.fixture, live: state.sessionViews.fixture?.stream?.status ?? null });
  const read = cache.reader(selectRow, shallowEqual);
  const first = read(store.getState());
  cache.commit(first);
  store.setState({ state: batch });
  assert.equal(notified, 1);
  assert.equal(read(store.getState()), first, "an equal selection keeps its reference, so the store hook skips the render");
  assert.equal(cache.reader((app) => selectRow(app), shallowEqual)(store.getState()), first, "a re-created inline selector reuses the committed selection");
  store.setState({ state: settled });
  assert.notEqual(read(store.getState()), first, "a changed slice produces a new selection");
  unsubscribe();

  // New Chat hand-off: `sendNewMessage` seeds the view, and the ChatContent mounted in the same
  // commit opens it from `useSession`'s layout effect, which runs before any provider layout effect.
  assert.equal(stateSyncHook, "store", "reducer updates land in the store synchronously and `stateRef` reads it");
  const space = { id: "space", name: "Space", slug: "space" };
  const handoffStore = createStore(() => ({ state: { sessions: [], spaces: [space], sessionViews: {}, sessionLatestTurns: {}, sessionTurnStatuses: {}, sessionForks: {} } }));
  const providerStateRef = { get current() { return handoffStore.getState().state; } };
  const userTurn = { ...turnRange(1, 1)[0], id: "turn-new", status: "running", userText: "hi" };
  const sendNewScope = {
    client: { space: () => ({ prompt: async () => ({ mode: "immediate", session: { id: "new-chat", spaceId: "space" }, turn: userTurn }) }) },
    stateRef: providerStateRef, dispatch: (action) => handoffStore.setState(({ state }) => ({ state: reduceStream(state, action) })), translate: (key) => key, newId: () => "client-message",
    buildPromptContent: async () => [{ type: "text", text: "hi" }], attachmentUploads: null, claimAttachmentUpload: () => {}, displaySpaceName: (item) => item.name, withFallbackUserContent: (turn) => turn,
    messagesFromTurns: (turns) => turns.map((turn) => ({ id: `${turn.id}:user`, role: "user", sequence: turn.sequence, meta: { turnId: turn.id, turnSequence: turn.sequence } })),
    saveSessions: async () => {}, saveMessages: async () => {}, queryClient: { invalidateQueries: async () => {} }, userKey: "test-user",
    optimisticSend: optimisticSendFn, userUuid: "user",
  };
  const sendNew = new Function(...Object.keys(sendNewScope), ts.transpileModule(`return (${sessionCallbacks.sendNewMessage});`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText)(...Object.values(sendNewScope));
  let pendingNew = null;
  const started = sendNew("space", "hi", [], { onOptimistic: (message) => { pendingNew = message; } });
  assert.deepEqual([pendingNew?.meta.clientMessageId, pendingNew?.meta.optimistic, pendingNew?.sessionId, messageRowKey(pendingNew)], ["client-message", true, "", "1:user"], "the first message of a new Chat is a bubble before any request; it has no Chat id and keys like the Turn that replaces it");
  assert.equal(Object.keys(handoffStore.getState().state.sessionViews).length, 0, "no Chat is invented for it locally");
  assert.deepEqual(await started, { sessionId: "new-chat", held: false });
  const askCache = new QueryClient();
  const held = { id: "q", sessionId: "held-chat", status: "pending" };
  const sendHeld = compileCallback(sessionCallbacks.sendNewMessage, {
    ...sendNewScope, queryClient: askCache, rememberAsk,
    client: { space: () => ({ prompt: async () => ({ mode: "held", sessionId: held.sessionId, ask: held }) }) },
  });
  assert.deepEqual(await sendHeld("space", "hi"), { sessionId: "held-chat", held: true });
  assert.deepEqual(askCache.getQueryData(asksKey("held-chat")), [held]);
  assert.equal(providerStateRef.current.sessionViews["held-chat"], undefined, "a held first send opens the server Chat without inventing a Turn");
  const mountedView = createSelectionCache().reader((app) => summarizeSessionView(app.state.sessionViews["new-chat"]), sameSessionViewSummary)(handoffStore.getState());
  assert.deepEqual([mountedView.loading, Boolean(mountedView.session), mountedView.historyLoaded, mountedView.messages.length], [false, true, true, 1], "the Chat mounted with the new id paints the seeded turn, not the opening placeholder");
  const opened = [];
  const refreshes = [];
  const openScope = {
    client: {}, openTokens: { current: new Map() }, stateRef: providerStateRef, dispatch: (action) => opened.push(action),
    markChatEntry: () => {}, recordSpaceVisit: () => {}, attachSessionRealtime: () => {}, refreshSession: async (id, options) => { refreshes.push([id, options]); },
    loadMessages: async () => { throw new Error("memory owns the seeded Chat"); },
  };
  const openSeeded = new Function(...Object.keys(openScope), ts.transpileModule(`return (${sessionCallbacks.loadSession});`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText)(...Object.values(openScope));
  await openSeeded("new-chat");
  assert.deepEqual(opened, [], "opening the new Chat in its mount commit keeps the seeded view instead of restarting it as loading");
  assert.deepEqual(refreshes, [["new-chat", { silent: true, catchUp: true }]], "it continues in place with a silent catch-up");
  assert.equal(shallowEqual([1, 2], [1, 2]), true);
  assert.equal(shallowEqual([1, 2], { 0: 1, 1: 2 }), false);
  assert.equal(shallowEqual({ a: 1 }, { a: 1, b: undefined }), false);
}
{
  // The response replaces messages and clears catchingUp in one commit, so the baseline must
  // already exist in that render or the new rows paint once before they could fade in.
  const slots = [];
  let cursor = 0;
  let pendingRender = false;
  const hooks = {
    useState: (initial) => { const index = cursor++; if (!(index in slots)) slots[index] = initial; return [slots[index], (value) => { slots[index] = typeof value === "function" ? value(slots[index]) : value; pendingRender = true; }]; },
    useEffect: () => {},
  };
  const catchUpHook = loadChromeComponent("../src/components/use-chat-catch-up.ts", "useChatCatchUp", { ...hooks, CATCH_UP_LOADER_DELAY_MS: 300, ARRIVAL_WINDOW_MS: 800, messageRowKey, useDelayedStatus: () => null });
  const isCatchUpArrival = loadChromeComponent("../src/components/use-chat-catch-up.ts", "isCatchUpArrival", { messageRowKey });
  const render = (catchingUp, messages) => { let result; do { pendingRender = false; cursor = 0; result = catchUpHook(catchingUp, messages); } while (pendingRender); return result; };
  const cached = [{ id: "a" }, { id: "b" }];
  assert.equal(render(true, cached).showLoader, false, "a catch-up shows its loader only after the delay");
  const landed = render(false, [...cached, { id: "c" }, { id: "local", meta: { optimistic: true } }]);
  assert.ok(landed.arrivalBaseline, "the arrival baseline survives the commit that ends the catch-up");
  assert.deepEqual([...cached, { id: "c" }, { id: "local", meta: { optimistic: true } }].filter((message) => isCatchUpArrival(landed.arrivalBaseline, message)).map((message) => message.id), ["c"], "only rows the response added fade in; local sends keep their own entrance");
  slots.length = 0;
  const cachedTurn = { id: "cached-row", role: "assistant", meta: { turnId: "turn", turnSequence: 4 } };
  render(true, [cachedTurn]);
  const reconciled = render(false, [{ ...cachedTurn, id: "turn:assistant" }, { id: "turn-5:user", role: "user", meta: { turnSequence: 5 } }]);
  assert.deepEqual([{ ...cachedTurn, id: "turn:assistant" }, { id: "turn-5:user", role: "user", meta: { turnSequence: 5 } }].filter((message) => isCatchUpArrival(reconciled.arrivalBaseline, message)).map((message) => message.id), ["turn-5:user"], "the server copy of a cached row is the same row, not an arrival that fades in again");
  slots.length = 0;
  assert.equal(render(true, []).arrivalBaseline, null, "a cold open with nothing on screen has nothing to arrive after");
}
const cachedSends = [];
const saveQueueMessages = loadChromeComponent("../src/data/local-db.ts", "saveMessages", {
  cachedMessageRow: loadChromeComponent("../src/data/local-db.ts", "cachedMessageRow", { turnSequenceForMessage }),
  writeTransaction: (db, task) => db.withTransactionAsync(task),
  database: async () => ({
    withTransactionAsync: async (action) => action(),
    prepareAsync: async () => ({ executeAsync: async (...args) => cachedSends.push(args), finalizeAsync: async () => {} }),
  }),
});
await saveQueueMessages("user", "fixture", [failedQueuedMessage, { id: "accepted", role: "user", meta: { clientMessageId: "accepted" } }, { id: "step", role: "assistant", meta: { messageKind: "assistant_intermediate" } }]);
assert.deepEqual(cachedSends.map((args) => args[2]), ["upload", "accepted"], "a queued follow-up is cached like any send, so a process killed mid-send settles it into a failed bubble");
{
  const killedFollowup = { ...JSON.parse(cachedSends[0][4]), meta: { ...failedQueuedMessage.meta, awaitingSubmit: true, sendDraft: { text: "more", attachments: [], model: null, harness: null } } };
  const [settled] = settleInterruptedSends([killedFollowup], "x");
  assert.deepEqual([isFailedSend(settled), isOptimisticFollowup(settled), settled.meta.awaitingSubmit], [true, false, undefined], "a follow-up killed before it was accepted comes back as a failed bubble in the thread, never stuck sending");
}
assert.equal(followupPreviewText({ userText: null, userContent: [{ type: "image", _meta: { filename: "photo.png" } }] }), "photo.png");
assert.deepEqual(
  queuedFollowupTurns([
    { id: "running", sequence: 2, status: "running", intent: "followup", userText: "now", createdAt: "2026-09-01T00:00:00.000Z" },
    queuedFollowup("b", 4),
    queuedFollowup("a", 3),
    queuedFollowup("steer", 5, { intent: "steer" }),
    queuedFollowup("done", 6, { status: "cancelled" }),
  ], "running").map((turn) => turn.id),
  ["a", "b", "steer"],
);
assert.deepEqual(queuedFollowupTurns([queuedFollowup("active", 7)], "active"), []);
for (const status of ["completed", "failed", "interrupted", "merged", "cancelled"]) {
  const finished = queuedFollowup("finished", 8, { status });
  assert.deepEqual(
    queuedFollowupTurns([finished, queuedFollowup("new", 9)], "finished"),
    [],
    `${status} stream references must not put a new message in the follow-up queue`,
  );
  assert.deepEqual(
    queuedFollowupTurns([finished, queuedFollowup("running", 9, { status: "running" }), queuedFollowup("next", 10)], "finished").map((turn) => turn.id),
    ["next"],
    "a stale stream reference must not hide the queue behind an actually running turn",
  );
}
// A stale queued record after the previous turn completed is not a live queue: nothing is running to steer.
assert.deepEqual(queuedFollowupTurns([
  { id: "finished", sequence: 8, status: "completed", intent: "followup", userText: "done", createdAt: "2026-09-01T00:00:00.000Z" },
  queuedFollowup("stale", 9),
], null), []);
assert.deepEqual(queuedFollowupTurns([
  { id: "running", sequence: 10, status: "running", intent: "followup", userText: "now", createdAt: "2026-09-01T00:00:00.000Z" },
  queuedFollowup("next", 11),
], null).map((turn) => turn.id), ["next"]);
assert.equal(followupPreviewText({ userText: "  hello\n\n world  " }), "hello world");
assert.equal(followupPreviewText({ userText: "   " }), "Follow-up");
assert.equal(followupPreviewText({ userText: null }), "Follow-up");

assert.deepEqual(resolveMessageLink("cohub://spaces/241ec263-bd4f-47d6-b459-35b4219e0c23"), { kind: "space", spaceId: "241ec263-bd4f-47d6-b459-35b4219e0c23" });
assert.deepEqual(resolveMessageLink("cohub://spaces/241ec263-bd4f-47d6-b459-35b4219e0c23/sessions/81816f3f-02fa-4b71-b775-ba64a5759c8f"), { kind: "session", spaceId: "241ec263-bd4f-47d6-b459-35b4219e0c23", sessionId: "81816f3f-02fa-4b71-b775-ba64a5759c8f" });
assert.deepEqual(resolveMessageLink("https://cohub.live/spaces/241ec263-bd4f-47d6-b459-35b4219e0c23/sessions/81816f3f-02fa-4b71-b775-ba64a5759c8f?turn=3"), { kind: "session", spaceId: "241ec263-bd4f-47d6-b459-35b4219e0c23", sessionId: "81816f3f-02fa-4b71-b775-ba64a5759c8f" });
assert.deepEqual(resolveMessageLink("/workspace/avatars/out/contact-sheet.png"), { kind: "file", path: "avatars/out/contact-sheet.png" }, "the files API takes workspace-relative paths");
assert.deepEqual(resolveMessageLink("https://example.com/x"), { kind: "external", url: "https://example.com/x" });
assert.equal(resolveMessageLink("javascript:alert(1)"), null);
assert.equal(resolveMessageLink(""), null);
assert.equal(MESSAGE_LINK_ORIGIN_SOURCE, COHUB_WEB_ORIGIN_SOURCE, "message links and composer link conversion accept the same Cohub origins");
for (const origin of ["https://cohub.run", "https://dev.cohub.live", "https://www.cohub.live", "http://localhost:5173"]) {
  assert.deepEqual(resolveMessageLink(`${origin}/spaces/241ec263-bd4f-47d6-b459-35b4219e0c23`), { kind: "space", spaceId: "241ec263-bd4f-47d6-b459-35b4219e0c23" }, origin);
}
assert.deepEqual(resolveMessageLink("https://cohub.live.evil.example/spaces/241ec263-bd4f-47d6-b459-35b4219e0c23"), { kind: "external", url: "https://cohub.live.evil.example/spaces/241ec263-bd4f-47d6-b459-35b4219e0c23" }, "lookalike hosts stay external");
assert.deepEqual(resolveMessageLink("cohub://apps/alice/studio/pulsewall?view=board"), { kind: "external", url: "https://cohub.live/alice/studio/w/pulsewall?view=board" });
assert.equal(resolveMessageLink("out/a.png"), null, "relative links keep their dispatch; only image targets resolve against the Space root");
assert.equal(workspaceFilePath("out/a.png"), "out/a.png");
assert.equal(workspaceFilePath("workspace/out/./b/../a.png"), "out/a.png");
for (const notFile of ["#top", "//cdn.example/a.png", "www.example.com/a.png", "name@example.com", "../etc/passwd", "/workspace/../x.png", "/tmp/a.png", "~/notes.png", "/workspace", "data:image/png;base64,AA"]) assert.equal(workspaceFilePath(notFile), null, notFile);

// Sandbox images in a reply: both `![]()` and `[]()` resolve; code, URLs, and non-images do not.
{
  const reply = "![商品页](/workspace/tb7.jpg)\n[酷态科15号 SE SKU](/workspace/tb11.jpg) and [again](tb7.jpg)\n`![x](/workspace/code.png)` [doc](/workspace/a.pdf) ![web](https://example.com/w.png) /workspace/plain.png\n```\n![x](/workspace/fenced.png)\n```\n![](<out/my shot.webp> \"t\") \\[x](/workspace/escaped.png)";
  const parsed = messageMarkdownImages(reply);
  assert.deepEqual(parsed.images, ["tb7.jpg", "tb11.jpg", "out/my shot.webp"]);
  assert.equal(parsed.markdown, "[商品页](/workspace/tb7.jpg)\n[酷态科15号 SE SKU](/workspace/tb11.jpg) and [again](tb7.jpg)\n`![x](/workspace/code.png)` [doc](/workspace/a.pdf) ![web](https://example.com/w.png) /workspace/plain.png\n```\n![x](/workspace/fenced.png)\n```\n[my shot.webp](</workspace/out/my shot.webp> \"t\") \\[x](/workspace/escaped.png)", "sandbox images become links; everything else is untouched");
  assert.deepEqual(messageMarkdownImages("![商品页](/workspace/tb").images, [], "a half-streamed path is not an image");
  assert.deepEqual(messageMarkdownImages("``a ` ![x](/workspace/in.png) ``").images, [], "a code span closes on a matching run");
  assert.deepEqual(messageMarkdownImages("- Example:\n    ```md\n    ![x](/workspace/a.png)\n    ```\n> ```\n> ![y](/workspace/b.png)\n> ```\n```js```\n![z](/workspace/run_(1).png)").images, ["run_(1).png"], "fences in lists and quotes are code; balanced parentheses stay in the path");
  assert.equal(workspaceFilePath("/workspace/out/../a.png"), "a.png");
  assert.deepEqual(messageMarkdownImages("Example:\n\n    ![x](/workspace/indented.png)\n\n- item\n\n    ![y](/workspace/continued.png)\n\n> text\n>\n>     ![q](/workspace/quoted-code.png)").images, ["continued.png"], "indented code is code; a list item's continuation is not");
  const nested = messageMarkdownImages("![x](/workspace/a_(1_(2)).png) ![e](/workspace/b\\(1\\).png (title))");
  assert.deepEqual(nested.images, ["a_(1_(2)).png", "b(1).png"]);
  assert.equal(nested.markdown, "[x](/workspace/a_(1_(2)).png) [e](/workspace/b\\(1\\).png (title))");
  const multilineCode = "Inline example: `some code\n![x](/workspace/a.png)\nmore code` then ![y](/workspace/b.avif)\n\n`open\n\n![z](/workspace/c.png)";
  const multiline = messageMarkdownImages(multilineCode);
  assert.deepEqual(multiline.images, ["b.avif", "c.png"], "a code span runs across a paragraph's lines and ends with it");
  assert.equal(multiline.markdown, "Inline example: `some code\n![x](/workspace/a.png)\nmore code` then [y](/workspace/b.avif)\n\n`open\n\n[z](/workspace/c.png)");
  const escaped = messageMarkdownImages("\\` literal `some code\n![x](/workspace/a.png)\nmore code`");
  assert.deepEqual(escaped.images, [], "an escaped backtick does not open a code span");
  const labels = messageMarkdownImages("[![`screen`](/workspace/a.png)](https://example.com) ![a [b]](/workspace/b.png) Note [draft: ![x](/workspace/c.png)");
  assert.deepEqual(labels.images, ["a.png", "b.png", "c.png"]);
  assert.equal(labels.markdown, "[`screen`](https://example.com) [a [b]](/workspace/b.png) Note [draft: [x](/workspace/c.png)", "labels with code or brackets are whole; an unclosed bracket is not a link");
  const titled = messageMarkdownImages("![web](https://example.com/a.png \"Example: [file](/workspace/private.png)\") ![![a](/workspace/x.png)](/workspace/y.png)\n\n![x](/workspace/a.png \"title `\")\n[![y](/workspace/b.png \"title `\")](https://example.com)");
  assert.deepEqual(titled.images, ["y.png", "x.png"], "titles are not content; a code span opened in a title breaks the link as md4c parses it");
  assert.equal(titled.markdown, "![web](https://example.com/a.png \"Example: [file](/workspace/private.png)\") [a](/workspace/y.png)\n\n![x](/workspace/a.png \"title `\")\n[![y](/workspace/b.png \"title `\")](https://example.com)", "an image in an image's label flattens to text when the outer one becomes a link");
  const contained = messageMarkdownImages("![shot](/workspace/a.png \"the `main` view\") [![plot](/workspace/plot.png \"by `plot()`\")](https://example.com)");
  assert.deepEqual(contained.images, ["a.png", "plot.png"], "a code span wholly inside a title leaves the image intact");
  assert.equal(contained.markdown, "[shot](/workspace/a.png \"the `main` view\") [plot](https://example.com)");
  // A reply as an agent wrote it: the thumbnail resolves, and an image outside the workspace still never draws a box.
  const agent = messageMarkdownImages("当前状态：屏仍在运行。\n\n![xiaomi17 Chrome](/workspace/xiaomi17-chrome.jpg)\n\n![tmp](/tmp/shot.png) ![home](~/shot.png)");
  assert.deepEqual(agent.images, ["xiaomi17-chrome.jpg"]);
  assert.equal(agent.markdown, "当前状态：屏仍在运行。\n\n[xiaomi17 Chrome](/workspace/xiaomi17-chrome.jpg)\n\n[tmp](/tmp/shot.png) [home](~/shot.png)");
  assert.deepEqual(resolveMessageLink("/workspace/xiaomi17-chrome.jpg"), { kind: "file", path: "xiaomi17-chrome.jpg" }, "tapping the fallback link opens the file page");
  assert.deepEqual(resolveMessageLink("/workspace//out/a.png"), { kind: "file", path: "out/a.png" });
  const odd = messageMarkdownImages("![s](/workspace//out/a.png) ![plot](out/less\\<more.png)");
  assert.deepEqual(odd.images, ["out/a.png", "out/less<more.png"]);
  assert.equal(odd.markdown, "[s](/workspace//out/a.png) [plot](</workspace/out/less\\<more.png>)", "a relative fallback link names the workspace file, escaped for Markdown");
  const linked = messageMarkdownImages("[![a](/workspace/x.png)](https://example.com) [![](/workspace/y.png) more](https://example.com/2)");
  assert.deepEqual(linked.images, ["x.png", "y.png"]);
  assert.equal(linked.markdown, "[a](https://example.com) [y.png more](https://example.com/2)", "an image inside a link's text becomes text, never a nested link or an image box");
}

// Markdown document preview: frontmatter, relative/workspace/HTML/reference images, and relative links.
{
  const fm = parseMarkdownFrontmatter("---\ntitle: \"Design Spec\"\ntags: [mobile, \"markdown\"]\nauthors:\n  - Alice\n  - Bob\n---\n\n# Heading\n");
  assert.ok(fm);
  assert.deepEqual(fm.entries, [
    { key: "title", value: "Design Spec" },
    { key: "tags", value: "mobile, markdown" },
    { key: "authors", value: "Alice, Bob" },
  ]);
  assert.equal(fm.body, "# Heading\n");
  assert.equal(parseMarkdownFrontmatter("# No frontmatter\n---\n"), null);

  assert.equal(resolveDocumentWorkspacePath("./img.png", "docs/guide.md"), "docs/img.png");
  assert.equal(resolveDocumentWorkspacePath("../assets/hero%201.png?v=2#top", "docs/sub/guide.md"), "docs/assets/hero 1.png");
  assert.equal(resolveDocumentWorkspacePath("/workspace/out/shot.jpg", "docs/guide.md"), "out/shot.jpg");
  assert.equal(resolveDocumentWorkspacePath("../../outside.png", "docs/guide.md"), null, "traversal past workspace root is rejected");
  assert.deepEqual(resolveDocumentLink("./other.md#sec", "docs/guide.md"), { kind: "file", path: "docs/other.md" });
  assert.deepEqual(resolveDocumentLink("../src/app.ts:42:5", "docs/guide.md"), { kind: "file", path: "src/app.ts" });
  assert.deepEqual(resolveDocumentLink("https://example.com/docs", "docs/guide.md"), { kind: "external", url: "https://example.com/docs" });
  assert.equal(resolveDocumentLink("#section", "docs/guide.md"), null);

  const doc = [
    "---",
    "title: Demo",
    "---",
    "",
    "![Remote](https://cdn.example/remote.png)",
    "",
    "![Local](./diagram.png)",
    "",
    "<p align=\"center\"><img src=\"../assets/shot.jpg\" alt=\"Screen\" width=\"400\" /></p>",
    "",
    "![Ref][logo]",
    "",
    "```md",
    "![Ignored](./in-code.png)",
    "<img src=\"./also-ignored.png\" />",
    "```",
    "",
    "`<img src=\"./inline-code.png\" />`",
    "",
    "[logo]: ./logo.webp",
  ].join("\n");

  const initial = prepareMarkdownDocument(doc, { basePath: "docs/guide.md" });
  assert.equal(initial.frontmatter?.entries[0]?.value, "Demo");
  assert.deepEqual(initial.workspaceImagePaths, ["docs/diagram.png", "assets/shot.jpg", "docs/logo.webp"]);
  assert.deepEqual(initial.imageUrls, ["https://cdn.example/remote.png"]);
  assert.ok(initial.markdown.includes("[Local](</workspace/docs/diagram.png>)"), "unresolved local image falls back to a link");
  assert.ok(initial.markdown.includes("[Screen](</workspace/assets/shot.jpg>)"), "HTML img normalizes and falls back before resolution");
  assert.ok(initial.markdown.includes("![Ignored](./in-code.png)"), "fenced code blocks stay verbatim");
  assert.ok(initial.markdown.includes("`<img src=\"./inline-code.png\" />`"), "inline code spans stay verbatim");

  const resolvedImages = new Map([
    ["docs/diagram.png", "https://signed.example/diagram.png?sig=1(2)"],
    ["assets/shot.jpg", "data:image/jpeg;base64,AAAA"],
    ["docs/logo.webp", "https://signed.example/logo.webp"],
  ]);
  const resolved = prepareMarkdownDocument(doc, { basePath: "docs/guide.md", resolvedImages });
  assert.ok(resolved.markdown.includes("![Local](<https://signed.example/diagram.png?sig=1(2)>)"), "resolved local image substitutes in place");
  assert.ok(resolved.markdown.includes("![Screen](<data:image/jpeg;base64,AAAA>)"), "resolved HTML img renders as inline Markdown image");
  assert.ok(resolved.markdown.includes("[logo]: <https://signed.example/logo.webp>"), "resolved reference image definition updates in place");
  assert.deepEqual(resolved.imageUrls, [
    "https://cdn.example/remote.png",
    "https://signed.example/diagram.png?sig=1(2)",
    "data:image/jpeg;base64,AAAA",
    "https://signed.example/logo.webp",
  ]);
  const imageGroups = resolved.segments.filter((s) => s.kind === "image-group");
  assert.deepEqual(
    imageGroups.flatMap((g) => g.items.map((item) => ({ uri: item.uri, alt: item.alt }))),
    [
      { uri: "https://cdn.example/remote.png", alt: "Remote" },
      { uri: "https://signed.example/diagram.png?sig=1(2)", alt: "Local" },
      { uri: "data:image/jpeg;base64,AAAA", alt: "Screen" },
      { uri: "https://signed.example/logo.webp", alt: "Ref" },
    ],
    "standalone remote, local, HTML, and reference images split into DocumentImageGroup segments in order",
  );

  // Standard README layout: centered 96x96 icon, horizontal row of SVG badges, 100% screenshot.
  assert.equal(isSvgImageUrl("https://github.com/markbang/cohub-mobile/actions/workflows/ci.yml/badge.svg"), true);
  assert.equal(isSvgImageUrl("https://img.shields.io/badge/test-pass-green"), true);
  assert.equal(isSvgImageUrl("https://cdn.example/photo.png"), false);
  assert.deepEqual(parseSvgDimensions("<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"92\" height=\"20\"></svg>"), { width: 92, height: 20 });
  assert.deepEqual(parseSvgDimensions("<svg viewBox=\"0 0 120 24\"></svg>"), { width: 120, height: 24 });

  const readmeSample = [
    "<p align=\"center\">",
    "  <img src=\"landing/icon.png\" width=\"96\" height=\"96\" alt=\"Cohub Mobile app icon\" />",
    "</p>",
    "",
    "# Cohub Mobile",
    "",
    "[![CI](https://github.com/markbang/cohub-mobile/actions/workflows/ci.yml/badge.svg)](https://github.com/markbang/cohub-mobile/actions/workflows/ci.yml)",
    "[![Security](https://github.com/markbang/cohub-mobile/actions/workflows/security.yml/badge.svg)](https://github.com/markbang/cohub-mobile/actions/workflows/security.yml)",
    "",
    "<p align=\"center\">",
    "  <img src=\"docs/screenshots.webp\" width=\"100%\" alt=\"Screenshots\" />",
    "</p>",
  ].join("\n");
  const readmePrepared = prepareMarkdownDocument(readmeSample, {
    basePath: "README.md",
    resolvedImages: new Map([
      ["landing/icon.png", "https://signed.example/icon.png"],
      ["docs/screenshots.webp", "https://signed.example/screenshots.webp"],
    ]),
  });
  const readmeGroups = readmePrepared.segments.filter((s) => s.kind === "image-group");
  assert.equal(readmeGroups.length, 3);
  assert.deepEqual(readmeGroups[0], {
    kind: "image-group",
    align: "center",
    items: [{ uri: "https://signed.example/icon.png", alt: "Cohub Mobile app icon", width: 96, height: 96 }],
  });
  assert.equal(readmeGroups[1]?.items.length, 2, "consecutive badges in one paragraph share a horizontal row");
  assert.equal(readmeGroups[1]?.items[0]?.isSvg, true);
  assert.equal(readmeGroups[1]?.items[0]?.linkUrl, "https://github.com/markbang/cohub-mobile/actions/workflows/ci.yml");
  assert.deepEqual(readmeGroups[2], {
    kind: "image-group",
    align: "center",
    items: [{ uri: "https://signed.example/screenshots.webp", alt: "Screenshots", widthPercent: 100 }],
  });
}

// Permanent sandbox images are read once; temporary Runtime links refresh before expiry.
{
  const reads = [];
  const responses = {
    "a.png": { content: "", delivery: "url", url: "https://cdn.example/a.png", mimeType: "image/png", encoding: "base64" },
    "small.png": { content: "AAAA", delivery: "inline", mimeType: "image/png", encoding: "base64" },
    "big.png": { path: "big.png", mimeType: "image/png", retryAfterMs: 2000 },
    "photo.heic": { content: "AAAA", delivery: "inline", mimeType: null, encoding: "base64" },
    "fake.png": { content: "hi", delivery: "inline", mimeType: "text/plain", encoding: "utf-8" },
  };
  const client = { space: (spaceId) => ({ files: { read: async (path) => { reads.push(`${spaceId}:${path}`); if (path.startsWith("/")) throw Object.assign(new Error("invalid path"), { status: 400 }); if (!(path in responses)) throw Object.assign(new Error("not found"), { status: 404 }); return responses[path]; } } }) };
  assert.equal((await resolveSandboxImage(client, "s", "a.png")).url, "https://cdn.example/a.png");
  assert.equal((await resolveSandboxImage(client, "s", "small.png")).url, "data:image/png;base64,AAAA");
  for (const path of ["big.png", "photo.heic", "fake.png", "missing.png"]) assert.equal(await resolveSandboxImage(client, "s", path), null, path);
  reads.length = 0;
  // Mounted like the app's provider, with createAppQueryClient's defaults, so focus and online changes reach the cache.
  mock.timers.enable({ apis: ["setTimeout"] });
  const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 2_000, gcTime: 10 * 60_000, retry: 1 } } });
  queryClient.mount();
  const paths = ["a.png", "big.png", "missing.png"];
  const observe = () => paths.map((path) => {
    const observer = new QueryObserver(queryClient, sandboxImageQuery(client, "s", path));
    return observer.subscribe(() => {});
  });
  let unsubscribe = observe();
  await flushSync();
  assert.deepEqual(reads, paths.map((path) => `s:${path}`), "each path is read once");
  focusManager.setFocused(false);
  focusManager.setFocused(true);
  onlineManager.setOnline(false);
  onlineManager.setOnline(true);
  // The provider invalidates everything on foreground and transport recovery.
  await queryClient.invalidateQueries();
  await flushSync();
  unsubscribe.forEach((stop) => stop());
  mock.timers.tick(60 * 60_000);
  unsubscribe = observe();
  await flushSync();
  assert.equal(reads.length, paths.length, "foreground, reconnect, invalidation, and a remount after the app's GC interval read nothing again, including a preparing or missing file");
  assert.equal(queryClient.getQueryData(sandboxImageQuery(client, "s", "big.png").queryKey), null, "a preparing file is cached as unavailable");
  unsubscribe.forEach((stop) => stop());
  responses["local.png"] = { ...responses["a.png"], url: "https://example.com/old", urlExpiresAt: Date.now() + 30_000 };
  const local = new QueryObserver(queryClient, sandboxImageQuery(client, "s", "local.png"));
  const stopLocal = local.subscribe(() => {});
  await flushSync();
  assert.equal(local.getCurrentResult().data, "https://example.com/old");
  responses["local.png"] = { ...responses["a.png"], url: "https://example.com/new", urlExpiresAt: Date.now() + 7_200_000 };
  focusManager.setFocused(false);
  focusManager.setFocused(true);
  await flushSync();
  assert.equal(local.getCurrentResult().data, "https://example.com/new", "foreground replaces a nearly expired Local Space image URL");
  stopLocal();
  focusManager.setFocused(undefined);
  queryClient.unmount();
  queryClient.clear();
  mock.timers.reset();
  reads.length = 0;
  new QueryObserver(new QueryClient(), sandboxImageQuery(null, "s", "a.png")).subscribe(() => {})();
  await flushSync();
  assert.deepEqual(reads, [], "no read without a client");
}

{
  const items = machineSuggestions({ machines: [{ name: "studio", online: false }, { name: "alice/laptop", online: true }] }, "bob", "");
  assert.deepEqual(items.map((item) => item.id), ["alice/laptop", "bob/studio"]);
  const inserted = insertSpaceMention("@", { start: 0, end: 1 }, items[1]);
  assert.equal(inserted.markup, "@[studio](cohub://machines/bob/studio) ");
  assert.equal(mentionDisplayText(inserted.markup), "@studio ");
  for (const address of ["a/b/c", "bob/Studio", "bob/", "studio?x=1"]) {
    const invalid = `@[x](cohub://machines/${address})`;
    assert.equal(mentionDisplayText(invalid), invalid);
  }
}
// Composer @Space mentions: drafts keep server-parsed markup while the input shows `@Label`.
{
  const spaceId = "f7000115-55d8-4d97-a0e4-d2a55b6ffa41";
  const sessionId = "3b1e6a2c-9d4f-4a7b-8c5d-2e1f0a9b8c7d";
  const mention = `@[Design Studio](cohub://spaces/${spaceId})`;
  const draft = `hi ${mention} there`;
  const edit = (display) => applyComposerDisplayEdit(draft, display).markup;
  assert.equal(mentionDisplayText(draft), "hi @Design Studio there");
  assert.equal(mentionDisplayText(`x${mention}`), `x${mention}`, "mentions need a leading boundary, like the server parser");
  assert.equal(edit("hi @Design Studio there!"), `${draft}!`, "typing outside a mention keeps it");
  assert.equal(edit("hi @Design Studi there"), "hi @Design Studi there", "cutting into a mention degrades it to its plain label");
  assert.equal(edit("hi x@Design Studio there"), "hi x@Design Studio there", "detaching a mention from its boundary degrades it");
  assert.equal(edit("hi@Design Studio there"), "hi@Design Studio there");
  assert.equal(applyComposerDisplayEdit(`${mention} ${mention}`, "@Design Studio@Design Studio").markup, `${mention}@Design Studio`);
  for (const display of ["hi @Design Studio there!", "hi @Design Studi there", "hi x@Design Studio there", "@Design Studio there", ""]) {
    assert.equal(mentionDisplayText(edit(display)), display, "mapped markup always renders what the native input shows");
  }

  assert.deepEqual(detectSpaceMentionTrigger("ask @des", { start: 8, end: 8 }), { start: 4, end: 8, query: "des" });
  assert.deepEqual(detectSpaceMentionTrigger("ask @", { start: 5, end: 5 }), { start: 4, end: 5, query: "" });
  assert.equal(detectSpaceMentionTrigger("mail a@b", { start: 8, end: 8 }), null, "@ inside a word is not a trigger");
  assert.equal(detectSpaceMentionTrigger("ask @des", { start: 5, end: 8 }), null);
  assert.equal(detectSpaceMentionTrigger(`hi @[Design](cohub://spaces/${spaceId})`, { start: 10, end: 10 }), null, "an inserted mention is not re-triggered");
  for (const [kind, id] of [["users", spaceId], ["connections", "bot_123"]]) {
    const mention = insertSpaceMention("@a", { start: 0, end: 2, query: "a" }, { kind, id, name: "Alice" });
    assert.equal(mention.markup, `@[Alice](cohub://${kind}/${id}) `);
    assert.equal(mentionDisplayText(mention.markup), "@Alice ");
    assert.equal(mention.caret, 7);
    assert.deepEqual(extractSpaceMentions(mention.markup), []);
  }
  const inserted = insertSpaceMention("ask @des now", { start: 4, end: 8, query: "des" }, { spaceId, label: "Design [x]  Studio" });
  assert.equal(inserted.markup, `ask @[Design x Studio](cohub://spaces/${spaceId}) now`, "labels are sanitized and existing whitespace is reused");
  assert.equal(inserted.caret, "ask @Design x Studio ".length);
  assert.equal(insertSpaceMention("@", { start: 0, end: 1, query: "" }, { spaceId, label: "" }).markup, `@[space:f7000115](cohub://spaces/${spaceId}) `);

  // Slash commands are plain text: the server expands `/name` and `/skill:name` at turn start.
  assert.deepEqual(detectSlashCommandTrigger("/mod"), { start: 0, end: 4, query: "mod" });
  assert.deepEqual(detectSlashCommandTrigger("/"), { start: 0, end: 1, query: "" });
  assert.deepEqual(detectSlashCommandTrigger("  /skill:gp"), { start: 2, end: 11, query: "skill:gp" });
  assert.equal(detectSlashCommandTrigger("/mod arg"), null, "a typed argument closes the token, like the web composer");
  assert.equal(detectSlashCommandTrigger("ask /mod"), null, "the slash only counts at the start of the draft");
  assert.equal(detectSlashCommandTrigger(`/${'a'.repeat(81)}`), null, "queries over the length limit are ignored");

  const prompts = [{ name: "mod", description: "Run a mod", scope: "project", argumentHint: "<slug>" }, { name: "review", description: "Review the diff", scope: "user", category: "Code" }];
  const skills = [{ name: "git-guardrails", description: "Block destructive git", scope: "mod", source: { type: "mod", modSpaceId: spaceId, mountSlug: "toolbox" } }];
  assert.deepEqual(selectSlashCommandItems({ prompts, skills, query: "" }).map((item) => slashCommandLabel(item)), ["review", "mod", "skill:git-guardrails"], "an empty query keeps prompts before skills");
  assert.deepEqual(selectSlashCommandItems({ prompts, skills, query: "rev" }).map((item) => item.name), ["review"]);
  assert.deepEqual(selectSlashCommandItems({ prompts, skills, query: "skill:git" }).map((item) => item.kind), ["skill"], "skills match on their `/skill:` label");
  assert.deepEqual(selectSlashCommandItems({ prompts, skills, query: "toolbox" }).map((item) => item.name), ["git-guardrails"], "a mod mount slug matches its skill");
  assert.deepEqual(selectSlashCommandItems({ prompts, skills, query: "code" }).map((item) => item.name), ["review"], "categories match");
  assert.deepEqual(selectSlashCommandItems({ prompts, skills, query: "nope" }), []);
  assert.equal(slashCommandText({ kind: "skill", name: "git-guardrails" }), "/skill:git-guardrails");

  const picked = insertSlashCommand("/rev", { start: 0, end: 4, query: "rev" }, { kind: "prompt", name: "review" });
  assert.equal(picked.markup, "/review ", "the caret leaves room for arguments");
  assert.equal(picked.caret, "/review ".length);
  assert.equal(insertSlashCommand("/rev now", { start: 0, end: 5, query: "rev" }, { kind: "prompt", name: "review" }).markup, "/review now", "existing spacing after the token is reused");
  assert.equal(insertSlashCommand("  /skill:git", { start: 2, end: 12, query: "skill:git" }, { kind: "skill", name: "git-guardrails" }).markup, "  /skill:git-guardrails ", "leading whitespace survives");

  const pasted = `see https://cohub.live/spaces/${spaceId}, https://www.cohub.live/spaces/${spaceId}/sessions/${sessionId}?turn=2 https://cohub.run/alice/studio/w/pulsewall?x=1 /spaces/${spaceId} https://cohub.live.evil.example/spaces/${spaceId} https://example.com/spaces/${spaceId}`;
  const links = findCohubLinks(pasted, { start: 0, end: pasted.length });
  assert.deepEqual(links.map((match) => match.link), [
    { kind: "space", spaceId },
    { kind: "space", spaceId, sessionId },
    { kind: "app", username: "alice", spaceSlug: "studio", appSlug: "pulsewall", launchSuffix: "?x=1" },
    { kind: "space", spaceId },
  ], "cohub.live, legacy cohub.run, and root-relative links convert; lookalike hosts do not");
  assert.equal(
    replaceCohubLinks(pasted, links, (link) => link.kind === "app" ? "Pulse Wall" : link.sessionId ? null : "Studio"),
    `see @[Studio](cohub://spaces/${spaceId}), https://www.cohub.live/spaces/${spaceId}/sessions/${sessionId}?turn=2 @[Pulse Wall](cohub://apps/alice/studio/pulsewall?x=1) @[Studio](cohub://spaces/${spaceId}) https://cohub.live.evil.example/spaces/${spaceId} https://example.com/spaces/${spaceId}`,
    "unresolved links stay as pasted text",
  );
  assert.deepEqual(findCohubLinks(draft, { start: 0, end: draft.length }), [], "existing mentions are not re-parsed as links");
  assert.deepEqual(findCohubLinks(`https://cohub.live/spaces/${spaceId} tail`, { start: 63, end: 67 }), [], "only links touching the inserted range convert");
  const staleLinks = findCohubLinks(`x https://cohub.live/spaces/${spaceId}`, { start: 0, end: 70 });
  assert.equal(replaceCohubLinks(`xy https://cohub.live/spaces/${spaceId}`, staleLinks, () => "Studio"), `xy https://cohub.live/spaces/${spaceId}`, "late labels skip text that moved");

  assert.deepEqual(extractSpaceMentions(`${mention} ${mention} @[Fork](cohub://spaces/${spaceId}/sessions/${sessionId}) @[Pulse](cohub://apps/alice/studio/pulsewall)`), [
    { type: "space", spaceId, label: "Design Studio", uri: `cohub://spaces/${spaceId}`, href: `/spaces/${spaceId}` },
    { type: "space", spaceId, sessionId, label: "Fork", uri: `cohub://spaces/${spaceId}/sessions/${sessionId}`, href: `/spaces/${spaceId}/sessions/${sessionId}` },
  ], "_meta.mentions matches the web shape: unique Space and Chat mentions, Works stay text-only");
  assert.deepEqual(extractSpaceMentions("plain"), []);

  // Native copy only carries `@Label`; pasting it back restores the mention it came from.
  const known = draftMentions(`${mention} @[Design](cohub://spaces/${sessionId})`);
  const restore = (text, range = { start: 0, end: text.length }) => restoreDraftMentions(text, range, known);
  assert.equal(restore("see @Design Studio."), `see ${mention}.`, "the longest known label wins");
  assert.equal(restore("see @Designer"), "see @Designer", "a label must end at a word boundary");
  assert.equal(restore("see @Design Studios"), `see @[Design](cohub://spaces/${sessionId}) Studios`, "a longer label that does not fit falls back to a shorter one");
  assert.equal(restore("x@Design Studio"), "x@Design Studio", "a label must start at a boundary");
  assert.equal(restore(`${mention}@Design Studio`), `${mention}@Design Studio`, "a mention's closing paren is not a boundary");
  assert.equal(restore("keep @Design Studio, paste @Design Studio", { start: 20, end: 41 }), `keep @Design Studio, paste ${mention}`, "only pasted text is restored");
  assert.equal(mentionDisplayText(restore("see @Design Studio.")), "see @Design Studio.", "restoring never changes what the input shows");

  assert.ok(textMatchScore("test", "tt") > 0, "subsequence matches like the web palette");
  assert.ok(textMatchScore("test", "te") > textMatchScore("sandbox test", "te"));
  const space = (id, name) => ({ id, name, description: null, isPinned: false });
  const remoteHit = (id, title) => ({ spaceId: id, title, description: null, avatarUrl: null, updatedAt: null, score: 1 });
  const mentionIds = (query) => selectSpaceMentionSuggestions({
    recent: [space("beta", "Beta test"), space("current", "Current test")],
    spaces: [space("alpha", "Alpha"), space("beta", "Beta test"), space("tt", "test")],
    remote: [remoteHit("public", "test-public"), remoteHit("tt", "test")],
    query,
    currentSpaceId: "current",
  }).map((item) => item.spaceId);
  assert.deepEqual(mentionIds(""), ["beta", "alpha", "tt"], "empty @ keeps Recent order, then the rest, without the current Space");
  assert.deepEqual(mentionIds("test"), ["tt", "beta", "public"], "typed @ ranks by match quality, then appends server-only Spaces");
  assert.deepEqual(mentionIds("zz"), ["public"], "local Spaces must match the query; server hits are already matched");
}

assert.equal(detectCodeLanguage("src/components/App.tsx"), "tsx");
assert.equal(detectCodeLanguage("docs/readme.md"), "markdown");
assert.equal(detectCodeLanguage("Dockerfile"), "dockerfile");
assert.equal(detectCodeLanguage("Makefile"), null);
assert.equal(resolveCodeLanguage("ts"), "typescript");
assert.equal(resolveCodeLanguage("C++"), "cpp");
assert.equal(resolveCodeLanguage("unknown"), null);

// Streaming code tokenizer: complete lines tokenize once with the carried grammar state, and an
// append only re-tokenizes the trailing partial line.
const streamCalls = [];
const fakeHighlighter = {
  codeToTokens(line, options) {
    streamCalls.push({ line, state: options?.grammarState ?? null });
    return { tokens: [[{ content: line, offset: 0 }]], fg: "#111", bg: "#222", grammarState: `g:${line}` };
  },
};
const streamTokenizer = new StreamingCodeTokenizer(fakeHighlighter, "typescript", "github-dark");
streamTokenizer.enqueue("const a");
streamTokenizer.enqueue(" = 1;\nconst b");
const callsAfterAppend = streamCalls.length;
assert.equal(streamCalls[0].state, null, "the first line starts without grammar state");
assert.equal(streamCalls[2].state, "g:const a = 1;", "complete lines carry the grammar state forward");
streamTokenizer.enqueue(" = 2");
assert.equal(streamCalls.length, callsAfterAppend + 1, "an append only re-tokenizes the trailing line");
assert.deepEqual(streamTokenizer.lines().map((line) => line.map((token) => token.content)), [["const a = 1;"], ["const b = 2"]]);
streamTokenizer.clear();
assert.deepEqual(streamTokenizer.lines(), [], "clear drops buffered token lines");

const textFile = { path: "a.ts", name: "a.ts", size: 10, mimeType: "text/plain", mtimeMs: 1, kind: "text", encoding: "utf-8", content: "const a" };
assert.equal(isEditableTextFile(textFile), true);
assert.equal(isEditableTextFile({ ...textFile, delivery: "url" }), false);
assert.equal(isEditableTextFile({ ...textFile, encoding: "base64" }), false);
assert.equal(isEditableTextFile({ ...textFile, kind: "binary" }), false);
assert.equal(isEditableTextFile({ ...textFile, size: 512 * 1024 + 1 }), false);
assert.equal(classifySaveConflict({ ...textFile, content: "draft" }, "base", "draft"), "already-saved");
assert.equal(classifySaveConflict({ ...textFile, content: "base" }, "base", "draft"), "retry");
assert.equal(classifySaveConflict({ ...textFile, content: "other" }, "base", "draft"), "conflict");
assert.equal(classifySaveConflict(null, "base", "draft"), "conflict");
assert.equal(isFileConflictError({ status: 409, code: "sandbox_offline" }), false, "an offline local sandbox is not a stale write");
assert.equal(isFileConflictError({ code: "file_conflict" }), true);
assert.equal(isFileConflictError(new Error("nope")), false);

const localDbSource = ts.transpileModule(readFileSync(new URL("../src/data/local-db.ts", import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const cacheModule = {};
let databaseOpens = 0;
let schemaRuns = 0;
let messageCacheResets = 0;
let failCacheWrite = false;
const preparedWrites = [];
const cacheDatabase = {
  execAsync: async (sql) => { if (sql.includes("DELETE FROM messages")) messageCacheResets += 1; else schemaRuns += 1; },
  getFirstAsync: async (sql) => sql.startsWith("PRAGMA") ? { user_version: 0 } : { sequence: 4 },
  withTransactionAsync: async (task) => task(),
  prepareAsync: async (sql) => {
    const write = { sql, rows: [], finalized: false };
    preparedWrites.push(write);
    return {
      executeAsync: async (...params) => {
        if (failCacheWrite) throw new Error("Cache write failed");
        write.rows.push(params);
      },
      finalizeAsync: async () => { write.finalized = true; },
    };
  },
};
new Function("require", "exports", localDbSource)((name) => {
  if (name === "./followup-queue") return { isOptimisticFollowup };
  if (name === "./session-history") return { turnSequenceForMessage };
  assert.equal(name, "expo-sqlite");
  return { openDatabaseAsync: async () => { databaseOpens += 1; return cacheDatabase; } };
}, cacheModule);
assert.deepEqual(await Promise.all([
  cacheModule.loadSessionReadSequence("user-a", "chat"),
  cacheModule.loadSessionReadSequence("user-b", "chat"),
]), [4, 4]);
assert.equal(databaseOpens, 1);
assert.equal(schemaRuns, 1, "concurrent cache readers share completed schema initialization");
assert.equal(messageCacheResets, 1, "rows written under the per-step ordering are dropped once");
{
  const pageLimits = [...readFileSync(new URL("../src/data/context.tsx", import.meta.url), "utf8").matchAll(/turns\.listPaginated\((?:[^)]*: )?\{ limit: (\d+) \}\)/g)].map((match) => Number(match[1]));
  assert.ok(pageLimits.length >= 2);
  assert.ok(cacheModule.MESSAGE_CACHE_LIMIT >= 2 * Math.max(...pageLimits), "the cached tail covers the first server page, so that page does not prepend rows above an opened Chat");
}
await cacheModule.saveHome("user-a", {
  spaces: [{ id: "space-a" }, { id: "space-b" }],
  sessions: [{ id: "chat-a", spaceId: "space-a" }, { id: "chat-b", spaceId: "space-b" }],
  forks: [],
});
// A live record carries the session's per-step sequence; the cache orders it by its Turn instead.
const cacheMessages = [
  { id: "step", role: "assistant", sequence: 880, meta: { _mobileLive: true, turnId: "turn-a", turnSequence: 3, messageKind: "assistant_intermediate" }, text: "step" },
  { id: "message-a", role: "assistant", sequence: 900, meta: { _mobileLive: true, turnId: "turn-a", turnSequence: 3 }, text: "answer" },
  { id: "message-b", role: "system", sequence: 4, meta: null, text: "next answer" },
];
await cacheModule.saveMessages("user-a", "chat-a", cacheMessages);
assert.equal(preparedWrites.length, 3, "prepare once per table batch, not once per record");
assert.ok(preparedWrites.every((write) => write.rows.length === 2 && write.finalized));
assert.deepEqual(preparedWrites[0].rows.map((row) => row.slice(0, 3)), [
  ["user-a", "space-a", JSON.stringify({ id: "space-a" })],
  ["user-a", "space-b", JSON.stringify({ id: "space-b" })],
]);
assert.deepEqual(preparedWrites[1].rows.map((row) => row.slice(0, 3)), [["user-a", "chat-a", "space-a"], ["user-a", "chat-b", "space-b"]]);
assert.deepEqual(preparedWrites[2].rows.map((row) => row.slice(0, 4)), [["user-a", "chat-a", "turn-a:assistant", 6], ["user-a", "chat-a", "message-b", 4]], "agent steps are not cached, and a Turn's message is one row in timeline order");
assert.deepEqual(JSON.parse(preparedWrites[2].rows[0][4]), { ...cacheMessages[1], meta: { turnId: "turn-a", turnSequence: 3 } });
assert.equal(cacheMessages[1].meta._mobileLive, true, "persistence must not mutate live records");
assert.equal(preparedWrites[2].rows[0][5], preparedWrites[2].rows[1][5], "keep one retention timestamp per batch");
for (const save of [
  () => cacheModule.saveSpaces("user-a", [{ id: "space-a" }]),
  () => cacheModule.saveSessions("user-a", [{ id: "chat-a", spaceId: "space-a" }]),
  () => cacheModule.saveMessages("user-a", "chat-a", cacheMessages),
]) {
  failCacheWrite = true;
  await assert.rejects(save(), /Cache write failed/);
  assert.equal(preparedWrites.at(-1).finalized, true, "failed writes release their prepared statement");
}
assert.equal(schemaRuns, 1, "writes do not repeat schema setup");
{
  // expo-sqlite rejects a BEGIN while the shared connection already has a transaction open.
  failCacheWrite = false;
  let open = false;
  cacheDatabase.runAsync = async () => {};
  cacheDatabase.withTransactionAsync = async (task) => {
    await Promise.resolve();
    if (open) throw new Error("cannot start a transaction within a transaction");
    open = true;
    try { await task(); } finally { open = false; }
  };
  const launchWrites = await Promise.allSettled([
    cacheModule.pruneDebugSessions(3),
    cacheModule.pruneUserCache("user-a", 0),
    cacheModule.saveHome("user-a", { spaces: [{ id: "space-a" }], sessions: [{ id: "chat-a", spaceId: "space-a" }], forks: [] }),
    cacheModule.saveSessions("user-a", [{ id: "chat-a", spaceId: "space-a" }]),
    cacheModule.saveMessages("user-a", "chat-a", cacheMessages),
  ]);
  assert.deepEqual(launchWrites.map((result) => result.reason?.message ?? result.status), Array(5).fill("fulfilled"), "launch-time cache writes take turns on the shared connection");
  failCacheWrite = true;
  await assert.rejects(cacheModule.saveSpaces("user-a", [{ id: "space-a" }]), /Cache write failed/);
  failCacheWrite = false;
  await cacheModule.saveSpaces("user-a", [{ id: "space-a" }]);
  cacheDatabase.withTransactionAsync = async (task) => task();
}

{
  // A fatal error ends the JS runtime; it must reach the log before React Native's handler runs.
  const order = [];
  let handler;
  const flushed = Promise.withResolvers();
  const fakeGlobal = { ErrorUtils: { getGlobalHandler: () => (_error, fatal) => order.push(`native:${fatal}`), setGlobalHandler: (next) => { handler = next; } } };
  loadChromeComponent("../src/data/interaction-trace.ts", "installErrorLogging", {
    globalThis: fakeGlobal, record: (name) => order.push(name), errorFields: () => ({}), FATAL_FLUSH_TIMEOUT_MS: 300,
    flushDebugEventsNow: () => (order.push("flush"), flushed.promise),
  })();
  handler(new Error("boom"), true);
  assert.deepEqual(order, ["error.uncaught", "flush"], "the fatal error is written before the runtime is torn down");
  flushed.resolve();
  await flushSync();
  assert.equal(order.at(-1), "native:true");
  handler(new Error("soft"), false);
  assert.deepEqual(order.slice(-2), ["error.uncaught", "native:false"], "non-fatal errors hand off at once");
}

{
  // A caught render error's trace must survive storage past its first frames, with React's component stack.
  const redactText = (value, limit) => value.slice(0, limit);
  const TRACE_TEXT_LIMIT = 4_000;
  const errorFields = loadChromeComponent("../src/data/interaction-trace.ts", "errorFields", { redactText });
  const sanitize = loadChromeComponent("../src/data/debug-session.ts", "sanitize", { redactText, TRACE_TEXT_LIMIT, TRACE_KEYS: new Set(["stack", "componentStack"]), REDACTED_KEYS: /^text$/, REDACTED_FRAGMENTS: /secret/ });
  const error = new Error("Maximum update depth exceeded");
  error.stack = `Error: ${error.message}\n${"    at frame (/tmp/index.js:1:1)\n".repeat(80)}`;
  error.componentStack = "\n    in Container".repeat(40);
  const stored = sanitize({ ...errorFields(error), note: "x".repeat(1_000) });
  assert.ok(stored.stack.length > 2_000 && stored.stack.length <= TRACE_TEXT_LIMIT, "error stacks keep frames past the default field limit");
  assert.equal(stored.componentStack, error.componentStack, "the component stack is recorded");
  assert.equal(stored.note.length, 400, "other fields keep the default limit");
}

// LegendList memoizes each row on [item, extraData], unlike FlatList cells that re-rendered
// with renderItem identity. Rows that read state outside `data` must forward it through
// extraData, or in-place updates (thinking options, async counts, turn selection, fork/send
// feedback) never reach mounted rows.
for (const path of [
  "../src/components/ModelSelectorMenu.tsx",
  "../src/components/TurnNavigatorSheet.tsx",
  "../src/components/SpacePanels.tsx",
  "../app/(tabs)/(chats)/index.tsx",
  "../app/(tabs)/(spaces)/spaces.tsx",
  "../app/chat/[sessionId].tsx",
  "../app/space/[spaceId]/files.tsx",
]) {
  const source = readFileSync(new URL(path, import.meta.url), "utf8");
  assert.ok(/<(?:KeyboardAwareLegendList|LegendList|FlatList)[\s\S]*?extraData=/.test(source), `${path} must pass extraData so list rows re-render on external state`);
}

assert.equal(runtimeHarnessFromTurn({ meta: { harness: "claude" } }), "claude");
assert.equal(runtimeHarnessFromTurn({ harness: "workbuddy" }), "workbuddy");
assert.equal(runtimeHarnessFromTurn({ meta: { harness: "unknown" } }), "cohub");
const claudeRuntime = { kind: "local", online: true, capabilities: { harnesses: ["claude"], models: [] } };
assert.equal(canUseRuntimeHarness(claudeRuntime, "claude"), true);
assert.equal(canUseRuntimeHarness(claudeRuntime, "workbuddy"), false);
assert.equal(canUseRuntimeHarness({ ...claudeRuntime, online: false }, "claude"), false);
const harnessView = (status) => harnessOptions(status).map(({ harness, availability }) => `${harness}:${availability}`);
const pickerRuntime = { kind: "local", online: true, capabilities: { harnesses: ["codex", "claude"], models: [] } };
assert.deepEqual(harnessView({ ...pickerRuntime, machine: { os: "linux", online: true }, capabilities: null }), ["cohub:ready"]);
assert.equal(canUseRuntimeHarness({ ...pickerRuntime, machine: { os: "linux", online: false } }, "codex"), false, "an offline machine cannot use a stale Harness catalog");
assert.equal(canUseRuntimeHarness({ ...pickerRuntime, machine: { os: "linux", online: true } }, "codex"), true);
assert.deepEqual(harnessView(pickerRuntime), ["cohub:ready", "codex:ready", "claude:ready", "pi:missing", "workbuddy:missing", "cursor:missing", "antigravity:missing"]);
// Cached capabilities of an offline Runtime are not connected harnesses.
assert.deepEqual(harnessView({ ...pickerRuntime, online: false }), ["cohub:ready", "pi:offline", "codex:offline", "claude:offline", "workbuddy:offline", "cursor:offline", "antigravity:offline"]);

assert.deepEqual(chatLinkNavigation("/", { sessionId: "s1", turn: null, turnId: null }), { kind: "push" });
assert.deepEqual(chatLinkNavigation("/chat/s2", { sessionId: "s1", turn: null, turnId: null }), { kind: "push" }, "a link to another Chat drills in over the current one");
assert.deepEqual(chatLinkNavigation("/chat/s1", { sessionId: "s1", turn: null, turnId: null }), { kind: "none" }, "a link to the Chat on screen must not stack a copy of it");
assert.deepEqual(chatLinkNavigation("/chat/s1", { sessionId: "s1", turn: null, turnId: "t9" }), { kind: "setParams", params: { turn: undefined, turnId: "t9" } }, "a turn link to the Chat on screen retargets it in place");
assert.deepEqual(chatLinkNavigation("/chat/s1", { sessionId: "s1", turn: "4", turnId: null }), { kind: "setParams", params: { turn: "4", turnId: undefined } }, "the previous turn target is cleared");
assert.deepEqual(chatLinkNavigation("/chat/s1/files", { sessionId: "s1", turn: null, turnId: null }), { kind: "push" });
{
  // Split layout: decided by the window's size, never the device or its orientation.
  for (const [width, height] of [[402, 874], [874, 402], [699, 1180], [1180, 499]]) assert.equal(splitMode(width, height), "compact", `${width}×${height} keeps the phone layout`);
  for (const [width, height] of [[700, 500], [820, 1180], [1180, 820], [800, 1280], [1280, 800]]) assert.equal(splitMode(width, height), "split", `${width}×${height} splits`);
  assert.deepEqual([700, 820, 1024, 1180, 1366].map(leftPaneWidth), [320, 320, 341, 393, 420], "the left pane is a third of the window, held between 320 and 420");
  assert.deepEqual(chatOpenAction("compact", "chat/[sessionId]"), { kind: "push", animated: true }, "a compact window pushes every Chat as on a phone");
  assert.deepEqual(chatOpenAction("split", undefined), { kind: "push", animated: false }, "an empty right pane takes the Chat in place");
  assert.deepEqual(chatOpenAction("split", "chat/[sessionId]"), { kind: "replace", animated: false }, "selecting another Chat replaces the one on top instead of stacking it");
  assert.deepEqual(chatOpenAction("split", "space/[spaceId]"), { kind: "push", animated: false }, "a Chat opened over a Space page keeps the page under it");
  assert.equal(showsPaneBack(null), true, "a compact window, and screens over both panes, keep their back");
  assert.equal(showsPaneBack(0), false, "the right pane's first screen has no back");
  assert.equal(showsPaneBack(1), true, "deeper right-pane screens go back as usual");
  const route = (name, key = name, params) => ({ name, key, params });
  const tabs = route("(tabs)");
  assert.deepEqual(splitRoutes([tabs]), { root: tabs, pane: [], overlays: [] });
  assert.deepEqual(splitRoutes([tabs, route("chat/[sessionId]"), route("space/[spaceId]")]).pane.map((item) => item.name), ["chat/[sessionId]", "space/[spaceId]"]);
  assert.deepEqual(splitRoutes([tabs, route("chat/[sessionId]"), route("image-viewer")]), { root: tabs, pane: [route("chat/[sessionId]")], overlays: [route("image-viewer")] }, "the viewer covers both panes");
  assert.deepEqual(splitRoutes([tabs, route("new-chat")]), { root: tabs, pane: [], overlays: [route("new-chat")] }, "New Chat covers both panes");
  const linkedTabs = route("(tabs)", "(tabs)-2");
  assert.deepEqual(splitRoutes([tabs, route("chat/[sessionId]"), linkedTabs, route("appearance")]), { root: linkedTabs, pane: [route("appearance")], overlays: [] }, "a link to a tab draws the newest tab app; the routes under it stay in history");
  assert.deepEqual(splitRoutes([tabs, route("media-viewer"), route("chat/[sessionId]")]).overlays.map((item) => item.name), ["media-viewer", "chat/[sessionId]"], "routes above an overlay stay above it");
  const tabState = { index: 1, routes: [{ key: "chats", state: { index: 0, routes: [{ key: "chats-index" }] } }, { key: "spaces", state: { index: 1, routes: [{ key: "spaces-index" }, { key: "spaces-top" }] } }] };
  assert.deepEqual(focusedRouteKeys(tabState), ["spaces", "spaces-top"], "only the selected tab and the top of its stack count as on view");
  assert.deepEqual(focusedRouteKeys(undefined), []);
  assert.equal(selectedChatId([route("space/[spaceId]", "a", { spaceId: "x" }), route("chat/[sessionId]", "b", { sessionId: "s2" })]), "s2");
  assert.equal(selectedChatId([route("chat/[sessionId]", "a", { sessionId: "s1" }), route("space/[spaceId]", "b")]), "s1", "a page over the Chat keeps its row selected");
  assert.equal(selectedChatId([route("chat/[sessionId]", "a", { sessionId: "new" })]), null, "a draft has no row yet");
  assert.equal(getBubbleMaxWidth(402), 322, "phone bubbles keep their width");
  assert.equal(getBubbleMaxWidth(787), 560, "a wide pane caps the bubble");
  assert.equal(getReplyContentWidth(402), 370, "phone replies fill the row");
  assert.equal(getReplyContentWidth(787), 680, "a wide pane caps the reading line");
  assert.equal(getReplyRowWidth(787), 712);
}
{
  // Root stack: a burst of taps on one row opens its screen once.
  const { StackRouter, StackActions, CommonActions, RouterActionHandling, extendRouterActions } = createRequire(import.meta.url)("expo-router/build/react-navigation/routers/index.js");
  const routeNames = ["(tabs)", "chat/[sessionId]", "space/[spaceId]"];
  const config = { routeNames, routeGetIdList: {} };
  const router = extendRouterActions(StackRouter, dropRepeatedTopPush)({});
  const reduce = (state, action) => router.getStateForAction(state, action, config).state;
  const names = (state) => state.routes.map((item) => `${item.name}${item.params?.sessionId ?? item.params?.spaceId ?? ""}${item.params?.turn ? `@${item.params.turn}` : ""}`);
  const home = { key: "navigator:root", type: "stack", stale: false, routeKeySeq: 1, index: 0, routeNames, routes: [{ key: "(tabs):0", name: "(tabs)", params: {} }] };
  const chatA = StackActions.push("chat/[sessionId]", { sessionId: "a" });
  const opened = reduce(home, chatA);
  const tapped = [chatA, StackActions.push("chat/[sessionId]", { sessionId: "a", __internal_expo_router_no_animation: true }), CommonActions.navigate("chat/[sessionId]", { sessionId: "a" })].reduce(reduce, opened);
  assert.equal(tapped, opened, "repeat taps on the open Chat, Expo Router's internal params aside, leave one screen");
  assert.deepEqual(names(reduce(tapped, StackActions.pop())), ["(tabs)"], "one back returns to the list");
  assert.deepEqual(names(reduce(opened, StackActions.push("chat/[sessionId]", { sessionId: "a", turn: "4" }))), ["(tabs)", "chat/[sessionId]a", "chat/[sessionId]a@4"], "the same Chat at a turn still pushes");
  const deeper = reduce(opened, StackActions.push("space/[spaceId]", { spaceId: "x" }));
  const reopened = reduce(deeper, chatA);
  assert.deepEqual(names(reopened), ["(tabs)", "chat/[sessionId]a", "space/[spaceId]x", "chat/[sessionId]a"], "an equal route below the top is pushed again, not lifted");
  assert.deepEqual(reopened.routes.slice(0, 3), deeper.routes, "history under the push is unchanged");
  const replaced = reduce(opened, StackActions.replace("chat/[sessionId]", { sessionId: "a" }));
  assert.notEqual(replaced.routes[1].key, opened.routes[1].key, "replace with the same route still replaces");
  assert.deepEqual(names(reduce(opened, CommonActions.goBack())), ["(tabs)"]);
  assert.equal(dropRepeatedTopPush(home, { type: "NAVIGATE", payload: { name: "(tabs)", params: {}, state: { routes: [] } } }), RouterActionHandling.Delegate, "a link into a tab carries nested state and is never a repeat");
}
{
  // The right pane draws inside the tab app's screen, which is never focused while a pane route is on
  // top; the pane's routes must take focus from the root navigator, or their screen queries never run.
  const require = createRequire(import.meta.url);
  const React = require("react");
  const { renderToString } = require("react-dom/server");
  const { FocusedRouteKeyContext, IsFocusedContext, useIsFocused } = require("expo-router/build/react-navigation/core/useIsFocused.js");
  const { NavigationProvider, NavigationRouteContext } = require("expo-router/build/react-navigation/core/NavigationProvider.js");
  const PaneContext = React.createContext(null);
  const useScreenVisible = loadChromeComponent("../src/ui/pane.tsx", "useScreenVisible", { useIsFocused, useContext: React.useContext, PaneContext, useRoute: () => React.useContext(NavigationRouteContext) });
  const SplitRoot = loadChromeComponent("../src/components/SplitStack.tsx", "SplitRoot", { React, View: ({ children }) => children, StyleSheet: { hairlineWidth: 1 }, PaneContext, IsFocusedContext, EmptyPane: () => null });
  const visibleScreens = (routes, split) => {
    const seen = {};
    const Probe = ({ name }) => { seen[name] = useScreenVisible(); return null; };
    const screen = (key) => React.createElement(NavigationProvider, { key, route: { key, name: key }, navigation: {} }, React.createElement(Probe, { name: key }));
    const { root, pane, overlays } = splitRoutes(routes.map((name) => ({ name, key: name })));
    const leftPane = { width: 320, visibleKeys: overlays.length === 0 ? new Set(["spaces"]) : null };
    const tabApp = React.createElement(SplitRoot, { split, leftPane, rightPane: { width: 860, visibleKeys: null }, paneStack: pane.map((route) => screen(route.key)), navigatorFocused: undefined }, screen("spaces"), screen("chats"));
    renderToString(React.createElement(FocusedRouteKeyContext, { value: routes.at(-1) }, React.createElement(NavigationProvider, { route: root, navigation: {} }, tabApp), ...overlays.map((route) => screen(route.key))));
    return seen;
  };
  assert.deepEqual(visibleScreens(["(tabs)", "space/[spaceId]"], true), { spaces: true, chats: false, "space/[spaceId]": true }, "the right pane's only screen is focused beside the left pane's tab on view");
  assert.deepEqual(visibleScreens(["(tabs)", "space/[spaceId]", "space/[spaceId]/settings"], true), { spaces: true, chats: false, "space/[spaceId]": false, "space/[spaceId]/settings": true });
  assert.deepEqual(visibleScreens(["(tabs)", "space/[spaceId]", "space/[spaceId]/settings", "space/[spaceId]/wallet"], true), { spaces: true, chats: false, "space/[spaceId]": false, "space/[spaceId]/settings": false, "space/[spaceId]/wallet": true }, "only the top of the right pane is focused; covered screens wait as on a phone");
  assert.deepEqual(visibleScreens(["(tabs)", "space/[spaceId]", "new-chat"], true), { spaces: false, chats: false, "space/[spaceId]": false, "new-chat": true }, "a screen over both panes takes focus from both");
  assert.deepEqual(visibleScreens(["(tabs)", "space/[spaceId]"], false), { spaces: false, chats: false }, "a compact window draws no right pane");
}

{
  const now = Date.parse("2026-11-03T12:00:00Z");
  const ago = (ms) => now - ms;
  assert.deepEqual(relativeTime(ago(59_000), now), { unit: "now" });
  assert.deepEqual(relativeTime(now + 5_000, now), { unit: "now" }, "a clock running ahead of the server reads as now");
  assert.deepEqual(relativeTime(ago(61 * 60_000), now), { unit: "hours", count: 1 });
  assert.deepEqual(relativeTime(ago(8 * 86_400_000), now), { unit: "date" });
  assert.equal(msUntilRelativeTimeChange(ago(20_000), now), 40_000, "now becomes 1m at the minute");
  assert.equal(msUntilRelativeTimeChange(ago(59 * 60_000 + 30_000), now), 30_000, "59m becomes 1h at the hour");
  assert.equal(msUntilRelativeTimeChange(ago(3 * 3_600_000), now), 3_600_000);
  assert.equal(msUntilRelativeTimeChange(ago(8 * 86_400_000), now), null, "a date label never changes, so nothing waits on it");
}

{
  let clock = 0;
  const gate = createForegroundGate(() => clock, 60_000);
  assert.deepEqual(gate.next(false), [false], "leaving without a handoff tears live work down");
  assert.deepEqual(gate.next(true), [true]);
  const end = gate.begin();
  assert.deepEqual(gate.next(false), [], "a picker the app opened is not a background trip");
  assert.equal(gate.active(), true);
  end();
  end();
  clock = 5_000;
  assert.deepEqual(gate.next(true), [], "returning from the picker refetches nothing, even when its result resolved first");
  const endLong = gate.begin();
  gate.next(false);
  endLong();
  clock = 70_001;
  assert.deepEqual(gate.next(true), [false, true], "a long trip may have suspended the process, so it refreshes like a real background");
  const endHome = gate.begin();
  gate.next(false);
  endHome();
  assert.equal(gate.holding(), true);
  assert.deepEqual(gate.next(false), [false], "settling a held report while still away delivers the background");
  assert.deepEqual(gate.next(true), [true]);
}

{
  let clock = 1_000;
  const now = () => clock;
  const step = (state, value, options = {}) => stepDelayedStatus(state, { key: "k", value, deadlinePassed: state !== null && delayedStatusDeadline(state) !== null && clock >= delayedStatusDeadline(state), ...options }, now);
  let state = step(null, "syncing");
  assert.equal(shownDelayedStatus(state, "k"), null, "a status waits before it shows");
  clock += 200;
  state = step(state, null);
  assert.equal(state.phase, "idle", "work that finishes inside the delay never shows");
  state = step(state, "syncing");
  clock += 400;
  state = step(state, "syncing");
  assert.equal(shownDelayedStatus(state, "k"), "syncing");
  clock += 100;
  state = step(state, null);
  assert.equal(shownDelayedStatus(state, "k"), "syncing", "a shown status holds for its minimum time");
  clock += 300;
  state = step(state, null);
  assert.equal(state.phase, "idle");
  assert.equal(shownDelayedStatus(step(null, true, { showDelayMs: 0 }), "k"), true, "a zero delay shows at once");
  assert.equal(shownDelayedStatus(state, "other"), null, "another key never sees this status");
}

{
  const undo = { label: "Undo", onPress() {} };
  const first = pushToast([], { key: "a", title: "Unpinned A", tone: "neutral", action: undo, revision: 0 });
  const second = pushToast(first, { key: "b", title: "Unpinned A", tone: "neutral", action: undo, revision: 0 });
  assert.deepEqual(second.map((entry) => entry.key), ["b", "a"], "a toast with an action is never merged into another; each undoes its own operation");
  assert.equal(toastDuration({ tone: "neutral", action: undo }), 5000, "a toast with an action stays long enough to reach for it");
  assert.equal(toastDuration({ tone: "neutral" }), 3200);
}

{
  const started = [];
  const uploads = createAttachmentUploads((target, attachment, { signal, onProgress }) => {
    const run = { attachment, signal, onProgress };
    run.promise = new Promise((resolve, reject) => { run.resolve = resolve; run.reject = reject; });
    started.push(run);
    return run.promise;
  });
  const chat = { spaceId: "space", sessionId: "chat" };
  const photo = { uri: "file:///photo.jpg", name: "photo.jpg", mimeType: "image/jpeg", size: 10 };
  const doc = { uri: "file:///doc.pdf", name: "doc.pdf", mimeType: "application/pdf", size: 20 };
  uploads.prepare(chat, [photo, doc]);
  uploads.prepare(chat, [photo, doc]);
  assert.equal(started.length, 2, "attaching starts each upload once, however often the composer re-renders");
  started[0].onProgress(0.5);
  assert.deepEqual(uploads.state(chat, photo), { status: "uploading", progress: 0.5 });
  started[0].onProgress(0.52);
  assert.deepEqual(uploads.state(chat, photo), { status: "uploading", progress: 0.5 }, "small progress steps do not redraw the chip");
  started[0].resolve({ publicUrl: "https://cdn/photo", mimeType: "image/jpeg" });
  await Promise.resolve(); await Promise.resolve();
  assert.deepEqual(uploads.state(chat, photo), { status: "ready" });
  assert.deepEqual(await uploads.claim(chat, photo), { publicUrl: "https://cdn/photo", mimeType: "image/jpeg" }, "a send uses the finished upload instead of uploading again");
  assert.equal(started.length, 2);
  uploads.release(chat, [photo, doc]);
  assert.equal(started[1].signal.aborted, true, "removing an unsent chip stops its upload");
  assert.equal(uploads.state(chat, doc), null);
  assert.notEqual(uploads.state(chat, photo), null, "an upload a send has claimed is not released with the composer");
  uploads.prepare(chat, [doc]);
  started[2].reject(new Error("offline"));
  await Promise.resolve(); await Promise.resolve();
  assert.equal(uploads.state(chat, doc).status, "failed", "a failed pre-upload shows on the chip before sending");
  const retried = uploads.claim(chat, doc);
  assert.equal(started.length, 4, "sending retries a failed pre-upload once");
  started[3].resolve({ publicUrl: "https://cdn/doc", mimeType: "application/pdf" });
  assert.equal((await retried).publicUrl, "https://cdn/doc");
  uploads.forget(chat, [photo, doc]);
  assert.equal(uploads.state(chat, photo), null, "a sent upload is dropped, so attaching the file again uploads it again");
  uploads.prepare({ spaceId: "space" }, [photo]);
  assert.equal(started.length, 5, "a new Chat's upload is its own; it is not shared with an existing Chat");
  uploads.dispose();
  assert.equal(started[4].signal.aborted, true, "signing out stops every pending upload");
}

{
  const chats = [
    { id: "old", title: "Old", lastActivityAt: "2026-11-01T00:00:00Z" },
    { id: "a/b", title: "  Newest  ", lastActivityAt: "2026-11-03T00:00:00Z" },
    { id: "blank", title: "  ", lastActivityAt: "2026-11-03T01:00:00Z" },
    { id: "mid", title: "Mid", lastActivityAt: "2026-11-02T00:00:00Z" },
    { id: "older", title: "Older", lastActivityAt: "2026-10-01T00:00:00Z" },
  ];
  const shortcuts = launcherShortcuts("New Chat", chats);
  assert.deepEqual(shortcuts.map((shortcut) => shortcut.url), ["cohub://new-chat", "cohub://chat/a%2Fb", "cohub://chat/mid", "cohub://chat/old"], "New Chat leads, then the three latest titled Chats as links the bridge validates");
  assert.equal(shortcuts[1].title, "Newest");
  assert.equal(launcherShortcutsKey(launcherShortcuts("New Chat", [...chats].reverse())), launcherShortcutsKey(shortcuts), "an equal list in another order is not republished");
  assert.deepEqual(launcherShortcuts("New Chat", []).map((shortcut) => shortcut.kind), ["new-chat"]);
}
{
  const share = incomingShareFromItems([
    { value: "Look at this", shareType: "text", contentUri: null, contentMimeType: null, originalName: null, contentSize: null },
    { value: "https://example.com", shareType: "url", contentUri: "https://example.com", contentType: "website", contentMimeType: "text/html", originalName: null, contentSize: null },
    { value: "content://media/1", shareType: "image", contentUri: "file:/data/user/0/app/cache/photo.jpg", contentType: "image", contentMimeType: "image/jpeg", originalName: "photo.jpg", contentSize: 120 },
    { value: "content://docs/2", shareType: "file", contentUri: "file:///cache/report.pdf", contentType: "file", contentMimeType: null, mimeType: "application/pdf", originalName: " ", contentSize: null },
  ]);
  assert.equal(share.text, "Look at this\n\nhttps://example.com", "text and links prefill the composer");
  assert.deepEqual(share.attachments, [
    { uri: "file:///data/user/0/app/cache/photo.jpg", name: "photo.jpg", mimeType: "image/jpeg", size: 120 },
    { uri: "file:///cache/report.pdf", name: "shared-4", mimeType: "application/pdf", size: 0 },
  ], "files attach with readable file URIs and a fallback name");
  assert.equal(incomingShareFromItems([{ value: " ", shareType: "text", contentUri: null, contentMimeType: null, originalName: null, contentSize: null }]), null);
  for (const path of ["cohub://expo-sharing", "/expo-sharing", "expo-sharing?x=1"]) assert.equal(isShareIntentPath(path), true, path);
  for (const path of ["cohub://chat/expo-sharing", "/expo-sharing-other", "cohub://callback"]) assert.equal(isShareIntentPath(path), false, path);
}

{
  // Unsubmitted sends sit after everything known and never claim or yield a row by a provisional number.
  const awaiting = (id, order, turnSequence = 1) => ({ id: `local-${id}`, role: "user", sequence: turnSequence * 2 - 1, meta: { optimistic: true, awaitingSubmit: true, sendOrder: order, clientMessageId: id, turnSequence } });
  const placed = placeAwaitingSends([awaiting("b", 2), awaiting("a", 1)], turnRange(1, 3));
  assert.deepEqual(placed.map((message) => [message.id, message.meta.turnSequence]), [["local-a", 4], ["local-b", 5]], "waiting sends follow the loaded tail in send order");
  const sameNumber = { id: "turn-1:user", role: "user", sequence: 1, meta: { turnId: "turn-1", turnSequence: 1 } };
  assert.deepEqual(mergeDisplayMessages([sameNumber], [awaiting("a", 1)]).map((message) => message.id).sort(), ["local-a", "turn-1:user"], "a server row with the same provisional number does not swallow a waiting send");
  assert.deepEqual(mergeDisplayMessages([{ ...sameNumber, meta: { ...sameNumber.meta, clientMessageId: "a" } }], [awaiting("a", 1)]).map((message) => message.id), ["turn-1:user"], "its own Turn, matched by clientMessageId, replaces it");
  assert.equal(followupQueueItems([{ ...queuedFollowup("other", 1), meta: null }], "active", [{ ...awaiting("a", 1), meta: { ...awaiting("a", 1).meta, queuedFollowup: true } }]).length, 1, "a waiting follow-up stays in the queue beside a server Turn with its provisional number");
  assert.deepEqual([isSubmittingSend(awaiting("a", 1)), isSubmittingSend({ ...awaiting("a", 1), meta: { optimistic: true } }), isSubmittingSend({ ...awaiting("a", 1), meta: { optimistic: true, queuedFollowup: true } })], [false, true, false], "the reply placeholder waits for a send that is out, not one in the local or server queue");
}
{
  // The send queue: one Chat at a time in order, a failure holds the rest, and other Chats are unaffected.
  const queue = createSendQueue();
  const log = [];
  const gate = Promise.withResolvers();
  const first = queue.enqueue("chat", { id: "a", order: 1, run: async () => { log.push("a"); await gate.promise; } });
  const second = queue.enqueue("chat", { id: "b", order: 2, run: async () => { log.push("b"); } });
  void queue.enqueue("other", { id: "c", order: 3, run: async () => { log.push("c"); } });
  assert.deepEqual([log, queue.has("chat", "b")], [["a", "c"], true], "a second Chat's send does not wait for the first Chat's");
  gate.reject(new Error("offline"));
  await assert.rejects(first, /offline/);
  await flushSync();
  assert.deepEqual([log, queue.blocked()], [["a", "c"], [["chat", "a"]]], "a failure holds the sends behind it");
  queue.release("chat", "a");
  await second;
  assert.deepEqual(log, ["a", "c", "b"]);
}
{
  // A new Chat's draft slot while its first message starts the Chat, in each write order.
  const slot = { text: "" };
  const fresh = () => {
    slot.text = "";
    return createNewChatDraft({ save: async (text) => { slot.text = text; }, clearIf: async (expected) => { if (slot.text === expected) slot.text = ""; } });
  };
  let draft = fresh();
  draft.send("ship it", "");
  draft.persist("");
  assert.equal(slot.text, "ship it", "the 400 ms autosave of the emptied composer does not erase the text being sent");
  draft = fresh();
  draft.send("ship it", "");
  draft.persist("");
  assert.equal(slot.text, "ship it", "nor does the save on unmount, so a process killed mid-send still finds the words");
  draft.accepted(false);
  await flushSync();
  assert.equal(slot.text, "", "acceptance clears the snapshot this send wrote");
  draft.persist("later");
  assert.equal(slot.text, "", "after the Chat exists the composer saves into that Chat's draft, not the new-Chat slot");
  draft = fresh();
  draft.send("ship it", "");
  draft.persist("and then");
  assert.equal(slot.text, "ship it\n\nand then", "typing during the send keeps both");
  draft.accepted(true);
  await flushSync();
  assert.equal(slot.text, "and then", "accepted after the screen closed: what was typed during the send stays, the sent text goes");
  draft = fresh();
  draft.send("ship it", "");
  slot.text = "another screen's draft";
  draft.accepted(false);
  await flushSync();
  assert.equal(slot.text, "another screen's draft", "acceptance clears only what this screen wrote");
  draft = fresh();
  draft.send("ship it", "");
  draft.discard("next");
  assert.equal(slot.text, "next", "deleting the failed bubble drops its text from the slot");
}
{
  // Space rows: the second line is always laid out, so a count that arrives later fades in without moving the title or time.
  // One mounted row across renders: state keeps what it was initialized with.
  const slots = [];
  let cursor = 0;
  const renderSpaceRow = loadChromeComponent("../src/components/SpaceRow.tsx", "SpaceRow", {
    ...chromeScope, useState: (initial) => { const index = cursor++; if (!(index in slots)) slots[index] = typeof initial === "function" ? initial() : initial; return [slots[index], () => {}]; },
    displaySpaceName: (space) => space.name, useRelativeTime: () => "1d", Avatar: "Avatar", debugAlias: () => "space-1", haptics: {}, SwipeActions: "SwipeActions", ContextMenu: "ContextMenu",
    Animated: { View: "AnimatedView" }, FadeIn: { duration: () => "fade-in" }, motion,
  });
  const row = (props) => { cursor = 0; return chromeNodes(renderSpaceRow({ space: { id: "s", name: "Space", status: "idle" }, onPress: () => {}, ...props })).find((node) => node.type === "ListRow").props; };
  const before = row({ sessionCount: null });
  const after = row({ sessionCount: { count: 20, hasMore: true } });
  assert.ok(before.subtitle && after.subtitle, "a row without a description keeps its second line before and after the count");
  assert.deepEqual([before.title, before.meta, before.trailing], [after.title, after.meta, null], "the count only fills the trailing slot");
  assert.equal(after.trailing.props.entering, "fade-in", "a count that arrives fades in");
  slots.length = 0;
  assert.equal(row({ sessionCount: { count: 20, hasMore: true } }).trailing.props.entering, undefined, "a count known when the row mounts (cache, recycled row) appears without a fade");
  slots.length = 0;
  const described = row({ space: { id: "s", name: "Space", status: "idle", description: "About" }, sessionCount: { count: 3, hasMore: false } });
  assert.deepEqual([described.subtitle, described.trailing], ["About", null], "a description owns the second line");
}

{
  const path = "../src/components/AdaptiveSheet.tsx";
  const constants = {};
  for (const name of ["COMPACT_BREAKPOINT", "CARD_MARGIN", "CONTENT_PADDING", "FLOAT_MARGIN", "FLOATING_PANEL", "PAGE_PANEL", "PAGE_PANEL_BOTTOM", "GRABBER", "GRABBER_SLOT", "SCRIM"]) constants[name] = loadChromeComponent(path, name, constants);
  const keyboard = {};
  let window = { width: 1152, height: 720 };
  const hooks = createScreenHooks();
  const renderSheet = loadChromeComponent(path, "AdaptiveSheet", {
    ...chromeScope, ...hooks.hooks,
    ...constants,
    RELEASE_PROJECTION_S: 0.1, CLOSE_TIMING: {}, motion, scrim: { dark: 0.5, light: 0.3 }, springs: {},
    useAppTheme: () => ({ mode: "light", spacing: { lg: 16 } }),
    useSafeAreaInsets: () => ({ top: 24, bottom: 16, left: 0, right: 0 }),
    useWindowDimensions: () => window,
    useSharedValue: (value) => ({ get: () => value, set() {} }), useAnimatedStyle: () => ({}),
    cancelAnimation() {}, withSpring: () => 0, withTiming: () => 0, withDelay: () => 0, interpolate: () => 0, Extrapolation: {}, scheduleOnRN() {},
    requestAnimationFrame: () => 0, cancelAnimationFrame() {},
    Gesture: { Pan: () => new Proxy({}, { get: (target, key, proxy) => () => proxy }) },
    KeyboardEvents: { addListener: (name, listener) => { keyboard[name] = listener; return { remove() {} }; } },
    Modal: "Modal", GlassBackdrop: "GlassBackdrop", GestureHandlerRootView: "GestureHandlerRootView", KeyboardAvoidingView: "KeyboardAvoidingView",
    Reanimated: { View: "ReanimatedView" }, ScrollView: "ScrollView", Freeze: "Freeze", SheetDrag: "SheetDrag", ToastViewport: "ToastViewport", SheetConfirmButton: "SheetConfirmButton",
    CompactSettingsRows: { Provider: "CompactSettingsRowsProvider" },
  });
  const render = (props) => chromeNodes(hooks.render(() => renderSheet({ visible: true, title: "Turns", onClose() {}, children: "list", ...props })));
  const panel = (props) => Object.assign({}, ...render(props).find((node) => node.props.role === "dialog").props.style.flat(Infinity).filter(Boolean));
  const container = (props) => {
    const nodes = render(props);
    const dialog = nodes.find((node) => node.props.role === "dialog");
    return nodes.find((node) => [node.props.children].flat().includes(dialog));
  };
  const turns = { fullHeight: true, scrollable: false, contentStyle: { flex: 1, minHeight: 0 } };

  assert.equal(panel(turns).height, 720 - 48, "a full-height tablet card has a height, so the turn list's flex:1 body is not collapsed to 0");
  assert.equal(panel({}).height, undefined, "a regular tablet card still sizes to its content");
  assert.equal(container({}).props.style.paddingBottom, 24);
  keyboard.keyboardWillShow({ height: 21 });
  assert.equal(container({}).props.style.paddingBottom, 24, "a floating keyboard's few-dp inset leaves the card where it is");
  keyboard.keyboardWillShow({ height: 340 });
  assert.equal(container({}).props.style.paddingBottom, 340, "a docked keyboard lifts the card above it");
  assert.equal(panel(turns).height, 720 - 24 - 340, "the full-height card fits between the top margin and the keyboard");
  keyboard.keyboardWillHide();

  assert.match(readFileSync(new URL("../src/components/AboutScreen.tsx", import.meta.url), "utf8"), /<AdaptiveSheet\s+visible=\{feedbackOpen\}\s+detent="fit"/, "the feedback sheet sizes to its content");
  // The reporter's phone (cfeed 01M6XJX36YG2JGSDND178C86N0): an 817 dp window whose keyboard top sits at 514.
  window = { width: 375, height: 817 };
  const keyboardTop = 514;
  assert.ok(!render({}).some((node) => node.type === "KeyboardAvoidingView"), "keyboardHeight is the only signal that moves a sheet");
  assert.equal(panel(turns).height, 817 - 24, "a phone page sheet fills the height below the status bar");
  assert.equal(panel({ detent: "fit" }).height, undefined, "a phone fit sheet sizes to its content");
  const edges = (props) => {
    const style = panel(props);
    const bottom = 817 - container(props).props.style.paddingBottom - (style.marginBottom ?? 0);
    return { top: bottom - (style.height ?? style.maxHeight), bottom };
  };
  const scroller = (props) => render(props).find((node) => node.type === "ScrollView");
  const fit = { detent: "fit", confirm: { label: "Submit", onPress() {} } };
  assert.deepEqual(edges(fit), { top: 24 + 8, bottom: 817 - 8 }, "a tall fit sheet floats clear of the status bar and the screen's bottom");
  assert.equal(scroller(fit).props.style.maxHeight, 817 - 24 - 16 - 100 - 20, "attachments past the fit sheet's height scroll inside its body");
  const scrolled = chromeNodes(scroller(fit));
  assert.ok(!scrolled.some((node) => ["IconButton", "SheetConfirmButton"].includes(node.type)), "close and submit stay in the header, outside the scroller");

  keyboard.keyboardWillShow({ height: 817 - keyboardTop });
  assert.ok(edges(fit).bottom <= keyboardTop && edges(fit).top >= 24, "the fit sheet sits between the status bar and the keyboard");
  assert.ok(scroller(fit).props.style.maxHeight >= 12 + 120, "the feedback input still fits in the scroller above the keyboard");
  assert.deepEqual(edges(turns), { top: 24, bottom: keyboardTop }, "a page sheet keeps its top edge and ends at the keyboard");
  assert.equal(panel(turns).borderBottomLeftRadius, undefined, "above the keyboard a page sheet's bottom is square");
  keyboard.keyboardWillHide();
  assert.deepEqual(edges(turns), { top: 24, bottom: 817 }, "a page sheet returns to the full height below the status bar");

  // A page sheet opened from a control (the update banner) unfolds out of its frame: one surface under the panel,
  // only on a phone's page sheet clear of the keyboard.
  const origin = { x: 12, y: 32, width: 351, height: 56, radius: 20 };
  const unfolding = (props) => render(props).filter((node) => node.type === "ReanimatedView" && node.props.className === "absolute bg-surface");
  assert.equal(unfolding({ origin }).length, 1, "a phone's page sheet unfolds from its origin");
  assert.equal(unfolding({}).length, 0, "without an origin a sheet slides up as before");
  assert.equal(unfolding({ ...fit, origin }).length, 0, "a fit sheet ignores the origin");
  keyboard.keyboardWillShow({ height: 300 });
  assert.equal(unfolding({ origin }).length, 0, "above the keyboard the sheet slides");
  keyboard.keyboardWillHide();
  const morphFrame = loadChromeComponent(path, "sheetMorphFrame", constants);
  const page = { x: 0, y: 24, width: 375, height: 793 };
  assert.deepEqual(morphFrame(origin, page, 0), { left: 12, top: 32, width: 351, height: 56, borderTopLeftRadius: 20, borderTopRightRadius: 20, borderBottomLeftRadius: 20, borderBottomRightRadius: 20 }, "the surface starts as the control");
  assert.deepEqual(morphFrame(origin, page, 1), { left: 0, top: 24, width: 375, height: 793, borderTopLeftRadius: 38, borderTopRightRadius: 38, borderBottomLeftRadius: 62, borderBottomRightRadius: 62 }, "and lands as the page sheet, corners included");
  hooks.unmount();
}

// The primary Bot is created once, adopted when it already exists, and never touches a same-slug Space without the bot mod.
// A Bot keeps two Chats in `.agents/bot.json` (`session` it works in, `chat` the user reads) and the fallback hook;
// whatever is missing is made, nothing that exists is rewritten.
{
  const BOT_MOD = "bot-mod-space";
  const source = ts.transpileModule(readFileSync(new URL("../src/data/primary-bot.ts", import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const primaryBot = {};
  new Function("require", "exports", source)((name) => {
    if (name === "@/src/config") return { BOT_MOD_SPACE_ID: BOT_MOD };
    if (name === "./bot-mode") return { PRIMARY_BOT_SLUG, botModelFrom, botContextWindowFrom };
    throw new Error(`Unexpected primary-bot dependency: ${name}`);
  }, primaryBot);
  const httpError = (status, message = `HTTP ${status}`) => Object.assign(new Error(message), { status });
  const BOT_JSON = ".agents/bot.json";
  const HOOK = ".cohub/hooks/bot-fallback.yml";
  const TEMPLATE = "templates/bot-fallback.yml";
  const hookYaml = "schema: cohub.space-hook.v1\non:\n  event: session.turn.finalized\nrun: bash /mods/cohubbot/bin/fallback\n";
  const botClient = ({ owned = [], mods = [], files = {}, chats = [], readErrors = {}, createError = null } = {}) => {
    const calls = [];
    const lookups = [...owned];
    const known = new Set(chats);
    let created = 0;
    const client = {
      spaces: {
        getOwnedBySlug: async (slug) => { calls.push(["get", slug]); const next = lookups.shift(); if (next instanceof Error) throw next; return next; },
        create: async (input) => { calls.push(["create", input]); if (createError) throw createError; return { space: { id: "new-bot" }, taskRunId: "task" }; },
      },
      space: (spaceId) => ({
        mods: { list: async () => { calls.push(["mods", spaceId]); return { items: mods }; } },
        files: {
          read: async (path) => {
            calls.push(["read", spaceId, path]);
            if (readErrors[path]) throw readErrors[path];
            if (path in files) return { path, content: files[path] };
            throw httpError(404, "File not found.");
          },
          write: async (input) => { calls.push(["write", spaceId, input]); files[input.path] = input.content; return { path: input.path }; },
        },
        sessions: {
          list: async (options) => { calls.push(["chats", spaceId, options.ids]); return { sessions: options.ids.filter((id) => known.has(id)).map((id) => ({ id, spaceId })) }; },
          create: async (input) => { const id = `chat-${++created}`; known.add(id); calls.push(["chat", spaceId, input?.title ?? null]); return { ok: true, session: { id, spaceId } }; },
        },
        profile: async (body) => { calls.push(["profile", spaceId, body]); return { space: { id: spaceId } }; },
      }),
    };
    return { client, calls, files };
  };
  const botMod = (enabled = true) => ({ modSpaceId: BOT_MOD, enabled });
  const personaWrite = (spaceId) => ["write", spaceId, { path: ".agents/APPEND_SYSTEM.md", content: primaryBot.PRIMARY_BOT_PERSONA, encoding: "utf-8" }];
  const botJsonWrite = (spaceId, file) => ["write", spaceId, { path: BOT_JSON, content: `${JSON.stringify(file)}\n`, encoding: "utf-8" }];
  const hookWrite = (spaceId) => ["write", spaceId, { path: HOOK, content: hookYaml, encoding: "utf-8" }];
  const writes = (calls) => calls.filter(([kind]) => kind === "write" || kind === "chat");

  const avatar = "https://cca.neta.art/avatars/webp/a.webp";
  const fresh = botClient({ owned: [httpError(404)], files: { "avatars.json": JSON.stringify([avatar]), [TEMPLATE]: hookYaml } });
  assert.deepEqual(await primaryBot.ensurePrimaryBot(fresh.client), { status: "created", spaceId: "new-bot", sessionId: "chat-1", chatId: "chat-2" });
  assert.deepEqual(writes(fresh.calls), [
    personaWrite("new-bot"),
    ["chat", "new-bot", null],
    ["chat", "new-bot", "Cohub · Chat"],
    botJsonWrite("new-bot", { session: "chat-1", chat: "chat-2" }),
    hookWrite("new-bot"),
  ], "a new Bot gets its persona, the Chat it works in, the Chat the user reads, bot.json naming both, and the fallback hook");
  assert.ok(fresh.calls.some(([kind, spaceId]) => kind === "profile" && spaceId === "new-bot"), "and an avatar from the bot mod's list");

  const noAvatars = botClient({ owned: [httpError(404)] });
  assert.deepEqual(await primaryBot.ensurePrimaryBot(noAvatars.client), { status: "created", spaceId: "new-bot", sessionId: "chat-1", chatId: "chat-2" }, "an unreadable avatar list still creates the Bot");
  assert.ok(!writes(noAvatars.calls).some(([, , input]) => input?.path === HOOK), "with no template to copy, the hook is skipped");

  const oldBot = botClient({ owned: [{ id: "bot" }], mods: [botMod(false)], files: { ".agents/APPEND_SYSTEM.md": "# Custom", [BOT_JSON]: JSON.stringify({ session: "main", note: "kept" }), [TEMPLATE]: hookYaml }, chats: ["main"] });
  assert.deepEqual(await primaryBot.ensurePrimaryBot(oldBot.client), { status: "ready", spaceId: "bot", sessionId: "main", chatId: "chat-1", modEnabled: false }, "a disabled bot mod is reported, not changed");
  assert.deepEqual(writes(oldBot.calls), [["chat", "bot", "Cohub · Chat"], botJsonWrite("bot", { session: "main", note: "kept", chat: "chat-1" }), hookWrite("bot")], "a Bot without `chat` gets one; its working Chat and other keys stay");
  assert.ok(!oldBot.calls.some(([kind]) => kind === "profile"), "an existing Bot keeps its avatar");

  const complete = { ".agents/APPEND_SYSTEM.md": "# Custom", [BOT_JSON]: JSON.stringify({ session: "main", chat: "talk" }), [HOOK]: "custom hook", [TEMPLATE]: hookYaml };
  const kept = botClient({ owned: [{ id: "bot" }], mods: [botMod()], files: { ...complete }, chats: ["main", "talk"] });
  assert.deepEqual(await primaryBot.ensurePrimaryBot(kept.client), { status: "ready", spaceId: "bot", sessionId: "main", chatId: "talk", modEnabled: true });
  assert.deepEqual(writes(kept.calls), [], "a complete Bot is never rewritten, its own hook included");

  const gone = botClient({ owned: [{ id: "bot" }], mods: [botMod()], files: { ...complete }, chats: ["main"] });
  assert.equal((await primaryBot.ensurePrimaryBot(gone.client)).chatId, "chat-1");
  assert.deepEqual(writes(gone.calls), [["chat", "bot", "Cohub · Chat"], botJsonWrite("bot", { session: "main", chat: "chat-1" })], "a deleted user Chat is made again");

  const unreadable = botClient({ owned: [{ id: "bot" }], mods: [botMod()], readErrors: { [BOT_JSON]: httpError(503, "sandbox offline") } });
  assert.deepEqual(await primaryBot.ensurePrimaryBot(unreadable.client), { status: "error", message: "sandbox offline" });
  assert.deepEqual(writes(unreadable.calls), [], "a bot.json read failure creates and writes nothing");

  const malformed = botClient({ files: { [BOT_JSON]: "[1]" } });
  await assert.rejects(primaryBot.ensureBotChats(malformed.client, "sub", "Writer"), /not valid/);
  assert.deepEqual(writes(malformed.calls), [], "a bot.json that is not an object is never overwritten");

  const sub = botClient({ files: { [TEMPLATE]: hookYaml } });
  const subChats = await primaryBot.ensureBotChats(sub.client, "sub", "Writer");
  assert.deepEqual([subChats.session.id, subChats.chat.id], ["chat-1", "chat-2"], "a sub-Bot without bot.json gets both Chats on first open");
  assert.deepEqual(writes(sub.calls).map(([kind, , input]) => kind === "chat" ? input : input.path), [null, "Writer · Chat", BOT_JSON, HOOK]);

  const conflict = botClient({ owned: [{ id: "mine" }], mods: [{ modSpaceId: "other", enabled: true }] });
  assert.deepEqual(await primaryBot.ensurePrimaryBot(conflict.client), { status: "conflict", spaceId: "mine" });
  assert.deepEqual(conflict.calls, [["get", "cohubbot"], ["mods", "mine"]], "a same-slug Space without the bot mod is left untouched");

  const raced = botClient({ owned: [httpError(404), { id: "other-device" }], mods: [botMod()], createError: httpError(409, "space slug already exists"), files: { ...complete }, chats: ["main", "talk"] });
  assert.deepEqual(await primaryBot.ensurePrimaryBot(raced.client), { status: "ready", spaceId: "other-device", sessionId: "main", chatId: "talk", modEnabled: true }, "a slug conflict on create adopts the Bot another device made");

  const failed = botClient({ owned: [httpError(500, "server down")] });
  assert.deepEqual(await primaryBot.ensurePrimaryBot(failed.client), { status: "error", message: "server down" });
}

// The user's Chat with a Bot: what the Bot `say`s (a note with an origin) is the Bot; the user's own notes are the user.
{
  assert.equal(isBotSpace({ slug: "cohubbot-writer" }), true);
  assert.equal(isBotSpace({ slug: "cohubbots" }), false, "only the exact slug or a cohubbot- prefix marks a Bot");
  const said = { id: "said", executionKind: "note", sourceTurnId: "said", meta: { origin: BOT_SAY_ORIGIN }, sequence: 3, userText: "On it.", userContent: [{ type: "text", text: "On it." }], createdAt: "2026-11-10T10:03:00Z" };
  const typed = { id: "typed", executionKind: "note", sourceTurnId: "typed", meta: { clientMessageId: "c1" }, sequence: 4, userText: "Plan my week", userContent: [], createdAt: "2026-11-10T10:04:00Z" };
  assert.equal(botNoteSpace(said), BOT_SAY_ORIGIN.spaceId);
  assert.equal(botNoteSpace(typed), null, "a note the user wrote has no origin, though the timeline gives it a source Turn");
  assert.equal(botNoteSpace({ ...said, executionKind: "agent" }), null);
  const space = BOT_SAY_ORIGIN.spaceId;
  assert.deepEqual(latestBotNote([typed, said, { ...said, id: "older", sequence: 1, userText: "Hi" }], space), { text: "On it.", at: "2026-11-10T10:03:00Z", messageId: "said:user", from: null, to: null }, "a Bot row shows the last thing the Bot said, not the user's last message");
  const told = { ...said, id: "told", sequence: 5, userText: "Deck checked.", meta: { origin: { ...BOT_SAY_ORIGIN, spaceId: "5b0c2d4e-6f70-4a81-9b92-a3b4c5d6e7f8" } } };
  assert.equal(latestBotNote([said, told], space).from, "5b0c2d4e-6f70-4a81-9b92-a3b4c5d6e7f8", "a row names the other Bot when it wrote last");
  const reported = { ...said, id: "reported", sequence: 6, userText: "@[Writer](cohub://spaces/5b0c2d4e-6f70-4a81-9b92-a3b4c5d6e7f8) Deck sent." };
  assert.deepEqual([latestBotNote([told, reported], space).to, latestBotNote([told, reported], space).text, latestBotNote([told, reported], space).from], ["5b0c2d4e-6f70-4a81-9b92-a3b4c5d6e7f8", "Deck sent.", null], "and when the Bot's last note was for another Bot, names that one");
  assert.equal(latestBotNote([typed], space), null);
  const missing = Object.assign(new Error("File or directory not found."), { status: 404 });
  assert.deepEqual(botDirectory({ entries: [], loading: false, error: missing }), { entries: [], known: true, error: null }, "a folder a Bot has not written yet reads as empty");

  const spaces = [
    { id: "writer", slug: "cohubbot-writer", updatedAt: "2026-10-01T00:00:00Z" },
    { id: "idle", slug: "cohubbot-idle", lastActivityAt: "2026-11-04T00:00:00Z", updatedAt: "2026-10-01T00:00:00Z" },
    { id: "primary", slug: "cohubbot", updatedAt: "2026-10-01T00:00:00Z" },
  ];
  const bots = new Map([["writer", { note: { text: "Done", at: "2026-11-05T00:00:00Z", messageId: "w:user" }, chatId: "w-chat" }], ["primary", { note: null, chatId: "p-chat" }]]);
  const entries = botEntries(spaces, bots, new Set(["writer"]), new Set(["idle"]));
  assert.deepEqual(entries.map((entry) => entry.space.id), ["primary", "writer", "idle"], "the primary Bot stays on top; the rest follow the last thing they said");
  assert.deepEqual(entries.map((entry) => [entry.chatId, entry.running, entry.needsYou]), [["p-chat", false, false], ["w-chat", true, false], [null, false, true]]);
  const pinnedSpaces = [{ ...spaces[0], isPinned: true, createdAt: "2026-09-01T00:00:00Z" }, { ...spaces[1], isPinned: true, createdAt: "2026-08-01T00:00:00Z" }, { ...spaces[2], createdAt: "2026-10-01T00:00:00Z" }, { id: "loose", slug: "cohubbot-loose" }];
  assert.deepEqual(pinnedBotEntries(botEntries(pinnedSpaces, bots, new Set(), new Set())).map((entry) => entry.space.id), ["primary", "idle", "writer"], "the primary Bot is the first face, pinned or not; pinned Bots follow oldest first, whoever spoke last");
  assert.deepEqual(pinnedBotEntries(botEntries([spaces[2]], bots, new Set(), new Set())), [], "alone, the primary Bot stays a row, which shows what it last said");

  assert.deepEqual(relayContent([{ type: "text", text: "Plan my week" }, { type: "image", data: "x" }], "<bot_reminder>say</bot_reminder>"), [{ type: "text", text: "Plan my week\n\n<bot_reminder>say</bot_reminder>" }, { type: "image", data: "x" }], "the reminder follows the user's words after a blank line");
  assert.deepEqual(relayContent([{ type: "image", data: "x" }], "r"), [{ type: "image", data: "x" }, { type: "text", text: "r" }]);
  assert.deepEqual(relayContent([{ type: "text", text: "Hi" }], null), [{ type: "text", text: "Hi" }], "without a reminder the words go as typed");
  const at = (minutes) => new Date(Date.parse("2026-11-11T08:00:00") + minutes * 60_000).toISOString();
  const thread = [
    { id: "a", createdAt: at(0), by: null },
    { id: "b", createdAt: at(1), by: "bot" },
    { id: "c", createdAt: at(2), by: "bot" },
    { id: "p", createdAt: at(2), by: "peer" },
    { id: "d", createdAt: at(3), by: null },
    { id: "e", createdAt: at(3 + BOT_TIME_GAP_MS / 60_000), by: null },
    { id: "f", createdAt: at(24 * 60), by: "bot" },
    { id: "g", createdAt: null, by: "bot" },
  ];
  assert.deepEqual(botPlacements(thread, (message) => message.by), [
    { time: at(0), gap: 0 },
    { time: null, gap: BOT_TURN_GAP },
    { time: null, gap: 0 },
    { time: null, gap: BOT_TURN_GAP },
    { time: null, gap: BOT_TURN_GAP },
    { time: at(3 + BOT_TIME_GAP_MS / 60_000), gap: 0 },
    { time: at(24 * 60), gap: 0 },
    { time: null, gap: 0 },
  ], "the time shows first, after a long pause, and on a new day; the gap opens only where the writer changes");
  const label = (key, params) => `${key === "bots.time.today" ? "Today" : "Yesterday"} ${params.time}`;
  const now = Date.parse("2026-11-11T12:00:00");
  assert.equal(formatThreadTime("2026-11-11T08:00:00", label, "en", now), "Today 8:00 AM");
  assert.equal(formatThreadTime("2026-11-10T23:59:00", label, "en", now), "Yesterday 11:59 PM");
  assert.equal(formatThreadTime("2026-11-02T07:05:00", label, "en", now), "Nov 2 7:05 AM");
  assert.equal(formatThreadTime("2025-11-02T07:05:00", label, "en", now), "Nov 2, 2025 7:05 AM");
}

// Handing the user's words to the Bot: the reminder, the Bot window, Cohub, and a steer when the Bot is mid-run.
{
  const source = ts.transpileModule(readFileSync(new URL("../src/data/bot-relay.ts", import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const steered = [];
  let steerError = null;
  const relay = {};
  new Function("require", "exports", source)((name) => {
    if (name === "@/src/config") return { BOT_MOD_SPACE_ID: "bot-mod" };
    if (name === "./bot-mode") return { relayContent };
    if (name === "./followup-queue") return { steerQueuedFollowup: async (_client, spaceId, sessionId, turnId) => { if (steerError) throw steerError; steered.push([spaceId, sessionId, turnId]); } };
    throw new Error(`Unexpected bot-relay dependency: ${name}`);
  }, relay);
  const prompts = [];
  let status = "running";
  const reads = [];
  const client = { space: (spaceId) => ({
    prompt: async (body) => { prompts.push([spaceId, body]); return { mode: "immediate", turn: { id: "relayed", status } }; },
    files: { read: async (path) => { reads.push([spaceId, path]); return { path, content: " <bot_reminder>say</bot_reminder>\n" }; } },
  }) };
  const reminder = await relay.loadBotReminder(client);
  assert.equal(reminder, "<bot_reminder>say</bot_reminder>");
  await relay.loadBotReminder(client);
  assert.deepEqual(reads, [["bot-mod", "reminder.txt"]], "the reminder is read from the bot mod once per launch");
  assert.deepEqual(botModelFrom({ model: { provider: "cohub", id: "claude-opus-5-5", thinkingLevel: "high" } }), { provider: "cohub", id: "claude-opus-5-5", thinkingLevel: "high" }, "a Bot's saved model is read from its bot.json");
assert.equal(botModelFrom({ model: { provider: "cohub" } }), null, "a model without an id is no choice");
  const firstModelEntry = (id, hidden = false) => ({ provider: "cohub", id, model: { name: `Name ${id}`, ...(hidden ? { hidden: true } : {}) } });
  assert.deepEqual(firstCatalogModel([firstModelEntry("a", true), firstModelEntry("b"), firstModelEntry("c")]), { provider: "cohub", id: "b", name: "Name b" }, "a Chat with no chosen model runs the first visible model of the catalog");
  assert.equal(firstCatalogModel([]), null, "an unloaded catalog names no default model");
  assert.equal(firstCatalogModel([firstModelEntry("a", true)]), null, "hidden models are never the default");
assert.deepEqual([botContextWindowFrom({ contextWindow: 100_000 }), botContextWindowFrom({ contextWindow: "100000" }), botContextWindowFrom({})], [100_000, null, null], "a Bot's window is read from its bot.json; anything else is no choice");
  const catalog = [{ id: "half", model: { contextWindow: 500_000, contextWindowLimit: 500_000 } }, { id: "lowered", model: { contextWindow: 200_000, contextWindowLimit: 1_000_000 } }, { id: "odd", model: { contextWindow: 272_000 } }, { id: "undeclared", model: { contextWindow: 128_000, contextWindowSource: "default" } }].map((item) => ({ provider: "cohub", ...item }));
  const windowOn = (saved, id, models = catalog) => botContextWindow(saved, id ? { provider: "cohub", id } : null, models);
  assert.deepEqual([windowOn(800_000, "half"), windowOn(200_000, "half"), windowOn(400_000, "odd"), windowOn(800_000, "lowered")], [500_000, 200_000, 272_000, 800_000], "a Bot's window is its saved choice, capped at what the platform gives its model");
  assert.deepEqual([windowOn(800_000, "half", []), windowOn(800_000, "gone"), windowOn(800_000, null), windowOn(800_000, "undeclared")], [800_000, 800_000, 800_000, 800_000], "a model whose window is not known caps nothing");
  assert.ok(chatSource.includes("contextWindow: botContextWindow(botChats.contextWindow ?? BOT_CONTEXT_WINDOW, activeModel, models)"), "a relay asks for the window the Bot's profile shows");
  const profileSource = readFileSync(new URL("../app/bot/[spaceId].tsx", import.meta.url), "utf8");
  assert.ok(profileSource.includes("botContextWindow(savedWindow, effectiveModel, models)") && profileSource.includes("BOT_CONTEXT_WINDOWS.filter((value) => botContextWindow(value, effectiveModel, models) === value)"), "the profile shows that window and offers the tiers the model's window holds");
assert.deepEqual(turnModelSelection({ provider: "cohub", model: "claude-sonnet-5", meta: { requestedThinkingLevel: "low" } }), { provider: "cohub", id: "claude-sonnet-5", thinkingLevel: "low" }, "an unset Bot page shows the model its working Chat last ran with");
assert.equal(await relay.relayToBot(client, { spaceId: "bot", sessionId: "work", content: [{ type: "text", text: "Plan my week" }], reminder, model: null, contextWindow: 200_000 }), false);
  const [spaceId, body] = prompts[0];
  assert.deepEqual([spaceId, body.mode, body.sessionId, body.harness, body.contextWindow, body.content], ["bot", "agent", "work", "cohub", 200_000, [{ type: "text", text: "Plan my week\n\n<bot_reminder>say</bot_reminder>" }]], "the Bot's working Chat gets the words with the reminder, on Cohub, at the Bot's window");
  assert.deepEqual(steered, [], "an idle Bot is not steered");
  await relay.relayToBot(client, { spaceId: "bot", sessionId: "work", content: [{ type: "text", text: "In French" }], reminder, model: { provider: "cohub", id: "claude-sonnet-5", thinkingLevel: "high" }, contextWindow: 100_000 });
  const chosen = prompts.at(-1)[1];
  assert.deepEqual([chosen.model, chosen.provider, chosen.thinkingLevel, chosen.contextWindow], ["claude-sonnet-5", "cohub", "high", 100_000], "the Bot's saved model and window ride every relay");
  status = "queued";
  assert.equal(await relay.relayToBot(client, { spaceId: "bot", sessionId: "work", content: [{ type: "text", text: "Also Friday" }], reminder, model: null, contextWindow: 200_000 }), false);
  assert.deepEqual(steered, [["bot", "work", "relayed"]], "while the Bot works, what the user adds is steered into its run");
  steerError = new Error("turn already started");
  assert.equal(await relay.relayToBot(client, { spaceId: "bot", sessionId: "work", content: [{ type: "text", text: "One more" }], reminder, model: null, contextWindow: 200_000 }), true, "a refused steer leaves the words queued, not lost");
}

// A Bot's page hands the message to the Bot, then writes it to the user's Chat: one recorded there was always delivered.
{
  const image = { type: "image", source: { type: "url", url: "https://cdn.example/photo.png" } };
  const built = [{ type: "text", text: "Plan my week" }, image];
  const steps = [];
  const harness = sendHarness({ buildPromptContent: async () => built, prompt: (body) => { steps.push(body.mode); return acceptedTurn(body, 1); } });
  await harness.send("fixture", "Plan my week", [photoDraft], { note: true, relay: async (content) => { steps.push(content); } });
  assert.deepEqual(steps, [built, "note"], "the Bot gets the uploaded image with the words before the note is written");
  assert.equal(harness.prompts[0].content, built, "the note carries the same content");

  const undelivered = sendHarness({ prompt: (body) => acceptedTurn(body, 1) });
  await assert.rejects(undelivered.send("fixture", "Plan my week", [], { note: true, relay: async () => { throw new Error("offline"); } }), /offline/);
  assert.equal(undelivered.prompts.length, 0, "a message the Bot did not get is not written as sent");
  assert.deepEqual([isFailedSend(undelivered.row("client")), undelivered.row("client").errorMessage], [true, "offline"], "it stays on its bubble as a failed send");

  let relays = 0;
  const unrecorded = sendHarness({ ids: ["first", "second"], prompt: (body, attempt) => { if (attempt === 1) throw new Error("not recorded"); return acceptedTurn(body, 1); } });
  const relay = async () => { relays += 1; };
  await assert.rejects(unrecorded.send("fixture", "Plan my week", [], { note: true, relay }), /not recorded/);
  await unrecorded.send("fixture", "Plan my week", [], { note: true, relay, retryOf: unrecorded.row("first") });
  assert.deepEqual([relays, unrecorded.prompts.length], [1, 2], "retrying a delivered message that was not recorded only records it");

  const ordinary = sendHarness({ prompt: (body) => acceptedTurn(body, 1) });
  await ordinary.send("fixture", "Hello", [], {});
  assert.equal(ordinary.prompts[0].mode, "agent", "an ordinary Chat still prompts the agent");
  assert.ok(!("contextWindow" in ordinary.prompts[0]), "and sends no Bot window");
  assert.equal(chatSource.split("...(bot ? { note: true, relay: relayToBotChat } : ").length, 3, "a Bot page send and its retry both deliver before recording");
}

// A Bot's `say` reaches an open Bot page live, its message before its Turn: it is the Bot's bubble, after the question it answers.
{
  const helpers = ["turnClientMessageId", "mergeTurnRecords", "patchTurnRecords", "isLiveMessage", "mergeMessages"].map(contextFunctionSource).join("\n");
  const scope = {
    emptyView: () => ({ messages: [], turns: [], hasMoreOlder: false, hasMoreNewer: false, windowGeneration: 0, stream: null }),
    updateView: (state, id, patch) => ({ ...state, sessionViews: { ...state.sessionViews, [id]: { ...state.sessionViews[id], ...patch } } }),
    updateLatestTurn: (state) => state, recordDebugEvent: () => {}, sortByRecent: (rows) => rows, preferNewerSession: (_current, incoming) => incoming, reconcileTurnStatusPatch: (_known, turn) => turn,
    mergeDisplayMessages, messagesFromTurns, turnSequenceForMessage, turnFitsWindow, latestTurn, isTerminalTurnStatus, isActiveTurnStatus, pendingStreamForTurn, hasFinalAssistantForTurn, isAwaitingSubmit, isFailedSend, isLocalSend, isCompactionRecord,
  };
  const { reducer, mergeMessages, isLiveMessage } = new Function(...Object.keys(scope), ts.transpileModule(`${helpers}\n${contextFunctionSource("reducer")}\nreturn { reducer, mergeMessages, isLiveMessage };`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText)(...Object.values(scope));
  const note = (id, sequence, text, meta) => ({ id, sessionId: "fixture", sequence, executionKind: "note", status: "completed", intent: "followup", userUuid: "user", userContent: [{ type: "text", text }], userText: text, assistantContent: null, assistantText: null, provider: null, model: null, stopReason: null, errorMessage: null, finalUsage: null, meta, startedAt: null, completedAt: `2026-11-11T04:3${sequence}:00Z`, durationMs: 0, createdAt: `2026-11-11T04:3${sequence}:00Z`, updatedAt: `2026-11-11T04:3${sequence}:00Z` });
  const said = note("t4", 4, "Sort of — the engineer in this Space.", { origin: BOT_SAY_ORIGIN, clientMessageId: "bot-4", userMessageId: "m4" });
  // The server's note message: the session's own message counter, no Turn sequence, no origin.
  const persisted = { type: "session.message.persisted", payload: { message: { id: "m4", sessionId: "fixture", role: "user", sequence: 4, content: said.userContent, text: said.userText, meta: { turnId: "t4", messageId: "m4", clientMessageId: "bot-4", messageKind: "user", actorUserId: "user" }, createdAt: said.createdAt } } };
  const created = { type: "session.turn.created", payload: { turn: said } };
  const history = [note("t1", 1, "hi", { clientMessageId: "c1" }), note("t2", 2, "Hi, I'm here.", { origin: BOT_SAY_ORIGIN }), note("t3", 3, "Are you our new engineer?", { clientMessageId: "c3" })];

  const deliver = (events, view = { turns: history, messages: messagesFromTurns(history), historyLoaded: true }, refreshSession = async () => {}) => {
    let state = { sessions: [], sessionViews: { fixture: { ...scope.emptyView(), ...view } } };
    let handlers;
    const session = { subscribeGeneration: () => () => {}, subscribe: (next) => { handlers = next; return () => {}; } };
    const attach = compileCallback(sessionCallbacks.attachSessionRealtime, {
      subscriptions: { current: new Map() }, sessionSpaces: { current: new Map() }, markChatEntry: () => {}, recordDebugEvent: () => {}, debugAlias: (_kind, id) => id,
      createStreamBatch, liveStreamStatusFromPatch, resyncCoordinatorRef: { current: { request: () => false } }, refreshSession, preferNewerSession: scope.preferNewerSession, isCompactionRecord, compactionInsertsTurn,
      dispatch: (action) => { state = reducer(state, action); }, stateRef: { get current() { return state; } }, userKey: "user", saveMessages: async () => {}, saveSessions: async () => {}, mergeMessages,
    });
    attach({ space: () => ({ session: () => session }) }, "space", "fixture");
    for (const event of events) {
      handlers.event?.(event);
      if (event.type === "session.message.persisted") handlers.persisted?.(event);
    }
    return state.sessionViews.fixture;
  };

  const callbackSource = (ast, name) => { let found; (function find(node) { if (ts.isVariableDeclaration(node) && node.name.getText(ast) === name) found = node.initializer.arguments[0].getText(ast); ts.forEachChild(node, find); })(ast); return found; };
  const threadSource = callbackSource(chatAst, "messages");
  const botSaidSource = callbackSource(ts.createSourceFile("timeline.tsx", readFileSync(new URL("../src/components/timeline/NativeChatTimeline.tsx", import.meta.url), "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX), "noteWriter");
  const bot = { name: "Engineer", avatarUrl: null };
  const page = (view, peer) => {
    const messages = compileCallback(threadSource, { pendingNew: null, view, messagesInWindow, withTurnSequences, mergeDisplayMessages, messagesFromTurns, isOptimisticFollowup, isAssistantIntermediate: (message) => message.meta?.messageKind === "assistant_intermediate", hasRenderableMessage: () => true, queuedFollowupIds: new Set() })();
    const turnsById = new Map(view.turns.map((turn) => [turn.id, turn]));
    const turnsBySequence = new Map(view.turns.map((turn) => [turn.sequence, [turn]]));
    const render = compileRenderMessage({ ...liveRowScope, bot: peer, botLayout: null, spaceId: BOT_SAY_ORIGIN.spaceId, messages, client: null, streamTurnId: null, replyAnchor: null, turnsById, turnsBySequence, TurnProcess: "TurnProcess", LiveTurnProcess: "LiveTurnProcess", SentToList: "SentToList", SentFromLink: "SentFromLink", isActiveTurnStatus, canForkTurn, lookupSession: () => null, openRelatedSession: () => {} });
    const nativeWriter = compileCallback(botSaidSource, { bot: peer, turnsById, botMessageSpace });
    return messages.map((item, index) => [item.text, chromeNodes(render({ item, index })).some((node) => node.type === "BotNoteBubble"), nativeWriter(item) !== null]);
  };
  const expected = [["hi", false, false], ["Hi, I'm here.", true, true], ["Are you our new engineer?", false, false], ["Sort of — the engineer in this Space.", true, true]];
  const live = deliver([persisted, created]);
  assert.deepEqual(page(live, bot), expected, "a `say` that arrives live is the Bot's bubble in both timelines, after the question it answers");
  const patched = reducer({ sessions: [], sessionTurnStatuses: {}, sessionLatestTurns: {}, sessionViews: { fixture: live } }, { type: "turn-patch", sessionId: "fixture", turn: { id: "t4", status: "completed", updatedAt: "2026-11-11T04:40:00Z" } }).sessionViews.fixture;
  assert.deepEqual(page(patched, bot), expected, "a later Turn update without meta keeps the Bot's origin");
  // Opening the page paints the cache before any Turn loads; the Bot's words stay on its side.
  const cached = JSON.parse(JSON.stringify(messagesFromTurns([...history, said])));
  assert.deepEqual(page({ ...scope.emptyView(), messages: cached, historyLoaded: false }, bot), expected, "cached rows alone place the Bot's notes on its side, in order");
  const toldCached = JSON.parse(JSON.stringify(messagesFromTurns([note("t5", 5, "Deck checked.", { origin: { ...BOT_SAY_ORIGIN, spaceId: PEER_SPACE_ID } })])))[0];
  const toldRow = compileRenderMessage({ ...liveRowScope, bot, spaceId: BOT_SAY_ORIGIN.spaceId, messages: [toldCached], client: null, streamTurnId: null, replyAnchor: null, turnsById: new Map(), turnsBySequence: new Map() })({ item: toldCached, index: 0 });
  assert.equal(chromeNodes(toldRow).find((node) => node.type === "BotExchangeRow")?.props.exchange.peer, PEER_SPACE_ID, "a cached note from another Bot keeps its sender before its Turn loads");
  assert.deepEqual(page(live, null).map(([text, bubble, native]) => [text, bubble || native]), expected.map(([text]) => [text, false]), "an ordinary Chat keeps every note as a user message, in server order");
  // A compaction record carries the session's message counter; its Turn, not the record, places the notice.
  const refreshes = [];
  const compactedRecord = (scope, id) => ({ type: "session.message.persisted", payload: { message: { id, sessionId: "fixture", role: "system", sequence: 262, content: [{ type: "system_note", note_type: "compacted", text: "Summary" }], text: null, meta: { messageKind: "compacted", turnId: "t2", compaction: { scope } }, createdAt: said.createdAt } } });
  const compacted = deliver([compactedRecord("between_turns", "m-compact"), compactedRecord("within_turn", "m-inline")], undefined, async (sessionId, options) => { refreshes.push([sessionId, options]); });
  assert.deepEqual(compacted.messages.map((message) => message.id), messagesFromTurns(history).map((message) => message.id), "a compaction record never becomes a row below the newest Turn");
  assert.deepEqual(refreshes, [["fixture", { silent: true }]], "a compaction between Turns reloads the renumbered Turns with its compact Turn");
  const opening = deliver([created], { turns: [], messages: messagesFromTurns(history), historyLoaded: false });
  assert.deepEqual([opening.turns.length, opening.messages.length, opening.historyLoaded], [0, 3, false], "a note created while the Chat opens leaves the cached thread to the first page");

  // A Bot's page is restored from its cached Turns: a note that arrives or is sent only adds its row.
  const restored = reducer({ sessions: [], sessionViews: { fixture: scope.emptyView() } }, { type: "session-cache", sessionId: "fixture", messages: messagesFromTurns(history), turns: history.slice(1) }).sessionViews.fixture;
  assert.deepEqual([restored.turns.map((turn) => turn.sequence), restored.messages.length], [[2, 3], 2], "cached Turns restore the window and its rows");
  const added = reducer({ sessions: [], sessionViews: { fixture: { ...restored, historyLoaded: true } } }, { type: "turn-upsert", sessionId: "fixture", turn: said }).sessionViews.fixture;
  assert.deepEqual([added.messages.map((message) => message.text), added.oldestCursor], [["Hi, I'm here.", "Are you our new engineer?", said.userText], 2], "a new note joins the rows already shown; nothing above it is dropped or read again");
  // The server's copy of a send can arrive before its Turn, numbered by the session's own counter.
  const typed = { id: "local-c4", sessionId: "fixture", role: "user", sequence: 7, text: "On it?", content: [{ type: "text", text: "On it?" }], meta: { optimistic: true, clientMessageId: "c4", turnSequence: 4 } };
  const copied = reducer({ sessions: [], sessionViews: { fixture: { ...restored, historyLoaded: true, messages: [...restored.messages, typed] } } }, { type: "message-add", sessionId: "fixture", message: { ...typed, id: "m4", sequence: 2, meta: { turnId: "t4", messageId: "m4", clientMessageId: "c4", messageKind: "user" } } }).sessionViews.fixture;
  assert.deepEqual(page(copied, bot).map(([text]) => text), ["Hi, I'm here.", "Are you our new engineer?", "On it?"], "it keeps its bubble's place at the end until the Turn arrives");

  // Its open reads only the notes after the cached Turns, and a send made during that read keeps its bubble.
  let state = { sessions: [], spaces: [], sessionViews: { fixture: { ...scope.emptyView(), session: { id: "fixture", spaceId: "space" }, space: { id: "space", name: "Space" } } } };
  const reads = [];
  const stored = [];
  const read = Promise.withResolvers();
  const open = compileCallback(sessionCallbacks.loadSession, {
    client: { space: () => ({ session: () => ({ turns: { listPaginated: (options) => { reads.push(options); return read.promise; } } }) }) },
    openTokens: { current: new Map() }, stateRef: { get current() { return state; } }, dispatch: (action) => { state = reducer(state, action); },
    loadMessages: async () => [], loadTurns: async () => history, cacheTurnWindow: (_session, turns) => { stored.push(turns.map((turn) => turn.sequence)); }, saveMessages: async () => {}, deleteMessages: async () => {},
    settleInterruptedSends, claimedFailedSends, mergeDisplayMessages, mergeTurnWindows, messagesFromTurns, noteWindowTail, isLiveMessage, isLocalSend, isFailedSend, sendQueueRef: { current: createSendQueue() },
    userKey: "user", recordSpaceVisit: () => {}, attachSessionRealtime: () => {}, refreshSession: async () => {}, markChatEntry: () => {}, translate: (key) => key,
    withTimeout: (promise) => promise, displaySpaceName: (space) => space.name, queryClient: { setQueryData: () => undefined },
  });
  const loading = open("fixture", { notesOnly: true });
  await flushSync();
  assert.deepEqual(reads, [{ cursor: 3, direction: "newer", limit: 100 }], "a Bot's page asks only for the notes after its cached Turns");
  state = reducer(state, { type: "message-optimistic", sessionId: "fixture", message: { id: "local-typed", sessionId: "fixture", role: "user", sequence: 9, text: "typed meanwhile", content: [], meta: { optimistic: true, clientMessageId: "typed", turnSequence: 5 } } });
  read.resolve({ turns: [said], session: { id: "fixture", spaceId: "space" }, hasMore: false });
  await loading;
  const opened = state.sessionViews.fixture;
  assert.deepEqual([opened.turns.map((turn) => turn.sequence), opened.oldestCursor, opened.hasMoreOlder, opened.historyLoaded], [[1, 2, 3, 4], 1, false, true], "the new notes join the cached window");
  assert.deepEqual(opened.messages.map((message) => message.text), ["hi", "Hi, I'm here.", "Are you our new engineer?", said.userText, "typed meanwhile"], "a send made while the open reads keeps its bubble");
  assert.deepEqual(stored, [[1, 2, 3, 4]], "the joined window is what the next open restores");
}

// The inbox: realtime upserts, reads, optimistic marking against the server's count, and the copy rows show.
{
  const USER = "7d3c0000-0000-4000-8000-000000000001";
  const item = (id, overrides = {}) => ({ id, kind: "mention", groupKey: `mention:${id}`, spaceId: "space", sessionId: "chat-a", turnId: null, actors: [{ userUuid: USER, username: "hana", displayName: "Hana Ito", avatarUrl: null }], payload: { spaceTitle: "Finance", sessionTitle: "Morning brief", preview: "Hi" }, createdAt: "2026-11-01T00:00:00.000Z", updatedAt: "2026-11-01T00:00:00.000Z", count: 1, revision: 1, readAt: null, ...overrides });
  const page = (items) => ({ items, cursor: "next" });
  const ids = (value) => value.items.map((entry) => entry.id);

  const older = item("a", { updatedAt: "2026-11-01T00:00:00.000Z" });
  const newer = item("b", { updatedAt: "2026-11-02T00:00:00.000Z" });
  assert.deepEqual(ids(upsertInboxItems(page([older]), [newer], "all")), ["b", "a"], "an arriving item sorts by recency");
  assert.equal(upsertInboxItems(page([older]), [newer], "all").cursor, "next", "an upsert keeps the paging cursor");
  assert.equal(upsertInboxItems(page([item("a", { revision: 3 })]), [item("a", { revision: 2, payload: { ...older.payload, preview: "late" } })], "all").items[0].revision, 3, "a late event never undoes a newer revision");
  assert.equal(upsertInboxItems(page([item("a", { readAt: "2026-11-03T00:00:00.000Z" })]), [item("a")], "all").items[0].readAt, "2026-11-03T00:00:00.000Z", "a replay of the same revision keeps a read applied meanwhile");
  assert.deepEqual(ids(upsertInboxItems(page([older]), [item("a", { revision: 2, readAt: "2026-11-03T00:00:00.000Z" })], "unread")), [], "the Unread list drops an item read elsewhere");

  const two = page([item("a"), item("b", { sessionId: "chat-b" })]);
  assert.deepEqual(applyInboxRead(two, { ids: ["a"] }, "all", "R").cleared, ["a"], "a read by id clears that item");
  assert.deepEqual(applyInboxRead(two, { sessionId: "chat-b" }, "all", "R").page.items.map((entry) => entry.readAt), [null, "R"], "a read by Chat marks that Chat's items");
  assert.deepEqual(ids(applyInboxRead(two, { all: true }, "unread", "R").page), [], "the Unread list empties on a read of everything");
  const updatedLater = page([item("a", { updatedAt: "2026-11-05T00:00:00.000Z" })]);
  assert.deepEqual(applyInboxRead(updatedLater, { all: true }, "all", "2026-11-04T00:00:00.000Z", "2026-11-04T00:00:00.000Z").cleared, [], "a grouped item updated after the server's read stays unread");

  assert.equal(isInboxChanged({ type: "inbox.changed", payload: { summary: { unread: 2 } } }), true);
  assert.equal(isInboxChanged({ type: "inbox.changed", payload: {} }), false, "an event without a count is not applied");
  assert.equal(isInboxChanged({ type: "notification.sent", payload: { summary: { unread: 2 } } }), false);

  const cache = () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
    queryClient.setQueryData(INBOX_SUMMARY_KEY, { unread: 2 });
    queryClient.setQueryData(inboxListKey("all"), { items: [item("a"), item("b", { sessionId: "chat-b" })], cursor: null });
    queryClient.setQueryData(inboxListKey("unread"), { items: [item("a"), item("b", { sessionId: "chat-b" })], cursor: null });
    return queryClient;
  };

  const changed = cache();
  applyInboxChanged(changed, { upserted: [item("c", { updatedAt: "2026-11-09T00:00:00.000Z" }), item("x", { kind: "future.kind" })], read: { ids: ["b"], readAt: "2026-11-10T00:00:00.000Z" }, summary: { unread: 2 } });
  assert.deepEqual(ids(changed.getQueryData(inboxListKey("all"))), ["c", "b", "a"], "a kind this build cannot word is left out");
  assert.deepEqual(ids(changed.getQueryData(inboxListKey("unread"))), ["c", "a"], "the event's read leaves the Unread list");
  assert.deepEqual(changed.getQueryData(INBOX_SUMMARY_KEY), { unread: 2 }, "the event's count is the server's");

  const deferred = () => { let resolve; const promise = new Promise((done) => { resolve = done; }); return { promise, resolve }; };
  const answered = cache();
  const marked = deferred();
  const reads = [];
  const client = { inbox: { markRead: (target) => { reads.push(target); return marked.promise; } } };
  const pending = markInboxRead(client, answered, { ids: ["a"] });
  assert.deepEqual(answered.getQueryData(INBOX_SUMMARY_KEY), { unread: 1 }, "a read lowers the count at once");
  assert.equal(answered.getQueryData(inboxListKey("all")).items[0].readAt !== null, true, "a read marks the row at once");
  marked.resolve({ changed: 1, summary: { unread: 4 } });
  await pending;
  assert.deepEqual(answered.getQueryData(INBOX_SUMMARY_KEY), { unread: 4 }, "the server's count replaces the estimate");

  const overtaken = cache();
  const slow = deferred();
  const racing = markInboxRead({ inbox: { markRead: () => slow.promise } }, overtaken, { ids: ["a"] });
  applyInboxChanged(overtaken, { summary: { unread: 7 } });
  slow.resolve({ changed: 1, summary: { unread: 1 } });
  await racing;
  assert.deepEqual(overtaken.getQueryData(INBOX_SUMMARY_KEY), { unread: 7 }, "a read's answer never overwrites a newer realtime count");

  const refused = cache();
  await assert.rejects(markInboxRead({ inbox: { markRead: async () => { throw new Error("offline"); } } }, refused, { all: true }), /offline/, "a failed read reports its error");
  assert.ok([INBOX_SUMMARY_KEY, inboxListKey("all"), inboxListKey("unread")].every((key) => refused.getQueryState(key).isInvalidated), "a failed read invalidates the inbox, so the next read undoes the optimistic one");

  const idle = cache();
  idle.setQueryData(INBOX_SUMMARY_KEY, { unread: 0 });
  idle.setQueryData(inboxListKey("all"), { items: [], cursor: null });
  idle.setQueryData(inboxListKey("unread"), { items: [], cursor: null });
  const silent = [];
  await markInboxRead({ inbox: { markRead: async (target) => { silent.push(target); return { changed: 0, summary: { unread: 0 } }; } } }, idle, { sessionId: "chat-a" });
  assert.deepEqual(silent, [], "opening a Chat with nothing unread sends no read");

  const viewing = cache();
  assert.equal(hasInboxUnreadFor(viewing, "chat-b"), true, "a loaded unread item names the Chat");
  viewing.setQueryData(INBOX_SUMMARY_KEY, { unread: 2 });
  viewing.setQueryData(inboxListKey("all"), { items: [item("a")], cursor: null });
  viewing.setQueryData(inboxListKey("unread"), { items: [item("a")], cursor: null });
  assert.equal(hasInboxUnreadFor(viewing, "chat-z"), true, "an unread item no page shows could belong to any Chat");
  viewing.setQueryData(INBOX_SUMMARY_KEY, { unread: 1 });
  assert.equal(hasInboxUnreadFor(viewing, "chat-z"), false, "every unread item is loaded and none names this Chat");

  const t = (key, params = {}) => `${key}${Object.keys(params).length ? JSON.stringify(params) : ""}`;
  const mention = inboxCopy(item("m", { payload: { spaceTitle: "Finance", sessionTitle: `Ask @[Hana Ito](cohub://users/${USER})`, preview: `@[Alex](cohub://users/${USER}) **check** this` } }), t);
  assert.deepEqual(mention, { title: `inbox.mentionedIn{"actor":"Hana Ito","where":"Ask @Hana Ito"}`, body: "@Alex check this" }, "people mentions read as @Name in the title and preview");
  assert.equal(inboxCopy(item("f", { kind: "turn.finished", actors: [], payload: { spaceTitle: null, sessionTitle: null, preview: null, status: "failed", durationMs: null, stepCount: null } }), t).title, `inbox.turnFailed{"subject":"inbox.yourTask"}`, "a failed task without a title still says what failed");
  for (const event of ["claimed", "received", "delivered", "refunded"]) {
    assert.deepEqual(inboxCopy(item("gift", { kind: "gift", payload: { event, amountUsd: 5, message: "Thanks!" } }), t), { title: `inbox.gift.${event}{"amount":"$5.00"}`, body: "Thanks!" });
  }
  assert.deepEqual(inboxCopy(item("q", { kind: "input.requested", payload: { held: true, sessionTitle: "Plan", title: "Proceed?" } }), t), { title: "ask.held", body: "Plan · Proceed?" });
  assert.equal(inboxCopy(item("u", { kind: "future.kind" }), t), null, "a kind this build cannot word has no copy");
  assert.deepEqual(inboxTarget({ spaceId: "space", sessionId: "chat-a" }), { kind: "chat", sessionId: "chat-a", spaceId: "space" });
  assert.deepEqual(inboxTarget({ spaceId: "space", sessionId: null }), { kind: "space", spaceId: "space" });
  assert.equal(inboxTarget({ spaceId: null, sessionId: null }), null);
  assert.equal(inboxUnreadLabel(120, 99), "99+");
  assert.equal(mentionDisplayText(`Thanks @[Hana Ito](cohub://users/${USER})!`), "Thanks @Hana Ito!", "a people mention collapses to @Name");
  assert.equal(mentionDisplayText("@[Hana](cohub://users/not-a-uuid)"), "@[Hana](cohub://users/not-a-uuid)", "a malformed people mention stays as written");

  const chatSource = readFileSync(new URL("../app/chat/[sessionId].tsx", import.meta.url), "utf8");
  assert.ok(chatSource.includes("useInboxReadWhileViewing(sessionId"), "the Chat screen reads its inbox items while it is on screen");
}

// The collapsed Large Title on Android's drawn bar never runs under its trailing buttons (402 pt phone, 44 pt buttons 12 apart).
{
  const twoButtons = 44 * 2 + 12;
  const threeButtons = 44 * 3 + 12 * 2;
  assert.deepEqual(collapsedTitlePlacement(402, twoButtons, 50), { left: 176, room: 258 }, "a title that clears the buttons stays centered");
  const crowded = collapsedTitlePlacement(402, threeButtons, 50);
  assert.equal(crowded.left + 50 <= 402 - 16 - threeButtons - 12, true, "a centered title that would reach the buttons moves left of them");
  assert.equal(crowded.left, 168, "it moves only as far as it must");
  assert.deepEqual(collapsedTitlePlacement(402, threeButtons, 400), { left: 16, room: 202 }, "a title too long for the room starts at the leading inset and truncates");
  assert.deepEqual(collapsedTitlePlacement(402, 0, 50), { left: 176, room: 370 }, "without buttons the title is centered");
  assert.equal(collapsedTitlePlacement(0, threeButtons, 0).room, 0, "before the bar is measured the title has no room");
}

// Session continuation ignores cancelled and compaction turns when restoring harness, model, and approval mode.
{
  assert.equal(continuesSessionRequest({ executionKind: "agent", status: "completed", intent: "prompt" }), true);
  assert.equal(continuesSessionRequest({ executionKind: "agent", status: "cancelled", intent: "followup" }), false);
  assert.equal(continuesSessionRequest({ executionKind: "agent", status: "completed", intent: "compact" }), false);
  assert.equal(continuesSessionRequest({ executionKind: "note", status: "completed", intent: "prompt" }), false);
  const turns = [
    { executionKind: "agent", status: "completed", intent: "prompt", meta: { harness: "codex", provider: "openai", model: "gpt-5.3-codex", approvalMode: "auto" } },
    { executionKind: "agent", status: "cancelled", intent: "followup", meta: { harness: "codex", provider: "openai", model: "cancelled-model", approvalMode: "full_access" } },
  ];
  assert.deepEqual(requestedRuntimeModel(turns, "codex"), { provider: "openai", id: "gpt-5.3-codex" });
  assert.equal(approvalModeFromTurns(turns, "codex"), "auto");
}

// Local harness slash commands deduplicate against Space commands, keep `$name` inserts, and surface usage limits.
{
  const runtimeStatus = {
    kind: "local",
    online: true,
    capabilities: {
      harnesses: ["claude", "codex"],
      models: [],
      commands: {
        claude: {
          listed: [
            { name: "usage", insert: "/usage", source: "builtin", description: "Show usage" },
            { name: "review", insert: "/review", source: "custom", description: "Review branch" },
          ],
          unsupported: ["clear"],
        },
        codex: {
          listed: [
            { name: "imagegen", insert: "$imagegen", source: "skill", description: "Generate images" },
          ],
          unsupported: [],
        },
      },
    },
    limits: {
      claude: [{ provider: "anthropic", plan: null, windows: [{ id: "five_hour", minutes: 300, usedPercent: 34, resetsAt: null }] }],
    },
    fileWatcher: null,
  };
  assert.equal(localCommandsForHarness(runtimeStatus, "claude").length, 2);
  assert.equal(localCommandsForHarness(runtimeStatus, "cohub").length, 0);
  assert.equal(usageLimitsForHarness(runtimeStatus, "claude").length, 1);
  assert.equal(usageLimitsForHarness(runtimeStatus, "codex").length, 0);

  const items = selectSlashCommandItems({
    prompts: [{ name: "review", description: "Space review", scope: "space" }],
    skills: [],
    harnessCommands: localCommandsForHarness(runtimeStatus, "claude"),
    harnessGroup: "Claude Code",
    query: "",
  });
  assert.equal(items.filter((item) => item.name === "review").length, 1, "Space command takes precedence over duplicate harness command");
  assert.ok(items.some((item) => item.kind === "harness" && item.name === "usage"));

  const codexItems = selectSlashCommandItems({
    prompts: [],
    skills: [],
    harnessCommands: localCommandsForHarness(runtimeStatus, "codex"),
    harnessGroup: "Codex",
    query: "img".slice(0, 2),
  });
  assert.equal(codexItems.length, 1);
  assert.equal(slashCommandTriggerGlyph(codexItems[0]), "$");
  assert.equal(slashCommandText(codexItems[0]), "$imagegen");
  assert.equal(insertSlashCommand("/im", { start: 0, end: 3, query: "im" }, codexItems[0]).markup, "$imagegen ");
}

// Queued steers stay in the queue and Stop returns plain queued messages back to the composer.
{
  const active = { id: "t1", status: "running", intent: "prompt", sequence: 1, createdAt: "2026-12-01T00:00:00Z" };
  const steer = { id: "t2", status: "queued", intent: "steer", sequence: 2, createdAt: "2026-12-01T00:00:01Z", userText: "Wait, use bun" };
  const followup = { id: "t3", status: "queued", intent: "followup", sequence: 3, createdAt: "2026-12-01T00:00:02Z", userText: "Then run tests" };
  assert.equal(isQueuedMessageTurn(steer), true);
  assert.deepEqual(queuedFollowupTurns([active, followup, steer], "t1").map((t) => t.id), ["t2", "t3"]);

  assert.equal(queuedTurnDraftText({ userText: "hello", userContent: [{ type: "text", text: "hello" }], meta: null }), "hello");
  assert.equal(queuedTurnDraftText({ userText: "expanded", userContent: [{ type: "text", text: "expanded" }], meta: { promptTemplate: { rawInput: "/review" } } }), "/review");
  assert.equal(queuedTurnDraftText({ userText: "!ls", userContent: [{ type: "shell_command", command: "ls", rawText: "!ls" }], meta: null }), "!ls");
  assert.equal(queuedTurnDraftText({ userText: "", userContent: [{ type: "image", source: { type: "url", url: "https://example.com/a.jpg" } }], meta: null }), null, "turns with image attachments stay in the queue");
  assert.equal(joinReturnedDraft(["!ls"], "next"), "```\n!ls\n```\n\nnext", "a returned shell command is fenced when another message follows");
  assert.equal(joinReturnedDraft(["first", "second"], ""), "first\n\nsecond");
}

// Turn-level context compactions attach a turnCompaction row at the end of the Turn.
{
  const turn = {
    id: "turn-c",
    sessionId: "sess-1",
    sequence: 2,
    status: "completed",
    intent: "prompt",
    intermediateSummary: { compaction: { count: 1, summarizedMessageCountTotal: 14, last: { tokensBefore: 120_000, estimatedTokensAfter: 18_000 } } },
  };
  assert.equal(turnCompactionCount(turn), 1);
  const summaryInfo = compactionFromTurn(turn);
  assert.equal(summaryInfo?.meta.summarizedMessageCount, 14);
  assert.equal(summaryInfo?.meta.tokensBefore, 120_000);
  const loadedMsg = { meta: { messageKind: "compacted", compaction: { summarizedMessageCount: 14 } }, content: [{ type: "system_note", note_type: "compacted", text: "Compacted summary" }] };
  assert.equal(isCompactionMessage(loadedMsg), true);
  assert.equal(compactionFromTurn(turn, [loadedMsg])?.summary, "Compacted summary");

  const rows = timelineRows({
    messages: [
      { id: "m-user", role: "user", sequence: 1, meta: { turnSequence: 2 }, content: [{ type: "text", text: "hi" }] },
      { id: "m-asst", role: "assistant", sequence: 2, meta: { turnSequence: 2, turnId: "turn-c" }, content: [{ type: "text", text: "done" }] },
    ],
    turnsBySequence: new Map([[2, [turn]]]),
    forkSequence: null,
    replyAnchor: null,
    streamTurnId: null,
    isActiveTurn: () => false,
    hasMoreOlder: false,
    hasMoreNewer: false,
  });
  assert.equal(rows.at(-1)?.kind, "turnCompaction", "compaction notice closes the Turn after the assistant reply");
}

// BYOK share mentions format provider copy, route to Settings -> BYOK, and register in settings navigation.
{
  const t = (key, params = {}) => `${key}${Object.keys(params).length ? JSON.stringify(params) : ""}`;
  const sharedNotice = {
    kind: "mention",
    spaceId: null,
    sessionId: null,
    actors: [{ userUuid: "u-1", displayName: "Alice", avatarUrl: null }],
    payload: { spaceTitle: null, sessionTitle: null, preview: null, byokProvider: "alice/codex" },
  };
  assert.deepEqual(inboxCopy(sharedNotice, t), { title: `inbox.byokShared{"actor":"Alice","provider":"alice/codex"}`, body: "" });
  assert.deepEqual(inboxTarget(sharedNotice), { kind: "settings", section: "byok" });
  assert.equal(isSettingsSection("byok"), true);
}

// Background run_command tasks expose termination states, tool call linkage, and realtime invalidation.
{
  const runningTask = {
    id: "task-1",
    taskType: "run_command",
    status: "running",
    payload: { data: { command: "bun run dev", origin: { kind: "bash_tool_call", toolCallId: "tool-1" } } },
    result: null,
  };
  assert.equal(isCommandRunning(runningTask), true);
  assert.equal(backgroundCommandToolCall(runningTask), "tool-1");
  assert.equal(runCommandText(runningTask), "bun run dev");
  assert.equal(runCommandTermination(runningTask), null);
  assert.equal(runCommandTermination({ taskType: "run_command", status: "completed", result: { termination: { reason: "aborted" } } }), "aborted");
  assert.equal(runCommandTermination({ taskType: "run_command", status: "completed", result: { termination: { reason: "timed_out" } } }), "timed_out");
  assert.equal(runCommandTermination({ taskType: "run_command", status: "completed", result: { exitCode: 0 } }), "exited");
  const change = spaceRealtimeChange({ type: "task.updated", spaceId: "space-1", payload: { task: { id: "task-1", status: "completed" } } });
  assert.ok(change.prefixes.includes("space:space-1:bg-commands:"));
}

// Multi-account registry keeps prod and dev accounts separate, orders active first, and promotes the next account on removal.
{
  assert.equal(accountIdFor("prod", "u-1"), "prod:u-1");
  assert.equal(accountIdFor("dev", "u-1"), "dev:u-1");
  assert.equal(accountUserKey("prod", "u-1"), "u-1");
  assert.equal(accountUserKey("dev", "u-1"), "dev:u-1");
  assert.match(vaultSlotFor("dev", "user/1:2"), /^[A-Za-z0-9._-]+$/);

  let reg = upsertAccount(
    EMPTY_ACCOUNT_REGISTRY,
    { environment: "prod", userUuid: "u-1", name: "Alice", email: "alice@example.com", avatar: null },
    { now: 100 },
  );
  assert.equal(hasDevAccount(reg), false);
  reg = upsertAccount(
    reg,
    { environment: "dev", userUuid: "u-1", name: "Alice Dev", email: "alice+dev@example.com", avatar: null },
    { now: 200 },
  );
  assert.equal(reg.accounts.length, 2, "same userUuid on prod and dev stays distinct");
  assert.equal(hasDevAccount(reg), true);
  assert.equal(getActiveAccount(reg)?.id, "dev:u-1");

  reg = upsertAccount(
    reg,
    { environment: "prod", userUuid: "u-2", name: "Bob", email: null, avatar: null },
    { now: 300 },
  );
  reg = switchActiveAccount(reg, "prod:u-1", 400);
  assert.equal(getActiveAccount(reg)?.id, "prod:u-1");
  assert.deepEqual(sortAccounts(reg.accounts, reg.activeAccountId).map((a) => a.id), ["prod:u-1", "prod:u-2", "dev:u-1"]);

  reg = updateAccountProfile(reg, "prod:u-1", { name: "Alice Updated" });
  assert.equal(getActiveAccount(reg)?.name, "Alice Updated");

  const roundTripped = parseAccountRegistry(serializeAccountRegistry(reg));
  assert.deepEqual(roundTripped, reg);
  assert.deepEqual(parseAccountRegistry("not-json"), EMPTY_ACCOUNT_REGISTRY);

  const afterActiveRemoved = removeAccount(reg, "prod:u-1");
  assert.equal(afterActiveRemoved.removed?.id, "prod:u-1");
  assert.equal(afterActiveRemoved.nextActive?.id, "prod:u-2", "removing active promotes most recently used account");
  const afterNonActiveRemoved = removeAccount(afterActiveRemoved.registry, "dev:u-1");
  assert.equal(afterNonActiveRemoved.nextActive?.id, "prod:u-2", "removing non-active keeps current active");
  const afterLastRemoved = removeAccount(afterNonActiveRemoved.registry, "prod:u-2");
  assert.equal(afterLastRemoved.nextActive, null);
  assert.equal(afterLastRemoved.registry.accounts.length, 0);
}

// Machines: run and space states, screen input conversion, folder paths, and ports.
{
  assert.equal(isOwnedMachine({ grants: [] }), true);
  assert.equal(isOwnedMachine({ owner: { id: "u-1" } }), false);
  assert.equal(machinePlatformName("darwin"), "macOS");
  assert.equal(machinePlatformName("win32"), "Windows");
  assert.equal(machinePlatformName("linux"), "Linux");
  assert.equal(machinePlatformName("freebsd"), "freebsd");

  assert.equal(machineRunState({ status: "pending", exitCode: null }), "pending");
  assert.equal(machineRunState({ status: "running", exitCode: null }), "running");
  assert.equal(machineRunState({ status: "exited", exitCode: 0 }), "succeeded");
  assert.equal(machineRunState({ status: "exited", exitCode: 2 }), "failed");
  assert.equal(machineRunState({ status: "aborted", exitCode: null }), "stopped");
  assert.equal(machineSpaceState({ status: "serving" }), "serving");
  assert.equal(machineSpaceState({ status: "error" }), "error");
  assert.equal(machineSpaceState({ status: "offline" }), "offline");

  assert.equal(parseMachinePort("5173"), 5173);
  assert.equal(parseMachinePort(" 65535 "), 65535);
  assert.equal(parseMachinePort("0"), null);
  assert.equal(parseMachinePort("65536"), null);
  assert.equal(parseMachinePort("51a"), null);

  assert.equal(machineFolderName("/home/alice/project/"), "project");
  assert.equal(machineFolderName("C:\\Users\\alice\\project"), "project");
  assert.equal(machineFolderName(null), "");
  assert.equal(isMachineRootPath("/"), true);
  assert.equal(isMachineRootPath("C:\\"), true);
  assert.equal(isMachineRootPath("/home"), false);
}

// A trackpad drag holds exactly once, and a parallel two-finger swipe never turns into a pinch.
mock.timers.enable({ apis: ["setTimeout"] });
try {
  const intents = [];
  const pad = createDisplayTouch({ mode: () => "trackpad", emit: (intent) => intents.push(intent) });
  pad.down(0, 10, 10, 0);
  mock.timers.tick(DISPLAY_TOUCH.holdMs);
  pad.up(0, 10, 10, 510);
  assert.deepEqual(intents.splice(0).map((item) => item.type), ["secondary"]);
  pad.down(0, 10, 10, 600);
  pad.up(0, 10, 10, 660);
  pad.down(0, 10, 10, 700);
  pad.move([{ id: 0, x: 25, y: 10 }]);
  mock.timers.tick(DISPLAY_TOUCH.holdMs);
  pad.cancel(0);
  assert.deepEqual(intents.splice(0).map((item) => item.type), ["tap", "hold", "move", "drop"]);
  pad.down(0, 20, 20, 1400);
  pad.down(1, 100, 20, 1410);
  pad.move([{ id: 0, x: 50, y: 20 }, { id: 1, x: 130, y: 20 }]);
  pad.up(0, 50, 20, 1500);
  pad.up(1, 130, 20, 1510);
  assert.deepEqual(intents.splice(0), [
    { type: "pinch", zoom: false, scale: 1, x: 60, y: 20, dx: 30, dy: 0 }, { type: "settle" },
  ]);
  pad.down(0, 0, 0, 1600);
  pad.move([{ id: 0, x: 4, y: 0 }]);
  pad.up(0, 4, 0, 1640);
  pad.down(0, 0, 0, 1700);
  pad.dispose();
  mock.timers.tick(1000);
  assert.deepEqual(intents, [{ type: "move", dx: 4, dy: 0 }]);
} finally { mock.timers.reset(); }

{
  const frame = { width: 360, height: 230 };
  const rect = containedRect({ ...frame, left: 0, top: 0 }, 1920, 1080);
  const center = { x: 0.5, y: 0.5 };
  const precise = moveCursor(center, 2, 0, rect, FIT_CAMERA);
  const fast = moveCursor(center, 20, 0, rect, FIT_CAMERA);
  assert.ok(precise.x > center.x && precise.x < center.x + 2 / frame.width);
  assert.ok(fast.x > center.x + 20 / frame.width);
  const zoom = zoomCamera(FIT_CAMERA, 2, 180, 115, rect, frame);
  const focus = { bounds: [0.76, 0.88, 0.22, 0.04], password: true };
  const field = { x: 0.87, y: 0.9 };
  assert.ok(hitsField(field, focus) && !hitsField(center, focus));
  const view = revealField(zoom, focus, rect, frame);
  assert.ok(view.scale >= zoom.scale);
  const at = toSurfacePoint(field, rect, view);
  assert.ok(at.x > 0 && at.x < frame.width && at.y > 0 && at.y < frame.height);
  assert.deepEqual(toDisplayPoint(at.x, at.y, rect, view), field);
  const followed = toSurfacePoint(center, rect, followCamera(view, center, rect, frame));
  assert.ok(followed.x >= 47 && followed.y >= 47);
  assert.deepEqual(typedEvents("C", ["Meta"]).map(({ action, key }) => [action, key]), [["down", "Meta"], ["press", "c"], ["up", "Meta"]]);
}

// Exercise the installed SDK's real signaling with a peer that connects during setRemoteDescription.
{
  const originals = { WebSocket: globalThis.WebSocket, RTCPeerConnection: globalThis.RTCPeerConnection, MediaStream: globalThis.MediaStream };
  const messages = [];
  const input = [];
  let socket, peer, state, released = 0;
  globalThis.WebSocket = class {
    static OPEN = 1;
    readyState = 1;
    constructor() { socket = this; }
    receive(message) { this.onmessage({ data: JSON.stringify(message) }); }
    send(data) { messages.push(JSON.parse(data)); }
    close() { this.readyState = 3; }
  };
  globalThis.MediaStream = class {
    getTracks() { return []; }
    release() { released++; }
  };
  globalThis.RTCPeerConnection = class {
    iceGatheringState = "complete";
    constructor() { peer = this; }
    addTransceiver(kind, options) { assert.deepEqual([kind, options.direction], ["video", "recvonly"]); }
    createDataChannel(label) {
      return { readyState: "open", send: (data) => { if (label === "input") input.push(JSON.parse(data)); } };
    }
    createOffer() { return { type: "offer", sdp: "offer" }; }
    setLocalDescription(offer) { this.localDescription = offer; }
    setRemoteDescription() { this.connectionState = "connected"; this.onconnectionstatechange(); }
    close() { this.connectionState = "closed"; }
  };
  const client = createCohubClient({ baseUrl: "https://test.invalid", fetch: async (url) => {
    assert.equal(String(url), "https://test.invalid/api/me/machines/desk/display/live");
    return Response.json({ machineId: "1", url: "https://test.invalid/live", token: "test", iceServers: [] });
  } });
  const session = watchDisplay({
    machine: true,
    open: (signal) => client.machines.connectDisplay({ id: "1", name: "desk" }, signal, { videoOnly: true, randomUUID: () => "s" }),
    update: (next) => { state = next; },
    inputFailed: () => assert.fail("unexpected input failure"),
  });
  try {
    await new Promise((resolve) => setTimeout(resolve, 0));
    socket.receive({ type: "ready", display: { input: true } });
    socket.onmessage({ data: new ArrayBuffer(8) });
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.deepEqual(messages.map((item) => item.type), ["pause", "offer"]);
    socket.receive({ type: "answer", session: "s", sdp: "answer" });
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.ok(state.stream);
    const events = [
      { type: "pointer", action: "down", x: 0.25, y: 0.75, button: "secondary" },
      { type: "pointer", action: "move", x: 0.3, y: 0.8 },
      { type: "pointer", action: "up", x: 0.3, y: 0.8, button: "secondary" },
      { type: "scroll", x: 0.5, y: 0.5, dy: 0.1 },
      { type: "key", action: "press", key: "Enter" },
      { type: "text", text: "你好" },
    ];
    session.send(events);
    assert.equal(input.length, 0);
    session.rendered(state.stream, 1920, 1080);
    const focus = { bounds: [0.3, 0.6, 0.2, 0.05], password: true };
    socket.receive({ type: "focus", focus });
    assert.deepEqual(state.focus, focus);
    socket.receive({ type: "focus", focus: null });
    assert.equal(state.focus, null);
    session.send(events);
    assert.deepEqual(input, [{ events }]);
    socket.receive({ type: "closed", reason: "off" });
    assert.equal(state.error.code, "off");
    assert.equal(state.stream, null);
    assert.equal(peer.connectionState, "closed");
    assert.equal(released, 1);
    session.send(events);
    assert.equal(input.length, 1);
    assert.ok(!messages.some((item) => ["input", "drawn", "resume"].includes(item.type)));
  } finally {
    session.close();
    client.dispose();
    Object.assign(globalThis, originals);
  }
}

console.log("Chat workflow checks passed");
