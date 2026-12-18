/** Shapes returned by the backend study endpoints (/api/v2/study/*). */
export type StudyGoalType = 'exam' | 'course' | 'topic';

export interface StudyGoal {
  type: StudyGoalType;
  examId?: string;
  courseId?: string;
  topic?: string;
}

export interface StudyQuestion {
  id: string;
  question: string;
  options: string[];
  /** Practice questions only: the exit quiz is graded on the server. */
  correctIndex?: number;
  explanation?: string;
}

export interface StudyLearn {
  kind: 'lesson' | 'review' | 'notes';
  estimatedMinutes: number;
  courseId?: string;
  lessonTitle?: string;
  moduleIndex?: number;
  lessonIndex?: number;
  lessonNumber?: number;
  summary?: string;
  cards?: { question: string; yourAnswer: string | null; correctAnswer: string; explanation: string }[];
  keyPoints?: string[];
}

export interface StudyPlan {
  sessionId: string;
  title: string;
  topic: string;
  minutes: number;
  goal: StudyGoal;
  /** Share of exit-quiz answers needed to pass (0.6). */
  passMark: number;
  xp: { pass: number; perCorrect: number };
  learn: StudyLearn;
  practise: { estimatedMinutes: number; questions: StudyQuestion[] };
  prove: { estimatedMinutes: number; questions: StudyQuestion[] };
}

export interface StudyNextSession {
  title: string;
  minutes: number;
  when: 'today' | 'tomorrow' | 'next';
  goal: StudyGoal;
}

export interface StudySummary {
  sessionId: string;
  title: string;
  learnt: string[];
  /** 0-100 */
  proveScore: number;
  proveCorrect: number;
  proveTotal: number;
  passed: boolean;
  gaveUp: boolean;
  xp: number;
  streakDays: number;
  minutesFocused: number;
  reviewScheduled: boolean;
  review: { question: string; options: string[]; correctIndex: number; yourIndex: number | null; explanation: string }[];
  readiness?: { subject: string; before: number; after: number; daysLeft: number };
  nextSession: StudyNextSession | null;
}

export interface ExamPlannedDay {
  date: string;
  minutes: number;
  title: string;
  topic: string;
  kind: 'learn' | 'revision' | 'warmup';
}

export interface StudyExam {
  id: string;
  subject: string;
  /** yyyy-MM-dd */
  examDate: string;
  courseId: string | null;
  courseTitle: string | null;
  daysLeft: number;
  /** 0-100 */
  readiness: number;
  today: (ExamPlannedDay & { done: boolean; goal: StudyGoal }) | null;
  plan: ExamPlannedDay[];
}

export interface StudyToday {
  exam: { id: string; subject: string; examDate: string; daysLeft: number; readiness: number } | null;
  session: { minutes: number; title: string; topic: string; done: boolean; goal: StudyGoal } | null;
}

export interface CompleteSessionBody {
  learnDone: boolean;
  /** Share of practice questions answered correctly, 0-1 (null when there were none). */
  practiseScore: number | null;
  proveAnswers: (number | null)[];
  minutesFocused: number;
  gaveUp: boolean;
}
