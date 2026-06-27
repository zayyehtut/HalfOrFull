/**
 * Ledger key and short code generation for Half or Full.
 *
 * The ledger key is a full UUID used internally.
 * The short code is a 6-character alphanumeric string derived from the
 * ledger key — easy enough to share verbally or via text.
 */

import * as Crypto from 'expo-crypto';

/** Characters used in the short code (no ambiguous chars like 0/O, 1/l). */
const SHORT_CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const SHORT_CODE_LENGTH = 6;

/**
 * Generate a new ledger key (v4 UUID).
 *
 * @returns A string like `"f47ac10b-58cc-4372-a567-0e02b2c3d479"`.
 */
export function generateLedgerKey(): string {
  return Crypto.randomUUID();
}

/**
 * Derive a short code from an existing ledger key.
 *
 * The code is deterministic — the same ledger key always produces the
 * same short code.  It is NOT cryptographically secure; it exists purely
 * for human convenience when pairing devices.
 *
 * @param ledgerKey - A UUID string (the ledger key).
 * @returns A 6-character uppercase alphanumeric code.
 */
export function generateShortCode(ledgerKey: string): string {
  // Strip hyphens and use the raw hex bytes as a seed.
  const hex = ledgerKey.replace(/-/g, '');
  let code = '';

  for (let i = 0; i < SHORT_CODE_LENGTH; i++) {
    // Take 2-hex-char chunks (8 bits each) and map into the alphabet.
    const byte = parseInt(hex.substring(i * 2, i * 2 + 2), 16);
    code += SHORT_CODE_ALPHABET[byte % SHORT_CODE_ALPHABET.length];
  }

  return code;
}
