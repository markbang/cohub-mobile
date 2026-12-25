import { useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MachineIcon } from "@/src/components/machines/MachineIcon";
import { MachinePairSheet } from "@/src/components/machines/MachinePairSheet";
import { isOwnedMachine, machinePlatformName, machineUserLabel, type AnyMachine } from "@/src/data/machines";
import { useMachines } from "@/src/data/use-machines";
import { useTranslation } from "@/src/i18n";
import { AppIcon, AppRefreshControl, EmptyState, IconButton, LoadingState, PrimaryButton, Screen, SectionHeader, TopBar } from "@/src/ui";
import { ListRow } from "@/src/ui/ListRow";

function MachineRow({ machine, onOpen }: { machine: AnyMachine; onOpen: () => void }) {
  const { t } = useTranslation();
  const owned = isOwnedMachine(machine);
  const parts: string[] = [];
  if (owned) {
    const platform = machinePlatformName(machine.os);
    if (platform) parts.push(platform);
    if (machine.hostname && machine.hostname !== machine.name) parts.push(machine.hostname);
  } else {
    parts.push(t("machines.sharedBy", { owner: machineUserLabel(machine.owner) }));
    const platform = machinePlatformName(machine.os);
    if (platform) parts.push(platform);
  }
  if (machine.spaces.length > 0) parts.push(t("machines.spaces.count", { count: String(machine.spaces.length) }));
  const status = t(machine.online ? "runtime.online" : "runtime.offline");
  return <ListRow
    leading={<MachineIcon online={machine.online} size={46} />}
    title={machine.name}
    meta={status}
    subtitle={parts.join(" · ") || undefined}
    accessory={<AppIcon name="chevron-right" size={16} tone="faint" />}
    onPress={onOpen}
    accessibilityLabel={[machine.name, status, ...parts].join(", ")}
  />;
}

export default function MachinesRoute() {
  const router = useRouter();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { data, isPending, isError, error, refetch } = useMachines();
  const [pairOpen, setPairOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const owned = data?.machines ?? [];
  const shared = data?.shared ?? [];
  const empty = Boolean(data) && owned.length === 0 && shared.length === 0;

  const refresh = async () => {
    setRefreshing(true);
    try {
      await refetch();
    } finally {
      setRefreshing(false);
    }
  };
  const open = (machine: AnyMachine) => router.push({ pathname: "/machines/[machineId]", params: { machineId: machine.id } });

  return <Screen>
    <TopBar
      title={t("machines.title")}
      onBack={() => router.back()}
      actions={<IconButton name="plus" label={t("machines.pair")} disabled={!data} onPress={() => setPairOpen(true)} />}
    />
    {!data && isPending ? <LoadingState label={t("common.loading")} />
      : !data && isError ? <View className="flex-1 items-center justify-center gap-4 p-6">
        <Text selectable className="text-center text-body text-fg-muted">{error instanceof Error && error.message ? error.message : t("machines.loadFailed")}</Text>
        <PrimaryButton label={t("common.retry")} icon="refresh" variant="secondary" onPress={() => void refetch()} />
      </View>
      : empty ? <View className="flex-1">
        <EmptyState
          icon="monitor"
          title={t("machines.empty.title")}
          description={t("machines.empty.description")}
          action={{ icon: "plus", label: t("machines.pair"), onPress: () => setPairOpen(true) }}
        />
      </View>
      : <ScrollView
        className="flex-1 bg-background"
        contentContainerStyle={{ paddingBottom: insets.bottom + 28 }}
        refreshControl={<AppRefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}
      >
        {isError ? <Text selectable className="px-4 pt-3 text-caption text-danger">{error instanceof Error && error.message ? error.message : t("machines.loadFailed")}</Text> : null}
        {owned.length > 0 ? <>
          <SectionHeader title={t("machines.owned")} />
          {owned.map((machine) => <MachineRow key={machine.id} machine={machine} onOpen={() => open(machine)} />)}
        </> : null}
        {shared.length > 0 ? <>
          <SectionHeader title={t("machines.shared")} />
          {shared.map((machine) => <MachineRow key={machine.id} machine={machine} onOpen={() => open(machine)} />)}
        </> : null}
      </ScrollView>}
    {pairOpen ? <MachinePairSheet
      onClose={() => setPairOpen(false)}
      onPaired={(machine) => open(machine)}
    /> : null}
  </Screen>;
}
