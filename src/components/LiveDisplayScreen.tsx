import type { DisplayInfo, DisplayInputEvent } from "@neta-art/cohub";
import * as Clipboard from "expo-clipboard";
import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CopyCommandBlock } from "@/src/components/CopyCommandBlock";
import { DisplayTextEntry } from "@/src/components/DisplayTextEntry";
import { RemoteDisplay } from "@/src/components/RemoteDisplay";
import { useToast } from "@/src/components/Toast";
import { typedEvents, withModifiers, type DisplayModifier } from "@/src/data/display-control";
import type { DisplayTouchMode } from "@/src/data/display-touch";
import type { DisplayFailure } from "@/src/data/live-display";
import { useLiveDisplay, type DisplayTarget } from "@/src/data/use-live-display";
import { useTranslation, type Translate, type TranslationKey } from "@/src/i18n";
import { haptics } from "@/src/platform/haptics";
import { IconButton, LoadingState, PrimaryButton, Screen, Segmented, TopBar } from "@/src/ui";

const INPUT_ERROR_COOLDOWN_MS = 5_000;

const MODIFIER_LABELS: Record<"macos" | "windows" | "other", Record<DisplayModifier, string>> = {
  macos: { Meta: "⌘", Control: "⌃", Alt: "⌥", Shift: "⇧" },
  windows: { Control: "Ctrl", Alt: "Alt", Meta: "Win", Shift: "Shift" },
  other: { Control: "Ctrl", Alt: "Alt", Meta: "Super", Shift: "Shift" },
};

const KEYS: readonly { key: string; label: string; a11y?: TranslationKey }[] = [
  { key: "Escape", label: "Esc" },
  { key: "Tab", label: "Tab" },
  { key: "Backspace", label: "⌫", a11y: "display.key.backspace" },
  { key: "Enter", label: "⏎", a11y: "display.key.enter" },
  { key: "ArrowLeft", label: "←", a11y: "display.key.left" },
  { key: "ArrowUp", label: "↑", a11y: "display.key.up" },
  { key: "ArrowDown", label: "↓", a11y: "display.key.down" },
  { key: "ArrowRight", label: "→", a11y: "display.key.right" },
  { key: "Home", label: "Home" },
  { key: "End", label: "End" },
  { key: "PageUp", label: "PgUp" },
  { key: "PageDown", label: "PgDn" },
  { key: "Delete", label: "Del" },
  ...Array.from({ length: 12 }, (_, index) => ({ key: `F${index + 1}`, label: `F${index + 1}` })),
];

export function LiveDisplayScreen({ title, target }: { title: string; target: DisplayTarget }) {
  const router = useRouter();
  const { t } = useTranslation();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<DisplayTouchMode>("touch");
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [modifiers, setModifiers] = useState<DisplayModifier[]>([]);
  const [zoomed, setZoomed] = useState(false);
  const [interacted, setInteracted] = useState(false);
  const controls = useRef<{ reset: () => void } | null>(null);

  const lastInputError = useRef(0);
  const live = useLiveDisplay(target, () => {
    const now = Date.now();
    if (now - lastInputError.current < INPUT_ERROR_COOLDOWN_MS) return;
    lastInputError.current = now;
    toast({ title: t("display.inputFailed"), tone: "danger" });
  });
  const { stream, display, size, stats, error } = live;
  const controllable = !!size && !!display?.input && !display.needs?.includes("accessibility") && (target.kind === "machine" || target.control);
  const send = (events: DisplayInputEvent[]) => {
    setInteracted(true);
    live.send(events);
  };

  const pressKey = (key: string) => {
    haptics.selection();
    send(withModifiers(modifiers, [{ type: "key", action: "press", key }]));
    setModifiers([]);
  };
  const typeText = (text: string) => {
    if (!text) return;
    send(typedEvents(text, modifiers));
    setModifiers([]);
  };
  const paste = async () => {
    const text = await Clipboard.getStringAsync().catch(() => "");
    if (!text) {
      toast({ title: t("display.pasteEmpty") });
      return;
    }
    send(typedEvents(text, []));
  };
  const toggleModifier = (key: DisplayModifier) => {
    haptics.selection();
    setModifiers((current) => current.includes(key) ? current.filter((item) => item !== key) : [...current, key]);
  };

  const subtitle = stats ? t("display.stats", { fps: stats.fps.toFixed(stats.fps < 10 ? 1 : 0), ms: String(stats.ms) }) : size ? t("display.live") : undefined;
  const notice = display ? displayNotice(display, t) : null;
  const platformLabels = MODIFIER_LABELS[display?.platform === "macos" || display?.platform === "windows" ? display.platform : "other"];
  const modifierOrder: DisplayModifier[] = display?.platform === "macos" ? ["Meta", "Control", "Alt", "Shift"] : ["Control", "Alt", "Meta", "Shift"];

  const hint = !interacted && controllable && !keyboardOpen ? t(mode === "touch" ? "display.hint.touch" : "display.hint.trackpad") : null;

  return <Screen keyboard>
    <TopBar
      title={title}
      subtitle={subtitle}
      onBack={() => router.back()}
      actions={<IconButton name="zoom-out" label={t("display.fit")} disabled={!zoomed || !size} onPress={() => controls.current?.reset()} />}
    />
    {notice ? <Text className="px-4 py-2 text-caption text-fg-muted">{notice}</Text> : null}
    <View className="flex-1">
      {stream ? <RemoteDisplay
        key={stream.id}
        stream={stream}
        onSize={(width, height) => live.rendered(stream, width, height)}
        width={size?.width ?? display?.width ?? 0}
        height={size?.height ?? display?.height ?? 0}
        mode={mode}
        controllable={controllable}
        fineScroll={display?.platform === "macos"}
        modifiers={modifiers}
        onModifiersUsed={() => setModifiers([])}
        send={send}
        accessibilityLabel={t("display.surface")}
        onZoomChange={setZoomed}
        controlsRef={controls}
      /> : null}
      {hint ? <View pointerEvents="none" className="absolute inset-x-3 top-3 items-center">
        <View className="rounded-full bg-surface px-3 py-1.5"><Text className="text-caption text-fg-muted">{hint}</Text></View>
      </View> : null}
      {error ? <View className="flex-1 items-center justify-center gap-4 p-6">
        <Text selectable className="text-center text-body text-fg-muted">{errorText(error, target.kind === "machine", t)}</Text>
        {target.kind === "machine" && error.code === "off" ? <View className="w-full gap-1.5">
          <Text className="text-caption font-semibold text-fg-muted">{t("machines.display.enable")}</Text>
          <CopyCommandBlock command="cohub machine display enable" testID="machine-screen-enable-copy" />
        </View> : null}
        {error.code !== "native_required" && error.code !== "forbidden" ? <PrimaryButton label={t("common.retry")} icon="refresh" variant="secondary" onPress={live.retry} /> : null}
      </View> : !size ? <View className="absolute inset-0 bg-background"><LoadingState label={t("display.connecting")} /></View> : null}
    </View>
    {keyboardOpen && controllable ? <View className="border-t border-border bg-background">
      <ScrollView horizontal keyboardShouldPersistTaps="always" showsHorizontalScrollIndicator={false} contentContainerClassName="gap-1.5 px-3 py-2">
        {modifierOrder.map((key) => <KeyChip key={key} label={platformLabels[key]} accessibilityLabel={key} active={modifiers.includes(key)} onPress={() => toggleModifier(key)} />)}
        <View className="w-px self-stretch bg-border mx-1" />
        {KEYS.map((item) => <KeyChip key={item.key} label={item.label} accessibilityLabel={item.a11y ? t(item.a11y) : item.label} onPress={() => pressKey(item.key)} />)}
      </ScrollView>
      <DisplayTextEntry placeholder={t("display.typePlaceholder")} sendLabel={t("display.typeSend")} onText={typeText} onKey={pressKey} />
    </View> : null}
    <View className="flex-row items-center gap-2 border-t border-border bg-background px-3 pt-2" style={{ paddingBottom: keyboardOpen && controllable ? 8 : Math.max(insets.bottom, 8) }}>
      <Segmented<DisplayTouchMode>
        className="flex-1"
        value={mode}
        onChange={setMode}
        disabled={!controllable}
        options={[{ value: "touch", label: t("display.mode.touch") }, { value: "trackpad", label: t("display.mode.trackpad") }]}
      />
      <IconButton name="copy" label={t("display.paste")} disabled={!controllable} onPress={() => void paste()} />
      <IconButton name="type" label={t("display.keyboard")} tone={keyboardOpen ? "active" : "default"} disabled={!controllable} onPress={() => { setInteracted(true); setKeyboardOpen((open) => !open); }} />
    </View>
  </Screen>;
}

function displayNotice(display: DisplayInfo, t: Translate): string | null {
  if (display.needs?.includes("screenRecording")) return t("display.needs.screenRecording");
  if (display.needs?.includes("accessibility")) return t("display.needs.accessibility");
  if (!display.input) return t("display.viewOnly");
  if (display.handover && !display.held) return t("display.handover", { reason: display.handover.reason });
  if (display.activity) return display.activity.label ? t("display.activityLabel", { label: display.activity.label }) : t("display.activity");
  return null;
}

function errorText(error: DisplayFailure, machine: boolean, t: Translate): string {
  switch (error.code) {
    case "off": return t("machines.screen.off");
    case "busy": return t("machines.screen.busy");
    case "offline": return t("machines.screen.offline");
    case "sandbox_offline": return t("display.offline");
    case "display_not_found": return t(machine ? "machines.screen.unavailable" : "display.gone");
    case "native_required": return t("display.nativeRequired");
    case "unsupported":
    case "display_unsupported": return t("display.unsupported");
    case "unavailable":
    case "display_unavailable": return t(machine ? "machines.screen.unavailable" : "display.unavailable");
    case "forbidden": return t("display.forbidden");
    default: return error.message || t("display.failed");
  }
}

function KeyChip({ label, accessibilityLabel, active = false, onPress }: { label: string; accessibilityLabel: string; active?: boolean; onPress: () => void }) {
  return <Pressable
    accessibilityRole="button"
    accessibilityLabel={accessibilityLabel}
    accessibilityState={{ selected: active }}
    onPress={onPress}
    className={`min-h-9 min-w-10 items-center justify-center rounded-sm px-2.5 ${active ? "bg-accent-soft" : "bg-surface-raised active:bg-surface-pressed"}`}
    style={{ borderCurve: "continuous" }}
  >
    <Text className={`text-subhead font-medium ${active ? "text-accent" : "text-fg"}`}>{label}</Text>
  </Pressable>;
}
