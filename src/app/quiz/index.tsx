/**
 * Quiz Creation Page
 *
 * Clean form-like interface for creating quizzes with:
 * - Hero section with welcoming title/subtitle
 * - Topic input field
 * - Question count selector (1-100)
 * - Create quiz button
 * - Quick options (Exam Prep, PDF Upload)
 * - Trending topics section
 */

import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Modal,
  TouchableWithoutFeedback,
  Keyboard,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Spacing, Colors, BorderRadius, Shadows } from '@/styles/theme';
import * as Haptics from 'expo-haptics';
import * as DocumentPicker from 'expo-document-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { quizApi } from '@/lib/api/client';
import type {
  ExamBankCatalogEntry,
  ExamBankSubject,
  GenerateFromBankRequest,
} from '@/types/quizApi';
import { useAuth } from '@/context/AuthContext';
import LimitReachedModal from '@/components/LimitReachedModal';
import { NotificationPermissionModal } from '@/components/NotificationPermissionModal';
import { useExpoNotifications } from '@/hooks/useExpoNotifications';
import { checkAndSendUsageWarning } from '@/services/usageLimitNotifications';
import { logQuizEvent, ANALYTICS_PARAMS, PARAM_VALUES } from '@/services/analytics';
import {
  validateTopic,
  validateQuestionCount,
  sanitizeInput,
  formatTopic,
  ValidationState,
  createValidationState,
  updateValidationState,
} from '@/utils/inputValidation';
import { ValidationFeedback, InputWrapper, ValidationIcon } from '@/components/InputValidation';
import AppButton from '@/components/AppButton';
import { scanNotesToQuiz, NO_TEXT_MESSAGE, type ScanQuizStage } from '@/lib/scan';

/** Module-scope so the impure Date.now/Math.random calls stay out of the
 * component body (react-hooks/purity flags them in render scope). */
const generateSoloQuizId = (): string =>
  `solo-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

const nowMs = (): number => Date.now();

export default function QuizCreation() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { usageStats, refreshUsageStats, isPro } = useAuth();
  const { requestPermissions } = useExpoNotifications();

  const [topic, setTopic] = useState('');
  const [questionCount, setQuestionCount] = useState('10');

  // Validation states
  const [topicValidation, setTopicValidation] = useState<ValidationState>(createValidationState());
  // Initialize with the default '10' already validated — the generate button
  // used to stay greyed out until the stepper was touched (initial state was
  // unvalidated, and the +/- steppers never ran validation).
  const [questionCountValidation, setQuestionCountValidation] = useState<ValidationState>(
    validateQuestionCount('10')
  );
  const [isTopicFocused, setIsTopicFocused] = useState(false);
  const [isQuestionCountFocused, setIsQuestionCountFocused] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [showExamPrepSheet, setShowExamPrepSheet] = useState(false);
  const [showPDFUploadSheet, setShowPDFUploadSheet] = useState(false);
  const [selectedExam, setSelectedExam] = useState<string | null>(null);
  const [selectedYear, setSelectedYear] = useState<string | null>(null);
  // Exam Prep sheet step machine: exam → subject (bank exams with >1 subject)
  // → year (exams that have ingested years). Falls straight through to quiz
  // creation when a step has nothing to choose from.
  const [sheetStep, setSheetStep] = useState<'exam' | 'subject' | 'year'>('exam');
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);
  const [examCatalog, setExamCatalog] = useState<ExamBankCatalogEntry[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  // When the notification-permission modal gates a bank quiz, the request
  // waits here and resumes once the modal is answered (null → topic flow).
  const [pendingBankRequest, setPendingBankRequest] = useState<GenerateFromBankRequest | null>(null);
  const [selectedFile, setSelectedFile] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [isUploadingPDF, setIsUploadingPDF] = useState(false);
  const [scanStage, setScanStage] = useState<ScanQuizStage | null>(null);

  // "Quiz me on <subject>" (Siri / shortcuts) opens /quiz?topic=<subject>.
  const { topic: topicParam } = useLocalSearchParams<{ topic?: string }>();
  useEffect(() => {
    if (typeof topicParam === 'string' && topicParam.trim()) {
      setTopic(topicParam.trim().slice(0, 120));
    }
  }, [topicParam]);
  const [showQuizLimitModal, setShowQuizLimitModal] = useState(false);
  const [limitModalShownRecently, setLimitModalShownRecently] = useState(false);
  const [showPermissionModal, setShowPermissionModal] = useState(false);

  const checkQuizGenerationLimit = (requestedQuestions: number): boolean => {
    if (isPro) return true;

    // Pro status not resolved yet (session/usage fetch pending or failed):
    // NEVER block on missing data — the backend enforces the real limit
    // authoritatively (isPro is exempt server-side). Blocking here showed
    // paying users the 'quiz stash full' modal on a stale session.
    if (!usageStats) {
      refreshUsageStats();
      return true;
    }

    return usageStats.remainingQuizQuestions >= requestedQuestions;
  };

  const handleIncrement = () => {
    const currentCount = parseInt(questionCount) || 10;
    if (currentCount < 100) {
      const newCount = Math.min(currentCount + 10, 100);
      setQuestionCount(newCount.toString());
      setQuestionCountValidation(updateValidationState(questionCountValidation, validateQuestionCount(newCount.toString())));
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  };

  const handleDecrement = () => {
    const currentCount = parseInt(questionCount) || 10;
    if (currentCount > 1) {
      const newCount = Math.max(currentCount - 10, 1);
      setQuestionCount(newCount.toString());
      setQuestionCountValidation(updateValidationState(questionCountValidation, validateQuestionCount(newCount.toString())));

      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  };

  // Validation handlers
  const handleTopicChange = (text: string) => {
    // Don't sanitize on every keystroke - only on blur/submit
    // This allows spaces to work properly while typing
    setTopic(text);

    const validation = validateTopic(text);
    setTopicValidation(updateValidationState(topicValidation, validation, true));
  };

  const handleTopicBlur = () => {
    setIsTopicFocused(false);
    if (topic.trim()) {
      const sanitized = sanitizeInput(topic);
      const formatted = formatTopic(sanitized);
      setTopic(formatted);
      const validation = validateTopic(formatted);
      setTopicValidation(updateValidationState(topicValidation, validation, true));
    }
  };

  const handleQuestionCountChange = (text: string) => {
    setQuestionCount(text);

    const validation = validateQuestionCount(text);
    setQuestionCountValidation(updateValidationState(questionCountValidation, validation, true));
  };

  const handleQuestionCountBlur = () => {
    setIsQuestionCountFocused(false);
    const num = parseInt(questionCount) || 10;
    const clampedNum = Math.min(Math.max(num, 1), 100);
    setQuestionCount(clampedNum.toString());

    const validation = validateQuestionCount(clampedNum.toString());
    setQuestionCountValidation(updateValidationState(questionCountValidation, validation, true));
  };

  const handleCreateQuiz = async () => {
    console.log('[QuizCreation] === PERMISSION CHECK ===');

    // Validate all inputs
    const topicValidationResult = validateTopic(topic);
    const questionCountValidationResult = validateQuestionCount(questionCount);

    setTopicValidation(updateValidationState(topicValidation, topicValidationResult, true));
    setQuestionCountValidation(updateValidationState(questionCountValidation, questionCountValidationResult, true));

    if (!topicValidationResult.isValid || !questionCountValidationResult.isValid) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert(
        'Validation Error',
        'Please fix the errors before creating your quiz.'
      );
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    // Check for notification permission status before creating quiz
    const dismissed = await AsyncStorage.getItem('@notification_permission_dismissed');
    const permissionState = await AsyncStorage.getItem('@notification_permission_modal_state');

    console.log('[QuizCreation] Permission dismissed status:', dismissed);
    console.log('[QuizCreation] Permission state:', permissionState);

    // Parse permission state if it exists
    let permissionStatus = 'not_requested';
    if (permissionState) {
      try {
        const state = JSON.parse(permissionState);
        permissionStatus = state.status || 'not_requested';
      } catch (error) {
        console.log('[QuizCreation] Failed to parse permission state');
      }
    }

    // Only show modal if permission hasn't been granted or dismissed
    if (dismissed !== 'true' && permissionStatus !== 'granted' && permissionStatus !== 'dismissed') {
      // Show permission modal
      console.log('[QuizCreation] ✅ Showing permission modal (not granted yet)');
      setShowPermissionModal(true);
      return; // Wait for modal response
    }

    // User already granted or dismissed, proceed with quiz creation
    console.log('[QuizCreation] Permission already handled, proceeding with quiz creation');
    createQuiz();
  };

  const createQuiz = async () => {
    setIsLoading(true);

    try {
      // Check if user can generate quiz questions
      const numQuestions = parseInt(questionCount) || 10;
      if (!checkQuizGenerationLimit(numQuestions)) {
        // Check if we've shown the limit modal recently (within last 5 minutes)
        const lastShown = await AsyncStorage.getItem('@quiz_limit_modal_last_shown');
        const now = nowMs();
        const FIVE_MINUTES = 5 * 60 * 1000;

        if (lastShown && (now - parseInt(lastShown)) < FIVE_MINUTES) {
          // Modal was shown recently, don't show it again
          console.log('[QuizCreation] Limit modal shown recently, skipping');
          setIsLoading(false);
          return;
        }

        // Store when we showed the modal
        await AsyncStorage.setItem('@quiz_limit_modal_last_shown', now.toString());

        setShowQuizLimitModal(true);
        logQuizEvent('QUIZ_LIMIT_REACHED', {
          [ANALYTICS_PARAMS.USER_PLAN]: isPro ? PARAM_VALUES.PLAN.PRO : PARAM_VALUES.PLAN.FREE,
        }).catch(console.error);
        setIsLoading(false);
        return;
      }

      // Call backend AI API to generate quiz questions
      const response = await quizApi.generateQuiz({
        topic: topic,
        numberOfQuestions: numQuestions,
        difficulty: 'medium',
        educationLevel: 'intermediate',
        language: 'english',
        subtopics: []
      });

      // Validate response data
      if (!response || typeof response !== 'object') {
        throw new Error('Invalid response from server');
      }

      // Check for error response
      if (response.error) {
        throw new Error(response.details || response.error);
      }

      // The backend returns parsed JSON directly (not in a .content property)
      const quizData = response;
      const generatedQuestions = quizData.questions || [];

      // Validate that we got questions
      if (!Array.isArray(generatedQuestions) || generatedQuestions.length === 0) {
        throw new Error('No quiz questions were generated. Please try again.');
      }

      // Create a unique quiz ID for this solo quiz
      const soloQuizId = generateSoloQuizId();

      // Store quiz parameters separately for regeneration
      const quizParams = {
        topic,
        numberOfQuestions: numQuestions,
        difficulty: 'medium',
        educationLevel: 'intermediate',
        language: 'english',
        subtopics: []
      };

      // Store the solo quiz data in AsyncStorage for the quiz screen to use
      await AsyncStorage.setItem(`solo-quiz-${soloQuizId}`, JSON.stringify({
        id: soloQuizId,
        title: topic,
        topic: topic,
        questions: generatedQuestions,
        createdAt: new Date().toISOString(),
        questionCount: numQuestions,
        timeLimit: null,
        params: quizParams, // Store parameters for regeneration
      }));

      // Refresh usage stats after successful generation
      await refreshUsageStats();

      // Check and send usage limit warning notification
      await checkAndSendUsageWarning(usageStats, 'quiz', numQuestions);

      // Navigate to solo quiz screen
      setTimeout(() => {
        router.push(`/quiz/${soloQuizId}?mode=solo&questionCount=${questionCount}`);
      }, 500);

    } catch (error) {
      console.error('Failed to create quiz:', error);

      // Provide more specific error messages
      let errorMessage = 'Could not create quiz. Please try again.';
      let errorTitle = 'Quiz Creation Failed';

      if (error.response?.status === 401) {
        // Session expired/invalid on the backend — the fix is to sign in again,
        // not to touch any "API key settings" (that wording was a dev leftover).
        errorTitle = 'Session Expired';
        errorMessage = 'Your session has expired. Please sign in again to create quizzes.';
        router.push('/auth/SignInScreen' as never); // house mobile sign-in route
      } else if (error.response?.status === 429) {
        errorTitle = 'Rate Limited';
        errorMessage = 'Too many quiz creation attempts. Please try again later.';
      } else if (error.response?.status === 403) {
        errorTitle = 'Limit Reached';
        errorMessage = 'You have reached your free tier limit for quiz questions.';
      } else if (error.response?.status === 500) {
        errorTitle = 'Server Error';
        errorMessage = 'The quiz service is temporarily unavailable. Please try again later.';
      } else if (error.message?.includes('network') || !error.response) {
        errorTitle = 'Network Error';
        errorMessage = 'Could not connect to the quiz service. Please check your internet connection.';
      }

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert(
        errorTitle,
        errorMessage,
        [{ text: 'OK' }]
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handlePermissionGranted = async () => {
    console.log('[QuizCreation] === PERMISSION CHECK START ===');
    setShowPermissionModal(false);

    // Request native system permissions
    try {
      console.log('[QuizCreation] Calling requestPermissions...');
      const result = await requestPermissions();
      console.log('[QuizCreation] requestPermissions result:', JSON.stringify(result));

      if (result.granted) {
        console.log('[QuizCreation] ✅ Native permissions granted');
        // Store granted state
        await AsyncStorage.setItem('@notification_permission_modal_state', JSON.stringify({ status: 'granted' }));
      } else {
        console.log('[QuizCreation] ❌ Native permissions declined');
        console.log('[QuizCreation] Reason:', result.reason);
        console.log('[QuizCreation] Error:', result.error);
        if (result.canShowAgain) {
          console.log('[QuizCreation] Can show permission dialog again:', result.canShowAgain);
        }
        // Store declined state if user denied
        if (result.reason === 'user_denied' || result.reason === 'permanently_denied') {
          await AsyncStorage.setItem('@notification_permission_modal_state', JSON.stringify({ status: 'declined' }));
        }
      }
    } catch (error) {
      console.error('[QuizCreation] ❌ Permission request error:', error);
      // Store error state
      await AsyncStorage.setItem('@notification_permission_modal_state', JSON.stringify({ status: 'error' }));
    }

    // Proceed with quiz creation regardless of permission result
    console.log('[QuizCreation] Proceeding with quiz creation...');
    runPendingCreation();
  };

  const handlePermissionDeclined = async () => {
    setShowPermissionModal(false);
    // Store declined state
    await AsyncStorage.setItem('@notification_permission_modal_state', JSON.stringify({ status: 'declined' }));
    // User declined, but still allow quiz creation
    runPendingCreation();
  };

  const handlePermissionDismissed = async () => {
    setShowPermissionModal(false);
    // Store dismissed state
    await AsyncStorage.setItem('@notification_permission_dismissed', 'true');
    await AsyncStorage.setItem('@notification_permission_modal_state', JSON.stringify({ status: 'dismissed' }));
    // User dismissed, still allow quiz creation
    runPendingCreation();
  };

  const handleExamPrep = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowExamPrepSheet(true);
    // Fetch the bank catalog on first open (cached in component state after
    // that). The sheet falls back to the static AI list on failure.
    if (examCatalog.length === 0 && !catalogError) {
      fetchExamCatalog();
    }
  };

  const handlePDFUpload = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowPDFUploadSheet(true);
  };

  // ─── Exam Prep: catalog + AI fallback ──────────────────────────────────

  /** 3,584 → "3,584" (manual grouping — toLocaleString is not reliable on
   * every Hermes build the app ships to). */
  const formatQuestionCount = (count: number): string =>
    count.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');

  // Static exams kept as an AI-generated fallback: shown only when the bank
  // catalog doesn't already cover them (matched on slug or name).
  const aiFallbackExams = [
    { id: 'sat', name: 'SAT', description: 'Standardized college admission test' },
    { id: 'act', name: 'ACT', description: 'College readiness assessment' },
    { id: 'gre', name: 'GRE', description: 'Graduate Record Examinations' },
    { id: 'gmat', name: 'GMAT', description: 'Graduate Management Admission Test' },
    { id: 'lsat', name: 'LSAT', description: 'Law School Admission Test' },
    { id: 'mcat', name: 'MCAT', description: 'Medical College Admission Test' },
    { id: 'toefl', name: 'TOEFL', description: 'Test of English as a Foreign Language' },
    { id: 'ielts', name: 'IELTS', description: 'International English Language Testing System' },
  ];

  // The AI path has no ingested years behind it — keep the old 2020–2025 picker.
  const aiFallbackYears = Array.from({ length: 6 }, (_, i) => 2020 + i).map(year => ({
    value: year.toString(),
    label: year.toString(),
  }));

  /** Unified exam shape for the sheet: real bank exams + AI fallback entries. */
  type SheetExam = {
    id: string;
    name: string;
    description: string;
    subjects: ExamBankSubject[];
    years: { value: string; label: string }[];
    questionCount: number | null;
    isBank: boolean;
  };

  const bankCoversFallback = (fallback: { id: string; name: string }): boolean =>
    examCatalog.some(
      e => e.slug === fallback.id || e.name.trim().toUpperCase() === fallback.name.trim().toUpperCase()
    );

  const sheetExams: SheetExam[] = [
    ...examCatalog.map(exam => ({
      id: exam.slug,
      name: exam.name,
      description:
        exam.questionCount > 0
          ? `${formatQuestionCount(exam.questionCount)} real past questions`
          : 'Real past questions',
      subjects: Array.isArray(exam.subjects) ? exam.subjects : [],
      // Most recent year first
      years: [...(Array.isArray(exam.years) ? exam.years : [])]
        .sort((a, b) => b.localeCompare(a))
        .map(year => ({ value: year, label: year })),
      questionCount: exam.questionCount,
      isBank: true,
    })),
    ...aiFallbackExams
      .filter(fallback => !bankCoversFallback(fallback))
      .map(fallback => ({
        id: fallback.id,
        name: fallback.name,
        description: fallback.description,
        subjects: [] as ExamBankSubject[],
        years: aiFallbackYears,
        questionCount: null,
        isBank: false,
      })),
  ];

  /** Group bank exams under their category heading; AI fallbacks last. */
  const examSections: { title: string; exams: SheetExam[] }[] = [];
  sheetExams.forEach(exam => {
    if (exam.isBank) {
      const rawTitle = examCatalog.find(e => e.slug === exam.id)?.category || 'Exams';
      const title = rawTitle
        .replace(/[-_]/g, ' ')
        .replace(/\b\w/g, c => c.toUpperCase());
      const existing = examSections.find(section => section.title === title);
      if (existing) {
        existing.exams.push(exam);
      } else {
        examSections.push({ title, exams: [exam] });
      }
    }
  });
  const fallbackExams = sheetExams.filter(exam => !exam.isBank);
  if (fallbackExams.length > 0) {
    examSections.push({ title: 'More Exams', exams: fallbackExams });
  }

  const fetchExamCatalog = async () => {
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      const exams = await quizApi.getExams();
      setExamCatalog(exams);
    } catch (error) {
      console.error('Failed to load exam catalog:', error);
      setCatalogError('Could not load the question bank.');
    } finally {
      setCatalogLoading(false);
    }
  };

  const resetExamSheetState = () => {
    setSelectedExam(null);
    setSelectedYear(null);
    setSelectedSubject(null);
    setSheetStep('exam');
  };

  const handleCloseExamSheet = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowExamPrepSheet(false);
    resetExamSheetState();
  };

  const handleSelectExam = (examId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const exam = sheetExams.find(e => e.id === examId);
    if (!exam) return;
    setSelectedExam(examId);
    setSelectedSubject(null);
    if (exam.isBank && exam.subjects.length > 1) {
      setSheetStep('subject');
    } else if (exam.years.length > 0) {
      setSheetStep('year');
    } else {
      finishExamSelection(exam, null, null);
    }
  };

  const handleSelectSubject = (subjectId: string | null) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const exam = sheetExams.find(e => e.id === selectedExam);
    if (!exam) return;
    setSelectedSubject(subjectId);
    if (exam.years.length > 0) {
      setSheetStep('year');
    } else {
      finishExamSelection(exam, subjectId, null);
    }
  };

  const handleSelectYear = (year: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setSelectedYear(year);
    const exam = sheetExams.find(e => e.id === selectedExam);
    if (exam) {
      finishExamSelection(exam, selectedSubject, year);
    }
  };

  /** Finish the sheet flow: bank exams launch a real-question quiz straight
   * away; AI-fallback exams just prefill the topic (existing behavior). */
  const finishExamSelection = (
    exam: SheetExam,
    subjectId: string | null,
    year: string | null
  ) => {
    setShowExamPrepSheet(false);
    resetExamSheetState();
    if (exam.isBank) {
      startBankQuiz({
        examSlug: exam.id,
        ...(subjectId ? { subjectId } : {}),
        ...(year ? { year } : {}),
      });
    } else {
      setTopic(year ? `${exam.name} ${year} Prep` : `${exam.name} Prep`);
    }
  };

  const handleBackStep = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (sheetStep === 'year') {
      const exam = sheetExams.find(e => e.id === selectedExam);
      if (exam && exam.isBank && exam.subjects.length > 1) {
        setSheetStep('subject');
        return;
      }
    }
    resetExamSheetState();
  };

  // ─── Bank quiz creation (mirrors createQuiz's solo-quiz handoff) ───────

  /** After the notification-permission modal resolves, resume whichever
   * creation was gated (bank request or the regular topic flow). */
  const runPendingCreation = () => {
    if (pendingBankRequest) {
      const request = pendingBankRequest;
      setPendingBankRequest(null);
      createBankQuiz(request);
    } else {
      createQuiz();
    }
  };

  /** Bank quizzes skip the AI-quota gate: the backend endpoint doesn't draw
   * down the AI question quota, so blocking on it would be a false limit. */
  const startBankQuiz = async (request: GenerateFromBankRequest) => {
    const dismissed = await AsyncStorage.getItem('@notification_permission_dismissed');
    const permissionState = await AsyncStorage.getItem('@notification_permission_modal_state');

    let permissionStatus = 'not_requested';
    if (permissionState) {
      try {
        const state = JSON.parse(permissionState);
        permissionStatus = state.status || 'not_requested';
      } catch {
        console.log('[QuizCreation] Failed to parse permission state');
      }
    }

    if (dismissed !== 'true' && permissionStatus !== 'granted' && permissionStatus !== 'dismissed') {
      setPendingBankRequest(request);
      setShowPermissionModal(true);
      return;
    }

    createBankQuiz(request);
  };

  const createBankQuiz = async (request: GenerateFromBankRequest) => {
    setIsLoading(true);

    try {
      // The bank endpoint serves at most 50 questions per quiz
      const numQuestions = Math.min(parseInt(questionCount) || 10, 50);

      const response = await quizApi.generateFromBank({
        ...request,
        questionCount: numQuestions,
        shuffle: true,
      });

      const quizData = response?.data;
      const generatedQuestions = quizData?.questions;

      if (!response?.success || !Array.isArray(generatedQuestions) || generatedQuestions.length === 0) {
        throw new Error(response?.message || 'No quiz questions were generated. Please try again.');
      }

      const bankTopic = quizData?.topic || request.examSlug;

      // Same solo-quiz handoff the AI path uses (AsyncStorage record the
      // quiz player loads for mode=solo)
      const soloQuizId = generateSoloQuizId();

      await AsyncStorage.setItem(`solo-quiz-${soloQuizId}`, JSON.stringify({
        id: soloQuizId,
        title: bankTopic,
        topic: bankTopic,
        questions: generatedQuestions,
        createdAt: new Date().toISOString(),
        questionCount: generatedQuestions.length,
        timeLimit: null,
        params: { ...request, questionCount: numQuestions, shuffle: true },
      }));

      // Keep the usage header fresh (bank quizzes don't consume the AI quota)
      await refreshUsageStats();

      // Navigate to solo quiz screen
      setTimeout(() => {
        router.push(`/quiz/${soloQuizId}?mode=solo&questionCount=${generatedQuestions.length}`);
      }, 500);

    } catch (error) {
      console.error('Failed to create bank quiz:', error);

      let errorMessage = 'Could not create quiz. Please try again.';
      let errorTitle = 'Quiz Creation Failed';

      if (error.response?.status === 404) {
        errorTitle = 'No Questions Found';
        errorMessage = error.response?.data?.message ||
          'No past questions match that selection. Try a different subject or year.';
      } else if (error.response?.status === 401) {
        errorTitle = 'Session Expired';
        errorMessage = 'Please log in again to continue.';
      } else if (error.response?.status === 429) {
        errorTitle = 'Rate Limited';
        errorMessage = 'Too many quiz creation attempts. Please try again later.';
      } else if (error.response?.status === 500) {
        errorTitle = 'Server Error';
        errorMessage = 'The quiz service is temporarily unavailable. Please try again later.';
      } else if (error.message?.includes('network') || !error.response) {
        errorTitle = 'Network Error';
        errorMessage = 'Could not connect to the quiz service. Please check your internet connection.';
      }

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert(errorTitle, errorMessage, [{ text: 'OK' }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleClosePDFSheet = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowPDFUploadSheet(false);
    setSelectedFile(null);
  };

  const handlePickFile = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
      });

      if (result.canceled) {
        return;
      }

      if (result.assets && result.assets.length > 0) {
        const file = result.assets[0];
        setSelectedFile(file);

        // Set topic based on file name
        const fileName = file.name || 'PDF Document';
        const topicName = fileName.replace(/\.pdf$/i, '');
        setTopic(topicName);

        // Check if user can generate quiz questions from PDF
        const numQuestions = parseInt(questionCount) || 10;
        if (!checkQuizGenerationLimit(numQuestions)) {
          // Check if we've shown the limit modal recently (within last 5 minutes)
          const lastShown = await AsyncStorage.getItem('@quiz_limit_modal_last_shown');
          const now = Date.now();
          const FIVE_MINUTES = 5 * 60 * 1000;

          if (!lastShown || (now - parseInt(lastShown)) >= FIVE_MINUTES) {
            // Only show the modal if we haven't shown it recently
            await AsyncStorage.setItem('@quiz_limit_modal_last_shown', now.toString());
            setShowQuizLimitModal(true);
            logQuizEvent('QUIZ_LIMIT_REACHED', {
              [ANALYTICS_PARAMS.USER_PLAN]: isPro ? PARAM_VALUES.PLAN.PRO : PARAM_VALUES.PLAN.FREE,
            }).catch(console.error);
          }

          setSelectedFile(null);
          setShowPDFUploadSheet(false);
          setIsUploadingPDF(false);
          return;
        }

        // Automatically upload and create quiz
        setIsUploadingPDF(true);
        try {
          // Upload document and extract text
          const uploadResponse = await quizApi.uploadDocument(file);

          // Generate quiz from extracted content
          const quizResponse = await quizApi.generateQuiz({
            topic: uploadResponse.extractedText || topicName,
            numberOfQuestions: numQuestions,
            difficulty: 'medium',
            educationLevel: 'undergraduate',
            language: 'english',
            subtopics: []
          });

          // Generate unique quiz ID and store questions
          const quizId = `pdf-${Date.now()}`;
          await AsyncStorage.setItem(`solo-quiz-${quizId}`, JSON.stringify({
            questions: quizResponse.questions || quizResponse,
            title: `Quiz from ${fileName}`,
            createdAt: new Date().toISOString()
          }));

          // XP reward system removed

          Alert.alert(
            'Quiz Created Successfully!',
            `Generated ${quizResponse.questions?.length || numQuestions} questions from ${fileName}`,
            [
              {
                text: 'Start Quiz',
                onPress: () => {
                  router.push(`/quiz/${quizId}?questionCount=${quizResponse.questions?.length || numQuestions}&mode=solo`);
                  setShowPDFUploadSheet(false);
                },
              },
            ]
          );

        } catch (uploadError) {
          console.error('Failed to process PDF:', uploadError);
          Alert.alert(
            'PDF Processing Failed',
            'Could not extract text from PDF. Please try a different file.',
            [{ text: 'OK' }]
          );
          setSelectedFile(null);
        } finally {
          setIsUploadingPDF(false);
        }
      }
    } catch (error) {
      console.error('Error picking file:', error);
      Alert.alert(
        'Error',
        'Failed to select file. Please try again.',
        [{ text: 'OK' }]
      );
    }
  };

  const handleRemoveFile = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedFile(null);
  };

  /** Scan paper notes with the camera → existing upload-document → quiz. */
  const handleScanNotes = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const numQuestions = parseInt(questionCount) || 10;
    try {
      const outcome = await scanNotesToQuiz({
        numberOfQuestions: numQuestions,
        beforeGenerate: () => {
          if (checkQuizGenerationLimit(numQuestions)) {
            setIsUploadingPDF(true);
            return true;
          }
          setShowPDFUploadSheet(false);
          setShowQuizLimitModal(true);
          return false;
        },
        onStage: setScanStage,
      });
      if (outcome.status === 'no_text') {
        Alert.alert('No text found', NO_TEXT_MESSAGE, [{ text: 'OK' }]);
        return;
      }
      if (outcome.status !== 'created') return;
      setShowPDFUploadSheet(false);
      router.push(outcome.route as any);
    } catch (scanError) {
      console.error('Failed to create quiz from scanned notes:', scanError);
      Alert.alert(
        'Could not create the quiz',
        'Something went wrong turning your notes into a quiz. Please try again.',
        [{ text: 'OK' }]
      );
    } finally {
      setScanStage(null);
      setIsUploadingPDF(false);
    }
  };

  const handleUpgradeToPro = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    router.push('/pricing');
  };

  const trendingTopics = [
    { topic: 'Algebra', count: '1.2K' },
    { topic: 'World History', count: '980' },
    { topic: 'Chemistry', count: '856' },
    { topic: 'Physics', count: '743' },
    { topic: 'Literature', count: '612' },
    { topic: 'Calculus', count: '589' },
  ];

  return (
    <KeyboardAvoidingView
      style={[styles.screen, { paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Hero Section */}
        <View style={styles.hero}>
          <View style={styles.headerActions}>
            <TouchableOpacity
              style={styles.headerButton}
              onPress={() => {
                router.replace('/dashboard');
              }}
              activeOpacity={0.6}
            >
              <Ionicons name="close" size={24} color={Colors.text.primary} />
            </TouchableOpacity>
            {isPro ? (
              // Pro user: show their status, never nag them to upgrade
              // (BUG-022 parity with the dashboard header).
              <View style={styles.proBadge} testID="quiz-pro-badge">
                <View style={styles.upgradeButtonContent}>
                  <Ionicons name="diamond" size={14} color={Colors.primary} />
                  <Text style={styles.proBadgeText}>Pro</Text>
                </View>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.upgradeButton}
                onPress={handleUpgradeToPro}
                activeOpacity={0.9}
              >
                <View style={styles.upgradeButtonContent}>
                  <Ionicons name="diamond" size={14} color={Colors.secondary} />
                  <Text style={styles.upgradeButtonText}>Go Pro</Text>
                </View>
              </TouchableOpacity>
            )}
          </View>
          <Text style={styles.heroTitle}>Create Your Quiz</Text>
          <Text style={styles.heroSubtitle}>
            Generate personalized quizzes to test your knowledge and track your progress
          </Text>
        </View>

        {/* Topic Input */}
        <View style={styles.inputSection}>
          <Text style={styles.inputLabel}>
            Topic
            {topicValidation.isDirty && <ValidationIcon isValid={topicValidation.isValid} error={topicValidation.error} warning={topicValidation.warning} size={16} />}
          </Text>
          <InputWrapper
            isValid={topicValidation.isValid && !topicValidation.error}
            error={topicValidation.error}
            warning={topicValidation.warning}
            isFocused={isTopicFocused}
          >
            <View style={styles.inputWrapper}>
              <Ionicons name="search" size={20} color={Colors.text.tertiary} style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder="Enter a topic..."
                placeholderTextColor={Colors.text.tertiary}
                value={topic}
                onChangeText={handleTopicChange}
                onFocus={() => setIsTopicFocused(true)}
                onBlur={handleTopicBlur}
                autoCapitalize="sentences"
                autoCorrect={true}
                autoFocus
                maxLength={200}
                accessible={true}
                accessibilityLabel="Topic input"
                accessibilityState={{ invalid: !topicValidation.isValid }}
                importantForAutofill="no"
                textContentType="none"
              />
              {topic.length > 0 && (
                <TouchableOpacity
                  style={styles.clearButton}
                  onPress={() => {
                    setTopic('');
                    setTopicValidation(createValidationState());
                  }}
                  activeOpacity={0.6}
                  accessibilityLabel="Clear topic"
                >
                  <Ionicons name="close-circle" size={20} color={Colors.text.tertiary} />
                </TouchableOpacity>
              )}
            </View>
          </InputWrapper>
          <ValidationFeedback
            isValid={topicValidation.isValid}
            error={topicValidation.error}
            warning={topicValidation.warning}
            testID="topic-validation"
          />
        </View>

        {/* Question Count */}
        <View style={styles.questionCountSection}>
          <Text style={styles.questionCountLabel}>
            Number of Questions
            {questionCountValidation.isDirty && <ValidationIcon isValid={questionCountValidation.isValid} error={questionCountValidation.error} warning={questionCountValidation.warning} size={16} />}
          </Text>
          <View style={styles.counterContainer}>
            <View style={styles.counterPillsRow}>
              {['5', '10', '20', '30'].map((count) => (
                <TouchableOpacity
                  key={count}
                  style={[
                    styles.counterPill,
                    questionCount === count && styles.counterPillActive
                  ]}
                  onPress={() => {
                    setQuestionCount(count);
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    const validation = validateQuestionCount(count);
                    setQuestionCountValidation(updateValidationState(questionCountValidation, validation, true));
                  }}
                  activeOpacity={0.7}
                >
                  <Text style={[
                    styles.counterPillText,
                    questionCount === count && styles.counterPillTextActive
                  ]}>
                    {count}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={styles.customCountRow}>
              <TouchableOpacity
                style={styles.customCountButton}
                onPress={handleDecrement}
                activeOpacity={0.7}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="remove" size={18} color={questionCount === '1' ? Colors.text.tertiary : Colors.primary} />
              </TouchableOpacity>
              <View style={[
                styles.customCountDisplay,
                isQuestionCountFocused && styles.customCountDisplayFocused
              ]}>
                <TextInput
                  style={styles.customCountInput}
                  value={questionCount}
                  onChangeText={handleQuestionCountChange}
                  onFocus={() => setIsQuestionCountFocused(true)}
                  onBlur={handleQuestionCountBlur}
                  keyboardType="number-pad"
                  maxLength={3}
                  textAlign="center"
                  selectTextOnFocus
                  accessible={true}
                  accessibilityLabel="Question count input"
                  accessibilityState={{ invalid: !questionCountValidation.isValid }}
                />
                <Text style={styles.customCountLabel}>questions</Text>
              </View>
              <TouchableOpacity
                style={styles.customCountButton}
                onPress={handleIncrement}
                activeOpacity={0.7}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="add" size={18} color={parseInt(questionCount) >= 100 ? Colors.text.tertiary : Colors.primary} />
              </TouchableOpacity>
            </View>
          </View>
          <ValidationFeedback
            isValid={questionCountValidation.isValid}
            error={questionCountValidation.error}
            warning={questionCountValidation.warning}
            testID="question-count-validation"
          />
        </View>

        {/* Create Button */}
        <AppButton
          title={isLoading ? 'Generating...' : 'Create Quiz'}
          onPress={handleCreateQuiz}
          disabled={!topic.trim() || !questionCountValidation.isValid || !topicValidation.isValid || isLoading}
          accessibilityLabel="Create quiz button"
        />

        {/* Divider */}
        <View style={styles.divider} />

        {/* Group Quiz Card */}
        <TouchableOpacity
          style={styles.groupQuizCard}
          onPress={() => router.push('/quiz/group')}
          activeOpacity={0.7}
        >
          <View style={styles.groupQuizIconContainer}>
            <Ionicons name="people" size={32} color={Colors.primary} />
          </View>
          <View style={styles.groupQuizContent}>
            <Text style={styles.groupQuizTitle}>Group Quiz</Text>
            <Text style={styles.groupQuizDescription}>
              Compete with friends in real-time quizzes
            </Text>
          </View>
          <Ionicons name="arrow-forward" size={20} color={Colors.primary} />
        </TouchableOpacity>

        {/* Divider */}
        <View style={styles.divider} />

        {/* Quick Options */}
        <View style={styles.quickOptions}>
          <Text style={styles.sectionTitle}>Quick Options</Text>
          <View style={styles.optionsGrid}>
            <TouchableOpacity
              style={styles.optionCard}
              onPress={handleExamPrep}
              activeOpacity={0.7}
            >
              <View style={[styles.optionIcon, { backgroundColor: Colors.primary + '15' }]}>
                <Ionicons name="document-text" size={28} color={Colors.primary} />
              </View>
              <Text style={styles.optionTitle}>Exam Prep</Text>
              <Text style={styles.optionDescription}>Generate quizzes from exam topics</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.optionCard}
              onPress={handlePDFUpload}
              activeOpacity={0.7}
            >
              <View style={[styles.optionIcon, { backgroundColor: '#10B981' + '15' }]}>
                <Ionicons name="document-attach" size={28} color="#10B981" />
              </View>
              <Text style={styles.optionTitle}>PDF Upload</Text>
              <Text style={styles.optionDescription}>Create quiz from PDF notes</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Trending Topics */}
        <View style={styles.trendingSection}>
          <Text style={styles.sectionTitle}>Trending Topics</Text>
          <View style={styles.trendingList}>
            {trendingTopics.map((item, index) => (
              <TouchableOpacity
                key={index}
                style={styles.trendingItem}
                // Route through handleTopicChange (not bare setTopic) so the
                // validation state updates too — otherwise the Create button
                // could stay disabled with a topic visibly filled in.
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  Keyboard.dismiss();
                  handleTopicChange(item.topic);
                }}
                activeOpacity={0.7}
              >
                <Ionicons name="trending-up" size={16} color={Colors.primary} />
                <Text style={styles.trendingTopic}>{item.topic}</Text>
                <View style={styles.trendingCount}>
                  <Text style={styles.trendingCountText}>{item.count}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Bottom Spacer */}
        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Exam Prep Bottom Sheet */}
      <Modal
        visible={showExamPrepSheet}
        transparent={true}
        animationType="slide"
        onRequestClose={handleCloseExamSheet}
      >
        <TouchableWithoutFeedback onPress={handleCloseExamSheet}>
          <View style={styles.modalOverlay}>
            <TouchableWithoutFeedback onPress={() => {}}>
              <View style={[styles.bottomSheet, { paddingBottom: insets.bottom }]}>
                <View style={styles.bottomSheetHandle} />
                <View style={styles.bottomSheetHeader}>
                  <TouchableOpacity
                    style={styles.backSheetButton}
                    onPress={sheetStep !== 'exam' ? handleBackStep : handleCloseExamSheet}
                  >
                    <Ionicons
                      name={sheetStep !== 'exam' ? "chevron-back" : "close"}
                      size={24}
                      color={Colors.text.primary}
                    />
                  </TouchableOpacity>
                  <Text style={styles.bottomSheetTitle}>
                    {sheetStep === 'subject' ? 'Select Subject' : sheetStep === 'year' ? 'Select Year' : 'Select Exam'}
                  </Text>
                  <TouchableOpacity
                    style={styles.closeSheetButton}
                    onPress={handleCloseExamSheet}
                  >
                    <Ionicons name="close" size={24} color={Colors.text.primary} />
                  </TouchableOpacity>
                </View>
                <ScrollView style={styles.bottomSheetContent} showsVerticalScrollIndicator={false}>
                  {sheetStep === 'exam' ? (
                    <>
                      {catalogLoading ? (
                        <View style={styles.catalogLoading}>
                          <ActivityIndicator size="large" color={Colors.primary} />
                          <Text style={styles.catalogLoadingText}>Loading exam catalog...</Text>
                        </View>
                      ) : (
                        <>
                          {catalogError && (
                            <View style={styles.catalogError}>
                              <Ionicons name="cloud-offline-outline" size={20} color={Colors.text.tertiary} />
                              <Text style={styles.catalogErrorText}>
                                Couldn&apos;t load the question bank. Showing AI-generated options.
                              </Text>
                              <TouchableOpacity
                                style={styles.catalogRetryButton}
                                onPress={fetchExamCatalog}
                                activeOpacity={0.7}
                              >
                                <Text style={styles.catalogRetryText}>Retry</Text>
                              </TouchableOpacity>
                            </View>
                          )}
                          {examSections.map((section) => (
                            <View key={section.title}>
                              <Text style={styles.examSectionTitle}>{section.title}</Text>
                              {section.exams.map((exam) => (
                                <TouchableOpacity
                                  key={exam.id}
                                  style={[
                                    styles.examOption,
                                    selectedExam === exam.id && styles.examOptionSelected,
                                  ]}
                                  onPress={() => handleSelectExam(exam.id)}
                                  activeOpacity={0.7}
                                >
                                  <View style={[styles.examIcon, !exam.isBank && styles.examIconFallback]}>
                                    <Ionicons
                                      name={exam.isBank ? "school" : "sparkles"}
                                      size={24}
                                      color={exam.isBank ? Colors.primary : Colors.text.tertiary}
                                    />
                                  </View>
                                  <View style={styles.examInfo}>
                                    <View style={styles.examNameRow}>
                                      <Text style={styles.examName}>{exam.name}</Text>
                                      {exam.isBank ? (
                                        <View style={styles.bankBadge}>
                                          <Ionicons name="shield-checkmark" size={11} color="#059669" />
                                          <Text style={styles.bankBadgeText}>Real past questions</Text>
                                        </View>
                                      ) : (
                                        <View style={styles.aiBadge}>
                                          <Text style={styles.aiBadgeText}>AI-generated practice</Text>
                                        </View>
                                      )}
                                    </View>
                                    <Text style={styles.examDescription}>{exam.description}</Text>
                                  </View>
                                  {selectedExam === exam.id && (
                                    <Ionicons name="checkmark-circle" size={24} color={Colors.primary} />
                                  )}
                                </TouchableOpacity>
                              ))}
                            </View>
                          ))}
                        </>
                      )}
                      <View style={{ height: 20 }} />
                    </>
                  ) : sheetStep === 'subject' ? (
                    <>
                      {(sheetExams.find(e => e.id === selectedExam)?.subjects || []).map((subject) => (
                        <TouchableOpacity
                          key={subject.id}
                          style={[
                            styles.yearOption,
                            selectedSubject === subject.id && styles.yearOptionSelected,
                          ]}
                          onPress={() => handleSelectSubject(subject.id)}
                          activeOpacity={0.7}
                        >
                          <View style={styles.yearIcon}>
                            <Ionicons name="layers" size={24} color={Colors.primary} />
                          </View>
                          <View style={styles.yearInfo}>
                            <Text style={styles.yearText}>{subject.name}</Text>
                          </View>
                          {selectedSubject === subject.id && (
                            <Ionicons name="checkmark-circle" size={24} color={Colors.primary} />
                          )}
                        </TouchableOpacity>
                      ))}
                      <TouchableOpacity
                        style={styles.yearOption}
                        onPress={() => handleSelectSubject(null)}
                        activeOpacity={0.7}
                      >
                        <View style={styles.yearIcon}>
                          <Ionicons name="apps" size={24} color={Colors.primary} />
                        </View>
                        <View style={styles.yearInfo}>
                          <Text style={styles.yearText}>All subjects</Text>
                        </View>
                      </TouchableOpacity>
                      <View style={{ height: 20 }} />
                    </>
                  ) : (
                    <>
                      {(sheetExams.find(e => e.id === selectedExam)?.years || []).map((year) => (
                        <TouchableOpacity
                          key={year.value}
                          style={[
                            styles.yearOption,
                            selectedYear === year.value && styles.yearOptionSelected,
                          ]}
                          onPress={() => handleSelectYear(year.value)}
                          activeOpacity={0.7}
                        >
                          <View style={styles.yearIcon}>
                            <Ionicons name="calendar" size={24} color={Colors.primary} />
                          </View>
                          <View style={styles.yearInfo}>
                            <Text style={styles.yearText}>{year.label}</Text>
                          </View>
                          {selectedYear === year.value && (
                            <Ionicons name="checkmark-circle" size={24} color={Colors.primary} />
                          )}
                        </TouchableOpacity>
                      ))}
                      <View style={{ height: 20 }} />
                    </>
                  )}
                </ScrollView>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* PDF Upload Bottom Sheet */}
      <Modal
        visible={showPDFUploadSheet}
        transparent={true}
        animationType="slide"
        onRequestClose={handleClosePDFSheet}
      >
        <TouchableWithoutFeedback onPress={handleClosePDFSheet}>
          <View style={styles.modalOverlay}>
            <TouchableWithoutFeedback onPress={() => {}}>
              <View style={[styles.bottomSheet, { paddingBottom: insets.bottom }]}>
                <View style={styles.bottomSheetHandle} />
                <View style={styles.bottomSheetHeader}>
                  <Text style={styles.bottomSheetTitle}>Upload PDF</Text>
                  <TouchableOpacity
                    style={styles.closeSheetButton}
                    onPress={handleClosePDFSheet}
                  >
                    <Ionicons name="close" size={24} color={Colors.text.primary} />
                  </TouchableOpacity>
                </View>
                <ScrollView style={styles.bottomSheetContent} showsVerticalScrollIndicator={false}>
                  <View style={styles.uploadSection}>
                    {isUploadingPDF ? (
                      <View style={styles.uploadArea}>
                        <ActivityIndicator size="large" color={Colors.primary} />
                        <Text style={styles.uploadTitle}>
                          {scanStage === 'generating'
                            ? 'Writing your quiz...'
                            : scanStage
                              ? 'Reading your notes...'
                              : 'Processing PDF...'}
                        </Text>
                        <Text style={styles.uploadDescription}>
                          Extracting text and generating quiz questions
                        </Text>
                      </View>
                    ) : selectedFile ? (
                      <View style={styles.selectedFileArea}>
                        <View style={styles.fileIconContainer}>
                          <Ionicons name="document-text" size={48} color={Colors.primary} />
                        </View>
                        <View style={styles.fileInfo}>
                          <Text style={styles.fileName}>{selectedFile.name}</Text>
                          <Text style={styles.fileSize}>
                            {selectedFile.size ? `${(selectedFile.size / 1024 / 1024).toFixed(2)} MB` : 'Unknown size'}
                          </Text>
                        </View>
                        <TouchableOpacity
                          style={styles.removeFileButton}
                          onPress={handleRemoveFile}
                          activeOpacity={0.7}
                        >
                          <Ionicons name="trash" size={20} color="#DC2626" />
                          <Text style={styles.removeFileText}>Remove</Text>
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <View style={styles.uploadArea}>
                        <Ionicons name="cloud-upload" size={64} color={Colors.primary} />
                        <Text style={styles.uploadTitle}>Tap to Upload PDF</Text>
                        <Text style={styles.uploadDescription}>
                          Select a PDF file from your device to generate a quiz
                        </Text>
                        <AppButton
                          title="Choose File"
                          onPress={handlePickFile}
                        />
                        <TouchableOpacity
                          onPress={handleScanNotes}
                          activeOpacity={0.7}
                          accessibilityRole="button"
                          accessibilityLabel="Scan notes with the camera"
                          style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: Spacing.md }}
                        >
                          <Ionicons name="scan" size={20} color={Colors.primary} />
                          <Text style={{ color: Colors.primary, fontSize: 16, fontWeight: '600' }}>
                            Scan notes with camera
                          </Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                  <View style={styles.uploadInstructions}>
                    <Text style={styles.instructionsTitle}>Supported Formats</Text>
                    <View style={styles.instructionsList}>
                      <View style={styles.instructionItem}>
                        <Ionicons name="checkmark" size={16} color="#10B981" />
                        <Text style={styles.instructionText}>PDF files (.pdf)</Text>
                      </View>
                      <View style={styles.instructionItem}>
                        <Ionicons name="checkmark" size={16} color="#10B981" />
                        <Text style={styles.instructionText}>Maximum file size: 10MB</Text>
                      </View>
                      <View style={styles.instructionItem}>
                        <Ionicons name="checkmark" size={16} color="#10B981" />
                        <Text style={styles.instructionText}>Text extraction enabled</Text>
                      </View>
                    </View>
                  </View>
                  <View style={{ height: 20 }} />
                </ScrollView>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {usageStats && (
        <LimitReachedModal
          visible={showQuizLimitModal}
          limitType="quiz"
          usedAmount={usageStats.quizQuestionsGenerated}
          totalLimit={100}
          onDismiss={() => setShowQuizLimitModal(false)}
        />
      )}

      <NotificationPermissionModal
        visible={showPermissionModal}
        onEnable={handlePermissionGranted}
        onDisable={handlePermissionDeclined}
        onDismiss={handlePermissionDismissed}
        firstActionType="quiz"
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.lg,
  },
  hero: {
    marginBottom: Spacing.xl,
  },
  headerActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: Spacing.md,
  },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.background.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  upgradeButton: {
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FEF3E7',
    borderColor: '#FED7AA',
    borderWidth: 2,
    paddingHorizontal: Spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: 'rgba(245, 158, 11, 0.2)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 3,
  },
  upgradeButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  upgradeButtonText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 11,
    color: '#D97706',
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  proBadge: {
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EDF6FC',
    borderWidth: 2,
    borderColor: Colors.ui.border,
    paddingHorizontal: Spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  proBadgeText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 11,
    color: Colors.primary,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  heroTitle: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 32,
    color: Colors.text.primary,
    lineHeight: 40,
    marginBottom: Spacing.sm,
  },
  heroSubtitle: {
    fontFamily: 'Syne_400Regular',
    fontSize: 16,
    color: Colors.text.secondary,
    lineHeight: 24,
  },
  inputSection: {
    marginBottom: Spacing.xl,
  },
  inputLabel: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    fontWeight: '600',
    marginBottom: Spacing.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    paddingHorizontal: Spacing.md,
    height: 56,
    borderWidth: 2,
    borderColor: Colors.ui.border,
  },
  inputIcon: {
    marginRight: Spacing.sm,
  },
  input: {
    flex: 1,
    fontFamily: 'Syne_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
  },
  clearButton: {
    padding: Spacing.xs,
  },
  questionCountSection: {
    marginBottom: Spacing.xl,
  },
  questionCountLabel: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    fontWeight: '600',
    marginBottom: Spacing.md,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  counterContainer: {
    gap: Spacing.sm,
  },
  counterPillsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    flexWrap: 'wrap',
  },
  counterPill: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.pill,
    backgroundColor: Colors.background.secondary,
    borderWidth: 1.5,
    borderColor: Colors.ui.border,
    minWidth: 60,
    alignItems: 'center',
  },
  counterPillActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  counterPillText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    fontWeight: '600',
  },
  counterPillTextActive: {
    color: '#FFFFFF',
  },
  customCountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
  },
  customCountButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.background.secondary,
    borderWidth: 1.5,
    borderColor: Colors.ui.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customCountDisplay: {
    flexDirection: 'row',
    alignItems: 'baseline',
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: Colors.ui.border,
    gap: Spacing.xs,
  },
  customCountDisplayFocused: {
    borderColor: Colors.primary,
  },
  customCountInput: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 24,
    color: Colors.text.primary,
    minWidth: 40,
    textAlign: 'center',
  },
  customCountLabel: {
    fontFamily: 'Syne_400Regular',
    fontSize: 13,
    color: Colors.text.secondary,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.ui.divider,
    marginVertical: Spacing.xl,
  },
  groupQuizCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    borderWidth: 2,
    borderColor: Colors.primary,
    ...Shadows.large,
    marginBottom: Spacing.xl,
  },
  groupQuizIconContainer: {
    width: 72,
    height: 72,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.primary + '10',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.lg,
  },
  groupQuizContent: {
    flex: 1,
  },
  groupQuizTitle: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 22,
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  groupQuizDescription: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    lineHeight: 20,
  },
  quickOptions: {
    marginBottom: Spacing.xl,
  },
  sectionTitle: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 20,
    color: Colors.text.primary,
    marginBottom: Spacing.md,
  },
  optionsGrid: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  optionCard: {
    flex: 1,
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: Colors.ui.border,
  },
  optionIcon: {
    width: 56,
    height: 56,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  optionTitle: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.primary,
    fontWeight: '600',
    marginBottom: Spacing.xs,
  },
  optionDescription: {
    fontFamily: 'Syne_400Regular',
    fontSize: 12,
    color: Colors.text.secondary,
    lineHeight: 16,
  },
  trendingSection: {
    marginBottom: Spacing.xl,
  },
  trendingList: {
    gap: Spacing.sm,
  },
  trendingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: Colors.ui.border,
  },
  trendingTopic: {
    flex: 1,
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.primary,
    marginLeft: Spacing.sm,
  },
  trendingCount: {
    backgroundColor: Colors.primary + '10',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.pill,
  },
  trendingCountText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 12,
    color: Colors.primary,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  bottomSheet: {
    backgroundColor: Colors.background.secondary,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: Spacing.md,
    // Cap the sheet so tall content (18+ exam rows) can never push the header
    // — and its close buttons — off the top of the screen. The ScrollView
    // below scrolls INSIDE the capped sheet instead.
    maxHeight: '85%',
  },
  bottomSheetHandle: {
    width: 40,
    height: 4,
    backgroundColor: Colors.ui.border,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: Spacing.md,
  },
  bottomSheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
  },
  bottomSheetTitle: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 24,
    color: Colors.text.primary,
  },
  closeSheetButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.background.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomSheetContent: {
    paddingHorizontal: Spacing.lg,
    // Content-driven height when short (flexGrow 0); shrink to fit inside the
    // sheet's maxHeight cap when tall — the shrunken frame is what makes the
    // list scroll internally. (Do NOT use flex:1 — the sheet has no fixed
    // height, so flex:1 resolves to 0 and collapses the list entirely.)
    flexGrow: 0,
    flexShrink: 1,
  },
  examOption: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background.primary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    borderWidth: 2,
    borderColor: Colors.ui.border,
  },
  examOptionSelected: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primary + '05',
  },
  examIcon: {
    width: 48,
    height: 48,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.primary + '15',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  examIconFallback: {
    backgroundColor: Colors.ui.border,
  },
  examInfo: {
    flex: 1,
  },
  examNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: Spacing.xs,
  },
  examName: {
    fontFamily: 'Syne_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
    fontWeight: '600',
  },
  bankBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: BorderRadius.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  bankBadgeText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 10,
    color: '#059669',
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  aiBadge: {
    backgroundColor: Colors.background.secondary,
    borderWidth: 1,
    borderColor: Colors.ui.border,
    borderRadius: BorderRadius.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  aiBadgeText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 10,
    color: Colors.text.tertiary,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  examSectionTitle: {
    fontFamily: 'Syne_400Regular',
    fontSize: 12,
    color: Colors.text.tertiary,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginTop: Spacing.md,
    marginBottom: Spacing.sm,
  },
  catalogLoading: {
    alignItems: 'center',
    paddingVertical: Spacing.xl,
    gap: Spacing.md,
  },
  catalogLoadingText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
  },
  catalogError: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    backgroundColor: Colors.background.primary,
    borderWidth: 1.5,
    borderColor: Colors.ui.border,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
  },
  catalogErrorText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 13,
    color: Colors.text.secondary,
    flex: 1,
  },
  catalogRetryButton: {
    backgroundColor: Colors.primary + '15',
    borderRadius: BorderRadius.pill,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
  },
  catalogRetryText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 13,
    color: Colors.primary,
    fontWeight: '700',
  },
  examDescription: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
  },
  backSheetButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.background.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  yearOption: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background.primary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    borderWidth: 2,
    borderColor: Colors.ui.border,
  },
  yearOptionSelected: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primary + '05',
  },
  yearIcon: {
    width: 48,
    height: 48,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.primary + '15',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  yearInfo: {
    flex: 1,
  },
  yearText: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 20,
    color: Colors.text.primary,
    fontWeight: '700',
  },
  uploadSection: {
    marginBottom: Spacing.xl,
  },
  uploadArea: {
    backgroundColor: Colors.background.primary,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: Colors.ui.border,
    borderStyle: 'dashed',
  },
  uploadTitle: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 20,
    color: Colors.text.primary,
    marginTop: Spacing.md,
    marginBottom: Spacing.xs,
  },
  uploadDescription: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginBottom: Spacing.lg,
  },
  selectedFileArea: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background.primary,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  fileIconContainer: {
    width: 72,
    height: 72,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.primary + '15',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  fileInfo: {
    flex: 1,
  },
  fileName: {
    fontFamily: 'Syne_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
    fontWeight: '600',
    marginBottom: Spacing.xs,
  },
  fileSize: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
  },
  removeFileButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEE2E2',
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    gap: Spacing.xs,
  },
  removeFileText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: '#DC2626',
    fontWeight: '600',
  },
  uploadInstructions: {
    backgroundColor: Colors.background.primary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
  },
  instructionsTitle: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    fontWeight: '600',
    marginBottom: Spacing.md,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  instructionsList: {
    gap: Spacing.sm,
  },
  instructionItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  instructionText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.primary,
    marginLeft: Spacing.sm,
  },
});
