export class OrderNotFoundError extends Error {
    constructor(readonly orderId: string) {
        super(`Order not found: ${orderId}`);
        this.name = 'OrderNotFoundError';
    }
}

export class InsufficientStockError extends Error {
    constructor(
        readonly sku: string,
        readonly requested: number,
        readonly available: number,
    ) {
        super(`Insufficient stock for ${sku}: requested ${requested}, available ${available}`);
        this.name = 'InsufficientStockError';
    }
}


export class PaymentFailedError extends Error {
    constructor(
        readonly orderId: string,
        reason: string,
    ) { 
        super(`Payment failed for order ${orderId}: ${reason}`);
        this.name = `PaymentFailedError`
    }
}