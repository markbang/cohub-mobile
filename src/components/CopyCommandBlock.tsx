import * as Clipboard from "expo-clipboard";
import { Text, View } from "react-native";
import { useToast } from "@/src/components/Toast";
import { useTranslation } from "@/src/i18n";
import { IconButton } from "@/src/ui";

const MONO = { fontFamily: "SpaceMono" } as const;

/** A command shown in the bundled monospace face with one tap to copy it. */
export function CopyCommandBlock({ command, copyLabel, testID }: { command: string; copyLabel?: string; testID?: string }) {
  const { t } = useTranslation();
  const toast = useToast();
  const copy = () => {
    void Clipboard.setStringAsync(command).then(
      () => toast({ title: t("machines.copied"), tone: "success" }),
      () => toast({ title: t("machines.copyFailed"), tone: "danger" }),
    );
  };
  return <View className="flex-row items-center gap-2 rounded-sm bg-surface-raised pl-3 pr-1">
    <Text selectable className="min-w-0 flex-1 py-2 text-code text-fg-secondary" style={MONO}>{command}</Text>
    <IconButton name="copy" label={copyLabel ?? t("machines.copyCommand")} size={36} onPress={copy} testID={testID} />
  </View>;
}
