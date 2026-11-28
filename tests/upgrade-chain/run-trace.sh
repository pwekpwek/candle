#!/bin/bash
# v0.3 traceability QA: one persistent Chromium profile from v0.1 to schema 7
# (see chain.spec.ts), then restores of backup formats 1 to 7 into fresh
# profiles on this build.
#
#   v01 (8b0c32c, schema 1) -> bt (d6a0268, 2) -> cp (8551473, 3) -> bm (c922234, 4)
#   -> chainlots (35712da, 5) -> chainfix (ac75476, 6) -> trace7 (this checkout, 7)
#
# Usage (Git Bash on Windows, or any bash with PowerShell available):
#   WT_V01=<8b0c32c> WT_BT=<d6a0268> WT_CP=<8551473> WT_BM=<c922234> \
#   WT_LOTS=<35712da> WT_FIX6=<ac75476> CHAIN_OUT=<empty dir> \
#   bash tests/upgrade-chain/run-trace.sh
# FROM=<phase> starts at that phase (the profile and CHAIN_OUT of an earlier
# run are kept); UNTIL=<phase> stops after it. Every WT_* checkout, and this one, must already have `npm ci` and
# `npm run build` done. Servers are stopped by port, because Git Bash `kill`
# leaves the Windows node child of `next start` running on port 3000.
set -u
REPO="$(cd "$(dirname "$0")/../.." && pwd)"
OUT="${CHAIN_OUT:?set CHAIN_OUT}"
mkdir -p "$OUT"
PROFILE="$OUT/profile"
FROM="${FROM:-v01}"
UNTIL="${UNTIL:-}"
if [ "$FROM" = "v01" ]; then rm -rf "$PROFILE" "$OUT"/profile-restore*; fi
STARTED=0

stop_port() {
  powershell.exe -NoProfile -Command \
    "Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id \$_.OwningProcess -Force -ErrorAction SilentlyContinue }" \
    > /dev/null 2>&1
  for _ in $(seq 1 30); do
    curl -s -o /dev/null "http://localhost:3000/" || return 0
    sleep 1
  done
  echo "port 3000 still answering after stop" >&2
  return 1
}

serve() {
  local dir="$1" name="$2"
  stop_port || exit 1
  (cd "$dir" && npx next start -p 3000 > "$OUT/server-$name.log" 2>&1 &)
  for _ in $(seq 1 60); do
    if [ "$(curl -s -o /dev/null -w '%{http_code}' http://localhost:3000/)" = "200" ]; then
      echo "[$name] serving $(git -C "$dir" rev-parse HEAD) from $dir"
      return 0
    fi
    sleep 1
  done
  echo "[$name] server did not start" >&2
  exit 1
}

phase() {
  local name="$1" profile="$2"
  [ "$name" = "$FROM" ] && STARTED=1
  [ $STARTED -eq 1 ] || return 0
  (cd "$REPO" && PHASE="$name" CHAIN_PROFILE="$profile" CHAIN_OUT="$OUT" \
    npx playwright test -c tests/upgrade-chain/playwright.config.ts > "$OUT/phase-$name.log" 2>&1)
  local rc=$?
  echo "[$name] exit $rc: $(grep -E '^\s+[0-9]+ (passed|failed|skipped)' "$OUT/phase-$name.log" | tr -s ' ' | tr '\n' ' ')"
  [ $rc -eq 0 ] || { stop_port; exit $rc; }
  if [ "$name" = "$UNTIL" ]; then stop_port; echo "stopped after $name"; exit 0; fi
}

step() {
  local dir="$1" name="$2" ph="$3"
  [ "$ph" = "$FROM" ] && STARTED=1
  [ $STARTED -eq 1 ] || return 0
  serve "$dir" "$name"
  phase "$ph" "$PROFILE"
}

step "${WT_V01:?}" v01 v01
step "${WT_BT:?}" bt bt
step "${WT_CP:?}" cp cp
step "${WT_BM:?}" bm bm
step "${WT_LOTS:?}" lots chainlots
step "${WT_FIX6:?}" fix6 chainfix
step "$REPO" trace7 trace7
for r in restore01 restore02 restore03 restore04 restore05ch restore06ch restore07ch; do
  phase "$r" "$OUT/profile-$r"
done
stop_port
echo "v0.3 traceability upgrade chain complete"
