import { createContext, useContext } from "react";
import type { CohubEnvironment } from "@/src/config";
import type { StoredAccount } from "@/src/auth/accounts";

export type AccountContextValue = {
  accounts: StoredAccount[];
  activeAccount: StoredAccount | null;
  environment: CohubEnvironment;
  busy: boolean;
  switchAccount: (accountId: string) => Promise<void>;
  addAccount: (targetEnvironment: CohubEnvironment) => Promise<{ cancelled?: boolean }>;
  signOutCurrentAccount: (options?: { clearCache?: () => Promise<void> }) => Promise<void>;
  removeSavedAccount: (accountId: string, options?: { clearCache?: () => Promise<void> }) => Promise<void>;
};

const defaultAccountContext: AccountContextValue = {
  accounts: [],
  activeAccount: null,
  environment: "prod",
  busy: false,
  switchAccount: async () => undefined,
  addAccount: async () => ({ cancelled: true }),
  signOutCurrentAccount: async () => undefined,
  removeSavedAccount: async () => undefined,
};

export const AccountContext = createContext<AccountContextValue>(defaultAccountContext);

export function useAccountManager(): AccountContextValue {
  return useContext(AccountContext);
}
