#!/usr/bin/env bash
# Notan native smoke: payload integrity, offline posture and both Capacitor
# shells. Gradle and Xcode builds are separate gates (see README, Verify).
#
# Usage (from app/):
#   scripts/smoke.sh                       # integrity + cap sync
#   scripts/smoke.sh --with-source DIR     # also regenerate www/ from a Notan
#                                          # game folder and diff (for example
#                                          # .. at the recorded commit, or
#                                          # /path/to/game-source)

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"

SOURCE_CHECKOUT=""
if [ "${1:-}" = "--with-source" ]; then
    SOURCE_CHECKOUT="${2:?--with-source needs a path to a Notan game folder}"
fi

red()   { printf '\033[31m%s\033[0m\n' "$*" >&2; }
green() { printf '\033[32m%s\033[0m\n'  "$*"; }
gold()  { printf '\033[33m%s\033[0m\n'  "$*"; }

LOG_DIR="$(mktemp -d)"
# macOS /bin/bash 3.2 hands an EXIT trap $?=0 after an unbound-variable error, so
# the script marks success itself (_done=1) and any other exit counts as a failure.
trap 'rc=$?; rm -rf "$LOG_DIR"; [ "${_done:-}" = 1 ] || [ "$rc" -ne 0 ] || rc=1; exit "$rc"' EXIT

TOTAL=4
[ -n "$SOURCE_CHECKOUT" ] && TOTAL=5
gold "── smoke: notan app at $(git rev-parse --short HEAD 2>/dev/null || echo 'no-git') ──"

# Regenerate before syncing so a fresh checkout needs no committed payload.
python3 scripts/export-www.py

# 1. www/ matches the checksums recorded when it was exported.
gold "[1/$TOTAL] payload integrity…"
[ -f WWW_SOURCE.txt ] || { red "  ✘ WWW_SOURCE.txt missing"; exit 1; }
if ! grep -E '^[0-9a-f]{64}  ' WWW_SOURCE.txt | (cd www && shasum -a 256 -c --status -); then
    red "  ✘ www/ does not match WWW_SOURCE.txt. Either www/ was hand-edited, or it"
    red "    was exported without refreshing WWW_SOURCE.txt: run scripts/export-www.py."
    exit 1
fi
RECORDED_FILES="$(grep -cE '^[0-9a-f]{64}  ' WWW_SOURCE.txt)"
ACTUAL_FILES="$(find www -type f | wc -l | tr -d ' ')"
if [ "$RECORDED_FILES" != "$ACTUAL_FILES" ]; then
    red "  ✘ www/ has $ACTUAL_FILES files but WWW_SOURCE.txt records $RECORDED_FILES"
    exit 1
fi
green "  ✓ payload matches WWW_SOURCE.txt ($ACTUAL_FILES files)"

# 2. The payload stays offline: no analytics, a CSP limited to the bundle,
#    and nothing loaded from another host.
gold "[2/$TOTAL] offline payload…"
if grep -q 'goatcounter\|stats\.dr\.eamer\.dev' www/index.html; then
    red "  ✘ analytics script is back in www/index.html"; exit 1
fi
if ! grep -q "http-equiv=\"Content-Security-Policy\" content=\"default-src 'self';.*connect-src 'self'" www/index.html; then
    red "  ✘ www/index.html lacks the bundle-only Content-Security-Policy"; exit 1
fi
if grep -Eq '<(script|img|iframe|source|audio|video)\b[^>]*\bsrc="(https?:)?//' www/index.html \
   || grep -E '<link\b[^>]*\bhref="(https?:)?//' www/index.html | grep -vq 'rel="canonical"'; then
    red "  ✘ www/index.html loads something from another host"; exit 1
fi
green "  ✓ no analytics, bundle-only CSP, nothing remote"

# 3. Capacitor can stage the iOS project.
gold "[3/$TOTAL] pnpm exec cap sync ios…"
if ! pnpm exec cap sync ios >"$LOG_DIR/ios.log" 2>&1; then
    red "  ✘ cap sync ios failed"; tail -20 "$LOG_DIR/ios.log" >&2; exit 1
fi
[ -f ios/App/App/public/index.html ] || { red "  ✘ ios/App/App/public/index.html missing after sync"; exit 1; }
green "  ✓ payload staged into the iOS project"

# 4. Capacitor can stage Android, and the manifest asks for no permission.
gold "[4/$TOTAL] pnpm exec cap sync android…"
if ! pnpm exec cap sync android >"$LOG_DIR/android.log" 2>&1; then
    red "  ✘ cap sync android failed"; tail -20 "$LOG_DIR/android.log" >&2; exit 1
fi
[ -f android/app/src/main/assets/public/index.html ] || { red "  ✘ Android public/index.html missing after sync"; exit 1; }
if grep -q '<uses-permission' android/app/src/main/AndroidManifest.xml; then
    red "  ✘ the Android manifest requests a permission; this app needs none"; exit 1
fi
green "  ✓ payload staged into the Android project; no permissions"

# 5. Optional: www/ is exactly what the given game folder exports to.
if [ -n "$SOURCE_CHECKOUT" ]; then
    gold "[5/$TOTAL] payload matches ${SOURCE_CHECKOUT}…"
    python3 scripts/export-www.py --source "$SOURCE_CHECKOUT" --out "$LOG_DIR/www" --no-record >/dev/null
    if ! diff -rq "$LOG_DIR/www" www >"$LOG_DIR/diff.log" 2>&1; then
        red "  ✘ www/ differs from what $SOURCE_CHECKOUT exports:"
        sed 's/^/      /' "$LOG_DIR/diff.log" >&2
        red "    Re-export: python3 scripts/export-www.py (after syncing the game source)"
        exit 1
    fi
    green "  ✓ payload matches the game source"
fi

_done=1
green ""
green "smoke: all gates green"
