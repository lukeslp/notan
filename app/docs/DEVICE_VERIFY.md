# Device checks

## 2026-12-01: App Store cross-links (iOS shell)

In the iOS app the "All games" link in the Settings and Help footers becomes "More games:"
with links to my other games that are live on the App Store (Slant, Notan, Hexsweeper,
minus this one). A tap opens the game if it is installed, through its link scheme, and its
App Store page if not. This app registers its own scheme in Info.plist so the others can
open it. The list is `OtherGames.all` in `ios/App/App/AppDelegate.swift`; a game is added
there, in every shell, once it is live. Android keeps the web link.

| Check | Result |
|---|---|
| Footer, folded Duo simulator | Seen in Weaves: "More games: Slant, Notan, Hexsweeper · lukesteuber.com" |
| Tap with the other game installed | Weaves to Slant: Slant opened |
| Tap with the other game not installed | Not checked (the simulator has no App Store) |

## 2026-11-30 late night: the folded front screen is used in full (shell change)

Direction, 2026-11-30: on the folded iPhone Duo the game uses the whole front screen,
including the column beside the corner camera, as Mandaza does. The bridge view
controller now cancels the side and bottom safe-area insets in portrait (`fillScreen` in
`ios/App/App/AppDelegate.swift`), so the page sees none: the grid and the bar center on
the window and run to its edges. This replaces the earlier aim of stopping short of the
camera column. The game's own side-inset rules (game-riffs PRs 297 and 298) stay in the
payload and do nothing in the iOS app; the web game in a browser still follows them.

| Check | Result |
|---|---|
| Duo folded (outer), simulator, iOS 27.2 | The grid is centered on the full 466 pt width, below the camera; the bar reaches both edges |
| Duo folded, bottom edge | The bar sits 6 px from the bottom edge: the bottom inset is cancelled in portrait too (second change, same night) |
| Duo open (inner), simulator | Side insets cancelled on a device with a hinge; the bottom inset stays in landscape, because the Next button sits mid-screen where the home indicator is |
| Light and dark | Follows the system setting when Theme is untouched (checked in Weaves from a fresh install, switching the simulator both ways) |
| Other iPhones and iPads | No side inset in portrait. The bar moves down to the bottom edge in portrait there too; not re-run on those simulators |
| Physical Duo | Not checked |

Outer-screen store screenshots were not retaken, so they still show the narrower layout.

Checklist for each candidate, then the record of the first run. Taps were
real input events (`idb ui tap` on the simulators, `adb shell input tap` on
the emulator), placed by reading the board out of a screenshot and the level
pictures out of `levels.js`; no page script was injected to solve anything.

## Checklist

- [ ] Opens straight to the board; nothing opens by itself.
- [ ] Solve at least three levels by taps; the picture and its name appear, the arrow goes on.
- [ ] Levels sheet jumps to a later level; a 15×15 board is tappable on the smallest phone.
- [ ] A board in progress survives the app being killed and relaunched.
- [ ] Light and dark follow the system; the launch screen matches.
- [ ] Rotation: board and sheets fit in landscape; sheets scroll.
- [ ] Android: system Back closes an open sheet, then leaves the app.
- [ ] The lukesteuber.com link opens the system browser.
- [ ] Android: `dumpsys package com.playnotan.app` lists no runtime or INTERNET permission.

## 2026-11-13, payload 2f7dd46 (game-riffs a402c74), debug builds

Simulators: iOS 26.5 runtime (the iOS 27.2 runtime dropped out of
CoreSimulator mid-session on napoleon, so 26.5 was used). Emulator:
`LocalType_Phone` AVD (Pixel 6, API 36.1), started `-read-only`; small-phone
and tablet sizes were set with `wm size` / `wm density`.

| Check | iPhone 17 Pro Max | iPhone SE (3rd gen) | iPad Pro 13" | Android phone |
|---|---|---|---|---|
| Opens to board | yes | yes | yes | yes (after Android's one-time "Viewing full screen" hint) |
| Levels solved by taps | 1–6, 14 (Fish) | 1–3, 49 (Moth, 15×15) | 1–3, 49, plus partial 35 and 45 | 1–6, 49, 35 (tablet size) |
| Save after kill + relaunch | kept (level 7, three squares) | kept even when killed 0.3 s after the tap | not run | kept after 1 s; **a move made 0.3 s before a force-stop was lost** (WebView storage commit delay) |
| Dark theme | yes | not run | yes | yes, including 720×1280 |
| Landscape | board and How to play fit; sheet scrolls | not run | not run | board fits |
| Small screen | n/a | 375×667 pt: 15×15 board fits and solves | n/a | 720×1280 at 320 dpi: fits after the density-change reload fix |
| Back closes sheet, then leaves | n/a | n/a | n/a | yes |
| External link | opens Safari | not run | not run | not run |
| Permissions | none requested | | | only Android's own `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`; no INTERNET |

Found and fixed during the run: on Android, changing display density while
the game was open left the board off center until relaunch; the shell now
reloads the page once on a density change.

Not checked: physical devices, VoiceOver and TalkBack, a hardware keyboard,
Share blank in Quick play (Web Share on iOS, clipboard fallback on Android),
New Game+, the Access switch frame, Android API levels below 36, foldables
and camera-cutout phones, a Release-signed binary on either platform.

Store screenshots in `app-store/` come from these runs.

## 2026-11-13 (later), payload 5a87207 (game-riffs a802c9a), debug builds

Re-export after game-riffs PRs 143 and 144 (Erase progress wording;
`privacy.html` added to the payload). Fresh installs on the iPhone 17 Pro
Max simulator (iOS 26.5) and the API 36 emulator: levels 1–3 solved by taps
on each, a square filled on level 4, the app killed (iOS terminate; Android
force-stop two seconds after the tap) and relaunched: level 4 came back with
the square filled on both. `smoke.sh --with-source ~/workspace/game-riffs/notan`
green.
