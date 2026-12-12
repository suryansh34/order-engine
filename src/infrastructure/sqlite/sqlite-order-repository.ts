import type { DatabaseSync } from 'node:sqlite';
import type { OrderListFilter , OrderRepository } from '../../application/ports.js';
import { Money } from '../../domain/money.js';
import { OrderItem } from '../../domain/order-item.js';
import type { OrderStatus } from '../../domain/order-status.js';
import { Order } from '../../domain/order.js';

interface OrderRow {
  id: string;
  customer_id: string;
  status: OrderStatus;
  created_at: string;
  updated_at: string;
}

interface OrderItemRow {
  sku: string;
  name: string;
  quantity: number;
  unit_price_amount: number;
  unit_price_currency: string;
}

export class SqliteOrderRepository implements OrderRepository {
  constructor(private readonly db: DatabaseSync) {
    this.db.exec(`
            CREATE TABLE IF NOT EXISTS orders (
            id TEXT PRIMARY KEY,
            customer_id TEXT NOT NULL,
            status TEXT NOT NULL,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
            );
            
            CREATE TABLE IF NOT EXISTS order_items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            order_id TEXT NOT NULL,
            sku TEXT NOT NULL,
            name TEXT NOT NULL,
            quantity INTEGER NOT NULL,
            unit_price_amount INTEGER NOT NULL,
            unit_price_currency TEXT NOT NULL,
            FOREIGN KEY (order_id) REFERENCES orders(id)
            );
            `);
  }

  save(order: Order): Promise<void> {
    this.db.exec('BEGIN');
    try {
      this.db
        .prepare(
          `INSERT INTO orders (id, customer_id, status, created_at, updated_at)
                    VALUES (?, ?, ?, ?, ?)
                    ON CONFLICT(id) DO UPDATE SET
                        status = excluded.status,
                        updated_at = excluded.updated_at`,
        )
        .run(
          order.id,
          order.customerId,
          order.status,
          order.createdAt.toISOString(),
          order.updatedAt.toISOString(),
        );

      const existing = this.db
        .prepare('SELECT COUNT(*) as count FROM order_items WHERE order_id = ?')
        .get(order.id) as { count: number } | undefined;

      if (!existing || existing.count === 0) {
        const insertItem = this.db.prepare(
          `INSERT INTO order_items (order_id, sku, name, quantity, unit_price_amount, unit_price_currency)
                    VALUES (?, ?, ?, ?, ?, ?)`,
        );
        for (const item of order.items) {
          insertItem.run(
            order.id,
            item.sku,
            item.name,
            item.quantity,
            item.unitPrice.amount,
            item.unitPrice.currency,
          );
        }
      }

      this.db.exec('COMMIT');
      return Promise.resolve();
    } catch (error) {
      this.db.exec('ROLLBACK');
      return Promise.reject(error instanceof Error ? error : new Error(String(error)));
    }
  }

  findById(id: string): Promise<Order | undefined> {
    const orderRow = this.db
      .prepare('SELECT id, customer_id, status, created_at, updated_at FROM orders WHERE id = ?')
      .get(id) as OrderRow | undefined;

    if (!orderRow) {
      return Promise.resolve(undefined);
    }

    const itemRows = this.db
      .prepare(
        `SELECT sku, name, quantity, unit_price_amount, unit_price_currency
                FROM order_items
                WHERE order_id = ?
                ORDER BY id ASC`,
      )
      .all(id) as unknown as OrderItemRow[];

    const items = itemRows.map((row) =>
      OrderItem.create({
        sku: row.sku,
        name: row.name,
        quantity: row.quantity,
        unitPrice: Money.of(row.unit_price_amount, row.unit_price_currency),
      }),
    );

    

    return Promise.resolve(
      Order.rehydrate({
        id: orderRow.id,
        customerId: orderRow.customer_id,
        items,
        status: orderRow.status,
        createdAt: new Date(orderRow.created_at),
        updatedAt: new Date(orderRow.updated_at),
      }),
    );
  }

  findAll(filter: OrderListFilter = {}): Promise<Order[]> {
    const conditions: string[] = [];
    const params: (string | number)[] = [];

    if (filter.customerId !== undefined) {
      conditions.push('customer_id = ?');
      params.push(filter.customerId);
    }
    if (filter.status !== undefined) {
      conditions.push('status = ?');
      params.push(filter.status);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const limit = filter.limit ?? 50;
    const offset = filter.offset ?? 0;

    const orderRows = this.db
      .prepare(
        `SELECT id, customer_id, status, created_at, updated_at
         FROM orders
         ${whereClause}
         ORDER BY created_at DESC
         LIMIT ? OFFSET ?`,
      )
      .all(...params, limit, offset) as unknown as OrderRow[];

    const itemStmt = this.db.prepare(
      `SELECT sku, name, quantity, unit_price_amount, unit_price_currency
       FROM order_items
       WHERE order_id = ?
       ORDER BY id ASC`,
    );

    const orders = orderRows.map((orderRow) => {
      const itemRows = itemStmt.all(orderRow.id) as unknown as OrderItemRow[];
      const items = itemRows.map((row) =>
        OrderItem.create({
          sku: row.sku,
          name: row.name,
          quantity: row.quantity,
          unitPrice: Money.of(row.unit_price_amount, row.unit_price_currency),
        }),
      );
      return Order.rehydrate({
        id: orderRow.id,
        customerId: orderRow.customer_id,
        items,
        status: orderRow.status,
        createdAt: new Date(orderRow.created_at),
        updatedAt: new Date(orderRow.updated_at),
      });
    });

    return Promise.resolve(orders);
  }
}
