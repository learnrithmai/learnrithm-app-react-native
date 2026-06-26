#!/usr/bin/env node

const { execSync } = require('child_process');

console.log('Running cheat detection tests...\n');

try {
  // Run specific test files
  const testFiles = [
    'src/utils/__tests__/cheatDetection.test.ts',
    'src/services/__tests__/cheatDetectionStorage.test.ts',
    'src/components/__tests__/CheatWarningModal.test.tsx'
  ];

  for (const testFile of testFiles) {
    console.log(`\n🧪 Testing: ${testFile}`);
    console.log('─'.repeat(50));

    try {
      const output = execSync(
        `npx jest "${testFile}" --verbose --no-coverage`,
        { encoding: 'utf-8', stdio: 'inherit' }
      );
      console.log(output);
    } catch (error) {
      console.error(`❌ Tests failed for ${testFile}`);
    }
  }

  console.log('\n✅ All cheat detection tests completed!');
} catch (error) {
  console.error('❌ Test execution failed:', error.message);
  process.exit(1);
}
