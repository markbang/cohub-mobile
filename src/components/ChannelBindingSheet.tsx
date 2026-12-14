import { connectionTitle, type Connection, type ConnectionChannel } from "@neta-art/cohub";
import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { AdaptiveSheet } from "@/src/components/AdaptiveSheet";
import { ConfirmSheet } from "@/src/components/SystemDialogs";
import { SettingsRow } from "@/src/components/SettingsRow";
import { useAppActions } from "@/src/data/context";
import { useChannelBinding } from "@/src/data/use-channel-binding";
import { useTranslation } from "@/src/i18n";
import { EmptyState, FIELD_INPUT_CLASS, LoadingState, PrimaryButton } from "@/src/ui";

export function ChannelBindingSheet({ channel, space, onClose, onChanged }: { channel: Connection; space?: ConnectionChannel; onClose: () => void; onChanged: () => void }) {
  const { client } = useAppActions();
  const { t } = useTranslation();
  const [repository, setRepository] = useState("");
  const github = channel.connector === "github";
  const valid = !github || /^[\w.-]+\/[\w.-]+$/.test(repository.trim());
  const { spaces, loading, saving, error, load, save } = useChannelBinding(client, channel, onChanged);
  // Unbinding is a yes-or-no confirmation; binding picks a Space from a list and stays a sheet.
  if (space) {
    return <ConfirmSheet
      visible
      title={t("settings.channels.unbind")}
      subtitle={`${connectionTitle(channel)} · ${space.spaceName}`}
      message={t("settings.channels.unbindConfirm")}
      confirmLabel={t("settings.channels.unbind")}
      confirmIcon="x"
      busy={saving}
      error={error}
      onConfirm={() => void save(space.spaceId)}
      onClose={onClose}
    />;
  }
  return <AdaptiveSheet
    visible
    title={t("settings.channels.bind")}
    subtitle={connectionTitle(channel)}
    onClose={onClose}
    dismissible={!saving}
  >
    {loading ? <LoadingState fill={false} /> : <View>
      {github ? <TextInput className={FIELD_INPUT_CLASS} placeholder="owner/repo" accessibilityLabel="GitHub owner/repo" autoCapitalize="none" autoCorrect={false} editable={!saving} value={repository} onChangeText={setRepository} /> : null}
      {spaces.map((space) => <SettingsRow key={space.id} icon="layers" title={space.name || space.id} disabled={saving || !valid} onPress={() => void save(space.id, github ? repository.trim() : undefined)} />)}
      {!spaces.length && !error ? <EmptyState icon="layers" title={t("settings.channels.noSpaces")} /> : null}
    </View>}
    {error ? <View className="gap-3">
      <Text accessibilityRole="alert" className="text-body text-danger">{error}</Text>
      <PrimaryButton label={t("common.retry")} icon="refresh" disabled={saving} onPress={() => void load()} />
    </View> : null}
  </AdaptiveSheet>;
}
