// Quick test of gamification integration
const { calculateQuizXP, checkLevelUp, checkAchievements } = require('./src/utils/quizGamification.ts');

console.log('Testing gamification integration...');

// Test XP calculation
const xpParams = {
  quizId: 'test-quiz',
  totalQuestions: 10,
  correctAnswers: 8,
  timeSpent: 120,
  difficulty: 'medium',
  currentStreak: 3,
  isPerfectScore: false,
  previousAttempts: 0,
};

try {
  const xpReward = calculateQuizXP(xpParams);
  console.log('XP Reward calculated:', xpReward.totalXP);
  console.log('Breakdown:', xpReward.breakdown);

  // Test level up
  const levelUp = checkLevelUp(0, 600, 1, 500);
  if (levelUp) {
    console.log('Level up detected:', levelUp.newLevel);
  } else {
    console.log('No level up');
  }

  console.log('Gamification integration test passed!');
} catch (error) {
  console.error('Test failed:', error);
  process.exit(1);
}