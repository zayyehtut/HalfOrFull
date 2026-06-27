/**
 * Shared TypeScript types for Half or Full.
 *
 * All database-backed entities and their associated type aliases
 * are defined here and imported throughout the app.
 */

// ---------------------------------------------------------------------------
// Type Aliases
// ---------------------------------------------------------------------------

/** Sync status for records that participate in cross-device sync. */
export type SyncStatus = 'pending' | 'synced' | 'failed';

/** Role a user plays in a ledger. */
export type Role = 'owner' | 'member';

/** How an expense is split between the two users. */
export type SplitType = 'half' | 'full';

/** Whether a log has been settled. */
export type LogStatus = 'unsettled' | 'settled';

// ---------------------------------------------------------------------------
// Entity Interfaces
// ---------------------------------------------------------------------------

/** A shared expense ledger between two people. */
export interface Ledger {
  id: string;
  ledger_key: string;
  name: string;
  short_code: string;
  role: Role;
  created_at: string;
  deleted_at?: string | null;
}

/** An expense category (e.g. "Eat Out", "Groceries"). */
export interface Category {
  id: string;
  ledger_key: string;
  name: string;
  icon: string;
  is_default: boolean;
  sort_order: number;
  created_at: string;
  deleted_at?: string | null;
  sync_status: SyncStatus;
}

/** A single expense log entry (append-only, soft-deletable). */
export interface Log {
  id: string;
  ledger_key: string;
  amount: number;
  category_id: string;
  description?: string | null;
  paid_by: Role;
  split_type: SplitType;
  status: LogStatus;
  settlement_id?: string | null;
  created_at: string;
  deleted_at?: string | null;
  sync_status: SyncStatus;
}

/** A settlement event that marks a batch of logs as settled. */
export interface Settlement {
  id: string;
  ledger_key: string;
  settled_by: Role;
  settled_at: string;
  deleted_at?: string | null;
  sync_status: SyncStatus;
}

/** Mutable ledger-level state that is synced between the two devices. */
export interface LedgerState {
  id: string;
  ledger_key: string;
  settle_requested_by?: Role | null;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
  sync_status: SyncStatus;
}
