import type { MoneyDto } from '../types/order';

export interface ProductMeta {
    sku: string;
    name: string;
    category: string;
    description: string;
    unitPrice: MoneyDto;
    accent: string;
}

const CATALOG_MAP: Record<string, ProductMeta> = {
    'SKU-1': {
        sku: 'SKU-1',
        name: 'Keychron Pro Mechanical Keyboard',
        category: 'Peripherals',
        description: 'Hot-swappable tactile switches with CNC aluminum frame.',
        unitPrice: { amount: 12900, currency: 'USD' },
        accent: 'from-indigo-500/20 to-violet-500/10 text-indigo-300',
    },
    'SKU-2': {
        sku: 'SKU-2',
        name: 'Logi Studio Wireless Mouse',
        category: 'Peripherals',
        description: '8000 DPI optical sensor with magnetic MagSpeed scroll wheel.',
        unitPrice: { amount: 7900, currency: 'USD' },
        accent: 'from-emerald-500/20 to-teal-500/10 text-emerald-300',
    },
    'SKU-3': {
        sku: 'SKU-3',
        name: 'Anker Thunderbolt 4 Dock',
        category: 'Accessories',
        description: '11-in-1 workstation hub wit 96W host charging.',
        unitPrice: { amount: 18900, currency: 'USD' },
        accent: 'from-sky-500/20 to-cyan-500/10 text-sky-300',
    },
};

export function getProductMeta(sku: string): ProductMeta {
    return (
        CATALOG_MAP[sku] ?? {
            sku,
            name: `Product ${sku}`,
            category: 'General',
            description: 'Live inventory item synced from OrderEngine SQLite.',
            unitPrice: { amount: 2500, currency: 'USD' },
            accent: 'from-slate-500/20 to-slate-600/10 text-slate-300',
        }
    );
}

export function formatMoney(money: MoneyDto): string {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: money.currency,
    }).format(money.amount / 100);
}