// import type { OrderRepository } from "../../application/ports.js";
import type { Order } from '../../domain/order.js'
import type { OrderListFilter, OrderRepository } from "../../application/ports.js";

export class InMemoryOrderRepository implements OrderRepository {
    private readonly store = new Map<string, Order>();

    save(order: Order): Promise<void> {
        this.store.set(order.id, order);
        return Promise.resolve();
    }

    findById(id: string): Promise<Order | undefined> {
        return Promise.resolve(this.store.get(id));
    }
    findAll(filter: OrderListFilter): Promise<Order[]> {
        let results = [...this.store.values()];
        if(filter.customerId !== undefined) {
            results = results.filter((o) => o.customerId === filter.customerId);
        }
        if(filter.status !== undefined) {
            results = results.filter((o) => o.status === filter.status);
        }
        results.sort((a,b) => b.createdAt.getTime() - a.createdAt.getTime());
        const offset = filter.offset ?? 0;
        const limit = filter.limit ?? 50;
        return Promise.resolve(results.slice(offset,offset + limit));
    }
}