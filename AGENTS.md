# AGENTS.md — Seating Chart (table_demo)

A local, browser-only React 19 + TypeScript app for arranging event guests at tables/seats. No backend, no auth: all data lives in the browser's IndexedDB (via `idb-keyval`) and is exportable as `.seating.json` files. Guests are imported from CSV; a background image can be uploaded and drawn under the table layout. CI deploys the built app to GitHub Pages on push to `main`.

## Dev environment

- Node 20.19+/22.12+ required (Vite 7); CI uses Node 22. Local machine is on Node 24.
- Install: `npm install` (or `npm ci` for a clean/CI-style install).
- All state is in the browser; no env vars, no API keys, no server config.
- `dist/` is a gitignored build artifact — never hand-edit; it is rebuilt by `npm run build` (vite `base: "./"`, so asset paths are relative for GitHub Pages).

## Build & test (exact commands from package.json)

- `npm run dev` — Vite dev server (URL printed; no fixed port).
- `npm run test` — unit/component tests, `vitest run` (jsdom, `globals: true`, setup at `src/test/setup.ts`). Only `src/**/*.test.{ts,tsx}` run.
- `npm run test:watch` — vitest watch mode.
- `npm run test:e2e` — Playwright, chromium only, spec in `e2e/`. Auto-starts a dev server on `127.0.0.1:4173` and reuses an existing one if already listening there.
- `npm run lint` — `eslint .` (flat config `eslint.config.js`).
- `npm run build` — `tsc -b && vite build` (type-checks `tsconfig.app.json` + `tsconfig.node.json`, then emits `dist/`). This is the CI gate; run it before pushing.
- `npm run host` — build + `vite preview` on `0.0.0.0:4173` for LAN access from other devices.
- CI (`.github/workflows/deploy-pages.yml`): on push to `main`, runs `npm ci && npm run build` and deploys `dist/` to GitHub Pages. Tests/lint are NOT run in CI — run them locally.

## Layout & conventions

- `src/domain/` — pure TS, no React: the data model and logic. `project.ts` (seating project model, reducer-style ops like `addGuest`/`moveTable`/`assignGuestToSeat`, zod schemas, `createLayout`), `workspace.ts` (multi-project tabs), `persistence.ts` (IndexedDB read/write/migration), `csv.ts` (PapaParse import/export).
- `src/ui/` — React components (`Header.tsx`, `SetupPanel.tsx`, `SeatingCanvas.tsx`, `TableInspector.tsx`, `GuestSidebar.tsx`, `PrintView.tsx`, `ProjectTabs.tsx`) plus one non-component module, `seatLayout.ts`. `src/App.tsx` composes everything; components are typed function components, `jsx: react-jsx` (no `React` import).
- Tests are colocated next to what they test (`src/domain/project.test.ts`, `src/ui/seatLayout.test.ts`...); e2e lives separately in `e2e/`.
- Naming: UI components and test files are PascalCase (`App.tsx`, `ProjectTabs.tsx`); domain/utility modules are camelCase (`csv.ts`, `seatLayout.ts`). Types use the `V1` suffix for versioned envelopes (`SeatingProjectV1`, `ProjectWorkspaceV1`).
- Error/schema style: zod schemas are `.strict()` and use `superRefine` for cross-field invariants; fallible functions return discriminated unions `{ ok: true; ... } | { ok: false; error: string }` (e.g. `CsvResult`, `ProjectResult`) with user-facing sentence-case error messages.
- Persistence versioning: current workspace is stored under IndexedDB key `seating-chart-project-workspace-v1`; `persistence.ts` still reads and migrates the legacy single-project key `seating-chart-active-project-v1` — keep that migration path working.
- Imports: double quotes + semicolons; `import type` for type-only imports; external packages first, then relative imports, one blank line between groups. No path aliases — always relative.
- UI accessibility is load-bearing: components expose real labels/roles (`aria-label`, `getByRole`) and e2e drives them via `page.getByLabel`/`getByRole` — preserve accessible names when renaming/adding controls. `data-testid` is used sparingly (e.g. `canvas-zoom-layer`).

## Pitfalls

- `npm test` and `npm run test:e2e` are disjoint: vitest only sees `src/**/*.test.{ts,tsx}`; a spec added under `e2e/` will not run in unit tests and vice versa.
- E2E needs a Playwright chromium install: on a fresh machine run `npx playwright install chromium` first (already cached on this machine).
- Port 4173 is fixed for e2e's dev server AND `npm run host` preview, and the Playwright `webServer` has `reuseExistingServer: true` — a stale server left on 4173 will silently serve old code to e2e. Kill stray processes before running `npm run test:e2e` if results look stale.
- Unit-test setup (`src/test/setup.ts`) installs `fake-indexeddb/auto` and a no-op `ResizeObserver` globally. Code paths relying on real layout/ResizeObserver do not exercise meaningfully under `npm test` — verify those with the e2e suite or manually.
- IndexedDB state persists across dev sessions in the same browser profile; existing projects auto-restore. For a "fresh" manual test, clear site data for the origin.
