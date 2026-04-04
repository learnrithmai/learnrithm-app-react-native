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

  // Error messages
  errors: {
    failedToLoad: 'Failed to load quiz. Please try again.',
    failedToSubmit: 'Failed to submit answers. Please try again.',
    noQuestions: 'No questions available for this quiz.',
    invalidQuiz: 'This quiz is no longer available.',
  },
};
