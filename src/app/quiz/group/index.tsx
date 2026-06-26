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
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Spacing, Colors, BorderRadius, Shadows } from '@/styles/theme';
import * as Haptics from 'expo-haptics';
import GamificationDisplay from '@/components/GamificationDisplay';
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

const { width: SCREEN_WIDTH } = { width: 393, height: 852 } as { width: number, height: number };

export default function GroupQuiz() {
  const router = useRouter();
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
      // Generate quiz questions using AI first
      const quizResponse = await quizApi.generateQuiz({
        topic: createTopic,
        numberOfQuestions: parseInt(questionCount) || 10,
        difficulty: 'medium',
        educationLevel: 'intermediate',
        language: 'english',
        subtopics: []
      });

      const generatedQuestions = quizResponse.questions || [];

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

  const handleShareCode = async () => {
    if (!generatedCode) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const joinLink = `https://app.learnrithm.com/quiz/join/${generatedCode}`;
      const message = `Join my live quiz! Code: ${generatedCode}\n${joinLink}`;
      await Share.share({ message });

      setCodeCopied(true);
      setTimeout(() => setCodeCopied(false), 2000);
    } catch (error) {
      console.error('Error sharing:', error);
    }
  };

  const handlePDFUpload = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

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
            <GamificationDisplay />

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
            <GamificationDisplay />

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

            <TouchableOpacity
              style={[styles.joinButton, (!joinCodeValidation.isValid || joinCodeValidation.error) && styles.joinButtonDisabled]}
              onPress={handleJoinQuiz}
              disabled={!joinCodeValidation.isValid || joinCodeValidation.error || isJoining}
              activeOpacity={0.8}
              accessibilityLabel="Join quiz button"
              accessibilityState={{ disabled: !joinCodeValidation.isValid || joinCodeValidation.error || isJoining }}
            >
              {isJoining ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="play" size={20} color="#FFFFFF" />
                  <Text style={styles.joinButtonText}>Join Now</Text>
                </>
              )}
            </TouchableOpacity>

            <View style={styles.infoCard}>
              <Ionicons name="information-circle" size={20} color={Colors.text.secondary} />
              <Text style={styles.infoText}>
                Make sure you have the correct code. Codes are case-insensitive.
              </Text>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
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
            <GamificationDisplay />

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
                <InputWrapper
                  isValid={questionCountValidation.isValid && !questionCountValidation.error}
                  error={questionCountValidation.error}
                  warning={questionCountValidation.warning}
                  isFocused={isQuestionCountFocused}
                  contentStyle={styles.counterInputWrapper}
                >
                  <TextInput
                    style={styles.counterInput}
                    value={questionCount}
                    onChangeText={handleQuestionCountChange}
                    onFocus={() => setIsQuestionCountFocused(true)}
                    onBlur={handleQuestionCountBlur}
                    keyboardType="number-pad"
                    maxLength={3}
                    textAlign="center"
                    accessible={true}
                    accessibilityLabel="Question count input"
                    accessibilityState={{ invalid: !questionCountValidation.isValid }}
                  />
                </InputWrapper>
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

            <TouchableOpacity
              style={[
                styles.createButton,
                ((!createTopic.trim() || !createTopicValidation.isValid || !questionCountValidation.isValid) && !selectedExam && !selectedFile) && styles.createButtonDisabled
              ]}
              onPress={handleCreateLiveQuiz}
              disabled={(!createTopic.trim() || !createTopicValidation.isValid || !questionCountValidation.isValid) && !selectedExam && !selectedFile || isCreating}
              activeOpacity={0.8}
              accessibilityLabel="Create live quiz button"
              accessibilityState={{ disabled: ((!createTopic.trim() || !createTopicValidation.isValid || !questionCountValidation.isValid) && !selectedExam && !selectedFile) || isCreating }}
            >
              {isCreating ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="radio-button-on" size={20} color="#FFFFFF" />
                  <Text style={styles.createButtonText}>Create Live Quiz</Text>
                </>
              )}
            </TouchableOpacity>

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

                <Text style={styles.codeHint}>
                  Waiting for players to join...
                </Text>

                <View style={styles.actionButtons}>
                  <TouchableOpacity
                    style={styles.primaryActionButton}
                    onPress={() => {
                      router.push(`/quiz/${generatedCode}?mode=group&live=true`);
                    }}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="play" size={20} color="#FFFFFF" />
                    <Text style={styles.primaryActionText}>Start Quiz</Text>
                  </TouchableOpacity>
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
    fontFamily: 'DMSans_400Regular',
    fontSize: 11,
    color: '#D97706',
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  heroTitle: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 32,
    color: Colors.text.primary,
    lineHeight: 40,
    marginBottom: Spacing.sm,
  },
  heroSubtitle: {
    fontFamily: 'DMSans_400Regular',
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
    borderWidth: 1,
    borderColor: Colors.primary,
    ...Shadows.small,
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
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 18,
    color: Colors.text.primary,
    flex: 1,
  },
  myCodesDescription: {
    fontFamily: 'DMSans_400Regular',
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
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 22,
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  modeDescription: {
    fontFamily: 'DMSans_400Regular',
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
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 24,
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  inputSection: {
    marginBottom: Spacing.xl,
  },
  inputLabel: {
    fontFamily: 'DMSans_400Regular',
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
    fontFamily: 'DMSans_400Regular',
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
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
    fontWeight: '600',
  },
  fileSize: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    marginTop: Spacing.xs,
  },
  removeFileButton: {
    padding: Spacing.sm,
  },
  quickOptions: {
    marginBottom: Spacing.xl,
  },
  sectionTitle: {
    fontFamily: 'PlayfairDisplay_700Bold',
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
    borderWidth: 1,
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
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
    fontWeight: '600',
    marginBottom: Spacing.xs,
  },
  optionDescription: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: Colors.text.secondary,
    lineHeight: 18,
  },
  questionCountSection: {
    marginBottom: Spacing.xl,
  },
  questionCountLabel: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    fontWeight: '600',
    marginBottom: Spacing.md,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  counterWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: Colors.ui.border,
  },
  counterButton: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.background.primary,
  },
  counterInput: {
    flex: 1,
    height: 56,
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 28,
    color: Colors.text.primary,
    textAlign: 'center',
    backgroundColor: Colors.background.secondary,
  },
  counterInputWrapper: {
    flex: 1,
    height: 56,
  },
  counterHint: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: Colors.text.tertiary,
    textAlign: 'center',
    marginTop: Spacing.sm,
  },
  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.pill,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    gap: Spacing.sm,
    ...Shadows.medium,
  },
  createButtonText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 18,
    color: '#FFFFFF',
    fontWeight: '700',
  },
  createButtonDisabled: {
    opacity: 0.5,
  },
  createForm: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    marginBottom: Spacing.lg,
  },
  createFormTitle: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 28,
    color: Colors.text.primary,
    textAlign: 'center',
    marginBottom: Spacing.md,
  },
  createFormDescription: {
    fontFamily: 'DMSans_400Regular',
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
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  codeDescription: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
    textAlign: 'center',
    marginBottom: Spacing.lg,
  },
  codeInputWrapper: {
    marginBottom: Spacing.xl,
  },
  codeInput: {
    fontFamily: 'PlayfairDisplay_700Bold',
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
  joinButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.pill,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    ...Shadows.medium,
  },
  joinButtonDisabled: {
    opacity: 0.5,
  },
  joinButtonText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 18,
    color: '#FFFFFF',
    fontWeight: '700',
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary + '08',
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  infoText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.primary,
    marginLeft: Spacing.sm,
    flex: 1,
  },
  actionButtons: {
    marginBottom: Spacing.md,
  },
  primaryActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.secondary,
    borderRadius: BorderRadius.pill,
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing.xl,
    gap: Spacing.sm,
    ...Shadows.large,
  },
  primaryActionText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 18,
    color: '#FFFFFF',
    fontWeight: '700',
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
    fontFamily: 'DMSans_400Regular',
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
    fontFamily: 'DMSans_400Regular',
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
    fontFamily: 'DMSans_400Regular',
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
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 36,
    color: Colors.primary,
    textAlign: 'center',
    letterSpacing: 4,
  },
  codeHint: {
    fontFamily: 'DMSans_400Regular',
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
    fontFamily: 'DMSans_400Regular',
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
    fontFamily: 'PlayfairDisplay_700Bold',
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
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 20,
    color: Colors.text.tertiary,
    marginTop: Spacing.md,
  },
  emptySubtext: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    marginTop: Spacing.sm,
  },
  loadingState: {
    padding: Spacing.xl,
    alignItems: 'center',
  },
  loadingText: {
    fontFamily: 'DMSans_400Regular',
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
    fontFamily: 'DMSans_400Regular',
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
    borderWidth: 1,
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
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    fontWeight: '600',
  },
  codeValue: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 24,
    color: Colors.primary,
    fontWeight: '700',
  },
  codeMeta: {
    alignItems: 'flex-start',
  },
  codeTopic: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
    fontWeight: '600',
  },
  codeDate: {
    fontFamily: 'DMSans_400Regular',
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
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.primary,
    fontWeight: '600',
  },
  quizTopic: {
    fontFamily: 'PlayfairDisplay_700Bold',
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
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 14,
    color: Colors.text.secondary,
    fontWeight: '700',
  },
  leaderboardName: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    fontWeight: '600',
    flex: 1,
    marginLeft: Spacing.md,
  },
  leaderboardScore: {
    fontFamily: 'DMSans_400Regular',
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
    fontFamily: 'DMSans_400Regular',
    fontSize: 15,
    color: Colors.text.primary,
    flex: 1,
  },
  participantScore: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 18,
    color: Colors.primary,
    fontWeight: '700',
  },
  noParticipants: {
    alignItems: 'center',
    padding: Spacing.xl * 2,
  },
  noParticipantsText: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 18,
    color: Colors.text.tertiary,
    marginBottom: Spacing.sm,
  },
  noParticipantsSubtext: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
  },
  fileInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
