# Deployment Scripts

This directory contains automated deployment scripts for the Learnrithm quiz features.

## Scripts Overview

### 1. deploy-quiz-interleaved.sh
Main deployment script that handles the complete deployment process.

**Usage:**
```bash
./scripts/deploy-quiz-interleaved.sh [environment]
```

**Environments:**
- `development` - Development builds with debugging enabled
- `staging` - Internal testing/beta builds
- `production` - Production builds for app stores (default)

**Features:**
- Pre-deployment checks (Node.js version, disk space, memory)
- TypeScript compilation verification
- Automated test execution
- Build optimization
- Version management
- Git tagging
- App store submission

**Example:**
```bash
# Deploy to staging
./scripts/deploy-quiz-interleaved.sh staging

# Deploy to production
./scripts/deploy-quiz-interleaved.sh production
```

### 2. verify-quiz-functionality.sh
Post-deployment verification script with comprehensive testing.

**Usage:**
```bash
./scripts/verify-quiz-functionality.sh [environment]
```

**Environments:**
- `development` - Development environment
- `staging` - Staging environment
- `production` - Production environment (default)

**Features:**
- API connectivity verification
- Performance validation (response times)
- Quiz functionality smoke tests
- Error monitoring setup verification
- Deployment health checks
- Detailed reporting

**Example:**
```bash
# Verify staging deployment
./scripts/verify-quiz-functionality.sh staging

# Verify production deployment
./scripts/verify-quiz-functionality.sh production
```

### 3. rollback-quiz-features.sh
Emergency rollback script for reverting problematic deployments.

**Usage:**
```bash
./scripts/rollback-quiz-features.sh [target_version] [environment]
```

**Parameters:**
- `target_version` - Version to rollback to (e.g., '1.2.3' or 'previous')
- `environment` - Target environment (default: 'production')

**Options:**
- `--dry-run` - Simulate rollback without making changes
- `--force` - Skip confirmation prompts

**Features:**
- Pre-rollback backup creation
- Code rollback via git
- Data migration reversal
- Configuration restoration
- System state restoration
- Post-rollback verification
- Automated redeployment

**Example:**
```bash
# Rollback to previous version in staging (dry run)
./scripts/rollback-quiz-features.sh previous staging --dry-run

# Rollback to version 1.2.3 in production
./scripts/rollback-quiz-features.sh 1.2.3 production

# Force rollback without confirmation
./scripts/rollback-quiz-features.sh 1.2.3 production --force
```

## Log Files

All scripts generate detailed logs in the `/logs` directory:

- **Deployment logs:** `/logs/deployment-YYYYMMDD-HHMMSS.log`
- **Verification logs:** `/logs/verification-YYYYMMDD-HHMMSS.log`
- **Rollback logs:** `/logs/rollback-YYYYMMDD-HHMMSS.log`

## Backup System

The rollback script automatically creates backups before rollback:
- Location: `/backups/`
- Includes: package.json, app.json, .env, tsconfig.json
- Timestamped for easy identification

## Error Handling

All scripts include:
- Comprehensive error handling
- Colored console output (INFO, SUCCESS, WARNING, ERROR)
- Automatic cleanup on failure
- Detailed logging for troubleshooting
- Exit codes for CI/CD integration

## Prerequisites

Before running deployment scripts, ensure:
1. Node.js 18+ and npm are installed
2. Git repository is properly configured
3. `.env` file exists with required variables
4. EAS CLI is configured for app store submission
5. Sufficient disk space (minimum 5GB)

## Troubleshooting

### Common Issues

**TypeScript compilation fails:**
- Check TypeScript errors in the deployment log
- Fix type errors and retry deployment

**Tests fail during deployment:**
- Review test output in logs
- Fix failing tests locally first
- Use `npm run test` to reproduce

**Build timeout:**
- Current timeout: 30 minutes
- Adjust `BUILD_TIMEOUT` in script if needed

**Rollback fails:**
- Check git history for target version tag
- Verify network connectivity
- Review logs for specific errors

## CI/CD Integration

These scripts can be integrated into CI/CD pipelines:

**GitHub Actions Example:**
```yaml
- name: Deploy to Production
  run: ./scripts/deploy-quiz-interleaved.sh production

- name: Verify Deployment
  run: ./scripts/verify-quiz-functionality.sh production
```

## Support

For issues or questions about deployment scripts:
- Check logs in `/logs/` directory
- Review error messages in console output
- Contact DevOps team for assistance

## Security Notes

- Scripts require proper authentication tokens in `.env`
- Production deployments require explicit confirmation
- Rollbacks require double confirmation for production
- Sensitive data is never logged
- `.env` file is handled separately during rollbacks

---

**Version:** 1.0.0
**Last Updated:** June 2026
**Maintained By:** Learnrithm DevOps Team