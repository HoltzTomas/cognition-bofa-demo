# Prompt to Use During the Demo

```text
Increase test coverage for services/auth-service compliance-critical paths.

Focus on invalid input, auth provider denial, MFA challenge, auth provider unavailable errors, PII redaction, and audit logging behavior.

Do not change production behavior unless required for testability. Use the existing Vitest framework and mocking conventions. Keep the PR small and reviewable.

Run npm test, npm run test:coverage, npm run typecheck, and npm run lint. Then open a PR with the test scenarios added, coverage delta, commands run, and risk notes.
```
