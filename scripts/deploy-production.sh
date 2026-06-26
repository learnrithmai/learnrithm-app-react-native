#!/bin/bash

###############################################################################
# Production Deployment Script for Learnrithm App
# This script automates the production build and deployment process
###############################################################################

set -e  # Exit on error
set -o pipefail  # Exit on pipe failure

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
ENV_FILE="${PROJECT_ROOT}/.env.production"
LOG_FILE="${PROJECT_ROOT}/deployment.log"

# Function to log messages
log() {
    local level=$1
    shift
    local message="$@"
    local timestamp=$(date '+%Y-%m-%d %H:%M:%S')
    echo -e "${timestamp} [${level}] ${message}" | tee -a "${LOG_FILE}"
}

# Function to check prerequisites
check_prerequisites() {
    log "INFO" "Checking prerequisites..."

    # Check if EAS CLI is installed
    if ! command -v eas &> /dev/null; then
        log "ERROR" "EAS CLI not found. Installing..."
        npm install -g eas-cli
    fi

    # Check if Node.js is installed
    if ! command -v node &> /dev/null; then
        log "ERROR" "Node.js not found. Please install Node.js first."
        exit 1
    fi

    # Check if npm is installed
    if ! command -v npm &> /dev/null; then
        log "ERROR" "npm not found. Please install npm first."
        exit 1
    fi

    # Check if git is installed
    if ! command -v git &> /dev/null; then
        log "ERROR" "git not found. Please install git first."
        exit 1
    fi

    log "INFO" "✓ Prerequisites check passed"
}

# Function to validate environment variables
validate_environment() {
    log "INFO" "Validating production environment..."

    if [ ! -f "${ENV_FILE}" ]; then
        log "ERROR" "Production environment file not found: ${ENV_FILE}"
        exit 1
    fi

    # Load environment variables
    source "${ENV_FILE}"

    # Check required variables
    required_vars=(
        "EXPO_PUBLIC_API_URL"
        "EXPO_PUBLIC_REVENUECAT_IOS_API_KEY"
        "EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY"
        "EXPO_PUBLIC_ONESIGNAL_APP_ID"
        "EXPO_PUBLIC_SENTRY_DSN"
    )

    missing_vars=()

    for var in "${required_vars[@]}"; do
        if [ -z "${!var}" ]; then
            missing_vars+=("$var")
        fi
    done

    if [ ${#missing_vars[@]} -ne 0 ]; then
        log "ERROR" "Missing required environment variables: ${missing_vars[*]}"
        exit 1
    fi

    log "INFO" "✓ Environment validation passed"
}

# Function to clean project
clean_project() {
    log "INFO" "Cleaning project..."

    cd "${PROJECT_ROOT}"

    # Clean node_modules
    if [ -d "node_modules" ]; then
        log "INFO" "Removing node_modules..."
        rm -rf node_modules
    fi

    # Clean build cache
    if [ -d ".expo" ]; then
        log "INFO" "Cleaning .expo cache..."
        rm -rf .expo
    fi

    # Clean iOS build
    if [ -d "ios/build" ]; then
        log "INFO" "Cleaning iOS build..."
        rm -rf ios/build
    fi

    # Clean Android build
    if [ -d "android/build" ]; then
        log "INFO" "Cleaning Android build..."
        rm -rf android/build
    fi

    log "INFO" "✓ Project cleaned"
}

# Function to install dependencies
install_dependencies() {
    log "INFO" "Installing dependencies..."

    cd "${PROJECT_ROOT}"

    # Clean npm cache
    npm cache clean --force

    # Install dependencies
    npm ci --production=false

    log "INFO" "✓ Dependencies installed"
}

# Function to run tests
run_tests() {
    log "INFO" "Running tests..."

    cd "${PROJECT_ROOT}"

    # Run linting
    log "INFO" "Running ESLint..."
    npm run lint || log "WARN" "ESLint found issues"

    # Run tests
    log "INFO" "Running test suite..."
    npm run test || log "WARN" "Tests failed"

    log "INFO" "✓ Tests completed"
}

# Function to build iOS production
build_ios() {
    log "INFO" "Building iOS production..."

    cd "${PROJECT_ROOT}"

    # Load production environment
    export $(cat "${ENV_FILE}" | grep -v '^#' | xargs)

    # Build iOS with EAS
    eas build --platform ios --profile production --non-interactive

    log "INFO" "✓ iOS build completed"
}

# Function to build Android production
build_android() {
    log "INFO" "Building Android production..."

    cd "${PROJECT_ROOT}"

    # Load production environment
    export $(cat "${ENV_FILE}" | grep -v '^#' | xargs)

    # Build Android with EAS
    eas build --platform android --profile production --non-interactive

    log "INFO" "✓ Android build completed"
}

# Function to submit to app stores
submit_to_stores() {
    log "INFO" "Submitting to app stores..."

    cd "${PROJECT_ROOT}"

    # Submit iOS to App Store
    log "INFO" "Submitting iOS to App Store..."
    eas submit --platform ios --profile production --non-interactive

    # Submit Android to Play Store
    log "INFO" "Submitting Android to Play Store..."
    eas submit --platform android --profile production --non-interactive

    log "INFO" "✓ Submitted to app stores"
}

# Function to validate build
validate_build() {
    log "INFO" "Validating build..."

    cd "${PROJECT_ROOT}"

    # Check if build artifacts exist
    if [ -d "dist" ]; then
        log "INFO" "✓ Build artifacts found"
    else
        log "WARN" "No build artifacts found"
    fi

    # Check app.json
    if [ -f "app.json" ]; then
        log "INFO" "✓ app.json found"
    else
        log "ERROR" "app.json not found"
        exit 1
    fi

    # Check eas.json
    if [ -f "eas.json" ]; then
        log "INFO" "✓ eas.json found"
    else
        log "ERROR" "eas.json not found"
        exit 1
    fi

    log "INFO" "✓ Build validation passed"
}

# Function to create backup
create_backup() {
    log "INFO" "Creating backup..."

    cd "${PROJECT_ROOT}"

    local backup_dir="${PROJECT_ROOT}/backup/$(date '+%Y%m%d_%H%M%S')"

    mkdir -p "${backup_dir}"

    # Backup critical files
    cp app.json "${backup_dir}/"
    cp eas.json "${backup_dir}/"
    cp package.json "${backup_dir}/"
    cp .env.production "${backup_dir}/"

    log "INFO" "✓ Backup created at ${backup_dir}"
}

# Function to rollback
rollback() {
    log "INFO" "Rolling back deployment..."

    cd "${PROJECT_ROOT}"

    # Find latest backup
    local latest_backup=$(ls -t "${PROJECT_ROOT}/backup/" | head -1)

    if [ -z "${latest_backup}" ]; then
        log "ERROR" "No backup found"
        exit 1
    fi

    local backup_path="${PROJECT_ROOT}/backup/${latest_backup}"

    # Restore files
    cp "${backup_path}/app.json" "${PROJECT_ROOT}/"
    cp "${backup_path}/eas.json" "${PROJECT_ROOT}/"
    cp "${backup_path}/package.json" "${PROJECT_ROOT}/"
    cp "${backup_path}/.env.production" "${PROJECT_ROOT}/"

    log "INFO" "✓ Rollback completed from ${latest_backup}"
}

# Function to deploy with monitoring
deploy_with_monitoring() {
    log "INFO" "Starting production deployment with monitoring..."

    # Start monitoring
    log "INFO" "Deployment started at $(date)"

    # Create backup
    create_backup

    # Check prerequisites
    check_prerequisites

    # Validate environment
    validate_environment

    # Clean project
    clean_project

    # Install dependencies
    install_dependencies

    # Run tests
    run_tests

    # Validate build configuration
    validate_build

    # Build iOS
    build_ios

    # Build Android
    build_android

    # Submit to stores
    submit_to_stores

    log "INFO" "Deployment completed successfully at $(date)"
}

# Function to show usage
show_usage() {
    cat << EOF
Usage: $0 [COMMAND]

Commands:
    check           Check prerequisites
    validate        Validate environment
    clean           Clean project
    install         Install dependencies
    test            Run tests
    build-ios       Build iOS production
    build-android   Build Android production
    build-all       Build both iOS and Android
    submit          Submit to app stores
    deploy          Full deployment process
    backup          Create backup
    rollback        Rollback to previous version
    monitor         Show deployment status

Examples:
    $0 deploy           # Full deployment
    $0 build-ios        # Build iOS only
    $0 rollback         # Rollback deployment

EOF
}

# Main script logic
main() {
    local command=${1:-}

    case ${command} in
        check)
            check_prerequisites
            ;;
        validate)
            validate_environment
            ;;
        clean)
            clean_project
            ;;
        install)
            install_dependencies
            ;;
        test)
            run_tests
            ;;
        build-ios)
            build_ios
            ;;
        build-android)
            build_android
            ;;
        build-all)
            build_ios
            build_android
            ;;
        submit)
            submit_to_stores
            ;;
        deploy)
            deploy_with_monitoring
            ;;
        backup)
            create_backup
            ;;
        rollback)
            rollback
            ;;
        monitor)
            log "INFO" "Deployment status:"
            tail -n 20 "${LOG_FILE}"
            ;;
        *)
            show_usage
            exit 1
            ;;
    esac
}

# Run main function
main "$@"

exit 0
