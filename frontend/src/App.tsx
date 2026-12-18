import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Package,
  RefreshCw,
  ShoppingBag,
  X,
} from 'lucide-react';
import {
  API_BASE_URL,
  ApiError,
  getHealth,
  getInventory,
  placeOrder,
  restockInventory,
  type OrderAction,
} from './api/client';
import { CartSidebar } from './components/CartSidebar';
import { OrderDetailDrawer } from './components/OrderDetailDrawer';
import { OrdersDashboard } from './components/OrdersDashboard';
import { ProductCatalog } from './components/ProductCatalog';
import { formatMoney } from './data/catalog';
import type {
  HealthResponse,
  InventoryStockItem,
  OrderDto,
  OrderItemDto,
} from './types/order';

type ActiveTab = 'storefront' | 'orders';

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('storefront');
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [inventory, setInventory] = useState<InventoryStockItem[]>([]);
  const [cart, setCart] = useState<OrderItemDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [lastOrder, setLastOrder] = useState<OrderDto | null>(null);
  const [ordersRefreshSignal, setOrdersRefreshSignal] = useState(0);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [restockingSku, setRestockingSku] = useState<string | null>(null);

  const loadInitialData = useCallback(async () => {
    setLoading(true);
    setHealthError(null);
    try {
      const [healthRes, inventoryRes] = await Promise.all([
        getHealth(),
        getInventory(),
      ]);
      setHealth(healthRes);
      if (!Array.isArray(inventoryRes?.items)) {
  throw new Error('Unexpected response from GET /inventory');
}
setInventory(inventoryRes.items);

    } catch (err) {
      setHealth(null);
      setHealthError(
        err instanceof Error ? err.message : 'Unable to reach OrderEngine API',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInitialData();
  }, [loadInitialData]);

  const handleAddToCart = (item: OrderItemDto) => {
    setCheckoutError(null);
    setCart((prev) => {
      const existing = prev.find((c) => c.sku === item.sku);
      if (existing) {
        return prev.map((c) =>
          c.sku === item.sku ? { ...c, quantity: c.quantity + 1 } : c,
        );
      }
      return [...prev, item];
    });
  };

  const handleUpdateQty = (
    sku: string,
    delta: number,
    maxAvailable: number,
  ) => {
    setCheckoutError(null);
    setCart((prev) =>
      prev
        .map((c) => {
          if (c.sku !== sku) return c;
          const nextQty = Math.min(c.quantity + delta, maxAvailable);
          return { ...c, quantity: nextQty };
        })
        .filter((c) => c.quantity > 0),
    );
  };

  const handleRemoveFromCart = (sku: string) => {
    setCheckoutError(null);
    setCart((prev) => prev.filter((c) => c.sku !== sku));
  };

  const handleClearCart = () => {
    setCheckoutError(null);
    setCart([]);
  };

  const handleCheckout = async (customerId: string, idempotencyKey: string) => {
    setSubmitting(true);
    setCheckoutError(null);
    try {
      const created = await placeOrder(
        { customerId, items: cart },
        idempotencyKey || undefined,
      );
      setLastOrder(created);
      setCart([]);

      const updatedInventory = await getInventory();
      setInventory(updatedInventory.items);
      setOrdersRefreshSignal((prev) => prev + 1);
    } catch (err) {
      if (err instanceof ApiError) {
        setCheckoutError(`${err.errorCode} (${err.statusCode}): ${err.message}`);
      } else {
        setCheckoutError(
          err instanceof Error ? err.message : 'Failed to place order',
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleOrderUpdated = async (_updated: OrderDto, action: OrderAction) => {
    setOrdersRefreshSignal((prev) => prev + 1);
    if (action === 'cancel') {
      const updatedInventory = await getInventory();
      setInventory(updatedInventory.items);
    }
  };

  const handleRestock = async (sku: string, quantity: number) => {
    setRestockingSku(sku);
    setHealthError(null);
    try {
      const updated = await restockInventory(sku, quantity);
      setInventory((prev) =>
        prev.map((item) => (item.sku === updated.sku ? updated : item)),
      );
    } catch (err) {
      setHealthError(
        err instanceof Error ? err.message : `Failed to restock ${sku}`,
      );
    } finally {
      setRestockingSku(null);
    }
  };

  const isHealthy = health?.status === 'ok';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400 ring-1 ring-indigo-500/30">
              <Package className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-semibold tracking-tight text-white">
                OrderEngine
              </h1>
              <p className="text-xs text-slate-400">
                Storefront &amp; Fulfillment Console
              </p>
            </div>
          </div>

          <nav className="flex items-center gap-1 rounded-xl bg-slate-900/90 p-1 ring-1 ring-slate-800">
            <button
              type="button"
              onClick={() => setActiveTab('storefront')}
              className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${
                activeTab === 'storefront'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <ShoppingBag className="h-4 w-4" />
              Storefront
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('orders')}
              className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${
                activeTab === 'orders'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <ClipboardList className="h-4 w-4" />
              Orders
            </button>
          </nav>

          <div className="flex items-center gap-2.5">
            <div
              className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium ring-1 ${
                isHealthy
                  ? 'bg-emerald-500/10 text-emerald-300 ring-emerald-500/30'
                  : 'bg-rose-500/10 text-rose-300 ring-rose-500/30'
              }`}
              title={`API: ${API_BASE_URL}`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  isHealthy ? 'animate-pulse bg-emerald-400' : 'bg-rose-400'
                }`}
              />
              <Activity className="h-3.5 w-3.5" />
              <span>
                {loading
                  ? 'Checking...'
                  : isHealthy
                    ? `API Online (${health.db ?? 'ok'})`
                    : 'API Offline'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => void loadInitialData()}
              disabled={loading}
              className="rounded-lg border border-slate-800 bg-slate-900 p-2 text-slate-300 transition hover:border-slate-700 hover:text-white disabled:opacity-50"
              title="Refresh API status & inventory"
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`}
              />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {healthError && (
          <div className="mb-6 flex items-start gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
            <div>
              <p className="font-medium">Cannot connect to OrderEngine backend</p>
              <p className="mt-0.5 text-rose-300/80">
                {healthError} — make sure{' '}
                <code className="rounded bg-rose-950/60 px-1.5 py-0.5 text-xs">
                  npm run dev
                </code>{' '}
                is running at <span className="font-mono">{API_BASE_URL}</span>.
              </p>
            </div>
          </div>
        )}

        {lastOrder && (
          <div className="mb-6 flex items-start justify-between gap-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-100">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
              <div>
                <p className="font-semibold text-white">
                  Order Confirmed —{' '}
                  <span className="font-mono text-emerald-300">
                    {lastOrder.id}
                  </span>
                </p>
                <p className="mt-0.5 text-xs text-emerald-200/80">
                  Customer:{' '}
                  <span className="font-medium">{lastOrder.customerId}</span> ·
                  Status: <span className="font-medium">{lastOrder.status}</span>{' '}
                  · Total:{' '}
                  <span className="font-semibold tabular-nums">
                    {formatMoney(lastOrder.total)}
                  </span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLastOrder(null)}
              className="rounded-lg p-1 text-emerald-300 transition hover:bg-emerald-500/20 hover:text-white"
              aria-label="Dismiss order confirmation"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {activeTab === 'storefront' ? (
          <div className="grid gap-8 lg:grid-cols-3">
            <section className="space-y-5 lg:col-span-2">
              <div className="flex items-end justify-between">
                <div>
                  <h2 className="text-2xl font-semibold tracking-tight text-white">
                    Storefront Catalog
                  </h2>
                  <p className="mt-1 text-sm text-slate-400">
                    Live stock synced from SQLite. Add items to build an order.
                  </p>
                </div>
                <span className="text-xs text-slate-500">
                  {inventory.length} SKU{inventory.length === 1 ? '' : 's'}
                </span>
              </div>

              <ProductCatalog
                inventory={inventory}
                cart={cart}
                onAdd={handleAddToCart}
                onUpdateQty={handleUpdateQty}
                onRestock={handleRestock}
                restockingSku={restockingSku}
              />
            </section>

            <div>
              <CartSidebar
                cart={cart}
                inventory={inventory}
                onUpdateQty={handleUpdateQty}
                onRemove={handleRemoveFromCart}
                onClear={handleClearCart}
                onCheckout={handleCheckout}
                submitting={submitting}
                checkoutError={checkoutError}
              />
            </div>
          </div>
        ) : (
          <OrdersDashboard
            refreshSignal={ordersRefreshSignal}
            onSelectOrder={(order) => setSelectedOrderId(order.id)}
          />
        )}
      </main>

      <OrderDetailDrawer
        orderId={selectedOrderId}
        onClose={() => setSelectedOrderId(null)}
        onOrderUpdated={(updated, action) =>
          void handleOrderUpdated(updated, action)
        }
      />
    </div>
  );
}

export default App;
