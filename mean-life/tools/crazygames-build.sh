#!/usr/bin/env bash
# Makes the CrazyGames build of Mean Life: a zip to upload on the CrazyGames developer portal.
# It's the same game as the GitHub Pages one, set to use the CrazyGames SDK (ads, invite links, no tip jar)
# and without the offline app files.   Usage: mean-life/tools/crazygames-build.sh [output.zip]
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
out="$(realpath -m "${1:-$PWD/mean-life-crazygames.zip}")"
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
mkdir "$tmp/game"
(cd "$here" && tar cf - --exclude=./tools --exclude=./sw.js --exclude=./share.jpg --exclude='*.md' .) | (cd "$tmp/game" && tar xf -)
# tell the page it's the CrazyGames build (before anything else runs)
sed -i 's|<meta charset="utf-8">|<meta charset="utf-8">\n<script>window.ML_PORTAL = '"'"'crazygames'"'"';</script>|' "$tmp/game/index.html"
grep -q "ML_PORTAL = 'crazygames'" "$tmp/game/index.html"
rm -f "$out"; (cd "$tmp/game" && zip -qr9 "$out" .)
echo "Built $out ($(du -h "$out" | cut -f1))"
