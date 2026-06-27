# Audit 09 — Documentation drift

The codebase has three documents that make claims about the project. Several of these
claims are false or stale. This file lists every discrepancy so a future agent can
either update the docs to match the code, or update the code to match the docs.

## `PROJECT.md` (root, 25 lines)

### Claim: "NativeWind v4" (line 4)
> Language/Framework: TypeScript strict mode, Expo Router, NativeWind v4.

**Reality**: NativeWind is not in `package.json`. `babel.config.js` only has
`babel-preset-expo`. `metro.config.js` has no NativeWind transformer. No component
uses `className` — every component uses `StyleSheet.create()`. The grep
`NativeWind|className=` in `src/` returns zero matches.

**Verdict**: Doc is wrong. The project uses plain `StyleSheet.create()`. Either
install NativeWind and migrate, or update PROJECT.md to drop the NativeWind claim.

### Claim: Milestone 3 is "IN_PROGRESS" (line 15)
> 3 | Verification & Auditing | Run TypeScript checks, Jest tests, and forensic
> integrity audit. | M2 | IN_PROGRESS (Conv: Reviewer=..., Auditor=...)

**Reality**: All three verification criteria are met:
- `npx tsc --noEmit` passes with zero errors.
- `npm run test` passes all 23 tests.
- This `project_notes/` folder constitutes the forensic integrity audit.

**Verdict**: Milestone 3 should be marked `DONE`.

### Claim: Milestone 2 deliverable is "[ X ] boxy delete button" (lines 23-25)
> Delete Button: Boxy neobrutalist square button (`[ X ]`) with 3px border and 2px
> translation transform on press.

**Reality**: `src/app/(tabs)/index.tsx` uses a **swipeable** delete action via
`react-native-gesture-handler`'s `Swipeable` component. There is no visible delete
button in the resting row state. The boxy `[ X ]` button pattern exists in
`NeoIconButton` and is used in `settings/categories.tsx` for category deletion, but
not in the home dashboard.

**Verdict**: Either redesign the home dashboard to use the `[ X ]` boxy button as
documented, or update PROJECT.md to reflect the swipe-to-delete UX.

### Claim: Architecture overview is incomplete
The Architecture section doesn't mention the Supabase sync layer, even though it's
fully implemented in `src/utils/sync.ts` and `src/utils/supabase.ts`.

**Verdict**: Add a line about the sync layer.

## `.agents/AGENTS.md` (95 lines)

### Claim: "Three stores only" (line 10)
> Zustand for state management. Three stores only: `useLedgerStore`, `useSyncStore`,
> `useCategoryStore`. Located in `stores/`.

**Reality**: There are **4 stores** — `uiStore.ts` exists and is used by 6+ files.

**Verdict**: Update AGENTS.md to list 4 stores. (The 4-store split is correct and
idiomatic; the doc is wrong, not the code.)

### Claim: File tree includes `db/migrations.ts` (line 36)
> ├── migrations.ts           # Schema versioning

**Reality**: `src/db/migrations.ts` does not exist. Only `schema.ts`, `queries.ts`,
`queries.test.ts`, `seed.ts` are in `src/db/`.

**Verdict**: Either create `migrations.ts` (even as a stub for future schema
versioning) or remove it from the file tree.

### Claim: File tree includes `app/(tabs)/add.tsx` (line 25)
> │   ├── add.tsx         # Add Expense

**Reality**: `src/app/(tabs)/add.tsx` does not exist. Add-expense is a bottom sheet
component (`src/components/AddExpenseSheet.tsx`) hosted in `(tabs)/_layout.tsx` and
toggled by `useUIStore.addSheetOpen`.

**Verdict**: Update the file tree. Remove `add.tsx`, add a note about the sheet
pattern.

### Claim: "Phase 2 swaps in a `SupabaseSyncService`" (lines 92-95)
> All sync logic must be behind a `SyncService` interface in `utils/sync.ts`.
> Phase 1 implements a `LocalOnlySyncService` that no-ops on push/pull.
> Phase 2 swaps in a `SupabaseSyncService` without touching UI or store code.

**Reality**: Phase 2 is **already implemented**. `SupabaseSyncService` exists in
`src/utils/sync.ts` (lines 146-349) with full push/pull/subscribe. `syncAll()`
orchestrates it. `_layout.tsx` wires it into app startup. All 12 sync tests pass.

**Verdict**: Update AGENTS.md to reflect that Phase 2 is done. The
`LocalOnlySyncService` is still present (as a fallback) but not the active service.

### Claim: "Use className props. Do NOT use inline `StyleSheet.create()`" (line 9)
> NativeWind v4 for styling. Use className props. Do NOT use inline `StyleSheet.create()`
> unless NativeWind cannot express the style (e.g., platform-specific shadows).

**Reality**: See PROJECT.md NativeWind claim above — NativeWind is not installed.
Every component uses `StyleSheet.create()` at the module level (not inline, but the
rule's intent is violated).

**Verdict**: Either install NativeWind and migrate, or drop the NativeWind mandate
from AGENTS.md.

## `README.md` (root, 56 lines)

This is the **default Expo template README**. It contains no project-specific
information — just "Welcome to your Expo app", how to start the dev server, links to
Expo docs, and a `reset-project` instruction.

**Verdict**: Replace with a real project README describing Half or Full, how to set
up `.env`, how to apply `supabase_schema.sql`, and the scripts available.

## Stale files that masquerade as documentation

- `.agents/` folder (100+ files) — output from prior agent sessions. Not referenced by
  the code. Safe to delete. See `STALE_DEBT.md`.
- `.agents/AGENTS.md` — the only file in `.agents/` that contains durable project
  rules. Its content should be migrated to a top-level `AGENTS.md` (or merged into
  `PROJECT.md`) before deleting the `.agents/` folder.

## Recommended documentation rewrite order

1. Fix `PROJECT.md` first — it's the smallest and most user-facing.
2. Rewrite `AGENTS.md` (move out of `.agents/` to root) to match the 4-store,
   no-NativeWind, Phase-2-done reality.
3. Replace `README.md` with project-specific content.
4. Delete `.agents/` folder.
