import type { Machine, MachineUser } from "@neta-art/cohub";
import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { AdaptiveSheet } from "@/src/components/AdaptiveSheet";
import { GroupRow } from "@/src/components/GroupRow";
import { useAppActions } from "@/src/data/context";
import { machineUserLabel } from "@/src/data/machines";
import { useMachinesCache } from "@/src/data/use-machines";
import { useTranslation } from "@/src/i18n";
import { useAppTheme } from "@/src/theme";
import { Avatar, FIELD_INPUT_CLASS, IconButton, Loader, PrimaryButton } from "@/src/ui";

/** Lets the owner share a machine by username and stop sharing with people already granted. */
export function MachineShareSheet({ machine, visible, onClose }: { machine: Machine; visible: boolean; onClose: () => void }) {
  const { client } = useAppActions();
  const { t } = useTranslation();
  const theme = useAppTheme();
  const cache = useMachinesCache();
  const [username, setUsername] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const handle = username.trim().replace(/^@/, "");

  const share = async () => {
    if (!client || !handle || busy) return;
    setBusy("share");
    setError(null);
    try {
      const result = await client.machines.share(machine.name, handle);
      cache.update(result);
      setUsername("");
    } catch (caught) {
      setError(caught instanceof Error && caught.message ? caught.message : t("machines.share.failed"));
    } finally {
      setBusy(null);
    }
  };

  const unshare = async (user: MachineUser) => {
    if (!client || busy) return;
    setBusy(user.id);
    setError(null);
    try {
      const result = await client.machines.unshare(machine.name, user.id);
      cache.update(result);
    } catch (caught) {
      setError(caught instanceof Error && caught.message ? caught.message : t("machines.unshareFailed"));
    } finally {
      setBusy(null);
    }
  };

  const close = () => {
    if (busy) return;
    setUsername("");
    setError(null);
    onClose();
  };

  return <AdaptiveSheet
    visible={visible}
    detent="fit"
    title={t("machines.share.title", { name: machine.name })}
    onClose={close}
    dismissible={!busy}
    testID="machine-share-sheet"
  >
    <View className="gap-3">
      <View className="gap-1.5">
        <Text className="text-caption font-semibold text-fg-muted">{t("machines.share.username")}</Text>
        <View className="flex-row items-center gap-2">
          <TextInput
            value={username}
            onChangeText={(next) => { setUsername(next); setError(null); }}
            editable={!busy}
            autoCapitalize="none"
            autoCorrect={false}
            spellCheck={false}
            returnKeyType="done"
            onSubmitEditing={() => void share()}
            placeholder={t("machines.share.placeholder")}
            placeholderTextColor={theme.colors.textFaint}
            accessibilityLabel={t("machines.share.username")}
            className={`min-w-0 flex-1 ${FIELD_INPUT_CLASS}`}
          />
          <PrimaryButton
            label={t("common.share")}
            loading={busy === "share"}
            disabled={!handle || Boolean(busy) || !client}
            onPress={() => void share()}
          />
        </View>
        <Text className="text-caption text-fg-muted">{t("machines.share.hint", { name: machine.name })}</Text>
      </View>
      {error ? <Text accessibilityRole="alert" className="text-caption text-danger">{error}</Text> : null}
      {machine.grants.length > 0 ? <View className="gap-1.5">
        <Text className="text-caption font-semibold text-fg-muted">{t("machines.share.grants")}</Text>
        <View className="overflow-hidden rounded-md bg-surface">
          {machine.grants.map((grant, index) => <GroupRow
            key={grant.user.id}
            leading={<Avatar name={grant.user.displayName || grant.user.username || "?"} uri={grant.user.avatarUrl} size={30} round />}
            title={machineUserLabel(grant.user)}
            subtitle={grant.user.username ? `@${grant.user.username}` : undefined}
            trailing={busy === grant.user.id
              ? <Loader accessibilityLabel={t("machines.unshare", { user: machineUserLabel(grant.user) })} />
              : <IconButton name="x" label={t("machines.unshare", { user: machineUserLabel(grant.user) })} size={36} disabled={Boolean(busy)} onPress={() => void unshare(grant.user)} />}
            last={index === machine.grants.length - 1}
          />)}
        </View>
      </View> : null}
    </View>
  </AdaptiveSheet>;
}
