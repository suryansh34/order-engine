import { describe, expect, it } from 'vitest';
import { OrderStatus, engineInfo } from '../src/index.js';

describe('OrderEngine Day 1 smoke test', () => {
  it('returns engine metadata', () => {
    expect(engineInfo()).toEqual({
      name: 'OrderEngine',
      version: '0.1.0',
    });
  });

  it('exposes core order lifecycle statuses', () => {
    expect(Object.values(OrderStatus)).toEqual([
      'PENDING',
      'CONFIRMED',
      'PAID',
      'FULFILLED',
      'SHIPPED',
      'CANCELLED',
    ]);
  });
});
