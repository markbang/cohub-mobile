import type { CohubClient, Connection } from "@neta-art/cohub";
import { renderSVG } from "uqr";
import { useCallback, useMemo, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { openWebLink } from "@/src/platform/browser";
import { authorizationInput, createSettingsChannel, createAuthorizationPoller, requiresAuthorization, missingChannelField, type ChannelDraft, type ChannelProvider } from "./channel-settings";
import { useTranslation } from "@/src/i18n";

type Login = { sessionKey: string; qr: string; expiresAt: number; message: string; needsCode: boolean; expired: boolean };

export function useNewChannel(client: CohubClient | null, provider: ChannelProvider, onCreated: (named: boolean) => void) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<ChannelDraft>({ name: "", token: "", appId: "", secret: "", brand: "feishu" });
  const [login, setLogin] = useState<Login | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const operation = useRef(0);
  const submitting = useRef(false);
  const poller = useMemo(() => client ? createAuthorizationPoller(client.connections) : null, [client]);
  const created = useCallback(async (connection: Connection) => {
    if (!client) return;
    const current = operation.current;
    setBusy(true);
    let named = true;
    try {
      await client.connections.update(connection.id, { name: draft.name.trim() });
    } catch {
      named = false;
    }
    if (current !== operation.current) return;
    void queryClient.invalidateQueries({ queryKey: ["channels"] });
    onCreated(named);
  }, [client, draft.name, onCreated, queryClient]);
  const fail = useCallback((caught: unknown) => {
    setBusy(false);
    submitting.current = false;
    setError(caught instanceof Error ? caught.message : t("settings.channels.createError"));
  }, [t]);
  const poll = useCallback((session: Login, code?: string) => {
    setBusy(true);
    poller?.start(session.sessionKey, session.expiresAt, (status) => {
      if (status.state === "completed" && status.connection) {
        void created(status.connection);
        return;
      }
      if (status.state === "failed" || status.state === "completed") {
        setLogin(null);
        fail(new Error(status.error || t("settings.channels.createError")));
        return;
      }
      const needsCode = status.state === "code_required";
      const message = !session.qr ? t("settings.channels.authorizing") : t(needsCode ? "settings.channels.codeRequired" : status.state === "consented" ? "settings.channels.confirm" : "settings.channels.scan");
      setLogin((current) => current ? { ...current, message, needsCode, expired: status.state === "expired" } : null);
      if (needsCode || status.state === "expired") setBusy(false);
    }, fail, code);
  }, [created, fail, poller, t]);

  useFocusEffect(useCallback(() => {
    return () => { operation.current += 1; submitting.current = false; poller?.stop(); };
  }, [poller]));

  const submit = async (): Promise<void> => {
    if (submitting.current || busy) return;
    const missing = missingChannelField(provider, draft);
    if (missing) { setError(t("settings.channels.required", { field: t(`settings.channels.field.${missing}`) })); return; }
    if (!client) { setError(t("settings.channels.connect")); return; }
    submitting.current = true;
    const current = ++operation.current;
    setBusy(true);
    setError(null);
    try {
      if (requiresAuthorization(provider)) {
        poller?.stop();
        const result = await client.connections.authorize(authorizationInput(provider, draft));
        if (current !== operation.current) return;
        const expiresAt = Date.parse(result.expiresAt);
        if (!result.url || !Number.isFinite(expiresAt)) throw new Error(t("settings.channels.createError"));
        const qr = provider === "wechat" ? renderSVG(result.url, { border: 4 }) : "";
        if (!qr) await openWebLink(result.url);
        if (current !== operation.current) return;
        const next: Login = { sessionKey: result.id, qr, expiresAt, message: t(qr ? "settings.channels.scan" : "settings.channels.authorizing"), needsCode: false, expired: false };
        setLogin(next);
        submitting.current = false;
        poll(next);
      } else {
        const connection = await createSettingsChannel(client, provider, draft);
        if (current === operation.current) await created(connection);
      }
    } catch (caught) {
      if (current === operation.current) fail(caught);
    }
  };

  const verify = (code: string): void => {
    if (busy || !login) return;
    if (!code.trim()) { setError(t("settings.channels.codeRequired")); return; }
    setError(null);
    setLogin({ ...login, needsCode: false });
    poll(login, code.trim());
  };

  const cancelLogin = (): void => {
    operation.current += 1;
    submitting.current = false;
    poller?.stop();
    setLogin(null);
    setBusy(false);
    setError(null);
  };

  return { draft, setDraft, login, busy, error, submit, verify, cancelLogin };
}
