# QA automation portfolio

API and end-to-end tests I wrote against my own projects.

- `postman/`: Postman collection with assertions for the public Project Aether API (health, input validation, error handling). Run with `npm run test:api` (Newman).
- `tests/`: Playwright suite for gabrielpenha.vercel.app (routes, noindex, no cross-navigation, 404), desktop and mobile. Run with `npm run test:e2e`.
- `.github/workflows/qa.yml`: runs both in GitHub Actions.

Found while writing it: `GET /jobs/{id}` in Project Aether returned 500 for a malformed id. Fixed with UUID validation and a regression test.
