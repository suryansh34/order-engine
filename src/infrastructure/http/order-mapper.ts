// Converts the order entity to a claen JSON response DTO

import type { OrderStatus } from "../../domain/order-status.js";
import type { Order } from "../../domain/order.js";

export interface MoneyDto {
    amount: number;
    currency: string;
}

export interface OrderItemDto {
    sku: string;
    name: string;
    quantity: number;
    unitPrice: MoneyDto;
    lineTotal: MoneyDto;
}
export interface OrderDto {
  id: string;
  customerId: string;
  status: OrderStatus;
  items: OrderItemDto[];
  total: MoneyDto;
  createdAt: string;
  updatedAt: string;
}

export function toOrderDto(order: Order): OrderDto {
    const total = order.total();
    return {
        id: order.id,
        customerId: order.customerId,
        status: order.status,
        items: order.items.map((item)=>{
            const lineTotal = item.lineTotal();
            return {
                sku: item.sku,
                name: item.name,
                quantity: item.quantity,
                unitPrice: {
                    amount: item.unitPrice.amount,
                    currency: item.unitPrice.currency,
                },
                lineTotal: {
                    amount: lineTotal.amount,
                    currency: lineTotal.currency,
                },
            };
        }),
        total: {
            amount: total.amount,
            currency: total.currency,
        },
        createdAt: order.createdAt.toISOString(),
        updatedAt: order.updatedAt.toISOString(),
    };
}