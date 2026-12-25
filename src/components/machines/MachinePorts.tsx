import type { MachinePort } from "@neta-art/cohub";
import * as Clipboard from "expo-clipboard";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { ConfirmSheet } from "@/src/components/SystemDialogs";
import { useToast } from "@/src/components/Toast";
import { useAppActions } from "@/src/data/context";
import { parseMachinePort } from "@/src/data/machines";
import { machinePortsKey, useMachinePorts } from "@/src/data/use-machines";
import { useTranslation } from "@/src/i18n";
import { openWebLink } from "@/src/platform/browser";
import { useAppTheme } from "@/src/theme";
import { AppIcon, IconButton, Loader, PrimaryButton } from "@/src/ui";

const MONO = { fontFamily: "SpaceMono" } as const;

function hostOf(url: string) {
  return url.replace(/^https?:\/\//i, "").replace(/[/?#].*$/, "");
}

/** Public ports the owner has opened on the machine; anyone with the address can reach them. */
export function MachinePorts({ machineName }: { machineName: string }) {
  const { client } = useAppActions();
  const { t } = useTranslation();
  const theme = useAppTheme();
  const toast = useToast();
  const queryClient = useQueryClient();
  const query = useMachinePorts(machineName, true);
  const [draft, setDraft] = useState("");
  const [changing, setChanging] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<MachinePort | null>(null);
  const [removeBusy, setRemoveBusy] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);

  const update = (ports: MachinePort[]) => {
    queryClient.setQueryData(machinePortsKey(machineName), { ports });
  };

  const allow = async (port: number) => {
    if (!client || changing !== null) return;
    setChanging(port);
    setError(null);
    try {
      const result = await client.machines.allowPort(machineName, port);
      update(result.ports);
      setDraft("");
    } catch (caught) {
      setError(caught instanceof Error && caught.message ? caught.message : t("machines.ports.changeFailed"));
    } finally {
      setChanging(null);
    }
  };

  const disallow = async () => {
    if (!client || !removing || removeBusy) return;
    setRemoveBusy(true);
    setRemoveError(null);
    try {
      const result = await client.machines.disallowPort(machineName, removing.port);
      update(result.ports);
      setRemoving(null);
    } catch (caught) {
      setRemoveError(caught instanceof Error && caught.message ? caught.message : t("machines.ports.changeFailed"));
    } finally {
      setRemoveBusy(false);
    }
  };

  const submit = () => {
    const port = parseMachinePort(draft);
    if (port === null) {
      setError(t("machines.ports.invalid"));
      return;
    }
    void allow(port);
  };

  const copy = (url: string) => {
    void Clipboard.setStringAsync(url).then(
      () => toast({ title: t("machines.copied"), tone: "success" }),
      () => toast({ title: t("machines.copyFailed"), tone: "danger" }),
    );
  };

  const open = (url: string) => {
    void openWebLink(url).catch(() => toast({ title: t("machines.ports.openFailed"), tone: "danger" }));
  };

  const ports = query.data?.ports ?? [];
  return <View className="gap-3">
    <View className="gap-2">
      <View className="flex-row items-center gap-2">
        <View className="min-h-12 min-w-0 flex-1 flex-row items-center rounded-sm bg-surface-raised pl-3 pr-2">
          <Text aria-hidden className="text-code text-fg-faint" style={MONO}>localhost:</Text>
          <TextInput
            value={draft}
            onChangeText={(next) => { setDraft(next); setError(null); }}
            keyboardType="number-pad"
            inputMode="numeric"
            returnKeyType="done"
            onSubmitEditing={submit}
            placeholder="5173"
            placeholderTextColor={theme.colors.textFaint}
            accessibilityLabel={t("machines.ports.label")}
            className="min-h-12 min-w-0 flex-1 py-2 pl-1 text-code text-fg"
            style={MONO}
          />
        </View>
        <PrimaryButton
          label={t("machines.ports.add")}
          loading={changing !== null}
          disabled={!draft.trim() || changing !== null || !client}
          onPress={submit}
        />
      </View>
      <Text className="text-caption text-fg-muted">{t("machines.ports.hint")}</Text>
      {error ? <Text selectable accessibilityRole="alert" className="text-caption text-danger">{error}</Text> : null}
    </View>

    {query.isPending ? <View className="items-center py-4"><Loader accessibilityLabel={t("common.loading")} /></View>
      : query.isError && !query.data ? <View className="gap-2 py-2">
        <Text accessibilityRole="alert" className="text-subhead text-danger">{query.error instanceof Error && query.error.message ? query.error.message : t("machines.ports.failed")}</Text>
        <PrimaryButton label={t("common.retry")} icon="refresh" variant="secondary" onPress={() => void query.refetch()} />
      </View>
      : ports.length === 0 ? <Text className="text-subhead text-fg-muted">{t("machines.ports.empty")}</Text>
      : <View className="overflow-hidden rounded-md bg-surface">
        {ports.map((link, index) => <View key={link.port}>
          <View className="min-h-13 flex-row items-center gap-2 bg-surface py-2 pl-4 pr-2">
            <Text className="w-12 text-code tabular-nums text-fg" style={MONO}>{link.port}</Text>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={t("machines.ports.open", { port: String(link.port) })}
              onPress={() => open(link.url)}
              className="min-h-11 min-w-0 flex-1 flex-row items-center gap-1 active:opacity-60"
            >
              <Text numberOfLines={1} className="min-w-0 flex-1 text-subhead text-accent">{hostOf(link.url)}</Text>
              <AppIcon name="external-link" size={14} tone="muted" />
            </Pressable>
            <IconButton name="copy" label={t("machines.ports.copy")} size={36} onPress={() => copy(link.url)} />
            <IconButton name="x" label={t("machines.ports.remove", { port: String(link.port) })} tone="danger" size={36} onPress={() => { setRemoveError(null); setRemoving(link); }} />
          </View>
          {index < ports.length - 1 ? <View className="bg-border" style={{ height: StyleSheet.hairlineWidth, marginLeft: 16 }} /> : null}
        </View>)}
      </View>}

    <ConfirmSheet
      visible={Boolean(removing)}
      title={t("machines.ports.removeConfirm", { port: String(removing?.port ?? "") })}
      message={t("machines.ports.removeConfirmBody")}
      confirmLabel={t("machines.ports.remove", { port: String(removing?.port ?? "") })}
      busy={removeBusy}
      error={removeError}
      onConfirm={() => void disallow()}
      onClose={() => { if (!removeBusy) { setRemoving(null); setRemoveError(null); } }}
      testID="machine-port-remove-confirm"
    />
  </View>;
}
