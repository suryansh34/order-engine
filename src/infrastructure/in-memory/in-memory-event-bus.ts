//  src/infrastructure/in-memory/in-memory-event-bus.ts

import type { EventBus } from "../../application/ports.js";
import type { OrderDomainEvent, OrderEventType } from "../../domain/order-events.js";

type AnyEventHandler = (event: OrderDomainEvent) => Promise<void> | void;

export class InMemoryEventBus implements EventBus {
    readonly publishedEvents: OrderDomainEvent[] = [];
    private readonly handlers = new Map<OrderEventType, AnyEventHandler[]>();

    subscribe<T extends OrderEventType>(
        type: T,
        handler: (event: Extract<OrderDomainEvent, { type: T}>) => Promise<void> | void,
    ): void {
        const existing = this.handlers.get(type) ?? [];
        existing.push(handler as AnyEventHandler);
        this.handlers.set(type, existing);
    }


    async publish(events: readonly OrderDomainEvent[]): Promise<void> {
        for(const event of events) {
            this.publishedEvents.push(event);
            const subscribers = [...(this.handlers.get(event.type) ?? [])]; //fixed copying the array before iterating
            for(const handler of subscribers) {
                await handler(event);
            }
        }
    }
}