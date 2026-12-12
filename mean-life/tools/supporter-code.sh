#!/usr/bin/env bash
# Makes a new supporter pack unlock code. Put the code in your Ko-fi shop item's message to buyers, and add the
# hash to CODES in mean-life/js/supporters.js (codes already there keep working, unless you take them out).
#   Usage: mean-life/tools/supporter-code.sh            (a random code)
#          mean-life/tools/supporter-code.sh MYCODE123  (your own, 6 letters or digits at least)
set -euo pipefail
if [ $# -ge 1 ]; then code="$1"; else
  code="$(set +o pipefail; LC_ALL=C tr -dc 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' </dev/urandom | head -c 12)"
  code="${code:0:4}-${code:4:4}-${code:8:4}"
fi
norm="$(printf '%s' "$code" | tr '[:lower:]' '[:upper:]' | tr -cd 'A-Z0-9')"
[ ${#norm} -ge 6 ] || { echo "A code needs at least 6 letters or digits." >&2; exit 1; }
hash="$(printf 'meanlife:%s' "$norm" | sha256sum | cut -d' ' -f1)"
echo "Code:   $code"
echo "Link:   https://dug-t.github.io/Dug-T/mean-life/?code=$norm"
echo "Hash:   $hash    (add this to CODES in mean-life/js/supporters.js)"
