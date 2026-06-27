/**
 * Default category seed data for Half or Full.
 *
 * Called once when a new ledger is created to populate the initial
 * set of expense categories.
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
 * Insert the default categories for a given ledger.
 *
 * @param db        - An open expo-sqlite database handle.
 * @param ledgerKey - The ledger_key to associate the categories with.
 */
export function seedDefaultCategories(
  db: SQLiteDatabase,
  ledgerKey: string,
): void {
  const insertSQL = `
    INSERT INTO categories (id, ledger_key, name, icon, is_default, sort_order, sync_status)
    VALUES (?, ?, ?, ?, ?, ?, 'pending');
  `;

  DEFAULT_CATEGORIES.forEach((category, index) => {
    const id = Crypto.randomUUID();
    const isDefault = category.name === 'Other' ? 1 : 0;
    db.runSync(insertSQL, [id, ledgerKey, category.name, category.icon, isDefault, index]);
  });
}
