#!/usr/bin/env bash
# Publish an EAS OTA update to the LIVE Google Play binary's runtime version.
#
# Why this exists: the app uses runtimeVersion fingerprint policy, and the
# live Play build's fingerprint has forked from the current tree (untracked
# google-services.json changes, versionCode bumps, eas.json edits all shift
# the Android fingerprint). A plain `eas update` therefore publishes under a
# runtime NO live Android binary has — it silently reaches zero users.
#
# This script pins app.json's runtimeVersion to the live Play build's runtime
# (latest FINISHED store build on EAS), publishes Android-only, then restores
# app.json byte-for-byte — even if the publish fails or you Ctrl-C.
#
# Usage:
#   bash scripts/eas-update-android-live.sh "your update message"
#   bash scripts/eas-update-android-live.sh "msg" d3d6e0a3...   # explicit runtime
#   DRY_RUN=1 bash scripts/eas-update-android-live.sh "msg"     # no publish
#
# Takes 10-20 min (Metro export). Users receive the update on their SECOND
# app launch (checkAutomatically: ON_LOAD). Requires eas-cli logged in.
#
# Once a Play build cut from the current tree ships, plain
# `eas update --branch production` reaches Android again and this script
# becomes unnecessary (until the next fingerprint fork).

set -euo pipefail
cd "$(dirname "$0")/.."

MESSAGE="${1:?Usage: $0 \"update message\" [runtime-version]}"
BRANCH="${BRANCH:-production}"
ENV="${ENV:-production}"

# ── 1. Resolve the live Play runtime: latest FINISHED android STORE build ──
if [ -z "${LIVE_RUNTIME:-}" ] && [ "$#" -ge 2 ]; then LIVE_RUNTIME="$2"; fi
if [ -z "${LIVE_RUNTIME:-}" ]; then
  echo "› Detecting latest finished Android store build runtime..."
  LIVE_RUNTIME="$(npx eas build:list --platform android --limit 10 --non-interactive 2>/dev/null | python3 -c '
import sys, re
block = {}
def flush():
    if block.get("Status") == "finished" and block.get("Distribution") == "store" and block.get("Runtime Version"):
        print(block["Runtime Version"]); sys.exit(0)
for line in sys.stdin:
    line = line.rstrip()
    if line and set(line.strip()) == {"—"}:  # block separator between builds
        flush(); block = {}
        continue
    m = re.match(r"^(Status|Distribution|Runtime Version)\s+(.+)$", line.strip())
    if m: block[m.group(1)] = m.group(2).strip()
flush()
sys.exit(1)
')" || { echo "✖ Could not auto-detect the live Play runtime — pass it explicitly:"; echo "  $0 \"message\" <runtime-version>"; exit 1; }
fi
echo "› Target runtime (live Play binary): $LIVE_RUNTIME"

# ── 2. Pin runtimeVersion → publish → restore (restore ALWAYS runs) ─────────
BACKUP="$(mktemp)"
cp app.json "$BACKUP"
restore() {
  cp "$BACKUP" app.json
  rm -f "$BACKUP"
  if git diff --quiet -- app.json 2>/dev/null; then
    echo "✓ app.json restored (matches git)"
  else
    echo "⚠ app.json restored to its pre-run bytes, but differs from git HEAD — it was probably already dirty. Check: git diff app.json"
  fi
}
trap restore EXIT INT TERM

python3 - "$LIVE_RUNTIME" <<'EOF'
import json, sys
with open('app.json') as f:
    a = json.load(f)
a['runtimeVersion'] = sys.argv[1]  # pin: plain string == the binary's runtime
with open('app.json', 'w') as f:
    json.dump(a, f, indent=2)
    f.write('\n')
EOF
echo "› runtimeVersion pinned"

if [ -n "${DRY_RUN:-}" ]; then
  echo "› DRY_RUN — skipping publish. Would run:"
  echo "  npx eas update --branch $BRANCH --platform android --environment $ENV --message \"$MESSAGE\" --non-interactive"
  exit 0
fi

echo "› Publishing (10-20 min, Metro export)…"
npx eas update --branch "$BRANCH" --platform android --environment "$ENV" --message "$MESSAGE" --non-interactive

echo
echo "› Latest update groups on branch $BRANCH:"
npx eas channel:view "$BRANCH" 2>/dev/null | tail -8
echo
echo "ℹ Users get the update on their SECOND app launch (ON_LOAD + background download)."
