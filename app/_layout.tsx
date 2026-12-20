import "../global.css";
import { translate } from "@/src/i18n/core";
import { LogtoProvider, Prompt, useLogto } from "@logto/rn";
import type { UnauthorizedContext } from "@neta-art/cohub";
import { useFonts } from "expo-font";
import { DarkTheme, DefaultTheme, ThemeProvider } from "expo-router";
// The route param a zoom Link pushes with; `SplitStack` reads its no-animation sibling the same way.
import { INTERNAL_EXPO_ROUTER_ZOOM_TRANSITION_SOURCE_ID_PARAM_NAME } from "expo-router/build/navigationParams";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LogBox, Platform, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import "react-native-reanimated";
import { AuthScreen } from "@/src/auth/AuthScreen";
import { AccountContext, type AccountContextValue } from "@/src/auth/account-context";
import {
  EMPTY_ACCOUNT_REGISTRY,
  accountIdFor,
  accountUserKey,
  getActiveAccount,
  removeAccount,
  sortAccounts,
  switchActiveAccount,
  upsertAccount,
  vaultSlotFor,
  type AccountRegistry,
} from "@/src/auth/accounts";
import {
  copySlotTokens,
  deleteVaultSlot,
  hasVaultTokens,
  loadAccountRegistry,
  restoreTokensToActive,
  saveAccountRegistry,
  snapshotActiveTokens,
} from "@/src/auth/account-vault";
import { StagingLogtoClient } from "@/src/auth/staging-client";
import { userFromClaims } from "@/src/auth/current-user";
import { offlineAccessToken, offlineSnapshot, OFFLINE_SNAPSHOT_USER_UUID } from "@/src/auth/e2e-session";
import type { ProfileClaims } from "@/src/auth/profile-session.types";
import { connectWebSession, getWebAccessToken, type WebViewer } from "@/src/auth/web-session";
import { AppUpdateBanner } from "@/src/components/AppUpdateBanner";
import { ToastProvider } from "@/src/components/Toast";
import { GlassMenuWarmup } from "@/src/ui/MorphMenuSurface";
import { config, defaultEnvironment, resolveConfig, setActiveEnvironment, type CohubEnvironment } from "@/src/config";
import { AppProvider } from "@/src/data/context";
import { loadEnvironmentPreference, saveEnvironmentPreference } from "@/src/data/environment-preference";
import { clearUserCache } from "@/src/data/local-db";
import { LocaleProvider, useTranslation } from "@/src/i18n";
import { useAppTheme } from "@/src/theme";
import { LoadingState } from "@/src/ui/Loader";
import { PLATFORM_FONT_FAMILIES } from "@/src/ui/platform-fonts";
import { useUniwindThemeSync } from "@/src/design/uniwind-theme";
import { NativeInteractionBridge } from "@/src/platform/NavigationBridge";
import { clearLauncherShortcuts } from "@/src/platform/quick-actions";
import { LauncherShortcuts } from "@/src/components/LauncherShortcuts";
import { SplitStack } from "@/src/components/SplitStack";
import { useRootScreenOrientation } from "@/src/platform/orientation";
import { signOutDeviceRuntime } from "@/src/platform/device-runtime";
// Configures Android's back gesture before the first screen mounts.
import "@/src/platform/predictive-back";
import { chatScrollTrace } from "@/src/data/chat-scroll-trace";
import { record as recordDebugEvent, useDebugDiagnosticsLifecycle } from "@/src/data/debug-session";
import { useFrameProbe } from "@/src/components/useFrameProbe";
import { globalTouchHandlers, installInteractionInstrumentation, useRouteTracking } from "@/src/data/interaction-trace";

export { ErrorBoundary } from "expo-router";

// Install network, error and console capture before the first render starts any request.
installInteractionInstrumentation();

// `scripts/ui-snapshots.mjs` serves a dev bundle; warning toasts would cover the screenshots.
if (__DEV__ && process.env.EXPO_PUBLIC_UI_SNAPSHOTS === "1") LogBox.ignoreAllLogs();

export const unstable_settings = {
  initialRouteName: "(tabs)",
};

SplashScreen.preventAutoHideAsync();

const logtoConfig = (environment: CohubEnvironment) => {
  const resolved = resolveConfig(environment);
  return {
    endpoint: resolved.authEndpoint,
    appId: resolved.logtoAppId,
    scopes: ["openid", "offline_access", "profile", "email"],
    resources: [resolved.apiResource],
  };
};

function withTimeout<T>(promise: Promise<T>, label: string, timeoutMs = 10_000, onTimeout?: () => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      onTimeout?.();
      reject(new Error(`${label} timed out after ${timeoutMs / 1000} seconds`));
    }, timeoutMs);
  });
  return Promise.race([promise, timeout]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

export default function RootLayout() {
  useUniwindThemeSync();
  // Code blocks, the file viewer, and the code editor all reference "SpaceMono";
  // keep the splash up until the bundled font is registered.
  const [fontsLoaded, fontError] = useFonts({ SpaceMono: require("../assets/fonts/SpaceMono-Regular.ttf") });
  const [platformFontsLoaded, platformFontError] = useFonts(PLATFORM_FONT_FAMILIES);
  if ((!fontsLoaded && !fontError) || (!platformFontsLoaded && !platformFontError)) return null;
  return <LocaleProvider><TracedRoot>{Platform.OS === "web" ? <WebRoot /> : <AuthEnvironmentRoot />}</TracedRoot></LocaleProvider>;
}

/** The root view sees every touch no nested view consumes, so blank-space taps reach the log. */
function TracedRoot({ children }: { children: React.ReactNode }) {
  return <View style={{ flex: 1 }} {...globalTouchHandlers}>{children}</View>;
}

/** Resolves the sign-in environment and saved account registry before any request runs, then owns the Logto client for it. */
function AuthEnvironmentRoot() {
  const [environment, setEnvironment] = useState<CohubEnvironment | null>(null);
  const [registry, setRegistry] = useState<AccountRegistry>(EMPTY_ACCOUNT_REGISTRY);
  const registryRef = useRef<AccountRegistry>(EMPTY_ACCOUNT_REGISTRY);
  const [sessionRevision, setSessionRevision] = useState(0);

  useEffect(() => {
    let active = true;
    void Promise.all([
      loadAccountRegistry().catch(() => EMPTY_ACCOUNT_REGISTRY),
      loadEnvironmentPreference().catch(() => null),
    ]).then(([loadedRegistry, preference]) => {
      if (!active) return;
      const activeAccount = getActiveAccount(loadedRegistry);
      const selected = activeAccount?.environment ?? preference ?? defaultEnvironment;
      recordDebugEvent("auth.environment", {
        environment: selected,
        fromPreference: preference !== null,
        savedAccounts: loadedRegistry.accounts.length,
      });
      registryRef.current = loadedRegistry;
      setActiveEnvironment(selected);
      setRegistry(loadedRegistry);
      setEnvironment(selected);
    });
    return () => {
      active = false;
    };
  }, []);

  const selectEnvironment = useCallback((next: CohubEnvironment) => {
    recordDebugEvent("auth.environment", { environment: next, fromPreference: true });
    setActiveEnvironment(next);
    setEnvironment(next);
    void saveEnvironmentPreference(next).catch(() => undefined);
  }, []);

  const updateRegistry = useCallback(async (updater: (current: AccountRegistry) => AccountRegistry) => {
    const next = updater(registryRef.current);
    registryRef.current = next;
    setRegistry(next);
    await saveAccountRegistry(next);
    return next;
  }, []);

  const activateSession = useCallback((next: CohubEnvironment) => {
    recordDebugEvent("auth.account_switch", { environment: next });
    setActiveEnvironment(next);
    setEnvironment(next);
    setSessionRevision((revision) => revision + 1);
    void saveEnvironmentPreference(next).catch(() => undefined);
  }, []);

  const clientConfig = useMemo(() => environment ? logtoConfig(environment) : null, [environment]);
  if (!environment || !clientConfig) return <LoadingScreen />;

  // Changing `sessionRevision` remounts LogtoProvider so a newly restored account gets a fresh
  // LogtoClient; toggling environment on AuthScreen leaves `sessionRevision` untouched so the
  // login screen does not flash a loading state.
  return (
    <LogtoProvider key={sessionRevision} config={clientConfig}>
      <NativeRoot
        environment={environment}
        registry={registry}
        registryRef={registryRef}
        onUpdateRegistry={updateRegistry}
        onSelectEnvironment={selectEnvironment}
        onActivateSession={activateSession}
      />
    </LogtoProvider>
  );
}

function NativeRoot({
  environment,
  registry,
  registryRef,
  onUpdateRegistry,
  onSelectEnvironment,
  onActivateSession,
}: {
  environment: CohubEnvironment;
  registry: AccountRegistry;
  registryRef: React.RefObject<AccountRegistry>;
  onUpdateRegistry: (updater: (current: AccountRegistry) => AccountRegistry) => Promise<AccountRegistry>;
  onSelectEnvironment: (environment: CohubEnvironment) => void;
  onActivateSession: (environment: CohubEnvironment) => void;
}) {
  useDebugDiagnosticsLifecycle();
  useFrameProbe();
  const { client, isInitialized, isAuthenticated, signIn, signOut } = useLogto();
  const theme = useAppTheme();
  const [authLoading, setAuthLoading] = useState(false);
  const [accountBusy, setAccountBusy] = useState(false);
  const [authFailure, setAuthFailure] = useState<{ environment: CohubEnvironment; message: string } | null>(null);
  const [identity, setIdentity] = useState<{ authenticated: boolean; uuid: string | null }>(() => ({ authenticated: isAuthenticated, uuid: null }));
  const [identityAttempt, setIdentityAttempt] = useState(0);
  const authSessionVersionRef = useRef(0);
  const sessionRejectionHandledRef = useRef(false);
  const accountBusyRef = useRef(false);
  const signOutRef = useRef(signOut);
  const environmentRef = useRef(environment);
  const identityUuidRef = useRef(identity.uuid);
  // A failure belongs to the environment it happened in, so switching drops it without an effect.
  const authError = authFailure?.environment === environment ? authFailure.message : null;

  useEffect(() => {
    signOutRef.current = signOut;
    environmentRef.current = environment;
    identityUuidRef.current = identity.uuid;
  }, [environment, identity.uuid, signOut]);

  // A new auth session invalidates 401s raised against the previous one. Clear the one-shot
  // guard only on a fresh sign-in, so signing out does not re-trigger behind the login screen.
  useEffect(() => {
    authSessionVersionRef.current += 1;
    if (isAuthenticated) sessionRejectionHandledRef.current = false;
  }, [environment, identity.uuid, isAuthenticated]);

  const rejectSession = useCallback((message: string) => {
    // Never let a background request reject/wipe the active account while an account switch,
    // add-account flow, or intentional sign-out is in progress.
    if (accountBusyRef.current || sessionRejectionHandledRef.current) return;
    sessionRejectionHandledRef.current = true;
    setAuthFailure({ environment: environmentRef.current, message });
    void (async () => {
      const currentUuid = identityUuidRef.current;
      const currentEnv = environmentRef.current;
      const rejectedId = registryRef.current.activeAccountId ?? (currentUuid ? accountIdFor(currentEnv, currentUuid) : null);
      if (rejectedId) {
        const rejected = registryRef.current.accounts.find((account) => account.id === rejectedId);
        if (rejected) {
          await deleteVaultSlot(vaultSlotFor(rejected.environment, rejected.userUuid)).catch(() => undefined);
          // Leave activeAccountId null so AuthScreen stays visible with the rejection message and saved accounts.
          await onUpdateRegistry((current) => ({
            activeAccountId: null,
            accounts: current.accounts.filter((account) => account.id !== rejected.id),
          })).catch(() => undefined);
        }
      }
      await signOutRef.current();
    })().catch((error) => {
      console.warn("[mobile-auth] sign out after a rejected session failed", error);
    });
  }, [onUpdateRegistry, registryRef]);

  const getAuthSessionVersion = useCallback(() => authSessionVersionRef.current, []);

  const onUnauthorized = useCallback((context: UnauthorizedContext) => {
    // A 401 from an auth session the app already replaced must not sign out the new one.
    if (context.authSessionVersion !== undefined && context.authSessionVersion !== authSessionVersionRef.current) return;
    rejectSession(translate("data.signInRejected"));
  }, [rejectSession]);

  useEffect(() => {
    let active = true;
    if (offlineSnapshot) return;
    if (!isAuthenticated) {
      void Promise.resolve().then(() => {
        if (active) setIdentity({ authenticated: false, uuid: null });
      });
      return () => { active = false; };
    }
    void withTimeout(client.getAccessTokenClaims(config.apiResource), "Reading account identity").then(async (claims) => {
      const userUuid = typeof claims.talesofai_uuid === "string" && claims.talesofai_uuid.trim()
        ? claims.talesofai_uuid.trim()
        : null;
      if (!userUuid) throw new Error(translate("data.identityMissing"));
      const idClaims = await client.getIdTokenClaims().catch(() => ({} as ProfileClaims));
      const profile = userFromClaims(idClaims as ProfileClaims);
      const appId = resolveConfig(environment).logtoAppId;
      await snapshotActiveTokens(appId, vaultSlotFor(environment, userUuid)).catch(() => undefined);
      const currentRegistry = registryRef.current;
      const targetId = accountIdFor(environment, userUuid);
      const existing = currentRegistry.accounts.find((account) => account.id === targetId);
      const needsCommit = !existing
        || currentRegistry.activeAccountId !== targetId
        || existing.name !== profile.name
        || existing.email !== profile.email
        || existing.avatar !== profile.avatar;
      if (needsCommit) {
        await onUpdateRegistry((current) => upsertAccount(
          current,
          { environment, userUuid, name: profile.name, email: profile.email, avatar: profile.avatar },
          { activate: true },
        )).catch(() => undefined);
      }
      if (active) {
        setAuthFailure(null);
        setIdentity({ authenticated: true, uuid: userUuid });
      }
    }).catch((error) => {
      if (active) {
        setAuthFailure({ environment, message: error instanceof Error ? error.message : "Unable to read your account" });
        setIdentity({ authenticated: true, uuid: null });
      }
    });
    return () => { active = false; };
  }, [client, environment, identityAttempt, isAuthenticated, onUpdateRegistry, registryRef]);

  const getAccessToken = useCallback(async (options?: { forceRefresh?: boolean }) => {
    if (options?.forceRefresh) {
      try {
        await client.clearAccessToken();
      } catch (error) {
        console.warn("[mobile-auth] failed to clear the cached access token", error);
      }
    }
    let timedOut = false;
    try {
      return await withTimeout(client.getAccessToken(config.apiResource), "Loading sign-in token", 10_000, () => { timedOut = true; });
    } catch (error) {
      // Never report a dead refresh token as a generic request timeout. A slow auth endpoint
      // may recover on its own, but a rejected token needs the user to sign in again.
      console.warn("[mobile-auth] could not read an access token", error);
      if (!timedOut && !accountBusyRef.current) rejectSession(translate("data.signInUnavailable"));
      return null;
    }
  }, [client, rejectSession]);

  const handleSignIn = useCallback(async () => {
    recordDebugEvent("auth.sign_in", { phase: "start", authenticated: isAuthenticated });
    setAuthLoading(true);
    setAuthFailure(null);
    try {
      if (isAuthenticated) await signOut();
      await signIn(config.redirectUri);
      setIdentityAttempt((attempt) => attempt + 1);
    } catch (error) {
      recordDebugEvent("auth.sign_in", { phase: "failed", message: error instanceof Error ? error.message : String(error) });
      setAuthFailure({ environment, message: error instanceof Error ? error.message : "Sign in was not completed" });
    } finally {
      recordDebugEvent("auth.sign_in", { phase: "end" });
      setAuthLoading(false);
    }
  }, [environment, isAuthenticated, signIn, signOut]);

  const switchAccount = useCallback(async (accountId: string) => {
    if (accountBusyRef.current) return;
    const currentRegistry = registryRef.current;
    const target = currentRegistry.accounts.find((account) => account.id === accountId);
    if (!target) return;
    if (target.id === currentRegistry.activeAccountId && isAuthenticated && identityUuidRef.current === target.userUuid) {
      return;
    }
    accountBusyRef.current = true;
    setAccountBusy(true);
    try {
      const targetSlot = vaultSlotFor(target.environment, target.userUuid);
      if (!(await hasVaultTokens(targetSlot))) {
        await onUpdateRegistry((current) => removeAccount(current, target.id).registry);
        throw new Error(translate("accounts.sessionExpired"));
      }
      authSessionVersionRef.current += 1;
      const currentActive = getActiveAccount(registryRef.current);
      if (currentActive && isAuthenticated) {
        await snapshotActiveTokens(
          resolveConfig(currentActive.environment).logtoAppId,
          vaultSlotFor(currentActive.environment, currentActive.userUuid),
        );
      }
      await restoreTokensToActive(targetSlot, resolveConfig(target.environment).logtoAppId);
      await onUpdateRegistry((current) => switchActiveAccount(current, target.id));
      signOutDeviceRuntime();
      clearLauncherShortcuts();
      setAuthFailure(null);
      onActivateSession(target.environment);
    } finally {
      accountBusyRef.current = false;
      setAccountBusy(false);
    }
  }, [isAuthenticated, onActivateSession, onUpdateRegistry, registryRef]);

  const addAccount = useCallback(async (targetEnvironment: CohubEnvironment): Promise<{ cancelled?: boolean }> => {
    if (accountBusyRef.current) return { cancelled: true };
    accountBusyRef.current = true;
    setAccountBusy(true);
    const targetResolved = resolveConfig(targetEnvironment);
    const stagingSlot = `cohub.staging.${Date.now().toString(36)}`;
    // Sign into an isolated staging slot so the active account's `logto.<appId>.*` tokens
    // stay intact while the browser is open and background requests cannot trigger rejectSession.
    const stagingClient = new StagingLogtoClient(logtoConfig(targetEnvironment), stagingSlot);
    try {
      recordDebugEvent("auth.add_account", { phase: "start", environment: targetEnvironment });
      await stagingClient.signIn({
        redirectUri: targetResolved.redirectUri,
        prompt: [Prompt.Login, Prompt.Consent],
      });
      // Ensure the staging client fetches a fresh access token using the newly signed-in refresh token.
      await stagingClient.clearAccessToken();
      const accessClaims = await withTimeout(
        stagingClient.getAccessTokenClaims(targetResolved.apiResource),
        "Reading account identity",
      );
      const userUuid = typeof accessClaims.talesofai_uuid === "string" && accessClaims.talesofai_uuid.trim()
        ? accessClaims.talesofai_uuid.trim()
        : null;
      if (!userUuid) throw new Error(translate("data.identityMissing"));
      const idClaims = await stagingClient.getIdTokenClaims().catch(() => ({} as ProfileClaims));
      const profile = userFromClaims(idClaims as ProfileClaims);
      const newVaultSlot = vaultSlotFor(targetEnvironment, userUuid);
      await copySlotTokens(stagingSlot, newVaultSlot);

      // Now atomically snapshot the outgoing account and promote the new account into the active slot.
      authSessionVersionRef.current += 1;
      const currentActive = getActiveAccount(registryRef.current);
      if (currentActive && isAuthenticated) {
        await snapshotActiveTokens(
          resolveConfig(currentActive.environment).logtoAppId,
          vaultSlotFor(currentActive.environment, currentActive.userUuid),
        );
      }
      await restoreTokensToActive(newVaultSlot, targetResolved.logtoAppId);
      await onUpdateRegistry((current) => upsertAccount(
        current,
        { environment: targetEnvironment, userUuid, name: profile.name, email: profile.email, avatar: profile.avatar },
        { activate: true },
      ));
      signOutDeviceRuntime();
      clearLauncherShortcuts();
      setAuthFailure(null);
      recordDebugEvent("auth.add_account", { phase: "end", environment: targetEnvironment });
      onActivateSession(targetEnvironment);
      return {};
    } catch (error) {
      const sessionType = stagingClient.authSessionResult?.type;
      if (sessionType === "cancel" || sessionType === "dismiss") {
        recordDebugEvent("auth.add_account", { phase: "cancelled", environment: targetEnvironment });
        return { cancelled: true };
      }
      recordDebugEvent("auth.add_account", {
        phase: "failed",
        environment: targetEnvironment,
        message: error instanceof Error ? error.message : String(error),
      });
      throw error;
    } finally {
      await deleteVaultSlot(stagingSlot).catch(() => undefined);
      accountBusyRef.current = false;
      setAccountBusy(false);
    }
  }, [isAuthenticated, onActivateSession, onUpdateRegistry, registryRef]);

  const signOutCurrentAccount = useCallback(async (options?: { clearCache?: () => Promise<void> }) => {
    if (accountBusyRef.current) return;
    accountBusyRef.current = true;
    setAccountBusy(true);
    try {
      authSessionVersionRef.current += 1;
      if (options?.clearCache) {
        await options.clearCache();
      }
      await signOut();
      const currentUuid = identityUuidRef.current;
      const currentId = registryRef.current.activeAccountId
        ?? (currentUuid ? accountIdFor(environmentRef.current, currentUuid) : null);
      if (currentId) {
        const current = registryRef.current.accounts.find((account) => account.id === currentId);
        if (current) {
          await deleteVaultSlot(vaultSlotFor(current.environment, current.userUuid)).catch(() => undefined);
          let nextActive = null as ReturnType<typeof removeAccount>["nextActive"];
          await onUpdateRegistry((reg) => {
            const result = removeAccount(reg, current.id);
            nextActive = result.nextActive;
            return result.registry;
          });
          signOutDeviceRuntime();
          clearLauncherShortcuts();
          if (nextActive && (await hasVaultTokens(vaultSlotFor(nextActive.environment, nextActive.userUuid)))) {
            await restoreTokensToActive(
              vaultSlotFor(nextActive.environment, nextActive.userUuid),
              resolveConfig(nextActive.environment).logtoAppId,
            );
            onActivateSession(nextActive.environment);
          }
        }
      }
    } finally {
      accountBusyRef.current = false;
      setAccountBusy(false);
    }
  }, [onActivateSession, onUpdateRegistry, registryRef, signOut]);

  const removeSavedAccount = useCallback(async (accountId: string, options?: { clearCache?: () => Promise<void> }) => {
    const currentRegistry = registryRef.current;
    if (accountId === currentRegistry.activeAccountId && isAuthenticated) {
      await signOutCurrentAccount(options);
      return;
    }
    if (accountBusyRef.current) return;
    const target = currentRegistry.accounts.find((account) => account.id === accountId);
    if (!target) return;
    accountBusyRef.current = true;
    setAccountBusy(true);
    try {
      await clearUserCache(accountUserKey(target.environment, target.userUuid)).catch(() => undefined);
      await deleteVaultSlot(vaultSlotFor(target.environment, target.userUuid)).catch(() => undefined);
      await onUpdateRegistry((current) => removeAccount(current, target.id).registry);
    } finally {
      accountBusyRef.current = false;
      setAccountBusy(false);
    }
  }, [isAuthenticated, onUpdateRegistry, registryRef, signOutCurrentAccount]);

  const sortedAccounts = useMemo(
    () => sortAccounts(registry.accounts, registry.activeAccountId),
    [registry.accounts, registry.activeAccountId],
  );
  const activeAccount = useMemo(() => getActiveAccount(registry), [registry]);

  const accountContextValue = useMemo<AccountContextValue>(() => ({
    accounts: sortedAccounts,
    activeAccount,
    environment,
    busy: accountBusy,
    switchAccount,
    addAccount,
    signOutCurrentAccount,
    removeSavedAccount,
  }), [accountBusy, activeAccount, addAccount, environment, removeSavedAccount, signOutCurrentAccount, sortedAccounts, switchAccount]);

  useEffect(() => {
    if (isInitialized) void SplashScreen.hideAsync();
  }, [isInitialized]);

  // Signing out must not leave this device serving the previous account's folders or showing its Chat titles.
  useEffect(() => {
    if (!isInitialized || isAuthenticated) return;
    signOutDeviceRuntime();
    clearLauncherShortcuts();
  }, [isAuthenticated, isInitialized]);

  if (!isInitialized) return <LoadingScreen />;
  if (offlineSnapshot) return (
    <AccountContext.Provider value={accountContextValue}>
      <AppProvider key="offline-snapshot" userUuid={OFFLINE_SNAPSHOT_USER_UUID} getAccessToken={offlineAccessToken} getAuthSessionVersion={getAuthSessionVersion} onUnauthorized={onUnauthorized}><Navigation theme={theme} /></AppProvider>
    </AccountContext.Provider>
  );
  if (!isAuthenticated || (authError && !identity.uuid)) return (
    <AccountContext.Provider value={accountContextValue}>
      <AuthScreen
        environment={environment}
        onSelectEnvironment={onSelectEnvironment}
        onSignIn={handleSignIn}
        loading={authLoading || accountBusy}
        error={authError}
        savedAccounts={sortedAccounts}
        onSwitchAccount={(accountId) => {
          void switchAccount(accountId).catch((error) => {
            setAuthFailure({ environment, message: error instanceof Error ? error.message : translate("accounts.switchError") });
          });
        }}
      />
    </AccountContext.Provider>
  );
  if (identity.authenticated !== isAuthenticated || !identity.uuid) return <LoadingScreen />;
  return (
    <AccountContext.Provider value={accountContextValue}>
      <AppProvider key={`${environment}:${identity.uuid}`} userUuid={identity.uuid} getAccessToken={getAccessToken} getAuthSessionVersion={getAuthSessionVersion} onUnauthorized={onUnauthorized}><Navigation theme={theme} /></AppProvider>
    </AccountContext.Provider>
  );
}

/** Marks a scrolling element for the moment it moves, so global.css shows its scrollbar only then (and on hover). */
function markScrolling() {
  const timers = new Map<Element, ReturnType<typeof setTimeout>>();
  const onScroll = (event: Event) => {
    const element = event.target instanceof Element ? event.target : document.documentElement;
    if (!element.hasAttribute("data-scrolling")) element.setAttribute("data-scrolling", "");
    clearTimeout(timers.get(element));
    timers.set(element, setTimeout(() => { timers.delete(element); element.removeAttribute("data-scrolling"); }, 800));
  };
  document.addEventListener("scroll", onScroll, { capture: true, passive: true });
  return () => {
    document.removeEventListener("scroll", onScroll, { capture: true });
    for (const timer of timers.values()) clearTimeout(timer);
  };
}

/** In the browser the Cohub page hosting the App signs the viewer in; see `src/auth/web-session.ts`. */
function WebRoot() {
  const theme = useAppTheme();
  const [session, setSession] = useState<{ viewer: WebViewer | null; error: string | null; loading: boolean }>({ viewer: null, error: null, loading: true });

  const connect = useCallback(() => connectWebSession().then(
    (viewer) => setSession({ viewer, error: null, loading: false }),
    (error: unknown) => setSession({ viewer: null, error: error instanceof Error ? error.message : String(error), loading: false }),
  ), []);
  const retry = useCallback(async () => {
    setSession({ viewer: null, error: null, loading: true });
    await connect();
  }, [connect]);

  useEffect(() => { void connect(); }, [connect]);
  useEffect(() => { void SplashScreen.hideAsync(); }, []);
  useEffect(() => markScrolling(), []);
  const onUnauthorized = useCallback(() => setSession({ viewer: null, error: translate("data.signInRejected"), loading: false }), []);
  const getAuthSessionVersion = useCallback(() => 0, []);

  if (session.viewer) return <AppProvider key={session.viewer.uuid} userUuid={session.viewer.uuid} getAccessToken={getWebAccessToken} getAuthSessionVersion={getAuthSessionVersion} onUnauthorized={onUnauthorized}><Navigation theme={theme} /></AppProvider>;
  if (session.loading) return <LoadingScreen />;
  return <AuthScreen environment="prod" onSelectEnvironment={() => undefined} onSignIn={retry} loading={false} error={session.error} />;
}

function Navigation({ theme }: { theme: ReturnType<typeof useAppTheme> }) {
  const { t } = useTranslation();
  const rootScreenOrientation = useRootScreenOrientation();
  useRouteTracking();
  // The authenticated navigation tree owns the lifetime of diagnostic recordings.
  useEffect(() => () => chatScrollTrace.reset(), []);
  const navigationTheme = theme.mode === "dark" ? DarkTheme : DefaultTheme;
  return <ThemeProvider value={{ ...navigationTheme, colors: { ...navigationTheme.colors, background: theme.colors.background, card: theme.colors.background, text: theme.colors.text, border: theme.colors.border, primary: theme.colors.accent } }}>
    {/* design-system: the root and navigator backgrounds are native props that only take JS colors. */}
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: theme.colors.background }}>
      {/* Edge to edge on Android: the keyboard frame is measured against the whole window. */}
      <KeyboardProvider statusBarTranslucent navigationBarTranslucent>
      <StatusBar style={theme.mode === "dark" ? "light" : "dark"} />
      <NativeInteractionBridge />
      <LauncherShortcuts />
      <ToastProvider>
        <GlassMenuWarmup />
        <View className="flex-1">
          {/* Deeper screens use the platform transition: the iOS push (with its interactive back
              swipe) and Android's own forward animation. Overriding it replaces a platform behavior
              with an imitation. */}
          {/* A wide window draws the tab app and the routes above it side by side (`SplitStack`). */}
          {/* design-system: navigator contentStyle is a native prop */}
          <SplitStack screenOptions={{ headerShown: false, orientation: rootScreenOrientation, contentStyle: { backgroundColor: theme.colors.background } }}>
            <SplitStack.Screen name="(tabs)" />
            <SplitStack.Screen name="chat/[sessionId]" />
            <SplitStack.Screen name="space/[spaceId]" />
            <SplitStack.Screen name="space/[spaceId]/files" />
            <SplitStack.Screen name="space/[spaceId]/file" />
            <SplitStack.Screen name="work/[appId]" />
            {/* The viewer floats over the screen it opened from and animates itself in and out; only the iOS zoom Link keeps the system zoom. */}
            {/* design-system: the photo viewer is black in every theme so images read true. */}
          <SplitStack.Screen name="image-viewer" options={({ route }) => Platform.OS === "ios" && (route.params as Record<string, unknown> | undefined)?.[INTERNAL_EXPO_ROUTER_ZOOM_TRANSITION_SOURCE_ID_PARAM_NAME] ? { contentStyle: { backgroundColor: "#000000" } } : { presentation: "transparentModal", animation: "none", contentStyle: { backgroundColor: "transparent" } }} />
            <SplitStack.Screen name="new-chat" options={{ title: t("route.newChat"), presentation: "modal", animation: Platform.OS === "ios" ? "default" : "slide_from_bottom" }} />
            <SplitStack.Screen name="appearance" options={{ title: t("route.appearance") }} />
            <SplitStack.Screen name="language" options={{ title: t("route.language") }} />
            <SplitStack.Screen name="about" options={{ title: t("route.about") }} />
            <SplitStack.Screen name="licenses/index" options={{ title: t("route.licenses") }} />
            <SplitStack.Screen name="licenses/[name]" options={{ title: t("route.licenses") }} />
            <SplitStack.Screen name="trending" options={{ title: t("activity.trending") }} />
            <SplitStack.Screen name="inbox" options={{ title: t("route.inbox") }} />
            <SplitStack.Screen name="debug/index" options={{ title: t("route.debug") }} />
            <SplitStack.Screen name="debug/chat-scroll" options={{ title: "Scroll Diagnostics" }} />
            <SplitStack.Screen name="debug/bubble-layout" options={{ title: "Bubble Layout" }} />
            <SplitStack.Screen name="debug/streaming" options={{ title: t("route.streaming") }} />
            <SplitStack.Screen name="debug/bubbles" options={{ title: t("route.bubbles") }} />
            <SplitStack.Screen name="debug/updates" options={{ title: t("route.updates") }} />
            <SplitStack.Screen name="debug/cache" options={{ title: t("route.cache") }} />
            <SplitStack.Screen name="debug/composer" options={{ title: t("route.composer") }} />
          <SplitStack.Screen name="debug/connection" options={{ title: t("route.connection") }} />
          <SplitStack.Screen name="debug/links" options={{ title: t("route.links") }} />
          <SplitStack.Screen name="debug/i18n" options={{ title: t("route.i18n") }} />
          <SplitStack.Screen name="debug/identity" options={{ title: t("route.identity") }} />
            <SplitStack.Screen name="debug/tools" options={{ title: t("route.tools") }} />
            <SplitStack.Screen name="debug/markdown" options={{ title: t("route.markdown") }} />
            <SplitStack.Screen name="debug/list" options={{ title: t("route.longList") }} />
            <SplitStack.Screen name="debug/ui" options={{ title: "UI Catalog" }} />
            <SplitStack.Screen name="debug/chat" options={{ title: "Chat Fixtures" }} />
            <SplitStack.Screen name="debug/bot" options={{ title: "主 Bot" }} />
            <SplitStack.Screen name="debug/bot-list" options={{ title: "Bots" }} />
          </SplitStack>
          <AppUpdateBanner />
        </View>
      </ToastProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  </ThemeProvider>;
}

function LoadingScreen() {
  return <View className="flex-1 bg-background"><LoadingState /></View>;
}
