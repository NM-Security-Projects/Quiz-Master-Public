# Agent Guidelines — Quiz Master Public

## Git Workflow & Branch Protection

- **Branches:**
  - `dev` — active day-to-day development work.
  - `test` — staging / verification.
  - `main` — production (protected by GitHub Ruleset `"Protect main"`, blocking deletions and force pushes, with Repository admin bypass).
- **CI/CD:**
  - `.github/workflows/deploy.yml` runs on pushes to `main` only. It executes `npm test` (Vitest) before building and deploying to GitHub Pages, and aborts the deploy if tests fail.
- **Rules:**
  1. Perform all day-to-day edits, commits, and pushes on `dev`. Do not run `npm test` on every `dev` commit or push — keep `dev` fast.
  2. **NEVER** push or merge directly to `test` or `main` without explicit user approval first.
  3. Before asking to promote changes to `test` or `main`, run `npm test` locally and report the pass/fail result.
  4. **NEVER** force-push or attempt to delete `main`.
