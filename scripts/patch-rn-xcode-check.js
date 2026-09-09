/**
 * Patch RN's CocoaPods Xcode minimum-version check for local builds on
 * Xcode 16.0.
 *
 * Why: RN 0.86's pod helper raises "Please upgrade XCode" when it detects
 * Xcode < 16.1 (react-native/scripts/cocoapods/utils.rb,
 * check_minimum_required_xcode). This machine runs Xcode 16.0 beta
 * (16A5221g) and cannot be upgraded in place (macOS 15.0 too old for
 * current Xcode releases). The pod helper check gates `pod install` only;
 * the actual compile toolchain in 16.0 can still build RN 0.86 projects
 * (Swift 6 / clang versions in 16.0 meet the SDK's real requirements —
 * the 16.1 floor is a conservative gate, not a hard compiler requirement).
 *
 * Safety valves:
 *  - No-op when the check is absent (RN upgrade changes the file layout).
 *  - No-op when the minimum is already <= 16.0 (upgraded Xcode/RN).
 *  - Idempotent; logs loudly so the patch is never silent.
 *
 * Runs via the package.json "postinstall" hook so it also executes inside
 * EAS --local builds (which run a fresh `npm ci` in a temp copy of the
 * project — hand-editing node_modules locally would be wiped there).
 */

const fs = require('fs');
const path = require('path');

const HELPERS_RB = path.join(
  __dirname,
  '..',
  'node_modules',
  'react-native',
  'scripts',
  'cocoapods',
  'helpers.rb'
);

const MIN_VERSION_LINE = "return '16.1'";
const PATCHED_MARK = '16.0';
// Patched form: lower the floor to 16.0 so Xcode 16.0 passes the gate.
const PATCHED_LINE = "return '16.0'";

function main() {
  if (!fs.existsSync(HELPERS_RB)) {
    console.log(
      '[patch-rn-xcode-check] helpers.rb not found (RN layout changed?) — skipping'
    );
    return;
  }

  const source = fs.readFileSync(HELPERS_RB, 'utf8');

  if (source.includes("'16.0'")) {
    console.log('[patch-rn-xcode-check] already patched — skipping');
    return;
  }

  if (!source.includes(MIN_VERSION_LINE)) {
    // Either RN bumped the min past 16.1 (patch useless) or the check moved.
    // Warn loudly rather than fail the install — pod install will surface
    // the real state anyway.
    console.warn(
      '[patch-rn-xcode-check] expected minimum-version line not found — skipping (check manually if pod install fails with "Please upgrade XCode")'
    );
    return;
  }

  fs.writeFileSync(
    HELPERS_RB,
    source.replace(MIN_VERSION_LINE, PATCHED_LINE)
  );
  console.log(
    `[patch-rn-xcode-check] lowered RN min Xcode check 16.1 → ${PATCHED_MARK} (Xcode 16.0 local build)`
  );
}

main();
