import { describe, expect, it } from 'vitest';
import {
  InMemoryEventBus,
  InMemoryInventoryService,
  InMemoryOrderRepository,
  InMemoryPaymentGateway,
  InsufficientStockError,
  Money,
  OrderNotFoundError,
  OrderService,
  OrderStatus,
  PaymentFailedError,
  type Clock,
  type IdGenerator,
} from '../../src/index.js';

function createTestHarness() {
  const orders = new InMemoryOrderRepository();
  const inventory = new InMemoryInventoryService();
  const payments = new InMemoryPaymentGateway();
  const eventBus = new InMemoryEventBus();

  let seq = 0;
  const idGenerator: IdGenerator = {
    nextId: () => `ord-${++seq}`,
  };

  let currentTime = new Date('2026-12-03T10:00:00Z');
  const clock: Clock = {
    now: () => currentTime,
  };

  const service = new OrderService({
    orders,
    inventory,
    payments,
    eventBus,
    idGenerator,
    clock,
  });

  return {
    service,
    orders,
    inventory,
    payments,
    eventBus,
    advanceTime: (date: Date) => {
      currentTime = date;
    },
  };
}

describe('OrderService', () => {
  it('completes the full order lifecycle and deducts stock', async () => {
    const { service, inventory, payments, advanceTime } = createTestHarness();
    inventory.seedStock('SKU-1', 5);
    inventory.seedStock('SKU-2', 3);

    const placed = await service.placeOrder({
      customerId: 'cust-1',
      items: [
        { sku: 'SKU-1', name: 'Keyboard', quantity: 2, unitPrice: Money.of(5000, 'USD') },
        { sku: 'SKU-2', name: 'Mouse', quantity: 1, unitPrice: Money.of(2500, 'USD') },
      ],
    });

    expect(placed.id).toBe('ord-1');
    expect(placed.status).toBe(OrderStatus.CONFIRMED);
    expect(inventory.getStock('SKU-1')).toBe(3);
    expect(inventory.getStock('SKU-2')).toBe(2);

    advanceTime(new Date('2026-12-03T10:05:00Z'));
    const paid = await service.payOrder('ord-1');
    expect(paid.status).toBe(OrderStatus.PAID);
    expect(payments.charges).toHaveLength(1);
    expect(payments.charges[0]?.amount.equals(Money.of(12500, 'USD'))).toBe(true);

    const fulfilled = await service.fulfillOrder('ord-1');
    expect(fulfilled.status).toBe(OrderStatus.FULFILLED);

    const shipped = await service.shipOrder('ord-1');
    expect(shipped.status).toBe(OrderStatus.SHIPPED);
  });

  it('rejects order when stock is insufficient without partial deductions', async () => {
    const { service, inventory } = createTestHarness();
    inventory.seedStock('SKU-1', 5);
    inventory.seedStock('SKU-2', 0);

    await expect(
      service.placeOrder({
        customerId: 'cust-1',
        items: [
          { sku: 'SKU-1', name: 'Keyboard', quantity: 2, unitPrice: Money.of(5000, 'USD') },
          { sku: 'SKU-2', name: 'Mouse', quantity: 1, unitPrice: Money.of(2500, 'USD') },
        ],
      }),
    ).rejects.toThrow(InsufficientStockError);

    expect(inventory.getStock('SKU-1')).toBe(5);
    expect(inventory.getStock('SKU-2')).toBe(0);
  });

  it('keeps order in CONFIRMED if payment fails', async () => {
    const { service, inventory, payments } = createTestHarness();
    inventory.seedStock('SKU-1', 2);
    payments.failNextChargesWith('Card declined');

    await service.placeOrder({
      customerId: 'cust-1',
      items: [{ sku: 'SKU-1', name: 'Keyboard', quantity: 1, unitPrice: Money.of(5000, 'USD') }],
    });

    await expect(service.payOrder('ord-1')).rejects.toThrow(PaymentFailedError);

    const fetched = await service.getOrder('ord-1');
    expect(fetched.status).toBe(OrderStatus.CONFIRMED);
    expect(payments.charges).toHaveLength(0);
  });

  it('releases stock without refund when cancelling an unpaid order', async () => {
    const { service, inventory, payments } = createTestHarness();
    inventory.seedStock('SKU-1', 4);

    await service.placeOrder({
      customerId: 'cust-1',
      items: [{ sku: 'SKU-1', name: 'Keyboard', quantity: 2, unitPrice: Money.of(5000, 'USD') }],
    });
    expect(inventory.getStock('SKU-1')).toBe(2);

    const cancelled = await service.cancelOrder('ord-1');
    expect(cancelled.status).toBe(OrderStatus.CANCELLED);
    expect(inventory.getStock('SKU-1')).toBe(4);
    expect(payments.refunds).toHaveLength(0);
  });

  it('releases stock and issues refund when cancelling a paid order', async () => {
    const { service, inventory, payments } = createTestHarness();
    inventory.seedStock('SKU-1', 4);

    await service.placeOrder({
      customerId: 'cust-1',
      items: [{ sku: 'SKU-1', name: 'Keyboard', quantity: 2, unitPrice: Money.of(5000, 'USD') }],
    });
    await service.payOrder('ord-1');

    const cancelled = await service.cancelOrder('ord-1');
    expect(cancelled.status).toBe(OrderStatus.CANCELLED);
    expect(inventory.getStock('SKU-1')).toBe(4);
    expect(payments.refunds).toHaveLength(1);
    expect(payments.refunds[0]?.amount.equals(Money.of(10000, 'USD'))).toBe(true);
  });

  it('publishes domain events in order and not on failure', async () => {
    const { service, inventory, payments, eventBus } = createTestHarness();
    inventory.seedStock('SKU-1', 2);

    await service.placeOrder({
      customerId: 'cust-1',
      items: [{ sku: 'SKU-1', name: 'Keyboard', quantity: 1, unitPrice: Money.of(5000, 'USD') }],
    });

    payments.failNextChargesWith('Card declined');
    await expect(service.payOrder('ord-1')).rejects.toThrow(PaymentFailedError);

    expect(eventBus.publishedEvents.map((e) => e.type)).toEqual([
      'OrderCreated',
      'OrderConfirmed',
    ]);
  });

  it('throws OrderNotFoundError for unknown order id', async () => {
    const { service } = createTestHarness();
    await expect(service.getOrder('missing-id')).rejects.toThrow(OrderNotFoundError);
  });
});