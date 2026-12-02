import { describe, expect, it } from 'vitest'
import {
    InvalidOrderTransitionError,
    Money,
    Order,
    OrderItem,
    OrderStatus,
} from '../../src/index.js';

function makeSampleOrder(now = new Date('2026-12-02T10:00:00Z')): Order {
    return Order.create({
        id: 'ord-1',
        customerId: 'cust-1',
        now,
        items: [
            OrderItem.create({
                sku: 'SKU-1',
                name: 'Mechanical Keyboard',
                quantity: 2,
                unitPrice: Money.of(5000, 'USD'),
            }),
            OrderItem.create({
                sku: 'SKU-2',
                name: 'USb-C Cable',
                quantity: 1,
                unitPrice: Money.of(1500, 'USD'),
            }),
        ]
    });
}

describe('Order domain', ()=> {
    it('creates an order in PENDING state and calculates total', ()=> {
        const order = makeSampleOrder();
        expect(order.status).toBe(OrderStatus.PENDING);
        expect(order.total().equals(Money.of(11500, 'USD'))).toBe(true);
    });

    it('rejects an empty order', () => {
        expect(()=> 
            Order.create({
            id: 'ord-empty',
            customerId: 'cust-1',
            items: [],
        }),
        ).toThrow('Order must contain at least one item');
    });

    it ('rejects mixed currencies in an order', () => {
        expect(()=> 
        Order.create({
            id:'ord-mixed',
            customerId: 'cust-1',
            items: [
                OrderItem.create({
                    sku: 'SKU-1',
                    name: 'Item A',
                    quantity: 1,
                    unitPrice: Money.of(1000, 'USD'),
                }),
                OrderItem.create({
                    sku: 'SKU-2',
                    name: 'Item B',
                    quantity: 1,
                    unitPrice: Money.of(1000, 'EUR'),
                }),
            ],
        }),
    ).toThrow('All order items must be the same currency');
});
    it('transitions through the full happy path', () => {
    const order = makeSampleOrder();
    const t2 = new Date('2026-12-02T10:05:00Z');

    order.confirm(t2);
    expect(order.status).toBe(OrderStatus.CONFIRMED);
    expect(order.updatedAt).toEqual(t2);

    order.markPaid();
    expect(order.status).toBe(OrderStatus.PAID);

    order.fulfill();
    expect(order.status).toBe(OrderStatus.FULFILLED);

    order.ship();
    expect(order.status).toBe(OrderStatus.SHIPPED);
});

it('throws InvalidOrderTransitionError on disallowed transitions', () => {
    const order = makeSampleOrder();
    expect(() => order.ship()).toThrow(InvalidOrderTransitionError);

    order.cancel();
    expect(order.status).toBe(OrderStatus.CANCELLED);
    expect(() => order.confirm()).toThrow(InvalidOrderTransitionError);
  });
});