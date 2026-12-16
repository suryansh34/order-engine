import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ClipboardList,
  Package,
  RefreshCw,
  ShoppingBag,
} from 'lucide-react';
import { API_BASE_URL, getHealth, getInventory } from './api/client';
import type { HealthResponse, InventoryStockItem } from './types/order';

type ActiveTab = 'storefront' | 'orders';

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('storefront');
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [inventory, setInventory] = useState<InventoryStockItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadInitialData = useCallback(async () => {
    setLoading(true);
    setHealthError(null);
    try {
      const [healthRes, inventoryRes] = await Promise.all([
        getHealth(),
        getInventory(),
      ]);
      setHealth(healthRes);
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

          {/* Navigation Tabs */}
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

          {/* Live Backend Health Pill */}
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

        {activeTab === 'storefront' ? (
          <section className="space-y-6">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
              <div>
                <h2 className="text-2xl font-semibold tracking-tight text-white">
                  Live Inventory Feed
                </h2>
                <p className="mt-1 text-sm text-slate-400">
                  Connected to <span className="font-mono text-slate-300">GET /inventory</span>.
                  We&apos;ll turn these into full product cards + cart on Day 2.
                </p>
              </div>
              <span className="text-xs text-slate-500">
                {inventory.length} SKU{inventory.length === 1 ? '' : 's'} loaded
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {inventory.map((item) => (
                <div
                  key={item.sku}
                  className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 transition hover:border-indigo-500/40"
                >
                  <div className="flex items-center justify-between">
                    <span className="rounded-lg bg-slate-800 px-2.5 py-1 font-mono text-xs font-medium text-indigo-300">
                      {item.sku}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        item.available > 0
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-rose-500/15 text-rose-300'
                      }`}
                    >
                      {item.available > 0 ? 'In Stock' : 'Out of Stock'}
                    </span>
                  </div>
                  <p className="mt-4 text-3xl font-semibold tabular-nums text-white">
                    {item.available}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Units available in SQLite
                  </p>
                </div>
              ))}
            </div>
          </section>
        ) : (
          <section className="rounded-2xl border border-slate-800 bg-slate-900/50 p-10 text-center">
            <ClipboardList className="mx-auto h-10 w-10 text-slate-500" />
            <h2 className="mt-3 text-lg font-semibold text-white">
              Orders Dashboard Coming on Day 4
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Here you&apos;ll filter orders, inspect domain event timelines, and
              trigger Pay / Fulfill / Ship / Cancel actions.
            </p>
          </section>
        )}
      </main>
    </div>
  );
}

export default App;