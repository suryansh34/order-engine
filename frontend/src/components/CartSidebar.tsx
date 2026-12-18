import { useState } from 'react';
import {
  AlertCircle,
  KeyRound,
  Loader2,
  Minus,
  Plus,
  RefreshCw,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { formatMoney } from '../data/catalog';
import type { InventoryStockItem, OrderItemDto } from '../types/order';

interface CartSidebarProps {
  cart: OrderItemDto[];
  inventory: InventoryStockItem[];
  onUpdateQty: (sku: string, delta: number, maxAvailable: number) => void;
  onRemove: (sku: string) => void;
  onClear: () => void;
  onCheckout: (customerId: string, idempotencyKey: string) => Promise<void>;
  submitting: boolean;
  checkoutError: string | null;
}

function generateIdempotencyKey(): string {
  return `ord-${crypto.randomUUID().slice(0, 8)}`;
}

export function CartSidebar({
  cart,
  inventory,
  onUpdateQty,
  onRemove,
  onClear,
  onCheckout,
  submitting,
  checkoutError,
}: CartSidebarProps) {
  const [customerId, setCustomerId] = useState('cust-101');
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() =>
    generateIdempotencyKey(),
  );

  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const subtotalAmount = cart.reduce(
    (sum, item) => sum + item.unitPrice.amount * item.quantity,
    0,
  );
  const currency = cart[0]?.unitPrice.currency ?? 'USD';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerId.trim() || cart.length === 0) return;
    await onCheckout(customerId.trim(), idempotencyKey.trim());
    setIdempotencyKey(generateIdempotencyKey());
  };

  return (
    <aside className="sticky top-24 rounded-2xl border border-slate-800 bg-slate-900/70 p-5 backdrop-blur-sm">
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div className="flex items-center gap-2.5">
          <ShoppingBag className="h-5 w-5 text-indigo-400" />
          <h3 className="text-base font-semibold text-white">Your Cart</h3>
          <span className="rounded-full bg-indigo-500/20 px-2 py-0.5 text-xs font-semibold tabular-nums text-indigo-300">
            {totalItems}
          </span>
        </div>

        {cart.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            disabled={submitting}
            className="text-xs font-medium text-slate-400 transition hover:text-rose-400 disabled:opacity-50"
          >
            Clear
          </button>
        )}
      </div>

      {cart.length === 0 ? (
        <div className="py-10 text-center">
          <p className="text-sm text-slate-400">Your cart is empty.</p>
          <p className="mt-1 text-xs text-slate-500">
            Add items from the catalog to get started.
          </p>
        </div>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)}>
          <ul className="divide-y divide-slate-800/80">
            {cart.map((item) => {
              const maxAvailable =
                inventory.find((s) => s.sku === item.sku)?.available ??
                item.quantity;

              return (
                <li key={item.sku} className="py-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-white">
                        {item.name}
                      </p>
                      <p className="mt-0.5 font-mono text-xs text-slate-400">
                        {item.sku} · {formatMoney(item.unitPrice)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemove(item.sku)}
                      disabled={submitting}
                      className="rounded-lg p-1 text-slate-500 transition hover:bg-slate-800 hover:text-rose-400 disabled:opacity-50"
                      aria-label={`Remove ${item.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between">
                    <div className="inline-flex items-center gap-1 rounded-lg bg-slate-950 p-0.5 ring-1 ring-slate-800">
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => onUpdateQty(item.sku, -1, maxAvailable)}
                        className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-40"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="min-w-6 text-center text-xs font-semibold tabular-nums text-white">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        disabled={submitting || item.quantity >= maxAvailable}
                        onClick={() => onUpdateQty(item.sku, 1, maxAvailable)}
                        className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-40"
                        aria-label="Increase quantity"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <span className="text-sm font-semibold tabular-nums text-white">
                      {formatMoney({
                        amount: item.unitPrice.amount * item.quantity,
                        currency: item.unitPrice.currency,
                      })}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Checkout Details */}
          <div className="mt-4 space-y-3 border-t border-slate-800 pt-4">
            <div>
              <label
                htmlFor="customer-id"
                className="mb-1 block text-xs font-medium text-slate-400"
              >
                Customer ID
              </label>
              <input
                id="customer-id"
                type="text"
                required
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                disabled={submitting}
                placeholder="e.g. cust-101"
                className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 outline-none transition focus:border-indigo-500"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label
                  htmlFor="idempotency-key"
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-400"
                >
                  <KeyRound className="h-3.5 w-3.5 text-indigo-400" />
                  Idempotency Key
                </label>
                <button
                  type="button"
                  onClick={() => setIdempotencyKey(generateIdempotencyKey())}
                  disabled={submitting}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-400 transition hover:text-indigo-300 disabled:opacity-50"
                >
                  <RefreshCw className="h-3 w-3" />
                  New
                </button>
              </div>
              <input
                id="idempotency-key"
                type="text"
                value={idempotencyKey}
                onChange={(e) => setIdempotencyKey(e.target.value)}
                disabled={submitting}
                className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-300 outline-none transition focus:border-indigo-500"
              />
            </div>

            {checkoutError && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>{checkoutError}</span>
              </div>
            )}

            <div className="flex items-center justify-between pt-1 text-sm">
              <span className="text-slate-400">Subtotal</span>
              <span className="text-lg font-semibold tabular-nums text-white">
                {formatMoney({ amount: subtotalAmount, currency })}
              </span>
            </div>

            <button
              type="submit"
              disabled={submitting || !customerId.trim()}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Placing Order...
                </>
              ) : (
                'Place Order'
              )}
            </button>
          </div>
        </form>
      )}
    </aside>
  );
}
