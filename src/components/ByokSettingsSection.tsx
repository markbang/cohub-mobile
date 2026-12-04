import {
  BYOK_PROVIDER_NAME_PATTERN,
  BYOK_USAGE_WINDOW_DAYS,
  type ByokLogin,
  type ByokLoginMethod,
  type ByokProvider,
  type ByokProviderKind,
  type ByokProviderKindInfo,
  type ByokProvidersResponse,
  type ByokSharedProvider,
  type ByokUser,
  type CohubClient,
} from "@neta-art/cohub";
import { useQueryClient } from "@tanstack/react-query";
import * as Clipboard from "expo-clipboard";
import { useCallback, useEffect, useState } from "react";
import { Platform, Pressable, Text, TextInput, View } from "react-native";
import { ConfirmSheet } from "@/src/components/SystemDialogs";
import { useToast } from "@/src/components/Toast";
import { UsageLimitsMeter, formatUsageResetTime } from "@/src/components/UsageLimitsMeter";
import { useScreenQuery } from "@/src/data/query";
import { useTranslation } from "@/src/i18n";
import { openWebLink } from "@/src/platform/browser";
import { useAppTheme } from "@/src/theme";
import {
  AppIcon,
  Avatar,
  DataError,
  EmptyState,
  Field,
  FIELD_INPUT_CLASS,
  IconButton,
  Loader,
  LoadingState,
  PrimaryButton,
  Segmented,
  SettingsGroup,
  StatusPill,
} from "@/src/ui";
import { formatNumber } from "@/src/utils";

const BYOK_KEY = ["byok:providers"] as const;
const MODELS_KEY = ["models"] as const;
const LOGIN_POLL_MS = 2_500;
const MONO_FAMILY = Platform.OS === "ios" ? "Menlo" : "monospace";

const userLabel = (user: ByokUser) => (user.username ? `@${user.username}` : user.displayName);

function isCooldownActive(cooldownUntil: string | null): boolean {
  return Boolean(cooldownUntil && Date.parse(cooldownUntil) > Date.now());
}

export function ByokSettingsSection({
  client,
  onNotice,
}: {
  client: CohubClient | null;
  onNotice: (notice: { title: string; message: string }) => void;
}) {
  const { t } = useTranslation();
  const showToast = useToast();
  const queryClient = useQueryClient();
  const query = useScreenQuery<ByokProvidersResponse>({
    queryKey: [...BYOK_KEY],
    queryFn: () => client!.byok.list(),
    enabled: Boolean(client),
  });
  const [connectTarget, setConnectTarget] = useState<{ kind: ByokProviderKind; name: string } | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);
  const [confirmLeave, setConfirmLeave] = useState<string | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const applyResponse = useCallback(
    (next: ByokProvidersResponse) => {
      queryClient.setQueryData<ByokProvidersResponse>([...BYOK_KEY], next);
      void queryClient.invalidateQueries({ queryKey: [...MODELS_KEY] });
    },
    [queryClient],
  );

  const runRemove = async () => {
    if (!client || !confirmRemove || confirmBusy) return;
    setConfirmBusy(true);
    try {
      applyResponse(await client.byok.remove(confirmRemove));
      setConfirmRemove(null);
      showToast({ title: t("byok.removed"), tone: "success" });
    } catch (caught) {
      onNotice({ title: t("byok.removeFailed"), message: caught instanceof Error ? caught.message : t("byok.removeFailed") });
    } finally {
      setConfirmBusy(false);
    }
  };

  const runLeave = async () => {
    if (!client || !confirmLeave || confirmBusy) return;
    setConfirmBusy(true);
    try {
      applyResponse(await client.byok.leave(confirmLeave));
      setConfirmLeave(null);
      showToast({ title: t("byok.left"), tone: "success" });
    } catch (caught) {
      onNotice({ title: t("byok.leaveFailed"), message: caught instanceof Error ? caught.message : t("byok.leaveFailed") });
    } finally {
      setConfirmBusy(false);
    }
  };

  if (query.isPending && !query.data) return <LoadingState label={t("byok.loading")} />;
  if (query.error && !query.data) {
    return (
      <DataError
        message={query.error.message || t("byok.loadFailed")}
        onRetry={() => void query.refetch()}
      />
    );
  }

  const data = query.data;
  const kinds = data?.kinds ?? [];
  const providers = data?.providers ?? [];
  const shared = data?.shared ?? [];

  return (
    <View className="gap-5 pt-4">
      <Text className="px-4 text-caption text-fg-muted">{t("byok.intro")}</Text>

      {client && kinds.length > 0 ? (
        <ConnectProviderCard
          key={connectTarget ? `${connectTarget.kind}:${connectTarget.name}` : "new"}
          client={client}
          kinds={kinds}
          target={connectTarget}
          onClearTarget={() => setConnectTarget(null)}
          onConnected={() => {
            setConnectTarget(null);
            void query.refetch();
            void queryClient.invalidateQueries({ queryKey: [...MODELS_KEY] });
          }}
        />
      ) : null}

      {providers.length > 0 ? (
        <SettingsGroup label={t("byok.section.owned")}>
          {providers.map((provider, index) => (
            <OwnedProviderRow
              key={provider.name}
              client={client}
              provider={provider}
              last={index === providers.length - 1}
              onUpdated={applyResponse}
              onReconnect={() => setConnectTarget({ kind: provider.kind, name: provider.name })}
              onRemove={() => setConfirmRemove(provider.name)}
              onError={(title, message) => onNotice({ title, message: message || title })}
            />
          ))}
        </SettingsGroup>
      ) : null}

      {shared.length > 0 ? (
        <SettingsGroup label={t("byok.section.shared")}>
          {shared.map((provider, index) => (
            <SharedProviderRow
              key={provider.name}
              provider={provider}
              last={index === shared.length - 1}
              onLeave={() => setConfirmLeave(provider.name)}
            />
          ))}
        </SettingsGroup>
      ) : null}

      {providers.length === 0 && shared.length === 0 && kinds.length === 0 ? (
        <EmptyState icon="sparkles" title={t("byok.empty.title")} description={t("byok.empty.body")} />
      ) : null}

      <ConfirmSheet
        visible={confirmRemove !== null}
        title={t("byok.remove.title")}
        message={t("byok.remove.body", { name: confirmRemove ?? "" })}
        confirmLabel={t("byok.remove.confirm")}
        confirmIcon="trash"
        busy={confirmBusy}
        onConfirm={() => void runRemove()}
        onClose={() => { if (!confirmBusy) setConfirmRemove(null); }}
        testID="byok-remove-sheet"
      />
      <ConfirmSheet
        visible={confirmLeave !== null}
        title={t("byok.leave.title")}
        message={t("byok.leave.body", { name: confirmLeave ?? "" })}
        confirmLabel={t("byok.leave.confirm")}
        confirmIcon="trash"
        busy={confirmBusy}
        onConfirm={() => void runLeave()}
        onClose={() => { if (!confirmBusy) setConfirmLeave(null); }}
        testID="byok-leave-sheet"
      />
    </View>
  );
}

function ConnectProviderCard({
  client,
  kinds,
  target,
  onClearTarget,
  onConnected,
}: {
  client: CohubClient;
  kinds: readonly ByokProviderKindInfo[];
  target: { kind: ByokProviderKind; name: string } | null;
  onClearTarget: () => void;
  onConnected: () => void;
}) {
  const { t } = useTranslation();
  const theme = useAppTheme();
  const showToast = useToast();
  const [open, setOpen] = useState(Boolean(target));
  const [kind, setKind] = useState<ByokProviderKind>(target?.kind ?? kinds[0]!.kind);
  const [name, setName] = useState(target?.name ?? kinds[0]!.defaultName);
  const [method, setMethod] = useState<ByokLoginMethod>("device");
  const [login, setLogin] = useState<ByokLogin | null>(null);
  const [callbackUrl, setCallbackUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!login || login.method !== "device") return;
    if (login.state !== "starting" && login.state !== "waiting") return;
    let disposed = false;
    const timer = setInterval(() => {
      void client.byok.getLogin(login.id).then((next) => {
        if (disposed) return;
        setLogin(next);
        if (next.state === "completed") {
          showToast({ title: t("byok.connected"), tone: "success" });
          setOpen(false);
          setLogin(null);
          onConnected();
        } else if (next.state === "failed" || next.state === "cancelled") {
          setError(next.error || t("byok.loginFailed"));
        }
      }, () => undefined);
    }, LOGIN_POLL_MS);
    return () => {
      disposed = true;
      clearInterval(timer);
    };
  }, [client, login, onConnected, showToast, t]);

  const start = async () => {
    const trimmed = name.trim().toLowerCase();
    if (!BYOK_PROVIDER_NAME_PATTERN.test(trimmed)) {
      setError(t("byok.nameInvalid"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const started = await client.byok.startLogin({ kind, name: trimmed, method });
      setLogin(started);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("byok.loginFailed"));
    } finally {
      setBusy(false);
    }
  };

  const completeCallback = async () => {
    if (!login || !callbackUrl.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const next = await client.byok.completeLogin(login.id, callbackUrl.trim());
      setLogin(next);
      if (next.state === "completed") {
        showToast({ title: t("byok.connected"), tone: "success" });
        setOpen(false);
        setLogin(null);
        setCallbackUrl("");
        onConnected();
      } else if (next.error) {
        setError(next.error);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("byok.loginFailed"));
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    const active = login;
    setLogin(null);
    setCallbackUrl("");
    setError(null);
    setOpen(false);
    onClearTarget();
    if (active && (active.state === "starting" || active.state === "waiting")) {
      void client.byok.cancelLogin(active.id).catch(() => undefined);
    }
  };

  const copyCode = async (code: string) => {
    await Clipboard.setStringAsync(code);
    showToast({ title: t("byok.codeCopied"), tone: "success" });
  };

  if (!open) {
    return (
      <View className="px-4">
        <PrimaryButton
          icon="plus"
          label={t("byok.connect")}
          onPress={() => {
            const first = kinds[0]!;
            setKind(first.kind);
            setName(first.defaultName);
            setError(null);
            setLogin(null);
            setOpen(true);
          }}
        />
      </View>
    );
  }

  const kindInfo = kinds.find((item) => item.kind === kind) ?? kinds[0]!;
  const waiting = login && (login.state === "starting" || login.state === "waiting");

  return (
    <SettingsGroup label={target ? t("byok.reconnect") : t("byok.connect")}>
      <View className="gap-3 p-4">
        {!waiting ? (
          <>
            {kinds.length > 1 ? (
              <Segmented
                options={kinds.map((item) => ({ value: item.kind, label: item.label }))}
                value={kind}
                onChange={(next) => {
                  setKind(next);
                  const found = kinds.find((item) => item.kind === next);
                  if (found && !target) setName(found.defaultName);
                }}
              />
            ) : (
              <Text className="text-body font-semibold text-fg">{kindInfo.label}</Text>
            )}
            <Field label={t("byok.field.name")} hint={t("byok.field.nameHint")}>
              <TextInput
                value={name}
                onChangeText={setName}
                editable={!busy && !target}
                autoCapitalize="none"
                autoCorrect={false}
                placeholder={kindInfo.defaultName}
                placeholderTextColor={theme.colors.textFaint}
                className={FIELD_INPUT_CLASS}
                style={{ fontFamily: MONO_FAMILY }}
              />
            </Field>
            <Segmented
              options={[
                { value: "device" as const, label: t("byok.method.device") },
                { value: "callback" as const, label: t("byok.method.callback") },
              ]}
              value={method}
              onChange={setMethod}
            />
            {error ? <Text className="text-caption text-danger">{error}</Text> : null}
            <View className="flex-row gap-2 justify-end">
              <PrimaryButton variant="ghost" label={t("common.cancel")} onPress={() => void cancel()} />
              <PrimaryButton label={t("byok.continue")} loading={busy} onPress={() => void start()} />
            </View>
          </>
        ) : login.method === "device" ? (
          <>
            <Text className="text-body text-fg-secondary">{t("byok.deviceInstructions")}</Text>
            {login.userCode ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("byok.copyCode")}
                onPress={() => void copyCode(login.userCode!)}
                className="flex-row items-center justify-between rounded-sm bg-surface-raised px-4 py-3 active:opacity-75"
              >
                <Text selectable className="text-headline font-semibold text-fg" style={{ fontFamily: MONO_FAMILY }}>
                  {login.userCode}
                </Text>
                <AppIcon name="copy" size={18} tone="accent" />
              </Pressable>
            ) : (
              <View className="flex-row items-center gap-2 py-2">
                <Loader accessibilityLabel={t("common.loading")} />
                <Text className="text-caption text-fg-muted">{t("byok.waitingCode")}</Text>
              </View>
            )}
            <View className="flex-row items-center gap-2">
              <Loader accessibilityLabel={t("byok.waitingApproval")} />
              <Text className="text-caption text-fg-muted">{t("byok.waitingApproval")}</Text>
            </View>
            {error ? <Text className="text-caption text-danger">{error}</Text> : null}
            <View className="flex-row gap-2 justify-end">
              <PrimaryButton variant="ghost" label={t("common.cancel")} onPress={() => void cancel()} />
              {login.verificationUri ? (
                <PrimaryButton
                  icon="external-link"
                  label={t("byok.openSignIn")}
                  onPress={() => void openWebLink(login.verificationUri!)}
                />
              ) : null}
            </View>
          </>
        ) : (
          <>
            <Text className="text-body text-fg-secondary">{t("byok.callbackInstructions")}</Text>
            {login.authorizationUrl ? (
              <PrimaryButton
                variant="ghost"
                icon="external-link"
                label={t("byok.openSignIn")}
                onPress={() => void openWebLink(login.authorizationUrl!)}
              />
            ) : null}
            <Field label={t("byok.field.callbackUrl")}>
              <TextInput
                value={callbackUrl}
                onChangeText={setCallbackUrl}
                editable={!busy}
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="http://localhost:1455/auth/callback?code=..."
                placeholderTextColor={theme.colors.textFaint}
                className={FIELD_INPUT_CLASS}
                style={{ fontFamily: MONO_FAMILY }}
              />
            </Field>
            {error ? <Text className="text-caption text-danger">{error}</Text> : null}
            <View className="flex-row gap-2 justify-end">
              <PrimaryButton variant="ghost" label={t("common.cancel")} onPress={() => void cancel()} />
              <PrimaryButton
                label={t("byok.completeSignIn")}
                loading={busy}
                disabled={!callbackUrl.trim()}
                onPress={() => void completeCallback()}
              />
            </View>
          </>
        )}
      </View>
    </SettingsGroup>
  );
}

function OwnedProviderRow({
  client,
  provider,
  last,
  onUpdated,
  onReconnect,
  onRemove,
  onError,
}: {
  client: CohubClient | null;
  provider: ByokProvider;
  last: boolean;
  onUpdated: (response: ByokProvidersResponse) => void;
  onReconnect: () => void;
  onRemove: () => void;
  onError: (title: string, message?: string) => void;
}) {
  const { t, locale } = useTranslation();
  const theme = useAppTheme();
  const showToast = useToast();
  const [sharing, setSharing] = useState(false);
  const [username, setUsername] = useState("");
  const [shareBusy, setShareBusy] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  const active = provider.status === "active";
  const cooledDown = isCooldownActive(provider.cooldownUntil);
  const statusLabel = !active
    ? t("byok.status.needsReauth")
    : cooledDown
      ? t("byok.status.cooldown", { time: formatUsageResetTime(provider.cooldownUntil!, locale) })
      : t("byok.status.active");
  const statusTone = !active ? "danger" : cooledDown ? "warning" : "success";

  const submitShare = async () => {
    const trimmed = username.trim().replace(/^@/, "");
    if (!client || !trimmed || shareBusy) return;
    setShareBusy(true);
    try {
      onUpdated(await client.byok.share(provider.name, trimmed));
      setUsername("");
      setSharing(false);
      showToast({ title: t("byok.sharedToast", { username: trimmed }), tone: "success" });
    } catch (caught) {
      onError(t("byok.shareFailed"), caught instanceof Error ? caught.message : undefined);
    } finally {
      setShareBusy(false);
    }
  };

  const revokeGrant = async (userId: string) => {
    if (!client || revokingId) return;
    setRevokingId(userId);
    try {
      onUpdated(await client.byok.unshare(provider.name, userId));
    } catch (caught) {
      onError(t("byok.unshareFailed"), caught instanceof Error ? caught.message : undefined);
    } finally {
      setRevokingId(null);
    }
  };

  return (
    <View className={`gap-2.5 px-4 py-3.5 ${last ? "" : "border-b border-border"}`}>
      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-1 min-w-0">
          <Text numberOfLines={1} className="text-body font-semibold text-fg" style={{ fontFamily: MONO_FAMILY }}>
            {provider.name}
          </Text>
          <Text numberOfLines={1} className="text-caption text-fg-muted">
            {[provider.account, provider.plan].filter(Boolean).join(" · ") || provider.kind}
          </Text>
        </View>
        <StatusPill label={statusLabel} tone={statusTone} />
      </View>

      <Text numberOfLines={2} className="text-micro text-fg-faint" style={{ fontFamily: MONO_FAMILY }}>
        {t("byok.models", { count: provider.models.length })}
        {provider.models.length > 0 ? ` · ${provider.models.map((model) => model.id).join(", ")}` : ""}
      </Text>

      {active && provider.limits?.windows.length ? (
        <UsageLimitsMeter limits={[provider.limits]} />
      ) : null}

      {!active && provider.error ? (
        <Text className="text-caption text-danger">{provider.error}</Text>
      ) : null}

      {provider.usage.length > 0 ? (
        <View className="gap-1.5 pt-1">
          <Text className="text-micro font-semibold text-fg-muted">
            {t("byok.usageTitle", { days: BYOK_USAGE_WINDOW_DAYS })}
          </Text>
          {provider.usage.map((entry) => (
            <View key={entry.user.id} className="flex-row items-center gap-2">
              <Avatar name={entry.user.displayName} uri={entry.user.avatarUrl} size={20} round />
              <Text numberOfLines={1} className="flex-1 text-caption text-fg-secondary">
                {userLabel(entry.user)}
              </Text>
              <Text className="text-micro text-fg-muted tabular-nums">
                {formatNumber(entry.requests)} · {formatNumber(entry.totalTokens)}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {provider.grants.length > 0 ? (
        <View className="gap-1.5 pt-1">
          <Text className="text-micro font-semibold text-fg-muted">{t("byok.sharedWith")}</Text>
          {provider.grants.map((grant) => (
            <View key={grant.user.id} className="flex-row items-center gap-2">
              <Avatar name={grant.user.displayName} uri={grant.user.avatarUrl} size={22} round />
              <Text numberOfLines={1} className="flex-1 text-caption text-fg">
                {userLabel(grant.user)}
              </Text>
              <IconButton
                name="x"
                label={t("byok.unshareAccessibility", { user: userLabel(grant.user) })}
                size={32}
                disabled={revokingId === grant.user.id}
                onPress={() => void revokeGrant(grant.user.id)}
              />
            </View>
          ))}
        </View>
      ) : null}

      {sharing ? (
        <View className="flex-row items-center gap-2 pt-1">
          <TextInput
            value={username}
            onChangeText={setUsername}
            editable={!shareBusy}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder={t("byok.sharePlaceholder")}
            placeholderTextColor={theme.colors.textFaint}
            className={`flex-1 ${FIELD_INPUT_CLASS}`}
          />
          <PrimaryButton
            label={t("byok.shareAction")}
            loading={shareBusy}
            disabled={!username.trim()}
            onPress={() => void submitShare()}
          />
        </View>
      ) : null}

      <View className="flex-row flex-wrap items-center gap-2 pt-1">
        {!active ? (
          <PrimaryButton variant="ghost" icon="refresh" label={t("byok.reconnect")} onPress={onReconnect} />
        ) : null}
        <PrimaryButton
          variant="ghost"
          icon="share"
          label={sharing ? t("common.cancel") : t("byok.shareAction")}
          onPress={() => { setSharing((value) => !value); setUsername(""); }}
        />
        <PrimaryButton variant="ghost" icon="trash" label={t("byok.remove.confirm")} onPress={onRemove} />
      </View>
    </View>
  );
}

function SharedProviderRow({
  provider,
  last,
  onLeave,
}: {
  provider: ByokSharedProvider;
  last: boolean;
  onLeave: () => void;
}) {
  const { t, locale } = useTranslation();
  const active = provider.status === "active";
  const cooledDown = isCooldownActive(provider.cooldownUntil);
  const statusLabel = !active
    ? t("byok.status.needsReauth")
    : cooledDown
      ? t("byok.status.cooldown", { time: formatUsageResetTime(provider.cooldownUntil!, locale) })
      : t("byok.status.active");
  const statusTone = !active ? "danger" : cooledDown ? "warning" : "success";

  return (
    <View className={`gap-2 px-4 py-3.5 ${last ? "" : "border-b border-border"}`}>
      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-row items-center gap-2.5 flex-1 min-w-0">
          <Avatar name={provider.owner.displayName} uri={provider.owner.avatarUrl} size={28} round />
          <View className="flex-1 min-w-0">
            <Text numberOfLines={1} className="text-body font-semibold text-fg" style={{ fontFamily: MONO_FAMILY }}>
              {provider.name}
            </Text>
            <Text numberOfLines={1} className="text-caption text-fg-muted">
              {[userLabel(provider.owner), provider.plan].filter(Boolean).join(" · ")}
            </Text>
          </View>
        </View>
        <StatusPill label={statusLabel} tone={statusTone} />
      </View>

      <Text numberOfLines={2} className="text-micro text-fg-faint" style={{ fontFamily: MONO_FAMILY }}>
        {t("byok.models", { count: provider.models.length })}
        {provider.models.length > 0 ? ` · ${provider.models.map((model) => model.id).join(", ")}` : ""}
      </Text>

      {active && provider.limits?.windows.length ? (
        <UsageLimitsMeter limits={[provider.limits]} />
      ) : null}

      <View className="flex-row justify-end">
        <PrimaryButton variant="ghost" icon="trash" label={t("byok.leave.confirm")} onPress={onLeave} />
      </View>
    </View>
  );
}
