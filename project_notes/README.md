# project_notes/ — Workspace Index

This folder is the agent's workspace. It documents the **current actual state** of the
HalfOrFull codebase (as of 2026-06-27) so that any future agent can pick up the project
without re-auditing it from scratch.

It is **not** documentation for end-users. It is investigation output, treated as a
clean state for rebuilding / cleaning up the codebase.

---

## How to use this folder

1. Read this `README.md` first — it gives the executive summary.
2. If you need detail on a specific layer, open the matching file under `audits/`.
3. Before making changes, read `CLEANUP_PLAN.md` — it lists the prioritised action items.
4. `STALE_DEBT.md` lists files that can be deleted without consequence.

---

## Executive Summary

**Project**: Half or Full — a 2-person offline-first shared expense ledger mobile app
(Expo + React Native + TypeScript).

**Actual state vs documented state**: There is significant **documentation drift**.
`PROJECT.md` and `.agents/AGENTS.md` describe a project that does not match the code:

- They mandate **NativeWind v4** — but NativeWind is not installed and no component uses
  `className`. The whole UI is built with plain `StyleSheet.create()`.
- They specify 3 Zustand stores — there are **4** (`ledgerStore`, `categoryStore`,
  `syncStore`, `uiStore`).
- They reference files that don't exist (`db/migrations.ts`, `app/(tabs)/add.tsx`).
- The milestone 2 deliverable is described as a "[ X ] boxy delete button" but the
  home dashboard actually uses a **swipeable** delete action.
- AGENTS.md says the Phase 2 Supabase work is "preparation" — but Phase 2 is **already
  implemented** in `src/utils/sync.ts` and `src/utils/supabase.ts`, with passing tests.

**The code itself is in good shape** — 23/23 tests pass, TypeScript compiles cleanly,
the data model, sync layer, and neobrutalist design system are all coherent and
internally consistent. The problems are around the code, not in it.

---

## Current tooling status (verified 2026-06-27)

| Check | Result |
|---|---|
| `npm test` | PASS — 3 suites, 23 tests |
| `npx tsc --noEmit` | PASS — zero errors |
| `npm run lint` (expo lint) | FAIL — 25 errors, 2 warnings (see `audits/07_lint_test_typecheck.md`) |
| `npm run typecheck` script | does not exist (only `lint` and `test` are defined) |

---

## Git state (verified)

- Only **one commit** exists: `d35ccca Initial commit` (the bare `create-expo-app` template).
- **The entire HalfOrFull application is uncommitted.** All of `src/db/`, `src/stores/`,
  `src/components/`, `src/utils/`, `src/types/`, `src/constants/`, `src/app/(tabs)/`,
  `src/app/onboarding/`, `src/app/settings/`, `src/app/sync-history.tsx`,
  `babel.config.js`, `metro.config.js`, `jest.config.js`, `eslint.config.js`,
  `app.json` (modified), `package.json` (modified), `supabase_schema.sql`, `PROJECT.md`
  and `.agents/` are untracked.
- The template's deleted files (`src/app/explore.tsx`, `src/components/animated-icon*`,
  `src/components/themed-text.tsx`, etc.) show up as `deleted` but were never committed
  as deleted.

**Recommendation**: Before any further work, commit the current state as a baseline so
future changes are diffable. See `CLEANUP_PLAN.md` item #1.

---

## Architecture summary (verified from code)

- **Framework**: Expo SDK 56, React 19.2, React Native 0.85, Expo Router 56.
- **Styling**: Plain `StyleSheet.create()` + `Animated.View` for press/shadow.
  **NativeWind is not in use.**
- **State**: Zustand v5 — 4 stores: `ledgerStore`, `categoryStore`, `syncStore`, `uiStore`.
- **Local DB**: `expo-sqlite` (`half_or_full.db`), schema in `src/db/schema.ts`,
  queries in `src/db/queries.ts`, seeds in `src/db/seed.ts`.
- **Backend sync**: Supabase via `src/utils/supabase.ts` (custom `x-ledger-key` header
  for RLS) and `src/utils/sync.ts` (`SupabaseSyncService` with push/pull/subscribe).
- **Secrets**: `expo-secure-store` for ledger key on native, `localStorage` on web.
- **Design system**: Neobrutalist Industrial — `src/components/neo/` (12 primitives),
  driven by tokens in `src/constants/colors.ts`.

---

## What works

- App boots and hydrates from SQLite/SecureStore (`src/app/_layout.tsx`).
- Onboarding (create new ledger / join via partner key) (`src/app/onboarding/index.tsx`).
- Home dashboard with balance hero, swipeable log list, pull-to-refresh
  (`src/app/(tabs)/index.tsx`).
- Settle screen with 5-second undo pill (`src/app/(tabs)/settle.tsx`).
- Add Expense bottom sheet (`src/components/AddExpenseSheet.tsx`).
- Settings, categories manager, sync history screens.
- Key share bottom sheet (`src/components/KeyShareSheet.tsx`).
- Background sync on app start + real-time Supabase subscription.
- SQLite queries are well-tested (`queries.test.ts`).
- Balance calculation is well-tested (`balance.test.ts`).
- Supabase sync flow is well-tested (`sync.test.ts`).

---

## What's broken or risky

- **Lint fails** — 24 `react-hooks/refs` errors on `pressAnim.interpolate()` calls in
  every Neo component, the FAB, and the settle undo pill. These are likely
  false-positives (the pattern is idiomatic React Native Animated), but they must be
  resolved (either by suppressing the rule or refactoring to `useAnimatedValue`).
- **1 real lint error**: `use-color-scheme.web.ts` calls `setState` synchronously in an
  effect. This file is also **dead code** (not imported anywhere).
- **2 unescaped apostrophes** in `src/app/onboarding/index.tsx` (Luigi's).
- **`.env` is not gitignored** (only `.env*.local` is). The repo currently contains
  real Supabase URL and anon key. They will leak if committed as-is.
- **`EXPO_PUBLIC_SUPABASE_KEY`** in `.env` is unused — `supabase.ts` only reads
  `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
- **Stale `.agents/` folder** — 100+ files of handoff docs from prior agent sessions.
  Not referenced by the code; should be deleted and gitignored.
- **Stale Expo template files**: `scripts/reset-project.js` (would delete `src/`!),
  `src/hooks/use-color-scheme.ts` + `.web.ts` (dead code), default `README.md`.
- **No `typecheck` npm script** — only `lint` and `test`.

---

## Documentation drift (high-priority to resolve)

The following docs make claims that contradict the code. Each is detailed in
`audits/09_doc_drift.md`:

1. `PROJECT.md` claims NativeWind v4 — false.
2. `PROJECT.md` says milestone 3 (verification) is "in progress" — actually the
   verification criteria are all met (tests pass, types pass).
3. `.agents/AGENTS.md` mandates 3 Zustand stores — there are 4.
4. `.agents/AGENTS.md` references `db/migrations.ts` and `app/(tabs)/add.tsx` — neither
   exists.
5. `README.md` is the default Expo template README.
6. AGENTS.md describes Supabase sync as "Phase 2 preparation" — Phase 2 is already
   implemented and tested.

---

## File map of this folder

```
project_notes/
├── README.md                          ← you are here
├── CLEANUP_PLAN.md                    ← prioritised action items for next session
├── STALE_DEBT.md                      ← files safe to delete without consequence
└── audits/
    ├── 01_git_and_config.md           ← git state, package.json, configs, env, lockfile
    ├── 02_src_db.md                   ← schema, queries, seed, tests
    ├── 03_src_stores.md               ← 4 Zustand stores
    ├── 04_src_utils.md                ← balance, sync, supabase, storage, etc.
    ├── 05_src_components.md           ← neo design system + sheets
    ├── 06_src_app.md                  ← routing, layouts, screens
    ├── 07_lint_test_typecheck.md      ← tooling status with exact failures
    ├── 08_supabase.md                 ← schema + RLS + sync service
    └── 09_doc_drift.md                ← PROJECT.md / AGENTS.md / README drift
```
