# Half or Full — Agent Rules

## Project Context

Half or Full is a 2-person, offline-first shared expense ledger mobile app built with Expo (React Native). Read `PROJECT.md` and this file before writing any code.

## Language & Framework Rules

- **TypeScript strict mode** is mandatory for all `.ts` and `.tsx` files. No `any` types.
- **Expo Router** for navigation. All screens go in `src/app/` using file-based routing. Typed routes are enabled (`experiments.typedRoutes`).
- **Styling**: module-level `StyleSheet.create()`. NativeWind is not used.
- **Animation**: `react-native-reanimated` + worklets are the **only** animation standard. Use `useSharedValue`, `useAnimatedStyle`, `withTiming`, `withSpring`. Legacy `Animated` from `react-native` is prohibited.
- **Press transforms**: use `useNeoPress` (`src/components/neo/use-neo-press.ts`) or `NeoBox` (`src/components/neo/NeoBox.tsx`). Never hand-roll press animation.
- **Bottom-sheet motion**: use `useSlideUpSheet` (`src/components/neo/use-slide-up-sheet.ts`). Never use legacy `Animated` for sheets.
- **Zustand** for state management. Four stores: `useLedgerStore`, `useSyncStore`, `useCategoryStore`, `useUIStore`. Located in `src/stores/`.
- **expo-sqlite** for the local database. All database operations go through the `src/db/` module, never called directly from components.
- **expo-secure-store** for storing the ledger key. Never store the key in SQLite or AsyncStorage.
- **`userInterfaceStyle` is locked to `light`**. No dark palette exists; locking prevents native chrome from going dark while the app UI stays light.

## File Organization

```
src/
├── app/                    # Expo Router screens (file-based routing)
│   ├── _layout.tsx         # Root layout: SQLiteProvider, ErrorBoundary, fonts, sync init
│   ├── onboarding/
│   │   └── index.tsx       # Create / join ledger
│   ├── (tabs)/
│   │   ├── _layout.tsx     # Tab bar + AddExpenseSheet
│   │   ├── index.tsx       # Ledger Dashboard (unsettled logs)
│   │   └── settle.tsx      # Settle Ledger
│   ├── sync-history.tsx    # Sync queue (pending + failed records)
│   └── settings/
│       ├── index.tsx       # Settings menu
│       ├── categories.tsx  # Category manager
│       └── history.tsx     # Full expense history (settled + unsettled)
├── components/
│   ├── neo/                # Neobrutalist primitives
│   │   ├── NeoBox.tsx      # Deep module: border + shadow + press invariant
│   │   ├── neoStyles.ts    # Shared neoBorder + neoShadowStyle helpers
│   │   ├── use-neo-press.ts    # Reanimated press-transform hook
│   │   ├── use-slide-up-sheet.ts # Reanimated bottom-sheet motion hook
│   │   ├── NeoCard, NeoButton, NeoPill, NeoInput, NeoToggle, NeoIconButton,
│   │   │   NeoIdBadge, NeoHeader, NeoDialog, NeoEmptyState, NeoLogRow
│   │   └── index.ts        # Barrel exports
│   ├── AddExpenseSheet.tsx # Bottom sheet (uses useSlideUpSheet)
│   ├── ErrorBoundary.tsx   # Top-level React ErrorBoundary (uses resetAllStores)
│   ├── KeyShareSheet.tsx   # Key share bottom sheet (uses useSlideUpSheet)
│   └── NeoErrorBanner.tsx  # Inline neobrutalist error banner
├── db/
│   ├── schema.ts           # Table creation SQL
│   ├── migrations.ts       # Schema versioning stub
│   ├── queries.ts          # All SQL queries as typed functions + toDbError
│   ├── queries.test.ts     # Query tests (real sql.js)
│   ├── seed.ts             # Default category seeding (deterministic IDs)
│   ├── seed.test.ts        # Seed determinism tests
│   └── testDatabase.ts     # sql.js-backed in-memory DB for tests
├── stores/
│   ├── ledgerStore.ts
│   ├── syncStore.ts
│   ├── categoryStore.ts
│   └── uiStore.ts
├── types/
│   └── index.ts            # Log, Category, Ledger, Settlement, LedgerState
├── utils/
│   ├── balance.ts          # Balance calculation (pure)
│   ├── keyGenerator.ts     # Ledger key & short code generation
│   ├── resolveIcon.ts      # MaterialIcons name mapping
│   ├── supabase.ts         # Supabase client factory (per-ledger memoized)
│   ├── sync.ts             # SyncService + SupabaseSyncService + syncAll
│   ├── syncCoordinator.ts  # Auto-sync on pendingCount > 0
│   └── resetAllStores.ts   # Consolidated store reset
└── constants/
    ├── colors.ts           # Color tokens
    ├── typography.ts       # Type scale + font family tokens
    ├── spacing.ts          # Spacing scale + named semantic gaps
    └── icons.ts            # Icon name mappings
```

## Design System Rules (Neobrutalist Industrial)

### NON-NEGOTIABLE Visual Rules

1. **Borders**: All interactive elements must have a 3px `#1c1b1b` border. Use `neoBorder` from `neoStyles.ts`.
2. **Shadows**: Hard offset shadows: `6px 6px 0px 0px`. Use `neoShadowStyle()` from `neoStyles.ts`. Build shadows with absolute-positioned `View`s. Never use React Native's `shadowColor`/`shadowOffset`/`elevation` API.
3. **Press state**: On press, elements translate `(2px, 2px)`. Use `useNeoPress` or `NeoBox`. Never hand-roll.
4. **No border-radius** on cards and buttons. Exception: status pills use `rounded-full`; small indicator dots (e.g. notification badges ≤10px) are exempt from both the radius and 3px-border rules (a 3px border on a 10px dot is proportionally absurd).
5. **Uppercase** all button labels, headers, tab labels, and navigation text.
6. **Colors**: Use the M3-extended palette from `constants/colors.ts`. Primary action: `#facc15`. Backgrounds: `#FAF8F5`.
7. **Fonts**: Headlines = `Archivo Narrow` (bold). Body/Labels = `Hanken Grotesk`. Import via `fontFamily.heading` / `fontFamily.label` / `fontFamily.body` from `constants/typography.ts` — never repeat the string literals inline.
8. **Typography scale**: Use named steps from `constants/typography.ts` (`Typography.display`, `.hero`, `.heading`, `.title`, `.stat`, `.body`, `.bodySmall`, `.label`, `.caption`, `.captionBold`). Spread a step into a `TextStyle` and add only `color` / alignment / transform overrides. Never hard-code `fontSize`. The scale's floor is 12px — if you need smaller text, that's a signal to use section-level grouping instead of cramming a pill into a row.
9. **Spacing scale**: Use named steps from `constants/spacing.ts` (`Spacing.xs..x3l`) for padding, margin, and gaps. Prefer named `Gap.*` tokens over raw `Spacing.*` steps when one fits — `Gap.textToCta` (body text → primary CTA), `Gap.betweenCards`, `Gap.screenHorizontal`, `Gap.screenTop`. Never hard-code pixel values for the text→CTA relationship; always use `Gap.textToCta` so the settle-screen button-touches-text bug can't recur.
10. **Status indicator hierarchy**: Prefer section-level grouping over per-row status pills for binary status (settled/unsettled, pending/failed). A card titled "UNSETTLED LOGS" with unsettled rows inside is the canonical pattern (see `(tabs)/index.tsx`). Per-row pills are reserved for lists where rows of mixed status must appear together in one flat list.
11. **Log rows**: Use `NeoLogRow` (`src/components/neo/NeoLogRow.tsx`) for expense log rows. Never hand-roll a log row in a screen — the primitive is the single source of truth for icon width, padding, font sizes, and amount tinting. The caller handles the row `key`, the 3px `separator` between rows, and any `Swipeable` wrapper.

### Component Naming

- All neobrutalist primitives live in `components/neo/` and are prefixed with `Neo`.
- `NeoBox` is the deepest primitive — it bundles border + shadow + optional press. New neo components should compose `NeoBox` or use `neoBorder`/`neoShadowStyle` rather than re-implementing the invariant.
- Screen-specific components live alongside their screen or in `components/`.

## Data Model Rules

1. **UUIDs everywhere.** All primary keys are `TEXT` columns using `crypto.randomUUID()`. Exception: default category IDs are deterministic (see rule 7).
2. **Append-only logs.** Expense logs are NEVER updated. To correct a mistake, soft-delete and re-create.
3. **Soft delete.** Set `deleted_at` timestamp. Never hard-delete rows. Always filter `WHERE deleted_at IS NULL` in queries — except `getCategoryById` and `getAllCategoriesIncludingDeleted`, which intentionally include soft-deleted rows so existing bills keep their original category label.
4. **sync_status column** on all synced tables: `'pending'` | `'synced'` | `'failed'`. Default: `'pending'`.
5. **ledger_key column** on all tables — on `ledgers` it stores the key itself; on other tables it enables (a) RLS isolation today and (b) future multi-ledger support if/when needed. Keep it.
6. **is_default for protected categories.** Use the `is_default` flag to mark protected categories. Never check category names for protection logic.
7. **Deterministic default category IDs.** `seedDefaultCategories` derives IDs from `SHA-256(ledgerKey::name)` so both devices generate identical IDs. This prevents sync duplication. Custom (user-created) categories use random UUIDs — they're created on one device and replicated to the other, so no duplication risk.
8. **`deduplicateCategories`** runs on every `syncAll` and app launch to self-heal any duplicate categories from pre-deterministic seeding. Losers are soft-deleted and marked `sync_status = 'pending'` so cleanup propagates to Supabase.

## State Management Rules

1. Zustand stores hydrate from SQLite on app start.
2. Target pipeline: Component → Store Action → SQLite Write → State Update.
3. Never read directly from SQLite in components. Always go through the store. (Exception: screen-level read-only queries like `getAllLogs` for the History screen, and `getAllCategoriesIncludingDeleted` for the dashboard's category lookup map.)
4. Stores expose computed values (e.g., `netBalance`, `pendingSyncCount`).
5. **`toDbError`** is the single error-wrapping helper, exported from `db/queries.ts`. Stores import it — do not re-implement locally.

## Sync Rules

1. Phase 2 (Supabase) is **DONE**. `SupabaseSyncService` in `src/utils/sync.ts` handles push, pull, and realtime subscriptions. `LocalOnlySyncService` remains as a fallback.
2. **SyncCoordinator** (`src/utils/syncCoordinator.ts`) is **IMPLEMENTED**. It subscribes to `useSyncStore` and auto-triggers `syncAll` when `pendingCount > 0`. Screens do not need to call `syncAll` manually (though the dashboard pull-to-refresh and sync-history "SYNC NOW" button still do).
3. Handle remote `DELETE` realtime events by soft-deleting the local row matching `payload.old.id`.
4. `syncAll` calls `deduplicateCategories` after every pull to collapse any merged duplicates.
5. **EAS build secrets**: `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` must be set as EAS project secrets (`eas secret:create --scope project`). These are inlined into the JS bundle at build time. The `.env` file is gitignored and not available to the CI build runner.

## Error Handling Rules

1. **Typed database errors.** All database errors are surfaced as a typed `DbError` with `{ type: 'database' | 'validation' | 'not_found'; message: string; cause?: unknown }`. `safeDbCall` in `src/db/queries.ts` wraps raw SQLite exceptions. The exported `toDbError` helper is the single conversion function used by both `safeDbCall` and the Zustand stores.
2. **Top-level `ErrorBoundary`.** A React class `ErrorBoundary` wraps the app in `src/app/_layout.tsx`. On crash it shows a neobrutalist fallback card with "SOMETHING WENT WRONG" and a "RELOAD" button. The reload action calls `resetAllStores()` (`src/utils/resetAllStores.ts`) and navigates to `/onboarding`.
3. **Store-level error state.** `ledgerStore` and `categoryStore` expose `error: DbError | null` + `clearError()`. Async store actions clear stale errors at the start, catch thrown errors via `toDbError`, set `error` state, and rethrow.
4. **Unified inline error UI.** Screens render `NeoErrorBanner` bound to the store's `error`/`clearError()` seam. Do not use `Alert.alert('ERROR', ...)` for expected DB/action failures. (The Settle screen demonstrates the correct pattern: it reads `error` and `clearError` from `useLedgerStore`.)
5. **Validation/help alerts may still use `Alert.alert`.** Field-level validation prompts (e.g. "REQUIRED", "INVALID AMOUNT") and informational help sheets are not error states and may keep using `Alert.alert`.

## Testing Rules

1. Use **Jest** + **React Native Testing Library** for component and integration tests.
2. Test files live next to the file they test: `balance.test.ts` next to `balance.ts`.
3. Every database query function in `db/queries.ts` must have a corresponding test.
4. Every Zustand store action must have a test verifying the state transition.
5. **Real SQL in tests.** `src/db/testDatabase.ts` provides a sql.js-backed in-memory `SQLiteDatabase`. Use `createTestDatabase()` for query and integration tests. Avoid mocking `../db/queries` — test against real SQL wherever possible.
6. **`expo-crypto` mock.** Tests that transitively call `Crypto.randomUUID()` or `digestStringAsync` must `jest.mock('expo-crypto', ...)` with a Node `crypto` shim. See `seed.test.ts` for the pattern.
7. **Async render in component tests.** `@testing-library/react-native` v14 (React 19) made `render` and `fireEvent.*` async. Always `await render(...)` and `await fireEvent.press(...)` — see `NeoLogRow.test.tsx` for the established pattern. The `test-renderer` devDep (not `react-test-renderer`) is required; React 19 split the package.

## Development Workflow

The project follows a 7-phase loop. GitHub Issues are the source of truth for what to build and fix. Most work goes through feature branches + PRs. Trivial changes can use the fast lane (direct to `main`) — see the decision table below.

### Full loop vs. fast lane

Use the full loop (issue → branch → PR → CI → review) unless **every** criterion in the fast lane column is met:

| Criterion | Full loop | Fast lane |
|---|---|---|
| Files touched | Any | Single file |
| Lines changed | Any | ≤ 10 lines |
| What it touches | Business logic, data model, sync, auth, stores, queries, shared primitives | Animation timing, color value, padding, doc text, comments, CI config |
| Runtime risk | Could break existing behavior | Trivially verifiable by reading the diff |
| Issue link | Required (`feat: description (#123)`) | Optional (no issue needed) |

**When in doubt → full loop.** The cost of an unnecessary PR is low; the cost of an unreviewed bad commit to `main` is high.

The fast lane does **not** skip quality checks — the Husky pre-commit hook still runs lint + typecheck + tests on every commit regardless of lane.

### Phase 0: Intake

- User reports a bug or requests a feature.
- Agent uses the **`qa`** skill for bug intake (files a GitHub Issue with structured details) or **`to-prd`** + **`to-issues`** skills for feature requests (writes a PRD, breaks it into issues).
- Issues are labeled: `bug` or `feature`, plus a priority label (`priority-low`, `priority-med`, `priority-high`).
- When an issue is briefed and ready for implementation, add the `agent-ready` label.

### Phase 1: Plan

- Agent picks up an `agent-ready` issue, reads `AGENTS.md`, explores the relevant code.
- Agent presents a short plan (what files will change, what tests will be added).
- **User approves the plan** before implementation begins.

### Phase 2: Implement

- Agent creates a branch: `feat/<issue#>-<slug>`, `fix/<issue#>-<slug>`, or `chore/<issue#>-<slug>`.
- Agent writes code + tests, following all rules in this file.
- Agent uses the **`implement`** skill for structured implementation, **`tdd`** skill when writing test-first.
- Agent runs `npm test`, `npm run lint`, `npm run typecheck` locally before committing.

### Phase 3: Review

- Agent self-reviews using the **`review`** skill (Standards axis: does the code follow AGENTS.md? Spec axis: does it match the issue?).
- Agent runs the **`codebase-health-check`** skill after major changes.
- Agent commits with conventional commits, linking the issue: `feat: description (#123)`.
- The `(#123)` suffix auto-closes the linked issue when the PR merges to `main`.

### Phase 4: PR + CI Gate

- Agent pushes the branch and opens a PR using the PR template.
- PR description includes `Closes #123` and a summary of changes.
- **CI Quality workflow** (`.github/workflows/quality.yml`) runs lint + test + typecheck. Must be green.
- **APK Build workflow** builds an APK and comments the download link on the PR.
- If CI is red, agent fixes and pushes again until green.
- **User reviews the PR** — approves or requests changes.

### Phase 5: Merge & Release

- User approves → agent merges the PR (squash merge recommended).
- Push to `main` triggers the APK Build workflow → rolling "Latest Build" GitHub Release.
- Agent deletes the feature branch.
- Linked issue auto-closes via the `(#123)` commit reference.

### Phase 6: QA

- User installs the APK from GitHub Releases (or the PR comment for pre-merge testing).
- User reports bugs → agent files issues via the **`qa`** skill.
- Bugs flow back to Phase 0.
- For hard bugs, use the **`diagnosing-bugs`** skill for a structured diagnosis loop.

### Phase 7: Health Check (periodic)

- After major changes or milestones, run the **`codebase-health-check`** skill.
- Verifies: tooling passes, no secret leaks, no stale debt, no documentation drift.

### Issue Labels

| Label | Meaning |
|---|---|
| `bug` | Something is broken |
| `feature` | New feature or improvement |
| `chore` | Maintenance, refactoring, dependencies |
| `agent-ready` | Issue is briefed and ready for the agent to pick up |
| `in-progress` | Agent is currently working on this |
| `review-needed` | PR is open, needs user review |
| `priority-low` | Low priority |
| `priority-med` | Medium priority |
| `priority-high` | High priority |

### Agent Gates (where the agent pauses for user approval)

| Gate | Agent pauses | User action |
|---|---|---|
| After planning | Presents plan | Approves or adjusts |
| After PR is open | Notifies user | Reviews PR, approves or requests changes |
| After merge | Notifies "APK ready" | Tests APK, reports feedback |

## Git Commit Rules

1. Use conventional commits: `feat:`, `fix:`, `test:`, `chore:`, `docs:`.
2. One logical change per commit.
3. Link the issue in the commit message: `feat: description (#123)`.
4. Branch naming: `feat/<issue#>-<slug>`, `fix/<issue#>-<slug>`, `chore/<issue#>-<slug>`.
5. **Pre-commit hook** (Husky + lint-staged) runs `eslint --fix` + `jest --findRelatedTests` on staged files. `tsc --noEmit` runs via the `typecheck` script. A commit that breaks typecheck or lint cannot be made.
6. **CI Quality workflow** runs lint + test + typecheck on every PR. A PR that fails CI cannot be merged.

## Codebase Health Checks

After major changes (refactors, doc rewrites, milestone completions, cleanups) or when the user asks to verify the codebase is healthy, use the **`codebase-health-check`** skill. It runs a full audit in five parallelised phases:

1. **Tooling** — `npm test`, `npm run lint`, `npm run typecheck` (pass/fail with exact numbers).
2. **Git state** — commit count, uncommitted files, tracked-file sanity.
3. **Secret safety** — `.env` gitignored, no secret values in tracked files.
4. **Stale debt** — template leftovers, dead components (zero imports), unused dependencies.
5. **Documentation drift** — every concrete claim in this `AGENTS.md` is verified against the actual code and marked MATCH / DRIFT / UNVERIFIABLE.

The drift check is the most valuable part — if this file says "4 Zustand stores" and the code has 3 or 5, that's a finding. Either fix the code or fix this doc so they agree.
