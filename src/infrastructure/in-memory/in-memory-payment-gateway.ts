import { PaymentFailedError } from "../../application/error.js";
import type { PaymentGateway } from '../../application/ports.js';
import type { Money } from '../../domain/money.js';

export interface PaymentRecord {
    orderId: string;
    amount: Money;
}

export class InMemoryPaymentGateway implements PaymentGateway {
    readonly charges: PaymentRecord[] = [];
    readonly refunds: PaymentRecord[] = [];
    private failureReason: string | null = null;
    
    failNextChargesWith(reason: string | null): void {
        this.failureReason = reason;
    }

    charge(orderId: string, amount: Money): Promise<void> {
        if(this.failureReason !== null) {
            return Promise.reject(new PaymentFailedError(orderId, this.failureReason));

        }
        this.charges.push({ orderId, amount});
        return Promise.resolve();
    }

    refund(orderId: string, amount: Money): Promise<void> {
        this.refunds.push({ orderId, amount});
        return Promise.resolve();
    }
}