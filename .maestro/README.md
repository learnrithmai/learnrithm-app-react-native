# Learnrithm E2E flows (maestro-runner)

iOS simulator suite. Runs against the dev client + local backend
(`EXPO_PUBLIC_API_URL=http://localhost:5000/api/v2` at Metro start).

## Run

```bash
cd expo
npx maestro-runner --platform ios test .maestro/ \
  -e LOGIN_EMAIL=peter@learnrithm.com -e LOGIN_PASSWORD='...'
```

Single flow:

```bash
npx maestro-runner --platform ios test .maestro/02_login_valid.yaml \
  -e LOGIN_EMAIL=... -e LOGIN_PASSWORD=...
```

## Run order (matters — state)

| # | Flow | State |
|---|------|-------|
| 01 | login_edge_cases | logged out |
| 02 | login_valid | logs in |
| 03-09 | tabs / dashboard / quiz / ai-helper / profile / settings / course | logged in |
| 10 | logout | logs out |
| 11 | forgot_password | logged out (sends real reset email) |
| 12 | signup_validation | logged out (no account created) |

maestro-runner runs a folder alphabetically, which matches the table.

Notes:
- 01 must run before 02 (edge cases need the signed-out SignInScreen).
- Wrong-password is attempted exactly once (rate-limit safety).
- 08 asserts the Delete Account row but never confirms it.
- Screenshots land in `.maestro/screenshots/` (or runner output dir).
