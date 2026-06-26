#!/usr/bin/env node

/**
 * Production Deployment Validation Script
 * Validates all configurations before production deployment
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// ANSI color codes
const colors = {
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  reset: '\x1b[0m'
};

// Validation results
const results = {
  passed: [],
  failed: [],
  warnings: []
};

// Logging functions
function log(message, color = colors.reset) {
  console.log(`${color}${message}${colors.reset}`);
}

function logSuccess(message) {
  log(`✓ ${message}`, colors.green);
  results.passed.push(message);
}

function logError(message) {
  log(`✗ ${message}`, colors.red);
  results.failed.push(message);
}

function logWarning(message) {
  log(`⚠ ${message}`, colors.yellow);
  results.warnings.push(message);
}

function logInfo(message) {
  log(`ℹ ${message}`, colors.blue);
}

// Validation functions
function checkFileExists(filePath, description) {
  try {
    if (fs.existsSync(filePath)) {
      logSuccess(`${description} found: ${filePath}`);
      return true;
    } else {
      logError(`${description} not found: ${filePath}`);
      return false;
    }
  } catch (error) {
    logError(`Error checking ${description}: ${error.message}`);
    return false;
  }
}

function validateEnvironmentVariables() {
  logInfo('Validating environment variables...');

  const envFile = path.join(__dirname, '../.env.production');

  if (!fs.existsSync(envFile)) {
    logError('Production environment file not found');
    return false;
  }

  const envContent = fs.readFileSync(envFile, 'utf8');
  const requiredVars = [
    'EXPO_PUBLIC_API_URL',
    'EXPO_PUBLIC_REVENUECAT_IOS_API_KEY',
    'EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY',
    'EXPO_PUBLIC_ONESIGNAL_APP_ID',
    'EXPO_PUBLIC_SENTRY_DSN',
    'EXPO_PUBLIC_SENTRY_ENVIRONMENT'
  ];

  let missingVars = [];

  requiredVars.forEach(varName => {
    if (!envContent.includes(`${varName}=`)) {
      missingVars.push(varName);
    }
  });

  if (missingVars.length > 0) {
    logError(`Missing environment variables: ${missingVars.join(', ')}`);
    return false;
  }

  logSuccess('All required environment variables are set');
  return true;
}

function validatePackageJson() {
  logInfo('Validating package.json...');

  const packageJsonPath = path.join(__dirname, '../package.json');

  if (!fs.existsSync(packageJsonPath)) {
    logError('package.json not found');
    return false;
  }

  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));

  // Check required scripts
  const requiredScripts = ['start', 'android', 'ios', 'lint', 'test'];
  const missingScripts = requiredScripts.filter(script => !packageJson.scripts[script]);

  if (missingScripts.length > 0) {
    logWarning(`Missing recommended scripts: ${missingScripts.join(', ')}`);
  }

  // Check required dependencies
  const requiredDeps = ['expo', 'react', 'react-native', '@sentry/react-native'];
  const missingDeps = requiredDeps.filter(dep => !packageJson.dependencies[dep]);

  if (missingDeps.length > 0) {
    logError(`Missing required dependencies: ${missingDeps.join(', ')}`);
    return false;
  }

  logSuccess('package.json is valid');
  return true;
}

function validateAppJson() {
  logInfo('Validating app.json...');

  const appJsonPath = path.join(__dirname, '../app.json');

  if (!fs.existsSync(appJsonPath)) {
    logError('app.json not found');
    return false;
  }

  const appJson = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));

  // Check required fields
  const requiredFields = ['name', 'slug', 'version', 'expo'];
  const missingFields = requiredFields.filter(field => !appJson[field]);

  if (missingFields.length > 0) {
    logError(`Missing required fields in app.json: ${missingFields.join(', ')}`);
    return false;
  }

  // Check bundle identifiers
  if (!appJson.ios?.bundleIdentifier) {
    logWarning('iOS bundle identifier not set');
  }

  if (!appJson.android?.package) {
    logWarning('Android package name not set');
  }

  logSuccess('app.json is valid');
  return true;
}

function validateEasJson() {
  logInfo('Validating eas.json...');

  const easJsonPath = path.join(__dirname, '../eas.json');

  if (!fs.existsSync(easJsonPath)) {
    logError('eas.json not found');
    return false;
  }

  const easJson = JSON.parse(fs.readFileSync(easJsonPath, 'utf8'));

  // Check production build configuration
  if (!easJson.build?.production) {
    logError('Production build configuration not found in eas.json');
    return false;
  }

  const production = easJson.build.production;

  // Check required fields
  if (!production.distribution) {
    logError('Distribution type not set for production build');
    return false;
  }

  if (production.distribution !== 'store') {
    logWarning('Production distribution is not set to "store"');
  }

  logSuccess('eas.json is valid');
  return true;
}

function validateSentryConfig() {
  logInfo('Validating Sentry configuration...');

  const sentryFiles = [
    path.join(__dirname, '../.sentryclirc'),
    path.join(__dirname, '../sentry.properties')
  ];

  let allExist = true;
  sentryFiles.forEach(file => {
    if (!fs.existsSync(file)) {
      logWarning(`Sentry config file not found: ${path.basename(file)}`);
      allExist = false;
    }
  });

  if (allExist) {
    logSuccess('Sentry configuration found');
  }

  return true;
}

function validateFirebaseConfig() {
  logInfo('Validating Firebase configuration...');

  const firebaseFiles = [
    path.join(__dirname, '../google-services.json'),
    path.join(__dirname, '../GoogleService-Info.plist')
  ];

  let allExist = true;
  firebaseFiles.forEach(file => {
    if (!fs.existsSync(file)) {
      logWarning(`Firebase config file not found: ${path.basename(file)}`);
      allExist = false;
    }
  });

  if (allExist) {
    logSuccess('Firebase configuration found');
  }

  return true;
}

function runTests() {
  logInfo('Running tests...');

  try {
    execSync('npm run test', { stdio: 'inherit' });
    logSuccess('All tests passed');
    return true;
  } catch (error) {
    logError('Tests failed');
    return false;
  }
}

function runLinting() {
  logInfo('Running linting...');

  try {
    execSync('npm run lint', { stdio: 'inherit' });
    logSuccess('Linting passed');
    return true;
  } catch (error) {
    logWarning('Linting found issues');
    return true; // Don't fail deployment on linting issues
  }
}

function checkBuildSize() {
  logInfo('Checking build size...');

  const nodeModulesPath = path.join(__dirname, '../node_modules');

  if (!fs.existsSync(nodeModulesPath)) {
    logWarning('node_modules not found. Run npm install first.');
    return false;
  }

  const getFolderSize = (dirPath) => {
    let size = 0;
    const files = fs.readdirSync(dirPath);

    files.forEach((file) => {
      const filePath = path.join(dirPath, file);
      const stats = fs.statSync(filePath);

      if (stats.isDirectory()) {
        size += getFolderSize(filePath);
      } else {
        size += stats.size;
      }
    });

    return size;
  };

  const size = getFolderSize(nodeModulesPath);
  const sizeInMB = (size / (1024 * 1024)).toFixed(2);

  logInfo(`node_modules size: ${sizeInMB} MB`);

  if (sizeInMB > 500) {
    logWarning('node_modules size is large (> 500MB). Consider optimizing.');
  }

  logSuccess('Build size check completed');
  return true;
}

// Main validation function
async function validateDeployment() {
  logInfo('Starting production deployment validation...\n');

  // Check required files
  checkFileExists(path.join(__dirname, '../package.json'), 'package.json');
  checkFileExists(path.join(__dirname, '../app.json'), 'app.json');
  checkFileExists(path.join(__dirname, '../eas.json'), 'eas.json');
  checkFileExists(path.join(__dirname, '../.env.production'), 'Production environment file');

  // Validate configurations
  validateEnvironmentVariables();
  validatePackageJson();
  validateAppJson();
  validateEasJson();
  validateSentryConfig();
  validateFirebaseConfig();

  // Run quality checks
  runLinting();
  checkBuildSize();

  // Print summary
  console.log('\n' + '='.repeat(50));
  logInfo('Validation Summary:');
  console.log('='.repeat(50));

  log(`Passed: ${results.passed.length}`, colors.green);
  log(`Failed: ${results.failed.length}`, colors.red);
  log(`Warnings: ${results.warnings.length}`, colors.yellow);
  console.log('='.repeat(50));

  if (results.failed.length > 0) {
    logError('\nValidation failed! Please fix the errors before deploying.');
    process.exit(1);
  } else {
    logSuccess('\nValidation passed! Ready for production deployment.');
    process.exit(0);
  }
}

// Run validation
validateDeployment().catch(error => {
  logError(`Validation error: ${error.message}`);
  process.exit(1);
});
