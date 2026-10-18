/**
 * i18n Configuration for Quiz Multi-Language Support
 * Supports English, French, Spanish, and Arabic with RTL support
 */

import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import * as Localization from 'expo-localization';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Language types
export interface SupportedLanguage {
  code: string;
  name: string;
  nativeName: string;
  isRTL: boolean;
}

// Supported languages configuration
export const SUPPORTED_LANGUAGES: SupportedLanguage[] = [
  {
    code: 'en',
    name: 'English',
    nativeName: 'English',
    isRTL: false,
  },
  {
    code: 'fr',
    name: 'French',
    nativeName: 'Français',
    isRTL: false,
  },
  {
    code: 'es',
    name: 'Spanish',
    nativeName: 'Español',
    isRTL: false,
  },
  {
    code: 'ar',
    name: 'Arabic',
    nativeName: 'العربية',
    isRTL: true,
  },
];

// Translation resources
const translationResources = {
  en: {
    translation: {
      // Screen titles
      screenTitles: {
        quizHome: 'Quiz Time!',
        quizTaking: "Let's Go!",
        quizResults: 'Amazing Work!',
      },

      // Quiz Creation Screen
      quizCreation: {
        welcome: 'Ready to test your knowledge?',
        welcomeSubtitle: 'Choose how you want to practice today',
        topicInputPlaceholder: 'What do you want to learn?',
        topicInputButton: 'Create Quiz on {topic}',
        trending: 'Trending Now',
        examPrep: 'Exam Preparation',
        examPrepSubtitle: 'Get ready for your big test',
        pdfUpload: 'Upload Study Materials',
        pdfUploadSubtitle: 'Turn your notes into quizzes',
        pdfUploadButton: 'Generate Quiz from PDF',
        pdfProcessing: 'Creating your quiz...',
      },

      // Exam Preparation
      examPrep: {
        selectSubject: 'Select Exam',
        selectYear: 'Select Year',
        selectDifficulty: 'Select Difficulty',
        prepareButton: 'Prepare for Exam',
      },

      // Quiz Taking Screen
      quizTaking: {
        question: 'Question {current}/{total}',
        timeRemaining: '{time}s',
        streak: 'Streak: {count}',
        score: '{points} pts',
        skipButton: 'Skip',
        nextButton: 'Next Question',
        finishButton: 'See Results',
        submitButton: 'Submit Answer',
      },

      // Answer Feedback
      feedback: {
        correct: [
          'Nailed it! 🎯',
          "You're crushing it! 💪",
          'Wow, you\'re a natural! ⭐',
          'Incredible work! 🌟',
          'Keep that momentum going! 🚀',
        ],
        incorrect: [
          'Oops! Here\'s what went wrong... 🤔',
          'No worries, let\'s learn from this! 📚',
          'Almost there! Check the explanation below 💡',
          'Good try! Here\'s the breakdown 🧐',
        ],
        encouragement: [
          'Don\'t worry, you\'ve got this!',
          'Every question is practice',
          'Learning in progress...',
          'Growth mindset active!',
          'You\'re doing great!',
        ],
        streak: [
          'You\'re on fire! 🔥 {count} in a row!',
          'Unstoppable! ⚡ {count} streak!',
          'On a roll! 🎲 {count} and counting!',
        ],
        perfect: [
          'PERFECT! 👑',
          'Absolute brilliance! 💎',
          'You\'re on fire! 🔥',
          'Mastered it! 🏆',
        ],
      },

      // Results Screen
      results: {
        title: 'Quiz Complete!',
        score: 'Your Score',
        percentage: '{percent}%',
        pointsEarned: 'You earned {points} points',
        timeTaken: 'Time: {time}',
        maxStreak: 'Best Streak: {count}',
        questionsBreakdown: 'Questions Breakdown',
        correct: '{count} Correct ✅',
        incorrect: '{count} Incorrect ❌',
        skipped: '{count} Skipped ⏭️',
        reviewIncorrect: 'Review Incorrect Answers',
        reviewAll: 'Review All Answers',
        tryAgain: 'Try Again',
        createNew: 'Create New Quiz',
        share: 'Share Results',
        improvements: 'Areas to Improve',
        strengths: 'Your Strengths',
        recommendations: 'Recommended for You',
        keepLearning: 'Keep Learning',
      },

      // Empty States
      emptyStates: {
        noQuizzes: {
          title: 'No quizzes yet!',
          subtitle: 'Create your first quiz to start learning',
        },
        noRecentQuizzes: {
          title: 'No recent quizzes',
          subtitle: 'Complete a quiz to see your progress here',
        },
        noIncorrectAnswers: {
          title: 'Perfect score!',
          subtitle: 'You got everything right. Amazing!',
        },
      },

      // Buttons
      buttons: {
        startQuiz: 'Start Quiz',
        continueQuiz: 'Continue Quiz',
        retakeQuiz: 'Retake Quiz',
        viewResults: 'View Results',
        goBack: 'Go Back',
        close: 'Close',
        gotIt: 'Got It',
        skipExplanation: 'Skip Explanation',
        watchVideo: 'Watch Explanation',
      },

      // Alerts
      alerts: {
        quizComplete: {
          title: 'Quiz Complete!',
          message: 'Great job! View your detailed results.',
        },
        exitQuiz: {
          title: 'Exit Quiz?',
          message: 'Your progress will be saved. You can continue later.',
          confirm: 'Exit',
          cancel: 'Continue',
        },
        timeUp: {
          title: 'Time\'s Up!',
          message: 'Your answers have been submitted.',
        },
      },

      // Progress messages
      progress: {
        firstQuestion: 'Let\'s go! Question 1/10 🚀',
        midQuiz: 'You\'re halfway there! Keep it up! 💪',
        almostDone: 'Almost there! Just {count} more questions',
        lastQuestion: 'Final question! You\'ve got this! 🎯',
      },

      // Video explanations
      videoExplanation: {
        title: 'Explanation',
        skipButton: 'Skip',
      },

      // Loading states
      loading: {
        generatingQuiz: 'Creating your quiz...',
        loadingQuestions: 'Loading questions...',
        submittingAnswers: 'Submitting your answers...',
        savingResults: 'Saving your results...',
      },

      // Error messages
      errors: {
        failedToLoad: 'Failed to load quiz. Please try again.',
        failedToSubmit: 'Failed to submit answers. Please try again.',
        noQuestions: 'No questions available for this quiz.',
        invalidQuiz: 'This quiz is no longer available.',
        // Error Handler Messages
        apiTimeout: 'The request took too long to complete. Please check your internet connection and try again.',
        networkError: 'Network connection issue. Please check your internet connection and try again.',
        quizGenerationFailed: 'Failed to generate quiz for "{topic}". The AI service might be unavailable. Please try again or select a different topic.',
        progressSyncFailed: 'Failed to sync your progress. Don\'t worry - your answers are saved. We\'ll try syncing again automatically.',
        navigationFailed: 'Failed to navigate to the next screen. Please go back and try again.',
        missingQuizData: 'Quiz data not found. This quiz might have been deleted or doesn\'t exist. Please go back and select a different quiz.',
        invalidQuizData: 'This quiz contains invalid data and cannot be displayed. Please contact support.',
        missingSessionCode: 'Session code is required to join a quiz. Please check your invitation link and try again.',
        corruptedQuizData: 'This quiz data appears to be corrupted. Please contact support for assistance.',
        apiServerError: 'Server error occurred. Please try again later.',
        badRequest: 'Invalid request. Please check your input and try again.',
        unauthorized: 'You need to log in again. Your session may have expired.',
        forbidden: 'You don\'t have permission to access this quiz.',
        notFound: 'Quiz not found. It may have been deleted or the link is incorrect.',
        tooManyRequests: 'Too many requests. Please wait a moment and try again.',
        serviceUnavailable: 'Server is temporarily unavailable. Please try again in a few minutes.',
        authenticationRequired: 'Authentication Required',
        connectionIssue: 'Connection Issue',
        generationFailed: 'Generation Failed',
        syncIssue: 'Sync Issue',
        navigationError: 'Navigation Error',
        notFoundError: 'Not Found',
        dataError: 'Data Error',
        serverError: 'Server Error',
        error: 'Error',
        unknownError: 'An unexpected error occurred. Please try again.',
      },

      // Validation Messages
      validation: {
        quizMetadataMissing: 'Quiz metadata is missing',
        requiredFieldMissing: 'Required field \'{field}\' is missing or invalid',
        numberOfQuestionsInvalid: 'numberOfQuestions is missing or invalid',
        numberOfQuestionsRange: 'numberOfQuestions should be between 1 and 100',
        timeLimitInvalid: 'timeLimit must be a positive number',
        fieldMustBeBoolean: 'Field \'{field}\' must be a boolean',
        invalidDifficulty: 'Invalid difficulty level: {difficulty}',
        questionDataMissing: 'Question data is missing',
        questionIdMissing: 'Question ID is missing',
        questionTextMissing: 'Question text is missing or empty',
        questionTextTooShort: 'Question text seems too short',
        questionTextTooLong: 'Question text is very long',
        questionOptionsMissing: 'Question options are missing or invalid',
        questionMinOptions: 'Question must have at least 2 options',
        questionMaxOptions: 'Question has more than 6 options',
        optionMissing: 'Option {index} is missing or empty',
        correctAnswerMissing: 'Correct answer is missing',
        correctAnswerInvalid: 'Correct answer must be a string or number',
        correctAnswerOutOfRange: 'Correct answer index is out of range',
        correctAnswerNotInOptions: 'Correct answer is not in options array',
        explanationInvalid: 'Explanation must be a string',
        explanationTooLong: 'Explanation is very long',
        pointsInvalid: 'Points must be a positive number',
        questionsNotArray: 'Questions must be an array',
        questionsEmpty: 'Questions array is empty',
        apiResponseMissing: 'API response is missing',
        apiResponseMissingSuccess: 'API response missing success flag',
        expectedFieldMissing: 'Expected field \'{field}\' is missing from API response',
        sessionCodeInvalid: 'Session code is missing or invalid',
        sessionCodeEmpty: 'Session code is empty',
        sessionCodeTooShort: 'Session code seems too short',
        sessionCodeTooLong: 'Session code seems too long',
        submissionMissing: 'Submission data is missing',
        completedQuestionsInvalid: 'completedQuestions must be an array',
        noQuestionsCompleted: 'No questions were completed',
        completedQuestionMissingId: 'Completed question {index}: Missing ID',
        completedQuestionMissingAnswer: 'Completed question {index}: Missing userAnswer',
        timeSpentInvalid: 'timeSpent must be a positive number',
      },

      // Skip Validation Messages
      skipValidation: {
        cannotSkip: 'Cannot Skip',
        skipQuizRequirements: 'Quiz requirements not met',
        noSkipPermission: 'You do not have permission to skip this quiz',
        skipConfirmationFailed: 'Skip confirmation failed',
        skipWarning: '⚠️ Skip Warning',
        confirmSkip: 'Confirm Skip',
        skipConfirmMessage: 'Are you sure you want to skip this quiz? Your current answers will be submitted.',
        questionsAnswered: 'Questions answered: {answered}/{total}',
        currentScoreLabel: 'Current score: {score}%',
        projectedScoreLabel: 'Projected score: {score}%',
        projectedScore: 'Projected final score: {score}%',
        continueQuiz: 'Continue Quiz',
        proceedToSkip: 'Proceed to Skip',
        cancel: 'Cancel',
        confirmSkipButton: 'Confirm Skip',
        skipQuiz: 'Skip Quiz',
      },

      // Accessibility Labels
      accessibility: {
        quizHeader: 'Quiz header',
        closeQuiz: 'Close quiz',
        closeQuizHint: 'Exit the quiz and return to previous screen',
        skipQuiz: 'Skip quiz',
        skipQuizHint: 'Exit the quiz without completing it',
        questionProgress: 'Question {current} of {total}',
        questionText: 'Question: {text}',
        answerOption: 'Answer option {index}: {text}',
        timer: 'Timer: {time} remaining',
        scoreDisplay: 'Score: {score} percent',
        streakDisplay: 'Streak: {count} correct answers',
        correctAnswer: 'Correct answer',
        incorrectAnswer: 'Incorrect answer',
        skippedQuestion: 'Skipped question',
        reviewButton: 'Review answers',
        resultsScreen: 'Quiz results screen',
        leaderboard: 'Quiz leaderboard',
        statistics: 'Quiz statistics',
        settings: 'Quiz settings',
        themePicker: 'Quiz theme picker',
        soundControls: 'Sound controls',
        vibrationControls: 'Vibration controls',
        bookmarkButton: 'Bookmark question',
        bookmarkButtonHint: 'Bookmark this question for later review',
        shareButton: 'Share results',
        exportButton: 'Export results',
        retryButton: 'Retry quiz',
        nextQuestion: 'Next question',
        previousQuestion: 'Previous question',
        playVideo: 'Play explanation video',
        pauseVideo: 'Pause video',
        muteAudio: 'Mute audio',
        unmuteAudio: 'Unmute audio',
      },

      // Achievement and Gamification
      achievements: {
        levelUp: 'Level Up! 🎉',
        newLevel: 'You reached level {level}!',
        streakBonus: 'Streak Bonus! 🔥',
        perfectScore: 'Perfect Score! 💯',
        speedMaster: 'Speed Master! ⚡',
        quizChampion: 'Quiz Champion! 🏆',
        knowledgeSeeker: 'Knowledge Seeker 📚',
        persistenceAward: 'Persistence Award 💪',
        accuracyMaster: 'Accuracy Master 🎯',
        learningStreak: 'Learning Streak 🌟',
        socialLearner: 'Social Learner 👥',
        nightOwl: 'Night Owl 🦉',
        earlyBird: 'Early Bird 🐦',
        weekendWarrior: 'Weekend Warrior ⚔️',
        dailyDriver: 'Daily Driver 🚗',
        milestoneReached: 'Milestone Reached! 🎯',
        pointsEarned: 'You earned {points} points!',
        badgeUnlocked: 'Badge Unlocked: {badge}',
        achievementUnlocked: 'Achievement Unlocked: {achievement}',
      },

      // Notification Messages
      notifications: {
        quizReminder: 'Quiz Reminder: Don\'t forget to complete your quiz!',
        dailyChallenge: 'Daily Challenge Available! 🎯',
                streakWarning: 'Your streak will expire soon! Keep it going!',
        newAchievement: 'New Achievement Unlocked! 🏆',
        leaderboardUpdate: 'Leaderboard updated! Check your ranking.',
        friendCompleted: 'Your friend completed a quiz! Challenge them?',
        weeklyReport: 'Your weekly learning report is ready!',
        newQuizAvailable: 'New quiz available: {topic}',
        quizExpired: 'Your quiz session has expired.',
        timeWarning: '⏰ Time running out! {time} seconds remaining.',
        timeWarningCritical: '⏰ Critical! Only {time} seconds left!',
      },

      // Settings and Preferences
      settings: {
        quizSettings: 'Quiz Settings',
        generalSettings: 'General Settings',
        soundSettings: 'Sound Settings',
        vibrationSettings: 'Vibration Settings',
        themeSettings: 'Theme Settings',
        accessibilitySettings: 'Accessibility Settings',
        languageSettings: 'Language Settings',
        soundEnabled: 'Sound Effects',
        soundEnabledDescription: 'Play sounds for correct/incorrect answers',
        vibrationEnabled: 'Vibration',
        vibrationEnabledDescription: 'Vibrate on correct/incorrect answers',
        hapticFeedback: 'Haptic Feedback',
        hapticFeedbackDescription: 'Use haptic feedback for interactions',
        autoPlayVideo: 'Auto-play Videos',
        autoPlayVideoDescription: 'Automatically play explanation videos',
        showTimer: 'Show Timer',
        showTimerDescription: 'Display timer during quiz',
        showProgress: 'Show Progress',
        showProgressDescription: 'Display question progress indicator',
        showStreak: 'Show Streak',
        showStreakDescription: 'Display current streak counter',
        enableAnimations: 'Enable Animations',
        enableAnimationsDescription: 'Show animations and transitions',
        reduceMotion: 'Reduce Motion',
        reduceMotionDescription: 'Reduce animations for accessibility',
        fontSize: 'Font Size',
        fontSizeDescription: 'Adjust text size for questions and answers',
        fontSizeSmall: 'Small',
        fontSizeMedium: 'Medium',
        fontSizeLarge: 'Large',
        fontSizeExtraLarge: 'Extra Large',
        theme: 'Quiz Theme',
        themeDescription: 'Choose your preferred quiz appearance',
        themeLight: 'Light',
        themeDark: 'Dark',
        themeSystem: 'System Default',
      },

      // Time and Duration
      time: {
        seconds: '{seconds}s',
        minutes: '{minutes}m',
        minutesSeconds: '{minutes}m {seconds}s',
        hours: '{hours}h',
        hoursMinutes: '{hours}h {minutes}m',
        hoursMinutesSeconds: '{hours}h {minutes}m {seconds}s',
        timeRemaining: '{time} remaining',
        timeElapsed: '{time} elapsed',
        lessThanMinute: 'Less than 1 minute',
        aboutMinute: 'About 1 minute',
        aboutMinutes: 'About {minutes} minutes',
        aboutHour: 'About 1 hour',
        aboutHours: 'About {hours} hours',
        oneDay: '1 day',
        days: '{days} days',
        oneWeek: '1 week',
        weeks: '{weeks} weeks',
        oneMonth: '1 month',
        months: '{months} months',
        justNow: 'Just now',
        ago: '{time} ago',
        in: 'in {time}',
      },

      // Numbers and Formatting
      numbers: {
        percentage: '{percent}%',
        points: '{points} pts',
        score: '{score}%',
        decimal: '{number}',
        integer: '{number}',
        currency: '${amount}',
        numberPerTotal: '{current}/{total}',
        questionsPerMinute: '{qpm} questions/min',
        accuracyRate: '{accuracy}% accuracy',
        completionRate: '{completion}% completion',
        largeThousands: '{thousands}K',
        largeMillions: '{millions}M',
      },

      // Language settings
      language: {
        selectLanguage: 'Select Language',
        languageChanged: 'Language changed to {language}',
        currentLanguage: 'Current Language',
      },
    },
  },
  fr: {
    translation: {
      // Screen titles
      screenTitles: {
        quizHome: 'Quiz Time!',
        quizTaking: 'C\'est parti!',
        quizResults: 'Excellent travail!',
      },

      // Quiz Creation Screen
      quizCreation: {
        welcome: 'Prêt à tester vos connaissances?',
        welcomeSubtitle: 'Choisissez comment vous voulez pratiquer aujourd\'hui',
        topicInputPlaceholder: 'Que voulez-vous apprendre?',
        topicInputButton: 'Créer un quiz sur {topic}',
        trending: 'Tendances actuelles',
        examPrep: 'Préparation aux examens',
        examPrepSubtitle: 'Préparez-vous pour votre grand examen',
        pdfUpload: 'Télécharger du matériel d\'étude',
        pdfUploadSubtitle: 'Transformez vos notes en quiz',
        pdfUploadButton: 'Générer un quiz à partir du PDF',
        pdfProcessing: 'Création de votre quiz...',
      },

      // Exam Preparation
      examPrep: {
        selectSubject: 'Sélectionner l\'examen',
        selectYear: 'Sélectionner l\'année',
        selectDifficulty: 'Sélectionner la difficulté',
        prepareButton: 'Préparer l\'examen',
      },

      // Quiz Taking Screen
      quizTaking: {
        question: 'Question {current}/{total}',
        timeRemaining: '{time}s',
        streak: 'Série: {count}',
        score: '{points} pts',
        skipButton: 'Passer',
        nextButton: 'Question suivante',
        finishButton: 'Voir les résultats',
        submitButton: 'Soumettre la réponse',
      },

      // Answer Feedback
      feedback: {
        correct: [
          'Bien joué! 🎯',
          'Vous êtes en forme! 💪',
          'Wow, vous êtes un naturel! ⭐',
          'Travail incroyable! 🌟',
          'Continuez comme ça! 🚀',
        ],
        incorrect: [
          'Oops! Voici ce qui n\'a pas fonctionné... 🤔',
          'Pas de souci, apprenons de ça! 📚',
          'Presque là! Vérifiez l\'explication ci-dessous 💡',
          'Bon essai! Voici les détails 🧐',
        ],
        encouragement: [
          'Ne vous inquiétez pas, vous y arriverez!',
          'Chaque question est de la pratique',
          'Apprentissage en cours...',
          'Mentalité de croissance active!',
          'Vous vous en sortez bien!',
        ],
        streak: [
          'Vous êtes en feu! 🔥 {count} de suite!',
          'Imbatable! ⚡ {count} série!',
          'En roue libre! 🎲 {count} et plus!',
        ],
        perfect: [
          'PARFAIT! 👑',
          'Brillance absolue! 💎',
          'Vous êtes en feu! 🔥',
          'Maîtrisé! 🏆',
        ],
      },

      // Results Screen
      results: {
        title: 'Quiz terminé!',
        score: 'Votre score',
        percentage: '{percent}%',
        pointsEarned: 'Vous avez gagné {points} points',
        timeTaken: 'Temps: {time}',
        maxStreak: 'Meilleure série: {count}',
        questionsBreakdown: 'Répartition des questions',
        correct: '{count} Correct ✅',
        incorrect: '{count} Incorrect ❌',
        skipped: '{count} Passé ⏭️',
        reviewIncorrect: 'Réviser les réponses incorrectes',
        reviewAll: 'Réviser toutes les réponses',
        tryAgain: 'Réessayer',
        createNew: 'Créer un nouveau quiz',
        share: 'Partager les résultats',
        improvements: 'Axes d\'amélioration',
        strengths: 'Vos points forts',
        recommendations: 'Recommandé pour vous',
        keepLearning: 'Continuer d\'apprendre',
      },

      // Empty States
      emptyStates: {
        noQuizzes: {
          title: 'Pas encore de quiz!',
          subtitle: 'Créez votre premier quiz pour commencer à apprendre',
        },
        noRecentQuizzes: {
          title: 'Aucun quiz récent',
          subtitle: 'Complétez un quiz pour voir vos progrès ici',
        },
        noIncorrectAnswers: {
          title: 'Score parfait!',
          subtitle: 'Vous avez tout juste. Incroyable!',
        },
      },

      // Buttons
      buttons: {
        startQuiz: 'Commencer le quiz',
        continueQuiz: 'Continuer le quiz',
        retakeQuiz: 'Refaire le quiz',
        viewResults: 'Voir les résultats',
        goBack: 'Retour',
        close: 'Fermer',
        gotIt: 'Compris',
        skipExplanation: 'Passer l\'explication',
        watchVideo: 'Voir l\'explication',
      },

      // Alerts
      alerts: {
        quizComplete: {
          title: 'Quiz terminé!',
          message: 'Excellent travail! Voyez vos résultats détaillés.',
        },
        exitQuiz: {
          title: 'Quitter le quiz?',
          message: 'Vos progrès seront sauvegardés. Vous pourrez continuer plus tard.',
          confirm: 'Quitter',
          cancel: 'Continuer',
        },
        timeUp: {
          title: 'Le temps est écoulé!',
          message: 'Vos réponses ont été soumises.',
        },
      },

      // Progress messages
      progress: {
        firstQuestion: 'C\'est parti! Question 1/10 🚀',
        midQuiz: 'Vous êtes à mi-chemin! Continuez comme ça! 💪',
        almostDone: 'Presque terminé! Juste {count} questions de plus',
        lastQuestion: 'Dernière question! Vous y êtes presque! 🎯',
      },

      // Video explanations
      videoExplanation: {
        title: 'Explication',
        skipButton: 'Passer',
      },

      // Loading states
      loading: {
        generatingQuiz: 'Création de votre quiz...',
        loadingQuestions: 'Chargement des questions...',
        submittingAnswers: 'Soumission de vos réponses...',
        savingResults: 'Sauvegarde de vos résultats...',
      },

      // Error messages
      errors: {
        failedToLoad: 'Échec du chargement du quiz. Veuillez réessayer.',
        failedToSubmit: 'Échec de la soumission des réponses. Veuillez réessayer.',
        noQuestions: 'Aucune question disponible pour ce quiz.',
        invalidQuiz: 'Ce quiz n\'est plus disponible.',
        apiTimeout: 'La demande a pris trop de temps. Vérifiez votre connexion internet et réessayez.',
        networkError: 'Problème de connexion réseau. Vérifiez votre connexion internet et réessayez.',
        quizGenerationFailed: 'Échec de la génération du quiz pour "{topic}". Le service IA peut être indisponible. Réessayez ou sélectionnez un autre sujet.',
        progressSyncFailed: 'Échec de la synchronisation des progrès. Ne vous inquiétez pas - vos réponses sont sauvegardées. Nous réessaierons automatiquement.',
        navigationFailed: 'Échec de la navigation vers l\'écran suivant. Retournez et réessayez.',
        missingQuizData: 'Données du quiz introuvables. Ce quiz a peut-être été supprimé ou n\'existe pas. Retournez et sélectionnez un autre quiz.',
        invalidQuizData: 'Ce quiz contient des données invalides et ne peut pas être affiché. Contactez le support.',
        missingSessionCode: 'Le code de session est requis pour rejoindre un quiz. Vérifiez votre lien d\'invitation et réessayez.',
        corruptedQuizData: 'Les données de ce quiz semblent corrompues. Contactez le support pour assistance.',
        apiServerError: 'Erreur serveur. Veuillez réessayer plus tard.',
        badRequest: 'Demande invalide. Vérifiez votre saisie et réessayez.',
        unauthorized: 'Vous devez vous reconnecter. Votre session a peut-être expiré.',
        forbidden: 'Vous n\'avez pas la permission d\'accéder à ce quiz.',
        notFound: 'Quiz introuvable. Il a peut-être été supprimé ou le lien est incorrect.',
        tooManyRequests: 'Trop de demandes. Attendez un moment et réessayez.',
        serviceUnavailable: 'Serveur temporairement indisponible. Réessayez dans quelques minutes.',
        authenticationRequired: 'Authentification Requise',
        connectionIssue: 'Problème de Connexion',
        generationFailed: 'Échec de la Génération',
        syncIssue: 'Problème de Synchronisation',
        navigationError: 'Erreur de Navigation',
        notFoundError: 'Non Trouvé',
        dataError: 'Erreur de Données',
        serverError: 'Erreur Serveur',
        error: 'Erreur',
        unknownError: 'Une erreur inattendue s\'est produite. Veuillez réessayer.',
      },

      // Validation Messages (French)
      validation: {
        quizMetadataMissing: 'Les métadonnées du quiz sont manquantes',
        requiredFieldMissing: 'Le champ requis \'{field}\' est manquant ou invalide',
        numberOfQuestionsInvalid: 'numberOfQuestions est manquant ou invalide',
        numberOfQuestionsRange: 'numberOfQuestions doit être entre 1 et 100',
        timeLimitInvalid: 'timeLimit doit être un nombre positif',
        fieldMustBeBoolean: 'Le champ \'{field}\' doit être un booléen',
        invalidDifficulty: 'Niveau de difficulté invalide: {difficulty}',
        questionDataMissing: 'Les données de la question sont manquantes',
        questionIdMissing: 'ID de question manquant',
        questionTextMissing: 'Le texte de la question est manquant ou vide',
        questionTextTooShort: 'Le texte de la question semble trop court',
        questionTextTooLong: 'Le texte de la question est très long',
        questionOptionsMissing: 'Les options de question sont manquantes ou invalides',
        questionMinOptions: 'La question doit avoir au moins 2 options',
        questionMaxOptions: 'La question a plus de 6 options',
        optionMissing: 'L\'option {index} est manquante ou vide',
        correctAnswerMissing: 'La réponse correcte est manquante',
        correctAnswerInvalid: 'La réponse correcte doit être une chaîne ou un nombre',
        correctAnswerOutOfRange: 'L\'index de la réponse correcte est hors plage',
        correctAnswerNotInOptions: 'La réponse correcte n\'est pas dans le tableau des options',
        explanationInvalid: 'L\'explication doit être une chaîne',
        explanationTooLong: 'L\'explication est très longue',
        pointsInvalid: 'Les points doivent être un nombre positif',
        questionsNotArray: 'Les questions doivent être un tableau',
        questionsEmpty: 'Le tableau des questions est vide',
        apiResponseMissing: 'La réponse API est manquante',
        apiResponseMissingSuccess: 'Indicateur de succès manquant dans la réponse API',
        expectedFieldMissing: 'Le champ attendu \'{field}\' est manquant dans la réponse API',
        sessionCodeInvalid: 'Le code de session est manquant ou invalide',
        sessionCodeEmpty: 'Le code de session est vide',
        sessionCodeTooShort: 'Le code de session semble trop court',
        sessionCodeTooLong: 'Le code de session semble trop long',
        submissionMissing: 'Les données de soumission sont manquantes',
        completedQuestionsInvalid: 'completedQuestions doit être un tableau',
        noQuestionsCompleted: 'Aucune question n\'a été complétée',
        completedQuestionMissingId: 'Question complétée {index}: ID manquant',
        completedQuestionMissingAnswer: 'Question complétée {index}: userAnswer manquant',
        timeSpentInvalid: 'timeSpent doit être un nombre positif',
      },

      // Skip Validation Messages (French)
      skipValidation: {
        cannotSkip: 'Impossible de Passer',
        skipQuizRequirements: 'Conditions du quiz non remplies',
        noSkipPermission: 'Vous n\'avez pas la permission de passer ce quiz',
        skipConfirmationFailed: 'Échec de la confirmation de passage',
        skipWarning: '⚠️ Avertissement de Passage',
        confirmSkip: 'Confirmer le Passage',
        skipConfirmMessage: 'Êtes-vous sûr de vouloir passer ce quiz? Vos réponses actuelles seront soumises.',
        questionsAnswered: 'Questions répondues: {answered}/{total}',
        currentScoreLabel: 'Score actuel: {score}%',
        projectedScoreLabel: 'Score projeté: {score}%',
        projectedScore: 'Score final projeté: {score}%',
        continueQuiz: 'Continuer le Quiz',
        proceedToSkip: 'Procéder au Passage',
        cancel: 'Annuler',
        confirmSkipButton: 'Confirmer le Passage',
        skipQuiz: 'Passer le Quiz',
      },

      // Accessibility Labels (French)
      accessibility: {
        quizHeader: 'En-tête du quiz',
        closeQuiz: 'Fermer le quiz',
        closeQuizHint: 'Quitter le quiz et retourner à l\'écran précédent',
        skipQuiz: 'Passer le quiz',
        skipQuizHint: 'Quitter le quiz sans le terminer',
        questionProgress: 'Question {current} sur {total}',
        questionText: 'Question: {text}',
        answerOption: 'Option de réponse {index}: {text}',
        timer: 'Minuterie: {time} restante',
        scoreDisplay: 'Score: {score} pour cent',
        streakDisplay: 'Série: {count} réponses correctes',
        correctAnswer: 'Réponse correcte',
        incorrectAnswer: 'Réponse incorrecte',
        skippedQuestion: 'Question passée',
        reviewButton: 'Réviser les réponses',
        resultsScreen: 'Écran des résultats du quiz',
        leaderboard: 'Classement du quiz',
        statistics: 'Statistiques du quiz',
        settings: 'Paramètres du quiz',
        themePicker: 'Sélecteur de thème de quiz',
        soundControls: 'Contrôles sonores',
        vibrationControls: 'Contrôles de vibration',
        bookmarkButton: 'Marquer la question',
        bookmarkButtonHint: 'Marquer cette question pour révision ultérieure',
        shareButton: 'Partager les résultats',
        exportButton: 'Exporter les résultats',
        retryButton: 'Réessayer le quiz',
        nextQuestion: 'Question suivante',
        previousQuestion: 'Question précédente',
        playVideo: 'Lire la vidéo d\'explication',
        pauseVideo: 'Pause vidéo',
        muteAudio: 'Couper le son',
        unmuteAudio: 'Activer le son',
      },

      // Achievement and Gamification (French)
      achievements: {
        levelUp: 'Niveau Supérieur! 🎉',
        newLevel: 'Vous avez atteint le niveau {level}!',
        streakBonus: 'Bonus de Série! 🔥',
        perfectScore: 'Score Parfait! 💯',
        speedMaster: 'Maître de la Vitesse! ⚡',
        quizChampion: 'Champion du Quiz! 🏆',
        knowledgeSeeker: 'Chercheur de Connaissance 📚',
        persistenceAward: 'Prix de la Persistance 💪',
        accuracyMaster: 'Maître de la Précision 🎯',
        learningStreak: 'Série d\'Apprentissage 🌟',
        socialLearner: 'Apprenant Social 👥',
        nightOwl: 'Night Owl 🦉',
        earlyBird: 'Early Bird 🐦',
        weekendWarrior: 'Guerrier du Week-end ⚔️',
        dailyDriver: 'Daily Driver 🚗',
        milestoneReached: 'Jalon Atteint! 🎯',
        pointsEarned: 'Vous avez gagné {points} points!',
        badgeUnlocked: 'Badge Débloqué: {badge}',
        achievementUnlocked: 'Réalisation Débloquée: {achievement}',
      },

      // Notification Messages (French)
      notifications: {
        quizReminder: 'Rappel de Quiz: N\'oubliez pas de compléter votre quiz!',
        dailyChallenge: 'Défi Quotidien Disponible! 🎯',
        streakWarning: 'Votre série va expirer bientôt! Continuez!',
        newAchievement: 'Nouvelle Réalisation Débloquée! 🏆',
        leaderboardUpdate: 'Classement mis à jour! Vérifiez votre rang.',
        friendCompleted: 'Votre ami a complété un quiz! Défiez-le?',
        weeklyReport: 'Votre rapport d\'apprentissage hebdomadaire est prêt!',
        newQuizAvailable: 'Nouveau quiz disponible: {topic}',
        quizExpired: 'Votre session de quiz a expiré.',
        timeWarning: '⏰ Temps presque écoulé! {time} secondes restantes.',
        timeWarningCritical: '⏰ Critique! Seulement {time} secondes restantes!',
      },

      // Settings and Preferences (French)
      settings: {
        quizSettings: 'Paramètres du Quiz',
        generalSettings: 'Paramètres Généraux',
        soundSettings: 'Paramètres Sonores',
        vibrationSettings: 'Paramètres de Vibration',
        themeSettings: 'Paramètres de Thème',
        accessibilitySettings: 'Paramètres d\'Accessibilité',
        languageSettings: 'Paramètres de Langue',
        soundEnabled: 'Effets Sonores',
        soundEnabledDescription: 'Jouer des sons pour les réponses correctes/incorrectes',
        vibrationEnabled: 'Vibration',
        vibrationEnabledDescription: 'Vibrer pour les réponses correctes/incorrectes',
        hapticFeedback: 'Feedback Haptique',
        hapticFeedbackDescription: 'Utiliser le feedback haptique pour les interactions',
        autoPlayVideo: 'Lecture Automatique des Vidéos',
        autoPlayVideoDescription: 'Lire automatiquement les vidéos d\'explication',
        showTimer: 'Afficher la Minuterie',
        showTimerDescription: 'Afficher la minuterie pendant le quiz',
        showProgress: 'Afficher la Progression',
        showProgressDescription: 'Afficher l\'indicateur de progression des questions',
        showStreak: 'Afficher la Série',
        showStreakDescription: 'Afficher le compteur de série actuel',
        enableAnimations: 'Activer les Animations',
        enableAnimationsDescription: 'Afficher les animations et transitions',
        reduceMotion: 'Réduire le Mouvement',
        reduceMotionDescription: 'Réduire les animations pour l\'accessibilité',
        fontSize: 'Taille de Police',
        fontSizeDescription: 'Ajuster la taille du texte pour les questions et réponses',
        fontSizeSmall: 'Petit',
        fontSizeMedium: 'Moyen',
        fontSizeLarge: 'Grand',
        fontSizeExtraLarge: 'Très Grand',
        theme: 'Thème du Quiz',
        themeDescription: 'Choisissez l\'apparence du quiz préférée',
        themeLight: 'Clair',
        themeDark: 'Sombre',
        themeSystem: 'Défaut du Système',
      },

      // Time and Duration (French)
      time: {
        seconds: '{seconds}s',
        minutes: '{minutes}m',
        minutesSeconds: '{minutes}m {seconds}s',
        hours: '{hours}h',
        hoursMinutes: '{hours}h {minutes}m',
        hoursMinutesSeconds: '{hours}h {minutes}m {seconds}s',
        timeRemaining: '{time} restante',
        timeElapsed: '{time} écoulée',
        lessThanMinute: 'Moins d\'1 minute',
        aboutMinute: 'Environ 1 minute',
        aboutMinutes: 'Environ {minutes} minutes',
        aboutHour: 'Environ 1 heure',
        aboutHours: 'Environ {hours} heures',
        oneDay: '1 jour',
        days: '{days} jours',
        oneWeek: '1 semaine',
        weeks: '{weeks} semaines',
        oneMonth: '1 mois',
        months: '{months} mois',
        justNow: 'À l\'instant',
        ago: 'il y a {time}',
        in: 'dans {time}',
      },

      // Numbers and Formatting (French)
      numbers: {
        percentage: '{percent}%',
        points: '{points} pts',
        score: '{score}%',
        decimal: '{number}',
        integer: '{number}',
        currency: '{amount} $',
        numberPerTotal: '{current}/{total}',
        questionsPerMinute: '{qpm} questions/min',
        accuracyRate: 'Précision {accuracy}%',
        completionRate: 'Complétion {completion}%',
        largeThousands: '{thousands}K',
        largeMillions: '{millions}M',
      },

      // Language settings
      language: {
        selectLanguage: 'Sélectionner la langue',
        languageChanged: 'Langue changée en {language}',
        currentLanguage: 'Langue actuelle',
      },
    },
  },
  es: {
    translation: {
      // Screen titles
      screenTitles: {
        quizHome: '¡Hora del Quiz!',
        quizTaking: '¡Vamos!',
        quizResults: '¡Excelente trabajo!',
      },

      // Quiz Creation Screen
      quizCreation: {
        welcome: '¿Listo para probar tus conocimientos?',
        welcomeSubtitle: 'Elige cómo quieres practicar hoy',
        topicInputPlaceholder: '¿Qué quieres aprender?',
        topicInputButton: 'Crear quiz sobre {topic}',
        trending: 'Tendencias actuales',
        examPrep: 'Preparación para exámenes',
        examPrepSubtitle: 'Prepárate para tu gran examen',
        pdfUpload: 'Subir materiales de estudio',
        pdfUploadSubtitle: 'Convierte tus notas en quizzes',
        pdfUploadButton: 'Generar quiz desde PDF',
        pdfProcessing: 'Creando tu quiz...',
      },

      // Exam Preparation
      examPrep: {
        selectSubject: 'Seleccionar examen',
        selectYear: 'Seleccionar año',
        selectDifficulty: 'Seleccionar dificultad',
        prepareButton: 'Preparar para examen',
      },

      // Quiz Taking Screen
      quizTaking: {
        question: 'Pregunta {current}/{total}',
        timeRemaining: '{time}s',
        streak: 'Racha: {count}',
        score: '{points} pts',
        skipButton: 'Saltar',
        nextButton: 'Siguiente pregunta',
        finishButton: 'Ver resultados',
        submitButton: 'Enviar respuesta',
      },

      // Answer Feedback
      feedback: {
        correct: [
          '¡Bien hecho! 🎯',
          '¡Lo estás crushing! 💪',
          '¡Wow, eres un natural! ⭐',
          '¡Trabajo increíble! 🌟',
          '¡Mantén ese impulso! 🚀',
        ],
        incorrect: [
          '¡Oops! Así es lo que salió mal... 🤔',
          'No te preocupes, ¡aprendamos de esto! 📚',
          '¡Casi! Revisa la explicación abajo 💡',
          '¡Buen intento! Aquí está el desglose 🧐',
        ],
        encouragement: [
          'No te preocupes, ¡tú puedes!',
          'Cada pregunta es práctica',
          'Aprendizaje en progreso...',
          '¡Mentalidad de crecimiento activa!',
          '¡Lo estás haciendo genial!',
        ],
        streak: [
          '¡Estás en llamas! 🔥 ¡{count} seguidas!',
          '¡Imparable! ⚡ ¡Racha de {count}!',
          '¡En racha! 🎲 ¡{count} y contando!',
        ],
        perfect: [
          '¡PERFECTO! 👑',
          '¡Brillantez absoluta! 💎',
          '¡Estás en llamas! 🔥',
          '¡Dominado! 🏆',
        ],
      },

      // Results Screen
      results: {
        title: '¡Quiz completado!',
        score: 'Tu puntaje',
        percentage: '{percent}%',
        pointsEarned: 'Ganaste {points} puntos',
        timeTaken: 'Tiempo: {time}',
        maxStreak: 'Mejor racha: {count}',
        questionsBreakdown: 'Desglose de preguntas',
        correct: '{count} Correctas ✅',
        incorrect: '{count} Incorrectas ❌',
        skipped: '{count} Saltadas ⏭️',
        reviewIncorrect: 'Revisar respuestas incorrectas',
        reviewAll: 'Revisar todas las respuestas',
        tryAgain: 'Intentar de nuevo',
        createNew: 'Crear nuevo quiz',
        share: 'Compartir resultados',
        improvements: 'Áreas a mejorar',
        strengths: 'Tus fortalezas',
        recommendations: 'Recomendado para ti',
        keepLearning: 'Seguir aprendiendo',
      },

      // Empty States
      emptyStates: {
        noQuizzes: {
          title: '¡Aún no hay quizzes!',
          subtitle: 'Crea tu primer quiz para comenzar a aprender',
        },
        noRecentQuizzes: {
          title: 'Sin quizzes recientes',
          subtitle: 'Completa un quiz para ver tu progreso aquí',
        },
        noIncorrectAnswers: {
          title: '¡Puntaje perfecto!',
          subtitle: '¡Acertaste todo! Increíble.',
        },
      },

      // Buttons
      buttons: {
        startQuiz: 'Comenzar quiz',
        continueQuiz: 'Continuar quiz',
        retakeQuiz: 'Reintentar quiz',
        viewResults: 'Ver resultados',
        goBack: 'Volver',
        close: 'Cerrar',
        gotIt: 'Entendido',
        skipExplanation: 'Saltar explicación',
        watchVideo: 'Ver explicación',
      },

      // Alerts
      alerts: {
        quizComplete: {
          title: '¡Quiz completado!',
          message: '¡Excelente trabajo! Ve tus resultados detallados.',
        },
        exitQuiz: {
          title: '¿Salir del quiz?',
          message: 'Tu progreso será guardado. Puedes continuar más tarde.',
          confirm: 'Salir',
          cancel: 'Continuar',
        },
        timeUp: {
          title: '¡Tiempo agotado!',
          message: 'Tus respuestas han sido enviadas.',
        },
      },

      // Progress messages
      progress: {
        firstQuestion: '¡Vamos! Pregunta 1/10 🚀',
        midQuiz: '¡Estás a la mitad! ¡Continúa así! 💪',
        almostDone: '¡Casi! Solo {count} preguntas más',
        lastQuestion: '¡Última pregunta! ¡Tú puedes! 🎯',
      },

      // Video explanations
      videoExplanation: {
        title: 'Explicación',
        skipButton: 'Saltar',
      },

      // Loading states
      loading: {
        generatingQuiz: 'Creando tu quiz...',
        loadingQuestions: 'Cargando preguntas...',
        submittingAnswers: 'Enviando tus respuestas...',
        savingResults: 'Guardando tus resultados...',
      },

      // Error messages
      errors: {
        failedToLoad: 'Error al cargar el quiz. Por favor, inténtalo de nuevo.',
        failedToSubmit: 'Error al enviar respuestas. Por favor, inténtalo de nuevo.',
        noQuestions: 'No hay preguntas disponibles para este quiz.',
        invalidQuiz: 'Este quiz ya no está disponible.',
        apiTimeout: 'La solicitud tardó demasiado en completarse. Verifica tu conexión a internet e inténtalo de nuevo.',
        networkError: 'Problema de conexión de red. Verifica tu conexión a internet e inténtalo de nuevo.',
        quizGenerationFailed: 'Error al generar el quiz para "{topic}". El servicio de IA puede no estar disponible. Inténtalo de nuevo o selecciona otro tema.',
        progressSyncFailed: 'Error al sincronizar tu progreso. No te preocupes - tus respuestas están guardadas. Intentaremos sincronizar automáticamente.',
        navigationFailed: 'Error al navevar a la siguiente pantalla. Regresa e inténtalo de nuevo.',
        missingQuizData: 'Datos del quiz no encontrados. Este quiz puede haber sido eliminado o no existe. Regresa y selecciona otro quiz.',
        invalidQuizData: 'Este quiz contiene datos inválidos y no puede mostrarse. Contacta soporte.',
        missingSessionCode: 'Se requiere el código de sesión para unirse a un quiz. Verifica tu enlace de invitación e inténtalo de nuevo.',
        corruptedQuizData: 'Los datos de este quiz parecen corruptos. Contacta soporte para asistencia.',
        apiServerError: 'Error del servidor. Por favor inténtalo más tarde.',
        badRequest: 'Solicitud inválida. Verifica tu entrada e inténtalo de nuevo.',
        unauthorized: 'Necesitas iniciar sesión nuevamente. Tu sesión puede haber expirado.',
        forbidden: 'No tienes permiso para acceder a este quiz.',
        notFound: 'Quiz no encontrado. Puede haber sido eliminado o el enlace es incorrecto.',
        tooManyRequests: 'Demasiadas solicitudes. Espera un momento e inténtalo de nuevo.',
        serviceUnavailable: 'Servidor temporalmente no disponible. Inténtalo de nuevo en unos minutos.',
        authenticationRequired: 'Autenticación Requerida',
        connectionIssue: 'Problema de Conexión',
        generationFailed: 'Error de Generación',
        syncIssue: 'Problema de Sincronización',
        navigationError: 'Error de Navegación',
        notFoundError: 'No Encontrado',
        dataError: 'Error de Datos',
        serverError: 'Error del Servidor',
        error: 'Error',
        unknownError: 'Ocurrió un error inesperado. Por favor inténtalo de nuevo.',
      },

      // Validation Messages (Spanish)
      validation: {
        quizMetadataMissing: 'Faltan los metadatos del quiz',
        requiredFieldMissing: 'El campo requerido \'{field}\' falta o es inválido',
        numberOfQuestionsInvalid: 'numberOfQuestions falta o es inválido',
        numberOfQuestionsRange: 'numberOfQuestions debe estar entre 1 y 100',
        timeLimitInvalid: 'timeLimit debe ser un número positivo',
        fieldMustBeBoolean: 'El campo \'{field}\' debe ser booleano',
        invalidDifficulty: 'Nivel de dificultad inválido: {difficulty}',
        questionDataMissing: 'Faltan los datos de la pregunta',
        questionIdMissing: 'Falta el ID de la pregunta',
        questionTextMissing: 'El texto de la pregunta falta o está vacío',
        questionTextTooShort: 'El texto de la pregunta parece demasiado corto',
        questionTextTooLong: 'El texto de la pregunta es muy largo',
        questionOptionsMissing: 'Faltan las opciones de pregunta o son inválidas',
        questionMinOptions: 'La pregunta debe tener al menos 2 opciones',
        questionMaxOptions: 'La pregunta tiene más de 6 opciones',
        optionMissing: 'La opción {index} falta o está vacía',
        correctAnswerMissing: 'Falta la respuesta correcta',
        correctAnswerInvalid: 'La respuesta correcta debe ser string o número',
        correctAnswerOutOfRange: 'El índice de respuesta correcta está fuera de rango',
        correctAnswerNotInOptions: 'La respuesta correcta no está en el array de opciones',
        explanationInvalid: 'La explicación debe ser string',
        explanationTooLong: 'La explicación es muy larga',
        pointsInvalid: 'Los puntos deben ser un número positivo',
        questionsNotArray: 'Las preguntas deben ser un array',
        questionsEmpty: 'El array de preguntas está vacío',
        apiResponseMissing: 'Falta la respuesta de la API',
        apiResponseMissingSuccess: 'Falta el indicador de éxito en la respuesta de la API',
        expectedFieldMissing: 'Falta el campo esperado \'{field}\' en la respuesta de la API',
        sessionCodeInvalid: 'El código de sesión falta o es inválido',
        sessionCodeEmpty: 'El código de sesión está vacío',
        sessionCodeTooShort: 'El código de sesión parece demasiado corto',
        sessionCodeTooLong: 'El código de sesión parece demasiado largo',
        submissionMissing: 'Faltan los datos de envío',
        completedQuestionsInvalid: 'completedQuestions debe ser un array',
        noQuestionsCompleted: 'No se completaron preguntas',
        completedQuestionMissingId: 'Pregunta completada {index}: Falta ID',
        completedQuestionMissingAnswer: 'Pregunta completada {index}: Falta userAnswer',
        timeSpentInvalid: 'timeSpent debe ser un número positivo',
      },

      // Skip Validation Messages (Spanish)
      skipValidation: {
        cannotSkip: 'No Se Puede Saltar',
        skipQuizRequirements: 'Requisitos del quiz no cumplidos',
        noSkipPermission: 'No tienes permiso para saltar este quiz',
        skipConfirmationFailed: 'Error de confirmación de salto',
        skipWarning: '⚠️ Advertencia de Salto',
        confirmSkip: 'Confirmar Salto',
        skipConfirmMessage: '¿Estás seguro de que quieres saltar este quiz? Tus respuestas actuales serán enviadas.',
        questionsAnswered: 'Preguntas respondidas: {answered}/{total}',
        currentScoreLabel: 'Puntaje actual: {score}%',
        projectedScoreLabel: 'Puntaje proyectado: {score}%',
        projectedScore: 'Puntaje final proyectado: {score}%',
        continueQuiz: 'Continuar Quiz',
        proceedToSkip: 'Proceder a Saltar',
        cancel: 'Cancelar',
        confirmSkipButton: 'Confirmar Salto',
        skipQuiz: 'Saltar Quiz',
      },

      // Accessibility Labels (Spanish)
      accessibility: {
        quizHeader: 'Encabezado del quiz',
        closeQuiz: 'Cerrar quiz',
        closeQuizHint: 'Salir del quiz y regresar a la pantalla anterior',
        skipQuiz: 'Saltar quiz',
        skipQuizHint: 'Salir del quiz sin completarlo',
        questionProgress: 'Pregunta {current} de {total}',
        questionText: 'Pregunta: {text}',
        answerOption: 'Opción de respuesta {index}: {text}',
        timer: 'Temporizador: {time} restante',
        scoreDisplay: 'Puntaje: {score} por ciento',
        streakDisplay: 'Racha: {count} respuestas correctas',
        correctAnswer: 'Respuesta correcta',
        incorrectAnswer: 'Respuesta incorrecta',
        skippedQuestion: 'Pregunta saltada',
        reviewButton: 'Revisar respuestas',
        resultsScreen: 'Pantalla de resultados del quiz',
        leaderboard: 'Tabla de líderes del quiz',
        statistics: 'Estadísticas del quiz',
        settings: 'Configuración del quiz',
        themePicker: 'Selector de tema del quiz',
        soundControls: 'Controles de sonido',
        vibrationControls: 'Controles de vibración',
        bookmarkButton: 'Marcar pregunta',
        bookmarkButtonHint: 'Marcar esta pregunta para revisión posterior',
        shareButton: 'Compartir resultados',
        exportButton: 'Exportar resultados',
        retryButton: 'Reintentar quiz',
        nextQuestion: 'Siguiente pregunta',
        previousQuestion: 'Pregunta anterior',
        playVideo: 'Reproducir video de explicación',
        pauseVideo: 'Pausar video',
        muteAudio: 'Silenciar audio',
        unmuteAudio: 'Activar audio',
      },

      // Achievement and Gamification (Spanish)
      achievements: {
        levelUp: '¡Nivel Superior! 🎉',
        newLevel: '¡Alcanzaste el nivel {level}!',
        streakBonus: '¡Bonus de Racha! 🔥',
        perfectScore: '¡Puntaje Perfecto! 💯',
        speedMaster: '¡Maestro de Velocidad! ⚡',
        quizChampion: '¡Campeón del Quiz! 🏆',
        knowledgeSeeker: 'Buscador de Conocimiento 📚',
        persistenceAward: 'Premio a la Persistencia 💪',
        accuracyMaster: 'Maestro de Precisión 🎯',
        learningStreak: 'Racha de Aprendizaje 🌟',
        socialLearner: 'Aprendiz Social 👥',
        nightOwl: 'Búho Nocturno 🦉',
        earlyBird: 'Amanecedor 🐦',
        weekendWarrior: 'Guerrero de Fin de Semana ⚔️',
        dailyDriver: 'Usuario Diario 🚗',
        milestoneReached: '¡Hito Alcanzado! 🎯',
        pointsEarned: '¡Ganaste {points} puntos!',
        badgeUnlocked: 'Insignia Desbloqueada: {badge}',
        achievementUnlocked: 'Logro Desbloqueado: {achievement}',
      },

      // Notification Messages (Spanish)
      notifications: {
        quizReminder: 'Recordatorio de Quiz: ¡No olvides completar tu quiz!',
        dailyChallenge: '¡Desafío Diario Disponible! 🎯',
        streakWarning: '¡Tu racha expirará pronto! ¡Continúa!',
        newAchievement: '¡Nuevo Logro Desbloqueado! 🏆',
        leaderboardUpdate: '¡Tabla de líderes actualizada! Verifica tu rango.',
        friendCompleted: '¡Tu amigo completó un quiz! ¿Desafiarlo?',
        weeklyReport: '¡Tu reporte de aprendizaje semanal está listo!',
        newQuizAvailable: 'Nuevo quiz disponible: {topic}',
        quizExpired: 'Tu sesión de quiz ha expirado.',
        timeWarning: '⏰ ¡Tiempo casi agotado! {time} segundos restantes.',
        timeWarningCritical: '⏰ ¡Crítico! Solo {time} segundos restantes.',
      },

      // Settings and Preferences (Spanish)
      settings: {
        quizSettings: 'Configuración del Quiz',
        generalSettings: 'Configuración General',
        soundSettings: 'Configuración de Sonido',
        vibrationSettings: 'Configuración de Vibración',
        themeSettings: 'Configuración de Tema',
        accessibilitySettings: 'Configuración de Accesibilidad',
        languageSettings: 'Configuración de Idioma',
        soundEnabled: 'Efectos de Sonido',
        soundEnabledDescription: 'Reproducir sonidos para respuestas correctas/incorrectas',
        vibrationEnabled: 'Vibración',
        vibrationEnabledDescription: 'Vibrar para respuestas correctas/incorrectas',
        hapticFeedback: 'Respuesta Háptica',
        hapticFeedbackDescription: 'Usar respuesta háptica para interacciones',
        autoPlayVideo: 'Reproducción Automática de Videos',
        autoPlayVideoDescription: 'Reproducir automáticamente videos de explicación',
        showTimer: 'Mostrar Temporizador',
        showTimerDescription: 'Mostrar temporizador durante el quiz',
        showProgress: 'Mostrar Progreso',
        showProgressDescription: 'Mostrar indicador de progreso de preguntas',
        showStreak: 'Mostrar Racha',
        showStreakDescription: 'Mostrar contador de racha actual',
        enableAnimations: 'Activar Animaciones',
        enableAnimationsDescription: 'Mostrar animaciones y transiciones',
        reduceMotion: 'Reducir Movimiento',
        reduceMotionDescription: 'Reducir animaciones para accesibilidad',
        fontSize: 'Tamaño de Fuente',
        fontSizeDescription: 'Ajustar tamaño de texto para preguntas y respuestas',
        fontSizeSmall: 'Pequeño',
        fontSizeMedium: 'Mediano',
        fontSizeLarge: 'Grande',
        fontSizeExtraLarge: 'Extra Grande',
        theme: 'Tema del Quiz',
        themeDescription: 'Elige tu apariencia preferida del quiz',
        themeLight: 'Claro',
        themeDark: 'Oscuro',
        themeSystem: 'Predeterminado del Sistema',
      },

      // Time and Duration (Spanish)
      time: {
        seconds: '{seconds}s',
        minutes: '{minutes}m',
        minutesSeconds: '{minutes}m {seconds}s',
        hours: '{hours}h',
        hoursMinutes: '{hours}h {minutes}m',
        hoursMinutesSeconds: '{hours}h {minutes}m {seconds}s',
        timeRemaining: '{time} restante',
        timeElapsed: '{time} transcurrido',
        lessThanMinute: 'Menos de 1 minuto',
        aboutMinute: 'Aprox 1 minuto',
        aboutMinutes: 'Aprox {minutes} minutos',
        aboutHour: 'Aprox 1 hora',
        aboutHours: 'Aprox {hours} horas',
        oneDay: '1 día',
        days: '{days} días',
        oneWeek: '1 semana',
        weeks: '{weeks} semanas',
        oneMonth: '1 mes',
        months: '{months} meses',
        justNow: 'Justo ahora',
        ago: 'hace {time}',
        in: 'en {time}',
      },

      // Numbers and Formatting (Spanish)
      numbers: {
        percentage: '{percent}%',
        points: '{points} pts',
        score: '{score}%',
        decimal: '{number}',
        integer: '{number}',
        currency: '${amount}',
        numberPerTotal: '{current}/{total}',
        questionsPerMinute: '{qpm} preguntas/min',
        accuracyRate: '{accuracy}% precisión',
        completionRate: '{completion}% completitud',
        largeThousands: '{thousands}K',
        largeMillions: '{millions}M',
      },

      // Language settings
      language: {
        selectLanguage: 'Seleccionar idioma',
        languageChanged: 'Idioma cambiado a {language}',
        currentLanguage: 'Idioma actual',
      },
    },
  },
  ar: {
    translation: {
      // Screen titles
      screenTitles: {
        quizHome: 'وقت الاختبار!',
        quizTaking: 'هيا بنا!',
        quizResults: 'عمل رائع!',
      },

      // Quiz Creation Screen
      quizCreation: {
        welcome: 'هل أنت مستعد لاختبار معرفتك؟',
        welcomeSubtitle: 'اختر كيف تريد التدرب اليوم',
        topicInputPlaceholder: 'ماذا تريد أن تتعلم؟',
        topicInputButton: 'إنشاء اختبار عن {topic}',
        trending: 'الأكثر شيوعاً',
        examPrep: 'التحضير للامتحان',
        examPrepSubtitle: 'استعد لامتحانك الكبير',
        pdfUpload: 'تحميل مواد الدراسة',
        pdfUploadSubtitle: 'حول ملاحظاتك إلى اختبارات',
        pdfUploadButton: 'إنشاء اختبار من PDF',
        pdfProcessing: 'إنشاء الاختبار الخاص بك...',
      },

      // Exam Preparation
      examPrep: {
        selectSubject: 'اختر الامتحان',
        selectYear: 'اختر السنة',
        selectDifficulty: 'اختر الصعوبة',
        prepareButton: 'التحضير للامتحان',
      },

      // Quiz Taking Screen
      quizTaking: {
        question: 'السؤال {current}/{total}',
        timeRemaining: '{time}ثانية',
        streak: 'التسلسل: {count}',
        score: '{points} نقطة',
        skipButton: 'تخطي',
        nextButton: 'السؤال التالي',
        finishButton: 'عرض النتائج',
        submitButton: 'إرسال الإجابة',
      },

      // Answer Feedback
      feedback: {
        correct: [
          'أحسنت! 🎯',
          'أنت مذهل! 💪',
          'ووو، أنت محترف! ⭐',
          'عمل رائع! 🌟',
          'استمر في هذا الزخم! 🚀',
        ],
        incorrect: [
          'أوبس! إليك ما حدث... 🤔',
          'لا تقلق، لنستفيد من هذا! 📚',
          'اقتربت! تحقق من الشرح أدناه 💡',
          'محاولة جيدة! إليك التفاصيل 🧐',
        ],
        encouragement: [
          'لا تقلق، يمكنك فعلها!',
          'كل سؤال هو تمرين',
          'التعلم قيد التقدم...',
          'عقلية النمو نشطة!',
          'أنت تقوم بعمل عظيم!',
        ],
        streak: [
          'أنت مشتعل! 🔥 {count} متتالية!',
          'لا يوقفك شيء! ⚡ تسلسل {count}!',
          'على قدم وساق! 🎲 {count} ومستمر!',
        ],
        perfect: [
          'ممتاز! 👑',
          'براعة مطلقة! 💎',
          'أنت مشتعل! 🔥',
          'أتقنته! 🏆',
        ],
      },

      // Results Screen
      results: {
        title: 'اكتمل الاختبار!',
        score: 'درجتك',
        percentage: '{percent}%',
        pointsEarned: 'كسبت {points} نقطة',
        timeTaken: 'الوقت: {time}',
        maxStreak: 'أفضل تسلسل: {count}',
        questionsBreakdown: 'تفصيل الأسئلة',
        correct: '{count} صحيح ✅',
        incorrect: '{count} خاطئ ❌',
        skipped: '{count} تم تخطيها ⏭️',
        reviewIncorrect: 'مراجعة الإجابات الخاطئة',
        reviewAll: 'مراجعة جميع الإجابات',
        tryAgain: 'حاول مرة أخرى',
        createNew: 'إنشاء اختبار جديد',
        share: 'مشاركة النتائج',
        improvements: 'مجالات التحسين',
        strengths: 'نقاط قوتك',
        recommendations: 'موصى به لك',
        keepLearning: 'متابعة التعلم',
      },

      // Empty States
      emptyStates: {
        noQuizzes: {
          title: 'لا توجد اختبارات بعد!',
          subtitle: 'أنشئ أول اختبار لك لبدء التعلم',
        },
        noRecentQuizzes: {
          title: 'لا توجد اختبارات حديثة',
          subtitle: 'أكمل اختباراً لرؤية تقدمك هنا',
        },
        noIncorrectAnswers: {
          title: 'درجة مثالية!',
          subtitle: 'أجبت على كل شيء بشكل صحيح. مذهل!',
        },
      },

      // Buttons
      buttons: {
        startQuiz: 'بدء الاختبار',
        continueQuiz: 'متابعة الاختبار',
        retakeQuiz: 'إعادة الاختبار',
        viewResults: 'عرض النتائج',
        goBack: 'رجوع',
        close: 'إغلاق',
        gotIt: 'فهمت',
        skipExplanation: 'تخطي الشرح',
        watchVideo: 'مشاهدة الشرح',
      },

      // Alerts
      alerts: {
        quizComplete: {
          title: 'اكتمل الاختبار!',
          message: 'عمل رائع! شاهد نتائجك المفصلة.',
        },
        exitQuiz: {
          title: 'الخروج من الاختبار؟',
          message: 'سيتم حفظ تقدمك. يمكنك المتابعة لاحقاً.',
          confirm: 'خروج',
          cancel: 'متابعة',
        },
        timeUp: {
          title: 'انتهى الوقت!',
          message: 'تم إرسال إجاباتك.',
        },
      },

      // Progress messages
      progress: {
        firstQuestion: 'هيا بنا! السؤال 1/10 🚀',
        midQuiz: 'أنت في منتصف الطريق! استمر! 💪',
        almostDone: 'اقتربنا! فقط {count} أسئلة متبقية',
        lastQuestion: 'السؤال الأخير! يمكنك فعلها! 🎯',
      },

      // Video explanations
      videoExplanation: {
        title: 'الشرح',
        skipButton: 'تخطي',
      },

      // Loading states
      loading: {
        generatingQuiz: 'إنشاء الاختبار الخاص بك...',
        loadingQuestions: 'تحميل الأسئلة...',
        submittingAnswers: 'إرسال إجاباتك...',
        savingResults: 'حفظ نتائجك...',
      },

      // Error messages
      errors: {
        failedToLoad: 'فشل تحميل الاختبار. يرجى المحاولة مرة أخرى.',
        failedToSubmit: 'فشل إرسال الإجابات. يرجى المحاولة مرة أخرى.',
        noQuestions: 'لا توجد أسئلة متاحة لهذا الاختبار.',
        invalidQuiz: 'هذا الاختبار لم يعد متاحاً.',
        apiTimeout: 'استغرق الطلب وقتاً طويلاً جداً. يرجى التحقق من اتصال الإنترنت والمحاولة مرة أخرى.',
        networkError: 'مشكلة في اتصال الشبكة. يرجى التحقق من اتصال الإنترنت والمحاولة مرة أخرى.',
        quizGenerationFailed: 'فشل إنشاء الاختبار لـ "{topic}". قد يكون خدمة الذكاء الاصطناعي غير متاحة. يرجى المحاولة مرة أخرى أو اختيار موضوع مختلف.',
        progressSyncFailed: 'فشل مزامنة تقدمك. لا تقلق - إجاباتك محفوظة. سنحاول المزامنة تلقائياً مرة أخرى.',
        navigationFailed: 'فشل التنقل إلى الشاشة التالية. يرجى العودة والمحاولة مرة أخرى.',
        missingQuizData: 'بيانات الاختبار غير موجودة. قد يكون هذا الاختبار قد حُذف أو غير موجود. يرجى العودة واختيار اختبار مختلف.',
        invalidQuizData: 'هذا الاختبار يحتوي على بيانات غير صالحة ولا يمكن عرضه. يرجى الاتصال بالدعم.',
        missingSessionCode: 'مطلوب رمز الجلسة للانضمام إلى الاختبار. يرجى التحقق من رابط الدعوة والمحاولة مرة أخرى.',
        corruptedQuizData: 'بيانات هذا الاختبار تبدو تالفة. يرجى الاتصال بالدعم للحصول على المساعدة.',
        apiServerError: 'حدث خطأ في الخادم. يرجى المحاولة مرة أخرى لاحقاً.',
        badRequest: 'طلب غير صالح. يرجى التحقق من الإدخال والمحاولة مرة أخرى.',
        unauthorized: 'تحتاج إلى تسجيل الدخول مرة أخرى. قد تكون جلستك قد انتهت.',
        forbidden: 'ليس لديك إذن للوصول إلى هذا الاختبار.',
        notFound: 'الاختبار غير موجود. قد يكون قد حُذف أو الرابط غير صحيح.',
        tooManyRequests: 'طلبات كثيرة جداً. يرجى الانتظار قليلاً والمحاولة مرة أخرى.',
        serviceUnavailable: 'الخادم غير متاح مؤقتاً. يرجى المحاولة مرة أخرى في بضع دقائق.',
        authenticationRequired: 'مطلوب المصادقة',
        connectionIssue: 'مشكلة الاتصال',
        generationFailed: 'فشل الإنشاء',
        syncIssue: 'مشكلة المزامنة',
        navigationError: 'خطأ التنقل',
        notFoundError: 'غير موجود',
        dataError: 'خطأ البيانات',
        serverError: 'خطأ الخادم',
        error: 'خطأ',
        unknownError: 'حدث خطأ غير متوقع. يرجى المحاولة مرة أخرى.',
      },

      // Validation Messages (Arabic)
      validation: {
        quizMetadataMissing: 'بيانات التعريف الاختبار مفقودة',
        requiredFieldMissing: 'الحقل المطلوب \'{field}\' مفقود أو غير صالح',
        numberOfQuestionsInvalid: 'numberOfQuestions مفقود أو غير صالح',
        numberOfQuestionsRange: 'numberOfQuestions يجب أن يكون بين 1 و 100',
        timeLimitInvalid: 'timeLimit يجب أن يكون رقماً موجباً',
        fieldMustBeBoolean: 'الحقل \'{field}\' يجب أن يكون منطقي (boolean)',
        invalidDifficulty: 'مستوى صعوبة غير صالح: {difficulty}',
        questionDataMissing: 'بيانات السؤال مفقودة',
        questionIdMissing: 'معرف السؤال مفقود',
        questionTextMissing: 'نص السؤال مفقود أو فارغ',
        questionTextTooShort: 'نص السؤال يبدو قصيراً جداً',
        questionTextTooLong: 'نص السؤال طويل جداً',
        questionOptionsMissing: 'خيارات السؤال مفقودة أو غير صالحة',
        questionMinOptions: 'يجب أن يحتوي السؤال على خيارين على الأقل',
        questionMaxOptions: 'يحتوي السؤال على أكثر من 6 خيارات',
        optionMissing: 'الخيار {index} مفقود أو فارغ',
        correctAnswerMissing: 'الإجابة الصحيحة مفقودة',
        correctAnswerInvalid: 'الإجابة الصحيحة يجب أن تكون نصاً أو رقماً',
        correctAnswerOutOfRange: 'فهرس الإجابة الصحيحة خارج النطاق',
        correctAnswerNotInOptions: 'الإجابة الصحيحة غير موجودة في مصفوفة الخيارات',
        explanationInvalid: 'الشرح يجب أن يكون نصاً',
        explanationTooLong: 'الشرح طويل جداً',
        pointsInvalid: 'النقاط يجب أن تكون رقماً موجباً',
        questionsNotArray: 'الأسئلة يجب أن تكون مصفوفة',
        questionsEmpty: 'مصفوفة الأسئلة فارغة',
        apiResponseMissing: 'استجابة API مفقودة',
        apiResponseMissingSuccess: 'مؤشر النجاح مفقود في استجابة API',
        expectedFieldMissing: 'الحقل المتوقع \'{field}\' مفقود من استجابة API',
        sessionCodeInvalid: 'رمز الجلسة مفقود أو غير صالح',
        sessionCodeEmpty: 'رمز الجلسة فارغ',
        sessionCodeTooShort: 'رمز الجلسة يبدو قصيراً جداً',
        sessionCodeTooLong: 'رمز الجلسة يبدو طويلاً جداً',
        submissionMissing: 'بيانات الإرسال مفقودة',
        completedQuestionsInvalid: 'completedQuestions يجب أن تكون مصفوفة',
        noQuestionsCompleted: 'لم يتم إكمال أي أسئلة',
        completedQuestionMissingId: 'سؤال مكتمل {index}: المعرف مفقود',
        completedQuestionMissingAnswer: 'سؤال مكتمل {index}: userAnswer مفقود',
        timeSpentInvalid: 'timeSpent يجب أن يكون رقماً موجباً',
      },

      // Skip Validation Messages (Arabic)
      skipValidation: {
        cannotSkip: 'لا يمكن التخطي',
        skipQuizRequirements: 'متطلبات الاختبار غير محققة',
        noSkipPermission: 'ليس لديك إذن لتخطي هذا الاختبار',
        skipConfirmationFailed: 'فشل تأكيد التخطي',
        skipWarning: '⚠️ تحذير التخطي',
        confirmSkip: 'تأكيد التخطي',
        skipConfirmMessage: 'هل أنت متأكد من أنك تريد تخطي هذا الاختبار؟ سيتم إرسال إجاباتك الحالية.',
        questionsAnswered: 'الأسئلة المجابة: {answered}/{total}',
        currentScoreLabel: 'الدرجة الحالية: {score}%',
        projectedScoreLabel: 'الدرجة المتوقعة: {score}%',
        projectedScore: 'الدرجة النهائية المتوقعة: {score}%',
        continueQuiz: 'متابعة الاختبار',
        proceedToSkip: 'المتابعة للتخطي',
        cancel: 'إلغاء',
        confirmSkipButton: 'تأكيد التخطي',
        skipQuiz: 'تخطي الاختبار',
      },

      // Accessibility Labels (Arabic)
      accessibility: {
        quizHeader: 'رأس الاختبار',
        closeQuiz: 'إغلاق الاختبار',
        closeQuizHint: 'الخروج من الاختبار والعودة إلى الشاشة السابقة',
        skipQuiz: 'تخطي الاختبار',
        skipQuizHint: 'الخروج من الاختبار دون إكماله',
        questionProgress: 'السؤال {current} من {total}',
        questionText: 'السؤال: {text}',
        answerOption: 'خيار الإجابة {index}: {text}',
        timer: 'المؤقت: {time} متبقي',
        scoreDisplay: 'الدرجة: {score} بالمئة',
        streakDisplay: 'التسلسل: {count} إجابات صحيحة',
        correctAnswer: 'إجابة صحيحة',
        incorrectAnswer: 'إجابة خاطئة',
        skippedQuestion: 'سؤال تم تخطيه',
        reviewButton: 'مراجعة الإجابات',
        resultsScreen: 'شاشة نتائج الاختبار',
        leaderboard: 'لوحة الصدارة',
        statistics: 'إحصائيات الاختبار',
        settings: 'إعدادات الاختبار',
        themePicker: 'مختار سمة الاختبار',
        soundControls: 'إعدادات الصوت',
        vibrationControls: 'إعدادات الاهتزاز',
        bookmarkButton: 'وضع علامة على السؤال',
        bookmarkButtonHint: 'وضع علامة على هذا السؤال للمراجعة لاحقاً',
        shareButton: 'مشاركة النتائج',
        exportButton: 'تصدير النتائج',
        retryButton: 'إعادة محاولة الاختبار',
        nextQuestion: 'السؤال التالي',
        previousQuestion: 'السؤال السابق',
        playVideo: 'تشغيل فيديو الشرح',
        pauseVideo: 'إيقاف الفيديو مؤقتاً',
        muteAudio: 'كتم الصوت',
        unmuteAudio: 'تفعيل الصوت',
      },

      // Achievement and Gamification (Arabic)
      achievements: {
        levelUp: 'مستوى أعلى! 🎉',
        newLevel: 'لقد وصلت إلى المستوى {level}!',
        streakBonus: 'مكافأة التسلسل! 🔥',
        perfectScore: 'درجة مثالية! 💯',
        speedMaster: 'سيد السرعة! ⚡',
        quizChampion: 'بطل الاختبار! 🏆',
        knowledgeSeeker: 'الباحث عن المعرفة 📚',
        persistenceAward: 'جائزة الإصرار 💪',
        accuracyMaster: 'سيد الدقة 🎯',
        learningStreak: 'تسلسل التعلم 🌟',
        socialLearner: 'المتعلم الاجتماعي 👥',
        nightOwl: 'البومة الليلية 🦉',
        earlyBird: 'الطائر المبكر 🐦',
        weekendWarrior: 'محارب عطلة نهاية الأسبوع ⚔️',
        dailyDriver: 'المستخدم اليومي 🚗',
        milestoneReached: 'تم الوصول إلى المعلم! 🎯',
        pointsEarned: 'كسبت {points} نقطة!',
        badgeUnlocked: 'شارة مفتوحة: {badge}',
        achievementUnlocked: 'إنجاز مفتوح: {achievement}',
      },

      // Notification Messages (Arabic)
      notifications: {
        quizReminder: 'تذكير بالاختبار: لا تنس إكمال اختبارك!',
        dailyChallenge: 'التحدي اليومي متاح! 🎯',
        streakWarning: 'تسلسلك سينتهي قريباً! استمر!',
        newAchievement: 'إنجاز جديد مفتوح! 🏆',
        leaderboardUpdate: 'تم تحديث لوحة الصدارة! تحقق من ترتيبك.',
        friendCompleted: 'أكمل صديقك اختباراً! هل تريد تحديه؟',
        weeklyReport: 'تقرير التعلم الأسبوعي جاهز!',
        newQuizAvailable: 'اختبار جديد متاح: {topic}',
        quizExpired: 'انتهت جلسة الاختبار.',
        timeWarning: '⏰ الوقت ينفد! {time} ثانية متبقية.',
        timeWarningCritical: '⏰ حرج! فقط {time} ثانية متبقية!',
      },

      // Settings and Preferences (Arabic)
      settings: {
        quizSettings: 'إعدادات الاختبار',
        generalSettings: 'الإعدادات العامة',
        soundSettings: 'إعدادات الصوت',
        vibrationSettings: 'إعدادات الاهتزاز',
        themeSettings: 'إعدادات السمة',
        accessibilitySettings: 'إعدادات إمكانية الوصول',
        languageSettings: 'إعدادات اللغة',
        soundEnabled: 'مؤثرات صوتية',
        soundEnabledDescription: 'تشغيل أصوات للإجابات الصحيحة/الخاطئة',
        vibrationEnabled: 'الاهتزاز',
        vibrationEnabledDescription: 'الاهتزاز للإجابات الصحيحة/الخاطئة',
        hapticFeedback: 'الملاحظات اللمسية',
        hapticFeedbackDescription: 'استخدام الملاحظات اللمسية للتفاعلات',
        autoPlayVideo: 'التشغيل التلقائي للفيديوهات',
        autoPlayVideoDescription: 'تشغيل فيديوهات الشرح تلقائياً',
        showTimer: 'عرض المؤقت',
        showTimerDescription: 'عرض المؤقت أثناء الاختبار',
        showProgress: 'عرض التقدم',
        showProgressDescription: 'عرض مؤشر تقدم الأسئلة',
        showStreak: 'عرض التسلسل',
        showStreakDescription: 'عداد التسلسل الحالي',
        enableAnimations: 'تفعيل الرسوم المتحركة',
        enableAnimationsDescription: 'عرض الرسوم المتحركة والانتقالات',
        reduceMotion: 'تقليل الحركة',
        reduceMotionDescription: 'تقليل الرسوم المتحركة لإمكانية الوصول',
        fontSize: 'حجم الخط',
        fontSizeDescription: 'ضبط حجم النص للأسئلة والإجابات',
        fontSizeSmall: 'صغير',
        fontSizeMedium: 'متوسط',
        fontSizeLarge: 'كبير',
        fontSizeExtraLarge: 'كبير جداً',
        theme: 'سمة الاختبار',
        themeDescription: 'اختر مظهر الاختبار المفضل لديك',
        themeLight: 'فاتح',
        themeDark: 'داكن',
        themeSystem: 'افتراضي النظام',
      },

      // Time and Duration (Arabic)
      time: {
        seconds: '{seconds}ث',
        minutes: '{minutes}د',
        minutesSeconds: '{minutes}د {seconds}ث',
        hours: '{hours}س',
        hoursMinutes: '{hours}س {minutes}د',
        hoursMinutesSeconds: '{hours}س {minutes}د {seconds}ث',
        timeRemaining: '{time} متبقي',
        timeElapsed: '{time} منقضي',
        lessThanMinute: 'أقل من دقيقة',
        aboutMinute: 'حوالي دقيقة',
        aboutMinutes: 'حوالي {minutes} دقيقة',
        aboutHour: 'حوالي ساعة',
        aboutHours: 'حوالي {hours} ساعة',
        oneDay: 'يوم واحد',
        days: '{days} يوم',
        oneWeek: 'أسبوع واحد',
        weeks: '{weeks} أسبوع',
        oneMonth: 'شهر واحد',
        months: '{months} شهر',
        justNow: 'الآن',
        ago: 'منذ {time}',
        in: 'خلال {time}',
      },

      // Numbers and Formatting (Arabic)
      numbers: {
        percentage: '{percent}%',
        points: '{points} نقطة',
        score: '{score}%',
        decimal: '{number}',
        integer: '{number}',
        currency: '{amount} $',
        numberPerTotal: '{current}/{total}',
        questionsPerMinute: '{qpm} سؤال/د',
        accuracyRate: 'دقة {accuracy}%',
        completionRate: 'إكمال {completion}%',
        largeThousands: '{thousands}ألف',
        largeMillions: '{millions}مليون',
      },

      // Language settings
      language: {
        selectLanguage: 'اختر اللغة',
        languageChanged: 'تم تغيير اللغة إلى {language}',
        currentLanguage: 'اللغة الحالية',
      },
    },
  },
};

/**
 * Initialize i18next with configuration
 */
export const initI18n = async (savedLanguage?: string): Promise<void> => {
  // Get device language with fallback for web/development environments.
  // expo-localization >= 16 (SDK 57) removed the `locale` constant — use
  // getLocales(); the old `Localization.locale` read was a TS error AND a
  // silent runtime undefined (device language never detected).
  const deviceLanguage = Localization.getLocales()?.[0]?.languageCode ?? 'en';
  const fallbackLanguage = getFallbackLanguage(savedLanguage || deviceLanguage);

  await i18n.use(initReactI18next).init({
    // i18next 26 only supports the v4 JSON format; the legacy 'v3' value
    // here was a TS error (suite could not compile) and a runtime no-op.
    compatibilityJSON: 'v4',
    lng: savedLanguage || fallbackLanguage,
    fallbackLng: 'en',
    resources: translationResources,
    interpolation: {
      escapeValue: false, // React already handles escaping
    },
    react: {
      useSuspense: false,
    },
  });
};

/**
 * Get all supported languages
 */
export const getSupportedLanguages = (): SupportedLanguage[] => {
  return SUPPORTED_LANGUAGES;
};

/**
 * Check if a language is RTL
 */
export const isLanguageRTL = (languageCode?: string): boolean => {
  const lang = languageCode || i18n.language;
  const language = SUPPORTED_LANGUAGES.find(l => l.code === lang);
  return language?.isRTL || false;
};

/**
 * Get quiz translations for a specific language
 */
export const getQuizTranslations = (languageCode: string) => {
  const fallbackCode = getFallbackLanguage(languageCode);
  return translationResources[fallbackCode]?.translation || translationResources.en.translation;
};

/**
 * Get fallback language (defaults to English for unsupported languages)
 */
export const getFallbackLanguage = (languageCode?: string): string => {
  if (!languageCode) return 'en';

  const supportedCodes = SUPPORTED_LANGUAGES.map(lang => lang.code);
  return supportedCodes.includes(languageCode) ? languageCode : 'en';
};

/**
 * Change current language
 */
export const changeLanguage = async (languageCode: string): Promise<void> => {
  if (!SUPPORTED_LANGUAGES.some(lang => lang.code === languageCode)) {
    console.warn(`Unsupported language code: ${languageCode}`);
    return;
  }

  await i18n.changeLanguage(languageCode);

  // Save to AsyncStorage
  try {
    await AsyncStorage.setItem('app_language', languageCode);
  } catch (error) {
    console.error('Failed to save language preference:', error);
  }
};

/**
 * Get current language
 */
export const getCurrentLanguage = (): string => {
  return i18n.language;
};

// Export i18n instance for direct use
export { i18n };