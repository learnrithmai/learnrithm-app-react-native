/**
 * Study sessions + exam mode API (backend /api/v2/study/*).
 * The API client is required lazily so the pure parts of this folder stay
 * importable from tests and the widget bridge.
 */
import type { CompleteSessionBody, StudyExam, StudyGoal, StudyPlan, StudySummary, StudyToday } from './types';

function client() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('@/lib/api/client').default as {
    get: (url: string, config?: unknown) => Promise<{ data: any }>;
    post: (url: string, body?: unknown, config?: unknown) => Promise<{ data: any }>;
    delete: (url: string, config?: unknown) => Promise<{ data: any }>;
  };
}

export async function planSession(minutes: number, goal: StudyGoal): Promise<StudyPlan> {
  const res = await client().post('/study/sessions/plan', { minutes, goal });
  return res.data as StudyPlan;
}

export async function completeSession(sessionId: string, body: CompleteSessionBody): Promise<StudySummary> {
  const res = await client().post(`/study/sessions/${encodeURIComponent(sessionId)}/complete`, body);
  return res.data as StudySummary;
}

export async function listExams(): Promise<StudyExam[]> {
  const res = await client().get('/study/exams');
  return Array.isArray(res.data?.exams) ? (res.data.exams as StudyExam[]) : [];
}

export async function createExam(input: { subject: string; examDate: string; courseId?: string | null }): Promise<StudyExam> {
  const res = await client().post('/study/exams', input);
  return res.data as StudyExam;
}

export async function deleteExam(id: string): Promise<void> {
  await client().delete(`/study/exams/${encodeURIComponent(id)}`);
}

export async function getStudyToday(): Promise<StudyToday> {
  const res = await client().get('/study/today');
  return { exam: res.data?.exam ?? null, session: res.data?.session ?? null };
}

/** The server's reason for a failed call, or a plain fallback. */
export function studyErrorMessage(error: unknown, fallback: string): string {
  const e = error as { response?: { data?: { error?: unknown; code?: unknown } } } | null;
  const message = e?.response?.data?.error;
  return typeof message === 'string' && message.trim() ? message.trim() : fallback;
}

export function studyErrorCode(error: unknown): string | null {
  const code = (error as { response?: { data?: { code?: unknown } } } | null)?.response?.data?.code;
  return typeof code === 'string' ? code : null;
}
