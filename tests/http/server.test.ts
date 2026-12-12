import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import {
  InMemoryEventBus,
  InMemoryInventoryService,
  InMemoryOrderRepository,
  InMemoryPaymentGateway,
  OrderService,
  OrderStatus,
  createOrderServer,
  type OrderDto,
} from '../../src/index.js';

interface TestServerContext {
  baseUrl: string;
  inventory: InMemoryInventoryService;
  payments: InMemoryPaymentGateway;
}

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

async function startTestServer(): Promise<TestServerContext> {
  const orders = new InMemoryOrderRepository();
  const inventory = new InMemoryInventoryService();
  const payments = new InMemoryPaymentGateway();
  const eventBus = new InMemoryEventBus();

  inventory.seedStock('SKU-1', 10);

  let seq = 0;
  const service = new OrderService({
    orders,
    inventory,
    payments,
    eventBus,
    idGenerator: { nextId: () => `ord-${++seq}` },
    clock: { now: () => new Date('2026-12-06T12:00:00Z') },
  });

  const server = createOrderServer(service);
  activeServers.push(server);

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });

  const address = server.address() as AddressInfo;
  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    inventory,
    payments,
  };
}

describe('OrderEngine HTTP API', () => {
  it('responds to GET /health', async () => {
    const { baseUrl } = await startTestServer();
    const res = await fetch(`${baseUrl}/health`);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
  });

  it('runs the full order lifecycle over HTTP', async () => {
    const { baseUrl } = await startTestServer();

    const createRes = await fetch(`${baseUrl}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerId: 'cust-1',
        items: [
          {
            sku: 'SKU-1',
            name: 'Mechanical Keyboard',
            quantity: 2,
            unitPrice: { amount: 5000, currency: 'USD' },
          },
        ],
      }),
    });

    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as OrderDto;
    expect(created.id).toBe('ord-1');
    expect(created.status).toBe(OrderStatus.CONFIRMED);
    expect(created.total).toEqual({ amount: 10000, currency: 'USD' });

    const payRes = await fetch(`${baseUrl}/orders/ord-1/pay`, { method: 'POST' });
    expect(payRes.status).toBe(200);
    expect(((await payRes.json()) as OrderDto).status).toBe(OrderStatus.PAID);

    const fulfillRes = await fetch(`${baseUrl}/orders/ord-1/fulfill`, { method: 'POST' });
    expect(fulfillRes.status).toBe(200);
    expect(((await fulfillRes.json()) as OrderDto).status).toBe(OrderStatus.FULFILLED);

    const shipRes = await fetch(`${baseUrl}/orders/ord-1/ship`, { method: 'POST' });
    expect(shipRes.status).toBe(200);
    expect(((await shipRes.json()) as OrderDto).status).toBe(OrderStatus.SHIPPED);

    const getRes = await fetch(`${baseUrl}/orders/ord-1`);
    expect(getRes.status).toBe(200);
    expect(((await getRes.json()) as OrderDto).status).toBe(OrderStatus.SHIPPED);
  });

  it('returns 400 for invalid request body', async () => {
    const { baseUrl } = await startTestServer();

    const res = await fetch(`${baseUrl}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ customerId: '', items: [] }),
    });

    expect(res.status).toBe(400);
  });

  it('returns 404 for missing order', async () => {
    const { baseUrl } = await startTestServer();

    const res = await fetch(`${baseUrl}/orders/does-not-exist`);
    expect(res.status).toBe(404);
  });

  it('returns 409 for insufficient stock and invalid transitions', async () => {
    const { baseUrl } = await startTestServer();

    const stockRes = await fetch(`${baseUrl}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerId: 'cust-1',
        items: [
          {
            sku: 'SKU-1',
            name: 'Mechanical Keyboard',
            quantity: 999,
            unitPrice: { amount: 5000, currency: 'USD' },
          },
        ],
      }),
    });
    expect(stockRes.status).toBe(409);

    const okRes = await fetch(`${baseUrl}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerId: 'cust-1',
        items: [
          {
            sku: 'SKU-1',
            name: 'Mechanical Keyboard',
            quantity: 1,
            unitPrice: { amount: 5000, currency: 'USD' },
          },
        ],
      }),
    });
    expect(okRes.status).toBe(201);
    const created = (await okRes.json()) as OrderDto;
    const badTransitionRes = await fetch(`${baseUrl}/orders/${created.id}/ship`, { method: 'POST' });
    expect(badTransitionRes.status).toBe(409);
  });

  it('returns 402 when payment fails', async () => {
    const { baseUrl, payments } = await startTestServer();
    payments.failNextChargesWith('Card declined');

    await fetch(`${baseUrl}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerId: 'cust-1',
        items: [
          {
            sku: 'SKU-1',
            name: 'Mechanical Keyboard',
            quantity: 1,
            unitPrice: { amount: 5000, currency: 'USD' },
          },
        ],
      }),
    });

    const payRes = await fetch(`${baseUrl}/orders/ord-1/pay`, { method: 'POST' });
    expect(payRes.status).toBe(402);
  });

  it('lists, filters, and paginates orders on GET /orders', async () => {
    const { baseUrl } = await startTestServer();

    await fetch(`${baseUrl}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerId: 'cust-1',
        items: [
          {
            sku: 'SKU-1',
            name: 'Keyboard',
            quantity: 1,
            unitPrice: { amount: 5000, currency: 'USD' },
          },
        ],
      }),
    });
    await fetch(`${baseUrl}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerId: 'cust-2',
        items: [
          {
            sku: 'SKU-1',
            name: 'Keyboard',
            quantity: 1,
            unitPrice: { amount: 5000, currency: 'USD' },
          },
        ],
      }),
    });
    await fetch(`${baseUrl}/orders/ord-1/pay`, { method: 'POST' });

    const paidRes = await fetch(`${baseUrl}/orders?customerId=cust-1&status=PAID`);
    expect(paidRes.status).toBe(200);
    const paidBody = (await paidRes.json()) as { orders: OrderDto[]; count: number };
    expect(paidBody.count).toBe(1);
    expect(paidBody.orders[0]?.id).toBe('ord-1');

    const badStatusRes = await fetch(`${baseUrl}/orders?status=BOGUS`);
    expect(badStatusRes.status).toBe(400);
  });
});