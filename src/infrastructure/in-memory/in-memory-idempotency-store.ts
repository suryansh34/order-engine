import type { IdempotencyRecord, IdempotencyStore } from '../../application/ports.js';

export class InMemoryIdempotencyStore implements IdempotencyStore {
  private readonly records = new Map<string, IdempotencyRecord>();

  get(key: string): Promise<IdempotencyRecord | undefined> {
    return Promise.resolve(this.records.get(key));
  }

  set(record: IdempotencyRecord): Promise<void> {
    this.records.set(record.key, record);
    return Promise.resolve();
  }
}