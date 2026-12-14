#!/usr/bin/env bash
# Integrator checkpoint: secret-shape scan, stage foundry/, commit, push.
# Usage: tools/checkpoint.sh "message"
set -u
cd "$(dirname "$0")/../.." || exit 1
msg="${1:-Foundry: build checkpoint}"
pat='(AKIA[0-9A-Z]{16}|sk_live_[0-9a-zA-Z]{10,}|ghp_[0-9a-zA-Z]{20,}|xox[bp]-[0-9A-Za-z-]{10,}|-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----|rzp_live_[0-9a-zA-Z]{6,}|AIza[0-9A-Za-z_-]{30,})'
hits=$(grep -rIlE "$pat" foundry --exclude-dir=node_modules --exclude-dir=.git --exclude-dir=.venv 2>/dev/null | head -5)
if [ -n "$hits" ]; then
  echo "checkpoint refused: credential-shaped strings in:"; echo "$hits"; exit 1
fi
git add foundry
if git diff --cached --name-only | grep -qE '(^|/)node_modules/'; then
  echo "checkpoint refused: node_modules staged"; git reset -q; exit 1
fi
if git diff --cached --quiet; then echo "nothing to commit"; exit 0; fi
git commit -q -m "$msg

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_014oKsJPFfkgLmcbv9vV39F2" || exit 1
for i in 1 2 3 4; do
  git push -q -u origin claude/happy-hamilton-1wvjsq 2>&1 && { echo "pushed: $msg"; exit 0; }
  sleep $((i*3))
done
echo "push failed after retries"; exit 1
