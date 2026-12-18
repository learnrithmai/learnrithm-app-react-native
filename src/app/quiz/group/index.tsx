/**
 * Group Quiz Landing Page
 *
 * Choose to join or create live quizzes with:
 * - Clean, editorial aesthetic matching dashboard/quiz
 * - Join quiz with code input
 * - Create live quiz with topic/PDF/exam
 * - Unique quiz code generation and sharing
 * - View past codes with leaderboards
 */

import React, { useState, useEffect } from 'react';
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
  ActivityIndicator,
  Clipboard,
  Share,
  Alert,
  Switch,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Spacing, Colors, BorderRadius, Shadows } from '@/styles/theme';
import * as Haptics from 'expo-haptics';
import { useGamification } from '@/context/GamificationContext';
import * as DocumentPicker from 'expo-document-picker';
import { quizApi } from '@/lib/api/client';
import type { QuizSession, LeaderboardResponse } from '@/lib/api/client';
import {
  validateQuizCode,
  validateTopic,
  validateQuestionCount,
  sanitizeInput,
  formatTopic,
  formatQuizCode,
  ValidationState,
  createValidationState,
  updateValidationState,
} from '@/utils/inputValidation';
import { ValidationFeedback, InputWrapper, ValidationIcon } from '@/components/InputValidation';
import AppButton from '@/components/AppButton';
import { useAuth } from '@/context/AuthContext';
import QrCode from '@/components/QrCode';
import { liveJoinUrl, liveShareMessageFor, setLiveGuestsAllowed } from '@/lib/growth/playLinks';

const { width: SCREEN_WIDTH } = { width: 393, height: 852 } as { width: number, height: number };

export default function GroupQuiz() {
  const router = useRouter();
  const { isPro } = useAuth();
  const insets = useSafeAreaInsets();
  const { addXP } = useGamification();

  const [mode, setMode] = useState<'join' | 'create' | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [createTopic, setCreateTopic] = useState('');
  const [questionCount, setQuestionCount] = useState('10');

  // Validation states
  const [joinCodeValidation, setJoinCodeValidation] = useState<ValidationState>(createValidationState());
  const [createTopicValidation, setCreateTopicValidation] = useState<ValidationState>(createValidationState());
  const [questionCountValidation, setQuestionCountValidation] = useState<ValidationState>(createValidationState());
  const [isJoinCodeFocused, setIsJoinCodeFocused] = useState(false);
  const [isCreateTopicFocused, setIsCreateTopicFocused] = useState(false);
  const [isQuestionCountFocused, setIsQuestionCountFocused] = useState(false);

  const [selectedExam, setSelectedExam] = useState<string | null>(null);
  const [selectedYear, setSelectedYear] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<any>(null);
  // Questions generated from a picked PDF — when set, "Create Live Quiz"
  // uses these instead of a fresh AI generation.
  const [pdfQuestions, setPdfQuestions] = useState<any[] | null>(null);
  const [isProcessingPDF, setIsProcessingPDF] = useState(false);
  const [showExamSheet, setShowExamSheet] = useState(false);
  const [showYearSelection, setShowYearSelection] = useState(false);
  const [generatedCode, setGeneratedCode] = useState<string>('');
  const [isCreating, setIsCreating] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [codeCopied, setCodeCopied] = useState(false);
  const [selectedQuizForLeaderboard, setSelectedQuizForLeaderboard] = useState<any>(null);
  const [isLoadingSessions, setIsLoadingSessions] = useState(false);
  const [isLoadingLeaderboard, setIsLoadingLeaderboard] = useState(false);

  // Track created quizzes with their codes and participants
  const [createdQuizzes, setCreatedQuizzes] = useState<QuizSession[]>([]);

  const exams = [
    { id: 'sat', name: 'SAT', description: 'Standardized college admission test' },
    { id: 'act', name: 'ACT', description: 'College readiness assessment' },
    { id: 'gre', name: 'GRE', description: 'Graduate Record Examinations' },
    { id: 'gmat', name: 'GMAT', description: 'Graduate Management Admission Test' },
    { id: 'lsat', name: 'LSAT', description: 'Law School Admission Test' },
    { id: 'mcat', name: 'MCAT', description: 'Medical College Admission Test' },
    { id: 'toefl', name: 'TOEFL', description: 'Test of English as a Foreign Language' },
    { id: 'ielts', name: 'IELTS', description: 'International English Language Testing System' },
  ];

  const years = Array.from({ length: 6 }, (_, i) => 2020 + i).map(year => ({
    value: year.toString(),
    label: year.toString(),
  }));

  // Load created quizzes on mount
  useEffect(() => {
    loadCreatedQuizzes();
  }, []);

  const loadCreatedQuizzes = async () => {
    setIsLoadingSessions(true);
    try {
      const response = await quizApi.getSessions();
      setCreatedQuizzes(response.sessions);
    } catch (error) {
      console.error('Failed to load quizzes:', error);
      // Keep empty array as fallback
    } finally {
      setIsLoadingSessions(false);
    }
  };

  const generateQuizCode = () => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  };

  const handleCopyCode = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      await Clipboard.setString(generatedCode);
      setCodeCopied(true);
      setTimeout(() => setCodeCopied(false), 2000);
    } catch (error) {
      console.error('Error copying code:', error);
    }
  };

  const handleViewCodes = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowLeaderboard(true);
    // Load fresh quiz data when opening
    loadCreatedQuizzes();
  };

  const handleViewLeaderboard = async (quiz: QuizSession) => {
    setSelectedQuizForLeaderboard(quiz);
    setShowLeaderboard(true);
    setIsLoadingLeaderboard(true);

    try {
      const response = await quizApi.getLeaderboard(quiz.sessionCode);
      const { title, isActive, rows } = response;

      // Update selected quiz with real leaderboard data
      setSelectedQuizForLeaderboard({
        ...quiz,
        title: title || quiz.title,
        isActive,
        participants: rows.map((row) => ({
          name: row.name || row.email,
          score: row.score,
          total: row.total,
          accuracy: row.accuracy,
          timeSpent: row.timeSpent,
          rank: row.rank
        }))
      });

    } catch (error) {
      console.error('Failed to load leaderboard:', error);
      // Keep existing participant data as fallback
    } finally {
      setIsLoadingLeaderboard(false);
    }
  };

  const handleUpgradeToPro = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    router.push('/pricing');
  };

  const getQuizById = (code: string) => {
    return createdQuizzes.find(q => q.sessionCode === code);
  };

  // Validation handlers
  const handleJoinCodeChange = (text: string) => {
    const formatted = formatQuizCode(text);
    setJoinCode(formatted);

    const validation = validateQuizCode(formatted);
    setJoinCodeValidation(updateValidationState(joinCodeValidation, validation, true));
  };

  const handleJoinCodeBlur = () => {
    setIsJoinCodeFocused(false);
    if (joinCode.trim()) {
      const validation = validateQuizCode(joinCode);
      setJoinCodeValidation(updateValidationState(joinCodeValidation, validation, true));
    }
  };

  const handleCreateTopicChange = (text: string) => {
    const sanitized = sanitizeInput(text);
    setCreateTopic(sanitized);

    const validation = validateTopic(sanitized);
    setCreateTopicValidation(updateValidationState(createTopicValidation, validation, true));
  };

  const handleCreateTopicBlur = () => {
    setIsCreateTopicFocused(false);
    if (createTopic.trim()) {
      const formatted = formatTopic(createTopic);
      setCreateTopic(formatted);
      const validation = validateTopic(formatted);
      setCreateTopicValidation(updateValidationState(createTopicValidation, validation, true));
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

  const handleJoinQuiz = async () => {
    // Validate join code
    const validation = validateQuizCode(joinCode);
    setJoinCodeValidation(updateValidationState(joinCodeValidation, validation, true));

    if (!validation.isValid) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Invalid Code', validation.error || 'Please enter a valid 6-character quiz code.');
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setIsJoining(true);

    try {
      // Verify session exists and get metadata
      const response = await quizApi.joinSession(joinCode.trim());
      const { metadata } = response;

      // Navigate to quiz taking screen
      addXP(25); // XP for joining quiz
      router.push(`/quiz/${joinCode.trim()}?questionCount=${metadata.numberOfQuestions}&mode=group&live=true`);

    } catch (error) {
      console.error('Failed to join quiz:', error);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Join Failed', 'Invalid quiz code or session has expired/expired.');
    } finally {
      setIsJoining(false);
    }
  };

  const handleSelectExam = (examId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setSelectedExam(examId);
    setShowYearSelection(true);
  };

  const handleSelectYear = (year: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setSelectedYear(year);
    const exam = exams.find(e => e.id === selectedExam);
    if (exam) {
      setCreateTopic(`${exam.name} ${year} Live`);
    }
    setShowExamSheet(false);
    setSelectedYear(null);
  };

  const handleBackToExams = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedExam(null);
    setSelectedYear(null);
    setShowYearSelection(false);
  };

  const handleCreateLiveQuiz = async () => {
    // Validate all inputs
    const topicValidationResult = validateTopic(createTopic);
    const questionCountValidationResult = validateQuestionCount(questionCount);

    setCreateTopicValidation(updateValidationState(createTopicValidation, topicValidationResult, true));
    setQuestionCountValidation(updateValidationState(questionCountValidation, questionCountValidationResult, true));

    if (!topicValidationResult.isValid || !questionCountValidationResult.isValid) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert(
        'Validation Error',
        'Please fix the errors before creating your live quiz.'
      );
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setIsCreating(true);

    try {
      // PDF path: questions were already generated at pick time.
      // Topic path: generate fresh with AI.
      const generatedQuestions = pdfQuestions ?? (await quizApi.generateQuiz({
        topic: createTopic,
        numberOfQuestions: parseInt(questionCount) || 10,
        difficulty: 'medium',
        educationLevel: 'intermediate',
        language: 'english',
        subtopics: []
      })).questions ?? [];

      if (generatedQuestions.length === 0) {
        throw new Error('Failed to generate quiz questions');
      }

      // Create real quiz session via API with generated questions
      const response = await quizApi.createSession({
        title: createTopic,
        topic: createTopic,
        subtopics: [],
        difficulty: 'medium',
        numberOfQuestions: parseInt(questionCount) || 10,
        questions: generatedQuestions, // Use AI-generated questions
        timeLimit: null,
        allowMultipleAttempts: false,
        showAnswersAfter: true
      });

      const { sessionCode, joinLink } = response;

      setGeneratedCode(sessionCode);
      setSelectedFile(null);
      setPdfQuestions(null);
      addXP(100); // XP for creating live quiz

      // Refresh quiz list
      await loadCreatedQuizzes();

    } catch (error) {
      console.error('Failed to create live quiz:', error);

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);

      const errorMessage = error instanceof Error && error.message.includes('generate')
        ? 'Failed to generate quiz questions. Please try again.'
        : 'Could not create quiz session. Please try again.';

      Alert.alert('Creation Failed', errorMessage);
    } finally {
      setIsCreating(false);
    }
  };

  // "Allow guests" (default): anyone with the link or QR plays with a
  // nickname, no account. Off = "Accounts only".
  const [allowGuests, setAllowGuests] = useState(true);
  const [savingGuests, setSavingGuests] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  useEffect(() => {
    setAllowGuests(true); // every new session starts with guests allowed
  }, [generatedCode]);

  const handleToggleGuests = async (next: boolean) => {
    if (!generatedCode || savingGuests) return;
    setAllowGuests(next);
    setSavingGuests(true);
    try {
      setAllowGuests(await setLiveGuestsAllowed(generatedCode, next));
    } catch (error) {
      console.error('Error saving guest setting:', error);
      setAllowGuests(!next);
      Alert.alert("Couldn't save", 'Check your connection and try again.');
    } finally {
      setSavingGuests(false);
    }
  };

  const handleCopyLink = async () => {
    if (!generatedCode) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      await Clipboard.setString(liveJoinUrl(generatedCode));
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    } catch (error) {
      console.error('Error copying link:', error);
    }
  };

  const handleShareCode = async () => {
    if (!generatedCode) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      // /live/<code> opens the App Clip (iOS, no install), the web page
      // (Android/desktop) or this app for someone who already has it.
      await Share.share({ message: liveShareMessageFor(generatedCode, allowGuests) });

      setCodeCopied(true);
      setTimeout(() => setCodeCopied(false), 2000);
    } catch (error) {
      console.error('Error sharing:', error);
    }
  };

  const handlePDFUpload = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (isProcessingPDF) return;
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.length) return;

      const file = result.assets[0];
      setSelectedFile(file);

      const topicName = (file.name || 'PDF Document').replace(/\.pdf$/i, '');
      setCreateTopic(topicName);
      setCreateTopicValidation((v: any) => ({ ...v, isValid: true, error: null, isError: false }));

      // Upload + generate immediately so the questions are ready when the
      // user hits "Create Live Quiz" (mirrors the solo flow).
      setIsProcessingPDF(true);
      const uploadResponse = await quizApi.uploadDocument(file);
      const quizResponse = await quizApi.generateQuiz({
        topic: uploadResponse.extractedText || topicName,
        numberOfQuestions: parseInt(questionCount) || 10,
        difficulty: 'medium',
        educationLevel: 'intermediate',
        language: 'english',
        subtopics: [],
      });
      const qs = quizResponse.questions || [];
      if (!Array.isArray(qs) || qs.length === 0) throw new Error('No questions generated');
      setPdfQuestions(qs);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(
        'PDF Ready',
        `${qs.length} questions loaded from ${file.name}. Tap "Create Live Quiz" to go live.`
      );
    } catch (error) {
      console.error('Group PDF upload failed:', error);
      setSelectedFile(null);
      setPdfQuestions(null);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('PDF Failed', 'Could not generate questions from that PDF. Please try again.');
    } finally {
      setIsProcessingPDF(false);
    }
  };


  // ─── Exam Prep sheet ────────────────────────────────────────────────────────
  // "Exam Prep" sets showExamSheet but no sheet existed — tapping the option
  // did nothing. This renders it: exam list → year picker → prefill topic.
  const EXAM_YEARS = Array.from(
    { length: 7 },
    (_, i) => new Date().getFullYear() - i
  );

  const closeExamSheet = () => {
    setShowExamSheet(false);
    setShowYearSelection(false);
    setSelectedYear(null);
  };

  const renderExamSheet = () => (
    <Modal
      visible={showExamSheet}
      transparent={true}
      animationType="slide"
      onRequestClose={closeExamSheet}
    >
      <TouchableWithoutFeedback onPress={closeExamSheet}>
        <View style={styles.examSheetOverlay}>
          <TouchableWithoutFeedback>
            <View style={[styles.examSheet, { paddingBottom: insets.bottom + 16 }]}>
              <View style={styles.examSheetHandle} />
              <Text style={styles.examSheetTitle}>
                {showYearSelection ? 'Select Year' : 'Select Exam Type'}
              </Text>

              <ScrollView style={styles.examSheetScroll} showsVerticalScrollIndicator={false}>
                {showYearSelection ? (
                  <>
                    <TouchableOpacity
                      style={styles.examBackRow}
                      onPress={handleBackToExams}
                      accessibilityRole="button"
                      accessibilityLabel="Back to exam list"
                    >
                      <Ionicons name="chevron-back" size={18} color={Colors.primary} />
                      <Text style={styles.examBackText}>Back to exams</Text>
                    </TouchableOpacity>
                    {EXAM_YEARS.map((year) => (
                      <TouchableOpacity
                        key={year}
                        style={styles.examOptionCard}
                        onPress={() => handleSelectYear(String(year))}
                        accessibilityRole="button"
                        accessibilityLabel={`${year} exam`}
                      >
                        <Text style={styles.examOptionName}>{year}</Text>
                        <Ionicons name="chevron-forward" size={18} color={Colors.text.tertiary} />
                      </TouchableOpacity>
                    ))}
                  </>
                ) : (
                  exams.map((exam) => (
                    <TouchableOpacity
                      key={exam.id}
                      style={styles.examOptionCard}
                      onPress={() => handleSelectExam(exam.id)}
                      accessibilityRole="button"
                      accessibilityLabel={exam.name}
                      accessibilityHint={`Select ${exam.name} and pick a year`}
                    >
                      <View style={styles.examOptionTextWrap}>
                        <Text style={styles.examOptionName}>{exam.name}</Text>
                        <Text style={styles.examOptionDesc}>{exam.description}</Text>
                      </View>
                      <Ionicons name="chevron-forward" size={18} color={Colors.text.tertiary} />
                    </TouchableOpacity>
                  ))
                )}
              </ScrollView>

              <TouchableOpacity
                style={styles.examCancelButton}
                onPress={closeExamSheet}
                accessibilityRole="button"
                accessibilityLabel="Cancel exam selection"
              >
                <Text style={styles.examCancelText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );

  // Render Leaderboard Modal
  const renderLeaderboardModal = () => {
    if (!showLeaderboard) return null;

    return (
      <Modal
        visible={showLeaderboard}
        transparent={true}
        animationType="slide"
        onRequestClose={() => {
          setShowLeaderboard(false);
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={styles.modalBackdrop}
            onPress={() => {
              setShowLeaderboard(false);
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            }}
            activeOpacity={1}
          />
          <View style={[styles.bottomSheet, { paddingBottom: insets.bottom }]}>
              <View style={styles.bottomSheetHandle} />
              <View style={styles.bottomSheetHeader}>
                <View style={{ width: 40 }} />
                <Text style={styles.bottomSheetTitle}>My Codes</Text>
                <TouchableOpacity
                  style={styles.closeSheetButton}
                  onPress={() => {
                    setShowLeaderboard(false);
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  }}
                >
                  <Ionicons name="close" size={24} color={Colors.text.primary} />
                </TouchableOpacity>
              </View>
              <ScrollView style={styles.bottomSheetContent} showsVerticalScrollIndicator={false}>
                {isLoadingSessions ? (
                  <View style={styles.loadingState}>
                    <ActivityIndicator size="large" color={Colors.primary} />
                    <Text style={styles.loadingText}>Loading your quizzes...</Text>
                  </View>
                ) : createdQuizzes.length === 0 ? (
                  <View style={styles.emptyState}>
                    <Ionicons name="document-text" size={48} color={Colors.text.tertiary} />
                    <Text style={styles.emptyText}>No codes created yet</Text>
                    <Text style={styles.emptySubtext}>Create a quiz to see your codes here</Text>
                  </View>
                ) : (
                  <View style={styles.codesList}>
                    {createdQuizzes.map((quiz, index) => (
                      <TouchableOpacity
                        key={quiz.sessionCode}
                        style={styles.codeCardItem}
                        onPress={() => handleViewLeaderboard(quiz)}
                        activeOpacity={0.7}
                      >
                        <View style={styles.codeItemHeader}>
                          <View style={styles.codeInfo}>
                            <Text style={styles.codeLabel}>Code:</Text>
                            <Text style={styles.codeValue}>{quiz.sessionCode}</Text>
                          </View>
                          <View style={styles.codeMeta}>
                            <Text style={styles.codeTopic}>{quiz.title}</Text>
                            <Text style={styles.codeDate}>
                              {new Date(quiz.createdAt).toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric'
                              })}
                            </Text>
                          </View>
                          <View style={styles.codeStatus}>
                            <View style={[
                              styles.statusIndicator,
                              { backgroundColor: quiz.isActive ? Colors.secondary : Colors.text.tertiary }
                            ]} />
                            <Text style={[
                              styles.statusText,
                              { color: quiz.isActive ? Colors.secondary : Colors.text.tertiary }
                            ]}>
                              {quiz.isActive ? 'Active' : 'Closed'}
                            </Text>
                          </View>
                        </View>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </ScrollView>
            </View>
        </View>
      </Modal>
    );
  };

  // Render Quiz Leaderboard Modal (for a specific code)
  const renderQuizLeaderboardModal = () => {
    if (!selectedQuizForLeaderboard) return null;

    return (
      <Modal
        visible={!!selectedQuizForLeaderboard}
        transparent={true}
        animationType="slide"
        onRequestClose={() => {
          setSelectedQuizForLeaderboard(null);
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={styles.modalBackdrop}
            onPress={() => {
              setSelectedQuizForLeaderboard(null);
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            }}
            activeOpacity={1}
          />
          <TouchableWithoutFeedback onPress={() => {}}>
            <View style={[styles.quizLeaderboardSheet, { paddingBottom: insets.bottom }]}>
              <View style={styles.bottomSheetHandle} />
              <View style={styles.leaderboardHeader}>
                <View style={styles.quizCodeBadge}>
                  <Text style={styles.quizCodeText}>{selectedQuizForLeaderboard.sessionCode}</Text>
                </View>
                <TouchableOpacity
                  style={styles.closeSheetButton}
                  onPress={() => {
                    setSelectedQuizForLeaderboard(null);
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  }}
                >
                  <Ionicons name="close" size={24} color={Colors.text.primary} />
                </TouchableOpacity>
              </View>

              <Text style={styles.quizTopic}>{selectedQuizForLeaderboard.topic}</Text>

              <View style={styles.leaderboardList}>
                {selectedQuizForLeaderboard.participants && selectedQuizForLeaderboard.participants.length > 0 ? (
                  <>
                    <View style={styles.leaderboardHeader}>
                      <Text style={styles.leaderboardRank}>#</Text>
                      <Text style={styles.leaderboardName}>Participant</Text>
                      <Text style={styles.leaderboardScore}>Score</Text>
                    </View>
                    {selectedQuizForLeaderboard.participants
                      .sort((a: any, b: any) => b.score - a.score)
                      .map((participant: any, index: number) => (
                        <View key={index} style={styles.leaderboardItem}>
                          <View style={styles.rankBadge}>
                            <Text style={styles.rankText}>{index + 1}</Text>
                          </View>
                          <Text style={styles.participantName}>{participant.name}</Text>
                          <Text style={styles.participantScore}>
                            {participant.score}/{participant.total}
                          </Text>
                        </View>
                      ))}
                  </>
                ) : (
                  <View style={styles.noParticipants}>
                    <Ionicons name="people" size={48} color={Colors.text.tertiary} />
                    <Text style={styles.noParticipantsText}>No participants yet</Text>
                    <Text style={styles.noParticipantsSubtext}>
                      Share the code to invite players!
                    </Text>
                  </View>
                )}
              </View>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </Modal>
    );
  };

  // Mode selection
  if (!mode) {
    return (
      <>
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
            <View style={styles.hero}>
              <View style={styles.headerActions}>
                <TouchableOpacity
                  style={styles.headerButton}
                  onPress={() => {
                    try {
                      router.back();
                    } catch (error) {
                      console.error('Navigation error:', error);
                      router.replace('/dashboard');
                    }
                  }}
                  activeOpacity={0.6}
                >
                  <Ionicons name="close" size={24} color={Colors.text.primary} />
                </TouchableOpacity>
                {isPro ? (
                  // Pro user: show their status, never nag them to upgrade
                  // (BUG-022 parity with the dashboard header).
                  <View style={styles.proBadge} testID="quiz-group-pro-badge">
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
              <Text style={styles.heroTitle}>Group Quiz</Text>
              <Text style={styles.heroSubtitle}>
                Compete with friends in real-time quizzes
              </Text>
            </View>

            <View style={styles.cardsContainer}>
              <TouchableOpacity
                style={styles.modeCard}
                onPress={() => {
                  setMode('join');
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                }}
                activeOpacity={0.7}
              >
                <View style={styles.cardIcon}>
                  <Ionicons name="people" size={48} color={Colors.primary} />
                </View>
                <Text style={styles.modeTitle}>Join Quiz</Text>
                <Text style={styles.modeDescription}>
                  Enter a code to join a friend&apos;s live quiz
                </Text>
                <Ionicons name="arrow-forward" size={20} color={Colors.primary} />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.modeCard}
                onPress={() => {
                  setMode('create');
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                }}
                activeOpacity={0.7}
              >
                <View style={styles.cardIcon}>
                  <Ionicons name="radio-button-on" size={48} color={Colors.primary} />
                </View>
                <Text style={styles.modeTitle}>Create Live Quiz</Text>
                <Text style={styles.modeDescription}>
                  Start a quiz and share code with friends
                </Text>
                <Ionicons name="arrow-forward" size={20} color={Colors.primary} />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.myCodesCard}
              onPress={handleViewCodes}
              activeOpacity={0.7}
            >
              <View style={styles.myCodesIcon}>
                <Ionicons name="list" size={24} color={Colors.primary} />
              </View>
              <Text style={styles.myCodesTitle}>My Codes</Text>
              <Text style={styles.myCodesDescription}>
                View your past created quiz codes
              </Text>
              <Ionicons name="arrow-forward" size={20} color={Colors.primary} />
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
        {renderExamSheet()}
        {renderLeaderboardModal()}
        {renderQuizLeaderboardModal()}
      </>
    );
  }

  // Join Quiz Mode
  if (mode === 'join') {
    return (
      <>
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
            <View style={styles.header}>
              <TouchableOpacity
                style={styles.backButton}
                onPress={() => {
                  setMode(null);
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                }}
                activeOpacity={0.6}
              >
                <Ionicons name="chevron-back" size={24} color={Colors.text.primary} />
              </TouchableOpacity>
              <Text style={styles.headerTitle}>Join Quiz</Text>
              <View style={{ width: 40 }} />
            </View>

            <View style={styles.codeCard}>
              <View style={styles.codeHeader}>
                <View style={[styles.liveIndicator, { backgroundColor: Colors.secondary }]}>
                  <View style={styles.pulseDot} />
                </View>
                <Text style={styles.liveText}>Live Quiz</Text>
              </View>
              <Text style={styles.codeDescription}>
                Enter 6-digit code shared by your friend
              </Text>
            </View>

            <View style={styles.codeInputWrapper}>
              <InputWrapper
                isValid={joinCodeValidation.isValid && !joinCodeValidation.error}
                error={joinCodeValidation.error}
                warning={joinCodeValidation.warning}
                isFocused={isJoinCodeFocused}
              >
                <TextInput
                  style={styles.codeInput}
                  placeholder="Enter code"
                  placeholderTextColor={Colors.text.tertiary}
                  value={joinCode}
                  onChangeText={handleJoinCodeChange}
                  onFocus={() => setIsJoinCodeFocused(true)}
                  onBlur={handleJoinCodeBlur}
                  autoCapitalize="characters"
                  maxLength={6}
                  textAlign="center"
                  autoFocus
                  accessible={true}
                  accessibilityLabel="Quiz code input"
                  accessibilityState={{ invalid: !joinCodeValidation.isValid }}
                />
              </InputWrapper>
              <ValidationFeedback
                isValid={joinCodeValidation.isValid}
                error={joinCodeValidation.error}
                warning={joinCodeValidation.warning}
                testID="join-code-validation"
              />
            </View>

            <AppButton
              title="Join Now"
              onPress={handleJoinQuiz}
              disabled={!joinCodeValidation.isValid || !!joinCodeValidation.error || isJoining}
              loading={isJoining}
              accessibilityLabel="Join quiz button"
            />

            <View style={styles.infoCard}>
              <Ionicons name="information-circle" size={20} color={Colors.text.secondary} />
              <Text style={styles.infoText}>
                Make sure you have the correct code. Codes are case-insensitive.
              </Text>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
        {renderExamSheet()}
        {renderLeaderboardModal()}
        {renderQuizLeaderboardModal()}
      </>
    );
  }

  // Create Live Quiz Mode
  if (mode === 'create') {
    return (
      <>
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
            <View style={styles.header}>
              <TouchableOpacity
                style={styles.backButton}
                onPress={() => {
                  setMode(null);
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                }}
                activeOpacity={0.6}
              >
                <Ionicons name="chevron-back" size={24} color={Colors.text.primary} />
              </TouchableOpacity>
              <Text style={styles.headerTitle}>Create Live Quiz</Text>
              <View style={{ width: 40 }} />
            </View>

            <View style={styles.inputSection}>
              <Text style={styles.inputLabel}>
                Topic
                {createTopicValidation.isDirty && <ValidationIcon isValid={createTopicValidation.isValid} error={createTopicValidation.error} warning={createTopicValidation.warning} size={16} />}
              </Text>
              <InputWrapper
                isValid={createTopicValidation.isValid && !createTopicValidation.error}
                error={createTopicValidation.error}
                warning={createTopicValidation.warning}
                isFocused={isCreateTopicFocused}
              >
                <View style={styles.inputWrapper}>
                  <Ionicons name="search" size={20} color={Colors.text.tertiary} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder="Enter a topic..."
                    placeholderTextColor={Colors.text.tertiary}
                    value={createTopic}
                    onChangeText={handleCreateTopicChange}
                    onFocus={() => setIsCreateTopicFocused(true)}
                    onBlur={handleCreateTopicBlur}
                    autoCapitalize="words"
                    maxLength={200}
                    accessible={true}
                    accessibilityLabel="Quiz topic input"
                    accessibilityState={{ invalid: !createTopicValidation.isValid }}
                  />
                  {createTopic.length > 0 && (
                    <TouchableOpacity
                      style={styles.clearButton}
                      onPress={() => {
                        setCreateTopic('');
                        setCreateTopicValidation(createValidationState());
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
                isValid={createTopicValidation.isValid}
                error={createTopicValidation.error}
                warning={createTopicValidation.warning}
                testID="create-topic-validation"
              />
            </View>

            <View style={styles.questionCountSection}>
              <Text style={styles.questionCountLabel}>
                Number of Questions
                {questionCountValidation.isDirty && <ValidationIcon isValid={questionCountValidation.isValid} error={questionCountValidation.error} warning={questionCountValidation.warning} size={16} />}
              </Text>
              <View style={styles.counterWrapper}>
                <TouchableOpacity
                  style={styles.counterButton}
                  onPress={() => {
                    const count = parseInt(questionCount) || 10;
                    if (count > 1) {
                      setQuestionCount((count - 10).toString());
                      const validation = validateQuestionCount((count - 10).toString());
                      setQuestionCountValidation(updateValidationState(questionCountValidation, validation, true));
                    }
                  }}
                  activeOpacity={0.7}
                  accessibilityLabel="Decrease question count"
                >
                  <Ionicons name="remove" size={20} color={Colors.primary} />
                </TouchableOpacity>
                <TextInput
                  style={[
                    styles.counterInput,
                    !questionCountValidation.isValid && styles.counterInputInvalid,
                  ]}
                  value={questionCount}
                  onChangeText={handleQuestionCountChange}
                  onFocus={() => setIsQuestionCountFocused(true)}
                  onBlur={handleQuestionCountBlur}
                  keyboardType="number-pad"
                  maxLength={3}
                  accessible={true}
                  accessibilityLabel="Question count input"
                  accessibilityState={{ invalid: !questionCountValidation.isValid }}
                />
                <TouchableOpacity
                  style={styles.counterButton}
                  onPress={() => {
                    const count = parseInt(questionCount) || 10;
                    if (count < 100) {
                      setQuestionCount((count + 10).toString());
                      const validation = validateQuestionCount((count + 10).toString());
                      setQuestionCountValidation(updateValidationState(questionCountValidation, validation, true));
                    }
                  }}
                  activeOpacity={0.7}
                  accessibilityLabel="Increase question count"
                >
                  <Ionicons name="add" size={20} color={Colors.primary} />
                </TouchableOpacity>
              </View>
              <Text style={styles.counterHint}>Range: 1-100 questions</Text>
              <ValidationFeedback
                isValid={questionCountValidation.isValid}
                error={questionCountValidation.error}
                warning={questionCountValidation.warning}
                testID="question-count-validation"
              />
            </View>

            <View style={styles.quickOptions}>
              <Text style={styles.sectionTitle}>Or Choose From</Text>
              <View style={styles.optionsGrid}>
                <TouchableOpacity
                  style={styles.optionCard}
                  onPress={() => {
                    setShowExamSheet(true);
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  }}
                  activeOpacity={0.7}
                >
                  <View style={[styles.optionIcon, { backgroundColor: Colors.primary + '15' }]}>
                    <Ionicons name="document-text" size={28} color={Colors.primary} />
                  </View>
                  <Text style={styles.optionTitle}>Exam Prep</Text>
                  <Text style={styles.optionDescription}>Select from available exams</Text>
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
                  <Text style={styles.optionDescription}>Upload PDF material</Text>
                </TouchableOpacity>
              </View>
            </View>

            {selectedFile && (
              <View style={styles.selectedFileArea}>
                <View style={styles.fileIconContainer}>
                  <Ionicons name="document" size={32} color={Colors.primary} />
                </View>
                <View style={styles.fileInfo}>
                  <Text style={styles.fileName}>{selectedFile.name}</Text>
                  <Text style={styles.fileSize}>
                    {selectedFile.size ? `${(selectedFile.size / 1024 / 1024).toFixed(2)} MB` : 'Unknown size'}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.removeFileButton}
                  onPress={() => {
                    setSelectedFile(null);
                    setCreateTopic('');
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  }}
                  activeOpacity={0.7}
                >
                  <Ionicons name="trash" size={20} color={Colors.text.tertiary} />
                </TouchableOpacity>
              </View>
            )}

            

            <AppButton
              title="Create Live Quiz"
              onPress={handleCreateLiveQuiz}
              disabled={(!createTopic.trim() || !createTopicValidation.isValid || !questionCountValidation.isValid) && !selectedExam && !selectedFile || isCreating}
              loading={isCreating}
              accessibilityLabel="Create live quiz button"
            />

            {!generatedCode ? (
              <View style={styles.createForm}>
                <Text style={styles.createFormTitle}>Create Your Live Quiz</Text>
                <Text style={styles.createFormDescription}>
                  Choose a topic, upload a PDF, or select an exam to get started
                </Text>
              </View>
            ) : (
              <View style={styles.codeDisplayCard}>
                <View style={styles.codeDisplayHeader}>
                  <View style={[styles.liveIndicator, { backgroundColor: Colors.secondary }]}>
                    <View style={styles.pulseDot} />
                  </View>
                  <Text style={styles.liveText}>Quiz Created!</Text>
                </View>

                <Text style={styles.codeDisplayDescription}>
                  Share this code with friends to start quiz
                </Text>

                <TouchableOpacity
                  style={styles.generatedCodeTouchable}
                  onPress={handleCopyCode}
                  activeOpacity={0.7}
                >
                  <Text style={styles.generatedCode}>{generatedCode}</Text>
                </TouchableOpacity>

                {codeCopied && (
                  <View style={styles.copiedFeedback}>
                    <Ionicons name="checkmark-circle" size={20} color={Colors.secondary} />
                    <Text style={styles.copiedFeedbackText}>Code copied!</Text>
                  </View>
                )}

                <View style={styles.joinQr}>
                  <QrCode value={liveJoinUrl(generatedCode)} size={168} testID="live-join-qr" />
                </View>
                <Text style={styles.joinQrCaption}>
                  {allowGuests
                    ? 'Scan or open the link to join. No app or account needed.'
                    : 'Scan or open the link, then sign in to join.'}
                </Text>
                <TouchableOpacity onPress={handleCopyLink} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel="Copy join link">
                  <Text style={styles.joinQrLink} testID="live-join-link">
                    {linkCopied ? 'Link copied' : liveJoinUrl(generatedCode).replace('https://', '')}
                  </Text>
                </TouchableOpacity>

                <View style={styles.guestRow}>
                  <View style={styles.guestRowText}>
                    <Text style={styles.guestRowTitle}>{allowGuests ? 'Allow guests' : 'Accounts only'}</Text>
                    <Text style={styles.guestRowBody}>
                      {allowGuests
                        ? 'Anyone with the link can play with a nickname.'
                        : 'Players must sign in to Learnrithm to join.'}
                    </Text>
                  </View>
                  <Switch
                    value={allowGuests}
                    onValueChange={handleToggleGuests}
                    disabled={savingGuests}
                    trackColor={{ true: Colors.primary, false: Colors.ui.border }}
                    accessibilityLabel="Allow guests"
                    testID="live-allow-guests"
                  />
                </View>

                <Text style={styles.codeHint}>
                  Waiting for players to join...
                </Text>

                <View style={styles.actionButtons}>
                  <AppButton
                    title="Start Quiz"
                    onPress={() => {
                      router.push(`/quiz/${generatedCode}?mode=group&live=true`);
                    }}
                  />
                </View>

                <View style={styles.secondaryActions}>
                  <TouchableOpacity
                    style={styles.secondaryButton}
                    onPress={handleShareCode}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="share" size={18} color={Colors.primary} />
                    <Text style={styles.secondaryButtonText}>Share</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.secondaryButton}
                    onPress={handleCopyCode}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="copy" size={18} color={Colors.primary} />
                    <Text style={styles.secondaryButtonText}>Copy</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.secondaryButton}
                    onPress={handleViewCodes}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="list" size={18} color={Colors.primary} />
                    <Text style={styles.secondaryButtonText}>My Codes</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.tertiaryButton}
                    onPress={() => {
                      setGeneratedCode('');
                      setCreateTopic('');
                      setSelectedExam(null);
                      setSelectedYear(null);
                      setSelectedFile(null);
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    }}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.tertiaryButtonText}>Create New</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
        {renderExamSheet()}
        {renderLeaderboardModal()}
        {renderQuizLeaderboardModal()}
      </>
    );
  }

  return null;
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
    fontSize: 18,
    color: Colors.text.secondary,
    lineHeight: 24,
  },
  cardsContainer: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginBottom: Spacing.xl,
  },
  modeCard: {
    flex: 1,
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    borderWidth: 2,
    borderColor: Colors.ui.border,
    ...Shadows.medium,
  },
  myCodesCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary + '08',
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: Colors.primary,
  },
  myCodesIcon: {
    width: 56,
    height: 56,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.primary + '15',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  myCodesTitle: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 18,
    color: Colors.text.primary,
    flex: 1,
  },
  myCodesDescription: {
    fontFamily: 'Syne_400Regular',
    fontSize: 13,
    color: Colors.text.secondary,
    flex: 2,
  },
  cardIcon: {
    width: 72,
    height: 72,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.primary + '10',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeTitle: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 22,
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  modeDescription: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    lineHeight: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.background.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 24,
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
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
  selectedFileArea: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary + '08',
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.xl,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  fileIconContainer: {
    width: 56,
    height: 56,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.primary + '10',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  fileName: {
    fontFamily: 'Syne_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
    fontWeight: '600',
  },
  fileSize: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    marginTop: Spacing.xs,
  },
  removeFileButton: {
    padding: Spacing.sm,
  },

  // ─── Exam Prep sheet ──────────────────────────────────────────────────────
  examSheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(10, 9, 16, 0.5)',
    justifyContent: 'flex-end',
  },
  examSheet: {
    backgroundColor: Colors.background.secondary,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    maxHeight: '75%',
  },
  examSheetHandle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 999,
    backgroundColor: Colors.ui.divider,
    marginBottom: Spacing.md,
  },
  examSheetTitle: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 18,
    fontWeight: '700',
    color: Colors.text.primary,
    marginBottom: Spacing.md,
  },
  examSheetScroll: {
    width: '100%',
  },
  examBackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: Spacing.sm,
  },
  examBackText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.primary,
  },
  examOptionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    paddingVertical: 14,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.background.primary,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: Colors.ui.border,
    marginBottom: Spacing.sm,
  },
  examOptionTextWrap: {
    flex: 1,
  },
  examOptionName: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text.primary,
  },
  examOptionDesc: {
    fontFamily: 'Syne_400Regular',
    fontSize: 12,
    color: Colors.text.secondary,
    marginTop: 2,
  },
  examCancelButton: {
    marginTop: Spacing.sm,
    paddingVertical: 12,
    alignItems: 'center',
  },
  examCancelText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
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
    fontSize: 16,
    color: Colors.text.primary,
    fontWeight: '600',
    marginBottom: Spacing.xs,
  },
  optionDescription: {
    fontFamily: 'Syne_400Regular',
    fontSize: 13,
    color: Colors.text.secondary,
    lineHeight: 18,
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
  // Compact centered stepper — the old layout nested a validation wrapper
  // inside the bordered row (double borders + a stretched input that read
  // as a tiny number floating in dead space).
  counterWrapper: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background.secondary,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: Colors.ui.border,
  },
  counterButton: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.background.primary,
  },
  counterInput: {
    width: 84,
    height: 48,
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 22,
    color: Colors.text.primary,
    textAlign: 'center',
    backgroundColor: Colors.background.secondary,
  },
  counterInputInvalid: {
    color: Colors.error,
  },
  counterHint: {
    fontFamily: 'Syne_400Regular',
    fontSize: 12,
    color: Colors.text.tertiary,
    textAlign: 'center',
    marginTop: Spacing.sm,
  },
  createForm: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    marginBottom: Spacing.lg,
  },
  createFormTitle: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 28,
    color: Colors.text.primary,
    textAlign: 'center',
    marginBottom: Spacing.md,
  },
  createFormDescription: {
    fontFamily: 'Syne_400Regular',
    fontSize: 16,
    color: Colors.text.secondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  codeCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    ...Shadows.large,
  },
  codeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  liveIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.secondary,
    borderRadius: BorderRadius.pill,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    gap: Spacing.sm,
  },
  pulseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
  },
  liveText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  codeDescription: {
    fontFamily: 'Syne_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
    textAlign: 'center',
    marginBottom: Spacing.lg,
  },
  codeInputWrapper: {
    marginBottom: Spacing.xl,
  },
  codeInput: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 28,
    color: Colors.text.primary,
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    borderWidth: 2,
    borderColor: Colors.ui.border,
    textAlign: 'center',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    letterSpacing: 8,
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary + '08',
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: Colors.primary,
  },
  infoText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.primary,
    marginLeft: Spacing.sm,
    flex: 1,
  },
  actionButtons: {
    marginBottom: Spacing.md,
  },
  secondaryActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.background.primary,
    borderRadius: BorderRadius.pill,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.ui.border,
    gap: Spacing.xs,
    flex: 1,
    minWidth: 100,
  },
  secondaryButtonText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.primary,
    fontWeight: '600',
  },
  tertiaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary + '10',
    borderRadius: BorderRadius.pill,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.primary,
    flex: 1,
    minWidth: 100,
  },
  tertiaryButtonText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.primary,
    fontWeight: '600',
  },
  codeDisplayCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    ...Shadows.large,
  },
  codeDisplayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  codeDisplayDescription: {
    fontFamily: 'Syne_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
    textAlign: 'center',
    marginBottom: Spacing.lg,
  },
  generatedCodeTouchable: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  generatedCode: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 36,
    color: Colors.primary,
    textAlign: 'center',
    letterSpacing: 4,
  },
  joinQr: {
    alignSelf: 'center',
    padding: Spacing.sm,
    backgroundColor: '#FFFFFF',
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.ui.border,
    marginTop: Spacing.md,
  },
  joinQrCaption: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginTop: Spacing.sm,
  },
  joinQrLink: {
    fontFamily: 'Syne_400Regular',
    fontSize: 13,
    color: Colors.primary,
    textAlign: 'center',
    marginTop: 2,
    marginBottom: Spacing.md,
  },
  guestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.ui.border,
    backgroundColor: Colors.background.secondary,
    marginBottom: Spacing.md,
  },
  guestRowText: {
    flex: 1,
  },
  guestRowTitle: {
    fontFamily: 'Syne_700Bold',
    fontSize: 15,
    color: Colors.text.primary,
  },
  guestRowBody: {
    fontFamily: 'Syne_400Regular',
    fontSize: 13,
    color: Colors.text.secondary,
    marginTop: 2,
  },
  codeHint: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginBottom: Spacing.xl,
  },
  copiedFeedback: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.secondary + '15',
    borderRadius: BorderRadius.pill,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    gap: Spacing.xs,
    marginBottom: Spacing.md,
  },
  copiedFeedbackText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.secondary,
    fontWeight: '600',
  },
  bottomSheet: {
    backgroundColor: Colors.background.secondary,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: Spacing.md,
    width: '100%',
  },
  modalOverlay: {
    flex: 1,
  },
  modalContainer: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'transparent',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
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
  closeSheetButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.background.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomSheetTitle: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 24,
    color: Colors.text.primary,
  },
  bottomSheetContent: {
    paddingHorizontal: Spacing.lg,
  },
  emptyState: {
    alignItems: 'center',
    padding: Spacing.xl * 2,
  },
  emptyText: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 20,
    color: Colors.text.tertiary,
    marginTop: Spacing.md,
  },
  emptySubtext: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    marginTop: Spacing.sm,
  },
  loadingState: {
    padding: Spacing.xl,
    alignItems: 'center',
  },
  loadingText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    marginTop: Spacing.md,
  },
  codeStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.xs,
    gap: Spacing.xs,
  },
  statusIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 12,
    fontWeight: '600',
  },
  codesList: {
    gap: Spacing.sm,
  },
  codeCardItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background.primary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: Colors.ui.border,
  },
  codeItemHeader: {
    flex: 1,
    flexDirection: 'column',
    marginRight: Spacing.md,
  },
  codeInfo: {
    alignItems: 'center',
    marginRight: Spacing.sm,
  },
  codeLabel: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    fontWeight: '600',
  },
  codeValue: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 24,
    color: Colors.primary,
    fontWeight: '700',
  },
  codeMeta: {
    alignItems: 'flex-start',
  },
  codeTopic: {
    fontFamily: 'Syne_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
    fontWeight: '600',
  },
  codeDate: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
  },
  quizLeaderboardSheet: {
    backgroundColor: Colors.background.secondary,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: Spacing.md,
    width: '100%',
  },
  quizCodeBadge: {
    backgroundColor: Colors.primary + '15',
    borderRadius: BorderRadius.pill,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  quizCodeText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 16,
    color: Colors.primary,
    fontWeight: '600',
  },
  quizTopic: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 20,
    color: Colors.text.primary,
    marginTop: Spacing.lg,
    marginBottom: Spacing.md,
  },
  leaderboardList: {
    gap: Spacing.sm,
  },
  leaderboardHeader: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
  },
  leaderboardRank: {
    width: 30,
    alignItems: 'center',
  },
  rankText: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 14,
    color: Colors.text.secondary,
    fontWeight: '700',
  },
  leaderboardName: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    fontWeight: '600',
    flex: 1,
    marginLeft: Spacing.md,
  },
  leaderboardScore: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.primary,
    fontWeight: '700',
    width: 60,
    textAlign: 'center',
  },
  leaderboardItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.background.primary,
    borderRadius: BorderRadius.md,
  },
  rankBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  participantName: {
    fontFamily: 'Syne_400Regular',
    fontSize: 15,
    color: Colors.text.primary,
    flex: 1,
  },
  participantScore: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 18,
    color: Colors.primary,
    fontWeight: '700',
  },
  noParticipants: {
    alignItems: 'center',
    padding: Spacing.xl * 2,
  },
  noParticipantsText: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 18,
    color: Colors.text.tertiary,
    marginBottom: Spacing.sm,
  },
  noParticipantsSubtext: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
  },
  fileInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
