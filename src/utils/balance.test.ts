import { calculateBalance } from './balance';
import type { Log, Role } from '../types';

describe('calculateBalance', () => {
  const mockCategory = 'test-category';
  const mockLedgerKey = 'test-ledger-key';

  const createLog = (
    id: string,
    amount: number,
    paidBy: Role,
    splitType: 'half' | 'full',
    status: 'unsettled' | 'settled' = 'unsettled',
    deletedAt: string | null = null
  ): Log => ({
    id,
    ledger_key: mockLedgerKey,
    amount,
    category_id: mockCategory,
    paid_by: paidBy,
    split_type: splitType,
    status,
    created_at: new Date().toISOString(),
    deleted_at: deletedAt,
    sync_status: 'pending',
  });

  it('calculates net balance correctly for owner', () => {
    const logs: Log[] = [
      createLog('1', 100, 'owner', 'half'), // Owner paid 100, half split => Member owes owner 50
      createLog('2', 50, 'member', 'full'), // Member paid 50, full split => Owner owes member 50
      createLog('3', 200, 'owner', 'full'), // Owner paid 200, full split => Member owes owner 200
    ];

    // Total for owner = 50 - 50 + 200 = 200.
    expect(calculateBalance(logs, 'owner')).toBe(200);

    // For member:
    // log 1: paid_by === owner, so -50
    // log 2: paid_by === member, so +50
    // log 3: paid_by === owner, so -200
    // Total for member = -50 + 50 - 200 = -200
    expect(calculateBalance(logs, 'member')).toBe(-200);
  });

  it('ignores settled logs', () => {
    const logs: Log[] = [
      createLog('1', 100, 'owner', 'full', 'unsettled'),
      createLog('2', 50, 'member', 'full', 'settled'),
    ];

    expect(calculateBalance(logs, 'owner')).toBe(100);
  });

  it('ignores soft-deleted logs', () => {
    const logs: Log[] = [
      createLog('1', 100, 'owner', 'full', 'unsettled', null),
      createLog('2', 150, 'owner', 'full', 'unsettled', '2026-06-25T12:00:00Z'),
    ];

    expect(calculateBalance(logs, 'owner')).toBe(100);
  });
});
