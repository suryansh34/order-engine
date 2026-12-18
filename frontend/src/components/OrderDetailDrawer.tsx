import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Ban,
  Box,
  Clock,
  CreditCard,
  Loader2,
  Truck,
  X,
} from 'lucide-react';
import {
  ApiError,
  getOrder,
  getOrderEvents,
  runOrderAction,
  type OrderAction,
} from '../api/client';
import { formatMoney } from '../data/catalog';
import type { OrderDto, OrderStatus, StoredDomainEvent } from '../types/order';
import { OrderStatusBadge } from './OrderStatusBadge';

interface ActionConfig {
  action: OrderAction;
  label: string;
  className: string;
  icon: typeof CreditCard;
}

const NEXT_ACTIONS: Record<OrderStatus, ActionConfig[]> = {
  PENDING: [
    {
      action: 'cancel',
      label: 'Cancel Order',
      className:
        'border border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20',
      icon: Ban,
    },
  ],
  CONFIRMED: [
    {
      action: 'pay',
      label: 'Pay Order',
      className: 'bg-emerald-600 text-white hover:bg-emerald-500',
      icon: CreditCard,
    },
    {
      action: 'cancel',
      label: 'Cancel Order',
      className:
        'border border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20',
      icon: Ban,
    },
  ],
  PAID: [
    {
      action: 'fulfill',
      label: 'Fulfill Order',
      className: 'bg-sky-600 text-white hover:bg-sky-500',
      icon: Box,
    },
    {
      action: 'cancel',
      label: 'Cancel & Refund',
      className:
        'border border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20',
      icon: Ban,
    },
  ],
  FULFILLED: [
    {
      action: 'ship',
      label: 'Ship Order',
      className: 'bg-indigo-600 text-white hover:bg-indigo-500',
      icon: Truck,
    },
  ],
  SHIPPED: [],
  CANCELLED: [],
};

interface OrderDetailDrawerProps {
  orderId: string | null;
  onClose: () => void;
  onOrderUpdated: (updated: OrderDto, action: OrderAction) => void;
}

export function OrderDetailDrawer({
  orderId,
  onClose,
  onOrderUpdated,
}: OrderDetailDrawerProps) {
  const [order, setOrder] = useState<OrderDto | null>(null);
  const [events, setEvents] = useState<StoredDomainEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [acting, setActing] = useState<OrderAction | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadDetails = useCallback(async (id: string) => {
    setLoading(true);
    setError(null);
    try {
      const [orderData, eventsData] = await Promise.all([
        getOrder(id),
        getOrderEvents(id),
      ]);
      setOrder(orderData);
      setEvents(eventsData.events);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(`${err.errorCode} (${err.statusCode}): ${err.message}`);
      } else {
        setError(
          err instanceof Error ? err.message : 'Failed to load order details',
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!orderId) {
      setOrder(null);
      setEvents([]);
      setError(null);
      return;
    }
    void loadDetails(orderId);
  }, [orderId, loadDetails]);

  const handleAction = async (action: OrderAction) => {
    if (!order) return;
    setActing(action);
    setError(null);
    try {
      const updated = await runOrderAction(order.id, action);
      setOrder(updated);
      const eventsData = await getOrderEvents(order.id);
      setEvents(eventsData.events);
      onOrderUpdated(updated, action);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(`${err.errorCode} (${err.statusCode}): ${err.message}`);
      } else {
        setError(err instanceof Error ? err.message : `Failed to ${action}`);
      }
    } finally {
      setActing(null);
    }
  };

  if (!orderId) return null;

  const actions = order ? NEXT_ACTIONS[order.status] : [];

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/70 backdrop-blur-sm">
      {/* Click outside to close */}
      <div className="flex-1" onClick={onClose} aria-hidden="true" />

      <aside className="flex h-full w-full max-w-lg flex-col border-l border-slate-800 bg-slate-950 shadow-2xl">
        {/* Drawer Header */}
        <div className="flex items-start justify-between border-b border-slate-800 px-6 py-5">
          <div className="min-w-0 pr-4">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Order Details
            </p>
            <h3 className="mt-1 truncate font-mono text-sm font-semibold text-indigo-300">
              {orderId}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
            aria-label="Close order details"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {error && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-400">
              <Loader2 className="h-5 w-5 animate-spin text-indigo-400" />
              Loading order &amp; event log...
            </div>
          ) : order ? (
            <>
              {/* Status & Customer Summary */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
                <div className="flex items-center justify-between">
                  <OrderStatusBadge status={order.status} />
                  <span className="text-lg font-semibold tabular-nums text-white">
                    {formatMoney(order.total)}
                  </span>
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <dt className="text-slate-500">Customer ID</dt>
                    <dd className="mt-0.5 font-medium text-slate-200">
                      {order.customerId}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Last Updated</dt>
                    <dd className="mt-0.5 font-medium tabular-nums text-slate-200">
                      {new Date(order.updatedAt).toLocaleString()}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Lifecycle Action Buttons */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Lifecycle Actions
                </h4>
                {actions.length > 0 ? (
                  <div className="flex flex-wrap gap-2.5">
                    {actions.map(({ action, label, className, icon: Icon }) => (
                      <button
                        key={action}
                        type="button"
                        disabled={acting !== null}
                        onClick={() => void handleAction(action)}
                        className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
                      >
                        {acting === action ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Icon className="h-4 w-4" />
                        )}
                        {label}
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-xl border border-slate-800 bg-slate-900/40 px-3.5 py-2.5 text-xs text-slate-400">
                    This order is in a terminal state (
                    <span className="font-semibold text-slate-200">
                      {order.status}
                    </span>
                    ). No further actions are available.
                  </p>
                )}
              </div>

              {/* Line Items */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Items ({order.items.length})
                </h4>
                <ul className="divide-y divide-slate-800/80 rounded-2xl border border-slate-800 bg-slate-900/50">
                  {order.items.map((item) => (
                    <li
                      key={`${item.sku}-${item.name}`}
                      className="flex items-center justify-between px-4 py-3 text-sm"
                    >
                      <div>
                        <p className="font-medium text-slate-200">{item.name}</p>
                        <p className="mt-0.5 font-mono text-xs text-slate-400">
                          {item.sku} · Qty {item.quantity} ×{' '}
                          {formatMoney(item.unitPrice)}
                        </p>
                      </div>
                      <span className="font-semibold tabular-nums text-white">
                        {formatMoney({
                          amount: item.unitPrice.amount * item.quantity,
                          currency: item.unitPrice.currency,
                        })}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Domain Event Audit Timeline */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Event Audit Timeline
                  </h4>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {events.length} event{events.length === 1 ? '' : 's'}
                  </span>
                </div>

                {events.length === 0 ? (
                  <p className="rounded-xl border border-slate-800 bg-slate-900/40 p-4 text-xs text-slate-400">
                    No persisted domain events found for this order.
                  </p>
                ) : (
                  <ol className="relative ml-2 space-y-4 border-l border-slate-800 pl-5">
                    {events.map((event) => (
                      <li key={event.eventId} className="relative">
                        <span className="absolute -left-[25px] top-1 flex h-2.5 w-2.5 rounded-full bg-indigo-500 ring-4 ring-slate-950" />
                        <div className="rounded-xl border border-slate-800/80 bg-slate-900/50 p-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-semibold text-indigo-300">
                              {event.type}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[11px] tabular-nums text-slate-500">
                              <Clock className="h-3 w-3" />
                              {new Date(event.occurredAt).toLocaleTimeString()}
                            </span>
                          </div>
                          <p className="mt-1 truncate font-mono text-[10px] text-slate-500">
                            id: {event.eventId}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </>
          ) : null}
        </div>
      </aside>
    </div>
  );
}
