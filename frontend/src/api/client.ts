import type {
    ApiErrorBody,
    HealthResponse,
    InventoryResponse,
    InventoryStockItem,
    OrderDto,
    OrderStatus,
    OrdersListResponse,
    OrderEventsResponse,
    CreateOrderRequest,
} from '../types/order';

export const API_BASE_URL = 
    (import.meta.env.VITE_API_URL as string | undefined)?.trim() || 'http://localhost:3000';

export class ApiError extends Error {
    readonly statusCode: number;
    readonly errorCode: string;

    constructor(statusCode: number, errorCode: string, message: string) {
        super(message);
        this.name ='ApiError';
        this.statusCode = statusCode;
        this.errorCode = errorCode;
    }
}

export async function apiRequest<T> (
    path: string,
    init?: RequestInit,
): Promise<T> {
    const response = await fetch(`${API_BASE_URL}${path}`, {
        ...init,
        headers: {
            'Content-Type': 'application/json',
            ...init?.headers,
        },
    });

    if(!response.ok) {
        let errorCode = 'HttpError';
        let message = `Request failed with status ${response.status}`;

        try {
            const body = (await response.json()) as Partial<ApiErrorBody>;
            if(body.error) errorCode = body.error;
            if(body.message) message = body.message;
        } catch {
            // ignore non-JOSN error body
        }

        throw new ApiError(response.status, errorCode, message);
    }

    return (await response.json()) as T;
}

export function getHealth(): Promise<HealthResponse> {
    return apiRequest<HealthResponse>('/status');
}

export function getInventory(): Promise<InventoryResponse> {
    return apiRequest<InventoryResponse>('/inventory');
}

// placeOrder() 

export function placeOrder (
    input: CreateOrderRequest,
    idempotencyKey?: string,
): Promise<OrderDto> {
    return apiRequest<OrderDto>('/orders', {
        method: 'POST',
        headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey }: undefined,
        body: JSON.stringify(input),
    });
}

// listOrder

export interface ListOrdersParams {
  customerId?: string;
  status?: OrderStatus;
  limit?: number;
  offset?: number;
}

export function listOrders(
  params: ListOrdersParams = {},
): Promise<OrdersListResponse> {
  const query = new URLSearchParams();

  if (params.customerId?.trim()) {
    query.set('customerId', params.customerId.trim());
  }
  if (params.status) {
    query.set('status', params.status);
  }
  if (typeof params.limit === 'number') {
    query.set('limit', String(params.limit));
  }
  if (typeof params.offset === 'number') {
    query.set('offset', String(params.offset));
  }

  const qs = query.toString();
  return apiRequest<OrdersListResponse>(`/orders${qs ? `?${qs}` : ''}`);
}

export type OrderAction = 'pay' | 'fulfill' | 'ship' | 'cancel';

export function getOrder(orderId: string): Promise<OrderDto> {
  return apiRequest<OrderDto>(`/orders/${encodeURIComponent(orderId)}`);
}

export function getOrderEvents(orderId: string): Promise<OrderEventsResponse> {
  return apiRequest<OrderEventsResponse>(
    `/orders/${encodeURIComponent(orderId)}/events`,
  );
}

export function runOrderAction(
  orderId: string,
  action: OrderAction,
): Promise<OrderDto> {
  return apiRequest<OrderDto>(
    `/orders/${encodeURIComponent(orderId)}/${action}`,
    { method: 'POST' },
  );
}

export function restockInventory(
  sku: string,
  quantity: number,
): Promise<InventoryStockItem> {
  return apiRequest<InventoryStockItem>('/inventory/restock', {
    method: 'POST',
    body: JSON.stringify({ sku, quantity }),
  });
}

