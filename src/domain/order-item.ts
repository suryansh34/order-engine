import {Money} from './money.js'

export interface OrderItemInput {
    sku: string,
    name: string,
    quantity: number,
    unitPrice: Money;
}

export class OrderItem {
    readonly sku: string;
    readonly name: string;
    readonly quantity: number;
    readonly unitPrice: Money;

     private constructor(sku: string, name: string, quantity: number, unitPrice: Money) {
    this.sku = sku;
    this.name = name;
    this.quantity = quantity;
    this.unitPrice = unitPrice;
  }

  static create(input: OrderItemInput): OrderItem {
    const sku = input.sku.trim();
    const name = input.name.trim();
    if (sku.length === 0) {
      throw new Error('OrderItem sku must not be empty');
    }
    if (name.length === 0) {
      throw new Error('OrderItem name must not be empty');
    }
    if (!Number.isInteger(input.quantity) || input.quantity < 1) {
      throw new RangeError(`OrderItem quantity must be an integer >= 1, got ${input.quantity}`);
    }
    return new OrderItem(sku, name, input.quantity, input.unitPrice);
  }

    lineTotal(): Money {
        return this.unitPrice.multiply(this.quantity)
    }
}