/**
 * Gets the ledger key from web localStorage.
 */
export async function getLedgerKey(): Promise<string | null> {
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage.getItem('ledger_key');
  }
  return null;
}

/**
 * Saves the ledger key to web localStorage.
 */
export async function setLedgerKey(key: string): Promise<void> {
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.setItem('ledger_key', key);
  }
}

/**
 * Deletes the ledger key from web localStorage.
 */
export async function deleteLedgerKey(): Promise<void> {
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.removeItem('ledger_key');
  }
}
