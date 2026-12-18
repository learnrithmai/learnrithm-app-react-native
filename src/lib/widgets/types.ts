export interface WidgetCourse {
  id: string;
  title: string;
  /** 1-based number of the next lesson to take. */
  nextLesson?: number;
  totalLessons?: number;
  /** 0-100 */
  progress?: number;
}

/**
 * Everything the home-screen widgets render. Written as JSON to the iOS App
 * Group (decoded by targets/widgets/WidgetData.swift) and to AsyncStorage for
 * the Android widget task handler. Keep field names in sync with the Swift.
 */
export interface WidgetData {
  v: 1;
  signedIn: boolean;
  streak: number;
  streakActiveToday?: boolean;
  /**
   * Local yyyy-MM-dd of the last day the streak was kept. The widgets show
   * "done" only while this is today, so they flip back at midnight on their own.
   */
  streakDayKey?: string;
  /** Daily tasks done today vs today's total (the "daily goal" ring). */
  dailyDone: number;
  dailyGoal: number;
  /** Local yyyy-MM-dd the daily numbers belong to. */
  dayKey?: string;
  course: WidgetCourse | null;
  updatedAt: number;
}

export type WidgetDataPatch = Partial<Omit<WidgetData, 'v' | 'updatedAt'>>;

export type ProgressKind = 'course' | 'quiz' | (string & {});
export type ProgressPhase = 'building' | 'ready' | 'failed';

export interface ProgressState {
  /** 0-100 */
  percent: number;
  statusText?: string;
  completed?: number;
  total?: number;
}
