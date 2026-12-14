export { Money } from './domain/money.js';
export {OrderItem, type OrderItemInput } from './domain/order-item.js'
export {OrderStatus} from './domain/order-status.js'; 
export { InvalidOrderTransitionError, canTransition } from './domain/order-transitions.js'
export {Order,type CreateOrderInput, type RehydrateOrderInput } from './domain/order.js'
export type {IdempotencyRecord, IdempotencyStore, InventoryStockItem} from './application/ports.js'
export { InMemoryIdempotencyStore } from './infrastructure/in-memory/in-memory-idempotency-store.js'
export { SqliteOrderRepository } from './infrastructure/sqlite/sqlite-order-repository.js';
export { SqliteIdempotencyStore } from './infrastructure/sqlite/sqlite-idempotency-store.js';

// Add exports for order-events.js, EventBus, and InMemoryEventBus:
export type {
  OrderCancelledEvent,
  OrderConfirmedEvent,
  OrderCreatedEvent,
  OrderDomainEvent,
  OrderEventType,
  OrderFulfilledEvent,
  OrderPaidEvent,
  OrderShippedEvent,
} from './domain/order-events.js'

export type {EventBus} from './application/ports.js'
export { InMemoryEventBus} from './infrastructure/in-memory/in-memory-event-bus.js'

export { 
  InsufficientStockError,
  OrderNotFoundError,
  PaymentFailedError,
} from './application/error.js'

export type {
  Clock,
  IdGenerator,
  InventoryService,
  OrderRepository,
  PaymentGateway,
} from './application/ports.js';

export { OrderService, type OrderServiceDeps, type PlaceOrderInput } from './application/order-service.js';

export { InMemoryInventoryService } from './infrastructure/in-memory/in-memory-inventory-service.js';
export { InMemoryOrderRepository } from './infrastructure/in-memory/in-memory-order-repository.js';
export {
  InMemoryPaymentGateway,
  type PaymentRecord,
} from './infrastructure/in-memory/in-memory-payment-gateway.js';
export interface EngineInfo {
  name: string;
  version: string;
}

export function engineInfo(): EngineInfo {
  return {
    name: 'OrderEngine',
    version: '0.1.0',
  };
}

export { createOrderServer} from './infrastructure/http/create-server.js';
export { HttpValidationError, mapErrorToHttp, type HttpErrorResponse } from './infrastructure/http/error-handler.js';
export {
  toOrderDto,
  type MoneyDto,
  type OrderDto,
  type OrderItemDto,
} from './infrastructure/http/order-mapper.js';

export type { OrderListFilter } from './application/ports.js';
export { SqliteInventoryService } from './infrastructure/sqlite/sqlite-inventory-service.js';

// exports and tests
export type { EventAuditStore, StoredDomainEvent } from './application/ports.js'
export { SqliteEventAuditStore } from'./infrastructure/sqlite/sqlite-event-audit-store.js';

// loadConfig and AppConfig
export { loadConfig, type AppConfig } from './config.js';