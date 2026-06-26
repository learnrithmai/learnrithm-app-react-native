#!/bin/bash

################################################################################
# Post-Deployment Verification Script for Quiz Features
#
# This script performs comprehensive smoke tests, API connectivity verification,
# performance validation, and error monitoring setup after deployment.
#
# Usage: ./scripts/verify-quiz-functionality.sh [environment]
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
VERIFICATION_LOG="${LOG_DIR}/verification-$(date +%Y%m%d-%H%M%S).log"

# Color codes for output
readonly RED='\033[0;31m'
readonly GREEN='\033[0;32m'
readonly YELLOW='\033[1;33m'
readonly BLUE='\033[0;34m'
readonly NC='\033[0m' # No Color

# Verification settings
ENVIRONMENT="${1:-production}"
API_TIMEOUT=30  # 30 seconds
MAX_RETRIES=3
PERFORMANCE_THRESHOLD_MS=2000  # 2 seconds

# Test counters
TOTAL_TESTS=0
PASSED_TESTS=0
FAILED_TESTS=0

################################################################################
# LOGGING FUNCTIONS
################################################################################

log() {
    local level="$1"
    shift
    local message="$*"
    local timestamp=$(date '+%Y-%m-%d %H:%M:%S')
    echo -e "${timestamp} [${level}] ${message}" | tee -a "${VERIFICATION_LOG}"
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
    log_error "Verification failed. Check logs at: ${VERIFICATION_LOG}"
    exit 1
}

trap cleanup EXIT

cleanup() {
    local exit_code=$?
    if [ ${exit_code} -ne 0 ]; then
        log_warning "Verification terminated with exit code: ${exit_code}"
    fi
    generate_verification_summary ${exit_code}
    exit ${exit_code}
}

################################################################################
# TEST TRACKING FUNCTIONS
################################################################################

run_test() {
    local test_name="$1"
    shift
    local test_command="$*"

    ((TOTAL_TESTS++))
    log_info "Running test ${TOTAL_TESTS}: ${test_name}"

    if eval "${test_command}"; then
        ((PASSED_TESTS++))
        log_success "✓ Test passed: ${test_name}"
        return 0
    else
        ((FAILED_TESTS++))
        log_error "✗ Test failed: ${test_name}"
        return 1
    fi
}

################################################################################
# UTILITY FUNCTIONS
################################################################################

check_command() {
    if ! command -v "$1" &> /dev/null; then
        error_exit "Required command '$1' not found. Please install it first."
    fi
}

get_api_url() {
    local env="$1"

    case "${env}" in
        development)
            echo "https://dev-api.learnrithm.com/api/v2"
            ;;
        staging)
            echo "https://staging-api.learnrithm.com/api/v2"
            ;;
        production)
            echo "https://api.learnrithm.com/api/v2"
            ;;
        *)
            echo "https://api.learnrithm.com/api/v2"
            ;;
    esac
}

get_app_url() {
    local env="$1"

    case "${env}" in
        development)
            echo "exp://localhost:19000"
            ;;
        staging)
            echo "https://staging-app.learnrithm.com"
            ;;
        production)
            echo "https://app.learnrithm.com"
            ;;
        *)
            echo "https://app.learnrithm.com"
            ;;
    esac
}

measure_response_time() {
    local url="$1"
    local start_time=$(date +%s%3N)  # Milliseconds
    local http_code=$(curl -s -o /dev/null -w "%{http_code}" --max-time ${API_TIMEOUT} "${url}")
    local end_time=$(date +%s%3N)
    local response_time=$((end_time - start_time))

    echo "${http_code}:${response_time}"
}

################################################################################
# PRE-VERIFICATION CHECKS
################################################################################

check_dependencies() {
    log_info "Checking system dependencies..."

    local required_commands=("curl" "jq" "git")
    for cmd in "${required_commands[@]}"; do
        check_command "${cmd}"
    done

    log_success "All required dependencies are installed"
}

load_environment_variables() {
    log_info "Loading environment variables..."

    if [ ! -f "${PROJECT_ROOT}/.env" ]; then
        error_exit ".env file not found"
    fi

    # Load environment variables
    set -a
    source "${PROJECT_ROOT}/.env"
    set +a

    # Verify critical variables
    if [ -z "${EXPO_PUBLIC_API_URL:-}" ]; then
        error_exit "EXPO_PUBLIC_API_URL not set"
    fi

    log_success "Environment variables loaded"
}

################################################################################
# POST-DEPLOYMENT SMOKE TESTS
################################################################################

run_smoke_tests() {
    log_info "Running post-deployment smoke tests..."

    API_BASE_URL=$(get_api_url "${ENVIRONMENT}")
    APP_URL=$(get_app_url "${ENVIRONMENT}")

    log_info "API Base URL: ${API_BASE_URL}"
    log_info "App URL: ${APP_URL}"

    # Test 1: API Health Check
    run_test "API Health Check" \
        "test_api_health"

    # Test 2: Quiz API Endpoints
    run_test "Quiz Session Creation Endpoint" \
        "test_quiz_session_endpoint"

    run_test "Quiz Question Retrieval Endpoint" \
        "test_quiz_question_endpoint"

    # Test 3: Authentication Endpoints
    run_test "User Authentication Endpoint" \
        "test_auth_endpoint"

    # Test 4: Course API Endpoints
    run_test "Course Listing Endpoint" \
        "test_course_endpoint"

    # Test 5: Analytics Endpoints
    run_test "Analytics Tracking Endpoint" \
        "test_analytics_endpoint"

    # Test 6: App Accessibility
    run_test "App URL Accessibility" \
        "test_app_accessibility"

    log_success "Smoke tests completed"
}

test_api_health() {
    local url="${API_BASE_URL}/health"
    local result=$(measure_response_time "${url}")
    local http_code=$(echo "${result}" | cut -d':' -f1)

    [ "${http_code}" = "200" ] || [ "${http_code}" = "204" ]
}

test_quiz_session_endpoint() {
    local url="${API_BASE_URL}/quiz/sessions"
    local result=$(curl -s -X POST \
        -H "Content-Type: application/json" \
        -H "Authorization: Bearer test_token" \
        --max-time ${API_TIMEOUT} \
        "${url}" 2>&1)

    # Should return 401 (unauthorized) or 400 (bad request) but not 500
    local http_code=$(curl -s -o /dev/null -w "%{http_code}" -X POST \
        -H "Content-Type: application/json" \
        -H "Authorization: Bearer test_token" \
        --max-time ${API_TIMEOUT} \
        "${url}")

    [ "${http_code}" != "000" ] && [ "${http_code}" != "500" ] && [ "${http_code}" != "502" ] && [ "${http_code}" != "503" ]
}

test_quiz_question_endpoint() {
    local url="${API_BASE_URL}/quiz/sessions/test/questions"
    local result=$(curl -s --max-time ${API_TIMEOUT} "${url}" 2>&1)

    # Should return 404 or 401 but not 500
    local http_code=$(curl -s -o /dev/null -w "%{http_code}" --max-time ${API_TIMEOUT} "${url}")

    [ "${http_code}" != "000" ] && [ "${http_code}" != "500" ] && [ "${http_code}" != "502" ] && [ "${http_code}" != "503" ]
}

test_auth_endpoint() {
    local url="${API_BASE_URL}/auth/login"
    local http_code=$(curl -s -o /dev/null -w "%{http_code}" -X POST \
        -H "Content-Type: application/json" \
        -d '{"email":"test@example.com","password":"test123"}' \
        --max-time ${API_TIMEOUT} \
        "${url}")

    # Should return 401 or 422 but not 500
    [ "${http_code}" != "000" ] && [ "${http_code}" != "500" ] && [ "${http_code}" != "502" ] && [ "${http_code}" != "503" ]
}

test_course_endpoint() {
    local url="${API_BASE_URL}/courses"
    local http_code=$(curl -s -o /dev/null -w "%{http_code}" --max-time ${API_TIMEOUT} "${url}")

    # Should return 200 or 401 but not 500
    [ "${http_code}" != "000" ] && [ "${http_code}" != "500" ] && [ "${http_code}" != "502" ] && [ "${http_code}" != "503" ]
}

test_analytics_endpoint() {
    local url="${API_BASE_URL}/analytics/events"
    local http_code=$(curl -s -o /dev/null -w "%{http_code}" -X POST \
        -H "Content-Type: application/json" \
        -d '{"event":"test_event","properties":{}}' \
        --max-time ${API_TIMEOUT} \
        "${url}")

    # Should return 401 or 400 but not 500
    [ "${http_code}" != "000" ] && [ "${http_code}" != "500" ] && [ "${http_code}" != "502" ] && [ "${http_code}" != "503" ]
}

test_app_accessibility() {
    local url="${APP_URL}"
    local http_code=$(curl -s -o /dev/null -w "%{http_code}" --max-time ${API_TIMEOUT} "${url}")

    # Should return 200, 301, or 302
    [ "${http_code}" = "200" ] || [ "${http_code}" = "301" ] || [ "${http_code}" = "302" ]
}

################################################################################
# API CONNECTIVITY VERIFICATION
################################################################################

verify_api_connectivity() {
    log_info "Verifying API connectivity..."

    API_BASE_URL=$(get_api_url "${ENVIRONMENT}")

    # Test API endpoints
    local endpoints=(
        "/health"
        "/quiz/sessions"
        "/courses"
        "/user/profile"
    )

    for endpoint in "${endpoints[@]}"; do
        local url="${API_BASE_URL}${endpoint}"
        log_info "Testing endpoint: ${endpoint}"

        local result=$(measure_response_time "${url}")
        local http_code=$(echo "${result}" | cut -d':' -f1)
        local response_time=$(echo "${result}" | cut -d':' -f2)

        log_info "  HTTP Code: ${http_code}, Response Time: ${response_time}ms"

        if [ "${response_time}" -gt ${PERFORMANCE_THRESHOLD_MS} ]; then
            log_warning "  ⚠ Slow response time: ${response_time}ms (threshold: ${PERFORMANCE_THRESHOLD_MS}ms)"
        fi
    done

    log_success "API connectivity verification completed"
}

################################################################################
# PERFORMANCE VALIDATION
################################################################################

validate_performance() {
    log_info "Validating performance metrics..."

    API_BASE_URL=$(get_api_url "${ENVIRONMENT}")

    # Test critical endpoints for performance
    local critical_endpoints=(
        "${API_BASE_URL}/health"
        "${API_BASE_URL}/quiz/sessions"
        "${API_BASE_URL}/courses"
    )

    local total_response_time=0
    local endpoint_count=${#critical_endpoints[@]}

    for endpoint in "${critical_endpoints[@]}"; do
        log_info "Testing performance: ${endpoint}"

        # Run multiple requests and calculate average
        local total_time=0
        local iterations=5

        for i in $(seq 1 ${iterations}); do
            local result=$(measure_response_time "${endpoint}")
            local response_time=$(echo "${result}" | cut -d':' -f2)
            total_time=$((total_time + response_time))
        done

        local avg_time=$((total_time / iterations))
        total_response_time=$((total_response_time + avg_time))

        log_info "  Average response time: ${avg_time}ms (${iterations} iterations)"

        if [ ${avg_time} -gt ${PERFORMANCE_THRESHOLD_MS} ]; then
            log_warning "  ⚠ Performance issue detected: ${avg_time}ms exceeds threshold ${PERFORMANCE_THRESHOLD_MS}ms"
        fi
    done

    local overall_avg=$((total_response_time / endpoint_count))
    log_info "Overall average response time: ${overall_avg}ms"

    if [ ${overall_avg} -le ${PERFORMANCE_THRESHOLD_MS} ]; then
        log_success "Performance validation passed (avg: ${overall_avg}ms)"
    else
        log_warning "Performance validation completed with warnings"
    fi
}

################################################################################
# ERROR MONITORING SETUP
################################################################################

setup_error_monitoring() {
    log_info "Setting up error monitoring..."

    # Check Sentry configuration
    if [ -n "${SENTRY_DSN:-}" ] || [ -n "${EXPO_PUBLIC_SENTRY_DSN:-}" ]; then
        log_info "Sentry DSN found - error monitoring is enabled"

        # Test Sentry endpoint
        local sentry_test_url=$(echo "${SENTRY_DSN:-${EXPO_PUBLIC_SENTRY_DSN}}" | sed 's|https://||' | cut -d'@' -f2 | cut -d'/' -f1)

        if curl -s --max-time 10 "https://${sentry_test_url}/healthcheck" > /dev/null 2>&1; then
            log_success "Sentry endpoint is accessible"
        else
            log_warning "Sentry endpoint may not be accessible"
        fi
    else
        log_warning "Sentry DSN not found - error monitoring may not be enabled"
    fi

    # Check Firebase Analytics configuration
    if [ -n "${EXPO_PUBLIC_FIREBASE_API_KEY:-}" ] || [ -n "${FIREBASE_API_KEY:-}" ]; then
        log_info "Firebase Analytics is configured"
        log_success "Analytics tracking is enabled"
    else
        log_warning "Firebase Analytics configuration not found"
    fi

    # Check AppsFlyer configuration
    if [ -n "${EXPO_PUBLIC_APPSFLYER_DEV_KEY:-}" ]; then
        log_info "AppsFlyer is configured"
        log_success "Mobile attribution tracking is enabled"
    else
        log_warning "AppsFlyer configuration not found"
    fi

    log_success "Error monitoring setup completed"
}

################################################################################
# QUIZ FUNCTIONALITY TESTS
################################################################################

test_quiz_functionality() {
    log_info "Testing quiz-specific functionality..."

    API_BASE_URL=$(get_api_url "${ENVIRONMENT}")

    # Test quiz session creation simulation
    run_test "Quiz Session Flow" \
        "test_quiz_session_flow"

    # Test quiz question retrieval simulation
    run_test "Quiz Question Retrieval" \
        "test_quiz_question_retrieval"

    # Test quiz submission simulation
    run_test "Quiz Submission Flow" \
        "test_quiz_submission"

    log_success "Quiz functionality tests completed"
}

test_quiz_session_flow() {
    # Simulate quiz session creation request
    local url="${API_BASE_URL}/quiz/sessions"
    local http_code=$(curl -s -o /dev/null -w "%{http_code}" -X POST \
        -H "Content-Type: application/json" \
        -H "Authorization: Bearer test_token" \
        -d '{"topic":"math","difficulty":"intermediate"}' \
        --max-time ${API_TIMEOUT} \
        "${url}")

    # Should not return 5xx error
    [ "${http_code}" != "500" ] && [ "${http_code}" != "502" ] && [ "${http_code}" != "503" ]
}

test_quiz_question_retrieval() {
    local url="${API_BASE_URL}/quiz/sessions/test123/questions"
    local http_code=$(curl -s -o /dev/null -w "%{http_code}" --max-time ${API_TIMEOUT} "${url}")

    # Should not return 5xx error
    [ "${http_code}" != "500" ] && [ "${http_code}" != "502" ] && [ "${http_code}" != "503" ]
}

test_quiz_submission() {
    local url="${API_BASE_URL}/quiz/sessions/test123/submit"
    local http_code=$(curl -s -o /dev/null -w "%{http_code}" -X POST \
        -H "Content-Type: application/json" \
        -H "Authorization: Bearer test_token" \
        -d '{"answers":[],"time_spent":300}' \
        --max-time ${API_TIMEOUT} \
        "${url}")

    # Should not return 5xx error
    [ "${http_code}" != "500" ] && [ "${http_code}" != "502" ] && [ "${http_code}" != "503" ]
}

################################################################################
# DEPLOYMENT HEALTH CHECK
################################################################################

check_deployment_health() {
    log_info "Checking deployment health..."

    # Verify build is accessible
    if [ "${ENVIRONMENT}" = "development" ]; then
        log_info "Development environment - checking local build server..."
        if curl -s --max-time 5 "http://localhost:19000" > /dev/null 2>&1; then
            log_success "Development build server is running"
        else
            log_warning "Development build server may not be running"
        fi
    fi

    # Check for recent git commits
    if git -C "${PROJECT_ROOT}" rev-parse --git-dir > /dev/null 2>&1; then
        local last_commit=$(git -C "${PROJECT_ROOT}" log -1 --format="%h %cd" --date=relative 2>/dev/null || echo "unknown")
        log_info "Last commit: ${last_commit}"
    fi

    # Check disk space
    local disk_usage=$(df -h "${PROJECT_ROOT}" | awk 'NR==2 {print $5}' | tr -d '%')
    log_info "Disk usage: ${disk_usage}%"

    if [ ${disk_usage} -gt 90 ]; then
        log_warning "⚠ High disk usage: ${disk_usage}%"
    fi

    log_success "Deployment health check completed"
}

################################################################################
# VERIFICATION SUMMARY
################################################################################

generate_verification_summary() {
    local exit_code=$1

    log_info "Generating verification summary..."

    cat >> "${VERIFICATION_LOG}" << EOF

================================================================================
VERIFICATION SUMMARY
================================================================================

Environment: ${ENVIRONMENT}
Timestamp: $(date)
Exit Code: ${exit_code}

Test Results:
- Total Tests: ${TOTAL_TESTS}
- Passed: ${PASSED_TESTS}
- Failed: ${FAILED_TESTS}
- Success Rate: $(( (PASSED_TESTS * 100) / (TOTAL_TESTS > 0 ? TOTAL_TESTS : 1) ))%

API Configuration:
- Base URL: ${API_BASE_URL:-unknown}
- App URL: ${APP_URL:-unknown}

Monitoring Status:
- Sentry: $([ -n "${SENTRY_DSN:-${EXPO_PUBLIC_SENTRY_DSN:-}}" ] && echo "Enabled" || echo "Not configured")
- Firebase Analytics: $([ -n "${EXPO_PUBLIC_FIREBASE_API_KEY:-${FIREBASE_API_KEY:-}}" ] && echo "Enabled" || echo "Not configured")
- AppsFlyer: $([ -n "${EXPO_PUBLIC_APPSFLYER_DEV_KEY:-}" ] && echo "Enabled" || echo "Not configured")

Verification Log: ${VERIFICATION_LOG}

Recommendations:
$([ ${FAILED_TESTS} -gt 0 ] && echo "⚠ Review failed tests and fix critical issues before promoting to production." || echo "✓ All tests passed. System is ready for production use.")

================================================================================
EOF

    echo ""
    log_info "=========================================="
    log_info "VERIFICATION RESULTS"
    log_info "=========================================="
    log_info "Environment: ${ENVIRONMENT}"
    log_info "Total Tests: ${TOTAL_TESTS}"
    log_info "Passed: ${PASSED_TESTS}"
    log_info "Failed: ${FAILED_TESTS}"
    log_info "Success Rate: $(( (PASSED_TESTS * 100) / (TOTAL_TESTS > 0 ? TOTAL_TESTS : 1) ))%"
    log_info "=========================================="

    if [ ${exit_code} -eq 0 ] && [ ${FAILED_TESTS} -eq 0 ]; then
        log_success "✓ All verification checks passed!"
    elif [ ${FAILED_TESTS} -gt 0 ]; then
        log_warning "⚠ Some tests failed. Review the logs above."
    else
        log_error "✗ Verification failed!"
    fi

    log_info "Logs saved to: ${VERIFICATION_LOG}"
}

################################################################################
# MAIN EXECUTION
################################################################################

main() {
    # Create logs directory
    mkdir -p "${LOG_DIR}"

    log_info "=========================================="
    log_info "Quiz Functionality Verification"
    log_info "=========================================="
    log_info "Environment: ${ENVIRONMENT}"
    log_info "Timestamp: $(date)"
    log_info "Log file: ${VERIFICATION_LOG}"
    log_info "=========================================="

    # Execute verification pipeline
    check_dependencies || exit 1
    load_environment_variables || exit 1
    run_smoke_tests || true
    verify_api_connectivity || true
    validate_performance || true
    setup_error_monitoring || true
    test_quiz_functionality || true
    check_deployment_health || true

    # Exit with appropriate code
    if [ ${FAILED_TESTS} -gt 0 ]; then
        exit 1
    else
        exit 0
    fi
}

# Run main function
main "$@"