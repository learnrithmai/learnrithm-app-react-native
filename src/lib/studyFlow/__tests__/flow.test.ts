import {
  buildCompleteBody,
  flowReducer,
  giveUpMessage,
  initialFlowState,
  isPass,
  isResumable,
  minutesFocused,
  minutesToFinish,
  practiseScore,
  shareMessage,
  shouldUnlock,
  stepIndex,
  type FlowAction,
  type FlowState,
} from '../flow';
import type { StudyPlan, StudySummary } from '../types';

const q = (id: string, correctIndex?: number) => ({ id, question: `${id}?`, options: ['a', 'b', 'c', 'd'], correctIndex, explanation: 'why' });

const plan = (practise = 2, prove = 3): StudyPlan => ({
  sessionId: 's1',
  title: 'Electrolysis',
  topic: 'Electrolysis',
  minutes: 25,
  goal: { type: 'course', courseId: 'c1' },
  passMark: 0.6,
  xp: { pass: 30, perCorrect: 5 },
  learn: { kind: 'lesson', estimatedMinutes: 10, courseId: 'c1', lessonTitle: 'Electrolysis' },
  practise: { estimatedMinutes: 9, questions: Array.from({ length: practise }, (_, i) => q(`p${i + 1}`, 1)) },
  prove: { estimatedMinutes: 6, questions: Array.from({ length: prove }, (_, i) => q(`x${i + 1}`)) },
});

const summary = (over: Partial<StudySummary> = {}): StudySummary => ({
  sessionId: 's1',
  title: 'Electrolysis',
  learnt: [],
  proveScore: 67,
  proveCorrect: 2,
  proveTotal: 3,
  passed: true,
  gaveUp: false,
  xp: 40,
  streakDays: 4,
  minutesFocused: 12,
  reviewScheduled: true,
  review: [],
  nextSession: null,
  ...over,
});

const run = (actions: FlowAction[], from: FlowState = initialFlowState) => actions.reduce(flowReducer, from);
const T0 = 1_000_000;
const started = (p = plan()) =>
  run([
    { type: 'SET_GOAL', goal: { type: 'course', courseId: 'c1' } },
    { type: 'PLAN_REQUEST' },
    { type: 'PLAN_READY', plan: p },
    { type: 'START', startedAt: T0, endsAt: T0 + 25 * 60_000 },
  ]);

describe('study flow state machine', () => {
  it('walks goal → planning → preview → learn → practise → prove → submitting → summary', () => {
    let s = run([{ type: 'SET_MINUTES', minutes: 10 }, { type: 'SET_GOAL', goal: { type: 'topic' } }]);
    expect(s).toMatchObject({ phase: 'goal', minutes: 10, goal: { type: 'topic' } });
    s = flowReducer(s, { type: 'PLAN_REQUEST' });
    expect(s.phase).toBe('planning');
    s = flowReducer(s, { type: 'PLAN_READY', plan: plan() });
    expect(s).toMatchObject({ phase: 'preview', practiseAnswers: [null, null], proveAnswers: [null, null, null] });
    s = flowReducer(s, { type: 'START', startedAt: T0, endsAt: T0 + 600_000 });
    expect(s.phase).toBe('learn');
    s = flowReducer(s, { type: 'LEARN_DONE' });
    expect(s).toMatchObject({ phase: 'practise', learnDone: true });
    s = run([{ type: 'PRACTISE_ANSWER', index: 1 }, { type: 'PRACTISE_NEXT' }, { type: 'PRACTISE_ANSWER', index: 0 }, { type: 'PRACTISE_NEXT' }], s);
    expect(s).toMatchObject({ phase: 'prove', practiseAnswers: [1, 0] });
    s = run(
      [
        { type: 'PROVE_ANSWER', index: 2 },
        { type: 'PROVE_NEXT' },
        { type: 'PROVE_ANSWER', index: 0 },
        { type: 'PROVE_NEXT' },
        { type: 'PROVE_ANSWER', index: 3 },
        { type: 'PROVE_NEXT' },
      ],
      s
    );
    expect(s).toMatchObject({ phase: 'submitting', proveAnswers: [2, 0, 3] });
    s = flowReducer(s, { type: 'SUMMARY_READY', summary: summary() });
    expect(s.phase).toBe('summary');
  });

  it('needs a goal to plan, and goes back to the goal with the reason when planning fails', () => {
    expect(flowReducer(initialFlowState, { type: 'PLAN_REQUEST' }).phase).toBe('goal');
    const s = run([{ type: 'SET_GOAL', goal: { type: 'topic' } }, { type: 'PLAN_REQUEST' }, { type: 'PLAN_FAILED', error: 'offline' }]);
    expect(s).toMatchObject({ phase: 'goal', error: 'offline', goal: { type: 'topic' } });
  });

  it('cannot skip ahead: no next without an answer, no start without a plan, no answers outside their phase', () => {
    let s = started();
    expect(flowReducer(s, { type: 'PROVE_ANSWER', index: 1 })).toBe(s);
    expect(flowReducer(s, { type: 'PRACTISE_NEXT' })).toBe(s);
    s = flowReducer(s, { type: 'LEARN_DONE' });
    expect(flowReducer(s, { type: 'PRACTISE_NEXT' })).toBe(s);
    expect(flowReducer(initialFlowState, { type: 'START', startedAt: 1, endsAt: 2 })).toBe(initialFlowState);
    expect(flowReducer(s, { type: 'SUMMARY_READY', summary: summary() })).toBe(s);
  });

  it('a practice answer is final, an exit-quiz answer can change until Next', () => {
    let s = flowReducer(started(), { type: 'LEARN_DONE' });
    s = run([{ type: 'PRACTISE_ANSWER', index: 0 }, { type: 'PRACTISE_ANSWER', index: 1 }], s);
    expect(s.practiseAnswers[0]).toBe(0);
    s = run([{ type: 'PRACTISE_NEXT' }, { type: 'PRACTISE_ANSWER', index: 1 }, { type: 'PRACTISE_NEXT' }], s);
    s = run([{ type: 'PROVE_ANSWER', index: 0 }, { type: 'PROVE_ANSWER', index: 3 }], s);
    expect(s.proveAnswers[0]).toBe(3);
  });

  it('skips a phase that has no questions', () => {
    const s = flowReducer(started(plan(0, 3)), { type: 'LEARN_DONE' });
    expect(s.phase).toBe('prove');
  });

  it('time-up keeps the session going; give up ends it', () => {
    let s = flowReducer(started(), { type: 'TIME_UP' });
    expect(s).toMatchObject({ phase: 'learn', timeUp: true });
    s = flowReducer(s, { type: 'GIVE_UP' });
    expect(s).toMatchObject({ phase: 'submitting', gaveUp: true });
    expect(buildCompleteBody(s, T0 + 7 * 60_000)).toMatchObject({ gaveUp: true, learnDone: false, minutesFocused: 7 });
    // not running: nothing to give up
    expect(flowReducer(initialFlowState, { type: 'GIVE_UP' })).toBe(initialFlowState);
    expect(flowReducer(initialFlowState, { type: 'TIME_UP' })).toBe(initialFlowState);
  });

  it('a failed submit stays on submitting with the error; reset keeps the chosen length', () => {
    let s = flowReducer(started(), { type: 'GIVE_UP' });
    s = flowReducer(s, { type: 'SUBMIT_FAILED', error: 'offline' });
    expect(s).toMatchObject({ phase: 'submitting', error: 'offline' });
    expect(flowReducer({ ...s, minutes: 45 }, { type: 'RESET' })).toEqual({ ...initialFlowState, minutes: 45 });
  });
});

describe('unlock rule', () => {
  it('apps unlock at time-up or as soon as the exit quiz is passed', () => {
    expect(shouldUnlock({ timeUp: false, gaveUp: false, summary: null })).toBe(false);
    expect(shouldUnlock({ timeUp: true, gaveUp: false, summary: null })).toBe(true);
    expect(shouldUnlock({ timeUp: false, gaveUp: false, summary: summary({ passed: true }) })).toBe(true);
    // failed with time left: stays locked until the timer ends
    expect(shouldUnlock({ timeUp: false, gaveUp: false, summary: summary({ passed: false }) })).toBe(false);
    expect(shouldUnlock({ timeUp: true, gaveUp: false, summary: summary({ passed: false }) })).toBe(true);
    expect(shouldUnlock({ timeUp: false, gaveUp: true, summary: null })).toBe(true);
  });

  it('passes at 60%', () => {
    expect(isPass(3, 5)).toBe(true);
    expect(isPass(2, 4)).toBe(false);
    expect(isPass(2, 3)).toBe(true);
    expect(isPass(0, 0)).toBe(false);
  });
});

describe('session maths', () => {
  it('scores practice against the key', () => {
    const s = { plan: plan(4, 3), practiseAnswers: [1, 1, 0, null] };
    expect(practiseScore(s)).toBe(0.5);
    expect(practiseScore({ plan: plan(0, 3), practiseAnswers: [] })).toBeNull();
  });

  it('minutes focused never exceeds the plan', () => {
    expect(minutesFocused({ startedAt: T0, minutes: 25 }, T0 + 12.9 * 60_000)).toBe(12);
    expect(minutesFocused({ startedAt: T0, minutes: 25 }, T0 + 90 * 60_000)).toBe(25);
    expect(minutesFocused({ startedAt: null, minutes: 25 }, T0)).toBe(0);
  });

  it('"you are N minutes from finishing" is the work left, capped by the clock', () => {
    let s = started();
    // 10 (reading) + 2 + 3 questions, 24 minutes on the clock
    expect(minutesToFinish(s, T0 + 60_000)).toBe(15);
    // only 4 minutes on the clock
    expect(minutesToFinish(s, T0 + 21 * 60_000)).toBe(4);
    s = run([{ type: 'LEARN_DONE' }, { type: 'PRACTISE_ANSWER', index: 1 }, { type: 'PRACTISE_NEXT' }, { type: 'PRACTISE_ANSWER', index: 1 }, { type: 'PRACTISE_NEXT' }], s);
    expect(minutesToFinish(s, T0 + 60_000)).toBe(3);
    expect(giveUpMessage(s, T0 + 60_000)).toContain("You're 3 minutes from finishing");
    s = run([{ type: 'PROVE_ANSWER', index: 0 }, { type: 'PROVE_NEXT' }, { type: 'PROVE_ANSWER', index: 0 }, { type: 'PROVE_NEXT' }], s);
    expect(giveUpMessage(s, T0 + 60_000)).toContain("You're 1 minute from finishing");
  });

  it('builds the completion body the server grades', () => {
    let s = run([{ type: 'LEARN_DONE' }, { type: 'PRACTISE_ANSWER', index: 1 }, { type: 'PRACTISE_NEXT' }, { type: 'PRACTISE_ANSWER', index: 0 }, { type: 'PRACTISE_NEXT' }], started());
    s = run([{ type: 'PROVE_ANSWER', index: 2 }, { type: 'PROVE_NEXT' }], s);
    expect(buildCompleteBody(s, T0 + 5 * 60_000)).toEqual({
      learnDone: true,
      practiseScore: 0.5,
      proveAnswers: [2, null, null],
      minutesFocused: 5,
      gaveUp: false,
    });
  });

  it('only an in-progress session can be resumed', () => {
    expect(isResumable(started())).toBe(true);
    expect(isResumable(initialFlowState)).toBe(false);
    expect(isResumable(run([{ type: 'GIVE_UP' }, { type: 'SUMMARY_READY', summary: summary() }], started()))).toBe(false);
    expect(isResumable(null)).toBe(false);
    expect(isResumable({ phase: 'learn' })).toBe(false);
  });

  it('labels the step and writes a share line', () => {
    expect(['goal', 'learn', 'practise', 'prove', 'summary'].map((p) => stepIndex(p as any))).toEqual([-1, 0, 1, 2, 2]);
    expect(shareMessage(summary())).toContain('I just studied Electrolysis for 12 minutes on Learnrithm and scored 2/3 on the exit quiz. 4-day streak.');
  });
});
