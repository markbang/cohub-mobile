import { useLocalSearchParams, useRouter } from "expo-router";
import { Text, View } from "react-native";
import { LiveDisplayScreen } from "@/src/components/LiveDisplayScreen";
import { useAppActions } from "@/src/data/context";
import { useScreenQuery } from "@/src/data/query";
import { useTranslation } from "@/src/i18n";
import { LoadingState, PrimaryButton, Screen, TopBar } from "@/src/ui";

export default function DisplayScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { client } = useAppActions();
  const { spaceId, displayId } = useLocalSearchParams<{ spaceId: string; displayId: string }>();
  const query = useScreenQuery({
    queryKey: [`space:${spaceId}:displays`],
    queryFn: () => client!.space(spaceId).displays.list(),
    enabled: Boolean(client && spaceId),
    intervalMs: 10_000,
  });
  const display = query.data?.displays.find((item) => item.id === displayId);
  const title = display ? display.kind === "agent" ? t("display.agentScreen") : display.name || display.id : t("display.title");
  if (display?.stream && !display.needs?.includes("screenRecording")) {
    const control = display.input && !display.needs?.includes("accessibility");
    return <LiveDisplayScreen key={`${spaceId}:${display.id}`} title={title} target={{ kind: "space", spaceId, id: display.id, control }} />;
  }
  const message = display?.needs?.includes("screenRecording") ? t("display.needs.screenRecording")
    : display ? t("display.unsupported") : query.error?.message || t("display.gone");
  return <Screen>
    <TopBar title={title} onBack={() => router.back()} />
    {query.isPending ? <LoadingState label={t("display.connecting")} /> : <View className="flex-1 items-center justify-center gap-4 p-6">
      <Text selectable className="text-center text-body text-fg-muted">{message}</Text>
      <PrimaryButton label={t("common.retry")} icon="refresh" variant="secondary" onPress={() => void query.refetch()} />
    </View>}
  </Screen>;
}
