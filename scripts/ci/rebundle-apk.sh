#!/usr/bin/env bash
# Replaces the JS bundle inside a previously built release APK (shell/*.apk)
# with one built from the current source, and writes the result to apk/.
# Only valid while nothing native has changed since the shell was built; the
# workflow guarantees that through the native hash in the shell's cache key.
set -euo pipefail

SHELL_APK=$(ls shell/*.apk | head -1)
OUT=$(mktemp -d)
mkdir -p "$OUT/assets" "$OUT/res" apk

ENTRY=$(node -e "require('expo/scripts/resolveAppEntry')" "$PWD" android absolute)
echo "Bundling $ENTRY"
npx expo export:embed --platform android --dev false --reset-cache \
  --entry-file "$ENTRY" \
  --bundle-output "$OUT/index.js" \
  --assets-dest "$OUT/res"

# The release build runs Hermes bytecode; compile the same way Gradle does.
HERMESC=$(find node_modules -type f -path '*linux64-bin/hermesc' | head -1 || true)
if [ -n "$HERMESC" ]; then
  "$HERMESC" -emit-binary -O -out "$OUT/assets/index.android.bundle" "$OUT/index.js"
else
  echo "::warning::hermesc not found - shipping plain JS (slower start)"
  cp "$OUT/index.js" "$OUT/assets/index.android.bundle"
fi

cp "$SHELL_APK" "$OUT/app.apk"
(cd "$OUT" && zip -q -0 app.apk assets/index.android.bundle)

BT=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)
"$BT/zipalign" -f -p 4 "$OUT/app.apk" "$OUT/aligned.apk"
keytool -genkeypair -keystore "$OUT/e2e.jks" -storepass android -keypass android -alias e2e \
  -keyalg RSA -keysize 2048 -validity 30 -dname "CN=e2e" >/dev/null 2>&1
"$BT/apksigner" sign --ks "$OUT/e2e.jks" --ks-pass pass:android --key-pass pass:android \
  --out "apk/$(basename "$SHELL_APK")" "$OUT/aligned.apk"
"$BT/apksigner" verify "apk/$(basename "$SHELL_APK")"
ls -la apk
