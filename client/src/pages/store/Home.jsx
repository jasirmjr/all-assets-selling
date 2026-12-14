import { useMemo, useState } from 'react';
import { useFetch } from '../../hooks/useFetch';
import { CATEGORIES, categoryLabel } from '../../lib/format';
import ProductCard from '../../components/store/ProductCard';
import { useBuyNow } from '../../hooks/useBuyNow';
import { EmptyState, ErrorBox, Spinner } from '../../components/ui/Card';

// Sort: plain text dropdown, no box
const SELECT =
  'cursor-pointer appearance-none bg-transparent pr-1 text-right text-sm font-medium text-violet-200/50 outline-none transition hover:text-white focus-visible:text-white [&>option]:bg-[#140b24] [&>option]:text-white';

const SORTS = {
  featured: { label: 'Featured', fn: () => 0 },
  priceAsc: { label: 'Price: low to high', fn: (a, b) => a.price - b.price },
  priceDesc: { label: 'Price: high to low', fn: (a, b) => b.price - a.price },
  offer: { label: 'Biggest coupon discount', fn: (a, b) => discount(b) - discount(a) },
  name: { label: 'Name: A to Z', fn: (a, b) => a.title.localeCompare(b.title) },
};

function discount(p) {
  return p.couponPrice && p.couponPrice < p.price ? 1 - p.couponPrice / p.price : 0;
}

export default function Home() {
  const [category, setCategory] = useState('');
  const [sort, setSort] = useState('featured');
  const { buy, buyingId, buyDialog } = useBuyNow();
  // Load everything once; category filtering and sorting happen instantly in the browser
  const { data, loading, error } = useFetch('/products');
  const all = data?.products || [];

  const counts = useMemo(() => {
    const c = { '': all.length };
    for (const p of all) c[p.category] = (c[p.category] || 0) + 1;
    return c;
  }, [all]);

  const products = useMemo(() => {
    return all.filter((p) => !category || p.category === category).sort(SORTS[sort].fn);
  }, [all, category, sort]);

  // Only show categories that have products (plus "All")
  // Built-in categories first, then any the admin added (stored by name), A to Z
  const custom = Object.keys(counts)
    .filter((k) => k && !CATEGORIES[k])
    .sort((a, b) => a.localeCompare(b));
  // Category row
  const tabs = [
    ['', 'All'],
    ...Object.entries(CATEGORIES).filter(([k]) => counts[k]),
    ...custom.map((k) => [k, categoryLabel(k)]),
  ];

  return (
    <>
      <section className="px-3 pb-12 pt-6 sm:px-5 sm:pt-8 lg:px-8">
        <h1 className="sr-only">Creator assets: AI skills, editing packs, motion templates and colour presets</h1>
        {/* Filters: every category as plain text in one row (scrolls sideways when there are many), sort on the right */}
        <div className="flex items-center gap-4 border-b border-white/10">
          <div
            role="tablist"
            aria-label="Category"
            className="flex min-w-0 flex-1 gap-6 overflow-x-auto py-3 [scrollbar-width:none] sm:gap-8 [&::-webkit-scrollbar]:hidden"
          >
            {tabs.map(([key, label]) => {
              const active = category === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCategory(key)}
                  className={`shrink-0 whitespace-nowrap text-sm transition ${
                    active ? 'font-semibold text-white' : 'font-medium text-violet-200/40 hover:text-violet-100/80'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort by" className={`${SELECT} shrink-0`}>
            {Object.entries(SORTS).map(([k, s]) => (
              <option key={k} value={k}>{s.label}</option>
            ))}
          </select>
        </div>

        <div className="h-4 sm:h-6" />

        <ErrorBox error={error} />
        {loading ? (
          <div className="glass rounded-2xl">
            <Spinner />
          </div>
        ) : products.length ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4 2xl:grid-cols-5">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} onBuy={() => buy(p)} onCoupon={() => buy(p, undefined, { openCoupon: true })} buying={buyingId === p.id} />
            ))}
          </div>
        ) : (
          <div className="glass rounded-2xl [&_p]:text-violet-100">
            <EmptyState title="No products here yet" description="Check back soon." />
          </div>
        )}
      </section>
      {buyDialog}
    </>
  );
}

