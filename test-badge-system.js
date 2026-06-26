#!/usr/bin/env node

/**
 * Badge System Test Script
 * Verifies that the badge notification system is properly integrated
 */

const fs = require('fs');
const path = require('path');

const colors = {
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  reset: '\x1b[0m'
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function checkFile(filePath, description) {
  const fullPath = path.join(__dirname, filePath);
  if (fs.existsSync(fullPath)) {
    const stats = fs.statSync(fullPath);
    const size = (stats.size / 1024).toFixed(2);
    log(`✓ ${description}: ${filePath} (${size} KB)`, 'green');
    return true;
  } else {
    log(`✗ ${description}: ${filePath} - NOT FOUND`, 'red');
    return false;
  }
}

function checkFileContent(filePath, pattern, description) {
  const fullPath = path.join(__dirname, filePath);
  if (!fs.existsSync(fullPath)) {
    log(`✗ ${description}: File not found`, 'red');
    return false;
  }

  const content = fs.readFileSync(fullPath, 'utf8');
  if (content.includes(pattern)) {
    log(`✓ ${description}`, 'green');
    return true;
  } else {
    log(`✗ ${description}: Pattern not found`, 'red');
    return false;
  }
}

log('\n=== Badge Notification System Verification ===\n', 'blue');

let allPassed = true;

// Check core files
log('Checking Core Files...', 'blue');
const coreFiles = [
  ['src/services/badgeNotificationService.ts', 'Badge Service'],
  ['src/hooks/useBadgeNotifications.ts', 'Badge Hook'],
  ['src/context/BadgeContext.tsx', 'Badge Context'],
  ['src/components/BadgeIcon.tsx', 'Badge Icon Component'],
  ['src/components/BadgeNotificationList.tsx', 'Notification List Component'],
];

coreFiles.forEach(([file, desc]) => {
  if (!checkFile(file, desc)) allPassed = false;
});

// Check test files
log('\nChecking Test Files...', 'blue');
const testFiles = [
  ['src/services/__tests__/badgeNotificationService.test.ts', 'Service Tests'],
  ['src/hooks/__tests__/useBadgeNotifications.test.ts', 'Hook Tests'],
];

testFiles.forEach(([file, desc]) => {
  if (!checkFile(file, desc)) allPassed = false;
});

// Check integration
log('\nChecking Integration...', 'blue');
const integrationChecks = [
  ['src/app/_layout.tsx', 'BadgeProvider', 'BadgeProvider in _layout.tsx'],
  ['src/app/_layout.tsx', "import { BadgeProvider }", 'BadgeProvider import'],
];

integrationChecks.forEach(([file, pattern, desc]) => {
  if (!checkFileContent(file, pattern, desc)) allPassed = false;
});

// Check documentation
log('\nChecking Documentation...', 'blue');
if (!checkFile('BADGE_NOTIFICATION_SYSTEM.md', 'Implementation Guide')) {
  allPassed = false;
}

// Check example component
log('\nChecking Example Component...', 'blue');
if (!checkFile('src/components/BadgeNotificationExample.tsx', 'Example Implementation')) {
  allPassed = false;
}

// Summary
log('\n=== Verification Summary ===\n', 'blue');
if (allPassed) {
  log('✓ All checks passed! Badge notification system is properly integrated.', 'green');
  log('\nNext Steps:', 'blue');
  log('1. Review the implementation guide: BADGE_NOTIFICATION_SYSTEM.md');
  log('2. Check the example component: src/components/BadgeNotificationExample.tsx');
  log('3. Run tests: npm test -- --testPathPattern="badge"');
  log('4. Start using the badge system in your components');
  process.exit(0);
} else {
  log('✗ Some checks failed. Please review the issues above.', 'red');
  process.exit(1);
}