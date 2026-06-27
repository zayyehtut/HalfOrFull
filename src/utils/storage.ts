import * as SecureStore from 'expo-secure-store';

/**
 * Gets the ledger key from native SecureStore.
 */
export async function getLedgerKey(): Promise<string | null> {
  return await SecureStore.getItemAsync('ledger_key');
}

/**
 * Saves the ledger key to native SecureStore.
 */
export async function setLedgerKey(key: string): Promise<void> {
  await SecureStore.setItemAsync('ledger_key', key);
}

/**
 * Deletes the ledger key from native SecureStore.
 */
export async function deleteLedgerKey(): Promise<void> {
  await SecureStore.deleteItemAsync('ledger_key');
}
