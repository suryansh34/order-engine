// Runnable App Entry Point 

/**
 Wires OrderService + in-memory adapters + crypto.randomUUID() + new Date(),
 seeds sample stock and start the server ( npm run dev)
 */

import { randomUUID } from "node:crypto";
import { OrderService } from "./application/order-service.js";
import { createOrderServer } from "./infrastructure/http/create-server.js";
// Wire InMemoryEventBus into OrderService and subscribe to events:
import { InMemoryEventBus } from "./infrastructure/in-memory/in-memory-event-bus.js";
import { InMemoryInventoryService } from "./infrastructure/in-memory/in-memory-inventory-service.js";
import { InMemoryOrderRepository } from "./infrastructure/in-memory/in-memory-order-repository.js";
import { InMemoryPaymentGateway } from "./infrastructure/in-memory/in-memory-payment-gateway.js";

const orders = new InMemoryOrderRepository();
const inventory = new InMemoryInventoryService();
const payments = new InMemoryPaymentGateway();
const eventBus = new InMemoryEventBus();

eventBus.subscribe('OrderCreated', (e)=>{
    console.log(`[Event] OrderCreated: ${e.orderId} (${e.total.amount} ${e.total.currency})`)
});
eventBus.subscribe('OrderPaid', (e) => {
    console.log(`[Event] OrderPaid: ${e.orderId}`);
});
eventBus.subscribe('OrderCancelled', (e) => {
    console.log(`[Event] OrderCancelled: ${e.orderId}`);
});

// seed sample stock for local testing
inventory.seedStock('SKU-1', 10);
inventory.seedStock('SKU-2', 25);

const orderService = new OrderService({
    orders,
    inventory,
    payments,
    eventBus,
    idGenerator: { nextId: () => randomUUID() },
    clock: {now: () => new Date() },
});

const port = Number(process.env.PORT ?? 3000);
const server = createOrderServer(orderService);

server.listen(port, () => {
    console.log(`OrderEngine HTTP server listening on http://localhost:${port}`);
});