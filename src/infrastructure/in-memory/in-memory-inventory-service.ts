import { InsufficientStockError } from "../../application/error.js";
import type { InventoryService, InventoryStockItem } from "../../application/ports.js";
import type { OrderItem } from "../../domain/order-item.js";

export class InMemoryInventoryService implements InventoryService {
    private readonly stock = new Map<string, number>();
    private readonly reservations = new Map<string, readonly OrderItem[]>();

    seedStock(sku: string, quantity: number): void {
        if(!Number.isInteger(quantity) || quantity < 0){
            throw new RangeError(`Stock quantity must be a non-negative integer, got ${quantity}`);
        }
        this.stock.set(sku, quantity);
    }

    getStock(sku: string): number {
        return this.stock.get(sku) ?? 0;
    }

    // listStock()
    listStock(): Promise<InventoryStockItem[]> {
        const items = Array.from(this.stock.entries())
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([sku, available]) => ({ sku, available}));
        return Promise.resolve(items);
    }
    // restock
      restock(sku: string, quantity: number): Promise<InventoryStockItem> {
    if (!sku.trim()) {
      return Promise.reject(new RangeError('SKU must not be empty'));
    }
    if (!Number.isInteger(quantity) || quantity <= 0) {
      return Promise.reject(
        new RangeError(`Restock quantity must be a positive integer, got ${quantity}`),
      );
    }

    const nextAvailable = this.getStock(sku) + quantity;
    this.stock.set(sku, nextAvailable);
    return Promise.resolve({ sku, available: nextAvailable });
  }


    reserve(orderId: string, items: readonly OrderItem[]): Promise<void> {
        const requestedBySku = new Map<string, number>();
        for(const item of items) {
            requestedBySku.set(item.sku, (requestedBySku.get(item.sku) ?? 0) + item.quantity);
        }

        for(const [sku, requested] of requestedBySku) {
            const available = this.getStock(sku);
            if(available < requested) {
                return Promise.reject(new InsufficientStockError(sku, requested, available));
            }
        }

        for(const [sku, requested] of requestedBySku) {
            this.stock.set(sku, this.getStock(sku) - requested);
        }
        this.reservations.set(orderId, [...items]);
        return Promise.resolve();
    }

    release(orderId: string) : Promise<void> {
        const reserved = this.reservations.get(orderId);
        if(!reserved) {
            return Promise.resolve()
        }

        for(const item of reserved) {
            this.stock.set(item.sku, this.getStock(item.sku) + item.quantity);
        }

        this.reservations.delete(orderId);
        return Promise.resolve();
    }
}