export const OPENAPI_SPEC = {
  openapi: '3.0.3',
  info: {
    title: 'OrderEngine API',
    version: '0.1.0',
    description: `E-Commerce & Fulfillment Order Engine built with TypeScript, Hexagonal Architecture and SQLite.`,
  },
  servers: [{ url: 'http://localhost:3000', description: 'Local server' }],
  paths: {
    '/health': {
      get: {
        summary: 'Health check',
        responses: {
          '200': { description: 'Sever and database are healthy' },
          '503': { description: 'Database health check failed' },
        },
      },
    },
    '/inventory': {
      get: {
        summary: 'List current SKU inventory stock',
        responses: {
          '200': {
            description: 'Available stock per SKU',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/InventoryResponse' },
              },
            },
          },
        },
      },
    },
        '/inventory/restock': {
      post: {
        summary: 'Add stock units to an existing or new SKU',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['sku', 'quantity'],
                properties: {
                  sku: { type: 'string', example: 'SKU-1' },
                  quantity: { type: 'integer', minimum: 1, example: 10 },
                },
              },
            },
          },
        },
        responses: {
          '200': { description: 'Updated stock item ({ sku, available })' },
          '400': { description: 'Validation error' },
        },
      },
    },
    '/orders': {
      get: {
        summary: 'List orders with optional filtering and pagination',
        parameters: [
          { name: 'customerId', in: 'query', schema: { type: 'string' } },
          {
            name: 'status',
            in: 'query',
            schema: {
              type: 'string',
              enum: ['PENDING', 'CONFIRMED', 'PAID', 'FULFILLED', 'SHIPPED', 'CANCELLED'],
            },
          },
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100 } },
          { name: 'offset', in: 'query', schema: { type: 'integer', minimum: 0 } },
        ],
        responses: {
          '200': { desription: 'Matching orers and count' },
          '400': {
            description: 'Invalid query parameter',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } },
            },
          },
        },
      },
      post: {
        summary: 'Place a new order',
        parameters: [
          {
            name: 'Idempotency-Key',
            in: 'header',
            required: false,
            schema: { type: 'string' },
            description: 'Optional key to safely retry identical order creation requests',
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/CreateOrderRequest' },
            },
          },
        },
        response: {
          '201': {
            description: 'Order created and confirmed',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/OrderDto' } } },
          },
          '400': { description: 'Validation error' },
          '409': { description: 'Insufficient stock or Idempotency-Key conflict' },
        },
      },
    },
    '/orders/{id}': {
      get: {
        summary: 'Get a single order by ID',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': {
            description: 'Order details',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/OrderDto' } } },
          },
          '404': { description: 'Order not found' },
        },
      },
    },
    '/orders/{id}/events': {
      get: {
        summary: 'Get persisted domain event audit log for an order',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': {
            description: 'Chronological list of domain events',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/OrderEventsResponse' } },
            },
          },
          '404': { description: 'Order not found' },
        },
      },
    },
    '/orders/{id}/pay': {
      post: {
        summary: 'Pay for a confirmed order',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Order paid' },
          '402': { description: 'Payment failed' },
          '404': { description: 'Order not found' },
          '409': { description: 'Invalid state transition' },
        },
      },
    },
    '/orders/{id}/fulfill': {
      post: {
        summary: 'Mark a paid order as fulfilled',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Order fulfilled' },
          '404': { description: 'Order not found' },
          '409': { description: 'Invalid state transition' },
        },
      },
    },
    '/orders/{id}/ship': {
      post: {
        summary: 'Ship a fulfilled order',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Order shipped' },
          '404': { description: 'Order not found' },
          '409': { description: 'Invalid state transition' },
        },
      },
    },
    '/orders/{id}/cancel': {
      post: {
        summary: 'Cancel an order (refunds if paid and releases stock)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Order cancelled' },
          '404': { description: 'Order not found' },
          '409': { description: 'Invalid state transition' },
        },
      },
    },
  },
  components: {
    schemas: {
      MoneyDto: {
        type: 'object',
        required: ['amount', 'currency'],
        properties: {
          amount: { type: 'integer', example: 2500 },
          currency: { type: 'string', example: 'USD' },
        },
      },
      OrderItemDto: {
        type: 'object',
        required: ['sku', 'name', 'quantity', 'unitPrice'],
        properties: {
          sku: { type: 'string', example: 'SKU-1' },
          name: { type: 'string', example: 'Mechanical Keyboard' },
          quantity: { type: 'integer', minimum: 1, example: 2 },
          unitPrice: { $ref: '#/components/schemas/MoneyDto' },
        },
      },
      CreateOrderRequest: {
        type: 'object',
        required: ['customerId', 'items'],
        properties: {
          customerId: { type: 'string', example: 'cust-101' },
          items: {
            type: 'array',
            minItems: 1,
            items: { $ref: '#/components/schemas/OrderItemDto' },
          },
        },
      },
      OrderDto: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          customerId: { type: 'string' },
          status: { type: 'string' },
          items: { type: 'array', items: { $ref: '#/components/schemas/OrderItemDto' } },
          total: { $ref: '#/components/schemas/MoneyDto' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      InventoryResponse: {
        type: 'object',
        properties: {
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                sku: { type: 'string' },
                available: { type: 'integer' },
              },
            },
          },
          count: { type: 'integer' },
        },
      },
      OrderEventsResponse: {
        type: 'object',
        properties: {
          orderId: { type: 'string' },
          events: { type: 'array', items: { type: 'object' } },
          count: { type: 'integer' },
        },
      },
      ErrorResponse: {
        type: 'object',
        properties: {
          error: { type: 'string' },
          message: { type: 'string' },
        },
      },
    },
  },
} as const;
