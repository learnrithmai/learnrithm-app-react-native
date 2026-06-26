#!/bin/bash

# E2E Test Validation Script
# This script validates that the E2E test suite is properly configured

echo "🧪 Validating E2E Test Suite Configuration..."
echo ""

# Check if test file exists
if [ -f "e2e/quizFlow.e2e.ts" ]; then
    echo "✓ Test file exists: e2e/quizFlow.e2e.ts"
else
    echo "✗ Test file not found: e2e/quizFlow.e2e.ts"
    exit 1
fi

# Check if utilities file exists
if [ -f "e2e/quizTestUtils.ts" ]; then
    echo "✓ Utilities file exists: e2e/quizTestUtils.ts"
else
    echo "✗ Utilities file not found: e2e/quizTestUtils.ts"
    exit 1
fi

# Check if documentation exists
if [ -f "e2e/E2E_TEST_SUITE_README.md" ]; then
    echo "✓ Documentation exists: e2e/E2E_TEST_SUITE_README.md"
else
    echo "✗ Documentation not found: e2e/E2E_TEST_SUITE_README.md"
    exit 1
fi

# Count test suites
TEST_SUITES=$(grep -c "describe(" e2e/quizFlow.e2e.ts || true)
echo "✓ Found $TEST_SUITES test suites"

# Count test cases
TEST_CASES=$(grep -c "it(" e2e/quizFlow.e2e.ts || true)
echo "✓ Found $TEST_CASES test cases"

# Validate test categories
CATEGORIES=(
    "Complete Quiz Taking Flow"
    "Lesson to Quiz Navigation"
    "Progress Persistence Across Sessions"
    "Error Handling Scenarios"
    "Accessibility Validation"
    "Performance Validation"
    "Integration Tests"
    "Edge Cases and Boundary Conditions"
)

echo ""
echo "📋 Test Categories:"
for category in "${CATEGORIES[@]}"; do
    if grep -q "$category" e2e/quizFlow.e2e.ts; then
        echo "  ✓ $category"
    else
        echo "  ✗ $category (missing)"
    fi
done

# Check Jest configuration
if grep -q "e2e.*e2e.ts" jest.config.js; then
    echo "✓ Jest configuration includes E2E test pattern"
else
    echo "✗ Jest configuration missing E2E test pattern"
fi

# Check dependencies
echo ""
echo "📦 Checking dependencies..."

if grep -q "@testing-library/react-native" package.json; then
    echo "✓ @testing-library/react-native is installed"
else
    echo "✗ @testing-library/react-native not found"
fi

if grep -q "jest" package.json; then
    echo "✓ Jest is installed"
else
    echo "✗ Jest not found"
fi

echo ""
echo "🎉 E2E Test Suite Validation Complete!"
echo ""
echo "Test Statistics:"
echo "  - Test Suites: $TEST_SUITES"
echo "  - Test Cases: $TEST_CASES"
echo "  - Categories: ${#CATEGORIES[@]}"
echo ""
echo "To run the E2E tests:"
echo "  npm test -- e2e/quizFlow.e2e.ts"
echo ""
echo "For more information, see: e2e/E2E_TEST_SUITE_README.md"