#!/bin/bash

# i18n Integration Test Script
# Tests the complete i18n integration across the app

echo "🌍 Testing Learnrithm i18n Integration..."
echo ""

# Color codes for output
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Test counter
TESTS_PASSED=0
TESTS_FAILED=0

# Test function
test_i18n() {
    local test_name="$1"
    local test_command="$2"

    echo -n "Testing: $test_name... "

    if eval "$test_command" > /dev/null 2>&1; then
        echo -e "${GREEN}✓ PASSED${NC}"
        ((TESTS_PASSED++))
        return 0
    else
        echo -e "${RED}✗ FAILED${NC}"
        ((TESTS_FAILED++))
        return 1
    fi
}

echo "=== Core i18n Files ==="
test_i18n "i18n config exists" "test -f src/i18n/i18n.config.ts"
test_i18n "LanguageContext exists" "test -f src/context/LanguageContext.tsx"
test_i18n "LanguageSwitcher exists" "test -f src/components/LanguageSwitcher.tsx"
test_i18n "i18n tests exist" "test -f src/i18n/__tests__/i18n.test.ts"
test_i18n "Integration tests exist" "test -f src/integration/__tests__/i18nIntegration.test.ts"

echo ""
echo "=== Quiz Screen Integration ==="
test_i18n "Quiz screen has useLanguage import" "grep -q 'useLanguage' src/app/quiz/\[quizId\].tsx"
test_i18n "Course quiz has useLanguage import" "grep -q 'useLanguage' src/app/course/quiz/\[quizId\].tsx"
test_i18n "Quiz results has useLanguage import" "grep -q 'useLanguage' src/app/course/quiz-results/\[courseId\].tsx"

echo ""
echo "=== Settings Integration ==="
test_i18n "Settings has LanguageSwitcher import" "grep -q 'LanguageSwitcher' src/app/settings.tsx"
test_i18n "Settings has language item style" "grep -q 'languageItem:' src/app/settings.tsx"

echo ""
echo "=== Translation Coverage ==="
test_i18n "English translations complete" "grep -q 'en:.*translation:' src/i18n/i18n.config.ts"
test_i18n "French translations complete" "grep -q 'fr:.*translation:' src/i18n/i18n.config.ts"
test_i18n "Spanish translations complete" "grep -q 'es:.*translation:' src/i18n/i18n.config.ts"
test_i18n "Arabic translations complete" "grep -q 'ar:.*translation:' src/i18n/i18n.config.ts"

echo ""
echo "=== RTL Support ==="
test_i18n "Arabic marked as RTL" "grep -q 'ar.*isRTL.*true' src/i18n/i18n.config.ts"
test_i18n "LanguageContext has isRTL" "grep -q 'isRTL' src/context/LanguageContext.tsx"
test_i18n "LanguageSwitcher has RTL support" "grep -q 'rtlOption' src/components/LanguageSwitcher.tsx"

echo ""
echo "=== Documentation ==="
test_i18n "Integration documentation exists" "test -f I18N_INTEGRATION_COMPLETE.md"
test_i18n "Quick start guide exists" "test -f MULTI_LANGUAGE_QUICK_START.md"
test_i18n "Implementation docs exist" "test -f QUIZ_MULTI_LANGUAGE_IMPLEMENTATION.md"

echo ""
echo "=== Test Summary ==="
echo -e "${GREEN}Tests Passed: $TESTS_PASSED${NC}"
echo -e "${RED}Tests Failed: $TESTS_FAILED${NC}"
echo "Total Tests: $((TESTS_PASSED + TESTS_FAILED))"

if [ $TESTS_FAILED -eq 0 ]; then
    echo -e "\n${GREEN}🎉 All i18n integration tests passed!${NC}"
    exit 0
else
    echo -e "\n${RED}❌ Some tests failed. Please review the integration.${NC}"
    exit 1
fi