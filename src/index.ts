export { OrderStatus } from './domain/order-status.js';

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
