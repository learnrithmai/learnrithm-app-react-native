/**
 * Exam countdown maths and copy. Pure: shared by the dashboard card, the exam
 * screen, onboarding and the widgets bridge. Dates are local calendar days
 * (yyyy-MM-dd), so "days left" changes at the student's own midnight.
 */
const MS_PER_DAY = 86_400_000;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Local calendar day, yyyy-MM-dd. */
export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Midnight local time of a yyyy-MM-dd key, or null when it is not a real date. */
export function fromDateKey(key: string | null | undefined): Date | null {
  const m = DATE_RE.exec(String(key ?? ''));
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(y, mo - 1, d);
  return date.getFullYear() === y && date.getMonth() === mo - 1 && date.getDate() === d ? date : null;
}

/** Whole calendar days from today to the exam (0 = today, negative = passed); null for a bad date. */
export function daysUntil(examDate: string | null | undefined, now: Date = new Date()): number | null {
  const exam = fromDateKey(examDate);
  if (!exam) return null;
  // UTC day numbers of the two local dates: immune to daylight-saving shifts.
  const a = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const b = Date.UTC(exam.getFullYear(), exam.getMonth(), exam.getDate());
  return Math.round((b - a) / MS_PER_DAY);
}

export function addDaysKey(days: number, now: Date = new Date()): string {
  return toDateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + days));
}

/** A date an exam can be set for: today up to three years out. */
export function isValidExamDate(examDate: string | null | undefined, now: Date = new Date()): boolean {
  const days = daysUntil(examDate, now);
  return days != null && days >= 0 && days <= 366 * 3;
}

/** "in 12 days" / "tomorrow" / "today" */
export function daysLeftPhrase(daysLeft: number): string {
  if (daysLeft <= 0) return 'today';
  if (daysLeft === 1) return 'tomorrow';
  return `in ${daysLeft} days`;
}

/** "Chemistry exam in 12 days" — empty when there is no subject or the exam has passed. */
export function examCountdownLine(
  exam: { subject?: string | null; examDate?: string | null } | null | undefined,
  now: Date = new Date()
): string {
  const subject = (exam?.subject ?? '').trim();
  const days = daysUntil(exam?.examDate, now);
  if (!subject || days == null || days < 0) return '';
  return `${subject} exam ${daysLeftPhrase(days)}`;
}

/** "12 Jan 2027" */
export function formatExamDate(examDate: string): string {
  const date = fromDateKey(examDate);
  if (!date) return '';
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

/** Dashboard card: "Chemistry exam in 12 days · readiness 62% · Today: 25 min" */
export function examCardLine(
  exam: { subject: string; examDate: string; readiness: number },
  session: { minutes: number; done: boolean } | null | undefined,
  now: Date = new Date()
): string {
  const head = examCountdownLine(exam, now);
  if (!head) return '';
  const parts = [head, `readiness ${Math.max(0, Math.min(100, Math.round(exam.readiness)))}%`];
  if (session) parts.push(session.done ? 'Today: done' : `Today: ${session.minutes} min`);
  return parts.join(' · ');
}

/** Clamp a day to the month it is in (31 → 30 for April, 29 → 28 off leap years). */
export function clampDay(year: number, monthIndex: number, day: number): number {
  const last = new Date(year, monthIndex + 1, 0).getDate();
  return Math.max(1, Math.min(last, day));
}

/**
 * The days of a month laid out in weeks starting on Monday, for the exam
 * calendar: null pads the days before the 1st and after the last.
 */
export function monthGrid(year: number, monthIndex: number): (number | null)[][] {
  const lead = (new Date(year, monthIndex, 1).getDay() + 6) % 7;
  const last = new Date(year, monthIndex + 1, 0).getDate();
  const cells: (number | null)[] = [...Array.from({ length: lead }, () => null), ...Array.from({ length: last }, (_, i) => i + 1)];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}
