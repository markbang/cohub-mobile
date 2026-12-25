import { Image, Pressable, Text, View } from "react-native";
import { CopyCommandBlock } from "@/src/components/CopyCommandBlock";
import { useAppActions } from "@/src/data/context";
import type { Machine } from "@neta-art/cohub";
import { useMachineScreen } from "@/src/data/use-machine-screen";
import { useTranslation } from "@/src/i18n";
import { AppIcon, Loader, PrimaryButton } from "@/src/ui";
import { machineScreenErrorMessage, machineScreenOffersEnable } from "./screen-error";

/** A still preview of the machine's primary screen; tapping opens the full control screen. */
export function MachineScreenCard({ machine, onOpen }: { machine: Machine; onOpen: () => void }) {
  const { client } = useAppActions();
  const { t } = useTranslation();
  const screen = useMachineScreen({ client, machine, enabled: machine.online, idleIntervalMs: 4_000 });

  if (!screen.frame && screen.error) {
    const message = machineScreenErrorMessage(screen.error, t);
    return <View className="overflow-hidden rounded-md bg-surface">
      <View className="items-center gap-3 px-4 py-5">
        <AppIcon name="monitor" size={26} tone="muted" />
        <Text className="text-center text-subhead text-fg-muted">{message}</Text>
        {machineScreenOffersEnable(screen.error) ? <View className="w-full gap-1.5">
          <Text className="text-caption font-semibold text-fg-muted">{t("machines.display.enable")}</Text>
          <CopyCommandBlock command="cohub machine display enable" testID="machine-screen-enable-copy" />
        </View> : null}
        <PrimaryButton label={t("common.retry")} icon="refresh" variant="secondary" onPress={screen.retry} />
      </View>
    </View>;
  }

  return <Pressable
    accessibilityRole="button"
    accessibilityLabel={t("machines.screen.control")}
    onPress={onOpen}
    className="overflow-hidden rounded-md bg-surface active:bg-surface-pressed"
  >
    {/* design-system: the remote screen sits on black in every theme, as video does. */}
    <View className="w-full items-center justify-center" style={{ aspectRatio: 16 / 10, backgroundColor: "#000000" }}>
      {screen.frame
        ? <Image source={{ uri: screen.frame.uri }} resizeMode="contain" fadeDuration={0} className="absolute inset-0 h-full w-full" />
        : <Loader accessibilityLabel={t("machines.screen.connecting")} />}
      {screen.error && screen.frame ? <View pointerEvents="none" className="absolute inset-x-3 bottom-3 rounded-sm bg-surface px-3 py-1.5">
        <Text numberOfLines={2} className="text-caption text-fg-muted">{machineScreenErrorMessage(screen.error, t)}</Text>
      </View> : null}
    </View>
    <View className="min-h-12 flex-row items-center gap-2 px-3 py-2">
      <AppIcon name="maximize" size={18} tone="accent" />
      <Text className="min-w-0 flex-1 text-body font-medium text-fg">{t("machines.screen.control")}</Text>
      <AppIcon name="chevron-right" size={16} tone="faint" />
    </View>
  </Pressable>;
}
