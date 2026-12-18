import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Loader2,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { ApiError, listOrders } from '../api/client';
import { formatMoney } from '../data/catalog';
import type { OrderDto, OrderStatus } from '../types/order';
import { OrderStatusBadge } from './OrderStatusBadge';

type StatusFilter = 'ALL' | OrderStatus;

const STATUS_TABS: StatusFilter[] = [
  'ALL',
  'CONFIRMED',
  'PAID',
  'FULFILLED',
  'SHIPPED',
  'CANCELLED',
];

const PAGE_SIZE = 10;

interface OrdersDashboardProps {
  onSelectOrder?: (order: OrderDto) => void;
  refreshSignal?: number;
}

export function OrdersDashboard({
  onSelectOrder,
  refreshSignal = 0,
}: OrdersDashboardProps) {
  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [customerInput, setCustomerInput] = useState('');
  const [appliedCustomerId, setAppliedCustomerId] = useState('');
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listOrders({
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        customerId: appliedCustomerId || undefined,
        limit: PAGE_SIZE,
        offset,
      });
      setOrders(res.orders);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(`${err.errorCode} (${err.statusCode}): ${err.message}`);
      } else {
        setError(
          err instanceof Error ? err.message : 'Failed to load orders',
        );
      }
    } finally {
      setLoading(false);
    }
  }, [statusFilter, appliedCustomerId, offset, refreshSignal]);

  useEffect(() => {
    void fetchOrders();
  }, [fetchOrders]);

  const handleStatusChange = (nextStatus: StatusFilter) => {
    setStatusFilter(nextStatus);
    setOffset(0);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAppliedCustomerId(customerInput.trim());
    setOffset(0);
  };

  const handleClearSearch = () => {
    setCustomerInput('');
    setAppliedCustomerId('');
    setOffset(0);
  };

  const canGoPrev = offset > 0;
  const canGoNext = orders.length === PAGE_SIZE;
  const currentPage = Math.floor(offset / PAGE_SIZE) + 1;

  return (
    <section className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-white">
            Orders Dashboard
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Filter by lifecycle status, search by customer ID, and page through
            persisted SQLite orders.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void fetchOrders()}
          disabled={loading}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-800 bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-200 transition hover:border-slate-700 hover:text-white disabled:opacity-50 sm:self-auto"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => handleStatusChange(tab)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold tracking-wide transition ${
                  active
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-slate-950/70 text-slate-400 ring-1 ring-slate-800 hover:text-slate-200'
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>

        <form
          onSubmit={handleSearchSubmit}
          className="flex w-full items-center gap-2 lg:w-80"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={customerInput}
              onChange={(e) => setCustomerInput(e.target.value)}
              placeholder="Filter by customerId..."
              className="w-full rounded-xl border border-slate-800 bg-slate-950 py-2 pr-8 pl-9 text-sm text-white placeholder-slate-500 outline-none transition focus:border-indigo-500"
            />
            {(customerInput || appliedCustomerId) && (
              <button
                type="button"
                onClick={handleClearSearch}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-slate-500 hover:text-slate-300"
                aria-label="Clear customer filter"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <button
            type="submit"
            className="rounded-xl bg-slate-800 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-slate-700"
          >
            Search
          </button>
        </form>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="flex items-start gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Orders Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-400">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-400" />
            Loading orders...
          </div>
        ) : orders.length === 0 ? (
          <div className="py-16 text-center">
            <ClipboardList className="mx-auto h-10 w-10 text-slate-600" />
            <p className="mt-3 text-sm font-medium text-slate-300">
              No orders found
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Try clearing your filters or place a new order in the Storefront.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="border-b border-slate-800 bg-slate-950/60 text-xs font-medium uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-5 py-3.5">Order ID</th>
                  <th className="px-5 py-3.5">Customer</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Items</th>
                  <th className="px-5 py-3.5 text-right">Total</th>
                  <th className="px-5 py-3.5 text-right">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {orders.map((order) => {
                  const totalUnits = order.items.reduce(
                    (sum, item) => sum + item.quantity,
                    0,
                  );
                  return (
                    <tr
                      key={order.id}
                      onClick={() => onSelectOrder?.(order)}
                      className={`transition hover:bg-slate-800/50 ${
                        onSelectOrder ? 'cursor-pointer' : ''
                      }`}
                    >
                      <td className="px-5 py-4 font-mono text-xs text-indigo-300">
                        {order.id}
                      </td>
                      <td className="px-5 py-4 font-medium text-slate-200">
                        {order.customerId}
                      </td>
                      <td className="px-5 py-4">
                        <OrderStatusBadge status={order.status} />
                      </td>
                      <td className="px-5 py-4 text-slate-400 tabular-nums">
                        {totalUnits} unit{totalUnits === 1 ? '' : 's'}
                      </td>
                      <td className="px-5 py-4 text-right font-semibold tabular-nums text-white">
                        {formatMoney(order.total)}
                      </td>
                      <td className="px-5 py-4 text-right text-xs text-slate-400 tabular-nums">
                        {new Date(order.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        <div className="flex items-center justify-between border-t border-slate-800 bg-slate-950/40 px-5 py-3">
          <span className="text-xs text-slate-400 tabular-nums">
            Page {currentPage} · Showing {orders.length} order
            {orders.length === 1 ? '' : 's'}
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!canGoPrev || loading}
              onClick={() => setOffset((prev) => Math.max(0, prev - PAGE_SIZE))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Previous
            </button>
            <button
              type="button"
              disabled={!canGoNext || loading}
              onClick={() => setOffset((prev) => prev + PAGE_SIZE)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
