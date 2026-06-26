#!/usr/bin/env node

/**
 * Network Awareness Implementation Verification Script
 *
 * This script verifies that all network awareness components are properly
 * implemented and integrated into the application.
 */

const fs = require('fs');
const path = require('path');

const projectRoot = process.cwd();
const srcDir = path.join(projectRoot, 'src');

// Required files and their expected locations
const requiredFiles = [
  {
    path: 'hooks/useNetworkStatus.ts',
    description: 'Network status monitoring hook',
    required: true,
  },
  {
    path: 'hooks/useNetworkQualityMonitor.ts',
    description: 'Network quality monitoring hook',
    required: true,
  },
  {
    path: 'components/NetworkStatusIndicator.tsx',
    description: 'Network status visual indicator component',
    required: true,
  },
  {
    path: 'components/OfflineBanner.tsx',
    description: 'Offline mode banner component',
    required: true,
  },
  {
    path: 'context/NetworkContext.tsx',
    description: 'Global network context provider',
    required: true,
  },
  {
    path: 'utils/networkTesting.ts',
    description: 'Network testing utilities',
    required: true,
  },
  {
    path: 'app/test-network.tsx',
    description: 'Network testing screen',
    required: false,
  },
  {
    path: 'hooks/__tests__/useNetworkStatus.test.ts',
    description: 'Network status hook tests',
    required: false,
  },
  {
    path: 'utils/__tests__/networkTesting.test.ts',
    description: 'Network testing utilities tests',
    required: false,
  },
];

// Integration checks
const integrationChecks = [
  {
    file: 'src/app/_layout.tsx',
    check: (content) => {
      return content.includes('NetworkProvider');
    },
    description: 'NetworkProvider integration in root layout',
  },
  {
    file: 'package.json',
    check: (content) => {
      return content.includes('@react-native-community/netinfo');
    },
    description: 'NetInfo package dependency',
  },
];

console.log('🔍 Network Awareness Implementation Verification\n');
console.log('=' .repeat(60));

let allPassed = true;
let optionalFileCount = 0;
let requiredFileCount = 0;

// Check required files
console.log('\n📋 Core Implementation Files:');
requiredFiles.forEach(file => {
  const filePath = path.join(srcDir, file.path);
  const exists = fs.existsSync(filePath);
  const isRequired = file.required;

  if (isRequired) {
    requiredFileCount++;
  } else {
    optionalFileCount++;
  }

  const status = exists ? '✅' : '❌';
  const type = isRequired ? '(Required)' : '(Optional)';

  console.log(`${status} ${type} ${file.path}`);
  console.log(`   ${file.description}`);

  if (isRequired && !exists) {
    allPassed = false;
  }
});

// Check integrations
console.log('\n🔗 Integration Checks:');
integrationChecks.forEach(check => {
  const filePath = path.join(projectRoot, check.file);

  if (!fs.existsSync(filePath)) {
    console.log(`❌ ${check.file} - File not found`);
    allPassed = false;
    return;
  }

  const content = fs.readFileSync(filePath, 'utf8');
  const passed = check.check(content);
  const status = passed ? '✅' : '❌';

  console.log(`${status} ${check.description}`);

  if (!passed) {
    allPassed = false;
  }
});

// Summary
console.log('\n' + '='.repeat(60));
console.log('📊 Summary:');
console.log(`   Required Files: ${requiredFileCount}`);
console.log(`   Optional Files: ${optionalFileCount}`);
console.log(`   Integration Checks: ${integrationChecks.length}`);

if (allPassed) {
  console.log('\n✅ All required network awareness components are implemented!');
  console.log('\n🚀 Next Steps:');
  console.log('   1. Test network scenarios on physical device');
  console.log('   2. Verify offline mode functionality');
  console.log('   3. Test network quality indicators');
  console.log('   4. Run automated tests: npm test');
  console.log('   5. Monitor performance in production');
  process.exit(0);
} else {
  console.log('\n❌ Some required components are missing or incomplete.');
  console.log('   Please review the failed checks above.');
  process.exit(1);
}