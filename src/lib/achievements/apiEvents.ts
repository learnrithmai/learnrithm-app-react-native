/**
 * Maps successful API calls to achievement events, so one axios response
 * interceptor covers every screen that creates or finishes a quiz/course
 * instead of editing each screen.
 *
 * Kept free of imports from the API client (which imports this file).
 */
import type { AchievementEvent } from './types';
import { reportProgress } from './store';

function parseBody(data: unknown): any {
  if (!data) return {};
  if (typeof data === 'string') {
    try {
      return JSON.parse(data);
    } catch {
      return {};
    }
  }
  return typeof data === 'object' ? data : {};
}

/** Session codes of quizzes generated from the past-question bank. */
const examPrepSessions = new Set<string>();
let lastGeneratedWasExamPrep = false;
/**
 * A group quiz generates questions and then creates a session from them.
 * That is one quiz, so a session created shortly after a generation is not
 * counted again.
 */
const SESSION_AFTER_GENERATE_MS = 5 * 60_000;
let lastGeneratedAt = Number.NEGATIVE_INFINITY;

export function __resetApiEventsForTests(): void {
  examPrepSessions.clear();
  lastGeneratedWasExamPrep = false;
  lastGeneratedAt = Number.NEGATIVE_INFINITY;
}

/** Pure mapping; exported for tests. Returns null for uninteresting calls. */
export function eventFromApiResponse(
  method: string | undefined,
  url: string | undefined,
  requestData: unknown,
  responseData: unknown,
  nowMs: number = Date.now()
): AchievementEvent | null {
  if (!url || (method || '').toLowerCase() !== 'post') return null;
  const path = url.split('?')[0].replace(/\/+$/, '');
  const res = parseBody(responseData);
  if (res && res.success === false) return null;

  // Quiz created
  if (path.endsWith('/quiz/generate-from-bank')) {
    lastGeneratedWasExamPrep = true;
    lastGeneratedAt = nowMs;
    const code = res.sessionCode ?? res.quiz?.sessionCode;
    if (code) examPrepSessions.add(String(code));
    return { type: 'quiz_created', examPrep: true };
  }
  if (path.endsWith('/quiz/generate') || path.endsWith('/ai/generate-quiz')) {
    lastGeneratedWasExamPrep = false;
    lastGeneratedAt = nowMs;
    return { type: 'quiz_created' };
  }
  if (path.endsWith('/quiz/sessions')) {
    const code = res.sessionCode;
    const followsGeneration = nowMs - lastGeneratedAt < SESSION_AFTER_GENERATE_MS;
    if (followsGeneration) {
      if (lastGeneratedWasExamPrep && code) examPrepSessions.add(String(code));
      lastGeneratedAt = Number.NEGATIVE_INFINITY;
      return null;
    }
    return { type: 'quiz_created' };
  }

  // Quiz completed
  if (path.endsWith('/quiz/save-result')) {
    const req = parseBody(requestData);
    const examPrep = lastGeneratedWasExamPrep;
    return {
      type: 'quiz_completed',
      score: Number(req.score) || 0,
      total: Number(req.totalQuestions) || 0,
      examPrep,
    };
  }
  const submit = path.match(/\/quiz\/session\/([^/]+)\/submit$/);
  if (submit) {
    const result = res.result ?? {};
    return {
      type: 'quiz_completed',
      score: Number(result.score) || 0,
      total: Number(result.total) || 0,
      examPrep: examPrepSessions.has(submit[1]),
    };
  }

  // Course created
  if (
    path.endsWith('/course') ||
    path.endsWith('/quiz/generate-personalized-course') ||
    path.endsWith('/quiz/generate-progressive-course')
  ) {
    return { type: 'course_created' };
  }

  // Course completed: the last topic of a course was marked complete.
  if (/\/topic\/[^/]+\/complete$/.test(path)) {
    const progress = res.progress;
    const done =
      progress &&
      progress.totalTopics > 0 &&
      (progress.completedTopics >= progress.totalTopics || progress.percentage >= 100);
    if (!done) return null;
    const req = parseBody(requestData);
    const courseId = res.courseId ?? req.courseId;
    return { type: 'course_completed', courseId: courseId ? String(courseId) : undefined };
  }

  return null;
}

interface AxiosLike {
  interceptors: {
    response: { use(onFulfilled: (response: any) => any): unknown };
  };
}

/** Installs the response interceptor. Never alters or delays a response. */
export function attachAchievementTracking(client: AxiosLike): void {
  client.interceptors.response.use((response) => {
    try {
      const event = eventFromApiResponse(
        response?.config?.method,
        response?.config?.url,
        response?.config?.data,
        response?.data
      );
      if (event) reportProgress(event).catch(() => {});
    } catch {
      // Tracking must never break a request.
    }
    return response;
  });
}
