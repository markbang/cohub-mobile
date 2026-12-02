# Releasing Cohub Mobile

## Overview

The repository does not require Expo Application Services (EAS) for builds.

1. `CI` validates every PR and push to `main`. On pull requests and manual runs it also exports Android and iOS JavaScript bundles in parallel with the quality checks; on `main`, Publish OTA exports them.
2. `Native CI` is a manual dispatch that compiles Android debug APKs and an iOS simulator app for internal validation. It does not run on pull requests or `main` pushes.
3. `Release Please` maintains a version/changelog PR from Conventional Commits.
4. Pushing a stable `vX.Y.Z` tag starts `Native Tag Release`: signed Android APKs are attached to the GitHub Release, and a signed iOS IPA is uploaded to TestFlight. Both platforms record their OTA fingerprints. Release Please creates the version tag when its release PR is merged; it does not start a separate native build.

An ordinary `main` push runs quality checks, security checks, Release Please, and production Android and iOS OTA. It does not compile native packages unless it produces a release tag. Every stable release tag, including a PATCH tag, starts both native distributions. Keep JS-only work on `main` without creating a tag until a native release is intended. Native CI remains available as a manual validation run.

Expo is used as the open-source React Native toolchain and for native modules. `expo prebuild` generates standard Gradle and Xcode projects inside CI. No Expo subscription or EAS project is required.

## v2.2.0 native baseline

This release consolidates the SDK 57 patch updates on Expo 57.0.22, Expo Router 57.0.21, and Logto RN 1.3.0. SDK 58 is still a preview and is not part of this release. React and the React Native libraries stay on Expo's supported SDK 57 versions.

Migration: install the new same-key Android APK; do not bypass the OTA fingerprint check for older binaries. Validate sign-in, deep links, chat selection/scroll diagnostics, clipboard, files, and voice on device. iOS needs a separately built and validated native distribution before claiming the new baseline.

Logto 1.3 supports SDK 57 peer dependencies, so `npm ci` no longer uses `legacy-peer-deps`. The `react-dom` override tracks `$react` because Expo Router's transitive web peers otherwise select React DOM 19.3 against SDK 57's React 19.2.3; this does not add a web target. Batch future native dependency updates into planned APK releases, leaving JS-only changes on the installed native baseline for OTA.

## SDK 58 native baseline

The next native release moves to Expo SDK 58 (React Native 0.88, React 19.3). It changes the native fingerprint, so it needs a new APK/IPA before OTA can target it; older binaries keep their SDK 57 runtime.

- `@logto/rn` 1.3.0 caps its `expo-crypto`, `expo-secure-store`, and `expo-web-browser` peers at `<58`. Bun reports the mismatch as a warning and links the app's SDK 58 versions; the APIs Logto calls are unchanged.
- `react-native-gesture-handler` is pinned to 3.4.0 above SDK 58's `~3.3.0` and listed in `expo.install.exclude`: 3.3.0 crashes on Android with `IllegalStateException: Manually handled gesture had not been assigned to any detector` when a touch-cancel callback finishes its handler mid-cancellation (fixed upstream in #4584). Drop the exclusion once the SDK's expected version reaches 3.4.
- `fingerprint.config.js` sets `preset: "strict"`, because SDK 58's `balanced` default hashes native modules by version and would ignore edits to the vendored `modules/react-native-enriched-markdown`.
- `tsconfig.json` opts out of React Native's Strict TypeScript API with `react-native-legacy-deep-imports`. Migrate the ref types before React Native 0.89 removes the opt-out.
- Android release builds now enable R8 by default. Validate sign-in, the device Runtime, Work previews, notifications, and voice on a release APK.
- iOS prebuild now generates `SceneDelegate.swift` for the iOS 27 scene life cycle.

## Next native baseline

Native changes for the release after v2.3.1. Each one changes the fingerprint, so land them on `main` just before merging the release PR: OTA stops reaching installed binaries once they land.

- Bun replaces npm: `bun.lock` replaces `package-lock.json`, and the vendored `modules/react-native-enriched-markdown` and `modules/react-native-screens` install as workspaces. Native package versions are unchanged, but Bun hoists build tooling differently, which changes the fingerprint. `fingerprint.config.js` now skips package.json scripts, so later tooling script edits stay OTA-compatible.
- Expo SDK 58 patch versions match `bunx expo install --check` (Expo 58.0.19, Expo Router 58.0.26, Expo Updates 58.0.18). React stays on the SDK's 19.3.0, which React Native 0.88's renderer requires.
- iOS camera and microphone purpose strings also name Works, which can use them after the viewer allows it, and `locales/zh-Hans.json` translates the purpose strings for Chinese devices.
- New app icon, splash logo, and notification icon. The Android adaptive icon now draws its gradient from `android-icon-background.png` instead of a flat background color.
- iOS takes the Icon Composer icon `assets/images/cohub.icon` (Liquid Glass, dark, and tinted styles on iOS 26; Xcode 26 flattens it for older iOS). The launch screen shows the mascot on the app background (`#f6f3ee`, dark `#0c0a09`), and the notification accent is the icon's orange. Check the icon on the home screen in each style and the launch screen in both themes.
- `react-native-keyboard-controller` 1.22.7 (the SDK 58 version) follows the keyboard frame by frame on the UI thread on both platforms; `Screen keyboard` uses its `KeyboardAvoidingView` in place of the iOS listener view and React Native's Android one. Check the Chat composer opening and closing the keyboard, rotating, switching to a floating or split keyboard on iPad, and returning from the background with the keyboard up.
- Android predictive back is off again (`predictiveBackGestureEnabled: false`, shipped on in v2.3.3–v2.3.8). Expo Router's standard `Stack` (react-native-screens 4) does not implement predictive back, so with the flag on, system back skipped JS navigation and sent the app home from any screen (expo/expo#39092). With targetSdk 36, Android 16 forces predictive back unless `enableOnBackInvokedCallback` is `false`, and this flag is what sets it to `false`. Check the back gesture and the three-button back key on Android 14 and 16+ from a Chat, Settings, a sheet, an open menu, and the Space panels: each goes back one level, and only a tab root leaves the app.
- Android back gesture preview (`modules/cohub-predictive-back`, vendored `modules/react-native-screens`): with `predictiveBackGestureEnabled` on, Android 14+ drags a Chat and shows the screen under it as the back gesture runs; every back still reaches JS once. It is inert while the flag is off, and the flag stays off until a prototype APK passes on a device. `src/platform/predictive-back.ts` picks the routes, so widening them ships over OTA. Only the screen a Chat was pushed from previews: a Chat returned to from a deeper screen goes back without one. Check from Chat: cancel and commit from both edges, ten quick alternations, an open menu or Space panel, the image viewer and New Chat over a Chat, three-button back, and Android 13 and 16.
- The vendored Markdown renderer changes natively on both platforms: display math now survives R8 on Android, the long-press block menu on Android takes theme colors from `markdownStyle.contextMenu`, tables draw rows only inside a fixed rounded frame, and a code block without a language drops its header row and floats the copy button over the code. Check math, wide tables, and code blocks with and without a language in both themes, including inside user bubbles.
- The Chat timeline is drawn natively on both platforms (`modules/cohub-chat-timeline`): rows are JS-described node trees laid out with Yoga in a RecyclerView (Android) and a recycled scroll view (iOS). The vendored Markdown renderer gains a host path outside Fabric for it, and Android measures list spacer lines as tall as they are drawn. Binaries without the module keep the JS list, so the JS stays safe over OTA for older installs. Check a real Chat on both platforms: opening on the tail, streaming, sending, scrolling up through long replies and loading older turns, turn jumps and deep links, the keyboard, pull to refresh, images, and both themes.
- iOS draws the native Chat timeline again. In v2.3.8 and v2.3.9 every row bound a nil view before its type's first recycle (`[nil indexOfObjectPassingTest:]` returns 0, not `NSNotFound`), so every Chat opened blank; those binaries take the JS list over OTA (`src/platform/chat-timeline.ts`). `/debug/chat?native=1` prints the native layout counters. Check a real Chat as for the timeline above.
- iOS: each screen hands UIKit its largest vertical scroll view (`RNSScreen.registerContentScrollViewIfNeeded` in the vendored `modules/react-native-screens`), so the tab bar minimizes on scroll (`minimizeBehavior="onScrollDown"`). Check scrolling each tab root and a pushed list, and that a horizontal strip does not take over.
- Android: the native Chat timeline's list, rows, and node boxes ignore the view transitions react-native-screens starts on a screen it pops. A row recycled during the pop (a fling or jump to latest still running, or new rows arriving) kept its parent and crashed the app with `IllegalArgumentException: Scrapped or attached views may not be recycled` (v2.3.5–v2.3.7). Check backing out of a long Chat mid-fling, right after tapping jump to latest, and while a reply streams.
- `reference/cohub` moves to upstream `v2.96.0` (`431d1c8`), so Android builds a newer `sandboxd` (Go 1.27.2): paginated directory listings for large phone folders, listings that stay readable during concurrent writes, display plans (`display.act`, interrupt, handover), display recording, and read-only mounts mirrored from the cloud. The submodule is not a fingerprint input, so this alone does not stop OTA; it reaches users with the next APK. Recheck the device Runtime and screen sharing on a release APK.
- Works can ask for the viewer's location: iOS adds `NSLocationWhenInUseUsageDescription` (translated in `locales/zh-Hans.json`) and Android adds `ACCESS_COARSE_LOCATION` and `ACCESS_FINE_LOCATION`. A Work reaches `navigator.geolocation` only after the viewer allows it in the device sheet; the system prompt follows once for Cohub. Check a Work that reads the position on both platforms, allowing and declining.
- Android phone control (ported from upstream `apps/android`): on Android 14+, Cohub pairs with Wireless debugging once and starts a shell helper that gives each Space an agent screen of its own, mirrors the screen without a recording prompt and injects real input; a floating indicator offers Stop, Take over and Hand back. Without it (Android 11–13, no Wi-Fi, or never set up) the screen is still shared by recording with Accessibility input. Check pairing through the notification and in split screen, sharing in both modes, the agent screen, and that R8 keeps `HelperMain` on a release APK.
- The device Runtime offers `cohub` and `node` to what it runs, downloaded on demand rather than carried in the APK. Only the launcher ships (`lib/arm64-v8a/libcohub_cli.so`, from `modules/cohub-device-runtime/android/src/main/cli/cohub`); while the phone serves a Space, the app downloads what `src/data/device-cli.ts` pins (about 52 MB, SHA-256 checked) and runs it through `/system/bin/linker64`, since Android never executes files an app downloads. Publish a new CLI with the `Android CLI` workflow (an `android-cli-v<version>` prerelease, never `v*`), then pin its digests; that bump ships over OTA. arm64 only. Check on a release APK that `cohub --version` and `node -e` work in a Chat on a device Space. The build warns that it cannot strip `libcohub_cli.so` (a shell script) and packs it as is; that is expected.
- Home-screen quick actions (`expo-quick-actions`): New Chat and the three latest Chats, published by `src/components/LauncherShortcuts.tsx` and routed through `NavigationBridge` like any deep link; signing out clears them. Android draws the app's adaptive icon (`shortcut_icon`), iOS SF Symbols. Check long-pressing the icon on both platforms, cold and warm launch from a shortcut, and that shortcuts are empty after signing out.
- Pasting images, GIFs, and keyboard stickers into the composer attaches them (`expo-paste-input`, wrapping the composer `TextInput`); text pastes are unchanged. Check pasting a screenshot and a GIF on both platforms, and that the composer still grows, scrolls, and takes dictation as before.
- Android 13+ draws menus as Liquid Glass (`modules/cohub-glass-menu`, vendored from expo-glass-custom-menu): the trigger morphs into glass that refracts the screen behind it and the rows zoom in through it. Rows stay React Native views; below Android 13, under Reduce Motion or Reduce Transparency, and in binaries without the module, JS draws the previous menu. The glass reads expo-blur's target through Dimezis's package-private `BlurTarget.renderNode`, kept from R8 by `modules/cohub-glass-menu/android/proguard-rules.pro`. Check on a release APK that the glass shows the content behind it (not only the page color) in a Chat, the Chats filter, the attachment and model menus, and the Settings picker; the open and close speed; sliding through rows with a tick per row; TalkBack picking a row; and both themes.
- Android glass menus reuse one warmed renderer across opens (`modules/cohub-glass-menu/android/src/main/java/io/github/markbang/cohubmobile/glassmenu/render/GlassRendererPool.kt`); each open used to compile the glass shaders and warm its pipelines again. A select's menu fades in from its value as upstream draws a non-glass trigger (`sourceGlass`), instead of budding a glass drop out of it. Check opening a select and a bar menu right after launch and five times in a row, and the select's open and close in both themes.
- Android tablets turn in any orientation from launch (`plugins/android-orientation.js`). The manifest no longer locks portrait; MainActivity locks phones (smallest width under 600 dp) before the first frame. Before, a tablet launched in landscape was letterboxed into a portrait window that read as a phone, so the app never released it. Check launching a tablet in landscape and in portrait, and a phone held sideways at launch.
- Android receives shares (`expo-sharing`, `SEND`/`SEND_MULTIPLE` for `*/*`): another app's share opens New Chat, and the chosen Space's draft takes the text and files for the user to review; nothing is sent automatically. The iOS share extension stays off (`expo-sharing` `ios.enabled: false`): it needs an App Group, a `.expo-sharing-extension` App ID, and a second provisioning profile that `scripts/build-ios-release.mjs` does not sign yet. Check sharing a photo, several files, and a link from another app, with Cohub closed and open.
- The native Chat timeline plays one-shot node animations (`once` in `TimelineAnimation`, `modules/cohub-chat-timeline`): a keyed animation plays once per timeline on a row in the window, and a rebound, recycled, re-attached, or re-measured row skips it. Disclosures (a Turn's steps, tool calls, compaction summaries, messages between Bots) use it to turn their chevron and fade their contents in when toggled; the motion itself is JS. Check opening and closing a disclosure several times, scrolling it away and back, and toggling mid-animation, on both platforms and under Reduce Motion.

## One-time repository setup

### Android formal distribution

The current direct-download release path does not need a Google Play service account, but it does need one stable Android release keystore for formal APK signing. The same keystore must be used for every future version so Android can install updates over the previous version. The current `v1.1.0` APKs were signed with the old debug key and are not upgrade-compatible with the future formal-distribution key; uninstall `v1.1.0` before installing the first formally signed build.

Generate the keystore locally and keep a protected backup of both the file and its passwords:

```bash
keytool -genkeypair -v \
  -keystore cohub-release.keystore \
  -alias cohub-release \
  -storetype JKS \
  -keyalg RSA \
  -keysize 4096 \
  -validity 10000
```

Add the keystore and its metadata as GitHub Actions secrets:

```bash
base64 < cohub-release.keystore | tr -d '\n' | gh secret set ANDROID_KEYSTORE_BASE64 --repo markbang/cohub-mobile
gh secret set ANDROID_KEYSTORE_PASSWORD --repo markbang/cohub-mobile
gh secret set ANDROID_KEY_ALIAS --repo markbang/cohub-mobile --body cohub-release
gh secret set ANDROID_KEY_PASSWORD --repo markbang/cohub-mobile
```

The two password commands read their values interactively. Do not commit `cohub-release.keystore` or put it in the repository. Losing this keystore means future APKs cannot update an installed version.

Signing secrets are required for tag-triggered and manual native builds. Missing signing inputs fail the affected platform with an actionable error; they do not silently disable it. `NATIVE_AUTO_RELEASE_ENABLED` and `NATIVE_RELEASE_ON_VERSION_TAG` no longer control release behavior and can be removed from repository variables.

On a stable tag push, GitHub Actions builds four signed standalone Android release APKs on Ubuntu, one for each ABI, and attaches them to the GitHub Release. These packages include the JavaScript bundle and can start without a Metro development server:

```text
cohub-vX.Y.Z-android-arm64-v8a.apk
cohub-vX.Y.Z-android-armeabi-v7a.apk
cohub-vX.Y.Z-android-x86.apk
cohub-vX.Y.Z-android-x86_64.apk
```

Each APK contains only its own native libraries, so each download is much smaller than one universal APK. The files are named directly, so the downloaded filename includes the ABI. This is direct APK distribution, not a Google Play upload. iOS builds in parallel and uploads to TestFlight; the automatic Android path does not use a Google Play service account.

The first formally signed package must be produced by a new release created after this distribution workflow is merged. The existing `v1.1.0` APKs were produced before formal signing was enabled and use the old debug key; uninstall them before installing the first formally signed release. The manual run produces Actions artifacts and does not modify an existing GitHub Release.

### In-app Android updates

About > Application and the in-app update banner scan Yaota (`https://mobile.talesofai.com/api/apks`) for the newest signed APK for the device, so they only prompt when a new native package is required; JS-only releases stay silent and arrive through OTA. Native Tag Release attaches the four ABI APKs to the GitHub Release, then publishes the same files to Yaota. The app selects the device ABI, downloads the APK from Yaota into its private cache, verifies the published size and SHA-256 digest, and grants Android's package installer temporary access through a `content://` URI. The primary update action does not open a browser. Missing or malformed digests block installation.

Downloads show progress and can be cancelled. Failed or cancelled downloads are removed; a verified APK is retained for installation retries. Closing the installer does not snooze the release or count as a successful update. Android checks package/signature compatibility and requires user confirmation. The update sheet includes an Installation permission action for Android's "Install unknown apps" setting. Keep the same signing key for every release.

Migration: users must install a new signed native APK containing `expo-intent-launcher`, `expo-updates`, and `REQUEST_INSTALL_PACKAGES` once before they can use this flow. Existing installations cannot acquire these native capabilities through OTA. iOS package distribution is unchanged.

### Optional OTA service

`expo-updates` is installed, but OTA is disabled until `EXPO_PUBLIC_UPDATES_URL` is set to an absolute HTTPS Expo Updates protocol endpoint at native build time. `Native Release` reads the same-named GitHub repository variable for Android and iOS builds. A GitHub Release URL or ordinary JSON version manifest is not an OTA service.

- The client uses `ON_LOAD` with a zero startup wait: launch cached/embedded code, download an update in the background, and load it on a subsequent cold launch. It does not reload an active chat.
- `runtimeVersion` uses the `fingerprint` policy. `fingerprint.config.js` skips app version fields (`version`, `android.versionCode`, `ios.buildNumber`), so a Release Please version bump does not change the runtime and JS-only commits keep riding the installed binary. Changing Expo SDK, native dependencies, permissions, or other native configuration changes the fingerprint and requires a new APK or TestFlight build. Android and iOS fingerprints differ, so each platform publishes its own runtime.
- Use the same production environment values when building the native binary and exporting OTA bundles. `EXPO_PUBLIC_*` values are public.
- The deployed service is [markbang/yaota](https://github.com/markbang/yaota). The manifest endpoint is `https://mobile.talesofai.com/manifest`; the Worker serves content-addressed assets from the `expo-updates` R2 bucket through `/ota-assets/ID/HASH`. Repository variables `EXPO_PUBLIC_UPDATES_URL` and `OTA_SERVER` are configured.
- A push to `main` publishes production Android and iOS OTA automatically. The workflow exports that commit, resolves each platform's runtime from its installed native binary (`assets/fingerprint` in the latest arm64 APK, `cohub-ios-native-fingerprint.txt` from the newest release that has it), then uploads both platforms immediately. Android also downloads that same release's `cohub-android-native-fingerprint.txt` and compares the selected commit's source fingerprint before contacting the publisher. This protects the first OTA on a runtime, when the server has no baseline yet; the embedded runtime and source fingerprint are separate values. A missing iOS fingerprint fails the iOS export job only; Android publishing still completes. Manual Actions > Publish OTA remains for staging or a specific SHA. There is no environment approval gate.
- Staging previews unmerged work: push the branch, then **from `main`** run Publish OTA with `channel=staging` and that branch's full commit SHA (production still requires a commit on `main`; a dispatch from any other ref fails with an explanation). Jobs that hold `OTA_API_KEY` only check out and run the dispatching `main` commit. The selected commit runs only in secretless jobs: a check job runs `bun run verify` on it beside the exports (both uploads wait for it), and the export jobs build the bundle, source fingerprint, and public OTA config and upload them as artifacts. The native-fingerprint gate trusts those artifacts: it catches honest native changes, not a deliberately falsified fingerprint. Anyone who can push a branch can already merge to `main`, staging only reaches installs opted in from the debug menu. expo-updates only rolls back an update that crashes during launch, to the last working update; a bundle that launches but misbehaves stays active until a fixed bundle is published or the device switches back to production in the debug menu. On a device, open the debug menu (tap the Settings version row five times) > Updates > "切换到 staging". The Settings version row then shows `· staging`. If staging has no bundle for the installed runtime, the switch rolls back to production, so an install is never stranded off production. Switch back the same way when done.
- Each platform's upload retries transient failures (network errors, timeouts, HTTP 5xx/429) up to three times with a growing delay. Auth errors, fingerprint mismatches, and other rejections fail or skip immediately. Repeating is safe: blobs are content-addressed, an interrupted attempt leaves at most an unserved Staged release, and the per-channel concurrency group keeps a retry from overtaking a newer commit.
- Native Release attaches `cohub-android-native-fingerprint.txt` to signed Android distributions and `cohub-ios-native-fingerprint.txt` to the GitHub Release when a production iOS build is submitted to TestFlight. Bootstrap each platform once with an OTA-capable native binary; after that, JS-only work does not need a new package. OTA is indexed with the runtime embedded in that binary (`assets/fingerprint` in the APK, `EXUpdates.bundle/fingerprint` in the IPA) so installed devices can receive it.
- An existing iOS build cannot gain `expo-updates` configuration through OTA. Ship one new TestFlight build with `EXPO_PUBLIC_UPDATES_URL` set before iOS OTA can serve devices.
- Mobile publication needs `OTA_API_KEY` and `OTA_SERVER`. CI runs the pinned Yaota `scripts/publish.ts` on Node 24, reusing the existing Expo export. It computes the source native fingerprint independently from the installed runtime, exports the public Expo config, and records the source commit. `--delta-bases 3` generates verified BSDIFF40 patches against up to three compatible historical releases. The release stays staged until patch preparation succeeds, then activates automatically. See [the delta integration notes](yaota-delta.md).
- When OTA is enabled, `app.config.ts` sends app ID `cohub-mobile` and channel `production`, and requires manifests signed against `certs/ota-certificate.crt`. The matching private key is held in the server repository's `OTA_SIGNING_PRIVATE_KEY` secret and installed as the Worker secret `CODE_SIGNING_PRIVATE_KEY`. Never put the private key in this repository or replace the certificate without a native migration.
- The publishing credential is stored in this repository's `OTA_API_KEY` Actions secret. It is not an app environment variable and must never use an `EXPO_PUBLIC_*` name. Keep the Yaota publisher pinned to a reviewed commit.
- Validate on two same-key Android release builds: deny/grant installation permission, cancel/retry downloads, return from the installer without installing, then install the newer APK. For OTA, test offline launch, matching/mismatching runtime versions, failed downloads, and server rollback on both platforms; iOS requires a TestFlight build. Expo Go and browser previews cannot verify these native paths.

### Android remote push later

Remote Android push is separate from APK signing. Create a Firebase Android app for package `io.github.markbang.cohubmobile`, download its `google-services.json`, and store it as a GitHub Actions secret without committing the file:

```bash
base64 < google-services.json | tr -d '\n' | gh secret set COHUB_GOOGLE_SERVICES_JSON_BASE64 --repo markbang/cohub-mobile
```

The release workflow injects this file only when the secret exists. The deployed Cohub API must also expose `POST /api/me/devices` and have a configured FCM/APNs delivery provider; the current production API returns `404` for that registration route, so adding the Firebase file alone cannot activate push delivery.

### Android / Google Play later

A Google Play release requires an upload keystore and these GitHub Actions secrets:

| Secret | Purpose |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | Base64-encoded `.jks` file |
| `ANDROID_KEYSTORE_PASSWORD` | Keystore password |
| `ANDROID_KEY_ALIAS` | Upload key alias |
| `ANDROID_KEY_PASSWORD` | Upload key password |
| `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` | Google Play Developer API service account JSON |

The service account must be invited to the app in Google Play Console. The package name is `io.github.markbang.cohubmobile`. Use the manual `Native Release` workflow with `platform=android`, `profile=production`, and `submit=true` after these credentials are configured.

### iOS

Create an App Store Connect API key with App Manager access, an App Store distribution certificate, and an App Store provisioning profile. Add:

| Kind | Name | Purpose |
| --- | --- | --- |
| Actions variable | `APPSTORE_ISSUER_ID` | App Store Connect issuer ID |
| Actions variable | `APPSTORE_API_KEY_ID` | App Store Connect API key ID |
| Actions variable | `APPSTORE_TEAM_ID` | Apple development team ID |
| Actions secret | `APPSTORE_API_PRIVATE_KEY` | Contents of `AuthKey_<id>.p8` |
| Actions secret | `APPSTORE_CERTIFICATES_FILE_BASE64` | Base64-encoded distribution `.p12` |
| Actions secret | `APPSTORE_CERTIFICATES_PASSWORD` | `.p12` password |

iOS release and CI builds run on GitHub's `xcode-27` image with Xcode 27.1 pinned through `DEVELOPER_DIR`, because App Store Connect rejects uploads built with an SDK older than iOS 27 from April 2027 (ITMS-90725). To move Xcode, change `DEVELOPER_DIR` in `native-release.yml` and `native-ci.yml` together, and pick a release Xcode from the image readme; App Store Connect rejects beta Xcode builds.

The native workflow uses `apple-actions/import-codesign-certs`, `apple-actions/download-provisioning-profiles`, and `apple-actions/upload-testflight-build`. The bundle identifier is `io.github.markbang.cohubmobile`. `app.json` declares `ITSAppUsesNonExemptEncryption=false`, so each build carries its export-compliance answer and the upload action does not patch build metadata through the App Store Connect API (that request needs an App Manager or Admin key).

Register `cohub://callback` in the Native Logto application. Logto credentials are runtime application configuration, not build-service credentials.

## Version policy

Automatic releases use `always-bump-patch`: ordinary features and fixes advance `2.2.0` to `2.2.1`, not `2.3.0`. Commit types still determine changelog sections. No automatic MAJOR bump is performed.

For the rare breaking change, explicitly request the next MINOR in the commit body (or the squash commit body when merging the PR), alongside the breaking-change description and migration note:

```text
feat(chat)!: change the message format

BREAKING CHANGE: Describe the incompatible behavior and the required migration.
Release-As: 2.3.0
```

The version is an example; use the next minor after the latest release. `!` or `BREAKING CHANGE` alone does not override `always-bump-patch`. Release Please honors the explicit `Release-As` version before applying the automatic strategy. Verify the release PR's version before merging; do not request a MAJOR unless separately agreed.

Version numbering does not determine native compatibility: native dependency/configuration changes still require a new APK even for a PATCH release.

## Tag automation setup

`Native Tag Release` is triggered only by tag pushes, not GitHub Release events or a second call from Release Please. It reuses `Native Release` with Android `distribution` / `submit=false` and iOS `production` / `submit=true`. Android attachment and iOS TestFlight publication finish independently; check both platform results before declaring a dual-platform release complete. TestFlight processing or review may delay tester availability after upload.

Release Please requires the `RELEASE_PLEASE_TOKEN` secret with repository contents and pull-request/issue write access. Use a PAT or GitHub App installation token authorized to create tags and trigger Actions. GitHub suppresses downstream workflows for tags created with the default `GITHUB_TOKEN`, so the workflow fails clearly instead of using that token. Existing signing and App Store Connect credentials remain required. No manual native dispatch is needed for a normal release.

Merge these workflow changes into `main` before tagging. A tag must point to a commit reachable from `origin/main`, must match `package.json` and `app.json`, and must be a stable `vX.Y.Z` without a prerelease suffix or leading zeros. A moved tag or version mismatch fails before signing. Do not retag a published version. The prepare job creates the GitHub Release if a manually pushed tag does not already have one.

After committing and merging the matching release metadata, a manual tag push is sufficient:

```bash
git tag vX.Y.Z <release-commit>
git push upstream vX.Y.Z
```

Replace the placeholders with the validated release version and commit. Merely creating a local tag does not trigger GitHub Actions. Prefer Release Please to update version/changelog files rather than manually editing release metadata.

## Normal release

1. Merge feature PRs with Conventional Commit titles. For breaking changes, include the explicit next-MINOR `Release-As` footer described above.
2. Wait for Release Please to open or update the Release PR.
3. Review the generated `CHANGELOG.md`, `package.json`, and `app.json` version changes.
4. Confirm the required CI and Security checks are green.
5. Merge the Release Please PR.
6. Release Please creates the `vX.Y.Z` tag and release using `RELEASE_PLEASE_TOKEN`.
7. The tag push automatically starts `Native Tag Release` for both platforms. Wait for Android APK attachment and iOS TestFlight processing/fingerprint attachment. No manual build dispatch is required.

The release workflow validates that the tag is exactly `v<package version>`, and that `package.json` and `app.json` have identical versions. Native build numbers are derived deterministically from the app version in `app.config.ts`.

GitHub-hosted macOS runner usage may be subject to your GitHub plan's Actions quota. This is separate from Expo billing.

## Manual native builds

Open Actions -> `Native Release` -> Run workflow. Choose:

- `distribution` for signed standalone Android release APKs
- `production` for signed store artifacts (AAB/IPA)
- one platform or `all`
- `submit=true` when a production artifact should be sent to a store; automatic tag builds use `true` for iOS TestFlight and `false` for Android APK distribution
- `internal` or `production` for the Google Play track when manually submitting a `profile=production` Android build

Equivalent local commands:

```bash
bun run native:android:distribution
```

The regular `bun run native:android` command remains a debug build for local development. It is not a release artifact.

The iOS command requires macOS and Xcode. The Android command requires the Android SDK and Java 17.

## Recovery

If a tag-triggered native build fails, inspect the failed job and rerun failed jobs in `Native Tag Release` for that tag. Do not rerun an already successful TestFlight upload with the same build number. If only APK attachment failed, rerun that job without rebuilding. For manual recovery, `Native Release` still accepts the existing tag and platform/profile inputs; Android manual runs produce Actions artifacts that must be attached explicitly. Keep the same release keystore and passwords for all future versions.

For a Google Play failure, configure the Android signing and Play service-account secrets first, then rerun `Native Release` with:

- ref: the existing `vX.Y.Z` tag
- profile: `production`
- platform: `android`
- submit: `true` when the store upload should be retried
- release tag: the same `vX.Y.Z`

Do not create a second tag for the same source version.
