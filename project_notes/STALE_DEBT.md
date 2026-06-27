# Stale Debt — Files Safe to Delete

These files are not referenced by any code, are leftover from the Expo template or
prior agent sessions, and can be removed without consequence.

**Verify each one before deletion** — re-run the listed grep command to confirm zero
usages, since code may have changed since this audit (2026-06-27).

---

## `.agents/` folder (entire directory, ~100+ files)

**What**: Output from prior AI agent sessions — worker milestone handoffs, briefings,
progress notes, skill copies. Includes:
```
.agents/AGENTS.md                    ← migrate content to root AGENTS.md FIRST
.agents/ORIGINAL_REQUEST.md
.agents/orchestrator/                (BRIEFING.md, ORIGINAL_REQUEST.md, PROJECT.md, progress.md)
.agents/orchestrator_home_polish/    (BRIEFING.md, ORIGINAL_REQUEST.md, progress.md)
.agents/sentinel/                    (BRIEFING.md, handoff.md)
.agents/auditor/                     (ORIGINAL_REQUEST.md)
.agents/auditor_1/                   (BRIEFING.md, ORIGINAL_REQUEST.md, skills/)
.agents/reviewer_1/                  (BRIEFING.md, ORIGINAL_REQUEST.md, progress.md)
.agents/explorer_1/                  (BRIEFING.md, ORIGINAL_REQUEST.md, handoff.md, progress.md)
.agents/worker_1/                    (BRIEFING.md, ORIGINAL_REQUEST.md, SKILL_*.md, handoff.md, progress.md)
.agents/worker_milestone1/           (BRIEFING.md, ORIGINAL_REQUEST.md, handoff.md, progress.md)
.agents/worker_milestone2/           (BRIEFING.md, ORIGINAL_REQUEST.md, handoff.md, progress.md, skills/)
.agents/worker_milestone3/           (BRIEFING.md, ORIGINAL_REQUEST.md, handoff.md, progress.md, skills/)
.agents/worker_milestone5/           (BRIEFING.md, ORIGINAL_REQUEST.md, handoff.md, progress.md, *.md)
.agents/skills/                      (cached skill copies)
```

**Why safe**: Not imported by any code. Not referenced by any build step. The durable
content (project rules) lives in `.agents/AGENTS.md` — migrate that to root `AGENTS.md`
first, then delete the whole folder.

**Action**: See `CLEANUP_PLAN.md` items #2, #9, #11.

**Verify**:
```bash
rg "\.agents/" src/ app.json package.json babel.config.js metro.config.js
```
Should return zero matches.

---

## `scripts/reset-project.js`

**What**: Default Expo template script that, when run, moves `src/` and `scripts/`
into an `example/` directory and creates a blank `src/app/`. **This would destroy the
entire HalfOrFull codebase.**

**Why safe**: Not referenced by any code. The `npm run reset-project` script in
`package.json` is the only caller — remove that too.

**Action**: See `CLEANUP_PLAN.md` item #12. Delete the file AND remove the
`reset-project` line from `package.json` scripts.

**Verify**:
```bash
rg "reset-project" src/ package.json
```
Should return only the `package.json` script line.

---

## `src/hooks/use-color-scheme.ts` (1 line)

**What**: `export { useColorScheme } from 'react-native';` — Expo template leftover.

**Why safe**: Not imported anywhere in `src/`. Causes 1 real lint error.

**Action**: See `CLEANUP_PLAN.md` item #4. Delete the file.

**Verify**:
```bash
rg "use-color-scheme|useColorScheme" src/ --type ts --type tsx
```
Should return only self-references inside the `src/hooks/use-color-scheme.*` files
themselves (which you're about to delete).

---

## `src/hooks/use-color-scheme.web.ts` (21 lines)

**What**: Web shim for `useColorScheme` with a hydration flag. Expo template leftover.

**Why safe**: Not imported anywhere in `src/`. Causes the
`react-hooks/set-state-in-effect` lint error at line 11.

**Action**: See `CLEANUP_PLAN.md` item #4. Delete the file (delete both `.ts` and
`.web.ts` together).

---

## `EXPO_PUBLIC_SUPABASE_KEY` env var (in `.env`)

**What**: Third env var in `.env`, duplicate value of `EXPO_PUBLIC_SUPABASE_ANON_KEY`.

**Why safe**: `src/utils/supabase.ts` only reads `EXPO_PUBLIC_SUPABASE_URL` and
`EXPO_PUBLIC_SUPABASE_ANON_KEY`. The `EXPO_PUBLIC_SUPABASE_KEY` var is never read.

**Action**: See `CLEANUP_PLAN.md` item #3. Remove the line from `.env`.

**Verify**:
```bash
rg "EXPO_PUBLIC_SUPABASE_KEY\b" src/
```
Should return zero matches. (Note: `\b` prevents matching `EXPO_PUBLIC_SUPABASE_ANON_KEY`
or `EXPO_PUBLIC_SUPABASE_URL`.)

---

## Files to investigate (might be dead, verify before deleting)

### `src/components/neo/NeoListItem.tsx` (88 lines)

**What**: Generic list-row primitive (icon + title + subtitle + trailing).
**Suspected unused**: No imports found in `src/` during audit.
**Verify**:
```bash
rg "NeoListItem" src/ --type ts --type tsx
```
If only the barrel export in `src/components/neo/index.ts` matches, it's dead. Either
delete the file + barrel export, or add a usage site.
**Action**: See `CLEANUP_PLAN.md` item #15.

### `src/components/neo/NeoAlert.tsx` (99 lines)

**What**: Banner alert component (success/warning/error variants).
**Suspected unused**: No imports found in `src/` during audit.
**Verify**:
```bash
rg "NeoAlert" src/ --type ts --type tsx
```
If only the barrel export matches, it's dead. Either delete the file + barrel export,
or add a usage site.
**Action**: See `CLEANUP_PLAN.md` item #15.

---

## Dependencies to investigate (might be unused)

These are installed in `package.json` but were not obviously imported during the audit.
Verify with `rg "<package>" src/` before removing.

- `@expo/ui ~56.0.18`
- `expo-glass-effect ~56.0.4`
- `expo-image ~56.0.11`
- `expo-symbols ~56.0.6`

If all of these are confirmed unused, they can be removed from `package.json` and
`node_modules` reinstalled to shrink the install footprint.

**KEEP** `react-native-reanimated 4.3.1` and `react-native-worklets 0.8.3` — these are
the target of an upcoming migration off legacy `Animated`. See `DECISIONS_LOG.md`.

**Action**: See `CLEANUP_PLAN.md` item #16.
