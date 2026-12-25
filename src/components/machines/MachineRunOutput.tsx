import { useEffect, useRef } from "react";
import { ScrollView, Text, View } from "react-native";
import { useAppActions } from "@/src/data/context";
import { useMachineRunOutput, type MachineOutputError } from "@/src/data/use-machine-run-output";
import { useTranslation, type TranslationKey } from "@/src/i18n";
import { IconButton, Loader } from "@/src/ui";

const MONO = { fontFamily: "SpaceMono" } as const;

const ERROR_KEYS: Record<Exclude<MachineOutputError, null>, TranslationKey> = {
  offline: "machines.run.outputOffline",
  failed: "machines.run.outputFailed",
  partial: "machines.run.outputPartial",
  forbidden: "machines.run.outputForbidden",
};

/** Streams a machine run's output from the machine while its row is open. */
export function MachineRunOutput({ taskRunId }: { taskRunId: string }) {
  const { client } = useAppActions();
  const { t } = useTranslation();
  const { text, loading, error, retry } = useMachineRunOutput({ client, taskRunId });
  const scrollRef = useRef<ScrollView>(null);
  const pinned = useRef(true);

  useEffect(() => {
    if (pinned.current) scrollRef.current?.scrollToEnd({ animated: false });
  }, [text]);

  const message = error ? t(ERROR_KEYS[error]) : null;
  return <View className="gap-2">
    <View className="rounded-sm bg-surface-raised px-3 py-2">
      {loading && !text
        ? <View className="min-h-10 flex-row items-center gap-2">
          <Loader accessibilityLabel={t("common.loading")} />
          <Text className="text-caption text-fg-muted">{t("common.loading")}</Text>
        </View>
        : <ScrollView
          ref={scrollRef}
          nestedScrollEnabled
          style={{ maxHeight: 260 }}
          onContentSizeChange={() => { if (pinned.current) scrollRef.current?.scrollToEnd({ animated: false }); }}
          onScroll={(event) => {
            const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
            pinned.current = contentSize.height - contentOffset.y - layoutMeasurement.height < 32;
          }}
          scrollEventThrottle={100}
        >
          <Text selectable className="text-code text-fg-secondary" style={MONO}>{text || t("machines.run.emptyOutput")}</Text>
        </ScrollView>}
    </View>
    {message ? <View className="flex-row items-center gap-2">
      <Text className="min-w-0 flex-1 text-caption text-fg-muted">{message}</Text>
      <IconButton name="refresh" label={t("common.retry")} size={36} onPress={retry} />
    </View> : null}
  </View>;
}
