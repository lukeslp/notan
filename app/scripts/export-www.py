#!/usr/bin/env python3
"""Build app/www/ from the Notan game source and record where it came from.

The game is plain HTML, CSS and JS at the root of this repository (synced from
`notan/` in lukeslp/game-riffs). The native app ships it as a sealed offline
payload. This script is the only thing that writes app/www/, and it changes
the game in exactly these ways, each asserted so a source change that moves
the target fails loudly instead of shipping a half-applied payload:

1. Copies the files listed in the source's runtime.json and nothing else.
2. Removes the GoatCounter <script> from index.html (the app sends nothing).
3. Adds a Content-Security-Policy <meta> that limits every fetch, socket,
   script, style, font and image to the bundled files. With it, the Access
   frame hides its camera and eye-tracker rows (they need WebAssembly or a
   socket to 127.0.0.1), which the app cannot offer anyway.
4. Points Quick play's "Share blank" link at https://playnotan.com/ instead of
   the WebView's own origin (capacitor://localhost or https://localhost),
   which nobody else could open.
5. Adds the native footer and the shared Settings and Help files. The
   controls script adds Access rows before the menu groups them.

Usage (from app/):
    python3 scripts/export-www.py                 # source = repository root, writes www/ + WWW_SOURCE.txt
    python3 scripts/export-www.py --source DIR --out DIR --no-record
                                                  # used by smoke.sh to regenerate and compare
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

APP_DIR = Path(__file__).resolve().parent.parent
REPO_ROOT = APP_DIR.parent
MENU_FILES = ("menu.css", "notan-menu.css", "menu.js", "atkinson-400.woff2", "atkinson-700.woff2", "OFL.txt")

ANALYTICS = re.compile(r'^<script data-goatcounter="[^"]*" async src="https://stats\.dr\.eamer\.dev/count\.js"></script>\n', re.M)
CHARSET = '<meta charset="utf-8">\n'
CSP = (
    "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; "
    "img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; media-src 'none'; "
    "object-src 'none'; base-uri 'none'"
)
CSP_META = f'<meta http-equiv="Content-Security-Policy" content="{CSP}">\n'
SHARE_FROM = "const url = location.origin + location.pathname + '?endless='"
SHARE_TO = "const url = 'https://playnotan.com/?endless='"
OFF_DEVICE = re.compile(r'<(script|link|img|iframe|source|audio|video)\b[^>]*\b(src|href)="(https?:)?//', re.I)


def die(message: str) -> None:
    print(f"export-www: {message}", file=sys.stderr)
    sys.exit(1)


def replace_once(text: str, old: str, new: str, what: str) -> str:
    count = text.count(old)
    if count != 1:
        die(f"{what}: expected exactly one match, found {count}. The game source changed; update scripts/export-www.py.")
    return text.replace(old, new)


def export(source: Path, out: Path) -> list[str]:
    runtime = json.loads((source / "runtime.json").read_text())
    files = sorted(set(runtime["files"]) | {runtime["entry"]})
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)
    for rel in files:
        src = source / rel
        if not src.is_file():
            die(f"runtime.json lists {rel}, which is not in {source}")
        dest = out / rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src, dest)

    for name in MENU_FILES:
        if (out / name).exists():
            die(f"native menu file conflicts with game asset: {name}")
        shutil.copyfile(APP_DIR / "native" / name, out / name)
        files.append(name)

    index = out / "index.html"
    html = index.read_text()
    if len(ANALYTICS.findall(html)) != 1:
        die("index.html: expected exactly one GoatCounter <script> line")
    html = ANALYTICS.sub("", html)
    html = replace_once(html, CHARSET, CHARSET + CSP_META, "index.html charset meta")
    # <link rel="canonical"> names the web address; it loads nothing.
    bad = [m.group(0) for m in OFF_DEVICE.finditer(html) if 'rel="canonical"' not in m.group(0)]
    if bad:
        die(f"index.html still loads something off the device: {bad}")
    # The native picker replaces the leading web link. Keep the website and Bluesky at the other end.
    css = """<style id="game-links-style">
.game-links.game-links{display:flex;align-items:center;flex-wrap:wrap;flex:none;column-gap:8px;row-gap:2px;margin:0;padding:2px 12px 2px 16px;border-top:1px solid var(--line,currentColor);color:inherit;font-size:16px;line-height:1.25}
.game-links.game-links a{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;min-height:44px;min-width:44px;padding:0 4px;margin:0;color:inherit;font-weight:700;text-decoration:underline;text-underline-offset:.15em;touch-action:manipulation}
.game-links.game-links .games-home{margin-right:auto;padding-left:0}
.game-links.game-links svg{display:block;width:21px;height:21px;pointer-events:none}
.game-links.game-links a:focus-visible{outline:2px solid currentColor;outline-offset:-3px}
.game-links.game-links a:active{opacity:.65}
</style>"""
    footer = """<footer class="sheet-foot game-links"><a class="games-home" href="https://lukesteuber.com/games/">All games ↗</a><a aria-label="lukesteuber.com" href="https://lukesteuber.com/"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4.3" ry="10"/><path d="M2 12h20"/></svg></a><a aria-label="Bluesky, @coolhand.bsky.social" href="https://bsky.app/profile/coolhand.bsky.social"><svg aria-hidden="true" viewBox="0 0 24 24"><path fill="currentColor" stroke="none" d="M12 11C10.9 8.8 7.9 4.9 5.1 3.1 2.5 1.4 1 2.4 1 4.6c0 1 .4 5.1.7 6.2.7 2.4 3.2 3 5.5 2.7-4.1.6-5.1 2.7-2.8 5.4 4.5 5.3 6.5-.2 7.6-3.1 1.1 2.9 3.1 8.4 7.6 3.1 2.3-2.7 1.3-4.8-2.8-5.4 2.3.3 4.8-.3 5.5-2.7.3-1.1.7-5.2.7-6.2 0-2.2-1.5-3.2-4.1-1.5C16.1 4.9 13.1 8.8 12 11Z"/></svg></a></footer>"""
    html = html.replace("</head>", css + "</head>")
    html, count = re.subn(r'<(footer|div) class="sheet-foot"><a [^>]+>All games</a> · <a [^>]+>lukesteuber.com</a></\1>', footer, html)
    if count != 2:
        raise ValueError(f"Expected Settings and Help footer links, got {count}")
    # Defer after controls.js so the Access controls are in place before setup.
    menu = ('<link rel="stylesheet" href="./menu.css">'
            '<link rel="stylesheet" href="./notan-menu.css">'
            '<script defer src="./menu.js" data-platform="app"></script>')
    html = replace_once(html, "</body>", menu + "\n</body>", "index.html </body>")
    index.write_text(html)

    game = out / "notan.js"
    game.write_text(replace_once(game.read_text(), SHARE_FROM, SHARE_TO, "notan.js share link"))
    return files


def git(source: Path, *args: str) -> str:
    return subprocess.run(["git", "-C", str(source), *args], check=True, capture_output=True, text=True).stdout.strip()


def record(source: Path, out: Path) -> None:
    game_files = [*json.loads((source / "runtime.json").read_text())["files"], "runtime.json"]
    dirty = git(source, "status", "--porcelain", "--untracked-files=no", "--", *game_files)
    if dirty:
        die("the game source has uncommitted changes; commit them before exporting so the payload has a source commit")
    # The last commit that touched the game files (normally a sync from
    # game-riffs), not HEAD: commits under app/ do not change the game.
    commit = git(source, "log", "-1", "--format=%H", "--", *game_files)
    subject = git(source, "log", "-1", "--format=%s", commit)
    upstream = re.search(r"from game-riffs ([0-9a-f]{7,40})", subject)
    lines = [
        "# Vendored payload provenance. Do not hand-edit www/.",
        "#",
        "# Regenerate from app/ at the source commit below:",
        "#   python3 scripts/export-www.py",
        "# scripts/smoke.sh verifies these checksums; scripts/export-www.py lists",
        "# the deliberate differences from the web game.",
        "",
        "source_repo     https://github.com/lukeslp/notan",
        f"source_commit   {commit}",
    ]
    if upstream:
        lines.append(f"upstream        lukeslp/game-riffs notan/ at {upstream.group(1)}")
    lines.append("")
    for path in sorted(p for p in out.rglob("*") if p.is_file()):
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        lines.append(f"{digest}  {path.relative_to(out).as_posix()}")
    (APP_DIR / "WWW_SOURCE.txt").write_text("\n".join(lines) + "\n")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--source", type=Path, default=REPO_ROOT, help="Notan game folder (default: repository root)")
    parser.add_argument("--out", type=Path, default=APP_DIR / "www", help="output folder (default: app/www)")
    parser.add_argument("--no-record", action="store_true", help="do not rewrite WWW_SOURCE.txt")
    args = parser.parse_args()
    source, out = args.source.resolve(), args.out.resolve()
    files = export(source, out)
    if not args.no_record:
        record(source, out)
    print(f"export-www: {len(files)} files from {source} -> {out}")


if __name__ == "__main__":
    main()
