#!/usr/bin/env bash
# Runs every .maestro flow, in file order, against the booted emulator.
# A failing flow does not stop the run: all flows execute, results go to
# e2e-results/, and the script exits non-zero if any flow failed.
set -u

APP_ID="${APP_ID:-com.learnrithmai.learnrithmaiteacher}"
OUT="e2e-results"
FLOWS="$OUT/flows"
mkdir -p "$OUT" "$FLOWS"

if [ -z "${LOGIN_EMAIL:-}" ] || [ -z "${LOGIN_PASSWORD:-}" ]; then
  echo "::warning::LOGIN_EMAIL / LOGIN_PASSWORD secrets are not set - flows that sign in will fail."
fi

APK=$(ls android/app/build/outputs/apk/release/*.apk | head -1)
echo "Installing $APK"
adb install -r "$APK" || exit 1

# The flows carry the iOS bundle id; run copies that point at the Android package.
for f in .maestro/*.yaml; do
  sed "s/^appId: .*/appId: ${APP_ID}/" "$f" > "$FLOWS/$(basename "$f")"
done

adb logcat -c || true
adb logcat '*:W' > "$OUT/logcat.txt" 2>&1 &
LOGCAT_PID=$!

SUMMARY="$OUT/summary.md"
{
  echo "## Android E2E (Maestro)"
  echo
  echo "| Flow | Result | Time |"
  echo "|---|---|---|"
} > "$SUMMARY"

failed=0
for f in "$FLOWS"/*.yaml; do
  name=$(basename "$f" .yaml)
  echo "::group::$name"
  start=$(date +%s)
  if maestro test "$f" \
      -e LOGIN_EMAIL="${LOGIN_EMAIL:-}" -e LOGIN_PASSWORD="${LOGIN_PASSWORD:-}" \
      --format junit --output "$OUT/$name.xml" \
      --debug-output "$OUT/debug/$name" --flatten-debug-output; then
    result="PASS"
  else
    result="FAIL"
    failed=$((failed + 1))
    adb exec-out screencap -p > "$OUT/$name-failure.png" 2>/dev/null || true
  fi
  secs=$(( $(date +%s) - start ))
  echo "::endgroup::"
  echo "RESULT $name $result ${secs}s"
  echo "| $name | $result | ${secs}s |" >> "$SUMMARY"
done

kill "$LOGCAT_PID" 2>/dev/null || true
# Screenshots taken by the flows themselves land in the working directory.
mkdir -p "$OUT/screenshots" && mv ./*.png "$OUT/screenshots/" 2>/dev/null || true
[ -d .maestro/screenshots ] && cp -r .maestro/screenshots "$OUT/" 2>/dev/null || true

[ -n "${GITHUB_STEP_SUMMARY:-}" ] && cat "$SUMMARY" >> "$GITHUB_STEP_SUMMARY"
cat "$SUMMARY"
echo "Failed flows: $failed"
[ "$failed" -eq 0 ]
