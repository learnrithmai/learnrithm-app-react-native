jest.mock('../store', () => ({ reportProgress: jest.fn(async () => []) }));

import { __resetApiEventsForTests, attachAchievementTracking, eventFromApiResponse } from '../apiEvents';
import { reportProgress } from '../store';

beforeEach(() => {
  __resetApiEventsForTests();
  (reportProgress as jest.Mock).mockClear();
});

describe('eventFromApiResponse', () => {
  it('ignores reads, failures and unrelated calls', () => {
    expect(eventFromApiResponse('get', '/quiz/generate', null, {})).toBeNull();
    expect(eventFromApiResponse('post', '/quiz/generate', null, { success: false })).toBeNull();
    expect(eventFromApiResponse('post', '/user/streak/restore', null, {})).toBeNull();
    expect(eventFromApiResponse('post', '/course/abc/share', null, {})).toBeNull();
    expect(eventFromApiResponse(undefined, undefined, null, null)).toBeNull();
  });

  it('maps quiz generation', () => {
    expect(eventFromApiResponse('POST', '/quiz/generate', '{}', { success: true })).toEqual({ type: 'quiz_created' });
    expect(eventFromApiResponse('post', '/ai/generate-quiz', {}, {})).toEqual({ type: 'quiz_created' });
    expect(eventFromApiResponse('post', '/quiz/generate-from-bank', {}, {})).toEqual({
      type: 'quiz_created',
      examPrep: true,
    });
  });

  it('counts a group quiz once: generate then create session', () => {
    expect(eventFromApiResponse('post', '/quiz/generate', {}, {}, 1_000)).toEqual({ type: 'quiz_created' });
    expect(eventFromApiResponse('post', '/quiz/sessions', {}, { sessionCode: 'ABC' }, 30_000)).toBeNull();
    // A session with no recent generation (e.g. questions from a document) counts.
    expect(eventFromApiResponse('post', '/quiz/sessions', {}, { sessionCode: 'DEF' }, 40_000)).toEqual({
      type: 'quiz_created',
    });
  });

  it('maps solo results with the score from the request, flagging exam prep', () => {
    eventFromApiResponse('post', '/quiz/generate-from-bank', {}, {});
    expect(
      eventFromApiResponse('post', '/quiz/save-result', JSON.stringify({ score: 10, totalQuestions: 10 }), {})
    ).toEqual({ type: 'quiz_completed', score: 10, total: 10, examPrep: true });

    eventFromApiResponse('post', '/quiz/generate', {}, {});
    expect(eventFromApiResponse('post', '/quiz/save-result', { score: 3, totalQuestions: 10 }, {})).toEqual({
      type: 'quiz_completed',
      score: 3,
      total: 10,
      examPrep: false,
    });
  });

  it('maps session submissions with the score from the response', () => {
    expect(
      eventFromApiResponse('post', '/quiz/session/XYZ/submit', {}, { success: true, result: { score: 7, total: 8 } })
    ).toEqual({ type: 'quiz_completed', score: 7, total: 8, examPrep: false });
  });

  it('maps course creation', () => {
    ['/course', '/quiz/generate-personalized-course', '/quiz/generate-progressive-course'].forEach((url) =>
      expect(eventFromApiResponse('post', url, {}, {})).toEqual({ type: 'course_created' })
    );
    expect(eventFromApiResponse('post', '/course/roadmap', {}, {})).toBeNull();
  });

  it('reports course completion only when the last topic is done', () => {
    const url = '/topic/t1/complete';
    const body = JSON.stringify({ courseId: 'c9' });
    expect(
      eventFromApiResponse('post', url, body, { progress: { completedTopics: 3, totalTopics: 8, percentage: 37 } })
    ).toBeNull();
    expect(eventFromApiResponse('post', url, body, {})).toBeNull();
    expect(
      eventFromApiResponse('post', url, body, { progress: { completedTopics: 8, totalTopics: 8, percentage: 100 } })
    ).toEqual({ type: 'course_completed', courseId: 'c9' });
  });
});

describe('attachAchievementTracking', () => {
  it('reports the event and returns the response untouched', () => {
    let handler: (r: any) => any = (r) => r;
    attachAchievementTracking({ interceptors: { response: { use: (fn) => (handler = fn) } } });

    const response = { config: { method: 'post', url: '/course', data: '{}' }, data: { success: true } };
    expect(handler(response)).toBe(response);
    expect(reportProgress).toHaveBeenCalledWith({ type: 'course_created' });

    const other = { config: { method: 'get', url: '/user/progress' }, data: {} };
    expect(handler(other)).toBe(other);
    expect(reportProgress).toHaveBeenCalledTimes(1);
    expect(handler(undefined)).toBeUndefined();
  });
});
