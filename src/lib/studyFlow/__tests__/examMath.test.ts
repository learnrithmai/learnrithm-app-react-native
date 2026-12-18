import {
  addDaysKey,
  clampDay,
  daysLeftPhrase,
  daysUntil,
  examCardLine,
  examCountdownLine,
  formatExamDate,
  fromDateKey,
  isValidExamDate,
  toDateKey,
} from '../examMath';

// Local-time dates on purpose: the countdown follows the student's calendar.
const NOW = new Date(2026, 11, 18, 23, 30);

describe('exam countdown maths', () => {
  it('counts whole calendar days, whatever the time of day', () => {
    expect(daysUntil('2026-12-30', NOW)).toBe(12);
    expect(daysUntil('2026-12-19', NOW)).toBe(1);
    expect(daysUntil('2026-12-19', new Date(2026, 11, 18, 0, 1))).toBe(1);
    expect(daysUntil('2026-12-18', NOW)).toBe(0);
    expect(daysUntil('2026-12-17', NOW)).toBe(-1);
    expect(daysUntil('2027-01-02', NOW)).toBe(15);
  });

  it('is not thrown by daylight-saving changes or leap days', () => {
    expect(daysUntil('2027-03-29', new Date(2027, 2, 27, 12))).toBe(2);
    expect(daysUntil('2028-03-01', new Date(2028, 1, 28, 12))).toBe(2);
  });

  it('rejects things that are not dates', () => {
    expect(daysUntil('2026-02-30', NOW)).toBeNull();
    expect(daysUntil('soon', NOW)).toBeNull();
    expect(daysUntil(null, NOW)).toBeNull();
    expect(fromDateKey('2026-13-01')).toBeNull();
    expect(isValidExamDate('2026-12-17', NOW)).toBe(false);
    expect(isValidExamDate('2026-12-18', NOW)).toBe(true);
    expect(isValidExamDate('2031-01-01', NOW)).toBe(false);
  });

  it('round-trips date keys and steps days across months', () => {
    expect(toDateKey(NOW)).toBe('2026-12-18');
    expect(addDaysKey(14, NOW)).toBe('2027-01-01');
    expect(toDateKey(fromDateKey('2027-01-09')!)).toBe('2027-01-09');
    expect(clampDay(2027, 1, 31)).toBe(28);
    expect(clampDay(2028, 1, 31)).toBe(29);
  });

  it('writes the countdown', () => {
    expect([0, 1, 12].map(daysLeftPhrase)).toEqual(['today', 'tomorrow', 'in 12 days']);
    expect(examCountdownLine({ subject: 'Chemistry', examDate: '2026-12-30' }, NOW)).toBe('Chemistry exam in 12 days');
    expect(examCountdownLine({ subject: 'Chemistry', examDate: '2026-12-19' }, NOW)).toBe('Chemistry exam tomorrow');
    expect(examCountdownLine({ subject: 'Chemistry', examDate: '2026-12-01' }, NOW)).toBe('');
    expect(examCountdownLine({ subject: ' ', examDate: '2026-12-30' }, NOW)).toBe('');
    expect(examCountdownLine(null, NOW)).toBe('');
    expect(formatExamDate('2027-01-09')).toBe('9 Jan 2027');
  });

  it('writes the dashboard card line', () => {
    const exam = { subject: 'Chemistry', examDate: '2026-12-30', readiness: 62 };
    expect(examCardLine(exam, { minutes: 25, done: false }, NOW)).toBe('Chemistry exam in 12 days · readiness 62% · Today: 25 min');
    expect(examCardLine(exam, { minutes: 25, done: true }, NOW)).toBe('Chemistry exam in 12 days · readiness 62% · Today: done');
    expect(examCardLine(exam, null, NOW)).toBe('Chemistry exam in 12 days · readiness 62%');
  });
});
