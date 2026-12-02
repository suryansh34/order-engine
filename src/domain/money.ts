export class Money{
    private constructor (
        readonly amount: number,
        readonly currency: string,
    ){}

    static of(amount: number, currency: string): Money {
        if(!Number.isInteger(amount) || amount < 0){
            throw new RangeError(`Money amount must be a non-negative integer in minor units, got ${amount}`);
        }
        const normalized = currency.trim().toUpperCase();
        if(normalized.length === 0){
            throw new Error('Currency code must not be empty');
        }
        return new Money(amount, normalized);
    }

    add(other: Money): Money {
        if(this.currency !== other.currency){
            throw new Error(`Currency mismatch: cannot add ${other.currency} to ${this.currency}`);
        }
        return new Money(this.amount + other.amount, this.currency);
    }

    multiply(factor: number): Money {
        if(!Number.isInteger(factor) || factor < 0){
            throw new RangeError(`Multiplier must be a non-negative integer, got ${factor}`);
        }
        return new Money(this.amount * factor, this.currency);            
    }

    equals(other: Money): boolean {
        return this.amount === other.amount && this.currency === other.currency;
    }
}