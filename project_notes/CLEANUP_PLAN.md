# Cleanup Plan — Prioritised Action Items

Ordered by priority. Each item references the audit file with full details.

---

## P0 — Security & baseline (do these first)

### 1. Commit the current state as a baseline
**Why**: Only 1 commit exists (the bare Expo template). All HalfOrFull code is
untracked. Without a baseline, future changes aren't diffable and there's no rollback.
**How**:
```bash
# First, do item #2 below to gitignore .env and .agents/
git add -A
git commit -m "feat: initial HalfOrFull app — Phase 1 + Phase 2 sync"
```
**Refs**: `audits/01_git_and_config.md`

### 2. Gitignore `.env` and `.agents/` before committing
**Why**: `.env` contains real Supabase URL + anon key. `.gitignore` currently only
ignores `.env*.local`, so a `git add .` would commit secrets. `.agents/` is 100+ files
of stale agent handoff docs that should never be tracked.
**How**: Add to `.gitignore`:
```
.env
.env.local
.agents/
```
**Refs**: `audits/01_git_and_config.md`, `audits/08_supabase.md`

### 3. Remove the unused `EXPO_PUBLIC_SUPABASE_KEY` from `.env`
**Why**: `supabase.ts` only reads `EXPO_PUBLIC_SUPABASE_URL` and
`EXPO_PUBLIC_SUPABASE_ANON_KEY`. The third var is dead.
**Refs**: `audits/08_supabase.md`

---

## P1 — Lint hygiene (make `npm run lint` pass)

### 4. Delete `src/hooks/use-color-scheme.ts` and `src/hooks/use-color-scheme.web.ts`
**Why**: Dead code from the Expo template. Not imported anywhere in `src/`. Causes 1
real lint error (`react-hooks/set-state-in-effect`).
**Refs**: `audits/07_lint_test_typecheck.md`, `STALE_DEBT.md`

### 5. Fix the 2 unescaped apostrophes in `src/app/onboarding/index.tsx:169, 171`
**Why**: `react/no-unescaped-entities` lint error. Trivial fix.
**How**: Replace `partner's` with `partner&apostry;s` or wrap in `{'...'}`
(actually: `&apos;`).
**Refs**: `audits/07_lint_test_typecheck.md`

### 6. Silence or refactor the `react-hooks/refs` rule (24 errors)
**Why**: All 24 errors are on `pressAnim.interpolate({...})` calls. The pattern is
idiomatic React Native Animated — `pressAnim` is `useRef(new Animated.Value(0)).current`,
an `Animated.Value`, not a ref. The rule is over-eager.
**Options** (pick one):
- **Recommended**: Create a `useAnimatedValue` hook in a new
  `src/hooks/use-animated-value.ts`:
  ```ts
  import { useRef } from 'react';
  import { Animated } from 'react-native';
  export function useAnimatedValue(initial: number) {
    const ref = useRef(new Animated.Value(initial));
    return ref.current;
  }
  ```
  Then replace `const pressAnim = useRef(new Animated.Value(0)).current;` with
  `const pressAnim = useAnimatedValue(0);` in all 5 affected files. Test whether this
  silences the rule.
- **Fallback**: Add `'react-hooks/refs': 'off'` to `eslint.config.js`.
**Refs**: `audits/07_lint_test_typecheck.md`, `audits/05_src_components.md`

### 7. Add a `typecheck` npm script
**Why**: AGENTS.md acceptance criteria reference `npx tsc --noEmit` but there's no
script for it. Discoverable scripts help CI and pre-commit hooks.
**How**: Add to `package.json`:
```json
"typecheck": "tsc --noEmit"
```
**Refs**: `audits/07_lint_test_typecheck.md`

---

## P2 — Documentation rewrite

### 8. Fix `PROJECT.md`
**Why**: Multiple false claims — NativeWind (not installed), milestone 3 status (it's
done), milestone 2 deliverable (code uses swipe-to-delete, not boxy button).
**How**: Rewrite to match reality. Drop NativeWind mention. Mark milestone 3 as DONE.
Either update milestone 2 deliverable to match the swipe UX or file a follow-up to
redesign the home dashboard.
**Refs**: `audits/09_doc_drift.md`

### 9. Move `.agents/AGENTS.md` to root `AGENTS.md` and update it
**Why**: AGENTS.md contains durable project rules but lives under `.agents/` which
should be deleted. Its content is also stale (3 stores vs 4, missing files in tree,
Phase 2 marked as future).
**How**: Copy to root `AGENTS.md`, then:
- Update store count to 4 (add `uiStore`).
- Remove `db/migrations.ts` from the file tree (or create the file as a stub).
- Remove `app/(tabs)/add.tsx` from the file tree.
- Mark Phase 2 as DONE.
- Drop or update the NativeWind mandate.
**Refs**: `audits/09_doc_drift.md`

### 10. Replace `README.md`
**Why**: Currently the default Expo template README. Contains no project info.
**How**: Write a real README: what Half or Full is, how to set up `.env`, how to apply
`supabase_schema.sql` to a Supabase project, scripts available, link to PROJECT.md
and AGENTS.md.
**Refs**: `audits/09_doc_drift.md`

### 11. Delete `.agents/` folder
**Why**: 100+ files of stale handoff docs from prior agent sessions. Not referenced by
the code. Once item #9 is done (AGENTS.md migrated), the whole folder is safe to
delete. Already gitignored by item #2.
**Refs**: `audits/09_doc_drift.md`, `STALE_DEBT.md`

---

## P3 — Code hygiene

### 12. Delete `scripts/reset-project.js` and remove the `reset-project` script
**Why**: Default Expo template script that would delete `src/` and `scripts/` if run.
Dangerous to leave in `package.json` scripts.
**How**: Delete the file, remove `"reset-project": "node ./scripts/reset-project.js"`
from `package.json`.
**Refs**: `STALE_DEBT.md`

### 13. Decide on `syncStore.connectionStatus`
**Why**: Set to `'unknown'` and never updated anywhere. The sync service never calls
`setConnectionStatus`. Either implement online/offline detection or remove the field
to avoid dead state.
**Refs**: `audits/03_src_stores.md`

### 14. Decide on the two disabled settings options
**Why**: `settings/index.tsx` has "ICON PREFERENCES" and "EXPORT DATA" disabled
cards. These are dead affordances. Either implement them or remove them.
**Refs**: `audits/06_src_app.md`

### 15. Verify `NeoListItem` and `NeoAlert` are dead code
**Why**: Both components have no imports in `src/`. Either delete or add usage sites.
**How**: Run `rg "NeoListItem|NeoAlert"` in `src/` to confirm, then delete if unused.
**Refs**: `audits/05_src_components.md`

### 16. Verify unused dependencies
**Why**: `@expo/ui`, `react-native-reanimated`, `react-native-worklets`,
`expo-glass-effect`, `expo-image`, `expo-symbols` are installed but not obviously
used. Worth grepping to confirm — if unused, remove from `package.json`.
**How**: For each package, `rg "<package-name>" src/` and check for imports.
**Refs**: `audits/01_git_and_config.md`

### 17. Fix `KeyShareSheet` overlay bottom calculation
**Why**: `KeyShareSheet.tsx:64` uses `tabBarHeight = 80 + insets.bottom` but the
sheet is rendered at the root layout level (not inside the tabs layout), so there's
no tab bar to offset for. The hardcoded `80` may produce incorrect spacing on
devices with different tab bar heights.
**Refs**: `audits/05_src_components.md`

---

## P4 — Nice-to-haves

### 18. Add Supabase client singleton
**Why**: `getSupabaseClient` is called fresh on every `syncAll` and every `subscribe`.
A singleton would reduce client churn.
**Refs**: `audits/08_supabase.md`

### 19. Handle DELETE realtime events (or document the omission)
**Why**: `SupabaseSyncService.subscribe` only handles INSERT/UPDATE. Soft-delete
covers the data model, but a remote hard-delete wouldn't propagate.
**Refs**: `audits/08_supabase.md`

### 20. Add a "retry failed" UI in sync-history
**Why**: The sync-history screen shows pending records only. Failed records have no
recovery path other than full ledger reset.
**Refs**: `audits/08_supabase.md`, `audits/06_src_app.md`

### 21. Extract the shared neobrutalist press-animation pattern
**Why**: The same `useRef + Animated.Value + interpolate + Animated.timing` pattern is
duplicated across `NeoButton`, `NeoCard`, `NeoIconButton`, `NeoToggle`, the FAB, and
the undo pill. A `NeoPressable` wrapper or `useNeoPress` hook would eliminate the
duplication (and likely fix all 24 `react-hooks/refs` lint errors at once).
**Refs**: `audits/05_src_components.md`, `audits/07_lint_test_typecheck.md`

### 22. Add a `getSettlements` query for future settlement history UI
**Why**: `db/queries.ts` has no query for listing past settlements. If a settlement
history view is ever needed, this will need adding.
**Refs**: `audits/02_src_db.md`

---

## Verification checklist after cleanup

After all P0-P2 items are done, the following should be true:

- [ ] `git log --oneline` shows at least 2 commits (template + HalfOrFull baseline).
- [ ] `.env` is gitignored and not committed.
- [ ] `.agents/` is gitignored and deleted.
- [ ] `npm run lint` passes with zero errors.
- [ ] `npm test` passes (23 tests).
- [ ] `npm run typecheck` passes.
- [ ] `PROJECT.md`, `AGENTS.md`, `README.md` match the actual code.
- [ ] No dead code from the Expo template (`reset-project.js`, `use-color-scheme.*`).
