// Maps domain/application errors to HTTP status codes:
/*
OrderNotFoundError -> 404
InvalidOrderTransitionError / InsufficientStockError -> 409
PaymentFailedError -> 402
Validation/ bad JSON (RangeError,SyntaxError, etc.) -> 400
*/


import {
    InsufficientStockError,
    OrderNotFoundError,
    PaymentFailedError,
} from '../../application/error.js'

import { InvalidOrderTransitionError } from '../../domain/order-transitions.js'

export class HttpValidationError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'HttpValidationError';
    }
}

export interface HttpErrorResponse {
    statusCode: number;
    body: {
        error: string;
        message: string
    };
}

export function mapErrorToHttp(error: unknown): HttpErrorResponse {
    if (error instanceof OrderNotFoundError) {
        return {
            statusCode: 404,
            body: { error: error.name, message: error.message },
        };
    }

    if(error instanceof InvalidOrderTransitionError || error instanceof InsufficientStockError) {
        return {
            statusCode: 409,
            body: {error: error.name , message: error.message},
        };
    }

    if(error instanceof PaymentFailedError) {
        return {
            statusCode: 402,
            body: {error: error.name, message: error.message},
        };
    }

    if(
        error instanceof HttpValidationError ||
        error instanceof RangeError ||
        error instanceof SyntaxError
    ) {
        return {
            statusCode: 400,
            body: {error: error.name, message: error.message},
        };
    }

    return {
        statusCode: 500,
        body: {
            error: 'InternalServerError',
            message: 'An unexpected error occured',
        }
    };
};