import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { GroupTile } from "@/src/components/GroupRow";
import { ConfirmSheet } from "@/src/components/SystemDialogs";
import { useAppActions } from "@/src/data/context";
import { isOwnedMachine, machineUserLabel, type AnyMachine } from "@/src/data/machines";
import type { MachineSpace } from "@neta-art/cohub";
import { useMachinesCache } from "@/src/data/use-machines";
import { useTranslation, type Translate } from "@/src/i18n";
import { AppIcon, IconButton, StatusPill } from "@/src/ui";
import { MachineServeFolderSheet } from "./MachineServeFolderSheet";

function spaceStatus(space: MachineSpace, t: Translate) {
  if (space.status === "serving") return { label: t("machines.spaces.serving"), tone: "success" as const };
  if (space.status === "error") return { label: t("machines.spaces.error"), tone: "warning" as const };
  return { label: t("runtime.offline"), tone: "neutral" as const };
}

/** Spaces the machine serves, with the owner able to stop any and a grantee their own. */
export function MachineSpaces({ machine }: { machine: AnyMachine }) {
  const router = useRouter();
  const { client, userUuid } = useAppActions();
  const { t } = useTranslation();
  const cache = useMachinesCache();
  const owned = isOwnedMachine(machine);
  const [stopping, setStopping] = useState<MachineSpace | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [serving, setServing] = useState(false);

  const stop = async () => {
    if (!client || !stopping || busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await client.machines.unserve(machine.name, stopping.id);
      cache.update(result);
      setStopping(null);
    } catch (caught) {
      setError(caught instanceof Error && caught.message ? caught.message : t("machines.spaces.stopFailed"));
    } finally {
      setBusy(false);
    }
  };

  return <>
    {machine.spaces.length === 0
      ? <Text className="text-subhead text-fg-muted">{t(machine.online ? "machines.spaces.empty" : "machines.spaces.emptyOffline")}</Text>
      : <View className="overflow-hidden rounded-md bg-surface">
      {machine.spaces.map((space, index) => {
        const status = spaceStatus(space, t);
        const mine = space.owner.id === userUuid;
        const canStop = owned || mine;
        const subtitle = space.status === "error"
          ? [status.label, space.error].filter(Boolean).join(" · ")
          : [space.root, mine ? null : t("machines.spaces.by", { user: machineUserLabel(space.owner) })].filter(Boolean).join(" · ");
        const content = <>
          <GroupTile icon="layers" />
          <View className="min-w-0 flex-1 gap-0.5">
            <Text numberOfLines={1} className="text-body text-fg">{space.name}</Text>
            <Text numberOfLines={1} ellipsizeMode="middle" className={`text-caption ${space.status === "error" ? "text-danger" : "text-fg-muted"}`}>{subtitle}</Text>
          </View>
        </>;
        return <View key={space.id}>
          <View className="min-h-13 flex-row items-center gap-3 bg-surface px-4 py-2">
            {mine
              ? <Pressable accessibilityRole="button" accessibilityLabel={`${space.name}, ${status.label}`} onPress={() => router.push({ pathname: "/space/[spaceId]", params: { spaceId: space.id } })} className="min-h-11 min-w-0 flex-1 flex-row items-center gap-3 active:opacity-70">
                {content}
                <AppIcon name="chevron-right" size={16} tone="faint" />
              </Pressable>
              : <View className="min-w-0 flex-1 flex-row items-center gap-3">{content}</View>}
            <StatusPill label={status.label} tone={status.tone} />
            {canStop ? <IconButton name="stop" label={t("machines.spaces.stop")} size={36} onPress={() => { setError(null); setStopping(space); }} /> : null}
          </View>
          {index < machine.spaces.length - 1 ? <View className="bg-border" style={{ height: StyleSheet.hairlineWidth, marginLeft: 58 }} /> : null}
        </View>;
      })}
    </View>}
    {machine.online ? <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("machines.serve")}
      onPress={() => setServing(true)}
      className="mt-2 min-h-12 flex-row items-center gap-2 rounded-md bg-surface px-3 active:bg-surface-pressed"
    >
      <AppIcon name="plus" size={16} tone="accent" />
      <Text className="text-body font-medium text-accent">{t("machines.serve")}</Text>
    </Pressable> : null}
    {serving ? <MachineServeFolderSheet
      machine={machine}
      onClose={() => setServing(false)}
      onServed={(spaceId) => router.push({ pathname: "/space/[spaceId]", params: { spaceId } })}
    /> : null}
    <ConfirmSheet
      visible={Boolean(stopping)}
      title={t("machines.spaces.stopConfirm", { name: stopping?.name ?? "" })}
      message={t("machines.spaces.stopConfirmBody")}
      confirmLabel={t("machines.spaces.stop")}
      busy={busy}
      error={error}
      onConfirm={() => void stop()}
      onClose={() => { if (!busy) { setStopping(null); setError(null); } }}
      testID="machine-space-stop-confirm"
    />
  </>;
}
