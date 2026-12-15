import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import {
  InMemoryEventBus,
  InMemoryInventoryService,
  InMemoryOrderRepository,
  InMemoryPaymentGateway,
  OrderService,
  createOrderServer,
} from '../../src/index.js';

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

async function startDocsServer(): Promise<string> {
  const service = new OrderService({
    orders: new InMemoryOrderRepository(),
    inventory: new InMemoryInventoryService(),
    payments: new InMemoryPaymentGateway(),
    eventBus: new InMemoryEventBus(),
    idGenerator: { nextId: () => 'ord-1' },
    clock: { now: () => new Date('2026-12-15T00:00:00Z') },
  });

  const server = createOrderServer(service);
  activeServers.push(server);

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });

  const address = server.address() as AddressInfo;
  return `http://127.0.0.1:${address.port}`;
}

describe('API Docs endpoints', () => {
  it('serves the OpenAPI 3.0.3 spec on GET /openapi.json', async () => {
    const baseUrl = await startDocsServer();

    const res = await fetch(`${baseUrl}/openapi.json`);
    expect(res.status).toBe(200);

    const spec = (await res.json()) as {
      openapi: string;
      paths: Record<string, unknown>;
    };

    expect(spec.openapi).toBe('3.0.3');
    expect(Object.keys(spec.paths)).toEqual(
      expect.arrayContaining([
        '/health',
        '/inventory',
        '/orders',
        '/orders/{id}',
        '/orders/{id}/events',
      ]),
    );
  });

  it('serves Swagger UI HTML on GET /docs', async () => {
    const baseUrl = await startDocsServer();

    const res = await fetch(`${baseUrl}/docs`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/html');

    const html = await res.text();
    expect(html).toContain('SwaggerUIBundle');
    expect(html).toContain('/openapi.json');
  });
});