/** Question of the day — shapes of GET/POST /quiz/question-of-the-day. */
export interface QotdQuestion {
  /** Server-side local day (yyyy-MM-dd); pass it back when answering. */
  id: string;
  question: string;
  options: string[];
  topic: string;
  answered?: boolean;
  /** Present once answered. */
  answerIndex?: number;
  correct?: boolean;
  correctIndex?: number;
  explanation?: string;
}

export interface QotdAnswerResult {
  correct: boolean;
  correctIndex: number;
  explanation: string;
  streakDays: number;
  xpAwarded: number;
  alreadyAnswered?: boolean;
}

/** What the app, the notification handler and the widgets share. */
export interface QotdState {
  /** Device-local day (yyyy-MM-dd) this was fetched on. */
  dayKey: string;
  question: QotdQuestion;
  result?: QotdAnswerResult & { answerIndex: number };
}
