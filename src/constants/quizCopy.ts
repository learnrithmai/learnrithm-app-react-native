/**
 * Quiz Copy Text
 *
 * Encouraging, fun, student-friendly copy for the quiz feature.
 * Avoids generic AI-generated language.
 */

export const quizCopy = {
  // Screen titles
  screenTitles: {
    quizHome: 'Quiz Time!',
    quizTaking: 'Let\'s Go!',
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
    years: Array.from({ length: 7 }, (_, i) => (2026 - i).toString()),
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
  },

  // Answer Feedback
  feedback: {
    correct: [
      'Nailed it! 🎯',
      'You\'re crushing it! 💪',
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
    autoPlay: true,
  },

  // Loading states
  loading: {
    generatingQuiz: 'Creating your quiz...',
    loadingQuestions: 'Loading questions...',
    submittingAnswers: 'Submitting your answers...',
    savingResults: 'Saving your results...',
  },

  // Error messages with enhanced user-friendly guidance
  errors: {
    failedToLoad: 'We couldn\'t load this quiz. Please try refreshing the page. If the problem persists, your internet connection might be unstable.',
    failedToSubmit: 'We had trouble submitting your answers. Don\'t worry - your answers are saved! Please try again or check your connection.',
    noQuestions: 'This quiz doesn\'t have any questions yet. It might still be loading, or there could be an issue with the quiz setup.',
    invalidQuiz: 'This quiz is no longer available or has been removed. Please try a different quiz or contact the quiz creator.',
    networkError: 'Network connection issue. Please check your internet and try again. We\'ll save your progress!',
    timeoutError: 'This is taking longer than expected. The request timed out. Please check your connection and try again.',
    sessionExpired: 'Your session has expired. Please log in again to continue.',
    permissionDenied: 'You don\'t have access to this quiz. It might be private or restricted to certain users.',
    quizNotFound: 'We couldn\'t find this quiz. It may have been deleted or the link might be incorrect.',
    serverError: 'Our servers are experiencing issues. Please try again later. We\'re working to fix this!',
    invalidData: 'This quiz has some problems and can\'t be displayed properly. Please try refreshing or contact support.',
    corruptedData: 'This quiz data seems to be corrupted. Try clearing your cache or contact support.',
    missingCode: 'To join a quiz, you need a session code. Please check your invitation link and try again.',
    rateLimited: 'You\'re doing that a bit too fast! Please take a short break and try again.',
    maintenance: 'The service is temporarily unavailable for maintenance. Please try again later. Thanks for your patience!',
    serviceUnavailable: 'The AI service is temporarily unavailable. Please try again later.',
  },

  // Form validation messages
  validation: {
    topicRequired: 'Please enter a topic for your quiz.',
    topicTooShort: 'Topic is too short. Please enter at least 2 characters.',
    topicTooLong: 'Topic is too long. Please keep it under 200 characters.',
    topicInvalidChars: 'Topic contains special characters that aren\'t allowed. Please use only letters, numbers, and basic punctuation.',
    questionCountRequired: 'Please enter the number of questions you want.',
    questionCountInvalid: 'Please enter a valid number for the question count.',
    questionCountTooLow: 'You need at least 1 question for a quiz.',
    questionCountTooHigh: 'For the best experience, quizzes can have up to 100 questions. Consider splitting this into multiple smaller quizzes.',
    questionCountWarning: 'Large quizzes (50+ questions) may take longer to generate and complete. Consider 10-20 questions for the best experience.',
    codeRequired: 'Please enter a quiz code to join a quiz.',
    codeTooShort: 'The code appears too short. Please check your invitation link or ask your teacher for the correct 6-character code.',
    codeTooLong: 'The code appears too long. Please check your invitation link or ask your teacher for the correct 6-character code.',
    codeInvalidChars: 'Quiz codes can only contain letters and numbers (no special characters).',
    examRequired: 'Please select an exam type.',
    yearRequired: 'Please select a year.',
    yearInvalid: 'Year must be between 2016 and 2027.',
  },

  // Network status messages
  network: {
    offline: 'You\'re currently offline. Some features may be limited until you reconnect.',
    poorConnection: 'Your connection seems unstable. We\'re working with limited connectivity.',
    restored: 'You\'re back online! Everything should work normally now.',
    syncing: 'Syncing your progress...',
    syncComplete: 'Your progress has been saved!',
    syncFailed: 'We had trouble syncing, but your answers are saved locally. We\'ll try again later.',
  },

  // Loading messages
  loading: {
    generatingQuiz: 'Creating your quiz... This may take a moment.',
    loadingQuestions: 'Loading questions... Please wait.',
    submittingAnswers: 'Submitting your answers... Almost done!',
    savingResults: 'Saving your results...',
    connecting: 'Connecting to the server...',
    retrying: 'Trying again... ({attempt}/{maxAttempts})',
  },

  // Progress tracking messages
  progress: {
    saving: 'Saving your progress...',
    saved: 'Progress saved!',
    syncError: 'We had trouble saving to the cloud, but your progress is safe locally!',
    resumePrompt: 'You have incomplete progress from {time}. Would you like to continue?',
    resetWarning: 'Are you sure you want to reset your progress? This can\'t be undone.',
  },

  // Recovery suggestions
  recovery: {
    tryAgain: 'Try Again',
    refresh: 'Refresh Page',
    checkConnection: 'Check your internet connection',
    contactSupport: 'Contact Support',
    goBack: 'Go Back',
   clearCache: 'Clear Cache',
    loginAgain: 'Log In Again',
    tryLater: 'Try Again Later',
    chooseDifferent: 'Choose a Different Quiz',
    checkCode: 'Check Your Code',
  },
};
