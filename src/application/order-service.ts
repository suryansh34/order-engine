import { OrderItem, OrderItemInput } from "../domain/order-item.js";
import { OrderStatus } from "../domain/order-status.js";
import { InvalidOrderTransitionError, canTransition } from "../domain/order-transitions.js";
import { Order } from "../domain/order.js";
import { OrderNotFoundError } from "./error.js";
import type { OrderListFilter } from "./ports.js";


import type {
    Clock,
    EventAuditStore,
    IdGenerator,
    InventoryService,
    // OrderListFilter,
    OrderRepository,
    PaymentGateway,
    StoredDomainEvent,
    EventBus,
    InventoryStockItem
} from './ports.js'

// export interface OrderServiceDeps {
//     orders: OrderRepository;
//     inventory: InventoryService;
//     payments: PaymentGateway;
//     idGenerator: IdGenerator;
//     clock: Clock;
// }

export interface PlaceOrderInput {
    customerId: string;
    items: readonly OrderItemInput[];
}

export interface OrderServiceDeps {
    orders: OrderRepository;
    inventory: InventoryService;
    payments: PaymentGateway;
    eventBus: EventBus;
    eventAudit?: EventAuditStore,
    idGenerator: IdGenerator;
    clock: Clock;
}

export class OrderService {
    constructor(private readonly deps: OrderServiceDeps) {}

    async placeOrder(input: PlaceOrderInput): Promise<Order> {
        const items = input.items.map((item)=> OrderItem.create(item));
        const order = Order.create({
            id: this.deps.idGenerator.nextId(),
            customerId: input.customerId,
            items,
            now: this.deps.clock.now(),
        });

        await this.deps.inventory.reserve(order.id, order.items);
        try {
            order.confirm(this.deps.clock.now());
            await this.deps.orders.save(order);
        } catch(error){
            await this.deps.inventory.release(order.id, order.items);
            throw error;
        }
        await this.deps.eventBus.publish(order.pullDomainEvents())
        return order;

    }

    async payOrder(orderId: string): Promise<Order> {
        const order = await this.requireOrder(orderId);
        if(!canTransition(order.status,  OrderStatus.PAID)){
            throw new InvalidOrderTransitionError(order.status, OrderStatus.PAID);
        }

        await this.deps.payments.charge(order.id, order.total());
        order.markPaid(this.deps.clock.now());
        await this.deps.orders.save(order);
        await this.deps.eventBus.publish(order.pullDomainEvents())
        return order;
    }

    async fulfillOrder(orderId: string): Promise<Order> {
        const order = await this.requireOrder(orderId);
        order.fulfill(this.deps.clock.now());
        await this.deps.orders.save(order);
        await this.deps.eventBus.publish(order.pullDomainEvents())
        return order;
    }

    async shipOrder(orderId: string): Promise<Order> {
        const order = await this.requireOrder(orderId);
        order.ship(this.deps.clock.now());
        await this.deps.orders.save(order);
        await this.deps.eventBus.publish(order.pullDomainEvents())
        return order;
    }

    async cancelOrder(orderId: string): Promise<Order> {
        const order = await this.requireOrder(orderId);
        if(!canTransition(order.status, OrderStatus.CANCELLED)) {
            throw new InvalidOrderTransitionError(order.status, OrderStatus.CANCELLED);
        }

        const wasPaid = order.status === OrderStatus.PAID;
        
        if(wasPaid) {
            await this.deps.payments.refund(order.id, order.total());
        }
        
        await this.deps.inventory.release(order.id, order.items);
        order.cancel(this.deps.clock.now());
        await this.deps.orders.save(order);
        await this.deps.eventBus.publish(order.pullDomainEvents())
        return order;
    }


    async getOrder(orderId: string): Promise<Order> {
        return this.requireOrder(orderId);
    }

    async getOrderEvent(orderId: string): Promise<StoredDomainEvent[]> {
        await this.requireOrder(orderId);
        if(!this.deps.eventAudit) {
            return [];
        }
        return this.deps.eventAudit.findByOrderId(orderId);
    }

    async listOrders(filter?: OrderListFilter): Promise<Order[]> {
    return this.deps.orders.findAll(filter);
    }

    // list Inventory
    async listInventory(): Promise<InventoryStockItem[]> {
            return this.deps.inventory.listStock();
    }

    restockInventory(sku: string, quantity: number): Promise<InventoryStockItem> {
        return this.deps.inventory.restock(sku, quantity);
    }

    private async requireOrder(orderId: string): Promise<Order> {
        const order = await this.deps.orders.findById(orderId);
        if(!order) {
            throw new OrderNotFoundError(orderId);
        }
        return order;
    }
}