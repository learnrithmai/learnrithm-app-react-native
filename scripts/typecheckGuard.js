/**
 * Typecheck baseline guard.
 *
 * `npx tsc --noEmit -p tsconfig.check.json` currently reports ~1.5k pre-existing
 * semantic type errors (see typecheck-baseline.txt). Fixing them all is out of
 * scope; letting them grow silently is worse. This guard re-runs the same
 * command and fails when the error count EXCEEDS the recorded baseline, so any
 * regression introduced by new code breaks CI / the local gate.
 *
 * Usage:
 *   node scripts/typecheckGuard.js            # run tsc, compare to baseline
 *   node scripts/typecheckGuard.js --update   # re-record the baseline
 *
 * The pure logic (parsing + comparison) lives in the exported functions so
 * scripts/__tests__/typecheckGuard.test.js can test the guard itself without
 * spawning tsc.
 */
'use strict';

const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const BASELINE_FILE = path.join(__dirname, '..', 'typecheck-baseline.txt');
const TSC_ARGS = ['--noEmit', '-p', 'tsconfig.check.json'];

/**
 * Count `error TSxxxx` diagnostics in raw tsc output. tsc prints one line per
 * error to stdout; a line can also carry a multi-line message, but only lines
 * matching the canonical `path(line,col): error TSxxxx: message` shape count.
 */
function parseErrorCount(output) {
  const matches = output.match(/error TS\d+/g);
  return matches ? matches.length : 0;
}

/** Read the recorded baseline. Comment lines (# ...) are ignored. */
function readBaseline(file = BASELINE_FILE) {
  const raw = fs.readFileSync(file, 'utf8');
  const body = raw
    .split('\n')
    .filter((line) => !line.trimStart().startsWith('#'))
    .join('\n');
  const m = body.match(/\d+/);
  if (!m) {
    throw new Error(`typecheck-baseline.txt does not contain an error count: ${file}`);
  }
  return parseInt(m[0], 10);
}

/**
 * Compare current vs baseline.
 *   current >  baseline -> { ok: false, ... }  (new type errors — fail)
 *   current <= baseline -> { ok: true, ... }   (at or below baseline — pass)
 */
function evaluate(current, baseline) {
  const grew = current > baseline;
  return {
    ok: !grew,
    grew,
    delta: current - baseline,
    message: grew
      ? `Typecheck regression: ${current} errors > baseline ${baseline} (+${current - baseline}). ` +
        'Fix the new errors in the modules you touched, or — only when the baseline ' +
        'itself is meant to move — run `npm run typecheck:guard -- --update` and ' +
        'explain the increase in the commit message.'
      : `Typecheck OK: ${current} errors, at or below baseline ${baseline}.`,
  };
}

function writeBaseline(count, file = BASELINE_FILE) {
  const stamp = new Date().toISOString().slice(0, 10);
  fs.writeFileSync(
    file,
    [
      `# Typecheck error baseline for \`npx tsc --noEmit -p tsconfig.check.json\`.`,
      `# Guarded by scripts/typecheckGuard.js (fails when the count grows).`,
      `# Refresh with: npm run typecheck:guard -- --update`,
      `${count}  (recorded ${stamp})`,
      '',
    ].join('\n')
  );
}

function runTsc() {
  try {
    // tsc exits non-zero when errors exist; capture output either way.
    return execFileSync('npx', ['tsc', ...TSC_ARGS], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (err) {
    return `${err.stdout || ''}${err.stderr || ''}`;
  }
}

function main(argv) {
  if (argv.includes('--update')) {
    const count = parseErrorCount(runTsc());
    writeBaseline(count);
    console.log(`Baseline updated: ${count} type errors recorded in typecheck-baseline.txt`);
    return 0;
  }

  const baseline = readBaseline();
  const current = parseErrorCount(runTsc());
  const result = evaluate(current, baseline);
  console.log(result.message);
  return result.ok ? 0 : 1;
}

if (require.main === module) {
  process.exit(main(process.argv.slice(2)));
}

module.exports = {
  parseErrorCount,
  readBaseline,
  evaluate,
  writeBaseline,
  runTsc,
  BASELINE_FILE,
};
