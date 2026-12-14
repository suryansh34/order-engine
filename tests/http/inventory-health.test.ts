import type {Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it} from 'vitest';
import {
    InMemoryEventBus,
    InMemoryInventoryService,
    InMemoryOrderRepository,
    InMemoryPaymentGateway,
    OrderService,
    createOrderServer,
    loadConfig
} from '../../src/index.js'

const activeServers: Server[] = [];

afterEach(async () => {
    await Promise.all(
        activeServers.splice(0).map(
            (server) =>
                new Promise<void>((resolve, reject) => {
                server.close((err) => (err ? reject(err) : resolve()));
            }),
        ),
    );
});

async function startServer(healthCheck?: () => boolean): Promise<string> {
    const orders = new InMemoryOrderRepository();
    const inventory = new InMemoryInventoryService();
    const payments = new InMemoryPaymentGateway();
    const eventBus = new InMemoryEventBus();

    inventory.seedStock('SKU-2', 25);
    inventory.seedStock('SKU-1', 10);

    let seq = 0;
    const service = new OrderService({
        orders,
        inventory,
        payments,
        eventBus,
        idGenerator: { nextId: () => `ord-${++seq}` },
        clock: { now: () => new Date('2026-12-14T12:00:00Z')},
    });

    const server = createOrderServer(service, undefined, { healthCheck });
    activeServers.push(server);

    await new Promise<void>((resolve) => {
        server.listen(0, '127.0.0.1', () => resolve());
    });

    const address = server.address() as AddressInfo;
    return `http://127.0.0.1:${address.port}`;
}

describe('GET /inventory and GET /health', () => {
    it('returns sorted inventory stock and updates after placing an order', async () => {
        const baseUrl = await startServer( ()=> true );

        const beforeRes = await fetch(`${baseUrl}/inventory`);
        expect(beforeRes.status).toBe(200);
        const beforeBody = (await beforeRes.json()) as {
            items: Array<{ sku: string; available: number }>;
            count: number;
        };
        expect(beforeBody).toEqual({
            items: [
                { sku: 'SKU-1', available: 10 },
                { sku: 'SKU-2', available:25 },
            ],
            count: 2,
        });

        await fetch(`${baseUrl}/orders`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                customerId: 'cust-1',
                items: [
                    { sku: 'SKU-1', name: 'Widget', quantity: 3, unitPrice: { amount: 1000, currency: 'USD' }},
                ],
            }),
        });

        const afterRes = await fetch(`${baseUrl}/inventory`);
        const afterBody = (await afterRes.json()) as {
            items: Array<{ sku: string; available: number }>;
            count: number;
        };
        expect(afterBody.items[0]).toEqual({ sku: 'SKU-1', available: 7 });
    });

    it('returns 200 when healthCheck passes and 503 when it fails', async () => {
        const healthyUrl = await startServer(()=> true);
        const okRes = await fetch(`${healthyUrl}/health`);
        expect(okRes.status).toBe(200);
        expect(await okRes.json()).toEqual({ status: 'ok', db: 'up' });

        const brokenUrl = await startServer(() => false);
        const failRes = await fetch(`${brokenUrl}/health`);
        expect(failRes.status).toBe(503);
        expect(await failRes.json()).toEqual({ status: 'error', db: 'down' });
    });

    it('loads default config and rejects invalid PORT', () => {
        expect(loadConfig({})).toEqual({
            port: 3000,
            dbPath: './data/order-engine.db',
            corsOrigin: '*',
        });

        expect(() => loadConfig({ PORT: '99999' })).toThrow(RangeError);
    });
});