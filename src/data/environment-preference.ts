import AsyncStorage from "@react-native-async-storage/async-storage";
import type { CohubEnvironment } from "@/src/config";

const STORAGE_KEY = "cohub:mobile:environment:v1";
const DEV_UNLOCKED_KEY = "cohub:mobile:dev-login-unlocked:v1";

/** Unknown or missing values fall back to the build-time environment. */
export function parseEnvironmentPreference(value: string | null): CohubEnvironment | null {
  return value === "prod" || value === "dev" ? value : null;
}

export async function loadEnvironmentPreference(): Promise<CohubEnvironment | null> {
  return parseEnvironmentPreference(await AsyncStorage.getItem(STORAGE_KEY));
}

export async function saveEnvironmentPreference(environment: CohubEnvironment): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, environment);
}

export async function loadDevLoginUnlocked(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(DEV_UNLOCKED_KEY)) === "1";
  } catch {
    return false;
  }
}

export async function saveDevLoginUnlocked(unlocked: boolean): Promise<void> {
  if (unlocked) {
    await AsyncStorage.setItem(DEV_UNLOCKED_KEY, "1");
  } else {
    await AsyncStorage.removeItem(DEV_UNLOCKED_KEY);
  }
}
