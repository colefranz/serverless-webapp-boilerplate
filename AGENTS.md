# test-app — orchestrated build guide

## Stack and architecture

- Static-export, local-first, browser-only Next.js 16 App Router PWA: `output: 'export'`, `trailingSlash: true`, GitHub Pages (`NEXT_PUBLIC_BASE_PATH` prefix handling).
- React 19, MUI 9 + Emotion, Tailwind CSS 4 (Turbopack CSS loader), mobile-first responsive UI.
- Zod 4 contracts; headless core domain modules decoupled from React; browser-local persistence (IndexedDB / `localStorage`) behind storage ports/adapters; TanStack Query 5.
- Optional client-side BYOK integrations (e.g. `@google/genai`), static-friendly transports, Service Worker precache and web manifest PWA tooling.
- No backend server. Never commit secrets or API keys. Do not copy twig.log domain concepts.
- Read `node_modules/next/dist/docs/` before writing Next.js code; this Next.js version differs from older APIs.

## Workflow (orchestrator only)

- Drive one atomic, independently verifiable chunk at a time. Keep a high-level checklist and compact summaries only.
- Flow per chunk: architect plan -> implementer TDD -> verifier outer loop -> stack-auditor/reviewer when relevant -> local git commit.
- Commit only after verification and review pass: `git status --short`, `git diff --stat`, `git add <explicit paths>`, `git commit -m "<type>: <chunk>"`.
- Never run `git push` or any remote-pushing command. Local git read/stage/commit only.

## Subagent reporting contract

Every subagent absorbs noisy output and returns only:

- **Status:** `DONE` | `NEEDS_FIX` | `BLOCKED`
- **Summary:** at most 5 concise bullets
- **Files:** changed or relevant paths only
- **Verification:** command -> PASS/FAIL + counts (never raw logs)
- **Findings:** severity + `path:line` + concrete failure scenario (review/audit only)
- **Next:** one recommended action

No raw logs, full diffs, file dumps, or restating instructions. Subagents never delegate and never ask the user; escalate through the summary.

## Verification commands (repo root; match actual `package.json` scripts)

- Root build: `npm run build` (workspace builds; web static export lands in `apps/web/out`).
- Lint: `npm run lint -w web`.
- Typecheck: `npx tsc --noEmit -p apps/web/tsconfig.json`; package builds (`npm run build -w <contracts-pkg>`, `npm run build -w <local-first-pkg>`) run `tsc` for headless packages.
- Unit/integration: `npm test` (builds core packages, runs all workspace Vitest suites). Focused: `npm run test -w web -- <pattern>` or `npm run test -w <pkg> -- <pattern>`.
- E2E: `npm run test:e2e` (Playwright builds and previews the static export).
- If a script or workspace name differs, inspect `package.json` and use the exact equivalent; never weaken checks.

## Engineering rules

- Build from available libraries and existing terminology instead of from scratch.
- Keep interfaces self-contained: no upstream/downstream implementation details in JSDoc; no breadcrumb comments.
- Unit tests cover core happy-path behavior; Playwright covers user flows. Keep the suite lean and deterministic.
- Record only non-obvious invariants in `ARCHITECTURE.md`.
- Tools, network, and git actions are restricted by `opencode.json` and agent permissions; do not attempt workarounds.
