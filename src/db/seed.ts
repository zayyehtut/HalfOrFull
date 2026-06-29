/**
 * Default category seed data for Half or Full.
 *
 * Called once when a new ledger is created (or joined) to populate the initial
 * set of expense categories.
 *
 * Default category IDs are **deterministic** — derived from the ledger key and
 * category name via a SHA-256 hash. This means both devices in a ledger
 * generate the *same* ID for the same default category, so sync upserts
 * (`ON CONFLICT(id)`) merge them into a single row instead of producing
 * duplicates.
 */

import * as Crypto from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

/** Shape of a default category used only during seeding. */
interface DefaultCategory {
  name: string;
  icon: string;
}

/** The four built-in categories every new ledger starts with. */
const DEFAULT_CATEGORIES: DefaultCategory[] = [
  { name: 'Eat Out', icon: 'restaurant' },
  { name: 'Groceries', icon: 'shopping_cart' },
  { name: 'Utilities', icon: 'bolt' },
  { name: 'Other', icon: 'more_horiz' },
];

/**
 * Derive a deterministic, UUID-shaped id from the ledger key and category name.
 *
 * Both devices in a ledger generate the SAME id for the same default category,
 * so sync upserts (`ON CONFLICT(id)`) collapse them into one row rather than
 * duplicating.
 */
async function deterministicCategoryId(
  ledgerKey: string,
  name: string,
): Promise<string> {
  const hash = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `${ledgerKey}::${name}`,
  );
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-${hash.slice(12, 16)}-${hash.slice(16, 20)}-${hash.slice(20, 32)}`;
}

/**
 * Insert the default categories for a given ledger.
 *
 * Uses `INSERT OR IGNORE` so re-seeding the same ledger (e.g. an idempotent
 * retry) is a no-op rather than a primary-key violation — the deterministic
 * IDs make this safe.
 *
 * @param db        - An open expo-sqlite database handle.
 * @param ledgerKey - The ledger_key to associate the categories with.
 */
export async function seedDefaultCategories(
  db: SQLiteDatabase,
  ledgerKey: string,
): Promise<void> {
  const insertSQL = `
    INSERT OR IGNORE INTO categories (id, ledger_key, name, icon, is_default, sort_order, sync_status)
    VALUES (?, ?, ?, ?, ?, ?, 'pending');
  `;

  for (let index = 0; index < DEFAULT_CATEGORIES.length; index++) {
    const category = DEFAULT_CATEGORIES[index];
    const id = await deterministicCategoryId(ledgerKey, category.name);
    const isDefault = category.name === 'Other' ? 1 : 0;
    db.runSync(insertSQL, [id, ledgerKey, category.name, category.icon, isDefault, index]);
  }
}

/**
 * Compute the deterministic default-category id for a ledger key and name.
 *
 * Exported for testing so tests can assert determinism without re-running the
 * full seed.
 */
export async function computeDefaultCategoryId(
  ledgerKey: string,
  name: string,
): Promise<string> {
  return deterministicCategoryId(ledgerKey, name);
}
