/* 

GET /orders/:id -> 200
POST pay, fulfill, ship, cancel -> 200

!createServer wraps void handleRequest(...) so ESLint's no-misused-promises rule stays happy.

!parsePlaceOrderBody validates the raw JSON payload before it ever touches your domain layer, throwing HttpValidationError (400) for bad input.
 */
import { OPENAPI_SPEC } from './openapi.js';
// SWAGGER_HTML for Backend UI
const SWAGGER_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>OrderEngine API Docs </title>
    <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css" />
  </head>
  <body>
    <div id="swagger-ui"></div>
    <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
    <script>
      SwaggerUIBundle({ url: '/openapi.json', dom_id: '#swagger-ui' });
    </script>
  </body>
</html>`;


import type { IdempotencyStore, OrderListFilter } from '../../application/ports.js';
import { OrderStatus } from '../../domain/order-status.js';
import { createServer, ServerResponse, type IncomingMessage, type Server } from 'node:http';
import type { OrderService, PlaceOrderInput } from '../../application/order-service.js';
import { Money } from '../../domain/money.js';
import type { OrderItemInput } from '../../domain/order-item.js';
import { HttpValidationError, mapErrorToHttp } from './error-handler.js';
import { toOrderDto } from './order-mapper.js';
import { createHash } from 'node:crypto';

function getIdempotencyKey(req: IncomingMessage): string | undefined {
  const raw = req.headers['idempotency-key'];
  if (typeof raw === 'string' && raw.trim().length > 0) {
    return raw.trim();
  }
  return undefined;
}

function hashRequest(method: string, path: string, rawBody: string): string {
  return createHash('sha256').update(`${method}:${path}:${rawBody}`).digest('hex');
}

// CreateOrderServerOptions adding GET /inventory, corsOrigin and healthCheck.

export interface CreateOrderServerOptions {
  corsOrigin?: string | undefined;
  healthCheck?: (()=> boolean) | undefined;
}

export function createOrderServer(
  orderService: OrderService,
  idempotencyStore?: IdempotencyStore,
  options?: CreateOrderServerOptions
): Server {
  return createServer((req, res) => {
    void handleRequest(orderService, idempotencyStore, req, res, options);
  });
}

async function handleRequest(
  orderService: OrderService,
  idempotencyStore: IdempotencyStore | undefined,
  req: IncomingMessage,
  res: ServerResponse,
  options?: CreateOrderServerOptions
): Promise<void> {
  try {
    const method = req.method ?? 'GET';
    const url = new URL(req.url ?? '/', 'http://localhost');
    const path = url.pathname;

    res.setHeader('Access-Control-Allow-Origin', options?.corsOrigin ?? '*');
    res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Idempotency-Key');

    if(method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    if(method === 'GET' && path === '/' ){
      sendJson(res, 200, {
        service: 'OrderEngine',
        version: '0.1.0',
        docs: '/docs',
        openapi: '/openapi.json',
        health: '/health',
      });
      return;
    }


    if (method === 'GET' && (path === '/health' || path === '/status')) {
      if(options?.healthCheck) {
        try {
          const healthy = options.healthCheck();
          if(!healthy) {
            sendJson(res, 503, { status: 'error', db: 'down' });
            return;
          }
        } catch {
          sendJson(res, 503, { status: 'error', db: 'down' });
          return;          
        }
      }

      sendJson(res, 200, options?.healthCheck ? { status: 'ok' , db: 'up' } : { status: 'ok'});
      return;
    }

    if(method === 'GET' && path === '/inventory') {
      const items = await orderService.listInventory();
      sendJson(res, 200, { items, count: items.length });
      return;
    }
    
        if (method === 'POST' && path === '/inventory/restock') {
      const { parsed } = await readJsonBody(req);
      const { sku, quantity } = parseRestockBody(parsed);
      const updated = await orderService.restockInventory(sku, quantity);
      sendJson(res, 200, updated);
      return;
    }


    if(method === 'GET' && path === '/openapi.json' ){
      sendJson(res, 200, OPENAPI_SPEC);
      return;
    }

    if(method === 'GET' && path === '/docs' ){
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(SWAGGER_HTML);
      return;
    }

    if (method === 'GET' && path === '/orders') {
      const filter = parseListOrdersQuery(url.searchParams);
      const orders = await orderService.listOrders(filter);
      sendJson(res, 200, {
        orders: orders.map(toOrderDto),
        count: orders.length,
      });
      return;
    }

    const eventMatch = /^\/orders\/([^/]+)\/events$/.exec(path);
    if(method === 'GET' && eventMatch?.[1]) {
        const orderId = decodeURIComponent(eventMatch[1]);
        const events = await orderService.getOrderEvent(orderId);
        sendJson(res, 200, {
        orderId,
        events,
        count: events.length,
        });
        return;
    }

    if (method === 'POST' && path === '/orders') {
      const { raw, parsed } = await readJsonBody(req);
      const idempotencyKey = getIdempotencyKey(req);
      const requestHash = hashRequest(method, path, raw);

      if (idempotencyStore && idempotencyKey) {
        const existing = await idempotencyStore.get(idempotencyKey);
        if (existing) {
          if (existing.requestHash !== requestHash) {
            sendJson(res, 409, {
              error: 'IdempotencyConflict',
              message: 'Idempotency-Key reused with different request',
            });
            return;
          }
          sendJson(res, existing.statusCode, existing.body);
          return;
        }
      }

      const input = parsePlaceOrderBody(parsed);
      const order = await orderService.placeOrder(input);
      const dto = toOrderDto(order);

      if (idempotencyStore && idempotencyKey) {
        await idempotencyStore.set({
          key: idempotencyKey,
          requestHash,
          statusCode: 201,
          body: dto,
        });
      }

      sendJson(res, 201, dto);
      return;
    }

    const orderMatch = /^\/orders\/([^/]+)$/.exec(path);
    if (method === 'GET' && orderMatch?.[1]) {
      const orderId = decodeURIComponent(orderMatch[1]);
      const order = await orderService.getOrder(orderId);
      sendJson(res, 200, toOrderDto(order));
      return;
    }

    const actionMatch = /^\/orders\/([^/]+)\/(pay|fulfill|ship|cancel)$/.exec(path);
    if (method === 'POST' && actionMatch?.[1] && actionMatch[2]) {
      const orderId = decodeURIComponent(actionMatch[1]);
      const action = actionMatch[2];
      const order = await runOrderAction(orderService, orderId, action);
      sendJson(res, 200, toOrderDto(order));
      return;
    }

    sendJson(res, 404, {
      error: 'NotFound',
      message: `Route ${method} ${path} not found`,
    });
  } catch (error) {
    const mapped = mapErrorToHttp(error);
    sendJson(res, mapped.statusCode, mapped.body);
  }
}

function runOrderAction(orderService: OrderService, orderId: string, action: string) {
  switch (action) {
    case 'pay':
      return orderService.payOrder(orderId);
    case 'fulfill':
      return orderService.fulfillOrder(orderId);
    case 'ship':
      return orderService.shipOrder(orderId);
    case 'cancel':
      return orderService.cancelOrder(orderId);
    default:
      throw new HttpValidationError(`Unsupported action: ${action}`);
  }
}

async function readJsonBody(req: IncomingMessage): Promise<{ raw: string; parsed: unknown }> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (raw.length === 0) {
    throw new HttpValidationError('Request body must not be empty');
  }
  return { raw, parsed: JSON.parse(raw) as unknown };
}

function parsePlaceOrderBody(body: unknown): PlaceOrderInput {
  if (typeof body !== 'object' || body === null) {
    throw new HttpValidationError('Request must not be a Json Object');
  }

  const record = body as Record<string, unknown>;
  if (typeof record.customerId !== 'string' || record.customerId.trim().length === 0) {
    throw new HttpValidationError('customerId must not be empty');
  }

  if (!Array.isArray(record.items) || record.items.length === 0) {
    throw new HttpValidationError('item must be a non-empty array');
  }

  const items: OrderItemInput[] = record.items.map((rawItem, index) => {
    if (typeof rawItem !== 'object' || rawItem === null) {
      throw new HttpValidationError(`items[${index}] must be an object`);
    }
    const item = rawItem as Record<string, unknown>;

    if (typeof item.sku !== 'string' || item.sku.trim().length === 0) {
      throw new HttpValidationError(`items[${index}].sku must be a non-empty string`);
    }
    if (typeof item.name !== 'string' || item.name.trim().length === 0) {
      throw new HttpValidationError(`items[${index}].name must be a non-empty string`);
    }

    if (typeof item.quantity !== 'number') {
      throw new HttpValidationError(`items[${index}].quantity must be a number`);
    }

    if (typeof item.unitPrice !== 'object' || item.unitPrice === null) {
      throw new HttpValidationError(`items[${index}].unitPrice must be an object`);
    }

    const price = item.unitPrice as Record<string, unknown>;
    if (typeof price.amount !== 'number' || typeof price.currency !== 'string') {
      throw new HttpValidationError(
        `items[${index}],unitPrice must have numeric amount and string currency`,
      );
    }
    return {
      sku: item.sku,
      name: item.name,
      quantity: item.quantity,
      unitPrice: Money.of(price.amount, price.currency),
    };
  });

  return {
    customerId: record.customerId,
    items,
  };
}

function sendJson(res: ServerResponse, statusCode: number, payload: unknown): void {
  res.writeHead(statusCode, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(payload));
}

function parseListOrdersQuery(searchParams: URLSearchParams): OrderListFilter {
  const filter: OrderListFilter = {};

  const customerId = searchParams.get('customerId')?.trim();
  if (customerId) {
    filter.customerId = customerId;
  }

  const status = searchParams.get('status')?.trim();
  if (status) {
    const validStatuses = Object.values(OrderStatus) as string[];
    if (!validStatuses.includes(status)) {
      throw new HttpValidationError(`Invalid status filter: ${status}`);
    }
    filter.status = status as OrderStatus;
  }

  const limitRaw = searchParams.get('limit');
  if (limitRaw !== null) {
    const limit = Number(limitRaw);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new HttpValidationError('limit must be an integer between 1 and 100');
    }
    filter.limit = limit;
  }

  const offsetRaw = searchParams.get('offset');
  if (offsetRaw !== null) {
    const offset = Number(offsetRaw);
    if (!Number.isInteger(offset) || offset < 0) {
      throw new HttpValidationError('offset must be a non-negative integer');
    }
    filter.offset = offset;
  }

  return filter;
}

function parseRestockBody(body: unknown): { sku: string; quantity: number } {
  if (typeof body !== 'object' || body === null) {
    throw new HttpValidationError('Request body must be a JSON object');
  }

  const record = body as Record<string, unknown>;
  if (typeof record.sku !== 'string' || record.sku.trim().length === 0) {
    throw new HttpValidationError('sku must be a non-empty string');
  }
  if (
    typeof record.quantity !== 'number' ||
    !Number.isInteger(record.quantity) ||
    record.quantity <= 0
  ) {
    throw new HttpValidationError('quantity must be a positive integer');
  }

  return { sku: record.sku.trim(), quantity: record.quantity };
}
