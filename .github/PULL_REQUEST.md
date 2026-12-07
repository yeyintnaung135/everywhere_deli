# Add CI integration and frontend unit tests

## Summary

- Add one GitHub Actions workflow for frontend and backend integration checks, with no deployment steps.
- Run only the jobs for the files that changed: frontend-only changes skip backend, backend-only changes skip frontend.
- Set up Vitest unit tests for the Next.js app and run them in frontend CI.

## What changed

- `.github/workflows/ci.yml`
  - Runs on push and pull request.
  - Detects changed paths, then starts Frontend and/or Backend jobs.
  - Frontend: install, lint, typecheck, unit tests, production build.
  - Backend: install, Django check, migrate, tests against MySQL 8.4.
- Frontend unit tests with Vitest, React Testing Library, and jsdom.
  - `npm run test` runs the suite once.
  - `npm run test:watch` re-runs tests on change.
  - Coverage includes locales, language switching, sidebar, dashboard, orders, and customers.

## Test plan

- [ ] Open a PR or push a frontend-only change and confirm only the Frontend CI job runs.
- [ ] Push a backend-only change and confirm only the Backend CI job runs.
- [ ] From `front/`, run `npm run test` and confirm 20 tests pass.
- [ ] From `front/`, run `npx tsc --noEmit`.
- [ ] From `front/`, run `npm run build`.
- [ ] Confirm backend CI can migrate and run Django tests against MySQL.

## Notes

- Frontend CI currently fails at lint because of two existing ESLint errors:
  - `front/app/customers/page.tsx`: `prefer-const` on `end`
  - `front/components/i18n/LanguageProvider.tsx`: `react-hooks/set-state-in-effect`
- `develop` and `master` currently point at the same commit, so a PR from `develop` into `master` will show no file changes until new commits are added on `develop`.
