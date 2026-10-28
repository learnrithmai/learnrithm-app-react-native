/**
 * Typecheck baseline guard — tests the GUARD'S LOGIC, not tsc itself.
 *
 * The guard must fail the build when the strict-typecheck error count grows
 * past the recorded baseline and pass when it is at or below it. Spawning the
 * real `tsc` here would take a minute and depend on repo state, so these tests
 * exercise the pure functions (parse + evaluate) and the baseline file I/O
 * against a temp copy.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');

const guard = require('../typecheckGuard');

describe('parseErrorCount', () => {
  it('counts every `error TSxxxx` diagnostic in raw tsc output', () => {
    const output = [
      'src/app/foo.tsx(12,3): error TS2304: Cannot find name Bar.',
      'src/app/foo.tsx(13,9): error TS7006: Parameter implicitly has an any type.',
      '  Overload 1 of 2 gave the following error.', // continuation line, no code
      'src/lib/api/client.ts(40,10): error TS2554: Expected 0 arguments, but got 1.',
      'e2e/quizFlow.e2e.ts(238,21): error TS1005: \'>\' expected.',
    ].join('\n');
    expect(guard.parseErrorCount(output)).toBe(4);
  });

  it('returns 0 for clean output', () => {
    expect(guard.parseErrorCount('')).toBe(0);
    expect(guard.parseErrorCount('Some warning without an error code\n')).toBe(0);
  });

  it('counts every TS-code token on a line, including ones inside the message text', () => {
    const output =
      'src/a.ts(1,1): error TS2304: Cannot find name error TS9999 anywhere.';
    // Known approximation: the count is token-based, so a message that itself
    // mentions a TS code adds one. Conservative in the safe direction (an
    // over-count can only make the guard stricter, never looser).
    expect(guard.parseErrorCount(output)).toBe(2);
  });
});

describe('evaluate', () => {
  it('FAILS when the error count grows past the baseline', () => {
    const r = guard.evaluate(1560, 1558);
    expect(r.ok).toBe(false);
    expect(r.grew).toBe(true);
    expect(r.delta).toBe(2);
    expect(r.message).toMatch(/Typecheck regression/);
  });

  it('PASSES when the count is equal to the baseline', () => {
    const r = guard.evaluate(1558, 1558);
    expect(r.ok).toBe(true);
    expect(r.delta).toBe(0);
  });

  it('PASSES (and reports the headroom) when errors were fixed below baseline', () => {
    const r = guard.evaluate(1500, 1558);
    expect(r.ok).toBe(true);
    expect(r.delta).toBe(-58);
  });
});

describe('readBaseline / writeBaseline', () => {
  it('round-trips a count through a temp baseline file', () => {
    const tmp = path.join(os.tmpdir(), `tc-baseline-${Date.now()}.txt`);
    try {
      guard.writeBaseline(1234, tmp);
      expect(guard.readBaseline(tmp)).toBe(1234);
      expect(fs.readFileSync(tmp, 'utf8')).toMatch(/1234/);
    } finally {
      fs.unlinkSync(tmp);
    }
  });

  it('ignores numbers inside comment lines and reads the recorded count', () => {
    const tmp = path.join(os.tmpdir(), `tc-baseline-${Date.now()}.txt`);
    fs.writeFileSync(tmp, '# comment mentions 999\n1558  (recorded 2026-10-27)\n');
    try {
      expect(guard.readBaseline(tmp)).toBe(1558);
    } finally {
      fs.unlinkSync(tmp);
    }
  });
});
