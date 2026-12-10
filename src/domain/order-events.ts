/*
Create src/domain/order-events.ts

A discriminated union gives TypeScript full type-narrowing whenever a subscriber handles a specific event type:

*/

import type { Money } from './money.js'
import type { OrderStatus } from './order-status.js'

export interface OrderCreatedEvent {
    type: 'OrderCreated';
    orderId: string;
    customerId: string
    total: Money;
    occurredAt: Date;
    eventId: string;
}

export interface OrderConfirmedEvent {
    type: 'OrderConfirmed';
    orderId: string;
    occurredAt: Date;
    eventId: string;
}

export interface OrderPaidEvent {
    type: 'OrderPaid';
    orderId: string;
    amount: Money;
    occurredAt: Date;
    eventId: string;
}

export interface OrderFulfilledEvent {
    type: 'OrderFulfilled';
    orderId: string;
    occurredAt: Date;
    eventId: string;
}

export interface OrderShippedEvent {
    type: 'OrderShipped';
    orderId: string;
    occurredAt: Date;
    eventId: string;
}

export interface OrderCancelledEvent {
    type: 'OrderCancelled';
    orderId: string;
    previousStatus: OrderStatus;
    occurredAt: Date;
    eventId: string;
}

export type OrderDomainEvent = 
    | OrderCreatedEvent
    | OrderConfirmedEvent
    | OrderPaidEvent
    | OrderFulfilledEvent
    | OrderShippedEvent
    | OrderCancelledEvent;

export type OrderEventType = OrderDomainEvent['type'];