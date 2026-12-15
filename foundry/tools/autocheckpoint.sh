#!/usr/bin/env bash
# Periodic progress checkpoint: every INTERVAL seconds (default 1800 = 30 min) regenerate
# docs/build/PROGRESS.md and LOG.md, then secret-scan, commit and push through tools/checkpoint.sh.
# Usage: tools/autocheckpoint.sh [interval-seconds]     (run in the background; one instance at a time)
# A container restart stops it. Restart it with the same command, see docs/build/RESUME.md.
set -u
cd "$(dirname "$0")/.." || exit 1
interval="${1:-1800}"
lock=/tmp/foundry-autocheckpoint.pid
if [ -f "$lock" ] && kill -0 "$(cat "$lock" 2>/dev/null)" 2>/dev/null; then
  echo "autocheckpoint already running (pid $(cat "$lock"))"; exit 0
fi
echo $$ > "$lock"
trap 'rm -f "$lock"' EXIT
while true; do
  python3 tools/progress.py || echo "progress.py failed"
  tools/checkpoint.sh "Foundry: periodic progress checkpoint ($(date -u +%Y-%m-%dT%H:%MZ))" || echo "checkpoint failed, will retry next tick"
  sleep "$interval"
done
