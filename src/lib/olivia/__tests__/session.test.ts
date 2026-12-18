import {
  ANAM,
  INTERRUPTION_MAX_MS,
  OliviaSession,
  SILENCE_END_GRACE_MS,
  SILENCE_PROMPT_MS,
  STILL_THERE_TEXT,
  getActiveOliviaSession,
  type OliviaActivityInfo,
  type OliviaControlAction,
  type OliviaDeps,
  type OliviaNativeBridge,
} from '../session';

const LESSON = { courseId: 'c1', lessonId: 'l1', topic: 'Biology: Cells' };

function makeTrack() {
  return { enabled: true, stop: jest.fn(), _setVolume: jest.fn() };
}

function makeHarness(opts: { native?: boolean; platform?: 'ios' | 'android'; present?: boolean; pip?: boolean; credits?: number } = {}) {
  const handlers: Record<string, (...args: any[]) => void> = {};
  const micTrack = makeTrack();
  const videoTrack = makeTrack();
  const audioTrack = makeTrack();
  const input = { getAudioTracks: () => [micTrack], release: jest.fn() };
  const remote = {
    toURL: () => 'stream://olivia',
    getAudioTracks: () => [audioTrack],
    getVideoTracks: () => [videoTrack],
  };
  const client = {
    addListener: jest.fn((event: string, cb: (...args: any[]) => void) => {
      handlers[event] = cb;
    }),
    stream: jest.fn(async () => [remote]),
    stopStreaming: jest.fn(async () => {}),
    talk: jest.fn(async () => {}),
    muteInputAudio: jest.fn(),
    unmuteInputAudio: jest.fn(),
  };
  let control: ((a: OliviaControlAction) => void) | null = null;
  let interruption: ((e: { type: 'began' | 'ended'; shouldResume: boolean }) => void) | null = null;
  const updates: OliviaActivityInfo[] = [];
  const native: OliviaNativeBridge & Record<string, any> = {
    platform: opts.platform ?? 'ios',
    configureAudio: jest.fn(() => true),
    prepare: jest.fn(() => true),
    present: jest.fn(() => opts.present ?? true),
    update: jest.fn((info: OliviaActivityInfo) => {
      updates.push(info);
    }),
    dismiss: jest.fn(),
    stop: jest.fn(),
    onControl: jest.fn((cb) => {
      control = cb;
      return () => {
        control = null;
      };
    }),
    onInterruption: jest.fn((cb) => {
      interruption = cb;
      return () => {
        interruption = null;
      };
    }),
  };
  const deps = {
    startSession: jest.fn(async (_input: { courseId: string; lessonId: string }): Promise<any> => ({ sessionToken: 'tok', sessionId: 's1', reservedCredits: opts.credits ?? 10 })),
    settleSession: jest.fn(async (_id: string) => ({})),
    requestMicPermission: jest.fn(async () => true),
    getUserMedia: jest.fn(async () => input),
    createClient: jest.fn(() => client),
    applyAudio: jest.fn(async (_speaker: boolean, _background: boolean) => true),
    restoreAudio: jest.fn(async () => {}),
    native: opts.native === false ? null : native,
    pipEnabled: opts.pip ?? false,
  };
  const session = new OliviaSession(deps as unknown as OliviaDeps);
  return {
    session,
    deps,
    client,
    native,
    updates,
    micTrack,
    videoTrack,
    input,
    emit: (event: string, ...args: any[]) => handlers[event]?.(...args),
    press: (a: OliviaControlAction) => control?.(a),
    interrupt: (type: 'began' | 'ended') => interruption?.({ type, shouldResume: type === 'ended' }),
    hasControlListener: () => control !== null,
  };
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date('2026-12-18T10:00:00Z'));
});

afterEach(() => {
  jest.useRealTimers();
});

describe('connect', () => {
  it('mints, streams and goes live with her video', async () => {
    const h = makeHarness();
    await h.session.connect(LESSON);
    expect(h.deps.startSession).toHaveBeenCalledWith({ courseId: 'c1', lessonId: 'l1' });
    expect(h.session.getState()).toMatchObject({ phase: 'live', videoUrl: 'stream://olivia', activity: 'listening', reservedCredits: 10 });
    expect(h.session.secondsLeft()).toBe(600);
    expect(getActiveOliviaSession()).toBe(h.session);
    expect(h.native.prepare).toHaveBeenCalledWith(expect.objectContaining({ sessionId: 's1', topic: 'Biology: Cells', minutesLeft: 10 }));
    await h.session.end();
    expect(getActiveOliviaSession()).toBeNull();
  });

  it('settles an orphaned reservation when a later step fails, and reports NO_CREDITS from the mint', async () => {
    const h = makeHarness();
    h.deps.requestMicPermission.mockResolvedValue(false);
    await h.session.connect(LESSON);
    expect(h.session.getState()).toMatchObject({ phase: 'error', errorMsg: 'Microphone permission is needed to talk to your teacher.' });
    expect(h.deps.settleSession).toHaveBeenCalledTimes(1);

    const broke = makeHarness();
    broke.deps.startSession.mockRejectedValue({ response: { data: { code: 'NO_CREDITS' } } });
    await broke.session.connect(LESSON);
    expect(broke.session.getState()).toMatchObject({ phase: 'error', errorCode: 'NO_CREDITS', errorMsg: 'You are out of tutor credits.' });
    expect(broke.deps.settleSession).not.toHaveBeenCalled();
  });

  it('ending while the mint is in flight still settles once it lands', async () => {
    const h = makeHarness();
    let land!: (v: any) => void;
    h.deps.startSession.mockReturnValue(new Promise((r) => (land = r)));
    const connecting = h.session.connect(LESSON);
    await h.session.end('unmount');
    expect(h.deps.settleSession).not.toHaveBeenCalled();
    land({ sessionToken: 'tok', sessionId: 's9', reservedCredits: 5 });
    await connecting;
    expect(h.deps.settleSession).toHaveBeenCalledTimes(1);
    expect(h.deps.settleSession).toHaveBeenCalledWith('s9');
    expect(h.deps.getUserMedia).not.toHaveBeenCalled();
    expect(h.session.getState().phase).toBe('ended');
  });
});

describe('without the native module (current store builds)', () => {
  it('ends and settles on background, exactly as before', async () => {
    const h = makeHarness({ native: false });
    await h.session.connect(LESSON);
    h.session.onBackground();
    await Promise.resolve();
    expect(h.session.getState()).toMatchObject({ phase: 'ended', endReason: 'background', videoUrl: null });
    expect(h.deps.settleSession).toHaveBeenCalledTimes(1);
    expect(h.client.stopStreaming).toHaveBeenCalledTimes(1);
    expect(h.micTrack.stop).toHaveBeenCalled();
    expect(h.deps.applyAudio).toHaveBeenCalledWith(true, false);
  });

  it('also ends when native cannot show any controls', async () => {
    const h = makeHarness({ present: false });
    await h.session.connect(LESSON);
    h.session.onBackground();
    await Promise.resolve();
    expect(h.session.getState().endReason).toBe('background');
    expect(h.deps.settleSession).toHaveBeenCalledTimes(1);
  });
});

describe('background session', () => {
  it('keeps the session, pauses her video, shows the activity; foreground resumes video', async () => {
    const h = makeHarness();
    await h.session.connect(LESSON);
    h.session.onBackground();
    expect(h.session.getState()).toMatchObject({ phase: 'live', backgrounded: true, videoUrl: null });
    expect(h.native.present).toHaveBeenCalledWith(expect.objectContaining({ state: 'listening', minutesLeft: 10 }));
    expect(h.videoTrack.enabled).toBe(false);
    expect(h.micTrack.enabled).toBe(true);
    expect(h.deps.settleSession).not.toHaveBeenCalled();
    expect(h.deps.applyAudio).toHaveBeenCalledWith(true, true);

    h.session.onForeground();
    expect(h.session.getState()).toMatchObject({ phase: 'live', backgrounded: false, videoUrl: 'stream://olivia' });
    expect(h.videoTrack.enabled).toBe(true);
    expect(h.native.dismiss).toHaveBeenCalledTimes(1);
    expect(h.deps.settleSession).not.toHaveBeenCalled();
    await h.session.end();
  });

  it('keeps her video running for Picture in Picture', async () => {
    const h = makeHarness({ pip: true });
    await h.session.connect(LESSON);
    h.session.onBackground();
    expect(h.videoTrack.enabled).toBe(true);
    expect(h.session.getState().videoUrl).toBe('stream://olivia');
    await h.session.end();
  });

  it('pushes speaking / listening to the activity on change only', async () => {
    const h = makeHarness();
    await h.session.connect(LESSON);
    h.session.onBackground();
    h.updates.length = 0;
    h.emit(ANAM.MESSAGE_STREAM_EVENT_RECEIVED, { role: 'persona', content: 'Cells', endOfSpeech: false });
    h.emit(ANAM.MESSAGE_STREAM_EVENT_RECEIVED, { role: 'persona', content: ' are', endOfSpeech: false });
    h.emit(ANAM.MESSAGE_STREAM_EVENT_RECEIVED, { role: 'persona', content: ' small.', endOfSpeech: true });
    expect(h.updates.map((u) => u.state)).toEqual(['speaking', 'listening']);
    expect(h.session.getState().activity).toBe('listening');
    await h.session.end();
  });

  it('keeps the activity / notification current while the app is in front too', async () => {
    for (const platform of ['ios', 'android'] as const) {
      const h = makeHarness({ platform });
      await h.session.connect(LESSON);
      h.emit(ANAM.MESSAGE_STREAM_EVENT_RECEIVED, { role: 'persona', content: 'Hi', endOfSpeech: false });
      expect(h.updates.map((u) => u.state)).toEqual(['speaking']);
      await h.session.end();
    }
  });

  it('updates minutes left once a minute', async () => {
    const h = makeHarness({ credits: 3 });
    await h.session.connect(LESSON);
    h.session.onBackground();
    h.updates.length = 0;
    jest.advanceTimersByTime(61_000);
    expect(h.updates.map((u) => u.minutesLeft)).toEqual([2]);
    await h.session.end();
  });
});

describe('native controls', () => {
  it('mute / unmute from the Live Activity flips the mic and the shown state', async () => {
    const h = makeHarness();
    await h.session.connect(LESSON);
    h.session.onBackground();
    h.updates.length = 0;
    h.press('toggleMute');
    expect(h.session.getState()).toMatchObject({ muted: true, activity: 'muted' });
    expect(h.client.muteInputAudio).toHaveBeenCalledTimes(1);
    expect(h.micTrack.enabled).toBe(false);
    h.press('toggleMute');
    expect(h.session.getState()).toMatchObject({ muted: false, activity: 'listening' });
    expect(h.client.unmuteInputAudio).toHaveBeenCalledTimes(1);
    expect(h.micTrack.enabled).toBe(true);
    expect(h.updates.map((u) => u.state)).toEqual(['muted', 'listening']);
    await h.session.end();
  });

  it('End from the Live Activity ends, settles once and leaves the ended state visible', async () => {
    const h = makeHarness();
    await h.session.connect(LESSON);
    h.session.onBackground();
    h.press('end');
    await Promise.resolve();
    await Promise.resolve();
    expect(h.session.getState()).toMatchObject({ phase: 'ended', endReason: 'native', activity: 'ended' });
    expect(h.deps.settleSession).toHaveBeenCalledTimes(1);
    expect(h.native.stop).toHaveBeenCalledWith(expect.objectContaining({ state: 'ended' }), true);
    expect(h.hasControlListener()).toBe(false);
    expect(h.deps.restoreAudio).toHaveBeenCalled();
  });
});

describe('credit guard', () => {
  it('asks "Are you still there?" after the silence window, then ends and settles once', async () => {
    const h = makeHarness();
    await h.session.connect(LESSON);
    h.session.onBackground();
    jest.advanceTimersByTime(SILENCE_PROMPT_MS - 1);
    expect(h.client.talk).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(h.client.talk).toHaveBeenCalledWith(STILL_THERE_TEXT);
    expect(h.session.getState().phase).toBe('live');
    jest.advanceTimersByTime(SILENCE_END_GRACE_MS);
    await Promise.resolve();
    expect(h.session.getState()).toMatchObject({ phase: 'ended', endReason: 'silence' });
    // Every later end path is a no-op.
    await h.session.end('user');
    h.emit(ANAM.CONNECTION_CLOSED, 'x');
    h.session.onForeground();
    jest.advanceTimersByTime(60 * 60 * 1000);
    expect(h.deps.settleSession).toHaveBeenCalledTimes(1);
    expect(h.client.stopStreaming).toHaveBeenCalledTimes(1);
  });

  it('the student answering keeps the session and restarts the window', async () => {
    const h = makeHarness();
    await h.session.connect(LESSON);
    h.session.onBackground();
    jest.advanceTimersByTime(SILENCE_PROMPT_MS);
    expect(h.client.talk).toHaveBeenCalledTimes(1);
    h.emit(ANAM.USER_SPEECH_STARTED, 'corr');
    jest.advanceTimersByTime(SILENCE_END_GRACE_MS + 1000);
    expect(h.session.getState().phase).toBe('live');
    jest.advanceTimersByTime(SILENCE_PROMPT_MS);
    expect(h.client.talk).toHaveBeenCalledTimes(2);
    await h.session.end();
  });

  it('does not run while the app is in front, and stops on return', async () => {
    const h = makeHarness();
    await h.session.connect(LESSON);
    jest.advanceTimersByTime(SILENCE_PROMPT_MS * 2);
    expect(h.client.talk).not.toHaveBeenCalled();
    h.session.onBackground();
    jest.advanceTimersByTime(SILENCE_PROMPT_MS - 1000);
    h.session.onForeground();
    jest.advanceTimersByTime(SILENCE_PROMPT_MS * 2);
    expect(h.client.talk).not.toHaveBeenCalled();
    expect(h.session.getState().phase).toBe('live');
    await h.session.end();
  });

  it('always ends when the reserved minutes run out', async () => {
    const h = makeHarness({ credits: 1 });
    await h.session.connect(LESSON);
    jest.advanceTimersByTime(59_000);
    expect(h.session.getState().phase).toBe('live');
    jest.advanceTimersByTime(1_000);
    await Promise.resolve();
    expect(h.session.getState()).toMatchObject({ phase: 'ended', endReason: 'credits' });
    expect(h.deps.settleSession).toHaveBeenCalledTimes(1);
  });

  it('a dropped connection settles once and shows the error', async () => {
    const h = makeHarness();
    await h.session.connect(LESSON);
    h.emit(ANAM.CONNECTION_CLOSED, 'CONNECTION_CLOSED_CODE_SERVER_CLOSED_CONNECTION');
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    expect(h.session.getState()).toMatchObject({ phase: 'error', errorMsg: 'The session ended unexpectedly.' });
    await h.session.end('unmount');
    expect(h.deps.settleSession).toHaveBeenCalledTimes(1);
  });
});

describe('audio interruptions', () => {
  it('pauses on a phone call and resumes after it, keeping the mute choice', async () => {
    const h = makeHarness();
    await h.session.connect(LESSON);
    h.session.onBackground();
    h.updates.length = 0;
    h.interrupt('began');
    expect(h.session.getState().activity).toBe('paused');
    expect(h.session.getState().muted).toBe(false);
    expect(h.micTrack.enabled).toBe(false);
    // The silence guard is on hold during the call.
    jest.advanceTimersByTime(SILENCE_PROMPT_MS);
    expect(h.client.talk).not.toHaveBeenCalled();
    const audioCalls = h.deps.applyAudio.mock.calls.length;
    h.interrupt('ended');
    expect(h.session.getState().activity).toBe('listening');
    expect(h.micTrack.enabled).toBe(true);
    expect(h.deps.applyAudio.mock.calls.length).toBe(audioCalls + 1);
    // (a minutes-left tick during the call repeats 'paused')
    expect([...new Set(h.updates.map((u) => u.state))]).toEqual(['paused', 'listening']);
    expect(h.deps.settleSession).not.toHaveBeenCalled();
    await h.session.end();
  });

  it('an interruption that never ends closes the session', async () => {
    const h = makeHarness();
    await h.session.connect(LESSON);
    h.interrupt('began');
    jest.advanceTimersByTime(INTERRUPTION_MAX_MS);
    await Promise.resolve();
    expect(h.session.getState()).toMatchObject({ phase: 'ended', endReason: 'interruption' });
    expect(h.deps.settleSession).toHaveBeenCalledTimes(1);
  });
});
