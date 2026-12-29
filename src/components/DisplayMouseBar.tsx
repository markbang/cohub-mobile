import { useRef, type RefObject } from "react";
import { Pressable, Text, View } from "react-native";
import { useTranslation } from "@/src/i18n";
import { AppIcon } from "@/src/ui";
import type { DisplayControls } from "./RemoteDisplay";

const STEP = 12;

export function DisplayMouseBar({ controls }: { controls: RefObject<DisplayControls | null> }) {
  const { t } = useTranslation();
  const lastY = useRef(0);
  const button = (side: "primary" | "secondary", label: string) => <Pressable
    accessibilityRole="button"
    onPress={() => controls.current?.click(side)}
    className="min-h-11 flex-1 items-center justify-center rounded-sm bg-surface-raised active:bg-surface-pressed"
  ><Text className="text-subhead font-medium text-fg">{label}</Text></Pressable>;

  return <View className="flex-row gap-2">
    {button("primary", t("display.mouse.left"))}
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={t("display.mouse.wheel")}
      accessibilityHint={t("display.mouse.scroll")}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={({ nativeEvent }) => controls.current?.wheel(nativeEvent.actionName === "increment" ? 0.1 : -0.1)}
      onStartShouldSetResponder={() => true}
      onResponderGrant={({ nativeEvent }) => { lastY.current = nativeEvent.pageY; }}
      onResponderMove={({ nativeEvent }) => {
        const steps = Math.trunc((lastY.current - nativeEvent.pageY) / STEP);
        if (!steps) return;
        lastY.current -= steps * STEP;
        controls.current?.wheel(Math.max(-1, Math.min(1, steps / 20)));
      }}
      className="min-h-11 flex-1 flex-row items-center justify-center gap-1 rounded-sm bg-surface-raised"
    >
      <AppIcon name="chevrons-up-down" size={16} />
      <Text className="shrink text-subhead text-fg-muted">{t("display.mouse.wheel")}</Text>
    </View>
    {button("secondary", t("display.mouse.right"))}
  </View>;
}
