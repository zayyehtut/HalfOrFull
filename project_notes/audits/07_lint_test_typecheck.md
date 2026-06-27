# Audit 07 — Lint, test, typecheck status

All three commands run on 2026-06-27.

## `npm test` — PASS

```
PASS src/utils/balance.test.ts
PASS src/db/queries.test.ts
PASS src/utils/sync.test.ts
Test Suites: 3 passed, 3 total
Tests:       23 passed, 23 total
```

No issues. All 23 tests pass in 1.5s.

## `npx tsc --noEmit` — PASS

Zero output, zero errors. TypeScript strict mode is satisfied across the entire
codebase. No type issues to address.

## `npm run lint` — FAIL (25 errors, 2 warnings)

### Error group 1: `react-hooks/refs` (24 of 25 errors)

Pattern: every `pressAnim.interpolate({...})` call triggers
`Cannot access refs during render. Passing a ref to a function may read its value
during render`.

Affected files:
- `src/app/(tabs)/_layout.tsx` — lines 119, 123 (FAB translateX/Y)
- `src/app/(tabs)/settle.tsx` — line 128 (undo progress bar width)
- `src/components/neo/NeoButton.tsx` — lines 56, 61
- `src/components/neo/NeoCard.tsx` — lines 82, 87
- `src/components/neo/NeoIconButton.tsx` — lines 45, 50
- `src/components/neo/NeoToggle.tsx` — lines 37, 42

**Root cause**: `pressAnim = useRef(new Animated.Value(0)).current` returns an
`Animated.Value` (not actually a Ref). The lint rule is over-eager and treats it as a
ref because it came from `useRef`. The pattern is idiomatic React Native Animated
and is widely used. The rule is wrong here.

**Possible fixes** (pick one):
1. Refactor to use `useAnimatedValue` hook:
   ```ts
   function useAnimatedValue(initial: number) {
     const ref = useRef(new Animated.Value(initial));
     return ref.current;
   }
   ```
   This extracts the `.current` access out of the call site and may satisfy the rule.
2. Disable the rule project-wide via `eslint.config.js`:
   ```js
   { rules: { 'react-hooks/refs': 'off' } }
   ```
3. Refactor to `Animated.FlashList`/`useSharedValue` from Reanimated (which is
   installed but unused) — heavier change.
4. Add inline `// eslint-disable-next-line react-hooks/refs` on each call site — least
   clean.

**Recommended**: option 1 — create a `useAnimatedValue` hook (or just inline the
pattern differently) so the rule stops firing. If that doesn't silence the rule,
fall back to option 2.

### Error 2: `react-hooks/set-state-in-effect` (1 error)

File: `src/hooks/use-color-scheme.web.ts:11`
```ts
useEffect(() => {
  setHasHydrated(true);  // ← error
}, []);
```

**This file is dead code** — not imported anywhere in `src/`. The whole
`use-color-scheme.ts` + `.web.ts` pair is leftover from the Expo template. Safe to
delete. See `STALE_DEBT.md`.

### Error 3: `react/no-unescaped-entities` (2 errors)

File: `src/app/onboarding/index.tsx:169, 171`
The help-text alert contains `your partner's` with a raw apostrophe in JSX text.
Fix: escape as `&apos;` or wrap the string in `{'...'}`. Trivial.

### Warnings: `import/first` (2 warnings)

File: `src/db/queries.test.ts:6, 24`
The `jest.mock('expo-crypto', ...)` call at the top must come before the imports.
ESLint flags the imports as "import in body of module". Harmless — jest requires the
mock to be hoisted. Could be silenced with a `// eslint-disable-next-line import/first`
comment, or by restructuring. Low priority.

## Recommended script additions

Add to `package.json`:
```json
"typecheck": "tsc --noEmit"
```
This is what the AGENTS.md acceptance criteria reference (`npx tsc --noEmit`) but as
a discoverable script. Also makes it easier for CI / pre-commit hooks.

## Recommended CI flow

```
npm run typecheck && npm run lint && npm test
```

In that order — typecheck is fastest and catches the most, lint catches style + the
real `set-state-in-effect` and `no-unescaped-entities` issues, test catches behaviour.
