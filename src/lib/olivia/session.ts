/**
 * One live lesson with Olivia (the AI teacher), as a small state machine.
 *
 * The tutor screen and the native controls (iOS Live Activity / Dynamic
 * Island buttons, Android notification actions) all drive this same object,
 * so there is exactly one place that connects, mutes, ends and settles.
 *
 * Paid minutes are reserved at mint and settled by the server from its own
 * ledger; this class guarantees the settle call goes out exactly once on
 * every end path (user, native control, silence guard, credits, dropped
 * connection, error, unmount).
 *
 * Everything platform-specific is injected (see runtime.ts) so the logic is
 * testable without WebRTC or native modules. With `native: null` (binaries
 * without the background pieces) the session ends when the app is
 * backgrounded — exactly the behaviour before background sessions existed.
 */

/** Backgrounded and the student silent this long → Olivia checks in. */
export const SILENCE_PROMPT_MS = 2 * 60 * 1000;
/** Still silent this long after the check-in → the session ends. */
export const SILENCE_END_GRACE_MS = 30 * 1000;
export const STILL_THERE_TEXT = 'Are you still there?';
/** A phone call / other audio holding the session this long ends it. */
export const INTERRUPTION_MAX_MS = SILENCE_PROMPT_MS + SILENCE_END_GRACE_MS;
/** Second speaker-routing pass after WebRTC's audio unit has settled. */
export const AUDIO_REAPPLY_DELAY_MS = 1200;

export type OliviaPhase = 'idle' | 'connecting' | 'live' | 'ended' | 'error';
export type OliviaActivityState = 'speaking' | 'listening' | 'muted' | 'paused' | 'ended';
export type OliviaControlAction = 'toggleMute' | 'mute' | 'unmute' | 'end';
export type OliviaEndReason =
  | 'user'
  | 'native'
  | 'background'
  | 'silence'
  | 'credits'
  | 'interruption'
  | 'closed'
  | 'error'
  | 'unmount';

/** What the Live Activity / notification shows. */
export interface OliviaActivityInfo {
  sessionId: string;
  topic: string;
  startedAtMs: number;
  state: OliviaActivityState;
  minutesLeft: number;
}

export interface OliviaNativeBridge {
  platform: 'ios' | 'android';
  /** Call-style audio session (iOS). */
  configureAudio(speaker: boolean): boolean;
  /**
   * Session went live, app visible. Both platforms start here: ActivityKit
   * and Android's microphone service refuse to start from the background.
   */
  prepare(info: OliviaActivityInfo): boolean;
  /** App backgrounded. False = no visible controls, so the session must end. */
  present(info: OliviaActivityInfo): boolean;
  update(info: OliviaActivityInfo): void;
  /** App is back in front (nothing to do today; kept for symmetry). */
  dismiss(info: OliviaActivityInfo): void;
  /** Session over. `visible`: the student is outside the app right now. */
  stop(info: OliviaActivityInfo, visible: boolean): void;
  onControl(cb: (action: OliviaControlAction) => void): () => void;
  onInterruption(cb: (e: { type: 'began' | 'ended'; shouldResume: boolean }) => void): () => void;
}

export interface OliviaLesson {
  courseId: string;
  lessonId: string;
  /** "{course}: {lesson}" for the Live Activity; optional. */
  topic?: string;
}

export interface OliviaSessionStart {
  sessionToken: string;
  sessionId: string;
  reservedCredits: number;
  sessionStartedAt?: number;
}

/** The parts of the Anam client the session uses. */
export interface OliviaClient {
  addListener?(event: string, cb: (...args: any[]) => void): void;
  stream(input: any): Promise<any[]>;
  stopStreaming(): Promise<void>;
  talk?(content: string): Promise<void>;
  muteInputAudio?(): unknown;
  unmuteInputAudio?(): unknown;
}

export interface OliviaDeps {
  startSession(input: { courseId: string; lessonId: string }): Promise<OliviaSessionStart>;
  settleSession(sessionId: string): Promise<unknown>;
  /** Android runtime permission; resolve true elsewhere. */
  requestMicPermission(): Promise<boolean>;
  getUserMedia(): Promise<any>;
  createClient(sessionToken: string): OliviaClient;
  /** Speaker/earpiece routing; `background` keeps audio alive off-screen. */
  applyAudio(speaker: boolean, background: boolean): Promise<boolean>;
  restoreAudio(): Promise<void>;
  native: OliviaNativeBridge | null;
  /** Picture in Picture keeps her video on screen in the background (iOS). */
  pipEnabled?: boolean;
  now?: () => number;
}

/** Event names of @anam-ai/js-sdk's AnamEvent (kept as strings: no SDK import here). */
export const ANAM = {
  CONNECTION_CLOSED: 'CONNECTION_CLOSED',
  MESSAGE_STREAM_EVENT_RECEIVED: 'MESSAGE_STREAM_EVENT_RECEIVED',
  TALK_STREAM_INTERRUPTED: 'TALK_STREAM_INTERRUPTED',
  USER_SPEECH_STARTED: 'USER_SPEECH_STARTED',
  USER_SPEECH_ENDED: 'USER_SPEECH_ENDED',
} as const;

export const MIC_DENIED_CODE = 'CONNECTION_CLOSED_CODE_MICROPHONE_PERMISSION_DENIED';

export interface OliviaState {
  phase: OliviaPhase;
  activity: OliviaActivityState;
  muted: boolean;
  speakerOn: boolean;
  backgrounded: boolean;
  /** toURL() of her stream while it should be on screen; null otherwise. */
  videoUrl: string | null;
  errorCode: string | null;
  errorMsg: string | null;
  endReason: OliviaEndReason | null;
  reservedCredits: number;
}

type Timer = ReturnType<typeof setTimeout>;

let activeSession: OliviaSession | null = null;

/** The session currently connecting or live, if any (one at a time). */
export function getActiveOliviaSession(): OliviaSession | null {
  return activeSession;
}

export class OliviaSession {
  private state: OliviaState = {
    phase: 'idle',
    activity: 'listening',
    muted: false,
    speakerOn: true,
    backgrounded: false,
    videoUrl: null,
    errorCode: null,
    errorMsg: null,
    endReason: null,
    reservedCredits: 0,
  };
  private listeners = new Set<(s: OliviaState) => void>();
  private readonly now: () => number;

  private session: OliviaSessionStart | null = null;
  /** Client clock when the mint response arrived (immune to clock skew). */
  private anchorMs: number | null = null;
  private topic = '';
  private client: OliviaClient | null = null;
  private input: any = null;
  private remote: any = null;

  /** Set the moment any end path starts; nothing runs twice after it. */
  private finished = false;
  private settled = false;

  private personaSpeaking = false;
  private interrupted = false;
  private checkInSent = false;

  private silenceTimer: Timer | null = null;
  private interruptionTimer: Timer | null = null;
  private creditTimer: Timer | null = null;
  private minuteTimer: Timer | null = null;
  private audioTimer: Timer | null = null;
  private unsubscribeNative: (() => void)[] = [];
  private lastNativeKey = '';

  constructor(private readonly deps: OliviaDeps) {
    this.now = deps.now ?? Date.now;
  }

  // ---------------------------------------------------------------- state

  getState(): OliviaState {
    return this.state;
  }

  subscribe(listener: (s: OliviaState) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  get canRunInBackground(): boolean {
    return Boolean(this.deps.native);
  }

  /** Seconds of reserved time left (UI countdown; the server is authoritative). */
  secondsLeft(): number {
    if (!this.session || this.anchorMs == null) return 0;
    const endsAt = this.anchorMs + this.session.reservedCredits * 60_000;
    return Math.max(0, Math.round((endsAt - this.now()) / 1000));
  }

  private set(patch: Partial<OliviaState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((l) => {
      try {
        l(this.state);
      } catch {}
    });
  }

  private deriveActivity(): OliviaActivityState {
    if (this.state.phase === 'ended' || this.state.phase === 'error') return 'ended';
    if (this.interrupted) return 'paused';
    if (this.state.muted) return 'muted';
    return this.personaSpeaking ? 'speaking' : 'listening';
  }

  private info(): OliviaActivityInfo {
    return {
      sessionId: this.session?.sessionId ?? '',
      topic: this.topic,
      startedAtMs: this.anchorMs ?? this.now(),
      state: this.deriveActivity(),
      minutesLeft: Math.ceil(this.secondsLeft() / 60),
    };
  }

  /** Recompute the activity line and push it to native on CHANGE only. */
  private refresh() {
    const activity = this.deriveActivity();
    if (activity !== this.state.activity) this.set({ activity });
    this.pushNative();
  }

  private pushNative() {
    const native = this.deps.native;
    if (!native || this.state.phase !== 'live') return;
    // The activity / notification is up for the whole session (neither
    // platform lets it start from the background), so keep it current.
    const info = this.info();
    const key = `${info.state}|${info.minutesLeft}|${info.topic}`;
    if (key === this.lastNativeKey) return;
    this.lastNativeKey = key;
    try {
      native.update(info);
    } catch {}
  }

  // -------------------------------------------------------------- connect

  async connect(lesson: OliviaLesson): Promise<void> {
    if (this.state.phase !== 'idle' || this.finished) return;
    this.topic = lesson.topic?.trim() || 'Live lesson';
    this.set({ phase: 'connecting' });
    activeSession = this;
    try {
      // 1. Mint (the backend checks credits and reserves minutes).
      const start = await this.deps.startSession({ courseId: lesson.courseId, lessonId: lesson.lessonId });
      this.session = start;
      this.anchorMs = this.now();
      if (this.finished) return this.settleOnce(); // ended while minting
      this.set({ reservedCredits: start.reservedCredits });

      // 2. Mic → Anam stream → her video.
      if (!(await this.deps.requestMicPermission())) {
        throw new Error('Microphone permission is needed to talk to your teacher.');
      }
      await this.applyAudio();
      const input = await this.deps.getUserMedia();
      this.input = input;
      if (this.finished) return this.releaseMic();
      const client = this.deps.createClient(start.sessionToken);
      this.client = client;
      this.attachClient(client);
      const outputs = await client.stream(input);
      if (this.finished) {
        await client.stopStreaming().catch(() => {});
        return;
      }
      const stream = outputs?.[0];
      if (!stream) throw new Error('Tutor video failed to connect.');
      this.remote = stream;
      // Moderate boost only (0–10 scale): full gain clipped on device.
      stream.getAudioTracks?.()[0]?._setVolume?.(2);
      this.set({ phase: 'live', videoUrl: stream.toURL?.() ?? null, activity: this.deriveActivity() });

      this.attachNative();
      try {
        this.deps.native?.prepare(this.info());
      } catch {}
      this.armCreditTimer();
      this.armMinuteTimer();
      // WebRTC re-asserts the earpiece when its audio unit starts, so route
      // again now and once more a beat later.
      this.applyAudio().catch(() => {});
      this.audioTimer = setTimeout(() => {
        this.audioTimer = null;
        if (!this.finished) this.applyAudio().catch(() => {});
      }, AUDIO_REAPPLY_DELAY_MS);
    } catch (e: any) {
      if (this.finished) return;
      const code = e?.response?.data?.code ?? null;
      await this.teardown('error', {
        phase: 'error',
        errorCode: code,
        errorMsg: code === 'NO_CREDITS' ? 'You are out of tutor credits.' : e?.message ?? 'Could not start the session.',
      });
    }
  }

  private attachClient(client: OliviaClient) {
    // Anam closes the stream itself at the credit cap and on any drop.
    client.addListener?.(ANAM.CONNECTION_CLOSED, (reason?: string) => {
      if (this.client !== client || this.finished) return; // echo of our own teardown
      this.teardown('closed', {
        phase: 'error',
        errorCode: reason ?? null,
        errorMsg:
          reason === MIC_DENIED_CODE
            ? 'Microphone access is needed — enable it in Settings'
            : 'The session ended unexpectedly.',
      });
    });
    client.addListener?.(ANAM.MESSAGE_STREAM_EVENT_RECEIVED, (event?: any) => {
      if (this.finished || !event) return;
      if (event.role === 'user') {
        this.noteStudentActivity();
        return;
      }
      const speaking = !(event.endOfSpeech || event.interrupted);
      if (speaking !== this.personaSpeaking) {
        this.personaSpeaking = speaking;
        this.refresh();
      }
    });
    client.addListener?.(ANAM.TALK_STREAM_INTERRUPTED, () => this.setPersonaSpeaking(false));
    client.addListener?.(ANAM.USER_SPEECH_STARTED, () => {
      this.setPersonaSpeaking(false);
      this.noteStudentActivity();
    });
    client.addListener?.(ANAM.USER_SPEECH_ENDED, () => this.noteStudentActivity());
  }

  private setPersonaSpeaking(speaking: boolean) {
    if (this.finished || this.personaSpeaking === speaking) return;
    this.personaSpeaking = speaking;
    this.refresh();
  }

  private attachNative() {
    const native = this.deps.native;
    if (!native) return;
    this.unsubscribeNative.push(
      native.onControl((action) => this.handleControl(action)),
      native.onInterruption((e) => (e.type === 'began' ? this.interruptionBegan() : this.interruptionEnded()))
    );
  }

  private async applyAudio(): Promise<boolean> {
    const background = Boolean(this.deps.native);
    const ok = await this.deps.applyAudio(this.state.speakerOn, background).catch(() => false);
    try {
      this.deps.native?.configureAudio(this.state.speakerOn);
    } catch {}
    return ok;
  }

  // ------------------------------------------------------------- controls

  setMuted(muted: boolean) {
    if (this.state.phase !== 'live' || this.finished) return;
    this.noteStudentActivity();
    if (muted === this.state.muted) return;
    this.set({ muted });
    if (!this.interrupted) this.applyMic(muted);
    this.refresh();
  }

  toggleMute() {
    this.setMuted(!this.state.muted);
  }

  private applyMic(muted: boolean) {
    try {
      if (muted) this.client?.muteInputAudio?.();
      else this.client?.unmuteInputAudio?.();
    } catch {}
    try {
      this.input?.getAudioTracks?.()?.forEach((t: any) => {
        if (t) t.enabled = !muted;
      });
    } catch {}
  }

  async setSpeaker(on: boolean): Promise<boolean> {
    if (this.finished) return false;
    const previous = this.state.speakerOn;
    this.state = { ...this.state, speakerOn: on };
    const ok = await this.applyAudio();
    if (ok) this.set({ speakerOn: on });
    else this.state = { ...this.state, speakerOn: previous };
    return ok;
  }

  /** A press on the Live Activity / notification. */
  handleControl(action: OliviaControlAction) {
    if (this.finished) return;
    if (action === 'end') {
      this.end('native');
      return;
    }
    if (action === 'toggleMute') this.toggleMute();
    else this.setMuted(action === 'mute');
  }

  // -------------------------------------------------- background/foreground

  onBackground() {
    if (this.finished || this.state.backgrounded) return;
    // Mid-connect (after the mint) there is nothing to keep alive yet.
    if (this.state.phase === 'connecting' && this.session) {
      this.end('background');
      return;
    }
    if (this.state.phase !== 'live') return;
    const native = this.deps.native;
    let shown = false;
    try {
      shown = Boolean(native?.present(this.info()));
    } catch {}
    if (!native || !shown) {
      // No background support in this binary (or nothing visible to control
      // the session with): end, as the app always has, so credits can't burn.
      this.end('background');
      return;
    }
    this.lastNativeKey = '';
    if (!this.deps.pipEnabled) this.setVideoEnabled(false);
    this.set({ backgrounded: true, videoUrl: this.deps.pipEnabled ? this.state.videoUrl : null });
    this.pushNative();
    this.armSilenceGuard();
  }

  onForeground() {
    if (this.finished || !this.state.backgrounded) return;
    this.clearSilenceGuard();
    this.setVideoEnabled(true);
    this.set({ backgrounded: false, videoUrl: this.remote?.toURL?.() ?? null });
    try {
      this.deps.native?.dismiss(this.info());
    } catch {}
    this.applyAudio().catch(() => {});
  }

  /** Stop decoding/rendering her video off-screen; audio is untouched. */
  private setVideoEnabled(enabled: boolean) {
    try {
      this.remote?.getVideoTracks?.()?.forEach((t: any) => {
        if (t) t.enabled = enabled;
      });
    } catch {}
  }

  // --------------------------------------------------------- credit guard

  private noteStudentActivity() {
    if (this.finished) return;
    if (this.state.backgrounded && !this.interrupted) this.armSilenceGuard();
  }

  private clearSilenceGuard() {
    if (this.silenceTimer) clearTimeout(this.silenceTimer);
    this.silenceTimer = null;
    this.checkInSent = false;
  }

  private armSilenceGuard() {
    this.clearSilenceGuard();
    this.silenceTimer = setTimeout(() => {
      this.silenceTimer = null;
      if (this.finished || !this.state.backgrounded) return;
      this.checkInSent = true;
      this.client?.talk?.(STILL_THERE_TEXT)?.catch?.(() => {});
      this.silenceTimer = setTimeout(() => {
        this.silenceTimer = null;
        if (!this.finished && this.state.backgrounded && this.checkInSent) this.end('silence');
      }, SILENCE_END_GRACE_MS);
    }, SILENCE_PROMPT_MS);
  }

  private armCreditTimer() {
    const ms = this.secondsLeft() * 1000;
    this.creditTimer = setTimeout(() => {
      this.creditTimer = null;
      this.end('credits');
    }, Math.max(0, ms));
  }

  /** "{n} min left" only changes once a minute. */
  private armMinuteTimer() {
    if (!this.deps.native) return;
    const seconds = this.secondsLeft();
    if (seconds <= 0) return;
    const toBoundary = seconds % 60 || 60;
    this.minuteTimer = setTimeout(() => {
      this.minuteTimer = null;
      if (this.finished) return;
      this.pushNative();
      this.armMinuteTimer();
    }, toBoundary * 1000 + 50);
  }

  // --------------------------------------------------------- interruptions

  /** A phone call or another app took the audio: hold the session. */
  private interruptionBegan() {
    if (this.finished || this.state.phase !== 'live' || this.interrupted) return;
    this.interrupted = true;
    this.personaSpeaking = false;
    this.clearSilenceGuard();
    this.applyMic(true);
    this.interruptionTimer = setTimeout(() => {
      this.interruptionTimer = null;
      if (!this.finished && this.interrupted) this.end('interruption');
    }, INTERRUPTION_MAX_MS);
    this.refresh();
  }

  private interruptionEnded() {
    if (this.finished || !this.interrupted) return;
    this.interrupted = false;
    if (this.interruptionTimer) clearTimeout(this.interruptionTimer);
    this.interruptionTimer = null;
    this.applyMic(this.state.muted);
    this.applyAudio().catch(() => {});
    if (this.state.backgrounded) this.armSilenceGuard();
    this.refresh();
  }

  // ------------------------------------------------------------------ end

  /** End the session. Safe to call any number of times, from anywhere. */
  async end(reason: OliviaEndReason = 'user'): Promise<void> {
    await this.teardown(reason, { phase: 'ended' });
  }

  private settleOnce() {
    if (this.settled || !this.session) return;
    this.settled = true;
    // Fire-and-forget: the server settles from its own ledger row.
    this.deps.settleSession(this.session.sessionId).catch(() => {});
  }

  private releaseMic() {
    try {
      this.input?.getAudioTracks?.()?.forEach((t: any) => t?.stop?.());
      this.input?.release?.();
    } catch {}
    this.input = null;
  }

  /** The state flips synchronously; only the stream shutdown is awaited. */
  private async teardown(reason: OliviaEndReason, final: Partial<OliviaState>) {
    if (this.finished) return;
    this.finished = true;
    if (activeSession === this) activeSession = null;
    [this.silenceTimer, this.interruptionTimer, this.creditTimer, this.minuteTimer, this.audioTimer].forEach(
      (t) => t && clearTimeout(t)
    );
    this.silenceTimer = this.interruptionTimer = this.creditTimer = this.minuteTimer = this.audioTimer = null;
    this.unsubscribeNative.forEach((u) => {
      try {
        u();
      } catch {}
    });
    this.unsubscribeNative = [];
    const wasBackgrounded = this.state.backgrounded;
    const info = { ...this.info(), state: 'ended' as const };
    // Settle first: nothing below may delay or skip it.
    this.settleOnce();
    try {
      this.deps.native?.stop(info, wasBackgrounded);
    } catch {}
    this.set({ endReason: reason, videoUrl: null, backgrounded: false, activity: 'ended', ...final });
    try {
      await this.client?.stopStreaming?.();
    } catch {}
    this.releaseMic();
    this.deps.restoreAudio().catch(() => {});
  }
}
