import { useLocalSearchParams, useRouter } from "expo-router";
import { Text, View } from "react-native";
import { LiveDisplayScreen } from "@/src/components/LiveDisplayScreen";
import { isOwnedMachine } from "@/src/data/machines";
import { useMachine } from "@/src/data/use-machines";
import { useTranslation } from "@/src/i18n";
import { LoadingState, PrimaryButton, Screen, TopBar } from "@/src/ui";

export default function MachineScreenRoute() {
  const router = useRouter();
  const { machineId } = useLocalSearchParams<{ machineId: string }>();
  const { t } = useTranslation();
  const { query, machine } = useMachine(machineId);
  if (machine?.online && isOwnedMachine(machine)) {
    return <LiveDisplayScreen key={machine.id} title={machine.name} target={{ kind: "machine", id: machine.id, name: machine.name }} />;
  }
  const message = !machine ? query.error?.message || t("machines.gone")
    : isOwnedMachine(machine) ? t("machines.screen.offline") : t("machines.screen.forbidden");
  return <Screen>
    <TopBar title={machine?.name ?? t("machines.screen.title")} onBack={() => router.back()} />
    {query.isPending ? <LoadingState label={t("common.loading")} /> : <View className="flex-1 items-center justify-center gap-4 p-6">
      <Text selectable className="text-center text-body text-fg-muted">{message}</Text>
      {query.isError || (machine && isOwnedMachine(machine)) ? <PrimaryButton label={t("common.retry")} icon="refresh" variant="secondary" onPress={() => void query.refetch()} /> : null}
    </View>}
  </Screen>;
}
