import { MACHINE_NAME_PATTERN, type Machine } from "@neta-art/cohub";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState } from "react";
import { ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AdaptiveSheet } from "@/src/components/AdaptiveSheet";
import { AnchoredActionMenu, type AnchoredMenuSection } from "@/src/components/AnchoredActionMenu";
import { AppRefreshControl } from "@/src/ui/AppRefreshControl";
import { ConfirmSheet } from "@/src/components/SystemDialogs";
import { MachineCommands } from "@/src/components/machines/MachineCommands";
import { MachineIcon } from "@/src/components/machines/MachineIcon";
import { MachinePorts } from "@/src/components/machines/MachinePorts";
import { MachineScreenCard } from "@/src/components/machines/MachineScreenCard";
import { MachineShareSheet } from "@/src/components/machines/MachineShareSheet";
import { MachineSpaces } from "@/src/components/machines/MachineSpaces";
import { NativeMenuButton, nativeMenus } from "@/src/components/NativeMenu";
import { useAppActions } from "@/src/data/context";
import { isOwnedMachine, machinePlatformName, machineUserLabel } from "@/src/data/machines";
import { useMachine, useMachinesCache } from "@/src/data/use-machines";
import { useTranslation } from "@/src/i18n";
import { MenuAnchor, MenuPresence } from "@/src/ui/MorphMenuSurface";
import { Avatar, EmptyState, FIELD_INPUT_CLASS, IconButton, LoadingState, PrimaryButton, Screen, Segmented, StatusPill, TopBar, type SegmentOption } from "@/src/ui";

type Tab = "spaces" | "commands" | "ports";

export default function MachineDetailRoute() {
  const router = useRouter();
  const params = useLocalSearchParams<{ machineId?: string | string[] }>();
  const machineId = Array.isArray(params.machineId) ? params.machineId[0] : params.machineId;
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { client } = useAppActions();
  const cache = useMachinesCache();
  const { query, machine } = useMachine(machineId);
  const [tab, setTab] = useState<Tab>("spaces");
  const [refreshing, setRefreshing] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<View>(null);
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameDraft, setRenameDraft] = useState("");
  const [renaming, setRenaming] = useState(false);
  const [renameError, setRenameError] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);
  const [removeBusy, setRemoveBusy] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);

  if (!machine) {
    const failed = query.isError && !query.data;
    const loading = query.isPending || (query.isFetching && !query.data);
    return <Screen>
      <TopBar title={t("machines.title")} onBack={() => router.back()} />
      {failed ? <View className="flex-1 items-center justify-center gap-4 p-6">
        <Text selectable className="text-center text-body text-fg-muted">{query.error instanceof Error && query.error.message ? query.error.message : t("machines.loadFailed")}</Text>
        <PrimaryButton label={t("common.retry")} icon="refresh" variant="secondary" onPress={() => void query.refetch()} />
      </View> : loading ? <LoadingState label={t("common.loading")} /> : <View className="flex-1">
        <EmptyState icon="monitor" title={t("machines.gone")} />
      </View>}
    </Screen>;
  }

  const ownedMachine: Machine | null = isOwnedMachine(machine) ? machine : null;
  const metaLine = [machinePlatformName(machine.os), machine.arch, machine.hostname && machine.hostname !== machine.name ? machine.hostname : null].filter(Boolean).join(" · ");
  const showPorts = Boolean(ownedMachine && machine.online);
  const tabOptions: SegmentOption<Tab>[] = [
    { value: "spaces", label: t("tabs.spaces") },
    { value: "commands", label: t("machines.tab.commands") },
    ...(showPorts ? [{ value: "ports" as const, label: t("machines.tab.ports") }] : []),
  ];
  const visibleTab: Tab = tab === "ports" && !showPorts ? "spaces" : tab;

  const sections: AnchoredMenuSection[] = ownedMachine
    ? [
      { actions: [
        { icon: "share", title: t("common.share"), onPress: () => setShareOpen(true) },
        { icon: "square-pen", title: t("machines.rename"), onPress: openRename },
      ] },
      { actions: [
        { icon: "trash", title: t("machines.remove"), onPress: () => { setRemoveError(null); setRemoveOpen(true); } },
      ] },
    ]
    : [{ actions: [{ icon: "arrow-left", title: t("machines.leave"), onPress: () => { setRemoveError(null); setRemoveOpen(true); } }] }];

  function openRename() {
    setRenameDraft(machine!.name);
    setRenameError(null);
    setRenameOpen(true);
  }

  const renameValid = MACHINE_NAME_PATTERN.test(renameDraft.trim()) && renameDraft.trim() !== machine.name;
  const rename = async () => {
    if (!client || !ownedMachine || !renameValid || renaming) return;
    setRenaming(true);
    setRenameError(null);
    try {
      const result = await client.machines.rename(ownedMachine.name, renameDraft.trim());
      cache.update(result);
      setRenameOpen(false);
    } catch (caught) {
      setRenameError(caught instanceof Error && caught.message ? caught.message : t("machines.rename.failed"));
    } finally {
      setRenaming(false);
    }
  };

  const remove = async () => {
    if (!client || removeBusy) return;
    setRemoveBusy(true);
    setRemoveError(null);
    try {
      const result = ownedMachine ? await client.machines.remove(ownedMachine.name) : await client.machines.leave(machine.name);
      cache.update(result);
      setRemoveOpen(false);
      router.back();
    } catch (caught) {
      setRemoveError(caught instanceof Error && caught.message ? caught.message : t(ownedMachine ? "machines.removeFailed" : "machines.leaveFailed"));
    } finally {
      setRemoveBusy(false);
    }
  };

  const refresh = async () => {
    setRefreshing(true);
    try {
      await cache.refresh();
      await query.refetch();
    } finally {
      setRefreshing(false);
    }
  };

  return <Screen>
    <TopBar
      title={machine.name}
      onBack={() => router.back()}
      actions={<>
        {ownedMachine && machine.online ? <IconButton name="monitor" label={t("machines.screen.control")} onPress={() => router.push({ pathname: "/machines/[machineId]/screen", params: { machineId: machine.id } })} /> : null}
        {nativeMenus
          ? <NativeMenuButton appearance="bar" icon="more" label={t("machines.actions")} sections={sections} testID="machine-actions-menu" />
          : <MenuAnchor ref={moreRef} open={moreOpen}><IconButton name="more" label={t("machines.actions")} onPress={() => setMoreOpen(true)} /></MenuAnchor>}
      </>}
    />
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={{ paddingTop: 12, paddingBottom: insets.bottom + 28 }}
      keyboardShouldPersistTaps="handled"
      refreshControl={<AppRefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}
    >
      <View className="flex-row items-start gap-3 px-4">
        <MachineIcon online={machine.online} size={52} />
        <View className="min-w-0 flex-1 gap-1">
          <View className="min-h-6 flex-row flex-wrap items-center gap-2">
            <StatusPill label={t(machine.online ? "runtime.online" : "runtime.offline")} tone={machine.online ? "success" : "neutral"} />
            {metaLine ? <Text numberOfLines={1} className="min-w-0 text-subhead text-fg-muted">{metaLine}</Text> : null}
          </View>
          {isOwnedMachine(machine) ? null : <View className="flex-row items-center gap-2">
            <Avatar name={machine.owner.displayName || machine.owner.username || "?"} uri={machine.owner.avatarUrl} size={20} round />
            <Text numberOfLines={1} className="min-w-0 flex-1 text-subhead text-fg-muted">{t("machines.sharedBy", { owner: machineUserLabel(machine.owner) })}</Text>
          </View>}
        </View>
      </View>

      {ownedMachine ? <View className="mt-4 px-4">
        {machine.online
          ? <MachineScreenCard machine={ownedMachine} onOpen={() => router.push({ pathname: "/machines/[machineId]/screen", params: { machineId: machine.id } })} />
          : <View className="rounded-md bg-surface px-4 py-3">
            <Text className="text-subhead text-fg-muted">{t("machines.screen.offline")}</Text>
          </View>}
      </View> : null}

      <View className="mt-4 px-4">
        <Segmented<Tab> value={visibleTab} onChange={setTab} options={tabOptions} />
      </View>
      <View className="mt-3 px-4">
        {visibleTab === "spaces" ? <MachineSpaces machine={machine} /> : null}
        {visibleTab === "commands" ? <MachineCommands machine={machine} /> : null}
        {visibleTab === "ports" && showPorts ? <MachinePorts machineName={machine.name} /> : null}
      </View>
    </ScrollView>

    {nativeMenus ? null : <MenuPresence open={moreOpen}>
      <AnchoredActionMenu anchorRef={moreRef} title={machine.name} testID="machine-actions-menu" sections={sections} onClose={() => setMoreOpen(false)} />
    </MenuPresence>}

    {ownedMachine ? <MachineShareSheet machine={ownedMachine} visible={shareOpen} onClose={() => setShareOpen(false)} /> : null}

    <AdaptiveSheet
      visible={renameOpen}
      detent="fit"
      title={t("machines.rename.title")}
      onClose={() => { if (!renaming) setRenameOpen(false); }}
      dismissible={!renaming}
      confirm={{ label: t("common.save"), loading: renaming, disabled: !renameValid, onPress: () => void rename() }}
      testID="machine-rename-sheet"
    >
      <View className="gap-2">
        <TextInput
          autoFocus
          value={renameDraft}
          onChangeText={(next) => { setRenameDraft(next); setRenameError(null); }}
          editable={!renaming}
          autoCapitalize="none"
          autoCorrect={false}
          spellCheck={false}
          maxLength={63}
          returnKeyType="done"
          onSubmitEditing={() => void rename()}
          placeholder={machine.name}
          accessibilityLabel={t("machines.rename.title")}
          className={FIELD_INPUT_CLASS}
        />
        <Text className={`text-caption ${renameValid || renameDraft.trim() === machine.name ? "text-fg-muted" : "text-danger"}`}>{t("machines.rename.hint")}</Text>
        {renameError ? <Text selectable accessibilityRole="alert" className="text-caption text-danger">{renameError}</Text> : null}
      </View>
    </AdaptiveSheet>

    <ConfirmSheet
      visible={removeOpen}
      title={ownedMachine ? t("machines.removeConfirm", { name: machine.name }) : t("machines.leaveConfirm", { name: machine.name })}
      message={ownedMachine ? t("machines.removeConfirmBody") : t("machines.leaveConfirmBody")}
      confirmLabel={ownedMachine ? t("machines.remove") : t("machines.leave")}
      busy={removeBusy}
      error={removeError}
      onConfirm={() => void remove()}
      onClose={() => { if (!removeBusy) { setRemoveOpen(false); setRemoveError(null); } }}
      testID="machine-remove-confirm"
    />
  </Screen>;
}
