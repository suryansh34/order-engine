export type OrderStatus = 
    | 'PENDING'
    | 'CONFIRMED'
    | 'PAID'
    | 'FULFILLED'
    | 'SHIPPED'
    | 'CANCELLED';

export interface MoneyDto {
    amount: number;
    currency: string;
}

export interface OrderItemDto {
    sku: string;
    name: string;
    quantity: number;
    unitPrice: MoneyDto;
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

export interface CreateOrderRequest {
    customerId: string;
    items: OrderItemDto[];
}

export interface InventoryStockItem {
    sku: string;
    available: number;
}

export interface InventoryResponse {
    items: InventoryStockItem[];
    count: number;
}

export interface OrdersListResponse {
    orders: OrderDto[];
    count: number;
}

export interface StoreDomainEvent {
    eventId: string;
    orderId: string;
    type: object;
    payload: unknown;
    occuredAt: string;
}

export interface OrderEventsResponse {
    orderId: string;
    events: StoreDomainEvent[];
    count: number;
}

export interface HealthResponse {
    status: 'ok' | 'error';
    db?: 'up' | 'down' | 'skipped';
}

export interface ApiErrorBody {
    error: string;
    message: string;
}

