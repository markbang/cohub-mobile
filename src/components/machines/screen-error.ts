import type { MachineScreenError } from "@/src/data/use-machine-screen";
import type { Translate, TranslationKey } from "@/src/i18n";

const SCREEN_ERROR_KEYS: Record<string, TranslationKey> = {
  display_off: "machines.screen.off",
  busy: "machines.screen.busy",
  offline: "machines.screen.offline",
  forbidden: "machines.screen.forbidden",
  display_not_found: "machines.screen.unavailable",
  display_unsupported: "machines.screen.unavailable",
};

/** Local copy for a screen failure, keeping the server's own reason when it is not one we know. */
export function machineScreenErrorMessage(error: MachineScreenError, t: Translate) {
  const key = error.code ? SCREEN_ERROR_KEYS[error.code] : undefined;
  return key ? t(key) : error.message || t("machines.screen.failed");
}

export function machineScreenOffersEnable(error: MachineScreenError | null) {
  return error?.code === "display_off";
}
