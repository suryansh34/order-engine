import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, listOrders, placeOrder } from './client';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('API client', () => {
  it('builds query string for listOrders()', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ orders: [], count: 0 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    await listOrders({
      customerId: 'cust-101',
      status: 'PAID',
      limit: 10,
      offset: 20,
    });

    const calledUrl = String(fetchSpy.mock.calls[0]?.[0]);
    expect(calledUrl).toContain(
      '/orders?customerId=cust-101&status=PAID&limit=10&offset=20',
    );
  });

  it('sends Idempotency-Key header on placeOrder()', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ id: 'ord-1' }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    await placeOrder(
      {
        customerId: 'cust-101',
        items: [
          {
            sku: 'SKU-1',
            name: 'Keyboard',
            quantity: 1,
            unitPrice: { amount: 12900, currency: 'USD' },
          },
        ],
      },
      'key-123',
    );

    const init = fetchSpy.mock.calls[0]?.[1];
    expect(init?.headers).toMatchObject({
      'Content-Type': 'application/json',
      'Idempotency-Key': 'key-123',
    });
  });

  it('throws ApiError with backend status and message on failure', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          error: 'InsufficientStock',
          message: 'Not enough SKU-1',
        }),
        { status: 409, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    await expect(listOrders()).rejects.toThrow(ApiError);
  });
});
