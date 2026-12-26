# Notan (iOS + Android)

Native Capacitor shell for **Notan**, the black-and-white nonogram at
<https://playnotan.com/>. The game is the plain HTML/CSS/JS at the root of
this repository (synced from `notan/` in lukeslp/game-riffs); this folder
wraps it for iPhone, iPad and Android as a sealed offline payload. It follows
Hexsweeper's native shell (`app/` in lukeslp/hexsweeper) folder for folder.

The app opens straight onto the board, exactly like the web game: level 1 on
a first launch, otherwise wherever the saved game left off. Nothing opens by
itself. How to play, Levels and Settings are the game's own sheets.

## Game source

Build from the checked-in game at the root of this repository. Keep the
native shell in `app/` separate when updating those files.

## Identity and source versions

| Thing | Value |
|---|---|
| Product / display name | Notan |
| Repository | `lukeslp/notan`, this folder (`app/`) |
| Game source | The repository root, synced from game-riffs `notan/` |
| iOS bundle id / Android application id | `com.playnotan.app`, permanent after the first upload |
| iOS source version | `MARKETING_VERSION` and `CURRENT_PROJECT_VERSION` in [the Xcode project](ios/App/App.xcodeproj/project.pbxproj) |
| Android source version | `versionName` and `versionCode` in [the app module](android/app/build.gradle) |
| App Store Connect | Existing Notan record; confirm the selected version and build before uploading |
| Google Play title | `Notan: Nonogram` |
| Android backup | Off; progress stays on the device |

Source versions describe this checkout, not the current release in each store.
iOS uses automatic signing; select the appropriate development team in Xcode.

## Layout

| Path | Role |
|---|---|
| `www/` | The game. Generated locally and ignored by Git: **do not hand-edit** |
| `WWW_SOURCE.txt` | Generated, ignored manifest: source commit and per-file checksums |
| `scripts/export-www.py` | The only writer of `www/`; lists the native changes |
| `capacitor.config.js` | Capacitor config (`.js`, not `.ts`, as in Hexsweeper) |
| `ios/` | Xcode project, automatic signing, `PrivacyInfo.xcprivacy` |
| `android/` | Capacitor Android project, API 24–36, no permissions |
| `scripts/smoke.sh` | Payload integrity, offline posture, both `cap sync`s |
| `scripts/android-build.sh` | JDK 21 Gradle wrapper for APK/AAB builds and unit tests |
| `scripts/generate-icons.sh` | App icons rendered from `icon.svg`, the Minimal family icon (black ink on white, drawn from the web game's favicon; approved 2026-12-09). Needs resvg and ImageMagick 7. Before and after: `docs/icons/contact-sheet-20261209.png` |
| `app-store/` | Store copy, screenshots, icons, privacy and rating answers |
| `docs/` | Release steps and device checks |
| `licenses/`, `THIRD-PARTY-NOTICES.md` | Notices for bundled third-party material |

### What `export-www.py` changes

The exporter starts with the files listed in the game's `runtime.json` and
makes these changes for the native apps.

1. The GoatCounter `<script>` is removed. The app sends nothing.
2. A Content-Security-Policy `<meta>` limits fetches, sockets, scripts,
   styles, fonts and images to the bundled files. The Access frame reads it
   and hides its camera and eye-tracker rows, which need WebAssembly or a
   socket to 127.0.0.1 and could not work in the app anyway.
3. Quick play's **Share blank** link points at `https://playnotan.com/`
   instead of the WebView's own origin, which nobody else could open.

4. Settings and Help use the shared menu and Atkinson fonts from `native/`.
   The menu runs after `controls.js` so Access has its own section.
   `notan-menu.css` applies the game's Text size setting. The native shells
   replace the More games link with the offline picker.

### Native behavior

- **Safe areas.** The game pads itself with `env(safe-area-inset-*)` under
  `viewport-fit=cover`. iOS hides the status bar and lets the page run edge
  to edge. Android runs immersive (bars hidden, swipe to show) and wraps the
  WebView in Hexsweeper's `GameViewport`, which keeps the page clear of
  camera cutouts; the strip it leaves is painted the page's color, reported
  by a small script the shell injects (the page itself is untouched).
- **Theme.** The game follows the system light or dark setting unless the
  player picks one in Settings. Android's theme is DayNight so the WebView
  reports `prefers-color-scheme` correctly; launch screens use the page
  color (white or black) so nothing flashes. On Android the page color also
  paints the window background, so the band beside a camera cutout follows
  the in-game theme rather than the system one.
- **System Back** (Android) closes the topmost open sheet, then leaves.
- **Saves** are the game's own `localStorage` key `ink.v1`. They survive a
  relaunch on both platforms. On Android a move made less than about a
  second before a force-stop can be lost (the WebView commits storage in
  batches); iOS kept even an immediate kill. See `docs/DEVICE_VERIFY.md`.
- **Display size change** (Android) reloads the page once so it lays out
  for the new density; the save makes that invisible.
- **Links.** I replace the footer's All games link on iOS with More games,
  which opens a native sheet of my other games. Selecting a game launches
  it if installed or shows its App Store page in an embedded StoreKit sheet,
  falling back to the App Store if the page cannot load. On Android, I use
  links that launch installed games or open their download pages. Other
  external links open in the system browser.

## Updating the game

```bash
# Start at the root of a clean checkout.
cd app
python3 scripts/export-www.py          # rewrites www/ and WWW_SOURCE.txt
scripts/smoke.sh --with-source ..      # regenerate, verify and sync both platforms
```

The sync, open, Android build and smoke commands regenerate `www/` and
`WWW_SOURCE.txt` before Capacitor sync. Both outputs are ignored by Git.
The exporter requires committed game files so the manifest names a real
source commit. Commit game changes before running native preparation; the
checksums describe the exported files.

To discard a local payload, remove `www/` and `WWW_SOURCE.txt`, then run
`pnpm www` to recreate them. To restore an earlier game's payload, check out
that source revision and regenerate it. Keep the root sources and font
license files; the native payload is a copy of those files.

## Verify

```bash
pnpm install
pnpm smoke                                   # integrity, offline, cap sync
scripts/smoke.sh --with-source ..
pnpm android:build:debug                     # android/app/build/outputs/apk/debug/app-debug.apk
scripts/android-build.sh test                # JVM unit tests (viewport bounds, backdrop color)
pnpm android:bundle:release                  # release AAB, unsigned unless NOTAN_ANDROID_* are set
pnpm cap:open:ios                            # Xcode
```

Capacitor 8 needs Node 22+, an Android SDK with API 36 and JDK 21 (the
wrapper finds Homebrew's keg-only `openjdk@21`). iOS builds need Xcode 26 or
later. Release steps are in [docs/RELEASE.md](docs/RELEASE.md).

The iOS shell uses the UIScene life cycle (`ios/App/App/SceneDelegate.swift`
and `UIApplicationSceneManifest` in `Info.plist`). Keep both: UIKit refuses to
launch an app built with the iOS 27 SDK without them (Apple TN3187). Build
1.0.0 (1), uploaded 2026-11-13, predates them and would not launch on iOS 27.

Use Capacitor 8.5 or later with scenes. Under the scene life cycle UIKit posts
`UIApplication.willEnterForegroundNotification` on a cold start, and Capacitor
8.3.1 answers it by running a `resume` event in the page before the page has
loaded (the console shows "JS Eval error"). Capacitor 8.5 skips lifecycle
events until the first load is done. On 2026-11-14, on iOS 27.2 simulators on a
very busy Mac, 7 of 20 cold launches of the 8.3.1 shell (1.0.0 (2)) sat on a
blank page for the 20–45 s they were watched; one sample showed the page's
start-up `prompt()` to the native bridge still unanswered while the app was
idle. All 7 came in one 15-minute stretch; the other 13 loaded. All 11
launches on 8.5.3 loaded. Not seen on a device.

To check a build, launch it on an iOS 27 simulator with
`xcrun simctl launch --console-pty <device> com.playnotan.app`: the console
must print `⚡️  WebView loaded` (a busy Mac can take 30 s), the screen must show
the board, and the log must have no "UIScene life cycle is required" line.

## License

MIT; see [LICENSE](LICENSE). The payload bundles IBM Plex Sans and IBM Plex
Mono under the SIL Open Font License 1.1; see
[THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
