import type { DatabaseSync } from 'node:sqlite';
import type { EventAuditStore, StoredDomainEvent } from '../../application/ports.js';
import type { OrderDomainEvent, OrderEventType } from '../../domain/order-events.js';

interface DomainEventRow {
  event_id: string;
  order_id: string;
  type: OrderEventType;
  payload_json: string;
  occurred_at: string;
}

export class SqliteEventAuditStore implements EventAuditStore {
  constructor(private readonly db: DatabaseSync) {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS domain_events (
        event_id TEXT PRIMARY KEY,
        order_id TEXT NOT NULL,
        type TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        occurred_at TEXT NOT NULL
      );
    `);
  }

  record(event: OrderDomainEvent): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO domain_events (event_id, order_id, type, payload_json, occurred_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (event_id) DO NOTHING`,
      )
      .run(
        event.eventId,
        event.orderId,
        event.type,
        JSON.stringify(event),
        event.occurredAt.toISOString(),
      );
    return Promise.resolve();
  }

  findByOrderId(orderId: string): Promise<StoredDomainEvent[]> {
    const rows = this.db
      .prepare(
        `SELECT event_id, order_id, type, payload_json, occurred_at
         FROM domain_events
         WHERE order_id = ?
         ORDER BY rowid ASC`,
      )
      .all(orderId) as unknown as DomainEventRow[];

    return Promise.resolve(
      rows.map((row) => ({
        eventId: row.event_id,
        orderId: row.order_id,
        type: row.type,
        payload: JSON.parse(row.payload_json) as unknown,
        occurredAt: row.occurred_at,
      })),
    );
  }
}