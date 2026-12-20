import { useCallback, useEffect, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { useAccountManager } from "@/src/auth/account-context";
import type { StoredAccount } from "@/src/auth/accounts";
import { AdaptiveSheet } from "@/src/components/AdaptiveSheet";
import { useDebugUnlock } from "@/src/components/useDebugUnlock";
import { defaultEnvironment, type CohubEnvironment } from "@/src/config";
import { loadDevLoginUnlocked, saveDevLoginUnlocked } from "@/src/data/environment-preference";
import { useTranslation, type TranslationKey } from "@/src/i18n";
import { haptics } from "@/src/platform/haptics";
import { AppIcon, Avatar, Segmented } from "@/src/ui";
import { Loader } from "@/src/ui/Loader";

const ENVIRONMENT_OPTIONS: { value: CohubEnvironment; labelKey: TranslationKey }[] = [
  { value: "prod", labelKey: "auth.environment.prod" },
  { value: "dev", labelKey: "auth.environment.dev" },
];

export function DevBadge() {
  return (
    <View className="rounded-full bg-warning-soft px-1.5 py-0.5">
      <Text className="text-micro font-semibold text-warning">DEV</Text>
    </View>
  );
}

export function AccountSwitcherSheet({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { accounts, activeAccount, environment, busy, switchAccount, addAccount, removeSavedAccount } = useAccountManager();
  const [selectedEnvironment, setSelectedEnvironment] = useState<CohubEnvironment | null>(null);
  const [devUnlocked, setDevUnlocked] = useState(false);
  const [pendingAccountId, setPendingAccountId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const targetEnvironment = selectedEnvironment ?? environment;

  const handleClose = useCallback(() => {
    setError(null);
    setSelectedEnvironment(null);
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    void loadDevLoginUnlocked().then((unlocked) => {
      if (active && unlocked) setDevUnlocked(true);
    });
    return () => {
      active = false;
    };
  }, [visible]);

  const revealDev = useDebugUnlock(useCallback(() => {
    haptics.success();
    setDevUnlocked(true);
    void saveDevLoginUnlocked(true).catch(() => undefined);
  }, []));

  const hasDev = accounts.some((account) => account.environment === "dev");
  const showEnvironment = devUnlocked || hasDev || environment !== "prod" || defaultEnvironment !== "prod";

  const handleSelect = useCallback(async (account: StoredAccount) => {
    if (busy || account.id === activeAccount?.id) {
      if (account.id === activeAccount?.id) handleClose();
      return;
    }
    setError(null);
    setPendingAccountId(account.id);
    try {
      await switchAccount(account.id);
      haptics.selection();
      handleClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("accounts.switchError"));
    } finally {
      setPendingAccountId(null);
    }
  }, [activeAccount?.id, busy, handleClose, switchAccount, t]);

  const handleAdd = useCallback(async () => {
    if (busy) return;
    setError(null);
    setAdding(true);
    try {
      const result = await addAccount(showEnvironment ? targetEnvironment : "prod");
      if (!result.cancelled) {
        haptics.success();
        handleClose();
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("accounts.addError"));
    } finally {
      setAdding(false);
    }
  }, [addAccount, busy, handleClose, showEnvironment, targetEnvironment, t]);

  const confirmRemove = useCallback((account: StoredAccount) => {
    if (busy) return;
    Alert.alert(
      t("accounts.remove.title"),
      t("accounts.remove.body", { name: account.name }),
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("common.remove"),
          style: "destructive",
          onPress: () => {
            setError(null);
            setPendingAccountId(account.id);
            void removeSavedAccount(account.id)
              .catch((caught) => {
                setError(caught instanceof Error ? caught.message : t("accounts.removeError"));
              })
              .finally(() => {
                setPendingAccountId(null);
              });
          },
        },
      ],
    );
  }, [busy, removeSavedAccount, t]);

  return (
    <AdaptiveSheet
      visible={visible}
      title={t("accounts.title")}
      detent="fit"
      dismissible={!busy}
      onClose={handleClose}
      testID="account-switcher-sheet"
    >
      <View className="gap-4 px-4 pb-2">
        <View className="overflow-hidden rounded-md bg-surface" style={CONTINUOUS}>
          {accounts.map((account, index) => {
            const isActive = account.id === activeAccount?.id;
            const isPending = pendingAccountId === account.id;
            const last = index === accounts.length - 1;
            return (
              <View key={account.id}>
                <View className="flex-row items-center bg-surface">
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={account.name}
                    accessibilityState={{ selected: isActive, disabled: busy }}
                    disabled={busy}
                    onPress={() => void handleSelect(account)}
                    className="min-h-16 min-w-0 flex-1 flex-row items-center gap-3 px-3.5 py-2.5 active:bg-surface-pressed disabled:opacity-60"
                  >
                    <Avatar name={account.name} uri={account.avatar} size={40} />
                    <View className="min-w-0 flex-1 gap-0.5">
                      <View className="flex-row items-center gap-1.5">
                        <Text numberOfLines={1} className="shrink text-body font-semibold text-fg">
                          {account.name}
                        </Text>
                        {account.environment === "dev" ? <DevBadge /> : null}
                      </View>
                      {account.email ? (
                        <Text numberOfLines={1} className="text-caption text-fg-muted">
                          {account.email}
                        </Text>
                      ) : null}
                    </View>
                    {isPending ? (
                      <Loader accessibilityLabel={t("common.loading")} />
                    ) : isActive ? (
                      <AppIcon name="check" size={18} tone="accent" />
                    ) : null}
                  </Pressable>
                  {!isActive ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t("accounts.remove.action", { name: account.name })}
                      disabled={busy}
                      onPress={() => confirmRemove(account)}
                      className="size-11 items-center justify-center pr-2 active:opacity-60 disabled:opacity-40"
                    >
                      <AppIcon name="trash" size={16} tone="faint" />
                    </Pressable>
                  ) : null}
                </View>
                {last ? null : (
                  <View className="bg-border" style={{ marginLeft: SEPARATOR_INSET, height: StyleSheet.hairlineWidth }} />
                )}
              </View>
            );
          })}
        </View>

        {showEnvironment ? (
          <View className="gap-1.5">
            <Text className="px-1 text-micro font-semibold text-fg-faint">{t("auth.environment")}</Text>
            <Segmented
              disabled={busy}
              value={targetEnvironment}
              onChange={setSelectedEnvironment}
              options={ENVIRONMENT_OPTIONS.map((option) => ({ value: option.value, label: t(option.labelKey) }))}
            />
          </View>
        ) : null}

        {error ? (
          <View className="flex-row items-center gap-2 rounded-sm bg-danger-soft p-3" style={CONTINUOUS}>
            <AppIcon name="alert" size={16} tone="danger" />
            <Text className="flex-1 text-caption text-danger">{error}</Text>
          </View>
        ) : null}

        <View className="overflow-hidden rounded-md bg-surface" style={CONTINUOUS}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("accounts.add")}
            disabled={busy}
            onPress={() => void handleAdd()}
            className="min-h-13 flex-row items-center justify-center gap-2 px-4 active:bg-surface-pressed disabled:opacity-55"
          >
            {adding ? (
              <Loader accessibilityLabel={t("common.loading")} />
            ) : (
              <AppIcon name="plus" size={18} tone="accent" />
            )}
            <Text className="text-body font-semibold text-accent">
              {adding ? t("auth.opening") : t("accounts.add")}
            </Text>
          </Pressable>
        </View>

        {!showEnvironment ? (
          <Pressable accessible={false} onPress={revealDev} className="items-center py-1">
            <Text className="text-center text-micro text-fg-faint">{t("accounts.hint")}</Text>
          </Pressable>
        ) : null}
      </View>
    </AdaptiveSheet>
  );
}

const CONTINUOUS = { borderCurve: "continuous" } as const;
const SEPARATOR_INSET = 66;
