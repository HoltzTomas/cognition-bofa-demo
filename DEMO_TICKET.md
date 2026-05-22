# Demo Ticket: Improve Auth Service Compliance Coverage

## Background

The OCC readiness review identified low test coverage around authentication, PII handling, and audit logging paths in `services/auth-service`.

Current tests mostly cover the happy path. The service needs stronger coverage for error handling and data validation.

## Task

Increase test coverage for `services/auth-service` compliance-critical paths.

Focus on:

- Invalid `customerId`, `deviceId`, `ipAddress`, and `mfaToken` inputs
- Auth provider denial
- Auth provider MFA challenge
- Auth provider timeout/unavailable errors
- Audit events are emitted for denied/challenge/error outcomes
- PII fields are redacted before audit logging
- PII helper edge cases for short customer IDs and malformed IP addresses

## Constraints

- Do not change production behavior unless required for testability.
- Use the existing Vitest framework and mocking style.
- Keep changes small and reviewable.
- Do not introduce external services.
- Do not log or commit secrets.

## Validation

Run:

```bash
npm test
npm run test:coverage
npm run typecheck
npm run lint
```

## PR expectations

The PR should include:

- Summary of test scenarios added
- Coverage delta
- Commands run
- Risk notes
