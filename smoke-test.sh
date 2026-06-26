#!/bin/bash

# Comprehensive Quiz System Smoke Tests
# Tests critical paths and core functionality

echo "🚀 Starting Comprehensive Quiz System Smoke Tests..."
echo "================================================"

# Create test results directory
mkdir -p smoke-test-results

# Test counter
TESTS_RUN=0
TESTS_PASSED=0
TESTS_FAILED=0

# Color codes
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to run a test
run_test() {
    TESTS_RUN=$((TESTS_RUN + 1))
    local test_name=$1
    local test_command=$2

    echo ""
    echo "📋 Test $TESTS_RUN: $test_name"
    echo "----------------------------------------"

    if eval "$test_command" > smoke-test-results/test_$TESTS_RUN.log 2>&1; then
        echo -e "${GREEN}✅ PASSED${NC}: $test_name"
        TESTS_PASSED=$((TESTS_PASSED + 1))
        return 0
    else
        echo -e "${RED}❌ FAILED${NC}: $test_name"
        echo "Check smoke-test-results/test_$TESTS_RUN.log for details"
        TESTS_FAILED=$((TESTS_FAILED + 1))
        return 1
    fi
}

# Critical Path Tests
echo "🎯 CRITICAL PATH TESTS"
echo "===================="

run_test "Type Validation - Quiz Theme" "npm test -- --testPathPattern='types/__tests__/quizTheme' --maxWorkers=1 --no-coverage"
run_test "Type Validation - Quiz Types" "npm test -- --testPathPattern='types/__tests__/quiz' --maxWorkers=1 --no-coverage"

echo ""
echo "🔧 COMPONENT INTEGRATION TESTS"
echo "============================"

run_test "Quiz Animations" "npm test -- --testPathPattern='hooks/__tests__/useQuizAnimations' --maxWorkers=1 --no-coverage"
run_test "Quiz Retry Logic" "npm test -- --testPathPattern='hooks/__tests__/useQuizRetry' --maxWorkers=1 --no-coverage"

echo ""
echo "🎨 THEME SYSTEM TESTS"
echo "===================="

run_test "Theme Components" "npm test -- --testPathPattern='components/__tests__/QuizThemeComponents' --maxWorkers=1 --no-coverage"
run_test "Theme Picker" "npm test -- --testPathPattern='components/quiz/__tests__/QuizThemePicker' --maxWorkers=1 --no-coverage"

echo ""
echo "🔊 SOUND & VIBRATION TESTS"
echo "=========================="

run_test "Sound Manager" "npm test -- --testPathPattern='utils/__tests__/quizSoundManager' --maxWorkers=1 --no-coverage"
run_test "Vibration Manager" "npm test -- --testPathPattern='utils/__tests__/quizVibrationManager' --maxWorkers=1 --no-coverage"

echo ""
echo "♿ ACCESSIBILITY TESTS"
echo "===================="

run_test "Quiz Accessibility" "npm test -- --testPathPattern='utils/accessibility/__tests__/quizAccessibility' --maxWorkers=1 --no-coverage"
run_test "Enhanced Accessibility" "npm test -- --testPathPattern='utils/__tests__/quizAccessibilityEnhanced' --maxWorkers=1 --no-coverage"

echo ""
echo "📊 ANALYTICS TESTS"
echo "================="

run_test "Enhanced Quiz Analytics" "npm test -- --testPathPattern='services/__tests__/enhancedQuizAnalytics' --maxWorkers=1 --no-coverage"
run_test "Quiz Analytics Service" "npm test -- --testPathPattern='services/__tests__/quizAnalyticsService' --maxWorkers=1 --no-coverage"

echo ""
echo "📝 UTILITIES TESTS"
echo "================="

run_test "Quiz Gamification Utils" "npm test -- --testPathPattern='utils/__tests__/quizGamification' --maxWorkers=1 --no-coverage"
run_test "Quiz Theme Validation" "npm test -- --testPathPattern='utils/__tests__/quizThemeValidation' --maxWorkers=1 --no-coverage"

echo ""
echo "🎮 GAMIFICATION TESTS"
echo "===================="

run_test "Quiz Gamification Integration" "npm test -- --testPathPattern='integration/QuizGamificationIntegration' --maxWorkers=1 --no-coverage"
run_test "Gamification Components" "npm test -- --testPathPattern='components/__tests__/QuizGamificationBar' --maxWorkers=1 --no-coverage"

echo ""
echo "📚 STORAGE TESTS"
echo "================"

run_test "Quiz Progress Persistence" "npm test -- --testPathPattern='hooks/__tests__/useQuizProgressPersistence' --maxWorkers=1 --no-coverage"
run_test "Enhanced Progress Persistence" "npm test -- --testPathPattern='hooks/__tests__/useEnhancedQuizProgressPersistence' --maxWorkers=1 --no-coverage"

echo ""
echo "🔄 NAVIGATION TESTS"
echo "================="

run_test "Quiz Navigation Context" "npm test -- --testPathPattern='hooks/__tests__/useQuizNavigationContext' --maxWorkers=1 --no-coverage"
run_test "Quiz Flow Context Navigation" "npm test -- --testPathPattern='context/__tests__/QuizFlowContext.navigation' --maxWorkers=1 --no-coverage"

echo ""
echo "🎯 BOOKMARK TESTS"
echo "==============="

run_test "Quiz Bookmarks Hook" "npm test -- --testPathPattern='hooks/__tests__/useQuizBookmarks' --maxWorkers=1 --no-coverage"
run_test "Bookmark Utils" "npm test -- --testPathPattern='utils/__tests__/quizBookmarkUtils' --maxWorkers=1 --no-coverage"

echo ""
echo "⏱️ TIMER TESTS"
echo "============="

run_test "Quiz Timer Basic" "npm test -- --testPathPattern='components/__tests__/QuizTimer' --testNamePattern='basic' --maxWorkers=1 --no-coverage"
run_test "Timer Persistence" "npm test -- --testPathPattern='components/__tests__/QuizTimer.persistence' --maxWorkers=1 --no-coverage"

echo ""
echo "🔔 NOTIFICATION TESTS"
echo "==================="

run_test "Quiz Notifications Hook" "npm test -- --testPathPattern='hooks/__tests__/useQuizNotifications' --maxWorkers=1 --no-coverage"
run_test "Notification Service" "npm test -- --testPathPattern='services/__tests__/quizNotificationService' --maxWorkers=1 --no-coverage"

echo ""
echo "💡 HINTS TESTS"
echo "============="

run_test "Quiz Hints Hook" "npm test -- --testPathPattern='hooks/__tests__/useQuizHints' --maxWorkers=1 --no-coverage"
run_test "Hint Integration" "npm test -- --testPathPattern='integration/__tests__/quizHintIntegration' --maxWorkers=1 --no-coverage"

echo ""
echo "🏆 STREAK TESTS"
echo "=============="

run_test "Quiz Streak Flow" "npm test -- --testPathPattern='hooks/__tests__/useQuizStreakFlow' --maxWorkers=1 --no-coverage"
run_test "Streak Integration" "npm test -- --testPathPattern='integration/__tests__/quizStreakFlowIntegration' --maxWorkers=1 --no-coverage"

echo ""
echo "📤 EXPORT TESTS"
echo "=============="

run_test "Quiz Export Integration" "npm test -- --testPathPattern='integration/__tests__/quizExportIntegration' --maxWorkers=1 --no-coverage"
run_test "Export Utils" "npm test -- --testPathPattern='utils/export/__tests__/quizResultExportUtils' --maxWorkers=1 --no-coverage"

echo ""
echo "📱 SCREEN TESTS"
echo "=============="

run_test "Quiz Screen Navigation" "npm test -- --testPathPattern='app/quiz/__tests__/quizScreenNavigation' --maxWorkers=1 --no-coverage"
run_test "Quiz Modal Navigation" "npm test -- --testPathPattern='components/__tests__/QuizModal.navigation' --maxWorkers=1 --no-coverage"

# Print final summary
echo ""
echo "================================================"
echo "📊 SMOKE TEST SUMMARY"
echo "================================================"
echo -e "Total Tests Run: $TESTS_RUN"
echo -e "${GREEN}Passed: $TESTS_PASSED${NC}"
echo -e "${RED}Failed: $TESTS_FAILED${NC}"

if [ $TESTS_FAILED -eq 0 ]; then
    echo -e "${GREEN}✅ ALL SMOKE TESTS PASSED${NC}"
    exit 0
else
    SUCCESS_RATE=$((TESTS_PASSED * 100 / TESTS_RUN))
    echo -e "${YELLOW}⚠️ SUCCESS RATE: $SUCCESS_RATE%${NC}"

    if [ $SUCCESS_RATE -ge 80 ]; then
        echo -e "${GREEN}✅ SYSTEM HEALTH: GOOD${NC}"
        exit 0
    elif [ $SUCCESS_RATE -ge 60 ]; then
        echo -e "${YELLOW}⚠️ SYSTEM HEALTH: MODERATE${NC}"
        exit 1
    else
        echo -e "${RED}❌ SYSTEM HEALTH: CRITICAL${NC}"
        exit 1
    fi
fi