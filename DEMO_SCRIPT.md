# 10–15 Minute Demo Script

## Minute 0–1 — Executive context

Say:

> "I'm going to start Devin in the lowest-risk, highest-trust part of the BofA roadmap: compliance-critical test coverage. We are not asking Devin to change customer-facing digital banking behavior on day one. We are asking it to create evidence."

Show:

- `README.md`
- `services/`
- `DEMO_TICKET.md`

## Minute 1–3 — Show the gap

Run:

```bash
npm run test:coverage
```

Say:

> "The happy path is tested, but branch coverage is weak around invalid inputs, provider failures, challenge/deny flows, and audit logging. That maps directly to the OCC concern: not just line coverage, but evidence on critical paths."

## Minute 3–4 — Prompt Devin

Use `DEVIN_PROMPT.md`.

Say:

> "Notice the constraints: existing framework, no production behavior changes unless required, small PR, and validation commands. This is controlled autonomy."

## Minute 4–8 — Investigation and edits

Narrate while Devin works:

> "This is not autocomplete. Devin is reading the repo like a new engineer: package scripts, tests, mocks, source code, then it makes a plan and edits."

Expected changes:

- More cases in `authService.test.ts`
- More cases in `pii.test.ts`
- Possibly `validation.test.ts`

## Minute 8–11 — Validation

Run or show Devin running:

```bash
npm test
npm run test:coverage
npm run typecheck
npm run lint
```

Say:

> "The output is reviewable evidence: commands run, coverage delta, and concrete scenarios. Humans still approve the PR."

## Minute 11–13 — PR review

Show PR summary.

Say:

> "This is the unit of enterprise value: not AI code in production, but a small, auditable PR that increases confidence in a regulated path."

## Minute 13–15 — Scale and expansion

Say:

> "Once BofA sees 10–20 PRs like this across auth, transaction, PII, and audit services, we have earned the right to move to Angular migration. The same operating model applies: small slices, CI, downstream validation, and human review."
