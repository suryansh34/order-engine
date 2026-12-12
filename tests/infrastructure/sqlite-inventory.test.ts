import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import {
  InsufficientStockError,
  Money,
  OrderItem,
  SqliteInventoryService,
} from '../../src/index.js';

describe('SqliteInventoryService', () => {
  it('reserves atomically and releases across instances', async () => {
    const db = new DatabaseSync(':memory:');
    const inv1 = new SqliteInventoryService(db);
    const inv2 = new SqliteInventoryService(db);

    inv1.seedIfMissing('SKU-1', 5);
    inv1.seedIfMissing('SKU-2', 1);

    const badItems = [
      OrderItem.create({ sku: 'SKU-1', name: 'A', quantity: 3, unitPrice: Money.of(100, 'USD') }),
      OrderItem.create({ sku: 'SKU-2', name: 'B', quantity: 2, unitPrice: Money.of(100, 'USD') }),
    ];
    await expect(inv1.reserve('ord-bad', badItems)).rejects.toThrow(InsufficientStockError);
    expect(inv1.getStock('SKU-1')).toBe(5);
    expect(inv1.getStock('SKU-2')).toBe(1);

    const okItems = [
      OrderItem.create({ sku: 'SKU-1', name: 'A', quantity: 2, unitPrice: Money.of(100, 'USD') }),
    ];
    await inv1.reserve('ord-1', okItems);
    expect(inv2.getStock('SKU-1')).toBe(3);

    await inv2.release('ord-1');
    expect(inv1.getStock('SKU-1')).toBe(5);
  });
});