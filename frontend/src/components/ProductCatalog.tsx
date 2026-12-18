import { Minus, PackageCheck, Plus, ShoppingCart } from 'lucide-react';
import { formatMoney, getProductMeta } from '../data/catalog';
import type { InventoryStockItem, OrderItemDto } from '../types/order';

interface ProductCatalogProps {
  inventory: InventoryStockItem[];
  cart: OrderItemDto[];
  onAdd: (item: OrderItemDto) => void;
  onUpdateQty: (sku: string, delta: number, maxAvailable: number) => void;
  onRestock: (sku: string, quantity: number) => Promise<void>;
  restockingSku: string | null;
}

export function ProductCatalog({
  inventory,
  cart,
  onAdd,
  onUpdateQty,
  onRestock,
  restockingSku,
}: ProductCatalogProps) {
  if (inventory.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-10 text-center text-sm text-slate-400">
        No inventory SKUs found. Make sure the backend is running.
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {inventory.map((stock) => {
        const meta = getProductMeta(stock.sku);
        const inCart = cart.find((c) => c.sku === stock.sku);
        const qtyInCart = inCart?.quantity ?? 0;
        const isOut = stock.available === 0;
        const isLow = stock.available > 0 && stock.available <= 3;

        return (
          <article
            key={stock.sku}
            className="group flex flex-col justify-between rounded-2xl border border-slate-800/90 bg-slate-900/60 p-5 transition duration-200 hover:border-indigo-500/40 hover:bg-slate-900"
          >
            <div>
              {/* Top Gradient Visual Header */}
              <div
                className={`mb-4 flex items-center justify-between rounded-xl bg-gradient-to-br p-3.5 ring-1 ring-white/5 ${meta.accent}`}
              >
                <span className="font-mono text-xs font-semibold tracking-wide">
                  {stock.sku}
                </span>
                <span className="rounded-full bg-slate-950/60 px-2.5 py-0.5 text-[11px] font-medium text-slate-300">
                  {meta.category}
                </span>
              </div>

              <h3 className="text-base font-semibold text-white">
                {meta.name}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
                {meta.description}
              </p>
            </div>

            <div className="mt-5 border-t border-slate-800/80 pt-4">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xl font-semibold tabular-nums text-white">
                  {formatMoney(meta.unitPrice)}
                </span>

                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                    isOut
                      ? 'bg-rose-500/15 text-rose-300'
                      : isLow
                        ? 'bg-amber-500/15 text-amber-300'
                        : 'bg-emerald-500/15 text-emerald-300'
                  }`}
                >
                  <PackageCheck className="h-3.5 w-3.5" />
                  {isOut ? 'Out of stock' : `${stock.available} left`}
                </span>
              </div>

              {qtyInCart === 0 ? (
                <button
                  type="button"
                  disabled={isOut}
                  onClick={() =>
                    onAdd({
                      sku: meta.sku,
                      name: meta.name,
                      quantity: 1,
                      unitPrice: meta.unitPrice,
                    })
                  }
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
                >
                  <ShoppingCart className="h-4 w-4" />
                  {isOut ? 'Unavailable' : 'Add to Cart'}
                </button>
              ) : (
                <div className="flex items-center justify-between rounded-xl bg-slate-950 p-1 ring-1 ring-indigo-500/40">
                  <button
                    type="button"
                    onClick={() => onUpdateQty(stock.sku, -1, stock.available)}
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 transition hover:bg-slate-800 hover:text-white"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="text-sm font-semibold tabular-nums text-white">
                    {qtyInCart} in cart
                  </span>
                  <button
                    type="button"
                    disabled={qtyInCart >= stock.available}
                    onClick={() => onUpdateQty(stock.sku, 1, stock.available)}
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 transition hover:bg-slate-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                    aria-label="Increase quantity"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              )}

              <button
                type="button"
                disabled={restockingSku === stock.sku}
                onClick={() => void onRestock(stock.sku, 5)}
                className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-emerald-500/40 hover:text-emerald-300 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                {restockingSku === stock.sku ? 'Restocking...' : 'Restock +5'}
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}
