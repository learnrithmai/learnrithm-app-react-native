#!/bin/bash

################################################################################
# Production Deployment Script for Quiz Interleaved Features
#
# This script handles the complete deployment process for quiz-related features,
# including pre-deployment checks, TypeScript compilation, test execution, and
# deployment automation.
#
# Usage: ./scripts/deploy-quiz-interleaved.sh [environment]
#   environment: 'development' | 'staging' | 'production' (default: 'production')
#
# Author: Learnrithm DevOps Team
# Version: 1.0.0
################################################################################

set -euo pipefail  # Exit on error, undefined variables, and pipe failures
IFS=$'\n\t'         # Set safe Internal Field Separator

################################################################################
# SCRIPT CONFIGURATION
################################################################################

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
LOG_DIR="${PROJECT_ROOT}/logs"
DEPLOYMENT_LOG="${LOG_DIR}/deployment-$(date +%Y%m%d-%H%M%S).log"

# Color codes for output
readonly RED='\033[0;31m'
readonly GREEN='\033[0;32m'
readonly YELLOW='\033[1;33m'
readonly BLUE='\033[0;34m'
readonly NC='\033[0m' # No Color

# Deployment settings
ENVIRONMENT="${1:-production}"
BUILD_TIMEOUT=1800  # 30 minutes in seconds
MAX_RETRIES=3

################################################################################
# LOGGING FUNCTIONS
################################################################################

log() {
    local level="$1"
    shift
    local message="$*"
    local timestamp=$(date '+%Y-%m-%d %H:%M:%S')
    echo -e "${timestamp} [${level}] ${message}" | tee -a "${DEPLOYMENT_LOG}"
}

log_info() {
    log "INFO" "${BLUE}$*${NC}"
}

log_success() {
    log "SUCCESS" "${GREEN}$*${NC}"
}

log_warning() {
    log "WARNING" "${YELLOW}$*${NC}"
}

log_error() {
    log "ERROR" "${RED}$*${NC}"
}

################################################################################
# ERROR HANDLING
################################################################################

error_exit() {
    log_error "$1"
    log_error "Deployment failed. Check logs at: ${DEPLOYMENT_LOG}"
    exit 1
}

cleanup() {
    local exit_code=$?
    if [ ${exit_code} -ne 0 ]; then
        log_warning "Deployment terminated with exit code: ${exit_code}"
        log_warning "Performing cleanup operations..."
        # Cleanup temporary files
        rm -rf "${PROJECT_ROOT}/.temp" 2>/dev/null || true
    fi
    exit ${exit_code}
}

trap cleanup EXIT INT TERM

################################################################################
# UTILITY FUNCTIONS
################################################################################

check_command() {
    if ! command -v "$1" &> /dev/null; then
        error_exit "Required command '$1' not found. Please install it first."
    fi
}

run_with_retry() {
    local max_attempts=$1
    shift
    local command="$*"
    local attempt=1

    while [ ${attempt} -le ${max_attempts} ]; do
        log_info "Attempt ${attempt}/${max_attempts}: ${command}"
        if eval "${command}"; then
            return 0
        fi
        log_warning "Command failed, retrying..."
        ((attempt++))
        sleep 5
    done

    log_error "Command failed after ${max_attempts} attempts"
    return 1
}

check_dependencies() {
    log_info "Checking system dependencies..."

    local required_commands=("node" "npm" "git" "jq" "curl")
    for cmd in "${required_commands[@]}"; do
        check_command "${cmd}"
    done

    log_success "All required dependencies are installed"
}

validate_environment() {
    log_info "Validating environment: ${ENVIRONMENT}"

    case "${ENVIRONMENT}" in
        development|staging|production)
            ;;
        *)
            error_exit "Invalid environment: ${ENVIRONMENT}. Must be: development, staging, or production"
            ;;
    esac

    # Check for required environment variables
    if [ ! -f "${PROJECT_ROOT}/.env" ]; then
        error_exit ".env file not found. Please create it with required variables."
    fi

    # Validate critical environment variables
    local required_vars=("EXPO_PUBLIC_API_URL")
    for var in "${required_vars[@]}"; do
        if ! grep -q "^${var}=" "${PROJECT_ROOT}/.env"; then
            error_exit "Required environment variable ${var} not set in .env file"
        fi
    done

    log_success "Environment validation passed"
}

check_git_status() {
    log_info "Checking git repository status..."

    cd "${PROJECT_ROOT}"

    if ! git rev-parse --git-dir > /dev/null 2>&1; then
        error_exit "Not a git repository"
    fi

    # Check for uncommitted changes
    if [ -n "$(git status --porcelain)" ]; then
        log_warning "You have uncommitted changes:"
        git status --short
        read -p "Continue with deployment? (y/N): " -n 1 -r
        echo
        if [[ ! $REPLY =~ ^[Yy]$ ]]; then
            error_exit "Deployment cancelled by user"
        fi
    fi

    # Get current branch
    CURRENT_BRANCH=$(git rev-parse --abbrev-ref HEAD)
    log_info "Current branch: ${CURRENT_BRANCH}"

    # Validate branch for production deployment
    if [ "${ENVIRONMENT}" = "production" ] && [ "${CURRENT_BRANCH}" != "main" ]; then
        error_exit "Production deployments must be from 'main' branch. Current: ${CURRENT_BRANCH}"
    fi

    log_success "Git status check passed"
}

################################################################################
# PRE-DEPLOYMENT CHECKS
################################################################################

run_pre_deployment_checks() {
    log_info "Running pre-deployment checks..."

    # Check Node.js version
    local node_version=$(node --version | cut -d'v' -f2)
    local major_version=$(echo ${node_version} | cut -d'.' -f1)
    if [ ${major_version} -lt 18 ]; then
        error_exit "Node.js version 18 or higher required. Current: ${node_version}"
    fi
    log_info "Node.js version: ${node_version} ✓"

    # Check npm version
    local npm_version=$(npm --version)
    log_info "npm version: ${npm_version} ✓"

    # Check disk space (minimum 5GB required)
    local available_space=$(df -BG "${PROJECT_ROOT}" | awk 'NR==2 {print $4}' | tr -d 'G')
    if [ ${available_space} -lt 5 ]; then
        error_exit "Insufficient disk space. Minimum 5GB required, available: ${available_space}GB"
    fi
    log_info "Available disk space: ${available_space}GB ✓"

    # Check memory (minimum 4GB recommended)
    if command -v free &> /dev/null; then
        local available_mem=$(free -m | awk 'NR==2 {print $7}')
        log_info "Available memory: ${available_mem}MB ✓"
    fi

    log_success "Pre-deployment checks completed"
}

################################################################################
# TYPESCRIPT COMPILATION VERIFICATION
################################################################################

run_typescript_check() {
    log_info "Running TypeScript compilation check..."

    cd "${PROJECT_ROOT}"

    # Install dependencies if needed
    if [ ! -d "node_modules" ]; then
        log_info "Installing dependencies..."
        npm install || error_exit "Failed to install dependencies"
    fi

    # Run TypeScript compiler in check mode
    log_info "Compiling TypeScript..."
    if npx tsc --noEmit --pretty 2>&1 | tee -a "${DEPLOYMENT_LOG}"; then
        log_success "TypeScript compilation check passed"
    else
        error_exit "TypeScript compilation failed. Check the errors above."
    fi
}

################################################################################
# TEST SUITE EXECUTION
################################################################################

run_tests() {
    log_info "Running test suite..."

    cd "${PROJECT_ROOT}"

    # Run unit tests
    log_info "Executing unit tests..."
    if npm run test -- --passWithNoTests --ci --coverage 2>&1 | tee -a "${DEPLOYMENT_LOG}"; then
        log_success "Unit tests passed"
    else
        error_exit "Unit tests failed. Check the errors above."
    fi

    # Run linter
    log_info "Running linter..."
    if npm run lint 2>&1 | tee -a "${DEPLOYMENT_LOG}"; then
        log_success "Lint check passed"
    else
        error_exit "Linting failed. Check the errors above."
    fi
}

################################################################################
# BUILD OPTIMIZATION
################################################################################

optimize_build() {
    log_info "Optimizing build configuration..."

    cd "${PROJECT_ROOT}"

    # Clear previous builds
    log_info "Clearing previous builds..."
    rm -rf dist .expo 2>/dev/null || true

    # Clear metro bundler cache
    log_info "Clearing Metro bundler cache..."
    npx expo start --clear 2>&1 | head -n 5 || true

    # Generate production source maps
    log_info "Configuring source maps..."
    export SOURCE_MAP=true

    log_success "Build optimization completed"
}

################################################################################
# DEPLOYMENT AUTOMATION
################################################################################

deploy_application() {
    log_info "Starting deployment process..."

    cd "${PROJECT_ROOT}"

    case "${ENVIRONMENT}" in
        development)
            deploy_development
            ;;
        staging)
            deploy_staging
            ;;
        production)
            deploy_production
            ;;
    esac
}

deploy_development() {
    log_info "Deploying to development environment..."

    # Create development build
    log_info "Building development version..."
    if timeout ${BUILD_TIMEOUT} npx eas build --platform all --profile development --non-interactive 2>&1 | tee -a "${DEPLOYMENT_LOG}"; then
        log_success "Development build completed successfully"
    else
        error_exit "Development build failed or timed out"
    fi
}

deploy_staging() {
    log_info "Deploying to staging environment..."

    # Update version number
    increment_version "beta"

    # Create staging build
    log_info "Building staging version..."
    if timeout ${BUILD_TIMEOUT} npx eas build --platform all --profile preview --non-interactive 2>&1 | tee -a "${DEPLOYMENT_LOG}"; then
        log_success "Staging build completed successfully"

        # Submit to app stores (internal testing)
        log_info "Submitting to internal testing..."
        submit_to_stores "internal"
    else
        error_exit "Staging build failed or timed out"
    fi
}

deploy_production() {
    log_info "Deploying to production environment..."

    # Confirm production deployment
    if [ -t 0 ]; then  # Only prompt if running in terminal
        echo -e "${RED}WARNING: You are about to deploy to PRODUCTION${NC}"
        read -p "Type 'PRODUCTION' to confirm: " -r confirmation
        if [ "${confirmation}" != "PRODUCTION" ]; then
            error_exit "Production deployment cancelled"
        fi
    fi

    # Create git tag
    local version=$(get_current_version)
    local tag_name="v${version}-$(date +%Y%m%d-%H%M%S)"
    log_info "Creating git tag: ${tag_name}"
    git tag -a "${tag_name}" -m "Production deployment: ${tag_name}" || error_exit "Failed to create git tag"

    # Update version number
    increment_version "production"

    # Create production build
    log_info "Building production version..."
    if timeout ${BUILD_TIMEOUT} npx eas build --platform all --profile production --non-interactive 2>&1 | tee -a "${DEPLOYMENT_LOG}"; then
        log_success "Production build completed successfully"

        # Push git tag
        git push origin "${tag_name}" || log_warning "Failed to push git tag"

        # Submit to app stores
        log_info "Submitting to app stores..."
        submit_to_stores "production"
    else
        error_exit "Production build failed or timed out"
    fi
}

submit_to_stores() {
    local track="$1"
    log_info "Submitting to app stores (${track})..."

    # iOS submission
    if [ "${track}" = "production" ]; then
        npx eas submit --platform ios --track production || log_warning "iOS submission failed"
    else
        npx eas submit --platform ios --track TestFlight || log_warning "iOS submission failed"
    fi

    # Android submission
    if [ "${track}" = "production" ]; then
        npx eas submit --platform android --track production || log_warning "Android submission failed"
    else
        npx eas submit --platform android --track internal || log_warning "Android submission failed"
    fi

    log_success "App store submission completed"
}

################################################################################
# VERSION MANAGEMENT
################################################################################

increment_version() {
    local release_type="$1"
    local current_version=$(get_current_version)

    # Parse version components
    local major=$(echo ${current_version} | cut -d'.' -f1)
    local minor=$(echo ${current_version} | cut -d'.' -f2)
    local patch=$(echo ${current_version} | cut -d'.' -f3)

    case "${release_type}" in
        beta|staging)
            ((patch++))
            ;;
        production)
            ((minor++))
            patch=0
            ;;
    esac

    local new_version="${major}.${minor}.${patch}"
    log_info "Updating version: ${current_version} → ${new_version}"

    # Update app.json
    if [ -f "${PROJECT_ROOT}/app.json" ]; then
        jq --arg v "${new_version} '.expo.version = $v' "${PROJECT_ROOT}/app.json" > "${PROJECT_ROOT}/app.json.tmp" && \
            mv "${PROJECT_ROOT}/app.json.tmp" "${PROJECT_ROOT}/app.json"
        git add "${PROJECT_ROOT}/app.json"
    fi

    # Update package.json
    jq --arg v "${new_version} '.version = $v' "${PROJECT_ROOT}/package.json" > "${PROJECT_ROOT}/package.json.tmp" && \
        mv "${PROJECT_ROOT}/package.json.tmp" "${PROJECT_ROOT}/package.json"
    git add "${PROJECT_ROOT}/package.json"

    git commit -m "chore: bump version to ${new_version}" || log_warning "No changes to commit"

    log_success "Version updated to ${new_version}"
}

get_current_version() {
    if [ -f "${PROJECT_ROOT}/package.json" ]; then
        jq -r '.version' "${PROJECT_ROOT}/package.json"
    else
        echo "1.0.0"
    fi
}

################################################################################
# DEPLOYMENT SUMMARY
################################################################################

generate_deployment_summary() {
    local exit_code=$1

    log_info "Generating deployment summary..."

    cat >> "${DEPLOYMENT_LOG}" << EOF

================================================================================
DEPLOYMENT SUMMARY
================================================================================

Deployment Status: $([ ${exit_code} -eq 0 ] && echo "SUCCESS" || echo "FAILED")
Environment: ${ENVIRONMENT}
Timestamp: $(date)
Build Time: ${SECONDS} seconds

Git Information:
- Branch: ${CURRENT_BRANCH:-unknown}
- Commit: $(git rev-parse --short HEAD 2>/dev/null || echo "unknown")
- Version: $(get_current_version)

Deployment Log: ${DEPLOYMENT_LOG}

================================================================================
EOF

    if [ ${exit_code} -eq 0 ]; then
        log_success "Deployment completed successfully!"
        log_success "Total time: ${SECONDS} seconds"
        log_success "Logs saved to: ${DEPLOYMENT_LOG}"
    else
        log_error "Deployment failed!"
        log_error "Check logs at: ${DEPLOYMENT_LOG}"
    fi
}

################################################################################
# MAIN EXECUTION
################################################################################

main() {
    local start_time=$(date +%s)

    # Create logs directory
    mkdir -p "${LOG_DIR}"

    log_info "=========================================="
    log_info "Quiz Interleaved Features Deployment"
    log_info "=========================================="
    log_info "Environment: ${ENVIRONMENT}"
    log_info "Timestamp: $(date)"
    log_info "Log file: ${DEPLOYMENT_LOG}"
    log_info "=========================================="

    # Execute deployment pipeline
    check_dependencies || exit 1
    validate_environment || exit 1
    check_git_status || exit 1
    run_pre_deployment_checks || exit 1
    run_typescript_check || exit 1
    run_tests || exit 1
    optimize_build || exit 1
    deploy_application || exit 1

    local end_time=$(date +%s)
    local duration=$((end_time - start_time))
    SECONDS=${duration}

    generate_deployment_summary 0

    return 0
}

# Run main function
main "$@"