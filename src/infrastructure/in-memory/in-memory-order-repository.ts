import type { OrderRepository } from "../../application/ports.js";
import type { Order } from '../../domain/order.js'

export class InMemoryOrderRepository implements OrderRepository {
    private readonly store = new Map<string, Order>();

    save(order: Order): Promise<void> {
        this.store.set(order.id, order);
        return Promise.resolve();
    }

    findById(id: string): Promise<Order | undefined> {
        return Promise.resolve(this.store.get(id));
    }
}