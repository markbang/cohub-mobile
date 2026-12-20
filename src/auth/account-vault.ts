import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import {
  EMPTY_ACCOUNT_REGISTRY,
  parseAccountRegistry,
  serializeAccountRegistry,
  type AccountRegistry,
} from "@/src/auth/accounts";

const REGISTRY_STORAGE_KEY = "cohub:mobile:accounts:v1";

/**
 * Keys managed by `@logto/rn`'s `SecureStorage` (ciphertext in AsyncStorage, AES key in SecureStore).
 * We copy/move the encrypted blobs and their SecureStore keys together without decrypting or logging tokens.
 */
const PERSISTED_TOKEN_KEYS = ["idToken", "refreshToken", "accessToken"] as const;
const ALL_LOGTO_KEYS = [...PERSISTED_TOKEN_KEYS, "signInSession"] as const;

function logtoPrefix(appId: string): string {
  return `logto.${appId}`;
}

export async function loadAccountRegistry(): Promise<AccountRegistry> {
  try {
    return parseAccountRegistry(await AsyncStorage.getItem(REGISTRY_STORAGE_KEY));
  } catch {
    return EMPTY_ACCOUNT_REGISTRY;
  }
}

export async function saveAccountRegistry(registry: AccountRegistry): Promise<void> {
  await AsyncStorage.setItem(REGISTRY_STORAGE_KEY, serializeAccountRegistry(registry));
}

async function copyEncryptedKey(sourceKey: string, targetKey: string): Promise<void> {
  const [ciphertext, encryptionKey] = await Promise.all([
    AsyncStorage.getItem(sourceKey),
    SecureStore.getItemAsync(sourceKey),
  ]);
  if (ciphertext !== null && encryptionKey !== null) {
    await Promise.all([
      AsyncStorage.setItem(targetKey, ciphertext),
      SecureStore.setItemAsync(targetKey, encryptionKey),
    ]);
    return;
  }
  await removeEncryptedKey(targetKey);
}

async function removeEncryptedKey(storageKey: string): Promise<void> {
  await Promise.all([
    AsyncStorage.removeItem(storageKey),
    SecureStore.deleteItemAsync(storageKey),
  ]);
}

/** Snapshots the active Logto client's encrypted tokens for `appId` into an account's vault slot. */
export async function snapshotActiveTokens(appId: string, vaultSlot: string): Promise<void> {
  const sourcePrefix = logtoPrefix(appId);
  await Promise.all(
    PERSISTED_TOKEN_KEYS.map((key) => copyEncryptedKey(`${sourcePrefix}.${key}`, `${vaultSlot}.${key}`)),
  );
}

/** Restores an account's vaulted encrypted tokens into the active Logto slot for `appId`. */
export async function restoreTokensToActive(vaultSlot: string, appId: string): Promise<void> {
  const targetPrefix = logtoPrefix(appId);
  await Promise.all([
    ...PERSISTED_TOKEN_KEYS.map((key) => copyEncryptedKey(`${vaultSlot}.${key}`, `${targetPrefix}.${key}`)),
    removeEncryptedKey(`${targetPrefix}.signInSession`),
  ]);
}

/** Clears the local active Logto slot without revoking server-side refresh tokens. */
export async function clearActiveTokens(appId: string): Promise<void> {
  const prefix = logtoPrefix(appId);
  await Promise.all(ALL_LOGTO_KEYS.map((key) => removeEncryptedKey(`${prefix}.${key}`)));
}

/** Copies encrypted tokens between two storage slots without decrypting or touching active Logto keys. */
export async function copySlotTokens(sourceSlot: string, targetSlot: string): Promise<void> {
  await Promise.all(
    PERSISTED_TOKEN_KEYS.map((key) => copyEncryptedKey(`${sourceSlot}.${key}`, `${targetSlot}.${key}`)),
  );
}

/** Permanently removes an account's vaulted or staging token snapshot from this device. */
export async function deleteVaultSlot(vaultSlot: string): Promise<void> {
  await Promise.all(ALL_LOGTO_KEYS.map((key) => removeEncryptedKey(`${vaultSlot}.${key}`)));
}

/** Returns whether an account's vault slot still holds an encrypted ID token. */
export async function hasVaultTokens(vaultSlot: string): Promise<boolean> {
  const [ciphertext, encryptionKey] = await Promise.all([
    AsyncStorage.getItem(`${vaultSlot}.idToken`),
    SecureStore.getItemAsync(`${vaultSlot}.idToken`),
  ]);
  return ciphertext !== null && encryptionKey !== null;
}
