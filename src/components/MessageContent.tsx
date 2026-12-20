import type { ContentBlock, MessageRecord } from "@neta-art/cohub";
import * as Clipboard from "expo-clipboard";
import { Link, useRouter } from "expo-router";
import { createContext, memo, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode, type RefObject } from "react";
import { chatScrollTrace } from "@/src/data/chat-scroll-trace";
import { useTraceTouches } from "@/src/components/use-chat-scroll-trace";
import { FlatList, Linking, PixelRatio, Platform, Pressable, ScrollView, Share, Text, View, useWindowDimensions, type LayoutChangeEvent, type ViewStyle } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { EnrichedMarkdownText, type MarkdownStyle } from "react-native-enriched-markdown";
import { SvgXml } from "react-native-svg";
import Reanimated, { useReducedMotion } from "react-native-reanimated";
import { formatElapsed, formatMessageClock } from "@/src/data/chat-format";
import { setImageViewerPayload } from "@/src/data/image-viewer";
import { imageThumbnailUrl } from "@/src/data/media";
import { diffRuns, summarizeToolCall, toolInputDetails, type LineDelta, type ToolKind } from "@/src/data/tool-call";
import { compactionFromMessage, compactionStats, type CompactionInfo } from "@/src/data/compaction";
import { isWebLink, openWebLink } from "@/src/platform/browser";
import { messageMarkdownImages, resolveMessageLink } from "@/src/data/message-links";
import { parseSvgDimensions, prepareMarkdownDocument, resolveDocumentLink, type DocumentImageAlign, type DocumentImageItem, type ParsedMarkdownFrontmatter } from "@/src/data/markdown-document";
import { useAppActions } from "@/src/data/context";
import { useToast } from "@/src/components/Toast";
import { useSandboxImageUrls } from "@/src/data/use-message-images";
import type { StreamView } from "@/src/data/types";
import { formatThinkingLevel, requestedThinkingLevel } from "@/src/model-catalog";
import { colorWithOpacity, edgeChrome, scaleFontSize, scaleLineHeight, useAppTheme, typography, type AppTheme } from "@/src/theme";
import { useTranslation, type Translate } from "@/src/i18n";
import { AppIcon, Loader, MascotLoader, type IconName } from "@/src/ui";
import { ContentImage } from "@/src/ui/ContentImage";
import { BUBBLE_PADDING_X, REPLY_INSET_X, REPLY_META_HEIGHT, getBubbleMaxWidth, getReplyContentWidth, getReplyRowWidth } from "@/src/ui/message-bubble-layout";
import { usePaneWidth } from "@/src/ui/pane";
import { BubbleContentWidth, BubbleTraceMessage } from "@/src/components/BubbleText";
import { shimmerGlyphs, shimmerWave } from "@/src/components/shimmer";
import { useElapsedSeconds } from "@/src/components/use-elapsed";
import { useRevealedStreamText } from "@/src/components/useRevealedStreamText";
import { isFailedSend, turnSequenceForMessage } from "@/src/data/session-history";
import { answerBlocks, thinkingBlocks, viewportReferenceIcon, viewportReferences, type ViewportReference } from "@/src/data/chat-rendering";
import { contentText, hasRenderableContent, hasRenderableMessage, messageText } from "@/src/utils";
import { withForegroundHandoff } from "@/src/platform/app-lifecycle";
import { useTurnSpeechPhase } from "@/src/platform/turn-speech";
import { speechIcon, speechLabelKey } from "@/src/data/turn-speech";
import { TEXT_FAMILY } from "@/src/ui/platform-fonts";

// Past three digits the decimal is noise: 245K, not 245.2K.
export function formatTokenCount(value: number) {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(value >= 100_000_000 ? 0 : 1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(value >= 100_000 ? 0 : 1)}K`;
  return String(value);
}

export const BubbleContext = createContext<{ onUser: boolean; spaceId: string | null }>({ onUser: false, spaceId: null });

/**
 * Resolves a message URL into an in-app route or system browser. Sandbox file
 * paths need the owning Space; when it is unknown the path falls through as text.
 * Passing `basePath` also resolves workspace-relative file links against that file.
 */
export function useOpenMessageLink(spaceId: string | null, basePath?: string | null) {
  const router = useRouter();
  return (url: string) => {
    const target = basePath !== undefined ? resolveDocumentLink(url, basePath) : resolveMessageLink(url);
    if (!target) return false;
    if (target.kind === "external") {
      void (isWebLink(target.url) ? openWebLink(target.url) : Linking.openURL(target.url)).catch(() => undefined);
      return true;
    }
    if (target.kind === "session") {
      router.push({ pathname: "/chat/[sessionId]", params: { sessionId: target.sessionId } });
      return true;
    }
    if (target.kind === "space") {
      router.push({ pathname: "/space/[spaceId]", params: { spaceId: target.spaceId } });
      return true;
    }
    if (!spaceId) return false;
    router.push({ pathname: "/space/[spaceId]/file", params: { spaceId, path: target.path } });
    return true;
  };
}

// design-system-begin: react-native-enriched-markdown is a native renderer that takes JS style objects, so it reads tokens through the theme.
export function enrichedMarkdownStyle(theme: AppTheme, color: string, linkColor = theme.colors.accent, onUserBubble = false, onSurface = false, document = false): MarkdownStyle {
  // Android names the Inter family and each block's weight picks its face; iOS keeps the system font.
  const family = TEXT_FAMILY ? { fontFamily: TEXT_FAMILY } : null;
  const body = { fontSize: typography.chatBody.fontSize, lineHeight: typography.chatBody.lineHeight, color, ...family };
  // Wells step up from their backdrop: the page under replies, a surface in bubbles and cards.
  const well = onUserBubble || onSurface ? theme.colors.surfaceRaised : theme.colors.surface;
  // Blocks in a bubble sit closer than in a document: one gap for paragraphs, lists, quotes, and code.
  const gap = Math.round(body.lineHeight * 0.45);
  // One weight for every level; size and color carry the hierarchy, as in the app chrome.
  const heading = (size: number): MarkdownStyle["h1"] => {
    const fontSize = scaleFontSize(size);
    return { ...body, fontSize, lineHeight: Math.round(fontSize * 1.3), fontWeight: "600", marginTop: Math.round(gap / 2), marginBottom: Math.round(gap / 2) };
  };
  const dark = theme.mode === "dark";
  // Inline code sits in prose: a narrow platform monospace (Space Mono is too wide beside CJK) on a
  // faint wash of the text color. The renderer paints the wash to the full line height, so a solid
  // chip would stack into a block when the code wraps.
  const inlineMono = Platform.OS === "ios" ? "Menlo" : "monospace";
  // Syntax colors per mode, after GitHub's palettes; the library default is tuned for a dark block only.
  const syntaxColors = dark
    ? { keyword: "#FF7B72", string: "#A5D6FF", number: "#79C0FF", constant: "#79C0FF", comment: "#8B949E", function: "#D2A8FF", type: "#FFA657", property: "#79C0FF", tag: "#7EE787", attribute: "#79C0FF" }
    : { keyword: "#CF222E", string: "#0A3069", number: "#0550AE", constant: "#0550AE", comment: "#6E7781", function: "#8250DF", type: "#953800", property: "#0550AE", tag: "#116329", attribute: "#0550AE" };
  return {
    paragraph: { ...body, marginBottom: gap },
    h1: heading(21),
    h2: heading(19),
    h3: heading(17),
    h4: heading(17),
    h5: heading(15),
    h6: heading(15),
    strong: { color, ...family },
    em: { color },
    strikethrough: { color: onUserBubble ? color : theme.colors.textMuted },
    blockquote: {
      ...body,
      color: onUserBubble ? color : theme.colors.textSecondary,
      borderColor: onUserBubble ? colorWithOpacity(color, 0.5) : theme.colors.borderStrong,
      borderWidth: 3,
      gapWidth: 10,
      borderRadius: 2,
      backgroundColor: "transparent",
      marginBottom: gap,
      admonitions: {
        note: { color: theme.colors.info, backgroundColor: theme.colors.infoSoft },
        tip: { color: theme.colors.success, backgroundColor: theme.colors.successSoft },
        important: { color: theme.colors.accent, backgroundColor: theme.colors.accentSoft },
        warning: { color: theme.colors.warning, backgroundColor: theme.colors.warningSoft },
        caution: { color: theme.colors.danger, backgroundColor: theme.colors.dangerSoft },
      },
    },
    // The bubble's padding already insets the text, so markers hang just inside it instead of the
    // library's document indent; a fixed marker column keeps bullets and numbers aligned.
    list: {
      ...body,
      marginBottom: gap,
      marginLeft: 2,
      markerMinWidth: 14,
      gapWidth: 6,
      itemSpacing: 2,
      bulletSize: 5,
      bulletColor: onUserBubble ? color : theme.colors.textMuted,
      markerColor: onUserBubble ? color : theme.colors.textMuted,
      markerFontWeight: "600",
    },
    taskList: {
      checkboxSize: 15,
      checkboxBorderRadius: 4,
      borderColor: onUserBubble ? color : theme.colors.borderStrong,
      checkedColor: onUserBubble ? color : theme.colors.accent,
      checkmarkColor: onUserBubble ? theme.colors.userBubble : theme.colors.accentText,
      checkedTextColor: onUserBubble ? color : theme.colors.textMuted,
      checkedStrikethrough: true,
    },
    link: { color: linkColor, underline: true },
    thematicBreak: { color: onUserBubble ? colorWithOpacity(color, 0.4) : theme.colors.border, height: 1, marginTop: gap, marginBottom: gap },
    // The library ships light defaults; without an override a table renders as a white block in
    // dark mode and inline code keeps its pink chip with a visible border.
    table: {
      ...body,
      fontSize: typography.caption.fontSize,
      lineHeight: typography.caption.lineHeight,
      marginBottom: gap,
      borderColor: theme.colors.border,
      borderWidth: 1,
      borderRadius: 12,
      headerBackgroundColor: well,
      headerTextColor: theme.colors.textSecondary,
      rowEvenBackgroundColor: "transparent",
      rowOddBackgroundColor: "transparent",
      cellPaddingHorizontal: 12,
      // iOS lays a cell's text at the font's own height, not `lineHeight`, so its rows come out 34 pt; Android
      // honours `lineHeight` and takes a point less padding to match.
      cellPaddingVertical: Platform.OS === "android" ? 8 : 9,
      columnDividers: false,
      maxColumnWidth: 220,
    },
    codeBlock: {
      fontFamily: "SpaceMono",
      fontSize: typography.code.fontSize,
      lineHeight: typography.code.lineHeight,
      color: theme.colors.text,
      backgroundColor: well,
      borderColor: "transparent",
      borderWidth: 0,
      borderRadius: 12,
      padding: 12,
      marginBottom: gap,
      headerBackgroundColor: colorWithOpacity(theme.colors.text, dark ? 0.05 : 0.04),
      headerTextColor: theme.colors.textMuted,
      headerDividerColor: "transparent",
      headerPaddingVertical: 7,
      syntaxColors,
    },
    // Matches AnchoredActionMenu, the app's other anchored menu. No divider: its rows are separated by height alone.
    contextMenu: {
      backgroundColor: theme.colors.surfaceFloat,
      textColor: theme.colors.text,
      iconColor: theme.colors.textSecondary,
      pressedColor: theme.colors.surfacePressed,
      dividerColor: "transparent",
      borderColor: "transparent",
      borderWidth: 0,
      borderRadius: 20,
      fontSize: body.fontSize,
      iconSize: 22,
    },
    code: {
      fontFamily: inlineMono,
      fontSize: Math.max(11, Math.round(typography.chatBody.fontSize * 0.86)),
      color: onUserBubble ? color : theme.colors.text,
      backgroundColor: onUserBubble ? theme.colors.userBubbleCodeBackground : colorWithOpacity(theme.colors.text, dark ? 0.1 : 0.07),
      borderColor: "transparent",
    },
    image: document
      ? { maxHeight: 420, resizeMode: "contain", borderRadius: 12, marginBottom: gap }
      : { borderRadius: 12, marginBottom: gap },
    highlight: { color, backgroundColor: onUserBubble ? colorWithOpacity(color, 0.2) : theme.colors.warningSoft },
    spoiler: { color: onUserBubble ? color : theme.colors.textMuted },
    math: { color, backgroundColor: "transparent", fontSize: scaleFontSize(body.fontSize + 1), padding: 0, marginBottom: gap },
    inlineMath: { color },
  };
}
// design-system-end

const NO_PATHS: string[] = [];

function TextBlock({ value, muted = false, color, linkColor, streaming = false, sandboxImages = false, footer }: { value: string; muted?: boolean; color?: string; linkColor?: string; streaming?: boolean; sandboxImages?: boolean; footer?: ReactNode }) {
  const theme = useAppTheme();
  const { onUser, spaceId } = useContext(BubbleContext);
  const { client } = useAppActions();
  const contentWidth = useContext(BubbleContentWidth);
  const openLink = useOpenMessageLink(spaceId);
  const textColor = muted ? theme.colors.textMuted : (color ?? theme.colors.text);
  const markdownStyle = useMemo(() => enrichedMarkdownStyle(theme, textColor, linkColor, onUser), [linkColor, onUser, theme, textColor]);
  // Paced prefix: the renderer is native, so this only decides how much Markdown it has been given.
  const paced = useRevealedStreamText(value, streaming);
  const parsed = useMemo(() => sandboxImages ? messageMarkdownImages(paced) : null, [paced, sandboxImages]);
  // A streaming reply keeps rewriting its paths; images resolve once it is complete.
  const imageUrls = useSandboxImageUrls(client, spaceId, !streaming && parsed ? parsed.images : NO_PATHS);
  const images = parsed ? parsed.images.flatMap((path) => imageUrls.get(path) ?? []) : NO_PATHS;
  // Native Markdown has no onTextLayout. A hidden Text measuring the source wraps differently
  // than the native view, so tucking the clock from those metrics made minWidth/marginTop
  // oscillate and the bubble jitter after opening a Chat.
  return <View className="min-w-0">
    <EnrichedMarkdownText
      markdown={parsed?.markdown ?? paced}
      markdownStyle={markdownStyle}
      selectable
      flavor="github"
      streamingAnimation={streaming}
      onLinkPress={(event) => { openLink(event.url); }}
    />
    {images.length > 0 ? <View className="mt-1"><ImageGallery uris={images} maxWidth={contentWidth} /></View> : null}
    {footer ? <View className="self-end mt-0.5">{footer}</View> : null}
  </View>;
}

const DOCUMENT_MD4C_FLAGS = {
  latexMath: true,
  admonitions: true,
  highlight: true,
} as const;

const FRONTMATTER_COLLAPSED_LIMIT = 6;

function FrontmatterCard({ frontmatter }: { frontmatter: ParsedMarkdownFrontmatter }) {
  const { t } = useTranslation();
  const showToast = useToast();
  const [expanded, setExpanded] = useState(false);
  const visibleEntries = expanded ? frontmatter.entries : frontmatter.entries.slice(0, FRONTMATTER_COLLAPSED_LIMIT);
  const hiddenCount = Math.max(frontmatter.entries.length - visibleEntries.length, 0);

  const copyRaw = () => {
    if (!frontmatter.raw) return;
    void Clipboard.setStringAsync(frontmatter.raw)
      .then(() => showToast({ title: t("file.frontmatter.copied"), tone: "success" }))
      .catch(() => undefined);
  };

  return (
    <View className="mb-4 rounded-md border border-border bg-surface px-3 py-2.5">
      <View className="flex-row items-center justify-between gap-2 pb-1.5 border-b border-border">
        <Text className="text-micro font-semibold text-fg-muted uppercase tracking-wider">
          {t("file.frontmatter.title")}
        </Text>
        <View className="flex-row items-center gap-1">
          {frontmatter.entries.length > FRONTMATTER_COLLAPSED_LIMIT ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => setExpanded((prev) => !prev)}
              className="min-h-7 flex-row items-center gap-1 rounded px-1.5 active:opacity-60"
            >
              <Text className="text-micro font-medium text-fg-muted">
                {expanded ? t("file.frontmatter.less") : t("file.frontmatter.more", { count: hiddenCount })}
              </Text>
              <AppIcon name={expanded ? "chevron-up" : "chevron-down"} size={12} tone="muted" />
            </Pressable>
          ) : null}
          {frontmatter.raw ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("file.frontmatter.copy")}
              onPress={copyRaw}
              className="min-h-7 min-w-7 items-center justify-center rounded active:opacity-60"
            >
              <AppIcon name="copy" size={14} tone="muted" />
            </Pressable>
          ) : null}
        </View>
      </View>
      {visibleEntries.length > 0 ? (
        <View className="mt-1.5 gap-1">
          {visibleEntries.map((entry, index) => (
            <View key={`${entry.key}-${index}`} className="flex-row items-baseline gap-2">
              <Text numberOfLines={1} className="w-28 text-caption font-mono text-fg-muted">
                {entry.key}
              </Text>
              <Text selectable className="flex-1 text-caption text-fg">
                {entry.value}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const DOCUMENT_IMAGE_MAX_HEIGHT = 420;
const DOCUMENT_IMAGE_PLACEHOLDER_HEIGHT = 180;
const SVG_CACHE_LIMIT = 100;
const svgXmlCache = new Map<string, string>();

function rememberSvgXml(uri: string, xml: string) {
  svgXmlCache.delete(uri);
  svgXmlCache.set(uri, xml);
  if (svgXmlCache.size > SVG_CACHE_LIMIT) {
    svgXmlCache.delete(svgXmlCache.keys().next().value as string);
  }
}

function decodeDataSvg(uri: string): string | null {
  const match = /^data:image\/svg\+xml(;[^,]*)?,(.*)$/i.exec(uri);
  if (!match) return null;
  const meta = (match[1] ?? "").toLowerCase();
  const payload = match[2] ?? "";
  try {
    if (meta.includes(";base64")) {
      return typeof atob === "function" ? atob(payload) : null;
    }
    return decodeURIComponent(payload);
  } catch {
    return null;
  }
}

function imageHostLabel(uri: string) {
  try {
    return new URL(uri).hostname;
  } catch {
    return "";
  }
}

function computeFittedSize(
  item: DocumentImageItem,
  natural: { width: number; height: number } | null,
  containerWidth: number,
  isInlineRow: boolean,
): { width: number; height: number } {
  const maxWidth = Math.max(48, containerWidth);
  if (item.width && item.height) {
    const scale = item.width > maxWidth ? maxWidth / item.width : 1;
    return { width: Math.round(item.width * scale), height: Math.max(16, Math.round(item.height * scale)) };
  }
  if (item.width) {
    const width = Math.min(item.width, maxWidth);
    const height = natural && natural.width > 0
      ? Math.min(DOCUMENT_IMAGE_MAX_HEIGHT, Math.max(16, Math.round(width * (natural.height / natural.width))))
      : Math.min(DOCUMENT_IMAGE_MAX_HEIGHT, width);
    return { width, height };
  }
  if (item.widthPercent) {
    const width = Math.max(48, Math.round(maxWidth * (item.widthPercent / 100)));
    const height = natural && natural.width > 0
      ? Math.min(DOCUMENT_IMAGE_MAX_HEIGHT, Math.max(48, Math.round(width * (natural.height / natural.width))))
      : DOCUMENT_IMAGE_PLACEHOLDER_HEIGHT;
    return { width, height };
  }
  if (natural && natural.width > 0 && natural.height > 0) {
    const width = Math.min(maxWidth, natural.width);
    let height = Math.round(width * (natural.height / natural.width));
    if (height > DOCUMENT_IMAGE_MAX_HEIGHT) {
      height = DOCUMENT_IMAGE_MAX_HEIGHT;
      return { width: Math.max(20, Math.round(height * (natural.width / natural.height))), height };
    }
    return { width: Math.max(16, width), height: Math.max(16, height) };
  }
  return isInlineRow
    ? { width: 88, height: 22 }
    : { width: maxWidth, height: DOCUMENT_IMAGE_PLACEHOLDER_HEIGHT };
}

function DocumentSvgImage({
  item,
  containerWidth,
  isInlineRow,
  onPress,
}: {
  item: DocumentImageItem;
  containerWidth: number;
  isInlineRow: boolean;
  onPress: () => void;
}) {
  const initialXml = decodeDataSvg(item.uri) ?? svgXmlCache.get(item.uri) ?? null;
  const [xml, setXml] = useState<string | null>(initialXml);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (xml !== null) return;
    let active = true;
    const controller = new AbortController();
    fetch(item.uri, {
      signal: controller.signal,
      headers: { Accept: "image/svg+xml,image/*;q=0.8,*/*;q=0.5" },
    })
      .then((res) => (res.ok ? res.text() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((text) => {
        if (!active) return;
        if (!text.includes("<svg")) {
          setFailed(true);
          return;
        }
        rememberSvgXml(item.uri, text);
        setXml(text);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [item.uri, xml]);

  if (failed) {
    const label = item.alt || imageHostLabel(item.uri);
    return (
      <Pressable
        accessibilityRole={item.linkUrl ? "link" : "button"}
        accessibilityLabel={label}
        onPress={item.linkUrl ? onPress : () => { setFailed(false); setXml(null); }}
        className="rounded border border-border bg-surface px-2 py-0.5 active:opacity-60"
      >
        <Text numberOfLines={1} className="text-micro font-medium text-fg-muted">
          {label}
        </Text>
      </Pressable>
    );
  }

  if (!xml) {
    const placeholder = computeFittedSize(item, null, containerWidth, isInlineRow);
    return (
      <View
        className="rounded bg-surface"
        style={{ width: placeholder.width, height: placeholder.height }}
      />
    );
  }

  const natural = parseSvgDimensions(xml);
  const size = computeFittedSize(item, natural, containerWidth, isInlineRow);
  return (
    <Pressable
      accessibilityRole={item.linkUrl ? "link" : "imagebutton"}
      accessibilityLabel={item.alt || imageHostLabel(item.uri)}
      onPress={onPress}
      className="overflow-hidden rounded active:opacity-75"
      style={{ width: size.width, height: size.height }}
    >
      <SvgXml xml={xml} width={size.width} height={size.height} />
    </Pressable>
  );
}

function DocumentRasterImage({
  item,
  containerWidth,
  isInlineRow,
  onPress,
}: {
  item: DocumentImageItem;
  containerWidth: number;
  isInlineRow: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const [naturalSize, setNaturalSize] = useState<{ width: number; height: number } | null>(null);
  const [status, setStatus] = useState<"loading" | "loaded" | "error">("loading");
  const [attempt, setAttempt] = useState(0);

  const size = computeFittedSize(item, naturalSize, containerWidth, isInlineRow);

  if (status === "error") {
    const label = item.alt || imageHostLabel(item.uri) || t("imageViewer.failed");
    return (
      <View className="flex-row items-center gap-2.5 rounded-md border border-border bg-surface px-3 py-2.5">
        <AppIcon name="images" size={18} tone="muted" />
        <Text numberOfLines={2} className="flex-1 text-caption text-fg-muted">
          {label}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("common.retry")}
          onPress={() => {
            setStatus("loading");
            setAttempt((n) => n + 1);
          }}
          className="min-h-8 justify-center px-2 active:opacity-60"
        >
          <Text className="text-caption font-semibold text-accent">{t("common.retry")}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole={item.linkUrl ? "link" : "imagebutton"}
      accessibilityLabel={item.alt || imageHostLabel(item.uri) || t("imageViewer.loading")}
      onPress={onPress}
      className={`overflow-hidden rounded-md active:opacity-85 ${status === "loading" ? "bg-surface" : ""}`}
      style={{ width: size.width, height: size.height, borderCurve: "continuous" }}
    >
      <ContentImage
        key={`${item.uri}#${attempt}`}
        source={{ uri: item.uri }}
        resizeMode="contain"
        className="h-full w-full"
        onLoad={(event) => {
          const source = event.nativeEvent?.source;
          if (source && source.width > 0 && source.height > 0) {
            setNaturalSize({ width: source.width, height: source.height });
          }
          setStatus("loaded");
        }}
        onError={() => setStatus("error")}
      />
      {status === "loading" ? (
        <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
          <Loader accessibilityLabel={t("imageViewer.loading")} />
        </View>
      ) : null}
    </Pressable>
  );
}

function DocumentImageGroup({
  items,
  align,
  onOpenImage,
  onOpenLink,
}: {
  items: readonly DocumentImageItem[];
  align?: DocumentImageAlign;
  onOpenImage: (uri: string) => void;
  onOpenLink: (url: string) => void;
}) {
  const { width: windowWidth } = useWindowDimensions();
  const [containerWidth, setContainerWidth] = useState(Math.max(160, windowWidth - 32));
  const isInlineRow = items.length > 1 || items.every((item) => item.isSvg);
  const justifyClass = align === "center" ? "justify-center" : align === "right" ? "justify-end" : "justify-start";

  return (
    <View
      onLayout={(event) => {
        const nextWidth = Math.round(event.nativeEvent.layout.width);
        if (nextWidth > 0 && nextWidth !== containerWidth) setContainerWidth(nextWidth);
      }}
      className={`my-2 w-full flex-row flex-wrap items-center gap-1.5 ${justifyClass}`}
    >
      {items.map((item, idx) => {
        const handlePress = () => {
          if (item.linkUrl) onOpenLink(item.linkUrl);
          else onOpenImage(item.uri);
        };
        return item.isSvg ? (
          <DocumentSvgImage
            key={`svg-${idx}-${item.uri}`}
            item={item}
            containerWidth={containerWidth}
            isInlineRow={isInlineRow}
            onPress={handlePress}
          />
        ) : (
          <DocumentRasterImage
            key={`img-${idx}-${item.uri}`}
            item={item}
            containerWidth={containerWidth}
            isInlineRow={isInlineRow}
            onPress={handlePress}
          />
        );
      })}
    </View>
  );
}

/** A Markdown file as a document. The native renderer lays it out once, so scrolling does not re-measure per-token Text nodes. */
export function MarkdownDocument({ markdown, spaceId, filePath }: { markdown: string; spaceId: string; filePath?: string | null }) {
  const theme = useAppTheme();
  const router = useRouter();
  const { client } = useAppActions();
  const openLink = useOpenMessageLink(spaceId, filePath ?? null);
  const markdownStyle = useMemo(() => enrichedMarkdownStyle(theme, theme.colors.text, theme.colors.accent, false, false, true), [theme]);
  const initial = useMemo(() => prepareMarkdownDocument(markdown, { basePath: filePath }), [filePath, markdown]);
  const resolvedImages = useSandboxImageUrls(client, spaceId, initial.workspaceImagePaths);
  const prepared = useMemo(
    () => (resolvedImages.size > 0 ? prepareMarkdownDocument(markdown, { basePath: filePath, resolvedImages }) : initial),
    [filePath, initial, markdown, resolvedImages],
  );
  const openImage = (url: string) => {
    const trimmed = url.trim();
    if (!trimmed) return;
    const uris = prepared.imageUrls.includes(trimmed) ? prepared.imageUrls : [trimmed];
    const index = Math.max(0, uris.indexOf(trimmed));
    setImageViewerPayload({ uris, index });
    router.push("/image-viewer");
  };
  return (
    <View className="min-w-0">
      {prepared.frontmatter ? <FrontmatterCard frontmatter={prepared.frontmatter} /> : null}
      {prepared.segments.map((segment, index) =>
        segment.kind === "image-group" ? (
          <DocumentImageGroup
            key={`imgs-${index}`}
            items={segment.items}
            align={segment.align}
            onOpenImage={openImage}
            onOpenLink={(url) => { openLink(url); }}
          />
        ) : (
          <EnrichedMarkdownText
            key={`md-${index}`}
            markdown={segment.markdown}
            markdownStyle={markdownStyle}
            selectable
            flavor="github"
            md4cFlags={DOCUMENT_MD4C_FLAGS}
            // A preview toggle would change the rendered checkbox without writing the file.
            enableTaskListItemToggle={false}
            onLinkPress={(event) => { openLink(event.url); }}
            onImagePress={(event) => { openImage(event.url); }}
          />
        ),
      )}
    </View>
  );
}

export function imageUri(block: Extract<ContentBlock, { type: "image" }>) {
  if (block.source?.type === "url") return block.source.url;
  if (block.source?.type === "base64") return `data:${block.source.media_type};base64,${block.source.data}`;
  return null;
}

function GalleryThumbnail({ uri, index, total, size, onOpen }: { uri: string; index: number; total: number; size: number; onOpen: () => void }) {
  const router = useRouter();
  const theme = useAppTheme();
  const { t } = useTranslation();
  const [pressed, setPressed] = useState(false);
  const [variantFailed, setVariantFailed] = useState(false);
  // Link.Trigger slots its child, and slotting spreads the child's style prop: a function
  // style would be flattened to {}. Track pressed state and pass a plain object instead.
  // design-system: className would not survive the slot either, so this stays a plain style.
  const style = {
    width: size,
    height: size,
    borderRadius: 12,
    overflow: "hidden" as const,
    // design-system: see above, the slot keeps only plain styles.
    backgroundColor: theme.colors.surfaceRaised,
    opacity: pressed ? 0.78 : 1,
  };
  const thumbnail = (onPress?: () => void) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("message.openImage", { index: index + 1, total })}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      style={style}
    >
      <ContentImage source={{ uri: variantFailed ? uri : imageThumbnailUrl(uri, size, PixelRatio.get()) }} onError={() => setVariantFailed(true)} resizeMode="cover" style={{ width: "100%", height: "100%" }} />
    </Pressable>
  );
  // In the browser Pressable's own click handler replaces the Link's, so the anchor would load the route as a page.
  if (Platform.OS === "web") return thumbnail(() => { onOpen(); router.push("/image-viewer"); });
  return (
    <Link href="/image-viewer" asChild onPress={onOpen}>
      <Link.Trigger withAppleZoom>{thumbnail()}</Link.Trigger>
    </Link>
  );
}

function ImageGallery({ uris, maxWidth }: { uris: string[]; maxWidth?: number }) {
  const width = usePaneWidth();
  const galleryWidth = maxWidth ?? width;
  const thumbnailWidth = Math.max(0, Math.min(164, width * 0.42, galleryWidth));

  const galleryGesture = useMemo(() => Gesture.Native().disallowInterruption(true), []);

  if (uris.length === 1) return <GalleryThumbnail uri={uris[0]!} index={0} total={1} size={thumbnailWidth} onOpen={() => setImageViewerPayload({ uris, index: 0, zoom: true })} />;

  return (
    <GestureDetector gesture={galleryGesture} enableContextMenu>
      <FlatList
        data={uris}
        horizontal
        nestedScrollEnabled
        directionalLockEnabled
        alwaysBounceHorizontal
        showsHorizontalScrollIndicator={false}
        style={{ width: galleryWidth, maxWidth: "100%", height: thumbnailWidth, flexGrow: 0, flexShrink: 1 }}
        contentContainerStyle={{ gap: 8, paddingRight: 4 }}
        keyExtractor={(uri, index) => `${uri}-${index}`}
        renderItem={({ item: uri, index }) => <GalleryThumbnail uri={uri} index={index} total={uris.length} size={thumbnailWidth} onOpen={() => setImageViewerPayload({ uris, index, zoom: true })} />}
      />
    </GestureDetector>
  );
}

function ViewportReferences({ references, color }: { references: readonly ViewportReference[]; color?: string }) {
  const theme = useAppTheme();
  const muted = colorWithOpacity(color ?? theme.colors.text, 0.72);
  return <View style={{ gap: 2 }}>{references.map((reference, index) => <View key={`${reference.kind}:${index}`} className="flex-row items-center gap-1.5">
    <AppIcon name={viewportReferenceIcon(reference.kind)} size={13} color={muted} />
    <Text numberOfLines={1} className="shrink text-caption" style={{ color: muted }}>{reference.label}</Text>
  </View>)}</View>;
}

function Block({ block, color, linkColor, streaming = false, sandboxImages = false, footer }: { block: ContentBlock; color?: string; linkColor?: string; streaming?: boolean; sandboxImages?: boolean; footer?: ReactNode }) {
  const references = viewportReferences(block);
  if (references) return <ViewportReferences references={references} color={color} />;
  if (block.type === "text") return <TextBlock value={block.text} color={color} linkColor={linkColor} streaming={streaming} sandboxImages={sandboxImages} footer={footer} />;
  if (block.type === "thinking") return <TextBlock value={block.thinking} muted streaming={streaming} footer={footer} />;
  if (block.type === "system_note") return <SystemNoteRow block={block} />;
  return null;
}

function SystemNoteRow({ block }: { block: Extract<ContentBlock, { type: "system_note" }> }) {
  const { t } = useTranslation();
  const title = block.note_type === "compacted" ? t("message.compaction.title") : t("chat.systemUpdate");
  const body = block.text?.trim();
  return <View className="border-l-2 border-border" style={{ paddingLeft: 9, gap: 3 }}>
    <Text className="text-caption text-fg-secondary font-semibold">{title}</Text>
    {body ? <Text selectable className="text-caption text-fg-muted">{body}</Text> : null}
  </View>;
}

/**
 * Compaction is runtime metadata, not a reply: it renders as a boundary card
 * (mirroring the Web "Context compacted" notice) instead of an empty bubble.
 */
export function CompactionNotice({ info, canExpand = false, loading = false, onExpand }: { info: CompactionInfo; canExpand?: boolean; loading?: boolean; onExpand?: () => void }) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const stats = compactionStats(info.meta);
  const details: string[] = [];
  if (stats.summarizedMessageCount !== null) details.push(t("message.compaction.messages", { count: stats.summarizedMessageCount }));
  if (stats.tokensBefore !== null && stats.tokensAfter !== null) details.push(t("message.compaction.context", { before: formatTokenCount(stats.tokensBefore), after: formatTokenCount(stats.tokensAfter) }));
  const hasSummary = info.summary.length > 0;
  const expandable = hasSummary || canExpand;
  const toggle = () => {
    setExpanded((value) => {
      const next = !value;
      if (next && !hasSummary) onExpand?.();
      return next;
    });
  };
  return <View style={{ width: "100%", paddingHorizontal: 12, paddingVertical: 5 }}>
    <View className="overflow-hidden rounded-md border border-border bg-surface" style={{ borderCurve: "continuous" }}>
      <Pressable accessibilityRole="button" accessibilityLabel={expandable ? t(expanded ? "message.compaction.collapse" : "message.compaction.expand") : t("message.compaction.title")} accessibilityState={{ expanded }} disabled={!expandable} onPress={toggle} className="min-h-11 flex-row items-center gap-2 px-3 py-2 active:bg-surface-pressed">
        <AppIcon name="archive" size={16} tone="muted" />
        <Text className="text-caption text-fg-secondary font-semibold">{t("message.compaction.title")}</Text>
        {details.length > 0 ? <Text numberOfLines={1} className="text-micro font-semibold text-fg-muted flex-1 text-right">{details.join(" · ")}</Text> : <View className="flex-1" />}
        {expandable ? <AppIcon name={expanded ? "chevron-down" : "chevron-right"} size={14} tone="faint" /> : null}
      </Pressable>
      {expanded && expandable ? <View className="border-t border-border" style={{ maxHeight: 320 }}>
        <ScrollView nestedScrollEnabled showsVerticalScrollIndicator contentContainerStyle={{ paddingHorizontal: 12, paddingVertical: 10 }}>
          {hasSummary
            ? <EnrichedMarkdownText markdown={info.summary} markdownStyle={enrichedMarkdownStyle(theme, theme.colors.textSecondary, undefined, false, true)} selectable flavor="github" />
            : loading
              ? <Loader accessibilityLabel={t("common.loading")} />
              : <Text className="text-caption text-fg-muted">{t("turn.none")}</Text>}
        </ScrollView>
      </View> : null}
    </View>
  </View>;
}

export function toolIcon(name: string): IconName {
  const key = name.toLowerCase();
  if (key.includes("skill")) return "book-open";
  if (key.includes("bash") || key.includes("terminal") || key.includes("shell") || key.includes("command")) return "terminal";
  if (key.includes("write") || key.includes("edit") || key.includes("patch")) return "square-pen";
  if (key.includes("read") || key.includes("file")) return "file-text";
  if (key.includes("grep") || key.includes("find") || key.includes("search") || key.includes("glob")) return "search";
  if (key === "ls" || key.includes("list") || key.includes("folder")) return "folder";
  if (key.includes("web") || key.includes("fetch") || key.includes("http")) return "globe";
  if (key.includes("think")) return "brain";
  return "code";
}

/** The row's verb for a tool; a tool the app does not know keeps its own name. */
export function toolVerb(t: Translate, kind: ToolKind, name: string) {
  return kind === "other" ? name : t(`message.tool.kind.${kind}`);
}

// Long tool bodies are height-capped and scroll internally. The cap is applied via
// ScrollView only once the content actually overflows it: inside the inverted chat
// list (scale(-1) cells on Android) a nested scroller measures at its full
// maxHeight and leaves a blank gap under short content.
const TOOL_DETAILS_MAX_HEIGHT = 420;
// A 36pt row plus 4pt slop each way reaches 44 without spacing tool rows out to full list height.
const TOOL_ROW_HIT_SLOP = { top: 4, bottom: 4, left: 8, right: 8 } as const;

function CappedCodeText({ value, color }: { value: string; color: string }) {
  const { t } = useTranslation();
  const text = value || t("message.tool.emptyOutput");
  // design-system: tool output color is chosen per result (error, success, neutral) from theme values.
  return <Text selectable style={[typography.code, { fontFamily: "SpaceMono", color }]}>{text}</Text>;
}

function ToolOutput({ block }: { block: Extract<ContentBlock, { type: "tool_result" }> }) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  // Running tools keep appending to `content`; the body must be height-capped
  // (mirroring the web's tail view) or an expanded bubble grows forever.
  return <View className="gap-2"><Text className={`text-micro font-semibold ${block.is_error ? "text-danger" : "text-fg-muted"}`}>{block.is_error ? t("message.tool.outputError") : t("message.tool.output")}</Text>{typeof block.content === "string" ? <CappedCodeText value={block.content} color={theme.colors.text} /> : <MessageContent content={block.content} />}</View>;
}

const MONO_FAMILY = Platform.OS === "ios" ? "Menlo" : "monospace";

/** "+12 −3" in the diff colors, in the mono face of the chip it sits beside. */
export function LineDeltaText({ delta, lead = false }: { delta: LineDelta | null; lead?: boolean }) {
  if (!delta || (delta.added === 0 && delta.removed === 0)) return null;
  return <>
    {delta.added ? <Text className="text-success">{`${lead ? " " : ""}+${delta.added}`}</Text> : null}
    {delta.removed ? <Text className="text-danger">{`${delta.added || lead ? " " : ""}−${delta.removed}`}</Text> : null}
  </>;
}

/** A tool's target and a changed file sit on inline code's faint wash. */
export function useChipStyle() {
  const theme = useAppTheme();
  return useMemo(() => ({
    // design-system: the wash follows inline code's, a fraction of the text color per mode.
    chip: { backgroundColor: colorWithOpacity(theme.colors.text, theme.mode === "dark" ? 0.1 : 0.07) },
    mono: { fontFamily: MONO_FAMILY, fontSize: scaleFontSize(12), lineHeight: scaleLineHeight(16), fontVariant: ["tabular-nums" as const] },
  }), [theme]);
}

function ToolCall({ block, result, active = false }: { block: Extract<ContentBlock, { type: "tool_use" }>; result?: Extract<ContentBlock, { type: "tool_result" }>; active?: boolean }) {
  const theme = useAppTheme();
  const contentWidth = useContext(BubbleContentWidth);
  const { t } = useTranslation();
  const { chip, mono } = useChipStyle();
  const [expanded, setExpanded] = useState(false);
  const status = result ? result.is_error ? t("message.tool.status.error") : t("message.tool.status.done") : active ? t("message.tool.status.running") : t("message.tool.status.noResult");
  const iconColor = result?.is_error ? theme.colors.danger : active && !result ? theme.colors.accent : theme.colors.textMuted;
  const summary = toolCallSummary(block);
  const verb = toolVerb(t, summary.kind, block.name);
  const changed = summary.delta && (summary.delta.added || summary.delta.removed) ? summary.delta : null;
  const spoken = [`${verb} ${summary.path ?? summary.target}`.trim(), changed ? t("message.tool.lineDelta", { added: changed.added, removed: changed.removed }) : null, status].filter(Boolean).join(", ");
  const details = expanded ? toolInputDetails(block.name, block.input) : null;
  const hasInput = Boolean(details && (details.primary || details.diffs.length || details.body !== null || details.rest));
  return <View style={{ width: contentWidth }}>
    <Pressable accessibilityRole="button" accessibilityLabel={spoken} accessibilityState={{ expanded }} hitSlop={TOOL_ROW_HIT_SLOP} onPress={() => setExpanded(!expanded)} className="min-h-9 flex-row items-center gap-2">
      <AppIcon name={toolIcon(block.name)} size={14} color={iconColor} />
      <Text numberOfLines={1} className="shrink-0 font-medium text-fg" style={{ maxWidth: "45%", fontSize: scaleFontSize(13), lineHeight: scaleLineHeight(18) }}>{verb}</Text>
      {summary.target ? <View className="min-w-0 shrink rounded-[5px] px-[5px] py-px" style={chip}><Text numberOfLines={1} className="text-fg-secondary" style={mono}>{summary.target}</Text></View> : null}
      <View className="min-w-0 flex-1" />
      {changed ? <Text numberOfLines={1} className="shrink-0" style={mono}><LineDeltaText delta={changed} /></Text> : null}
    </Pressable>
    {expanded && details ? <ScrollView nestedScrollEnabled showsVerticalScrollIndicator style={{ maxHeight: TOOL_DETAILS_MAX_HEIGHT, marginTop: 4 }} contentContainerClassName="gap-2 border-l border-border pl-3 pr-2">
      <BubbleContentWidth.Provider value={contentWidth === undefined ? undefined : Math.max(0, contentWidth - 21)}>
      {hasInput ? <Text className="text-micro font-semibold text-fg-muted">{t("message.tool.input")}</Text> : null}
      {details.primary ? <CappedCodeText value={details.primary} color={theme.colors.text} /> : null}
      {details.diffs.map((diff, index) => <View key={index}>{diffRuns(diff).map((run, part) => <Text key={part} selectable className={`text-code ${run.sign === "-" ? "bg-danger-soft text-danger" : run.sign === "+" ? "bg-success-soft text-success" : "text-fg-muted"}`} style={{ fontFamily: "SpaceMono" }}>{run.text}</Text>)}</View>)}
      {details.body !== null ? <CappedCodeText value={details.body} color={theme.colors.text} /> : null}
      {details.rest ? <CappedCodeText value={details.rest} color={theme.colors.textSecondary} /> : null}
      {result ? <ToolOutput block={result} /> : null}
      </BubbleContentWidth.Provider>
    </ScrollView> : null}
  </View>;
}

/** Summaries are pure in the block, which a long running Turn re-renders on every commit. */
const toolSummaries = new WeakMap<object, ReturnType<typeof summarizeToolCall>>();

function toolCallSummary(block: Extract<ContentBlock, { type: "tool_use" }>) {
  let summary = toolSummaries.get(block);
  if (!summary) {
    summary = summarizeToolCall(block.name, block.input);
    toolSummaries.set(block, summary);
  }
  return summary;
}

/** `sandboxImages`: draw the sandbox images a reply's text references, as the web client does. */
export function MessageContent({ content, active = false, color, linkColor, imageMaxWidth, sandboxImages = false, footer }: { content: ContentBlock[] | null | undefined; active?: boolean; color?: string; linkColor?: string; imageMaxWidth?: number; sandboxImages?: boolean; footer?: ReactNode }) {
  const blocks = content ?? [];
  const contentWidth = useContext(BubbleContentWidth);
  // Pairing tool calls with their results by scanning the block list per tool_use was O(n^2);
  // a long running turn can carry hundreds of tool blocks that re-render on every commit.
  const toolResultsByUseId = useMemo(() => {
    const map = new Map<string, Extract<ContentBlock, { type: "tool_result" }>>();
    for (const block of content ?? []) {
      if (block.type === "tool_result" && block.tool_use_id) map.set(block.tool_use_id, block);
    }
    return map;
  }, [content]);
  const imageUris = blocks.flatMap((block) => block.type === "image" ? [imageUri(block)].filter((uri): uri is string => Boolean(uri)) : []);
  const firstImageIndex = blocks.findIndex((block) => block.type === "image" && imageUri(block) !== null);
  const lastVisibleIndex = blocks.findLastIndex((block, index) => block.type === "text" ? Boolean(block.text.trim()) : block.type === "thinking" ? Boolean(block.thinking.trim()) : block.type === "tool_use" || block.type === "system_note" || (block.type === "image" && index === firstImageIndex));
  const last = blocks[lastVisibleIndex];
  // Appending text invalidates native line measurements. Keep the live clock out of that
  // measurement cycle so each chunk cannot add and then remove a footer row.
  // References draw as rows of their own, so the footer follows them instead of sitting inside.
  const textFooter = !active && ((last?.type === "text" && !viewportReferences(last)) || last?.type === "thinking");
  return <View className="gap-1 min-w-0">{blocks.map((block, index) => {
    // Tool results never render standalone. A paired one is shown inside its
    // ToolCall; a streaming message boundary can leave a partial result whose
    // tool_use was committed with the previous message, and dumping that raw
    // output into the bubble grows its height for as long as the tool runs.
    if (block.type === "tool_result" || (block.type === "text" && !block.text.trim()) || (block.type === "thinking" && !block.thinking.trim())) return null;
    if (block.type === "tool_use") return <ToolCall key={`tool-${block.id}`} block={block} active={active} result={toolResultsByUseId.get(block.id)} />;
    if (block.type === "image") {
      if (index !== firstImageIndex) return null;
      return imageUris.length > 0 ? <ImageGallery key="image-gallery" uris={imageUris} maxWidth={imageMaxWidth ?? contentWidth} /> : null;
    }
    return <Block key={`${block.type}-${index}`} block={block} color={color} linkColor={linkColor} streaming={active} sandboxImages={sandboxImages} footer={index === lastVisibleIndex && textFooter ? footer : undefined} />;
  })}{footer && !textFooter ? <View className="self-end mt-0.5">{footer}</View> : null}</View>;
}

function userBubbleStyle(theme: AppTheme, maxWidth: number): ViewStyle {
  return {
    maxWidth,
    minWidth: 0,
    position: "relative",
    alignSelf: "flex-end",
    borderRadius: theme.radius.md,
    borderCurve: "continuous",
    // design-system: the send overlay hides this surface by overriding it in the same style, then paints its own toward this color.
    backgroundColor: theme.colors.userBubble,
    paddingHorizontal: BUBBLE_PADDING_X,
    paddingTop: 9,
    paddingBottom: 8,
    opacity: 1,
  };
}

function UserBubbleFrame({
  children,
  maxWidth,
  bubbleRef,
  onBubbleLayout,
  surfaceHidden = false,
}: {
  children: ReactNode;
  maxWidth: number;
  bubbleRef?: RefObject<View | null>;
  onBubbleLayout?: () => void;
  surfaceHidden?: boolean;
}) {
  const theme = useAppTheme();
  const style = userBubbleStyle(theme, maxWidth);
  return <BubbleContentWidth.Provider value={Math.max(0, maxWidth - BUBBLE_PADDING_X * 2)}><Reanimated.View ref={bubbleRef} collapsable={false} onLayout={onBubbleLayout} style={[style, surfaceHidden ? { backgroundColor: "transparent" } : null]}>{children}</Reanimated.View></BubbleContentWidth.Provider>;
}

/** A reply that has not started yet: the mascot thinking, inside the fixed meta row so nothing reflows. */
function TypingIndicator() {
  const { t } = useTranslation();
  return <View className="flex-row items-center"><MascotLoader size={22} accessibilityLabel={t("message.stream.starting")} /></View>;
}

/** A send in flight or one that failed; a delivered message shows nothing here, its Delivered line sits below. */
function BubbleMeta({ local = false, failed = false, t }: { local?: boolean; failed?: boolean; t: Translate }) {
  const theme = useAppTheme();
  const color = theme.colors.userBubbleMeta;
  if (!local && !failed) return null;
  // Never wraps: the bubble shrink-wraps to this row, and fractional text widths can leave it a
  // sub-pixel short of its own content, which wrapped the receipt out under the bubble.
  return <View className="shrink-0 flex-row items-center justify-end">
    {/* design-system: the bubble meta color depends on the bubble it sits in; its width feeds the inline-meta layout. */}
    {failed ? <View accessible accessibilityLabel={t("chat.sendFailed")}><AppIcon name="alert" size={11} color={color} strokeWidth={2.4} /></View>
      : <View accessibilityLabel={t("chat.sending")} style={{ width: 11, height: 11, alignItems: "center", justifyContent: "center" }}><View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: color }} /></View>}
  </View>;
}

export const DETAIL_SEPARATOR = " · ";

/**
 * Extra space under a Delivered line. At the tail the list stops 12 pt above the composer and the row pads `inset`;
 * the bottom scrim fades `edgeChrome.fade` pt above the composer, so the line needs this much more to clear it.
 */
export function deliveredLift(inset: number) {
  return edgeChrome.fade + 4 - 12 - inset;
}

/** A reply's details by priority: the identity always shows, usage parts drop from the end. */
export function replyDetailParts(message: MessageRecord, t: Translate) {
  const turn = turnSequenceForMessage(message);
  const thinkingLevel = requestedThinkingLevel(message.meta);
  const usage = message.usage;
  const inputTokenValue = (usage?.input ?? 0) + (usage?.cacheRead ?? 0);
  const cachedInputTokens = typeof usage?.cacheRead === "number" && Number.isFinite(usage.cacheRead) && usage.cacheRead > 0 ? formatTokenCount(usage.cacheRead) : null;
  const inputTokens = inputTokenValue > 0 ? formatTokenCount(inputTokenValue) : null;
  const outputTokens = typeof usage?.output === "number" && Number.isFinite(usage.output) && usage.output > 0 ? formatTokenCount(usage.output) : null;
  const identity = [
    turn !== null ? `#${turn}` : null,
    message.model || (thinkingLevel || inputTokens || outputTokens ? t("chat.model.agent") : null),
    thinkingLevel ? formatThinkingLevel(thinkingLevel) : null,
  ].filter(Boolean).join(DETAIL_SEPARATOR);
  const parts = [
    inputTokens ? `↑${inputTokens}` : null,
    outputTokens ? `↓${outputTokens}` : null,
    cachedInputTokens ? t("message.tokens.cached", { count: cachedInputTokens }) : null,
  ].filter((part): part is string => part !== null);
  return { identity, parts };
}

/** Glyph widths in em, rounded up for semibold system fonts so an estimate never runs short. */
export function estimateTextWidth(text: string, fontSize: number) {
  let em = 0;
  for (const char of text) {
    if ((char.codePointAt(0) ?? 0) >= 0x2e80) em += 1;
    else if (char === " ") em += 0.28;
    else if (".,:·".includes(char)) em += 0.32;
    else if (/[A-Z#↑↓]/.test(char)) em += 0.72;
    else em += 0.62;
  }
  return em * fontSize;
}

/** The identity, then each usage part that still fits whole within `width`. */
export function fitReplyDetails(identity: string, parts: readonly string[], width: number, fontSize: number) {
  let line = identity;
  for (const part of parts) {
    const next = line ? `${line}${DETAIL_SEPARATOR}${part}` : part;
    if (estimateTextWidth(next, fontSize) > width) break;
    line = next;
  }
  return line;
}

function ReplyMeta({ message, clock, copyText, availableWidth, onCopy, onFork, forkDisabled, forking, onSpeak }: { message: MessageRecord; clock?: string; copyText: string; availableWidth: number; onCopy?: (text: string) => void | Promise<void>; onFork?: (message: MessageRecord) => void; forkDisabled: boolean; forking: boolean; onSpeak?: (turnId: string) => void }) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  const { fontScale } = useWindowDimensions();
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timeout = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(timeout);
  }, [copied]);
  const { identity, parts } = replyDetailParts(message, t);
  const details = [identity, ...parts].filter(Boolean).join(DETAIL_SEPARATOR);
  const canCopy = Boolean(onCopy && copyText);
  const turnId = typeof message.meta?.turnId === "string" ? message.meta.turnId : null;
  const canFork = Boolean(onFork && turnId);
  const canSpeak = Boolean(onSpeak && turnId);
  const speech = useTurnSpeechPhase(canSpeak ? turnId : null);
  const actions = Number(canCopy) + Number(canFork) + Number(canSpeak);
  if (!actions && !details && !clock) return null;
  const fontSize = typography.micro.fontSize * fontScale;
  // The details get the column less the buttons (pulled 9 into the margin, text 3 after them) and the clock.
  const detailsWidth = getReplyContentWidth(availableWidth) - (actions ? actions * 32 - 6 : 0) - (clock ? 8 + estimateTextWidth(clock, fontSize) : 0);
  const fitted = fitReplyDetails(identity, parts, detailsWidth, fontSize);
  const detailsStyle = actions ? { marginLeft: 3 } : undefined;
  // The first glyph lines up with the reply text; its touch target hangs into the margin.
  return <View className="flex-row items-center" style={{ minHeight: REPLY_META_HEIGHT, marginLeft: actions ? -9 : 0 }}>
    {canCopy ? <Pressable accessibilityRole="button" accessibilityLabel={copied ? t("chat.copied") : t("chat.copy")} onPress={() => { void Promise.resolve(onCopy?.(copyText)).then(() => setCopied(true), () => setCopied(false)); }} hitSlop={6} className="size-8 items-center justify-center active:opacity-55"><AppIcon name={copied ? "check" : "copy"} size={14} tone={copied ? "success" : "faint"} /></Pressable> : null}
    {canFork ? <Pressable accessibilityRole="button" accessibilityLabel={t("chat.fork")} disabled={forkDisabled} onPress={() => onFork?.(message)} hitSlop={6} className="size-8 items-center justify-center active:opacity-55 disabled:opacity-45">{forking ? <Loader color={theme.colors.textFaint} /> : <AppIcon name="git-fork" size={14} tone="faint" />}</Pressable> : null}
    {canSpeak && turnId ? <Pressable accessibilityRole="button" accessibilityLabel={t(speechLabelKey(speech))} accessibilityState={{ selected: speech === "playing" }} onPress={() => onSpeak?.(turnId)} hitSlop={6} className="size-8 items-center justify-center active:opacity-55">{speech === "loading" ? <Loader color={theme.colors.textFaint} /> : <AppIcon name={speechIcon(speech)} size={14} color={speech === "error" ? theme.colors.warning : speech === "idle" ? theme.colors.textFaint : theme.colors.accent} />}</Pressable> : null}
    {/* One string child with a definite width: separate runs and shrink-wrapped layout have dropped the output segment on some Android devices. Not selectable: Android lays selectable text out without its line limit, so it wrapped out of the row instead of truncating. */}
    {fitted === details
      ? <Text numberOfLines={1} className="min-w-0 flex-1 text-micro text-fg-faint" style={detailsStyle}>{details}</Text>
      // Parts that did not fit are a tap away; up to three lines still fit the row.
      : <Pressable accessibilityRole="button" accessibilityLabel={details} accessibilityState={{ expanded }} onPress={() => setExpanded((value) => !value)} className="min-w-0 flex-1 self-stretch justify-center active:opacity-60" style={detailsStyle}>
        <Text numberOfLines={expanded ? undefined : 1} className="text-micro text-fg-faint">{expanded ? details : fitted}</Text>
      </Pressable>}
    {clock ? <Text className="ml-2 shrink-0 text-micro text-fg-faint tabular-nums">{clock}</Text> : null}
  </View>;
}

function LiveDot() {
  return <View className="rounded-full bg-accent" style={{ width: 5, height: 5 }} />;
}

/** A live status label a brightness wave crosses glyph by glyph; it holds still under Reduce Motion. */
function ShimmerText({ label }: { label: string }) {
  const reduced = useReducedMotion();
  const glyphs = useMemo(() => shimmerGlyphs(label), [label]);
  const wave = useMemo(() => {
    const { keyframes, duration, stagger } = shimmerWave(glyphs.length);
    return { duration, stagger, name: Object.fromEntries(keyframes.map((frame) => [`${frame.at * 100}%`, { opacity: frame.value }])) };
  }, [glyphs.length]);
  if (reduced) return <Text numberOfLines={1} className="min-w-0 flex-1 text-caption text-fg-secondary">{label}</Text>;
  // A long label is cut at the row's end: separate glyphs cannot end in an ellipsis.
  return <View accessible accessibilityLabel={label} className="min-w-0 flex-1 flex-row items-center overflow-hidden">
    {glyphs.map((glyph, index) => <Reanimated.Text key={index} numberOfLines={1} className="shrink-0 text-caption text-fg-secondary" style={{ animationName: wave.name, animationDuration: wave.duration, animationDelay: Math.round(index * wave.stagger), animationIterationCount: "infinite", animationTimingFunction: "linear" }}>{glyph}</Reanimated.Text>)}
  </View>;
}

export const MessageBubble = memo(function MessageBubble({ message, local = false, onCopy, onFork, onSpeak, onRetry, retryDisabled = false, onDiscard, forkDisabled = false, forking = false, spaceId = null, availableWidth, bubbleRef, onBubbleLayout, hidden = false, surfaceHidden = false, floating = false, rowInset = 5, delivered = false }: { message: MessageRecord; local?: boolean; /** The newest own message the server accepted: it carries the Delivered line. */ delivered?: boolean; onCopy?: (text: string) => void | Promise<void>; onFork?: (message: MessageRecord) => void; /** Set for a reply the viewer can hear read aloud. */ onSpeak?: (turnId: string) => void; onRetry?: (message: MessageRecord) => void; retryDisabled?: boolean; onDiscard?: (message: MessageRecord) => void; forkDisabled?: boolean; forking?: boolean; spaceId?: string | null; availableWidth?: number; bubbleRef?: RefObject<View | null>; onBubbleLayout?: () => void; hidden?: boolean; surfaceHidden?: boolean; floating?: boolean; /** A user bubble's own top and bottom padding; a Bot's page packs its bubbles closer. */ rowInset?: number }) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  const width = usePaneWidth();
  const tracing = useSyncExternalStore(chatScrollTrace.subscribe, chatScrollTrace.isRecording, chatScrollTrace.isRecording);
  const traceIdentity = () => ({
    session: chatScrollTrace.alias("session", message.sessionId),
    message: chatScrollTrace.alias("message", message.id),
    role: message.role,
    sequence: message.sequence,
    turnSequence: turnSequenceForMessage(message),
    textLength: message.text?.length ?? 0,
    blocks: (message.content ?? []).map((block) => ({ type: block.type, length: block.type === "text" ? block.text.length : block.type === "thinking" ? block.thinking.length : null })),
    theme: theme.mode, fontSize: typography.chatBody.fontSize,
  });
  const traceTouches = useTraceTouches("bubble", traceIdentity, tracing);
  const isUser = message.role === "user";
  const bubbleEnvironment = useMemo(() => ({ onUser: isUser, spaceId }), [isUser, spaceId]);
  const compaction = compactionFromMessage(message);
  if (compaction && (message.content ?? []).every((block) => block.type === "system_note")) return <CompactionNotice info={compaction} />;
  if (!hasRenderableMessage(message)) return null;
  if (message.role === "system") return <View className="items-center px-6 py-2"><Text className="text-caption text-fg-faint text-center">{message.text || t("chat.systemUpdate")}</Text></View>;
  const rowWidth = availableWidth ?? width;
  const clock = formatMessageClock(message.createdAt);
  const onRowLayout = tracing ? (event: LayoutChangeEvent) => chatScrollTrace.record("bubble.layout", "bubble", { ...traceIdentity(), ...event.nativeEvent.layout }) : undefined;
  if (!isUser) {
    const contentWidth = getReplyContentWidth(rowWidth);
    const textColor = theme.colors.assistantBubbleText;
    // The thinking folds into the Turn's steps. A history row's `text` falls back to the
    // thinking when there was no answer, so it stands in only for replies that did not think.
    const answer = answerBlocks(message.content);
    const thought = thinkingBlocks(message.content).length > 0;
    const body = hasRenderableContent(answer) ? <MessageContent content={answer} color={textColor} imageMaxWidth={contentWidth} sandboxImages /> : !thought && message.text?.trim() ? <TextBlock value={message.text} color={textColor} sandboxImages /> : null;
    return <BubbleContext.Provider value={bubbleEnvironment}><View {...traceTouches} pointerEvents={hidden ? "none" : "auto"} accessibilityElementsHidden={hidden} importantForAccessibility={hidden ? "no-hide-descendants" : "auto"} onLayout={onRowLayout} style={{ width: "100%", maxWidth: getReplyRowWidth(rowWidth), opacity: hidden ? 0 : 1, paddingHorizontal: REPLY_INSET_X, paddingTop: 6 }}>
      <BubbleTraceMessage.Provider value={message}><BubbleContentWidth.Provider value={contentWidth}>
        {body}
        {message.errorMessage ? <View className={`${body ? "mt-2 " : ""}rounded-md bg-danger-soft px-3 py-2`} style={{ borderCurve: "continuous" }}><Text selectable className="text-caption text-danger">{message.errorMessage}</Text></View> : null}
      </BubbleContentWidth.Provider></BubbleTraceMessage.Provider>
      <ReplyMeta message={message} clock={clock} copyText={thought ? contentText(answer).trim() : messageText(message)} availableWidth={rowWidth} onCopy={onCopy} onFork={onFork} forkDisabled={forkDisabled} forking={forking} onSpeak={onSpeak} />
    </View></BubbleContext.Provider>;
  }
  const textColor = theme.colors.userBubbleText;
  const maxWidth = getBubbleMaxWidth(rowWidth);
  const failed = isFailedSend(message);
  // A message with an error never shows the delivered check: its receipt is the alert, as for a failed send.
  const footer = local || failed || message.errorMessage ? <BubbleMeta local={local} failed={failed || Boolean(message.errorMessage)} t={t} /> : undefined;
  return <BubbleContext.Provider value={bubbleEnvironment}><View {...traceTouches} pointerEvents={hidden ? "none" : "auto"} accessibilityElementsHidden={hidden} importantForAccessibility={hidden ? "no-hide-descendants" : "auto"} onLayout={onRowLayout} style={{ width: floating ? undefined : "100%", opacity: hidden ? 0 : 1, paddingHorizontal: 12, paddingVertical: rowInset, alignItems: "flex-end" }}>
    <BubbleTraceMessage.Provider value={message}><UserBubbleFrame maxWidth={maxWidth} bubbleRef={bubbleRef} onBubbleLayout={onBubbleLayout} surfaceHidden={surfaceHidden}>
      {hasRenderableContent(message.content) ? <MessageContent content={message.content} color={textColor} linkColor={theme.colors.userBubbleLink} imageMaxWidth={maxWidth - BUBBLE_PADDING_X * 2} footer={footer} /> : message.text?.trim() ? <TextBlock value={message.text} color={textColor} linkColor={theme.colors.userBubbleLink} footer={footer} /> : footer}
    </UserBubbleFrame></BubbleTraceMessage.Provider>
    {delivered ? <Text className="text-micro text-fg-faint" style={{ marginTop: 3, marginBottom: deliveredLift(rowInset) }}>{t("chat.delivered")}</Text> : null}
    {message.errorMessage ? <View className="flex-row items-start gap-1.5 px-2 pt-1"><AppIcon name="alert" size={14} tone="danger" /><Text selectable className="shrink text-caption text-danger">{message.errorMessage}</Text></View> : null}
    {failed && (onRetry || onDiscard) ? <View className="flex-row items-center" style={{ marginRight: -8 }}>
      {onDiscard ? <Pressable accessibilityRole="button" accessibilityLabel={t("chat.sendFailed.delete")} onPress={() => onDiscard(message)} className="min-h-11 flex-row items-center gap-1 px-2 active:opacity-55"><AppIcon name="trash" size={14} tone="muted" /><Text className="text-caption font-semibold text-fg-muted">{t("chat.sendFailed.delete")}</Text></Pressable> : null}
      {onRetry ? <Pressable accessibilityRole="button" accessibilityLabel={t("chat.sendFailed.retry")} accessibilityState={{ disabled: retryDisabled }} disabled={retryDisabled} onPress={() => onRetry(message)} className="min-h-11 flex-row items-center gap-1 px-2 active:opacity-55 disabled:opacity-45"><AppIcon name="refresh" size={14} tone="accent" /><Text className="text-caption font-semibold text-accent">{t("common.retry")}</Text></Pressable> : null}
    </View> : null}
  </View></BubbleContext.Provider>;
});

/** Its status line matches the finished reply's meta line, so the swap at the end of a Turn moves nothing. */
export function StreamCard({ content, status, runtimePhase = null, runtimeModel = null, startedAt = null, availableWidth }: { content: ContentBlock[]; status: string; runtimePhase?: StreamView["runtimePhase"]; runtimeModel?: string | null; startedAt?: string | null; availableWidth?: number }) {
  const width = usePaneWidth();
  const contentWidth = getReplyContentWidth(availableWidth ?? width);
  const { t } = useTranslation();
  // Like the finished reply, the body is the answer; the thinking streams into the Turn's steps.
  const answer = answerBlocks(content);
  const hasLivePreview = answer.some((block) => (block.type === "text" && block.text.trim().length > 0) || block.type === "tool_use");
  const hasRenderableLive = hasRenderableContent(answer);
  // Mirrors the web turn footer: live content is the status itself; otherwise surface
  // what the runtime is doing so quiet gaps (agent launch, model latency) don't look frozen.
  const runtimeLabel = !hasLivePreview && (status === "pending" || status === "streaming")
    ? thinkingBlocks(content).length > 0
      ? t("message.stream.thinking")
      : runtimePhase === "llm_call_started"
        ? runtimeModel?.trim()
          ? t("message.stream.waitingModel", { model: runtimeModel.trim() })
          : t("message.stream.waitingGeneric")
        : status === "pending" && !hasRenderableLive
          ? t("message.stream.starting")
          : null
    : null;
  const statusLabel = status === "failed" ? t("message.stream.failed") : status === "interrupted" ? t("message.stream.stopped") : null;
  const live = status === "pending" || status === "streaming";
  const elapsed = useElapsedSeconds(startedAt, live);
  const hasContent = hasLivePreview || hasRenderableLive;
  return <View style={{ width: "100%", maxWidth: getReplyRowWidth(availableWidth ?? width), paddingHorizontal: REPLY_INSET_X, paddingTop: 6 }}>
    {hasContent ? <BubbleContentWidth.Provider value={contentWidth}><MessageContent active={live} content={answer} sandboxImages /></BubbleContentWidth.Provider> : null}
    <View className="flex-row items-center gap-2" style={{ height: REPLY_META_HEIGHT }}>
      {statusLabel ? <Text className={`min-w-0 flex-1 text-caption ${status === "failed" ? "text-danger" : "text-fg-muted"}`}>{statusLabel}</Text>
        : runtimeLabel ? <><LiveDot /><ShimmerText label={runtimeLabel} /></>
        : hasContent ? <><LiveDot /><View className="flex-1" /></>
        : <View className="flex-1"><TypingIndicator /></View>}
      {elapsed !== null ? <Text className="shrink-0 text-micro text-fg-faint tabular-nums">{formatElapsed(elapsed * 1000)}</Text> : null}
    </View>
  </View>;
}

export async function shareMessageText(value: string) {
  await withForegroundHandoff(() => Share.share({ message: value }));
}

export async function copyMessageText(value: string) {
  await Clipboard.setStringAsync(value);
}
