import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import {
    InMemoryEventBus,
    InMemoryPaymentGateway,
    Money,
    OrderNotFoundError,
    OrderService,
    SqliteEventAuditStore,
    SqliteInventoryService,
    SqliteOrderRepository,
} from '../../src/index.js';

describe('SqliteEventAuditStore', () => {
    it('persists domain events in order, ignores duplicates, and serves getOrderEvents()', async () => {
        const db = new DatabaseSync(':memory:');
        const orders = new SqliteOrderRepository(db);
        const inventory = new SqliteInventoryService(db);
        const payments = new InMemoryPaymentGateway();
        const eventBus = new InMemoryEventBus();
        const eventAudit = new SqliteEventAuditStore(db);

        for(const type of [
            'OrderCreated',
            'OrderConfirmed',
            'OrderPaid',
            'OrderFulfilled',
            'OrderShipped',
            'OrderCancelled',
        ] as const) {
            eventBus.subscribe(type, async (e) => {
                await eventAudit.record(e);
            });
        }

        inventory.seedStock('SKU-1', 5);

        let seq = 0;
        const service = new OrderService({
            orders,
            inventory,
            payments,
            eventBus,
            eventAudit,
            idGenerator: { nextId: () => `ord-${++seq}`},
            clock: {now: () => new Date(`2026-12-13T10:00:00Z`)},
        });

        await service.placeOrder({
            customerId: 'cust-1',
            items: [{sku: 'SKU-1', name: 'Keyboard', quantity: 1, unitPrice: Money.of(5000, 'USD') }],
        });
        await service.payOrder('ord-1');

        // recording the same eventId again should be ignored safely
        const firstPublished = eventBus.publishedEvents[0];
        if(firstPublished) {
            await eventAudit.record(firstPublished);
        }

     const events = await service.getOrderEvent('ord-1');
        expect(events.map((e) => e.type)).toEqual(['OrderCreated','OrderConfirmed', 'OrderPaid']);
        
        await expect(service.getOrderEvent('missing-id')).rejects.toThrow(OrderNotFoundError);
    });
});
