import type { DatabaseSync } from "node:sqlite";
import { InsufficientStockError } from "../../application/error.js";
import type { InventoryService, InventoryStockItem } from "../../application/ports.js";
import type { OrderItem } from "../../domain/order-item.js";

interface ReservationRow {
    sku: string;
    quantity: number;
}

interface InventoryRow {
    sku: string;
    available: number;
}

export class SqliteInventoryService implements InventoryService {
    constructor(private readonly db: DatabaseSync) {
        this.db.exec(`
            CREATE TABLE IF NOT EXISTS inventory_stock (
            sku TEXT PRIMARY KEY,
            available INTEGER NOT NULL
            );
            
            CREATE TABLE IF NOT EXISTS inventory_reservations (
            order_id TEXT NOT NULL,
            sku TEXT NOT NULL,
            quantity INTEGER NOT NULL,
            PRIMARY KEY (order_id, sku)
            );
        `);
    }

    seedStock(sku: string, quantity: number): void {
        if(!Number.isInteger(quantity) || quantity < 0){
            throw new RangeError(`Stock quantity must be a non-negative integer, got ${quantity}`);
        }
        this.db
            .prepare(
                `INSERT INTO inventory_stock (sku, available)
                VALUES (?, ?)
                ON CONFLICT(sku) DO UPDATE SET available = excluded.available`,
            )
            .run(sku, quantity);
    }

    seedIfMissing(sku: string, quantity: number): void {
        if (!Number.isInteger(quantity) || quantity < 0) {
            throw new RangeError(`Stock quantity must be a non-negative integer, got ${quantity}`);
        }
        this.db
            .prepare(
                `INSERT INTO inventory_stock (sku, available)
                VALUES (?, ?)
                ON CONFLICT(sku) DO NOTHING`,
            )
            .run(sku, quantity);
    }

    getStock(sku: string): number {
        const row = this.db
            .prepare(`SELECT available FROM inventory_stock WHERE sku = ?`)
            .get(sku) as { available: number } | undefined;
        return row?.available ?? 0;
    }

    listStock(): Promise<InventoryStockItem[]> {
        const rows = this.db
            .prepare('SELECT sku, available FROM inventory_stock ORDER BY sku ASC')
            .all() as unknown as InventoryRow[];
        return Promise.resolve(
            rows.map((row) => ({
                sku: row.sku,
                available: row.available,
            })),
        );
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

    this.db
      .prepare(
        `INSERT INTO inventory_stock (sku, available)
         VALUES (?, ?)
         ON CONFLICT(sku) DO UPDATE SET available = inventory_stock.available + excluded.available`,
      )
      .run(sku, quantity);

    return Promise.resolve({ sku, available: this.getStock(sku) });
  }


    reserve(orderId: string, items: readonly OrderItem[]): Promise<void> {
        const requestedBySku = new Map<string, number>();
        for(const item of items) {
            requestedBySku.set(item.sku, (requestedBySku.get(item.sku) ?? 0) + item.quantity);
        }

        this.db.exec('BEGIN');
        try {
            for(const [sku, requested] of requestedBySku) {
                const available = this.getStock(sku);
                if(available < requested) {
                    this.db.exec('ROLLBACK');
                    return Promise.reject(new InsufficientStockError(sku, requested, available));
                }
            }
            
            const deductStmt = this.db.prepare(
                'UPDATE inventory_stock SET available = available - ? WHERE sku = ?',
            );
            const reserveStmt = this.db.prepare(
                `INSERT INTO inventory_reservations (order_id, sku, quantity)
                VALUES (?, ?, ?)`,
            );

            for(const [sku, requested] of requestedBySku) {
                deductStmt.run(requested, sku);
                reserveStmt.run(orderId, sku, requested);
            }

            this.db.exec('COMMIT');
            return Promise.resolve();
        } catch (error) {
            this.db.exec('ROLLBACK');
            return Promise.reject(error instanceof Error ? error : new Error(String(error)));
        }
    }
    release(orderId: string): Promise<void> {
    this.db.exec('BEGIN');
    try {
      const reserved = this.db
        .prepare('SELECT sku, quantity FROM inventory_reservations WHERE order_id = ?')
        .all(orderId) as unknown as ReservationRow[];

      if (reserved.length === 0) {
        this.db.exec('COMMIT');
        return Promise.resolve();
      }

      const restoreStmt = this.db.prepare(
        `INSERT INTO inventory_stock (sku, available)
         VALUES (?, ?)
         ON CONFLICT(sku) DO UPDATE SET available = inventory_stock.available + excluded.available`,
      );
      for (const row of reserved) {
        restoreStmt.run(row.sku, row.quantity);
      }

      this.db.prepare('DELETE FROM inventory_reservations WHERE order_id = ?').run(orderId);
      this.db.exec('COMMIT');
      return Promise.resolve();
    } catch (error) {
      this.db.exec('ROLLBACK');
      return Promise.reject(error instanceof Error ? error : new Error(String(error)));
    }
  }
}