#!/bin/bash

# Notification Integration Verification Script
# Checks that all notification integration components are properly implemented

echo "🔍 Verifying Notification Integration..."
echo ""

# Color codes
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

check_file() {
  if [ -f "$1" ]; then
    echo -e "${GREEN}✅${NC} $1"
    return 0
  else
    echo -e "${RED}❌${NC} $1 - MISSING"
    return 1
  fi
}

check_import() {
  local file=$1
  local import=$2
  if grep -q "$import" "$file" 2>/dev/null; then
    echo -e "${GREEN}✅${NC} $file imports $import"
    return 0
  else
    echo -e "${YELLOW}⚠️${NC} $file doesn't import $import"
    return 1
  fi
}

echo "📁 Core Service Files"
echo "-------------------"
check_file "src/services/quizNotificationIntegration.ts"
check_file "src/services/quizNotificationManager.ts"
check_file "src/services/quizNotificationService.ts"
check_file "src/services/reminderScheduler.ts"
check_file "src/services/notificationPermissionManager.ts"
check_file "src/services/notificationPreferencesService.ts"
echo ""

echo "🪝 Integration Hooks"
echo "-------------------"
check_file "src/hooks/useQuizNotificationIntegration.ts"
echo ""

echo "🧪 Testing Files"
echo "-------------------"
check_file "src/app/test-notification-scenarios.tsx"
check_file "src/app/test-notifications.tsx"
echo ""

echo "📝 Documentation"
echo "-------------------"
check_file "QUIZ_NOTIFICATION_INTEGRATION_COMPLETE.md"
echo ""

echo "🔗 App Integration"
echo "-------------------"
check_import "src/app/_layout.tsx" "initializeQuizNotificationManager"
echo ""

echo "🎯 Quiz Screen Integration"
echo "-------------------"
check_import "src/app/quiz/[quizId].tsx" "quizNotificationIntegration"
echo ""

echo "📊 Summary"
echo "-------------------"
total_files=14
found_files=0

# Count actual files
[ -f "src/services/quizNotificationIntegration.ts" ] && ((found_files++))
[ -f "src/services/quizNotificationManager.ts" ] && ((found_files++))
[ -f "src/services/quizNotificationService.ts" ] && ((found_files++))
[ -f "src/services/reminderScheduler.ts" ] && ((found_files++))
[ -f "src/services/notificationPermissionManager.ts" ] && ((found_files++))
[ -f "src/services/notificationPreferencesService.ts" ] && ((found_files++))
[ -f "src/hooks/useQuizNotificationIntegration.ts" ] && ((found_files++))
[ -f "src/app/test-notification-scenarios.tsx" ] && ((found_files++))
[ -f "src/app/test-notifications.tsx" ] && ((found_files++))
[ -f "QUIZ_NOTIFICATION_INTEGRATION_COMPLETE.md" ] && ((found_files++))
[ -f "src/app/_layout.tsx" ] && ((found_files++))
[ -f "src/app/quiz/[quizId].tsx" ] && ((found_files++))

echo "Files found: $found_files / $total_files"

if [ $found_files -eq $total_files ]; then
  echo -e "${GREEN}✅ All components are present!${NC}"
  exit 0
else
  echo -e "${RED}❌ Some components are missing${NC}"
  exit 1
fi