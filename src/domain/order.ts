import {Money} from './money.js'
import { OrderItem } from './order-item.js'
import { OrderStatus } from './order-status.js'
// import { InvalidatedProjectKind } from 'typescript'
import { canTransition, InvalidOrderTransitionError } from './order-transitions.js';

export interface CreateOrderInput {
    id: string,
    customerId: string;
    items: readonly OrderItem[];
    now?: Date;
}

export class Order {
    readonly id: string;
    readonly customerId: string;
    readonly items: readonly OrderItem[];
    readonly createdAt: Date;
    private _status: OrderStatus;
    private _updatedAt: Date;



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

    const timestamp = input.now ?? new Date();
    return new Order(id, customerId, [...input.items], OrderStatus.PENDING,timestamp,timestamp);
    
    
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
        confirm(now?: Date): void {
            this.transitionTo(OrderStatus.CONFIRMED, now);
        }
        markPaid(now?: Date): void {
            this.transitionTo(OrderStatus.PAID, now);
        }
        fulfill(now?: Date): void {
            this.transitionTo(OrderStatus.FULFILLED, now);
        }
        ship(now?: Date): void {
            this.transitionTo(OrderStatus.SHIPPED, now);
        }
        cancel(now?: Date): void {
            this.transitionTo(OrderStatus.CANCELLED, now);
        }
        
        private transitionTo(next: OrderStatus, now?: Date): void {
            if(!canTransition(this._status,next)) {
                throw new InvalidOrderTransitionError(this._status, next);
            }
            
            this._status = next;
            this._updatedAt = now ?? new Date();
        }
    }
    
    