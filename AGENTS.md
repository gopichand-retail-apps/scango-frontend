# ScanGo frontend

Self-checkout kiosk UI (shopper screens) and a separate `/staff` attendant console. Synthetic data on loopback only;
no shopper identity and no real payment.

- Stack: React + Vite + TypeScript (strict), zod, Vitest, Playwright. Node 24.15.0 (`.nvmrc`).
- Ports: the owner's live app uses UI 5111 / API 5112. Browser tests use 5113 / 5114 and start their own servers;
  they reuse running servers only with `SCANGO_E2E_REUSE=true` (never in CI).
- All UI copy lives in `public/scango-model.json` (strict, `"version": 1`, validated by `src/lib/model-schema.ts`).
  Add no literal UI text. Keep `public/scango.model.json` (legacy, unused) in place.
  The model is bundled as the last-known-valid copy; the backend validates the same file, so change both repos together.
- Mock mode is the default (`VITE_IS_MOCK`). Verify changed screens with `true` and `false` against the same API.
- The sibling API is `../scango-backend` (native Node, `npm start`); its contract is in that repo's `openapi.yaml`.

Commands (use `npm.cmd` in PowerShell):

- `npm run lint`, `format:check`, `build`, `test:coverage` (90% gates), `test:e2e` (builds, then runs Playwright).
- Do not lower coverage gates, skip tests or raise timeouts.

Read first: [README.md](README.md), [docs/architecture.md](docs/architecture.md), and the backend's `openapi.yaml`.
