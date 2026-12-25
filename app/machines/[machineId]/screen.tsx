import type { DisplayInputEvent } from "@neta-art/cohub";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Keyboard, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CopyCommandBlock } from "@/src/components/CopyCommandBlock";
import { DisplayTextEntry } from "@/src/components/DisplayTextEntry";
import { RemoteDisplay } from "@/src/components/RemoteDisplay";
import { machineScreenErrorMessage, machineScreenOffersEnable } from "@/src/components/machines/screen-error";
import { useToast } from "@/src/components/Toast";
import { useAppActions } from "@/src/data/context";
import { typedEvents } from "@/src/data/display-control";
import type { DisplayTouchMode } from "@/src/data/display-touch";
import { isOwnedMachine } from "@/src/data/machines";
import { useMachineInput, useMachineScreen } from "@/src/data/use-machine-screen";
import { useMachine } from "@/src/data/use-machines";
import { useTranslation } from "@/src/i18n";
import { haptics } from "@/src/platform/haptics";
import { IconButton, LoadingState, PrimaryButton, Screen, Segmented, TopBar } from "@/src/ui";

const INPUT_ERROR_COOLDOWN_MS = 5_000;

export default function MachineScreenRoute() {
  const router = useRouter();
  const params = useLocalSearchParams<{ machineId?: string | string[] }>();
  const machineId = Array.isArray(params.machineId) ? params.machineId[0] : params.machineId;
  const { t } = useTranslation();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { client } = useAppActions();
  const { query, machine } = useMachine(machineId);
  const owned = machine ? isOwnedMachine(machine) : false;
  const online = machine?.online === true;
  const screen = useMachineScreen({ client, machine: machine && owned ? machine : null, enabled: owned && online });
  const { frame, error, loading, kick, noteInput, retry } = screen;

  const [mode, setMode] = useState<DisplayTouchMode>("touch");
  const [typeOpen, setTypeOpen] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [interacted, setInteracted] = useState(false);
  const controls = useRef<{ reset: () => void } | null>(null);
  const lastInputError = useRef(0);

  const onInputError = useCallback((cause: unknown) => {
    const now = Date.now();
    if (now - lastInputError.current < INPUT_ERROR_COOLDOWN_MS) return;
    lastInputError.current = now;
    toast({ title: t("display.inputFailed"), message: cause instanceof Error ? cause.message : undefined, tone: "danger" });
  }, [t, toast]);

  const sendInput = useMachineInput({
    client,
    machine: machine && owned ? { id: machine.id, name: machine.name } : null,
    onSent: kick,
    onError: onInputError,
  });

  const send = useCallback((events: DisplayInputEvent[]) => {
    if (events.length === 0) return;
    setInteracted(true);
    noteInput();
    if (events.some((event) => event.type === "pointer" && event.action === "down")) haptics.selection();
    sendInput(events);
  }, [noteInput, sendInput]);

  const sendText = (text: string) => {
    if (!text) return;
    setInteracted(true);
    noteInput();
    sendInput(typedEvents(text, []));
  };

  const title = machine?.name ?? t("machines.screen.title");
  const subtitle = !online
    ? t("machines.screen.offline")
    : error && !frame
      ? machineScreenErrorMessage(error, t)
      : t("machines.screen.snapshot");

  const content = (() => {
    if (!machine) {
      if (query.isPending || (query.isFetching && !query.data)) return <LoadingState label={t("common.loading")} />;
      if (query.isError && !query.data) return <View className="flex-1 items-center justify-center gap-4 p-6">
        <Text selectable className="text-center text-body text-fg-muted">{query.error instanceof Error && query.error.message ? query.error.message : t("machines.loadFailed")}</Text>
        <PrimaryButton label={t("common.retry")} icon="refresh" variant="secondary" onPress={() => void query.refetch()} />
      </View>;
      return <View className="flex-1 items-center justify-center p-6">
        <Text className="text-center text-body text-fg-muted">{t("machines.gone")}</Text>
        <PrimaryButton label={t("common.back")} icon="arrow-left" variant="secondary" onPress={() => router.back()} className="mt-4" />
      </View>;
    }
    if (!owned) return <View className="flex-1 items-center justify-center p-6">
      <Text className="text-center text-body text-fg-muted">{t("machines.screen.forbidden")}</Text>
    </View>;
    if (!online) return <View className="flex-1 items-center justify-center gap-4 p-6">
      <Text className="text-center text-body text-fg-muted">{t("machines.screen.offline")}</Text>
      <PrimaryButton label={t("common.retry")} icon="refresh" variant="secondary" onPress={() => void query.refetch()} />
    </View>;

    const hint = !interacted && frame && !error
      ? t(mode === "touch" ? "machines.screen.hint.touch" : "machines.screen.hint.trackpad")
      : null;
    return <>
      <View className="flex-1">
        <RemoteDisplay
          frame={frame}
          width={frame?.width ?? 1600}
          height={frame?.height ?? 1000}
          mode={mode}
          controllable
          fineScroll={false}
          modifiers={[]}
          onModifiersUsed={() => undefined}
          send={send}
          accessibilityLabel={t("machines.screen.title")}
          onZoomChange={setZoomed}
          controlsRef={controls}
        />
        {loading ? <View pointerEvents="none" className="absolute inset-0"><LoadingState label={t("machines.screen.connecting")} /></View> : null}
        {!loading && !frame && error ? <View className="absolute inset-0 items-center justify-center gap-3 bg-background p-6">
          <Text selectable className="text-center text-body text-fg-muted">{machineScreenErrorMessage(error, t)}</Text>
          {machineScreenOffersEnable(error) ? <View className="w-full gap-1.5">
            <Text className="text-caption font-semibold text-fg-muted">{t("machines.display.enable")}</Text>
            <CopyCommandBlock command="cohub machine display enable" testID="machine-screen-enable-copy" />
          </View> : null}
          <PrimaryButton label={t("common.retry")} icon="refresh" variant={machineScreenOffersEnable(error) ? "primary" : "secondary"} onPress={retry} />
        </View> : null}
        {frame && error ? <View pointerEvents="none" className="absolute inset-x-3 top-3 items-center">
          <View className="rounded-md bg-surface px-3 py-2">
            <Text numberOfLines={2} className="text-center text-caption text-fg-muted">{machineScreenErrorMessage(error, t)}</Text>
          </View>
        </View> : null}
        {hint ? <View pointerEvents="none" className="absolute inset-x-3 top-3 items-center">
          <View className="rounded-full bg-surface px-3 py-1.5">
            <Text className="text-caption text-fg-muted">{hint}</Text>
          </View>
        </View> : null}
      </View>
      {typeOpen ? <View className="border-t border-border bg-background">
        <DisplayTextEntry placeholder={t("display.typePlaceholder")} sendLabel={t("display.typeSend")} onText={sendText} />
      </View> : null}
      <View className="flex-row items-center gap-2 border-t border-border bg-background px-3 pt-2" style={{ paddingBottom: Math.max(insets.bottom, 8) }}>
        <Segmented<DisplayTouchMode>
          className="flex-1"
          value={mode}
          onChange={setMode}
          options={[{ value: "touch", label: t("display.mode.touch") }, { value: "trackpad", label: t("display.mode.trackpad") }]}
        />
        <IconButton name="type" label={t("display.keyboard")} tone={typeOpen ? "active" : "default"} onPress={() => { setInteracted(true); setTypeOpen((open) => !open); }} />
      </View>
    </>;
  })();

  return <Screen keyboard>
    <TopBar
      title={title}
      subtitle={subtitle}
      onBack={() => { Keyboard.dismiss(); router.back(); }}
      actions={<IconButton name="zoom-out" label={t("machines.screen.fit")} disabled={!zoomed} onPress={() => controls.current?.reset()} />}
    />
    {content}
  </Screen>;
}
