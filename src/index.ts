export { Money } from './domain/money.js';
export {OrderItem, type OrderItemInput } from './domain/order-item.js'
export {OrderStatus} from './domain/order-status.js'; 
export { InvalidOrderTransitionError, canTransition } from './domain/order-transitions.js'
export {Order,type CreateOrderInput } from './domain/order.js'

export interface EngineInfo {
  name: string;
  version: string;
}

export function engineInfo(): EngineInfo {
  return {
    name: 'OrderEngine',
    version: '0.1.0',
  };
}
