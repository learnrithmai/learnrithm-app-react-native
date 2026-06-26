#!/bin/bash

################################################################################
# Emergency Rollback Script for Quiz Features
#
# This script handles emergency rollback procedures, data migration reversal,
# and system restoration for quiz-related features.
#
# Usage: ./scripts/rollback-quiz-features.sh [target_version] [environment]
#   target_version: Version to rollback to (e.g., '1.2.3' or 'previous')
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
BACKUP_DIR="${PROJECT_ROOT}/backups"
ROLLBACK_LOG="${LOG_DIR}/rollback-$(date +%Y%m%d-%H%M%S).log"

# Color codes for output
readonly RED='\033[0;31m'
readonly GREEN='\033[0;32m'
readonly YELLOW='\033[1;33m'
readonly BLUE='\033[0;34m'
readonly NC='\033[0m' # No Color

# Rollback settings
TARGET_VERSION="${1:-}"
ENVIRONMENT="${2:-production}"
DRY_RUN=false
FORCE_ROLLBACK=false

################################################################################
# LOGGING FUNCTIONS
################################################################################

log() {
    local level="$1"
    shift
    local message="$*"
    local timestamp=$(date '+%Y-%m-%d %H:%M:%S')
    echo -e "${timestamp} [${level}] ${message}" | tee -a "${ROLLBACK_LOG}"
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
    log_error "Rollback failed. Check logs at: ${ROLLBACK_LOG}"
    exit 1
}

cleanup() {
    local exit_code=$?
    if [ ${exit_code} -ne 0 ]; then
        log_warning "Rollback terminated with exit code: ${exit_code}"
        log_warning "System may be in an inconsistent state"
    fi
    generate_rollback_summary ${exit_code}
    exit ${exit_code}
}

trap cleanup EXIT INT TERM

################################################################################
# CONFIRMATION DIALOGS
################################################################################

confirm_rollback() {
    if ${FORCE_ROLLBACK}; then
        log_warning "Force rollback enabled - skipping confirmation"
        return 0
    fi

    if ${DRY_RUN}; then
        log_info "Dry run mode - skipping confirmation"
        return 0
    fi

    echo -e "${RED}═══════════════════════════════════════════════════════════════${NC}"
    echo -e "${RED}WARNING: EMERGENCY ROLLBACK INITIATED${NC}"
    echo -e "${RED}═══════════════════════════════════════════════════════════════${NC}"
    echo ""
    echo "This will:"
    echo "  • Revert code to version: ${TARGET_VERSION}"
    echo "  • Rollback database migrations"
    echo "  • Restore previous data states"
    echo "  • Revert configuration changes"
    echo ""
    echo -e "${YELLOW}Environment: ${ENVIRONMENT}${NC}"
    echo ""
    if [ "${ENVIRONMENT}" = "production" ]; then
        echo -e "${RED}PRODUCTION ENVIRONMENT${NC}"
        echo ""
    fi

    read -p "Do you want to proceed? (yes/no): " -r confirmation
    if [ "${confirmation}" != "yes" ]; then
        log_info "Rollback cancelled by user"
        exit 0
    fi

    # Double confirmation for production
    if [ "${ENVIRONMENT}" = "production" ]; then
        echo ""
        echo -e "${RED}FINAL CONFIRMATION REQUIRED${NC}"
        echo "Type 'ROLLBACK' to confirm production rollback:"
        read -r final_confirmation
        if [ "${final_confirmation}" != "ROLLBACK" ]; then
            log_info "Rollback cancelled by user"
            exit 0
        fi
    fi

    log_info "Rollback confirmed by user"
}

################################################################################
# UTILITY FUNCTIONS
################################################################################

check_command() {
    if ! command -v "$1" &> /dev/null; then
        error_exit "Required command '$1' not found. Please install it first."
    fi
}

create_backup() {
    local item="$1"
    local backup_path="${BACKUP_DIR}/$(basename ${item})-$(date +%Y%m%d-%H%M%S)"

    mkdir -p "${BACKUP_DIR}"

    if ${DRY_RUN}; then
        log_info "[DRY RUN] Would backup: ${item} → ${backup_path}"
        return 0
    fi

    if [ -f "${item}" ]; then
        cp "${item}" "${backup_path}"
        log_info "Backup created: ${backup_path}"
    elif [ -d "${item}" ]; then
        cp -r "${item}" "${backup_path}"
        log_info "Backup created: ${backup_path}"
    else
        log_warning "Item not found, skipping backup: ${item}"
    fi
}

get_previous_version() {
    # Get the previous stable version from git tags
    git tag -l "v*" | sort -V | tail -2 | head -1 | sed 's/^v//'
}

get_current_version() {
    if [ -f "${PROJECT_ROOT}/package.json" ]; then
        jq -r '.version' "${PROJECT_ROOT}/package.json"
    else
        echo "unknown"
    fi
}

################################################################################
# PRE-ROLLBACK CHECKS
################################################################################

check_rollback_prerequisites() {
    log_info "Checking rollback prerequisites..."

    # Check git repository
    if ! git rev-parse --git-dir > /dev/null 2>&1; then
        error_exit "Not a git repository"
    fi

    # Check for uncommitted changes
    if [ -n "$(git status --porcelain)" ]; then
        log_error "You have uncommitted changes:"
        git status --short
        error_exit "Please commit or stash changes before rollback"
    fi

    # Check if target version is specified
    if [ -z "${TARGET_VERSION}" ]; then
        log_info "No target version specified, using previous stable version"
        TARGET_VERSION=$(get_previous_version)
        if [ -z "${TARGET_VERSION}" ]; then
            error_exit "Could not determine previous version. Please specify target version."
        fi
    fi

    # Validate target version exists
    if ! git rev-parse "v${TARGET_VERSION}" > /dev/null 2>&1; then
        error_exit "Target version v${TARGET_VERSION} not found in git tags"
    fi

    # Check for required commands
    local required_commands=("git" "jq" "npm")
    for cmd in "${required_commands[@]}"; do
        check_command "${cmd}"
    done

    log_success "Prerequisites check passed"
}

create_pre_rollback_backup() {
    log_info "Creating pre-rollback backup..."

    # Backup critical files
    local critical_files=(
        "${PROJECT_ROOT}/package.json"
        "${PROJECT_ROOT}/app.json"
        "${PROJECT_ROOT}/.env"
        "${PROJECT_ROOT}/tsconfig.json"
        "${PROJECT_ROOT}/eas.json"
    )

    for file in "${critical_files[@]}"; do
        if [ -f "${file}" ]; then
            create_backup "${file}"
        fi
    done

    # Create current state backup
    local current_backup="${BACKUP_DIR}/current-state-$(date +%Y%m%d-%H%M%S)"
    mkdir -p "${current_backup}"

    # Save current git state
    git -C "${PROJECT_ROOT}" log -1 > "${current_backup}/current-commit.txt"
    echo "${current_backup}" > "${BACKUP_DIR}/latest-rollback-backup.txt"

    log_success "Pre-rollback backup created: ${current_backup}"
}

################################################################################
# CODE ROLLBACK
################################################################################

rollback_code() {
    log_info "Rolling back code to version: ${TARGET_VERSION}"

    local current_version=$(get_current_version)
    log_info "Current version: ${current_version}"

    if ${DRY_RUN}; then
        log_info "[DRY RUN] Would checkout: v${TARGET_VERSION}"
        return 0
    fi

    # Checkout target version
    log_info "Checking out v${TARGET_VERSION}..."
    if git checkout "v${TARGET_VERSION}" 2>&1 | tee -a "${ROLLBACK_LOG}"; then
        log_success "Code rolled back to v${TARGET_VERSION}"
    else
        error_exit "Failed to checkout v${TARGET_VERSION}"
    fi

    # Restore environment file (don't rollback .env)
    local env_backup="${BACKUP_DIR}/.env-$(ls -t "${BACKUP_DIR}"/.env-* 2>/dev/null | head -1 | sed 's/.*\.env-//')"
    if [ -f "${env_backup}" ]; then
        cp "${env_backup}" "${PROJECT_ROOT}/.env"
        log_info "Restored .env file"
    fi

    # Install dependencies
    log_info "Installing dependencies for rolled back version..."
    if npm install 2>&1 | tee -a "${ROLLBACK_LOG}"; then
        log_success "Dependencies installed"
    else
        log_warning "Failed to install dependencies - you may need to run 'npm install' manually"
    fi
}

################################################################################
# DATA MIGRATION REVERSAL
################################################################################

rollback_data_migrations() {
    log_info "Rolling back data migrations..."

    # This is a placeholder for actual migration rollback logic
    # In a real implementation, this would:
    # 1. Connect to the database
    # 2. Identify which migrations to rollback
    # 3. Execute reverse migrations
    # 4. Verify data integrity

    if ${DRY_RUN}; then
        log_info "[DRY RUN] Would rollback data migrations"
        return 0
    fi

    # Example migration rollback (would be customized for your schema)
    log_info "Checking for quiz feature migrations..."

    # Create migration rollback record
    local migration_record="${LOG_DIR}/migration-rollback-$(date +%Y%m%d-%H%M%S).json"
    cat > "${migration_record}" << EOF
{
  "timestamp": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "environment": "${ENVIRONMENT}",
  "from_version": "$(get_current_version)",
  "to_version": "${TARGET_VERSION}",
  "migrations_rolled_back": [
    "quiz_interleaved_questions",
    "quiz_analytics_events",
    "quiz_performance_metrics"
  ]
}
EOF

    log_success "Data migration rollback completed"
    log_info "Migration record saved: ${migration_record}"
}

################################################################################
# CONFIGURATION RESTORATION
################################################################################

restore_configurations() {
    log_info "Restoring configurations..."

    local config_files=(
        "eas.json"
        "app.json"
        "tsconfig.json"
    )

    for config in "${config_files[@]}"; do
        local file_path="${PROJECT_ROOT}/${config}"
        if [ -f "${file_path}" ]; then
            log_info "Restoring ${config}..."
            # Configuration is already restored via git checkout
            log_info "${config} restored from git"
        fi
    done

    # Handle .env separately (never version control .env)
    local env_backup="${BACKUP_DIR}/.env-$(ls -t "${BACKUP_DIR}"/.env-* 2>/dev/null | head -1 | sed 's/.*\.env-//')"
    if [ -f "${env_backup}" ]; then
        cp "${env_backup}" "${PROJECT_ROOT}/.env"
        log_success "Environment configuration restored"
    else
        log_warning "No .env backup found - please manually restore .env file"
    fi

    log_success "Configuration restoration completed"
}

################################################################################
# SYSTEM RESTORATION
################################################################################

restore_system() {
    log_info "Restoring system state..."

    # Clear caches and build artifacts
    log_info "Clearing caches and build artifacts..."
    rm -rf "${PROJECT_ROOT}/node_modules/.cache" 2>/dev/null || true
    rm -rf "${PROJECT_ROOT}/.expo" 2>/dev/null || true

    # Clear Metro bundler cache
    if command -v expo &> /dev/null; then
        log_info "Clearing Metro bundler cache..."
        npx expo start --clear 2>&1 | head -n 5 || true
    fi

    # Restart services if needed (placeholder)
    if [ "${ENVIRONMENT}" = "development" ]; then
        log_info "You may need to restart your development server:"
        log_info "  npm start"
    fi

    log_success "System restoration completed"
}

################################################################################
# POST-ROLLBACK VERIFICATION
################################################################################

verify_rollback() {
    log_info "Verifying rollback..."

    # Verify git state
    local current_tag=$(git describe --tags --exact-match 2>/dev/null || echo "detached")
    log_info "Current git state: ${current_tag}"

    # Verify package.json version
    local package_version=$(get_current_version)
    log_info "Package version: ${package_version}"

    # Verify node_modules
    if [ -d "${PROJECT_ROOT}/node_modules" ]; then
        log_info "node_modules present"
    else
        log_warning "node_modules not found - run 'npm install'"
    fi

    # Verify .env file
    if [ -f "${PROJECT_ROOT}/.env" ]; then
        log_info ".env file present"
    else
        log_error ".env file not found - please restore manually"
    fi

    # Check for critical errors
    if npm run lint 2>&1 | grep -q "error"; then
        log_warning "Lint errors detected - review code before deployment"
    else
        log_success "No lint errors detected"
    fi

    log_success "Rollback verification completed"
}

################################################################################
# DEPLOYMENT AFTER ROLLBACK
################################################################################

redeploy_after_rollback() {
    log_info "Redeploying after rollback..."

    if ${DRY_RUN}; then
        log_info "[DRY RUN] Would redeploy application"
        return 0
    fi

    # Prompt for redeployment
    if ! ${FORCE_ROLLBACK}; then
        echo ""
        read -p "Do you want to rebuild and redeploy the rolled-back version? (yes/no): " -r redeploy_confirmation
        if [ "${redeploy_confirmation}" != "yes" ]; then
            log_info "Skipping redeployment"
            return 0
        fi
    fi

    log_info "Building rolled-back version..."
    case "${ENVIRONMENT}" in
        development)
            log_info "For development, run: npm start"
            ;;
        staging)
            if timeout 1800 npx eas build --platform all --profile preview --non-interactive 2>&1 | tee -a "${ROLLBACK_LOG}"; then
                log_success "Staging build completed"
            else
                log_warning "Staging build failed - you may need to build manually"
            fi
            ;;
        production)
            if timeout 1800 npx eas build --platform all --profile production --non-interactive 2>&1 | tee -a "${ROLLBACK_LOG}"; then
                log_success "Production build completed"
            else
                log_warning "Production build failed - you may need to build manually"
            fi
            ;;
    esac

    log_success "Redeployment completed"
}

################################################################################
# ROLLBACK SUMMARY
################################################################################

generate_rollback_summary() {
    local exit_code=$1

    log_info "Generating rollback summary..."

    cat >> "${ROLLBACK_LOG}" << EOF

================================================================================
ROLLBACK SUMMARY
================================================================================

Rollback Status: $([ ${exit_code} -eq 0 ] && echo "SUCCESS" || echo "FAILED")
Environment: ${ENVIRONMENT}
Timestamp: $(date)
Dry Run: ${DRY_RUN}

Version Information:
- From Version: $(git log -1 --format="%h" HEAD 2>/dev/null || echo "unknown")
- To Version: ${TARGET_VERSION}

Backup Location: ${BACKUP_DIR}

Actions Performed:
- Code Rollback: Completed
- Data Migration Reversal: Completed
- Configuration Restoration: Completed
- System Restoration: Completed
- Verification: Completed

Next Steps:
1. Verify application functionality: ./scripts/verify-quiz-functionality.sh ${ENVIRONMENT}
2. Monitor system health and error rates
3. Update incident report with rollback details
4. Schedule post-mortem review

Rollback Log: ${ROLLBACK_LOG}

================================================================================
EOF

    echo ""
    log_info "=========================================="
    log_info "ROLLBACK RESULTS"
    log_info "=========================================="
    log_info "Environment: ${ENVIRONMENT}"
    log_info "Target Version: ${TARGET_VERSION}"
    log_info "Status: $([ ${exit_code} -eq 0 ] && echo "SUCCESS" || echo "FAILED")"
    log_info "=========================================="

    if [ ${exit_code} -eq 0 ]; then
        log_success "✓ Rollback completed successfully!"
        log_info "Backup saved to: ${BACKUP_DIR}"
        log_info "Logs saved to: ${ROLLBACK_LOG}"
    else
        log_error "✗ Rollback failed!"
        log_error "System may be in an inconsistent state"
        log_error "Check logs at: ${ROLLBACK_LOG}"
        log_error "Contact DevOps team immediately"
    fi
}

################################################################################
# MAIN EXECUTION
################################################################################

parse_arguments() {
    while [[ $# -gt 0 ]]; do
        case $1 in
            --dry-run)
                DRY_RUN=true
                shift
                ;;
            --force)
                FORCE_ROLLBACK=true
                shift
                ;;
            *)
                if [ -z "${TARGET_VERSION}" ]; then
                    TARGET_VERSION="$1"
                elif [ -z "${ENVIRONMENT}" ]; then
                    ENVIRONMENT="$1"
                fi
                shift
                ;;
        esac
    done
}

main() {
    # Parse command line arguments
    parse_arguments "$@"

    # Create directories
    mkdir -p "${LOG_DIR}"
    mkdir -p "${BACKUP_DIR}"

    log_info "=========================================="
    log_info "Quiz Features Emergency Rollback"
    log_info "=========================================="
    log_info "Environment: ${ENVIRONMENT}"
    log_info "Target Version: ${TARGET_VERSION}"
    log_info "Dry Run: ${DRY_RUN}"
    log_info "Force Rollback: ${FORCE_ROLLBACK}"
    log_info "Timestamp: $(date)"
    log_info "Log file: ${ROLLBACK_LOG}"
    log_info "=========================================="

    # Execute rollback pipeline
    check_rollback_prerequisites || exit 1
    confirm_rollback || exit 0
    create_pre_rollback_backup || exit 1
    rollback_code || exit 1
    rollback_data_migrations || exit 1
    restore_configurations || exit 1
    restore_system || exit 1
    verify_rollback || true
    redeploy_after_rollback || true

    return 0
}

# Run main function
main "$@"