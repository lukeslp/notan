# Release

## Settings and Help · 2026-12-26

iOS 1.0.7 (15) is a local candidate. Build 14 remains in TestFlight.
The native export uses the same menu and fonts as Slant. Notan keeps its
Text size control and interactive lessons. The Android version is unchanged.

Before shipping, open Settings and Help on a small phone. Check that More
games opens the picker from both. Set Text size to 150%, expand Access,
then try the practice row and finish all three lessons.

## Menu correction · 2026-12-25

iOS 1.0.7 (14), Android 1.0.8 (13). More games opens the existing picker on iOS and Android.
The picker replaces the web index in the leading slot. The website and
Bluesky keep separate touch targets at the other end of the menu.

## Settings links · 2026-12-25

iOS 1.0.7 (13), Android 1.0.7 (12). Open the games index,
lukesteuber.com or Bluesky from the game menu. Apps keeps the native game
picker available on iOS and Android.

Notan's native shells bundle the browser game for offline use. These steps
build release candidates; store submission and public downloads are separate
steps in [PUBLISH-AFTER-SIGNING.md](PUBLISH-AFTER-SIGNING.md).

## Identity and versions

| Thing | Value |
|---|---|
| App Store name | `Notan` |
| Home-screen name | `Notan` |
| iOS bundle id / Android application id | `com.playnotan.app` |
| iOS source version | Read `MARKETING_VERSION` and `CURRENT_PROJECT_VERSION` in [the Xcode project](../ios/App/App.xcodeproj/project.pbxproj) |
| Android source version | Read `versionName` and `versionCode` in [the app module](../android/app/build.gradle) |

Use the Release configuration for iOS. Check both source versions again
after any build number change. An App Store Connect record already exists.
Check the store consoles for publication status and previously uploaded
build numbers before preparing another upload.

## Prepare the payload

Run from `app/`, with the game source committed:

```bash
pnpm install --frozen-lockfile
pnpm smoke
scripts/smoke.sh --with-source ..
```

The smoke command exports the root game into `www/`, writes the checksums
to `WWW_SOURCE.txt`, checks the offline restrictions, then
syncs both Capacitor projects. These two generated outputs are ignored by
Git. The exporter refuses to record a payload from uncommitted game files.
To discard and rebuild the payload, remove those two outputs and run
`pnpm www`; keep the root game files and their license notices.

Capacitor 8 needs Node 22+. Android needs SDK API 36 and JDK 21; iOS needs
Xcode 26 or later. See [DEVICE_VERIFY.md](DEVICE_VERIFY.md) for device
checks and the limits of the recorded runs. Run those checks on the
candidate build before publication.

## iOS: archive and upload

Increase `CURRENT_PROJECT_VERSION` in the Xcode project for every new
upload. Set `MARKETING_VERSION` to the intended release version.

```bash
pnpm cap:open:ios
```

This regenerates the payload, syncs iOS and opens the project. In Xcode,
select the development team and confirm automatic signing for
`com.playnotan.app`. Choose a generic iOS device destination, then Product
→ Archive and Distribute App → App Store Connect. If using export options,
keep `uploadSymbols` false, as in the existing release setup.

Wait for the uploaded build to process in App Store Connect, test it in
TestFlight, then select it on the intended version. Keep signing material
and upload logs outside this repository.

## Android: signed APK and AAB

Increase `versionCode` in `android/app/build.gradle` for every new upload,
and set `versionName` to the intended release version. The Gradle project
reads these four environment variables:

- `NOTAN_ANDROID_STORE_FILE`: absolute path to the release keystore.
- `NOTAN_ANDROID_STORE_PASSWORD`: keystore password.
- `NOTAN_ANDROID_KEY_ALIAS`: signing-key alias.
- `NOTAN_ANDROID_KEY_PASSWORD`: signing-key password.

Supply these through the local signing environment. Reuse the established
app identity for updates; keep keystores, passwords and backups outside the
repository. Without all four variables, release builds are unsigned.

```bash
pnpm android:apk:release
pnpm android:bundle:release
```

The wrapper regenerates the payload and syncs Android before each build.
Outputs are under `android/app/build/outputs/apk/release/` and
`android/app/build/outputs/bundle/release/`. Confirm the APK and AAB are
signed with the expected certificate before distributing them. Device
verification of a Debug build does not verify a signed Release build.

## Listing assets and licenses

Store copy is in `app-store/metadata/en-US/` and
`app-store/google-play/en-US/`. Privacy and rating answers are in
`app-store/PRIVACY.md`; the public policy is
<https://playnotan.com/privacy.html>. Screenshots are in
`app-store/screenshots/` and `app-store/google-play/screenshots/`.
`scripts/capture-duo.sh` documents capture commands in its header. Check
that screenshots match the candidate's layout before uploading them.

The shell is MIT licensed; see [../LICENSE](../LICENSE). Keep the IBM Plex
OFL notice and the notices in
[../THIRD-PARTY-NOTICES.md](../THIRD-PARTY-NOTICES.md) with distributed builds.

## iOS 1.0.4 (10), 2026-12-09: the Minimal family icon

The live version was 1.0.3, so the new icon takes the next version. I archived
1.0.4 (10) at commit e30ad57 on Beast (smoke green, Apple Distribution, payload matching
`app/www`, compiled icon checked against `app/icon.svg`). IPA SHA-256 80543137…283d.
Uploaded and VALID; in internal testing, added to "Notes" and submitted for Beta App Review.
App Store version 1.0.4 created (release after approval) with What's New "A new app icon:
black ink on white, drawn from the game's own web icon." and submitted for App Review the
same day. Android keeps its version until its own next release.


## 1.0.5, 2026-12-09: the solved cat, in the family style

Apple approved and released 1.0.4 (10) the same day, with the favicon redraw. Luke then
asked for the icon he picked on 2026-12-01, the solved cat, redrawn in the family style;
he approved it the same day (notan#31). 1.0.4 was closed, so it ships as 1.0.5 (notan#32).

- **iOS 1.0.5 (11):** archived on Beast at `b175c80`, Apple Distribution, payload matching
  `app/www`, compiled 120 px icon checked against `app/icon.svg` (RMSE 0.025 after reverting
  Apple's PNG optimization). IPA SHA-256 `9718700840d8b542…`. Uploaded and VALID, in internal
  testing. On Luke's yes (2026-12-09): added to the public group "Notes" and sent to Beta App Review;
  App Store version 1.0.5 created (release after approval), What's New "The app icon is the solved cat
  again, now drawn in black ink on white.", build 11 attached, submitted: Waiting for Review.
- **Android 1.0.5 (10):** signed on napoleon with the Notan key (`~/workspace/android-icons-20261209/`),
  APK SHA-256 `365223c97f4a9e46…`; the launcher foreground in the APK is the cat. Not yet on the
  download page or the private F-Droid repo. Android 1.0.4 (9) was signed with the redraw and never published.

## iOS 1.0.6 (12), prepared 2026-12-22

More games gains Bridges, Galaxies and Folding: three rows in `MoreGames.all`, their link schemes under
`LSApplicationQueriesSchemes`, and their icons. Every icon in the sheet is now the game's current app icon
(the earlier ones were the colored icons the apps had before 2026-12-09). Each row's line is the game's App
Store subtitle. Android 1.0.6 (11) carries the same list; a game with no Android app yet opens its download page. The game itself is unchanged.
The build number is one above the highest App Store Connect held on 2026-12-22.

The same build adds the system rating prompt (iOS only). The app counts solved pictures and asks at 8, 24 and 53:
once the small pictures are done, near the middle of the ramp and at its last picture. It asks two seconds after the solve, never with a sheet up, and the
system decides whether the prompt shows (at most three times a year). The counts live in `RatingPrompt.moments`
(`ios/App/App/AppDelegate.swift`); they start from this version, so earlier solves are not counted. Android has no
prompt: the Play one needs a Google library that F-Droid builds cannot carry.
