import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { AdaptiveSheet } from "@/src/components/AdaptiveSheet";
import { useAppActions } from "@/src/data/context";
import { isMachineRootPath, isOwnedMachine, machineFolderName, type AnyMachine } from "@/src/data/machines";
import { useMachineFolders, useMachinesCache } from "@/src/data/use-machines";
import { useTranslation } from "@/src/i18n";
import { useAppTheme } from "@/src/theme";
import { AppIcon, FIELD_INPUT_CLASS, IconButton, Loader, PrimaryButton } from "@/src/ui";

const MONO = { fontFamily: "SpaceMono" } as const;

/** Picks a folder the machine allows and creates a local Space served from it in one request. */
export function MachineServeFolderSheet({ machine, onClose, onServed }: {
  machine: AnyMachine;
  onClose: () => void;
  onServed: (spaceId: string) => void;
}) {
  const { client, upsertSpace } = useAppActions();
  const { t } = useTranslation();
  const theme = useAppTheme();
  const cache = useMachinesCache();
  const owned = isOwnedMachine(machine);
  const folders = useMachineFolders(machine.name, owned);
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const current = folders.trail.at(-1) ?? null;
  const defaultName = current ? machineFolderName(current) : "";
  const name = nameDraft ?? defaultName;

  const navigate = (next: string[]) => {
    setNameDraft(null);
    setError(null);
    folders.open(next);
  };

  const served = current ? machine.spaces.find((space) => space.root === current) : undefined;
  const wholeDrive = current ? isMachineRootPath(current) : false;
  const valid = Boolean(current) && !wholeDrive && !served && name.trim().length > 0;

  const serve = async () => {
    if (!client || !current || !valid || busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await client.spaces.create({
        name: name.trim(),
        source: "mobile",
        config: { sandbox: { provider: "local" } },
        machine: { name: machine.name, root: current },
      });
      upsertSpace(result.space);
      await cache.refresh();
      onServed(result.space.id);
      onClose();
    } catch (caught) {
      setError(caught instanceof Error && caught.message ? caught.message : t("machines.folders.createFailed"));
    } finally {
      setBusy(false);
    }
  };

  const listing = folders.listing;
  const listingError = folders.loading ? null : folders.error;
  return <AdaptiveSheet
    visible
    title={t("machines.serve")}
    onClose={() => { if (!busy) onClose(); }}
    dismissible={!busy}
    confirm={{ label: t("machines.folders.serve"), loading: busy, disabled: !valid || busy || !client, onPress: () => void serve() }}
    testID="machine-serve-folder-sheet"
  >
    <View className="gap-3">
      <View className="flex-row items-center gap-1 rounded-sm bg-surface-raised px-1 py-1">
        {folders.trail.length > 0
          ? <IconButton name="arrow-up" label={t("machines.folders.up")} size={36} disabled={folders.loading || busy} onPress={() => navigate(folders.trail.slice(0, -1))} />
          : null}
        <Text numberOfLines={1} ellipsizeMode="middle" className="min-w-0 flex-1 px-1 text-caption text-fg-muted" style={MONO}>
          {current ?? (owned ? machine.name : t("machines.folders.allowed"))}
        </Text>
        {folders.loading ? <Loader accessibilityLabel={t("common.loading")} /> : null}
      </View>

      <View className="overflow-hidden rounded-md bg-surface">
        {listingError ? <View className="gap-2 p-3">
          <Text accessibilityRole="alert" className="text-subhead text-danger">{listingError || t("machines.folders.failed")}</Text>
          <PrimaryButton label={t("common.retry")} icon="refresh" variant="secondary" onPress={folders.retry} />
        </View>
          : !listing ? <View className="items-center py-5"><Loader accessibilityLabel={t("common.loading")} /></View>
            : listing.folders.length === 0 ? <View className="p-3">
              <Text className="text-subhead text-fg-muted">{folders.trail.length === 0 ? (owned ? t("machines.folders.outdated") : t("machines.folders.none")) : t("machines.folders.empty")}</Text>
            </View>
              : listing.folders.map((folder, index) => <View key={folder.path}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={folder.path || folder.name}
                  disabled={folders.loading || busy}
                  onPress={() => navigate([...folders.trail, folder.path])}
                  className="min-h-12 flex-row items-center gap-2 bg-surface px-3 py-2 active:bg-surface-pressed disabled:opacity-55"
                >
                  <AppIcon name="folder" size={18} tone="muted" />
                  <View className="min-w-0 flex-1">
                    <Text numberOfLines={1} className="text-body text-fg">{folder.name}</Text>
                    {folder.path && folder.path !== folder.name ? <Text numberOfLines={1} ellipsizeMode="middle" className="text-caption text-fg-muted" style={MONO}>{folder.path}</Text> : null}
                  </View>
                  <AppIcon name="chevron-right" size={16} tone="faint" />
                </Pressable>
                {index < listing.folders.length - 1 ? <View className="ml-10 bg-border" style={{ height: StyleSheet.hairlineWidth }} /> : null}
              </View>)}
      </View>

      <View className="gap-1.5">
        <Text className="text-caption font-semibold text-fg-muted">{t("machines.folders.name")}</Text>
        <TextInput
          value={name}
          onChangeText={(next) => { setNameDraft(next); setError(null); }}
          editable={Boolean(current) && !busy}
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={120}
          returnKeyType="done"
          onSubmitEditing={() => void serve()}
          placeholder={defaultName}
          placeholderTextColor={theme.colors.textFaint}
          accessibilityLabel={t("machines.folders.name")}
          className={FIELD_INPUT_CLASS}
        />
        <Text className="text-caption text-fg-muted">
          {served
            ? t("machines.folders.already", { name: served.name })
            : wholeDrive
              ? t("machines.folders.wholeDrive")
              : t("machines.folders.choose")}
        </Text>
      </View>
      {error ? <Text selectable accessibilityRole="alert" className="text-caption text-danger">{error}</Text> : null}
    </View>
  </AdaptiveSheet>;
}
