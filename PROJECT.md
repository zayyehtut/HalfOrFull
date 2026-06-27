# Project: Half or Full — Home Polish

## Architecture
- **Language/Framework**: TypeScript strict mode, Expo Router, NativeWind v4.
- **State Management**: Zustand store (`useLedgerStore`, `useCategoryStore`, etc.).
- **Local DB**: SQLite via `expo-sqlite`, queried through `db/queries.ts`.
- **Target Screen**: `src/app/(tabs)/index.tsx` (Ledger Dashboard).
- **Design System**: Neobrutalist Industrial (borders: `border-[3px] border-[#1c1b1b]`, hard shadow: `6px 6px 0px 0px rgba(0,0,0,1)`, no border-radius on cards/buttons, uppercase labels).

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|---|---|---|---|
| 1 | Exploration & Planning | Analyze `src/app/(tabs)/index.tsx`, identify icon names, list structures, and check baseline tests/types. | None | DONE |
| 2 | UI Polish (R1 & R2) | Implement icon mapping and single-box list styling with neobrutalist `[ X ]` delete button. | M1 | DONE |
| 3 | Verification & Auditing | Run TypeScript checks, Jest tests, and forensic integrity audit. | M2 | IN_PROGRESS (Conv: Reviewer=9fbe2085-e555-4a20-93f7-ed9753c6f47a, Auditor=f8877dff-a8dd-47a8-b3c1-cef6950c5038) |

## Interface Contracts
### Icon Mapping
- Input: Database-stored icon identifier string containing underscores (e.g. `more_horiz`, `shopping_cart`).
- Output: Valid MaterialIcons hyphenated name (e.g. `more-horiz`, `shopping-cart`).

### List & Button Layout
- Group container: Single `View`/`NeoCard` wrapper with a 3px border, 6px offset shadow, and inner child elements separated by `divide-y-[3px]`.
- Row Layout: Horizontal flex containing category info/icon, amount, and delete button on the far right.
- Delete Button: Boxy neobrutalist square button (`[ X ]`) with 3px border and 2px translation transform on press.
