# Audit 05 — `src/components/`

Two groups: the `neo/` design-system primitives (12 files) and two bottom-sheet
components (`AddExpenseSheet.tsx`, `KeyShareSheet.tsx`).

## `src/components/neo/index.ts`

Barrel file exporting 12 primitives: `NeoAlert`, `NeoButton`, `NeoCard`, `NeoDialog`,
`NeoEmptyState`, `NeoHeader`, `NeoIconButton`, `NeoIdBadge`, `NeoInput`, `NeoListItem`,
`NeoPill`, `NeoToggle`.

## Design-system pattern (shared across most Neo components)

Almost every interactive primitive follows the same shape:

1. A relatively-positioned outer `<View>` (with `marginRight: 6, marginBottom: 6` to
   make room for the shadow).
2. An absolutely-positioned `<View style={styles.shadow}>` placed at
   `top:6, left:6, right:-6, bottom:-6` with `backgroundColor: Colors.shadow`
   (which is `#1c1b1b`). This is the neobrutalist hard offset shadow.
3. An `<Animated.View>` for the button body with `borderWidth: 3`,
   `borderColor: Colors.border`, and a `transform: [{ translateX }, { translateY }]`
   where `translateX/Y` interpolate `0 → 2` over 80ms on press-in.
4. A `<Pressable>` inside the Animated.View handling `onPress`, `onPressIn`,
   `onPressOut` with `disabled` short-circuits.

This pattern is repeated in: `NeoButton`, `NeoCard`, `NeoIconButton`, `NeoToggle`,
plus the FAB in `(tabs)/_layout.tsx` and the undo pill in `settle.tsx`. The repetition
is why a single `react-hooks/refs` lint rule fires on all of them at once — see
`audits/07_lint_test_typecheck.md`.

## `NeoButton.tsx` (163 lines)

Variants: `primary | secondary | neutral | reverse | danger`.
Sizes: `sm | md | lg` (with `SIZE_CONFIG` mapping for padding, font size, icon size, gap).
Supports `icon`, `fullWidth`, `disabled`. Uppercases title. Uses `Archivo-Narrow-Bold`.
Correctly handles disabled state (gray bg + outline text + no shadow).

## `NeoCard.tsx` (167 lines)

Variants: `default | subtle | danger`. Optional `header` and `footer` ReactNode.
Optional `onPress` — when provided, wraps content in Pressable with the press animation.

**Notable**: Has a custom `splitCardStyles` helper that takes the `style` prop and
splits it into `layoutStyle` (position/margins/flex/width), `cardStyle`
(backgroundColor/border), and `innerStyle` (everything else). This is because the
shadow View + Animated.View + content View need different subsets of the user's style.
Clever but undocumented — worth a comment.

## `NeoHeader.tsx` (102 lines)

Title sizes: `display | large | small`. Optional `backAction` (renders a back
`NeoIconButton`), optional `actions` ReactNode (rendered on the right), optional
`showIdBadge` + `shortCode` (renders `NeoIdBadge`). Uppercases title.

## `NeoDialog.tsx` (101 lines)

`Modal` with fade animation. `actions` is an array of `{ label, onPress, variant }`
rendered as `NeoButton`s. Backdrop closes on press. `onRequestClose` wired for Android
back button.

## `NeoInput.tsx` (147 lines)

TextInput with label, optional leading `icon`, optional `trailing` node, `disabled`
state, focus-driven shadow color change (shadow turns `Colors.primaryContainer` yellow
on focus). Extends `TextInputProps` so all standard RN TextInput props pass through.

## `NeoPill.tsx` (114 lines)

Two modes:
- **Status pill** (default): variants `success | error | warning | neutral`. Just a label.
- **Selectable pill** (`selectable: true`): `selected` prop controls bg. Used in
  `AddExpenseSheet` for category selection.

Uses `borderRadius: 9999` (the only place border-radius is allowed per AGENTS.md).

## `NeoToggle.tsx` (156 lines)

Two-option segmented control. Props: `options: [string, string]`, `selectedIndex`,
`onSelect`. Both halves have press animations. Used in `AddExpenseSheet` for
"YOU/PARTNER" and "HALF/FULL" selectors.

## `NeoListItem.tsx` (88 lines)

Not currently used anywhere in the app (no imports found). Generic list-row primitive
with icon, title, subtitle, trailing. Might be intended for future use; might be dead
code. **Verify before deleting.**

## `NeoIdBadge.tsx` (48 lines)

Small bordered box showing `ID: <shortCode>`. On press, opens the key-share sheet via
`useUIStore.setKeyShareOpen(true)`. Uses `shadowColor`/`shadowOffset`/`elevation`
instead of the absolute-View-shadow pattern — inconsistent with the rest of the design
system but functional.

## `NeoIconButton.tsx` (122 lines)

Square icon button. Variants: `primary | secondary | danger`. Used heavily in headers
and list rows.

## `NeoEmptyState.tsx` (42 lines)

Centered icon + title + optional subtitle. Used in dashboard (no unsettled logs) and
sync-history (all synced).

## `NeoAlert.tsx` (99 lines)

Banner alert with `success | warning | error` variants, optional icon, optional close
button. **Not currently used anywhere in the app** (no imports found). Likely dead
code or intended for future use. **Verify before deleting.**

## `AddExpenseSheet.tsx` (351 lines)

Bottom sheet for logging a new expense. Controlled by `useUIStore.addSheetOpen`.
Slides up via `Animated.spring`. Contains:
- Amount input (raw `TextInput` with decimal-pad, currency `$` overlay, NOT a NeoInput).
- Horizontal category picker using `NeoPill selectable`.
- `NeoInput` for description.
- Two `NeoToggle`s: "WHO PAID?" (YOU/PARTNER) and "SPLIT TYPE" (HALF/FULL).

On submit: validates amount + category + ledger, builds a `Log` with `Crypto.randomUUID`,
calls `insertLog(db, newLog)`, pushes to `addLog`, fires `syncAll` in background,
haptic, closes.

**Notable**: The category list is hydrated from SQLite on mount via `useEffect`, but
the initial `selectedCategoryId` is read synchronously from `useCategoryStore.getState()`
inside a `useState` initializer. This is fine but means the default selection is the
"Other" category (or the first category if "Other" doesn't exist).

## `KeyShareSheet.tsx` (160 lines)

Bottom sheet for sharing the ledger key. Controlled by `useUIStore.keyShareOpen`.
Shows the ledger name + full UUID key in a bordered box (selectable text), with two
buttons: "COPY KEY" (uses `expo-clipboard`) and "SHARE KEY" (uses `Share.share`).
Haptic on copy. Slides up via `Animated.spring`.

## Recommendations

- Delete `NeoListItem` and `NeoAlert` if confirmed unused, OR add at least one usage
  site so they're not dead code.
- The shared press-animation pattern should be extracted into a `useNeoPress` hook
  (or a `NeoPressable` wrapper) to eliminate the duplication that's causing all the
  lint errors. See `CLEANUP_PLAN.md` item #6.
- `NeoIdBadge` should use the same absolute-View-shadow pattern as the rest of the
  system for visual consistency.
- `AddExpenseSheet`'s amount input could be promoted to a `NeoAmountInput` primitive
  for reuse and to remove the raw `TextInput` inconsistency.
