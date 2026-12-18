import type { OrderStatus } from '../domain/order-status.js'
import type { Money } from "../domain/money.js";
import type { OrderDomainEvent, OrderEventType } from "../domain/order-events.js";
import type { OrderItem } from "../domain/order-item.js";
import type { Order } from "../domain/order.js";

export interface OrderListFilter {
    customerId?: string;
    status?: OrderStatus;
    limit?: number;
    offset?: number;
}

export interface OrderRepository {
    save(order: Order): Promise<void>;
    findById(id: string): Promise<Order | undefined>;
    findAll(filter?: OrderListFilter): Promise<Order[]>;
}
export interface OrderRepository {
    save(order: Order): Promise<void>;
    findById(id: string): Promise<Order | undefined>;
}

export interface InventoryStockItem {
    sku: string;
    available: number;
}
export interface InventoryService {
    reserve(orderId: string, items: readonly OrderItem[]): Promise<void>;
    release(orderId: string, items: readonly OrderItem[]): Promise<void>;
    // listStock()
    listStock(): Promise<InventoryStockItem[]>
    // restock
    restock(sku: string, quantity: number): Promise<InventoryStockItem>;
}

export interface PaymentGateway {
    charge(orderId: string, amount: Money): Promise<void>;
    refund(orderId: string, amount: Money): Promise<void>;
}

// Import OrderDomainEvent at the top and add EventBus:
export interface EventBus {
    publish(events: readonly OrderDomainEvent[]): Promise<void>;
}

export interface IdGenerator {
    nextId(): string;
}

export interface IdempotencyRecord {
    key: string;
    requestHash: string;
    statusCode: number;
    body: unknown;
}

export interface IdempotencyStore {
    get(key: string): Promise<IdempotencyRecord | undefined>;
    set(record: IdempotencyRecord): Promise<void>;
}

export interface Clock {
    now(): Date;
}

export interface StoredDomainEvent  {
    eventId: string;
    orderId: string;
    type: OrderEventType;
    payload: unknown;
    occurredAt: string;
}

export interface EventAuditStore {
    record(event: OrderDomainEvent): Promise<void>;
    findByOrderId(orderId: string): Promise<StoredDomainEvent[]>;
}