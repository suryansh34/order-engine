import type { OrderItemDto } from '../types/order';

export function calculateCartTotalUnits(cart: readonly OrderItemDto[]): number {
  return cart.reduce((sum, item) => sum + item.quantity, 0);
}

export function calculateCartSubtotal(cart: readonly OrderItemDto[]): number {
  return cart.reduce(
    (sum, item) => sum + item.unitPrice.amount * item.quantity,
    0,
  );
}

export function updateCartQuantity(
  cart: readonly OrderItemDto[],
  sku: string,
  delta: number,
  maxAvailable: number,
): OrderItemDto[] {
  return cart
    .map((item) => {
      if (item.sku !== sku) return item;
      const nextQty = Math.min(item.quantity + delta, maxAvailable);
      return { ...item, quantity: nextQty };
    })
    .filter((item) => item.quantity > 0);
}
