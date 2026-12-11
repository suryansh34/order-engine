// Import OrderDomainEvent at the top:
import type { OrderDomainEvent } from './order-events.js';
import {Money} from './money.js'
import { OrderItem } from './order-item.js'
import { OrderStatus } from './order-status.js'
// import { InvalidatedProjectKind } from 'typescript'
import { canTransition, InvalidOrderTransitionError } from './order-transitions.js';
import { randomUUID } from 'node:crypto';

export interface CreateOrderInput {
    id: string,
    customerId: string;
    items: readonly OrderItem[];
    now?: Date;
}

export interface RehydrateOrderInput {
    id: string;
    customerId: string;
    items: readonly OrderItem[];
    status: OrderStatus;
    createdAt: Date;
    updatedAt: Date;
}

export class Order {
    readonly id: string;
    readonly customerId: string;
    readonly items: readonly OrderItem[];
    readonly createdAt: Date;
    private _status: OrderStatus;
    private _updatedAt: Date;
    private domainEvents: OrderDomainEvent[] = [];



private constructor(
    id: string,
    customerId: string,
    items: readonly OrderItem[],
    status: OrderStatus,
    createdAt: Date,
    updatedAt: Date,
) {
    this.id = id;
    this.customerId = customerId;
    this.items = items;
    this._status = status;
    this.createdAt = createdAt;
    this._updatedAt = updatedAt;
}

static create(input: CreateOrderInput): Order {
    const id = input.id.trim();
    const customerId = input.customerId.trim();
    if(id.length === 0){
        throw new Error('Order id must not be empty');
    }
    if(customerId.length === 0) {
        throw new Error('Order customerId must not be empty');
    }
    const firstItem = input.items[0];
    if(!firstItem) {
        throw new Error('Order must contain at least one item');
    }

    const currency = firstItem.unitPrice.currency;
    for(const item of input.items) {
        if(item.unitPrice.currency !== currency ) {
            throw new Error(
                `All order items must be the same currency (expected ${currency}, got ${item.unitPrice.currency})`,
            );
        }
    }

    // const timestamp = input.now ?? new Date();
    // return new Order(id, customerId, [...input.items], OrderStatus.PENDING,timestamp,timestamp);
        const timestamp = input.now ?? new Date();
    const order = new Order(
      id,
      customerId,
      [...input.items],
      OrderStatus.PENDING,
      timestamp,
      timestamp,
    );
    order.record({
      type: 'OrderCreated',
      orderId: order.id,
      customerId: order.customerId,
      total: order.total(),
      occurredAt: timestamp,
      eventId: randomUUID(),
    });
    return order;
    
    
}
    //builds an Order without recording a duplicate OrderCreated event
    static rehydrate(input: RehydrateOrderInput): Order {
        return new Order(
            input.id,
            input.customerId,
            [...input.items],
            input.status,
            input.createdAt,
            input.updatedAt,
        );
    }

    get status(): OrderStatus {
        return this._status;
    }
    
    get updatedAt(): Date {
        return this._updatedAt;
    }
    
    total(): Money {
        const firstItem = this.items[0];
        if(!firstItem) {
            throw new Error('Order has no items');
        }
        let sum = Money.of(0,firstItem.unitPrice.currency);
        for (const item of this.items) {
            sum = sum.add(item.lineTotal());
        }
        return sum;
    }  
        pullDomainEvents(): OrderDomainEvent[] {
        const events = [...this.domainEvents];
        this.domainEvents = [];
        return events;
        }

          confirm(now?: Date): void {
    this.transitionTo(OrderStatus.CONFIRMED, now);
    this.record({
      type: 'OrderConfirmed',
      orderId: this.id,
      occurredAt: this._updatedAt,
      eventId: randomUUID(),
    });
  }

  markPaid(now?: Date): void {
    this.transitionTo(OrderStatus.PAID, now);
    this.record({
      type: 'OrderPaid',
      orderId: this.id,
      amount: this.total(),
      occurredAt: this._updatedAt,
      eventId: randomUUID(),
    });
  }

  fulfill(now?: Date): void {
    this.transitionTo(OrderStatus.FULFILLED, now);
    this.record({
      type: 'OrderFulfilled',
      orderId: this.id,
      occurredAt: this._updatedAt,
      eventId: randomUUID(),
    });
  }

  ship(now?: Date): void {
    this.transitionTo(OrderStatus.SHIPPED, now);
    this.record({
      type: 'OrderShipped',
      orderId: this.id,
      occurredAt: this._updatedAt,
      eventId: randomUUID(),
    });
  }

  cancel(now?: Date): void {
    const previousStatus = this._status;
    this.transitionTo(OrderStatus.CANCELLED, now);
    this.record({
      type: 'OrderCancelled',
      orderId: this.id,
      previousStatus,
      occurredAt: this._updatedAt,
      eventId: randomUUID(),
    });
  }
        
        private record(event: OrderDomainEvent): void {
            this.domainEvents.push(event);
        }
        
        private transitionTo(next: OrderStatus, now?: Date): void {
            if(!canTransition(this._status,next)) {
                throw new InvalidOrderTransitionError(this._status, next);
            }
            
            this._status = next;
            this._updatedAt = now ?? new Date();
        }
    }
    
    