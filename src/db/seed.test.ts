import { seedDefaultCategories, computeDefaultCategoryId } from './seed';
import { initializeDatabase, getCategories, getAllCategoriesIncludingDeleted } from './queries';
import { createTestDatabase } from './testDatabase';
import type { SQLiteDatabase } from 'expo-sqlite';

jest.mock('expo-crypto', () => {
  const nodeCrypto = jest.requireActual('crypto');
  return {
    randomUUID: () => 'test-uuid-' + Math.random().toString(36).slice(2, 9),
    digestStringAsync: async (_alg: string, input: string) =>
      nodeCrypto.createHash('sha256').update(input).digest('hex'),
    CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  };
});

describe('seedDefaultCategories (deterministic IDs)', () => {
  let db: SQLiteDatabase;

  beforeEach(async () => {
    db = await createTestDatabase();
    initializeDatabase(db);
  });

  it('produces the same id for the same ledger key + name', async () => {
    const id1 = await computeDefaultCategoryId('key-A', 'Other');
    const id2 = await computeDefaultCategoryId('key-A', 'Other');
    expect(id1).toBe(id2);
    expect(id1).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  });

  it('produces different ids for different ledger keys', async () => {
    const idA = await computeDefaultCategoryId('key-A', 'Other');
    const idB = await computeDefaultCategoryId('key-B', 'Other');
    expect(idA).not.toBe(idB);
  });

  it('produces different ids for different names in the same ledger', async () => {
    const idEat = await computeDefaultCategoryId('key-A', 'Eat Out');
    const idOther = await computeDefaultCategoryId('key-A', 'Other');
    expect(idEat).not.toBe(idOther);
  });

  it('seeds exactly four default categories', async () => {
    await seedDefaultCategories(db, 'key-A');
    const cats = getCategories(db, 'key-A');
    expect(cats.length).toBe(4);
    expect(cats.map((c) => c.name).sort()).toEqual(['Eat Out', 'Groceries', 'Other', 'Utilities']);
  });

  it('marks only "Other" as is_default', async () => {
    await seedDefaultCategories(db, 'key-A');
    const cats = getCategories(db, 'key-A');
    const other = cats.find((c) => c.name === 'Other');
    const nonOther = cats.filter((c) => c.name !== 'Other');
    expect(other?.is_default).toBe(true);
    nonOther.forEach((c) => expect(c.is_default).toBe(false));
  });

  it('is idempotent — seeding twice yields 4 rows, not 8', async () => {
    await seedDefaultCategories(db, 'key-A');
    await seedDefaultCategories(db, 'key-A');
    expect(getAllCategoriesIncludingDeleted(db, 'key-A').length).toBe(4);
  });

  it('two devices seeded independently have matching ids for the same name', async () => {
    await seedDefaultCategories(db, 'shared-key');

    const db2 = await createTestDatabase();
    initializeDatabase(db2);
    await seedDefaultCategories(db2, 'shared-key');

    const ids1 = getCategories(db, 'shared-key').map((c) => c.id).sort();
    const ids2 = getCategories(db2, 'shared-key').map((c) => c.id).sort();
    expect(ids1).toEqual(ids2);
  });
});
