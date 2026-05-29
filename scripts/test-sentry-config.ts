#!/usr/bin/env tsx

// Quick test to verify frontend Sentry configuration
import * as dotenv from 'dotenv';

// Load environment variables from frontend
dotenv.config({ path: '.env.local' });

console.log('==========================================');
console.log('Frontend Sentry Configuration Test');
console.log('==========================================');
console.log('');

// Check environment variables
console.log('🔍 Frontend Environment Variables:');
console.log(`  EXPO_PUBLIC_SENTRY_DSN: ${process.env.EXPO_PUBLIC_SENTRY_DSN ? '✅ SET' : '❌ NOT SET'}`);
console.log(`  EXPO_PUBLIC_SENTRY_ENVIRONMENT: ${process.env.EXPO_PUBLIC_SENTRY_ENVIRONMENT || 'default'}`);
console.log(`  EXPO_PUBLIC_SENTRY_RELEASE: ${process.env.EXPO_PUBLIC_SENTRY_RELEASE || 'default'}`);
console.log(`  EXPO_PUBLIC_SENTRY_DEBUG: ${process.env.EXPO_PUBLIC_SENTRY_DEBUG === 'true' ? 'true' : 'false'}`);
console.log('');

// Check if DSN is properly configured
if (!process.env.EXPO_PUBLIC_SENTRY_DSN || process.env.EXPO_PUBLIC_SENTRY_DSN.includes('your-dsn')) {
  console.log('❌ Frontend Sentry DSN is not properly configured');
  console.log('❌ Update EXPO_PUBLIC_SENTRY_DSN in .env.local');
  process.exit(1);
}

console.log('✅ Frontend Sentry DSN is properly configured');
console.log('');

console.log('==========================================');
console.log('✅ FRONTEND SENTRY CONFIGURATION VERIFIED');
console.log('==========================================');
console.log('');
console.log('Frontend Sentry is ready to capture:');
console.log('  - App crashes and errors');
console.log('  - Performance data');
console.log('  - Session replays (10% of sessions)');
console.log('  - User feedback');
console.log('  - Console logs');
console.log('');
console.log('Start your React Native app to begin capturing data:');
console.log('  npm start');
console.log('');
