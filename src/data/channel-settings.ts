import type { Connection, ConnectionAuthorizationStatus, CohubClient } from "@neta-art/cohub";

export const channelProviders = ["discord", "feishu", "wechat", "qq"] as const;
export type ChannelProvider = typeof channelProviders[number];
export type ChannelDraft = { name: string; token: string; appId: string; secret: string; brand: "feishu" | "lark" };
export type ChannelField = "name" | "token" | "appId" | "secret";

export function isChannelProvider(value: unknown): value is ChannelProvider {
  return channelProviders.some((provider) => provider === value);
}

export function missingChannelField(provider: ChannelProvider, draft: ChannelDraft): ChannelField | null {
  if (!draft.name.trim()) return "name";
  if (provider === "discord" && !draft.token.trim()) return "token";
  if (provider === "feishu" || provider === "qq") {
    if (!draft.appId.trim()) return "appId";
    if (!draft.secret.trim()) return "secret";
  }
  return null;
}

export async function createSettingsChannel(client: CohubClient, provider: Exclude<ChannelProvider, "wechat">, draft: ChannelDraft): Promise<Connection> {
  const missing = missingChannelField(provider, draft);
  if (missing) throw new Error(`Channel ${missing} is required.`);
  const fields: Record<string, string> = provider === "discord" ? { token: draft.token.trim() }
    : provider === "feishu" ? { appId: draft.appId.trim(), appSecret: draft.secret.trim(), brand: draft.brand }
    : { appId: draft.appId.trim(), clientSecret: draft.secret.trim() };
  return client.connections.create({ connector: `${provider}_bot`, fields });
}

export function channelHealthState(channel: Connection): NonNullable<Connection["health"]>["state"] {
  if (channel.status === "needs_reauth") return "error";
  return channel.health?.state ?? (channel.channels.length ? "connecting" : "unbound");
}

type WeChatStatus = ConnectionAuthorizationStatus | { state: "expired" };

// Cancellation suppresses late results and prevents the next request.
export function createWeChatLoginPoller(api: Pick<CohubClient["connections"], "getAuthorization" | "submitAuthorizationCode">) {
  let generation = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stop = () => { generation += 1; clearTimeout(timer); };
  return {
    stop,
    start(sessionKey: string, expiresAt: number, onStatus: (status: WeChatStatus) => void, onError: (error: unknown) => void, verifyCode?: string): void {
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
