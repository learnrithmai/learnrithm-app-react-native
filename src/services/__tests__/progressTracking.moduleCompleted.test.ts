/**
 * BUG-012 — `module_completed` funnel event tests
 *
 * The event fires from progressTracking.updateTopicProgress (the allowed
 * chokepoint — the lesson screens are owned by another agent this sprint) on
 * the pending/in-progress → completed TRANSITION only:
 *   - fires exactly once per real completion;
 *   - repeat / idempotent completion calls for an already-completed topic do
 *     NOT fire again;
 *   - each new topic that completes fires its own event;
 *   - the quiz-passed path fires too.
 */

// Stateful AsyncStorage mock so local progress persists between update calls
// within a test (that is what makes the transition guard observable).
const mockStorage = new Map<string, string>();

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn((key: string) =>
      Promise.resolve(
        mockStorage.has(key) ? (mockStorage.get(key) as string) : null
      )
    ),
    setItem: jest.fn((key: string, value: string) => {
      mockStorage.set(key, value);
      return Promise.resolve();
    }),
    removeItem: jest.fn((key: string) => {
      mockStorage.delete(key);
      return Promise.resolve();
    }),
    multiRemove: jest.fn((keys: string[]) => {
      keys.forEach((k) => mockStorage.delete(k));
      return Promise.resolve();
    }),
    clear: jest.fn(() => Promise.resolve()),
  },
}));

const mockGetCourseTopics = jest.fn();
jest.mock('@/lib/api/client', () => ({
  __esModule: true,
  quizApi: {
    getCourseTopics: (courseId: string) => mockGetCourseTopics(courseId),
  },
  default: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    delete: jest.fn(),
    patch: jest.fn(),
  },
}));

const mockLogModuleCompleted = jest.fn().mockResolvedValue(undefined);
jest.mock('@/services/analytics', () => ({
  __esModule: true,
  logModuleCompleted: (params: unknown) => mockLogModuleCompleted(params),
}));

import { progressTracking } from '../progressTracking';

const TOPICS = [
  { id: 't1', title: 'Intro to Algebra', order: 1, hasQuiz: false },
  { id: 't2', title: 'Advanced Algebra', order: 2, hasQuiz: false },
];

/** Flush the fire-and-forget dynamic import chain inside updateTopicProgress. */
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('progressTracking — module_completed funnel event (BUG-012)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockStorage.clear();
    mockGetCourseTopics.mockResolvedValue({ success: true, topics: TOPICS });
  });

  it('fires module_completed exactly once when a topic first completes', async () => {
    await progressTracking.completeLesson('t1', 'c1');
    await flush();

    expect(mockLogModuleCompleted).toHaveBeenCalledTimes(1);
    expect(mockLogModuleCompleted).toHaveBeenCalledWith({
      moduleId: 't1',
      courseId: 'c1',
      moduleTitle: 'Intro to Algebra',
    });
  });

  it('does NOT fire again on an idempotent repeat completion of the same topic', async () => {
    await progressTracking.completeLesson('t1', 'c1');
    await flush();
    expect(mockLogModuleCompleted).toHaveBeenCalledTimes(1);

    // Lesson screens may call completion twice (double-tap, resume, re-mark).
    await progressTracking.completeLesson('t1', 'c1');
    await flush();
    await progressTracking.updateTopicProgress({
      topicId: 't1',
      courseId: 'c1',
      lessonCompleted: true,
    });
    await flush();

    expect(mockLogModuleCompleted).toHaveBeenCalledTimes(1);
  });

  it('fires again for each NEW topic that completes', async () => {
    await progressTracking.completeLesson('t1', 'c1');
    await flush();
    await progressTracking.completeLesson('t2', 'c1');
    await flush();

    expect(mockLogModuleCompleted).toHaveBeenCalledTimes(2);
    expect(mockLogModuleCompleted).toHaveBeenLastCalledWith({
      moduleId: 't2',
      courseId: 'c1',
      moduleTitle: 'Advanced Algebra',
    });
  });

  it('fires via the quiz-passed completion path too', async () => {
    await progressTracking.completeQuiz('t1', 'c1', 90, true);
    await flush();

    expect(mockLogModuleCompleted).toHaveBeenCalledTimes(1);
    expect(mockLogModuleCompleted).toHaveBeenCalledWith({
      moduleId: 't1',
      courseId: 'c1',
      moduleTitle: 'Intro to Algebra',
    });
  });

  it('never fires when the update does not complete the topic', async () => {
    await progressTracking.updateTopicProgress({
      topicId: 't1',
      courseId: 'c1',
      status: 'in_progress',
    });
    await flush();

    expect(mockLogModuleCompleted).not.toHaveBeenCalled();
  });
});
