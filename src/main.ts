// Runnable App Entry Point 

/**
 Wires OrderService + in-memory adapters + crypto.randomUUID() + new Date(),
 seeds sample stock and start the server ( npm run dev)
 */
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { loadConfig } from "./config.js";
import { randomUUID } from "node:crypto";
import { OrderService } from "./application/order-service.js";
import { createOrderServer } from "./infrastructure/http/create-server.js";
// Wire InMemoryEventBus into OrderService and subscribe to events:
import { InMemoryEventBus } from "./infrastructure/in-memory/in-memory-event-bus.js";
import { SqliteInventoryService } from './infrastructure/sqlite/sqlite-inventory-service.js';
// import { InMemoryOrderRepository } from "./infrastructure/in-memory/in-memory-order-repository.js";
import { InMemoryPaymentGateway } from "./infrastructure/in-memory/in-memory-payment-gateway.js";
// import { InMemoryIdempotencyStore } from "./infrastructure/in-memory/in-memory-idempotency-store.js";
import { DatabaseSync } from "node:sqlite";
import { SqliteIdempotencyStore } from "./infrastructure/sqlite/sqlite-idempotency-store.js";
import { SqliteOrderRepository } from "./infrastructure/sqlite/sqlite-order-repository.js";
import { SqliteEventAuditStore } from "./infrastructure/sqlite/sqlite-event-audit-store.js";

// const db = new DatabaseSync(process.env.DB_PATH ?? 'order-engine.db');
const config = loadConfig();
if(config.dbPath !== ':memory:'){
    mkdirSync(dirname(config.dbPath), { recursive: true });
}
const db = new DatabaseSync(config.dbPath);

const orders = new SqliteOrderRepository(db);
const idempotencyStore = new SqliteIdempotencyStore(db);
// const idempotencyStore = new InMemoryIdempotencyStore();
// const orders = new InMemoryOrderRepository();
const inventory = new SqliteInventoryService(db);
const payments = new InMemoryPaymentGateway();
const eventBus = new InMemoryEventBus();
const eventAudit = new SqliteEventAuditStore(db);

eventBus.subscribe('OrderCreated', async (e)=> {
    console.log(`[Event] OrderCreated: ${e.orderId} (${e.total.amount} ${e.total.currency})`);
    await eventAudit.record(e);
});
eventBus.subscribe('OrderPaid', async (e) => {
    console.log(`[Event] OrderPaid: ${e.orderId}`);
    await eventAudit.record(e);
});
eventBus.subscribe('OrderCancelled',  async (e) => {
    console.log(`[Event] OrderCancelled: ${e.orderId}`);
    await eventAudit.record(e);
});
eventBus.subscribe('OrderConfirmed',  async (e) => {
  console.log(`[Event] OrderConfirmed: ${e.orderId}`);
  await eventAudit.record(e);
});
eventBus.subscribe('OrderFulfilled',  async (e) => {
  console.log(`[Event] OrderFulfilled: ${e.orderId}`);
  await eventAudit.record(e);
});
eventBus.subscribe('OrderShipped',  async (e) => {
  console.log(`[Event] OrderShipped: ${e.orderId}`);
  await eventAudit.record(e);
});

// seed sample stock for local testing
// inventory.seedStock('SKU-1', 10);
// inventory.seedStock('SKU-2', 25);

inventory.seedIfMissing('SKU-1', 10);
inventory.seedIfMissing('SKU-2', 25);

const orderService = new OrderService({
    orders,
    inventory,
    payments,
    eventBus,
    idGenerator: { nextId: () => randomUUID() },
    clock: {now: () => new Date() },
    eventAudit
});

// const port = Number(process.env.PORT ?? 3000);
const server = createOrderServer(orderService, idempotencyStore , {
    corsOrigin: config.corsOrigin,
    healthCheck: () => {
        db.prepare('SELECT 1').get();
        return true;
    },
});

server.listen(config.port, () => {
    console.log(`OrderEngine HTTP server listening on http://localhost:${config.port}`);
});

// adding graceful shutdown 

function shutdown(signal: string): void {
    console.log(`\nReceived ${signal}, shutting down gracefully...`);
    server.close(()=> {
        db.close();
        process.exit(0);
    });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));