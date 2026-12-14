import type { Connection, ConnectionAuthorizationStatus, CohubClient } from "@neta-art/cohub";

export const channelProviders = ["discord", "feishu", "wechat", "qq", "telegram", "dingtalk", "slack", "github", "google", "feishu_user"] as const;
export type ChannelProvider = typeof channelProviders[number];
export type ChannelDraft = { name: string; token: string; appId: string; secret: string; brand: "feishu" | "lark" };
export type ChannelField = "name" | "token" | "appId" | "secret";

export function isChannelProvider(value: unknown): value is ChannelProvider {
  return channelProviders.some((provider) => provider === value);
}

export function missingChannelField(provider: ChannelProvider, draft: ChannelDraft): ChannelField | null {
  if (!draft.name.trim()) return "name";
  if ((provider === "discord" || provider === "telegram") && !draft.token.trim()) return "token";
  if (provider === "feishu" || provider === "feishu_user" || provider === "qq" || provider === "dingtalk") {
    if (!draft.appId.trim()) return "appId";
    if (!draft.secret.trim()) return "secret";
  }
  return null;
}

export type AuthorizationProvider = "wechat" | "slack" | "google" | "github" | "feishu_user";

export function requiresAuthorization(provider: ChannelProvider): provider is AuthorizationProvider {
  return provider === "wechat" || provider === "slack" || provider === "google" || provider === "github" || provider === "feishu_user";
}

export function authorizationInput(provider: AuthorizationProvider, draft: ChannelDraft): Parameters<CohubClient["connections"]["authorize"]>[0] {
  if (provider === "feishu_user") return { connector: "feishu", fields: { brand: draft.brand, appId: draft.appId.trim(), appSecret: draft.secret.trim() } };
  return { connector: provider === "slack" ? "slack_bot" : provider };
}

export async function createSettingsChannel(client: CohubClient, provider: Exclude<ChannelProvider, AuthorizationProvider>, draft: ChannelDraft): Promise<Connection> {
  const missing = missingChannelField(provider, draft);
  if (missing) throw new Error(`Channel ${missing} is required.`);
  const fields: Record<string, string> = provider === "discord" || provider === "telegram" ? { token: draft.token.trim() }
    : provider === "dingtalk" ? { clientId: draft.appId.trim(), clientSecret: draft.secret.trim() }
    : provider === "feishu" ? { appId: draft.appId.trim(), appSecret: draft.secret.trim(), brand: draft.brand }
    : { appId: draft.appId.trim(), clientSecret: draft.secret.trim() };
  return client.connections.create({ connector: `${provider}_bot`, fields });
}

export function channelHealthState(channel: Connection): NonNullable<Connection["health"]>["state"] {
  if (channel.status === "needs_reauth") return "error";
  return channel.health?.state ?? (channel.channels.length ? "connecting" : "unbound");
}

type AuthorizationStatus = ConnectionAuthorizationStatus | { state: "expired" };

// Cancellation suppresses late results and prevents the next request.
export function createAuthorizationPoller(api: Pick<CohubClient["connections"], "getAuthorization" | "submitAuthorizationCode">) {
  let generation = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stop = () => { generation += 1; clearTimeout(timer); };
  return {
    stop,
    start(sessionKey: string, expiresAt: number, onStatus: (status: AuthorizationStatus) => void, onError: (error: unknown) => void, verifyCode?: string): void {
      stop();
      const current = generation;
      const poll = async (code?: string): Promise<void> => {
        if (current !== generation) return;
        if (Date.now() >= expiresAt) { onStatus({ state: "expired" }); return; }
        try {
          const status = await (code ? api.submitAuthorizationCode(sessionKey, code) : api.getAuthorization(sessionKey));
          if (current !== generation) return;
          onStatus(status);
          if (status.state === "pending" || status.state === "consented") {
            timer = setTimeout(() => void poll(), 1200);
          }
        } catch (error) {
          if (current === generation) onError(error);
        }
      };
      void poll(verifyCode);
    },
  };
}
