/**
 * "Snap notes → quiz": scan, send the notes through the existing
 * /quiz/upload-document extraction, generate the quiz with the existing
 * generator, and store it the same way the PDF-upload flow does.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { quizApi } from '@/lib/api/client';
import { scanNotesToFile, type ScanNotesOutcome } from './scanNotes';
import type { ScanUploadFile } from './types';

export type ScanQuizStage = 'scanning' | 'reading' | 'generating';

export type ScanQuizOutcome =
  | { status: 'cancelled' }
  | { status: 'no_text' }
  | { status: 'created'; quizId: string; route: string; questionCount: number; title: string };

export interface ScanQuizOptions {
  numberOfQuestions?: number;
  onStage?: (stage: ScanQuizStage) => void;
  /** Called after a successful scan, before anything is uploaded; return false to stop (usage limits). */
  beforeGenerate?: () => boolean | Promise<boolean>;
}

/** Upload → extract → generate → store, for a file that is already captured. */
export async function createQuizFromNotesFile(
  file: ScanUploadFile,
  title: string,
  options: ScanQuizOptions = {}
): Promise<Extract<ScanQuizOutcome, { status: 'created' }>> {
  const numberOfQuestions = options.numberOfQuestions ?? 10;

  options.onStage?.('reading');
  const upload = await quizApi.uploadDocument(file);

  options.onStage?.('generating');
  const quiz: any = await quizApi.generateQuiz({
    topic: upload.extractedText || title,
    numberOfQuestions,
    difficulty: 'medium',
    educationLevel: 'undergraduate',
    language: 'english',
    subtopics: [],
  });

  const questions = quiz?.questions || quiz;
  const questionCount = Array.isArray(questions) ? questions.length : numberOfQuestions;
  const quizId = `scan-${Date.now()}`;
  await AsyncStorage.setItem(
    `solo-quiz-${quizId}`,
    JSON.stringify({ questions, title: `Quiz from ${title}`, createdAt: new Date().toISOString() })
  );
  return {
    status: 'created',
    quizId,
    route: `/quiz/${quizId}?questionCount=${questionCount}&mode=solo`,
    questionCount,
    title,
  };
}

export async function scanNotesToQuiz(options: ScanQuizOptions = {}): Promise<ScanQuizOutcome> {
  options.onStage?.('scanning');
  const scanned: ScanNotesOutcome = await scanNotesToFile();
  if (scanned.status === 'cancelled') return { status: 'cancelled' };
  if (scanned.status === 'no_text') return { status: 'no_text' };
  if (options.beforeGenerate && !(await options.beforeGenerate())) return { status: 'cancelled' };
  return createQuizFromNotesFile(scanned.file, scanned.title, options);
}
