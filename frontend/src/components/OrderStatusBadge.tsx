import type { OrderStatus } from '../types/order';

const STATUS_STYLES: Record<OrderStatus, string> = {
  PENDING: 'bg-slate-500/15 text-slate-300 ring-slate-500/30',
  CONFIRMED: 'bg-indigo-500/15 text-indigo-300 ring-indigo-500/30',
  PAID: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30',
  FULFILLED: 'bg-sky-500/15 text-sky-300 ring-sky-500/30',
  SHIPPED: 'bg-violet-500/15 text-violet-300 ring-violet-500/30',
  CANCELLED: 'bg-rose-500/15 text-rose-300 ring-rose-500/30',
};

interface OrderStatusBadgeProps {
  status: OrderStatus;
}

export function OrderStatusBadge({ status }: OrderStatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ring-1 ${STATUS_STYLES[status]}`}
    >
      {status}
    </span>
  );
}
