import { describe, expect, it } from 'vitest';
import type { OrderItemDto } from '../types/order';
import {
  calculateCartSubtotal,
  calculateCartTotalUnits,
  updateCartQuantity,
} from './cart';

const sampleCart: OrderItemDto[] = [
  {
    sku: 'SKU-1',
    name: 'Keyboard',
    quantity: 2,
    unitPrice: { amount: 12900, currency: 'USD' },
  },
  {
    sku: 'SKU-2',
    name: 'Mouse',
    quantity: 1,
    unitPrice: { amount: 7900, currency: 'USD' },
  },
];

describe('cart utils', () => {
  it('computes total units and subtotal in cents', () => {
    expect(calculateCartTotalUnits(sampleCart)).toBe(3);
    expect(calculateCartSubtotal(sampleCart)).toBe(33700);
  });

  it('caps quantity at available stock', () => {
    const updated = updateCartQuantity(sampleCart, 'SKU-1', 5, 3);
    expect(updated[0]?.quantity).toBe(3);
  });

  it('removes item when quantity drops to 0', () => {
    const updated = updateCartQuantity(sampleCart, 'SKU-2', -1, 10);
    expect(updated).toHaveLength(1);
    expect(updated[0]?.sku).toBe('SKU-1');
  });
});
