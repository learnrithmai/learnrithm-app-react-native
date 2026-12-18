#!/usr/bin/env bash
# Runs the .maestro flows, in file order, against the booted emulator.
# A failing flow does not stop the run: all flows execute, results go to
# e2e-results/, and the script exits non-zero if any flow failed.
#
#   SUITE=full  every flow (functional flows + screenshot tours)
#   SUITE=tour  sign in, then only the screenshot tours
#   SCREEN=WxH@density   override the display (e.g. 720x1280@360), optional
#   NIGHT=yes|no         system dark mode
set -u

APP_ID="${APP_ID:-com.learnrithmai.learnrithmaiteacher}"
SUITE="${SUITE:-full}"
OUT="e2e-results"
FLOWS="$OUT/flows"
ROOT="$PWD"
rm -rf "$OUT" && mkdir -p "$OUT/screenshots"

if [ -z "${LOGIN_EMAIL:-}" ] || [ -z "${LOGIN_PASSWORD:-}" ]; then
  echo "::warning::LOGIN_EMAIL / LOGIN_PASSWORD secrets are not set - flows that sign in will fail."
fi

if [ -n "${SCREEN:-}" ]; then
  adb shell wm size "${SCREEN%@*}"
  adb shell wm density "${SCREEN#*@}"
fi
adb shell cmd uimode night "${NIGHT:-no}"
# A resized emulator throws "System UI isn't responding" dialogs over the app.
adb shell settings put global hide_error_dialogs 1
adb shell settings put secure anr_show_background 0 || true
[ -n "${SCREEN:-}" ] && sleep 20
adb shell wm size; adb shell wm density

APK=$(ls "${APK_DIR:-android/app/build/outputs/apk/release}"/*.apk | head -1)
echo "Installing $APK"
adb install -r "$APK" || exit 1

# The flows carry the iOS bundle id; run copies that point at the Android package.
cp -r .maestro "$FLOWS"
find "$FLOWS" -name '*.yaml' -exec sed -i "s/^appId: .*/appId: ${APP_ID}/" {} +

if [ "$SUITE" = "quick" ]; then
  # Fast look at the signed-in screens only.
  LIST="02_login_valid 20_tour_signed_in 23_tour_new_features"
elif [ "$SUITE" = "tour" ]; then
  LIST="22_onboarding_walk 02_login_valid 20_tour_signed_in 23_tour_new_features 21_tour_signed_out"
else
  # Tours run while still signed in (20) and after sign-out (21).
  LIST="22_onboarding_walk 01_login_edge_cases 02_login_valid 03_tabs_navigation 04_dashboard_elements 05_quiz_create_complete 06_ai_helper 07_profile 08_settings 09_course_create 20_tour_signed_in 23_tour_new_features 10_logout 11_forgot_password 21_tour_signed_out"
fi

adb logcat -c || true
adb logcat '*:W' > "$OUT/logcat.txt" 2>&1 &
LOGCAT_PID=$!

SUMMARY="$OUT/summary.md"
{
  echo "## Android E2E - ${RUN_LABEL:-default}"
  echo
  echo "| Flow | Result | Time |"
  echo "|---|---|---|"
} > "$SUMMARY"

failed=0
cd "$OUT/screenshots" || exit 1   # takeScreenshot writes into the working directory
for name in $LIST; do
  f="$ROOT/$FLOWS/$name.yaml"
  echo "::group::$name"
  start=$(date +%s)
  # The onboarding walk is also filmed, so motion can be reviewed, not just stills.
  if [ "$name" = "22_onboarding_walk" ]; then
    # screenrecord stops after three minutes, so film back-to-back segments.
    rm -f /tmp/walk_rec_stop
    (
      for i in 1 2 3 4; do
        [ -f /tmp/walk_rec_stop ] && break
        adb shell screenrecord --time-limit 170 --bit-rate 4000000 "/sdcard/onboarding_walk_$i.mp4" || true
      done
    ) &
    REC_PID=$!
  fi
  if maestro test "$f" \
      -e LOGIN_EMAIL="${LOGIN_EMAIL:-}" -e LOGIN_PASSWORD="${LOGIN_PASSWORD:-}" \
      --format junit --output "$ROOT/$OUT/$name.xml" \
      --debug-output "$ROOT/$OUT/debug/$name" --flatten-debug-output; then
    result="PASS"
  else
    result="FAIL"
    failed=$((failed + 1))
    adb exec-out screencap -p > "FAILED_$name.png" 2>/dev/null || true
  fi
  if [ "$name" = "22_onboarding_walk" ]; then
    touch /tmp/walk_rec_stop
    adb shell pkill -INT screenrecord 2>/dev/null || true
    wait "$REC_PID" 2>/dev/null || true
    sleep 3
    for i in 1 2 3 4; do
      adb pull "/sdcard/onboarding_walk_$i.mp4" "$ROOT/$OUT/onboarding_walk_$i.mp4" >/dev/null 2>&1 || true
    done
  fi
  secs=$(( $(date +%s) - start ))
  echo "::endgroup::"
  echo "RESULT $name $result ${secs}s"
  echo "| $name | $result | ${secs}s |" >> "$ROOT/$SUMMARY"
done
cd "$ROOT"

kill "$LOGCAT_PID" 2>/dev/null || true
[ -n "${GITHUB_STEP_SUMMARY:-}" ] && cat "$SUMMARY" >> "$GITHUB_STEP_SUMMARY"
cat "$SUMMARY"
echo "Screenshots: $(ls "$OUT/screenshots" | wc -l)"
echo "Failed flows: $failed"
[ "$failed" -eq 0 ]
