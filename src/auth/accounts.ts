import type { CohubEnvironment } from "@/src/config";

export type StoredAccount = {
  id: string;
  environment: CohubEnvironment;
  userUuid: string;
  name: string;
  email: string | null;
  avatar: string | null;
  addedAt: number;
  lastUsedAt: number;
};

export type AccountRegistry = {
  activeAccountId: string | null;
  accounts: StoredAccount[];
};

export type AccountProfileUpdate = {
  name?: string;
  email?: string | null;
  avatar?: string | null;
};

export const EMPTY_ACCOUNT_REGISTRY: AccountRegistry = {
  activeAccountId: null,
  accounts: [],
};

/** Unique identifier combining environment and user UUID so prod and dev never collide. */
export function accountIdFor(environment: CohubEnvironment, userUuid: string): string {
  return `${environment}:${userUuid}`;
}

/** Matches the SQLite cache user_key convention in `src/data/context.tsx`. */
export function accountUserKey(environment: CohubEnvironment, userUuid: string): string {
  return environment === "prod" ? userUuid : `${environment}:${userUuid}`;
}

/**
 * Storage prefix for an account's encrypted Logto token snapshot.
 * SecureStore keys may only contain `[A-Za-z0-9._-]`.
 */
export function vaultSlotFor(environment: CohubEnvironment, userUuid: string): string {
  const safeUuid = userUuid.replace(/[^A-Za-z0-9._-]/g, "_");
  return `cohub.vault.${environment}.${safeUuid}`;
}

function isEnvironment(value: unknown): value is CohubEnvironment {
  return value === "prod" || value === "dev";
}

function isStoredAccount(value: unknown): value is StoredAccount {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  return typeof candidate.id === "string"
    && candidate.id.length > 0
    && isEnvironment(candidate.environment)
    && typeof candidate.userUuid === "string"
    && candidate.userUuid.trim().length > 0
    && typeof candidate.name === "string"
    && (candidate.email === null || typeof candidate.email === "string")
    && (candidate.avatar === null || typeof candidate.avatar === "string")
    && typeof candidate.addedAt === "number"
    && Number.isFinite(candidate.addedAt)
    && typeof candidate.lastUsedAt === "number"
    && Number.isFinite(candidate.lastUsedAt);
}

export function parseAccountRegistry(raw: string | null): AccountRegistry {
  if (!raw) return EMPTY_ACCOUNT_REGISTRY;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.accounts)) {
      return EMPTY_ACCOUNT_REGISTRY;
    }
    const seen = new Set<string>();
    const accounts: StoredAccount[] = [];
    for (const item of parsed.accounts) {
      if (!isStoredAccount(item)) continue;
      const canonicalId = accountIdFor(item.environment, item.userUuid.trim());
      if (seen.has(canonicalId)) continue;
      seen.add(canonicalId);
      accounts.push({
        ...item,
        id: canonicalId,
        userUuid: item.userUuid.trim(),
      });
    }
    const activeAccountId = typeof parsed.activeAccountId === "string" && seen.has(parsed.activeAccountId)
      ? parsed.activeAccountId
      : null;
    return { activeAccountId, accounts };
  } catch {
    return EMPTY_ACCOUNT_REGISTRY;
  }
}

export function serializeAccountRegistry(registry: AccountRegistry): string {
  return JSON.stringify(registry);
}

export function getActiveAccount(registry: AccountRegistry): StoredAccount | null {
  if (!registry.activeAccountId) return null;
  return registry.accounts.find((account) => account.id === registry.activeAccountId) ?? null;
}

export function hasDevAccount(registry: AccountRegistry): boolean {
  return registry.accounts.some((account) => account.environment === "dev");
}

/** Active account first, then remaining accounts by most recently used. */
export function sortAccounts(accounts: readonly StoredAccount[], activeAccountId: string | null): StoredAccount[] {
  return [...accounts].sort((a, b) => {
    if (a.id === activeAccountId && b.id !== activeAccountId) return -1;
    if (b.id === activeAccountId && a.id !== activeAccountId) return 1;
    if (b.lastUsedAt !== a.lastUsedAt) return b.lastUsedAt - a.lastUsedAt;
    return a.addedAt - b.addedAt;
  });
}

export function upsertAccount(
  registry: AccountRegistry,
  input: {
    environment: CohubEnvironment;
    userUuid: string;
    name: string;
    email: string | null;
    avatar: string | null;
  },
  options?: { activate?: boolean; now?: number },
): AccountRegistry {
  const now = options?.now ?? Date.now();
  const userUuid = input.userUuid.trim();
  const id = accountIdFor(input.environment, userUuid);
  const existing = registry.accounts.find((account) => account.id === id);
  const nextAccount: StoredAccount = existing
    ? {
        ...existing,
        name: input.name || existing.name,
        email: input.email ?? existing.email,
        avatar: input.avatar ?? existing.avatar,
        lastUsedAt: options?.activate === false ? existing.lastUsedAt : now,
      }
    : {
        id,
        environment: input.environment,
        userUuid,
        name: input.name,
        email: input.email,
        avatar: input.avatar,
        addedAt: now,
        lastUsedAt: now,
      };
  const accounts = existing
    ? registry.accounts.map((account) => (account.id === id ? nextAccount : account))
    : [...registry.accounts, nextAccount];
  const activeAccountId = options?.activate === false ? registry.activeAccountId : id;
  return { activeAccountId, accounts };
}

export function updateAccountProfile(
  registry: AccountRegistry,
  accountId: string,
  profile: AccountProfileUpdate,
): AccountRegistry {
  let changed = false;
  const accounts = registry.accounts.map((account) => {
    if (account.id !== accountId) return account;
    const nextName = profile.name !== undefined && profile.name.trim() ? profile.name.trim() : account.name;
    const nextEmail = profile.email !== undefined ? profile.email : account.email;
    const nextAvatar = profile.avatar !== undefined ? profile.avatar : account.avatar;
    if (nextName === account.name && nextEmail === account.email && nextAvatar === account.avatar) {
      return account;
    }
    changed = true;
    return { ...account, name: nextName, email: nextEmail, avatar: nextAvatar };
  });
  return changed ? { ...registry, accounts } : registry;
}

export function switchActiveAccount(
  registry: AccountRegistry,
  accountId: string,
  now = Date.now(),
): AccountRegistry {
  const target = registry.accounts.find((account) => account.id === accountId);
  if (!target) return registry;
  return {
    activeAccountId: target.id,
    accounts: registry.accounts.map((account) =>
      account.id === target.id ? { ...account, lastUsedAt: now } : account,
    ),
  };
}

export function removeAccount(
  registry: AccountRegistry,
  accountId: string,
): { registry: AccountRegistry; removed: StoredAccount | null; nextActive: StoredAccount | null } {
  const removed = registry.accounts.find((account) => account.id === accountId) ?? null;
  if (!removed) {
    return { registry, removed: null, nextActive: getActiveAccount(registry) };
  }
  const remaining = registry.accounts.filter((account) => account.id !== accountId);
  const wasActive = registry.activeAccountId === accountId;
  const nextActive = wasActive
    ? sortAccounts(remaining, null)[0] ?? null
    : remaining.find((account) => account.id === registry.activeAccountId) ?? null;
  return {
    registry: {
      activeAccountId: nextActive?.id ?? null,
      accounts: remaining,
    },
    removed,
    nextActive,
  };
}
