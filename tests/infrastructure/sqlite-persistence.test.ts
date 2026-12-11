import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import {
    Money,
    Order,
    OrderItem,
    OrderStatus,
    SqliteIdempotencyStore,
    SqliteOrderRepository
} from '../../src/index.js'

describe('SQLite Presistence', () => {
    it('saves and rehydrates an Order without emitting duplicate OrderCreated events', async () => {
        const db = new DatabaseSync(':memory:');
        const repo = new SqliteOrderRepository(db);
        const createdAt = new Date('2026-12-11T10:00:00Z');
        const updatedAt = new Date('2026-12-11T10:00:00Z');
        const order = Order.create({
            id: 'ord-1',
            customerId: 'cust-1',
            now: createdAt,
            items: [
                OrderItem.create({
                    sku: 'SKU-1',
                    name: 'Keyboard',
                    quantity: 2,
                    unitPrice: Money.of(5000, 'USD'),
                }),
            ],
        });

        order.confirm(updatedAt);
        await repo.save(order);

        const loaded = await repo.findById('ord-1');
        expect(loaded).toBeDefined();
        expect(loaded?.id).toBe('ord-1');
        expect(loaded?.customerId).toBe('cust-1');
        expect(loaded?.status).toBe(OrderStatus.CONFIRMED);
        expect(loaded?.total().equals(Money.of(10000, 'USD'))).toBe(true);
        expect(loaded?.createdAt).toEqual(createdAt);
        expect(loaded?.updatedAt).toEqual(updatedAt);
        expect(loaded?.pullDomainEvents()).toEqual([]);

        loaded?.markPaid(new Date('2026-12-11T10:10:00Z'));
        if(loaded) {
            await repo.save(loaded);
        }
        const reloaded = await repo.findById('ord-1');
        expect(reloaded?.status).toBe(OrderStatus.PAID);
    });

    it('returns undefined for an unknown order id', async () => {
        const db = new DatabaseSync(':memory:');
        const repo = new SqliteOrderRepository(db);
        expect(await repo.findById('missing')).toBeUndefined();
    });

    it('persists idempotency records across store instances', async () => {
        const db = new DatabaseSync(':memory:');
        const store1 = new SqliteIdempotencyStore(db);
        const store2 = new SqliteIdempotencyStore(db);

        await store1.set({
            key: 'req-1',
            requestHash: 'abc123',
            statusCode: 201,
            body: { id: 'ord-1', status: 'CONFIRMED' },
        });

        const found = await store2.get('req-1');
        expect(found).toEqual({
            key: 'req-1',
            requestHash: 'abc123',
            statusCode: 201,
            body: { id: 'ord-1', status: 'CONFIRMED' },
        });
    });
});