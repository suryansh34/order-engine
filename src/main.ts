// Runnable App Entry Point 

/**
 Wires OrderService + in-memory adapters + crypto.randomUUID() + new Date(),
 seeds sample stock and start the server ( npm run dev)
 */

import { randomUUID } from "node:crypto";
import { OrderService } from "./application/order-service.js";
import { createOrderServer } from "./infrastructure/http/create-server.js";
import { InMemoryInventoryService } from "./infrastructure/in-memory/in-memory-inventory-service.js";
import { InMemoryOrderRepository } from "./infrastructure/in-memory/in-memory-order-repository.js";
import { InMemoryPaymentGateway } from "./infrastructure/in-memory/in-memory-payment-gateway.js";

const orders = new InMemoryOrderRepository();
const inventory = new InMemoryInventoryService();
const payments = new InMemoryPaymentGateway();

// seed sample stock for local testing
inventory.seedStock('SKU-1', 10);
inventory.seedStock('SKU-2', 25);

const orderService = new OrderService({
    orders,
    inventory,
    payments,
    idGenerator: { nextId: () => randomUUID() },
    clock: {now: () => new Date() },
});

const port = Number(process.env.PORT ?? 3000);
const server = createOrderServer(orderService);

server.listen(port, () => {
    console.log(`OrderEngine HTTP server listening on http://localhost: ${port}`);
});