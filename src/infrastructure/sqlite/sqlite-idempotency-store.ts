import type {DatabaseSync } from 'node:sqlite';
import type { IdempotencyRecord, IdempotencyStore } from '../../application/ports.js';

interface IdempotencyRow {
    key: string;
    request_hash: string;
    status_code: number;
    body_json: string;
}

export class SqliteIdempotencyStore implements IdempotencyStore{
    constructor(private readonly db: DatabaseSync) {
        this.db.exec(`
            CREATE TABLE IF NOT EXISTS idempotency_keys (
            key TEXT PRIMARY KEY,
            request_hash TEXT NOT NULL,
            status_code INTEGER NOT NULL,
            body_json TEXT NOT NULL,
            created_at TEXT NOT NULL
            );
        `);
    }

    get(key: string): Promise<IdempotencyRecord | undefined> {
        const row = this.db
            .prepare(
                `SELECT key, request_hash, status_code, body_json FROM idempotency_keys WHERE key = ?`,
            )
            .get(key) as IdempotencyRow | undefined;
        if(!row) {
            return Promise.resolve(undefined);
        }

        return Promise.resolve({
            key: row.key,
            requestHash: row.request_hash,
            statusCode: row.status_code,
            body: JSON.parse(row.body_json) as unknown,
        });
    }
    set(record: IdempotencyRecord): Promise<void> {
        this.db
            .prepare(
                `INSERT INTO idempotency_keys (key, request_hash, status_code, body_json, created_at)
                VALUES (?,?,?,?,?)
                ON CONFLICT(key) DO UPDATE SET
                    request_hash = excluded.request_hash,
                    status_code = excluded.status_code,
                    body_json = excluded.body_json`,
            )
            .run(
                record.key,
                record.requestHash,
                record.statusCode,
                JSON.stringify(record.body),
                new Date().toISOString(),
            );
        return Promise.resolve();
    }
}