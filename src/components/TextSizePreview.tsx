import { LinearGradient } from "expo-linear-gradient";
import { memo, useEffect, useMemo, useState } from "react";
import { Text, View, useWindowDimensions } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, type SharedValue } from "react-native-reanimated";
import { useTranslation } from "@/src/i18n";
import { springs } from "@/src/motion";
import { colorWithOpacity, useAppTheme } from "@/src/theme";
import { PREVIEW_EDGE, previewLayout, previewPosition, previewWords, type PreviewSize } from "@/src/ui/text-preview-layout";

type PreviewProps = { index: number; sizes: PreviewSize[] };

export function TextSizePreview({ sizes, index }: PreviewProps) {
  const { t, locale } = useTranslation();
  const { height, fontScale } = useWindowDimensions();
  const { colors } = useAppTheme();
  const clear = colorWithOpacity(colors.surface, 0);
  const text = t("appearance.textSize.previewBody");
  const words = useMemo(() => previewWords(text, locale === "zh"), [text, locale]);
  const [width, setWidth] = useState(0);
  const [metrics, setMetrics] = useState<number[]>();
  const largest = sizes[sizes.length - 1];
  const layout = useMemo(() => {
    if (!metrics || !width) return null;
    const [spaced, joined, ...widths] = metrics;
    return previewLayout(words, widths, locale === "zh" ? 0 : spaced - joined, width, sizes);
  }, [locale, metrics, sizes, width, words]);
  const progress = useSharedValue(index);
  const reduced = useReducedMotion();
  useEffect(() => {
    progress.set(reduced ? index : withSpring(index, { ...springs.sheet, overshootClamping: true }));
  }, [index, progress, reduced]);

  const previewHeight = Math.max(60, Math.min(204, height - 310));
  return <View className="gap-2">
    <View accessible accessibilityLabel={text} onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={{ height: previewHeight }}>
      <View aria-hidden pointerEvents="none" className="absolute inset-y-0 overflow-hidden" style={{ left: -PREVIEW_EDGE, right: -PREVIEW_EDGE }}>
        {/* One native measure for all advances, including a space between non-trailing glyphs. */}
        {!metrics ? <Text className="absolute left-0 top-0 opacity-0" style={{ ...largest, width: 1024 }}
          onTextLayout={({ nativeEvent }) => setMetrics(nativeEvent.lines.map((line) => line.width))}
        >{["| |", "||", ...words].join("\n")}</Text> : null}
        {layout?.runs.map(({ text: run, offsets }, i) => {
          if (offsets[0] >= layout.stride * Math.ceil(previewHeight / (sizes[0].lineHeight * fontScale))) return null;
          return <MovingRun key={i} text={run} offsets={offsets} stride={layout.stride} progress={progress} sizes={sizes} fontScale={fontScale} />;
        })}
        <LinearGradient colors={[colors.surface, clear]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ position: "absolute", left: 0, width: PREVIEW_EDGE, height: "100%" }} />
        <LinearGradient colors={[clear, colors.surface]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ position: "absolute", right: 0, width: PREVIEW_EDGE, height: "100%" }} />
        <LinearGradient colors={[clear, colors.surface]} style={{ position: "absolute", bottom: 0, width: "100%", height: largest.lineHeight }} />
      </View>
    </View>
    <View className="flex-row items-center justify-between gap-2">
      <Text className="text-caption text-fg-muted">{t("appearance.textSize.bodySize")} <Text className="font-semibold tabular-nums text-fg">{sizes[index].fontSize} px</Text></Text>
      <Text className="text-caption tabular-nums text-fg-muted">{layout ? t("appearance.textSize.lines", { count: layout.lines[index] }) : null}</Text>
    </View>
  </View>;
}

type RunProps = {
  text: string;
  offsets: number[];
  stride: number;
  sizes: PreviewSize[];
  progress: SharedValue<number>;
  fontScale: number;
};

const MovingRun = memo(function MovingRun({ text, offsets, stride, sizes, progress, fontScale }: RunProps) {
  const largest = sizes[sizes.length - 1];
  const position = (p: number, copy: number) => {
    "worklet";
    const { x, line } = previewPosition(offsets, stride, p, copy);
    const from = Math.min(Math.floor(p), sizes.length - 2);
    const a = sizes[from];
    const b = sizes[from + 1];
    const step = p - from;
    const scale = (a.fontSize + step * (b.fontSize - a.fontSize)) / largest.fontSize;
    const lineHeight = (a.lineHeight + step * (b.lineHeight - a.lineHeight)) * fontScale;
    return { transform: [{ translateX: x + PREVIEW_EDGE }, { translateY: line * lineHeight }, { scale }] };
  };
  // Reanimated subscribes to values captured by the style itself, not by a nested worklet.
  const outgoing = useAnimatedStyle(() => position(progress.get(), 0));
  const incoming = useAnimatedStyle(() => position(progress.get(), 1));
  const style = { ...largest, width: stride * 2, transformOrigin: "top left" };
  return <>
    <Animated.Text className="absolute left-0 top-0 text-fg" numberOfLines={1} style={[style, outgoing]}>{text}</Animated.Text>
    <Animated.Text className="absolute left-0 top-0 text-fg" numberOfLines={1} style={[style, incoming]}>{text}</Animated.Text>
  </>;
});
