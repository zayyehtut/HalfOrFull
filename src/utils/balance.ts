/**
 * Balance calculation logic for Half or Full.
 *
 * Pure function — no side effects, no database access.
 * Positive result = the other person owes you.
 * Negative result = you owe the other person.
 */

import type { Log, Role } from '../types';

/**
 * Calculate the net balance from the perspective of `myRole`.
 *
 * Only unsettled, non-deleted logs are considered.
 *
 * For each qualifying log:
 * - `split_type === 'half'`  → effective amount = `amount / 2`
 * - `split_type === 'full'`  → effective amount = `amount`
 *
 * If `paid_by === myRole` the effective amount is **added** (they owe me).
 * Otherwise it is **subtracted** (I owe them).
 *
 * @param logs   - The full list of logs (pre-filtering is NOT required).
 * @param myRole - The role of the current user ('owner' | 'member').
 * @returns The net balance as a signed number.
 */
export function calculateBalance(logs: Log[], myRole: Role): number {
  return logs
    .filter((log) => log.status === 'unsettled' && log.deleted_at == null)
    .reduce((balance, log) => {
      const effective =
        log.split_type === 'half' ? log.amount / 2 : log.amount;

      return log.paid_by === myRole
        ? balance + effective
        : balance - effective;
    }, 0);
}
