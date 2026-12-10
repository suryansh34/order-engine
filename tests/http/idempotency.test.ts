import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it} from 'vitest';
import {
    InMemoryEventBus,
    InMemoryIdempotencyStore,
    InMemoryInventoryService,
    InMemoryOrderRepository,
    InMemoryPaymentGateway,
    OrderService,
    createOrderServer,
    type OrderDto
} from '../../src/index.js'

const activeServers: Server[] = [];

afterEach(async () => {
    await Promise.all(
        activeServers.splice(0).map(
            (server) => 
                new Promise<void>((resolve, reject) => {
                    server.close((err) => (err ? reject(err) : resolve()))
                }),
        ),
    );
});

async function startTestServer() {
    const orders = new InMemoryOrderRepository();
    const inventory = new InMemoryInventoryService();
    const payments = new InMemoryPaymentGateway();
    const eventBus = new InMemoryEventBus();
    const idempotencyStore = new InMemoryIdempotencyStore();

    inventory.seedStock('SKU-1', 10);

    let seq = 0;
    const service = new OrderService({
        orders,
        inventory,
        payments,
        eventBus,
        idGenerator: { nextId: () => `ord-${++seq}` },
        clock: { now: () => new Date(`2026-12-10T12:00:00Z`)},
    });

    const server = createOrderServer(service, idempotencyStore);
    activeServers.push(server);

    await new Promise<void>((resolve)=> {
        server.listen(0, '127.0.0.1', () => resolve());
    });

    const address = server.address() as AddressInfo;
    return { baseUrl: `http://127.0.0.1:${address.port}`, inventory };
}

describe('HTTP Idempotency', () => {
    it('replays 201 and deducts stock only once when Idempotency-key and body match', async () => {
        const { baseUrl, inventory } = await startTestServer();
        const payload = JSON.stringify({
            customerId: 'cust-1',
            items: [
                {
                    sku: 'SKU-1',
                    name: 'Mechanical Keyboard',
                    quantity: 2,
                    unitPrice: { amount: 5000, currency: 'USD' },
                },
            ],
        });

        const first = await fetch(`${baseUrl}/orders`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Idempotency-Key': 'req-1',
            },
            body: payload,
        });
        expect(first.status).toBe(201);
        const firstOrder = (await first.json()) as OrderDto;

        const retry = await fetch(`${baseUrl}/orders`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Idempotency-Key': 'req-1',
            },
            body: payload,
        });
        expect(retry.status).toBe(201);
        const retryorder = (await retry.json()) as OrderDto;


        expect(retryorder.id).toBe(firstOrder.id);
        expect(inventory.getStock('SKU-1')).toBe(8);
    });

    it('returns 409 when reusing the same Idempotency-Key with a different body', async () => {
        const { baseUrl } = await startTestServer();

        const first = await fetch(`${baseUrl}/orders`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Idempotency-Key': 'req-2',
            },
            body: JSON.stringify({
                customerId: 'cust-1',
                items: [
                    {
                        sku: 'SKU-1',
                        name: 'Mechanical Keyboard',
                        quantity: 1,
                        unitPrice: { amount: 5000, currency: 'USD'}
                    },
                ],
            }),
        });
        expect (first.status).toBe(201);

        const conflict = await fetch(`${baseUrl}/orders`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Idempotency-Key': 'req-2',
            },
            body: JSON.stringify({
                customerId: 'cust-1',
                items: [
                    {
                        sku: 'SKU-1',
                        name: 'Mechanical Keyboard',

                        quantity: 2,
                        unitPrice: { amount: 5000, currency: 'USD' }
                    },
                ],
            }),
        });
        expect(conflict.status).toBe(409);
    });
});