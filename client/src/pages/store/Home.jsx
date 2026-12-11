import { useMemo, useState } from 'react';
import { Clapperboard, Film, Palette, Bot, LayoutGrid, Package } from 'lucide-react';
import { useFetch } from '../../hooks/useFetch';
import { CATEGORIES, categoryLabel } from '../../lib/format';
import ProductCard from '../../components/store/ProductCard';
import { useBuyNow } from '../../hooks/useBuyNow';
import { EmptyState, ErrorBox, Spinner } from '../../components/ui/Card';

const CATEGORY_ICONS = {
  '': LayoutGrid,
  CLAUDE_SKILL: Bot,
  PREMIERE_PACK: Clapperboard,
  AFTER_EFFECTS_PACK: Film,
  LIGHTROOM_LUT: Palette,
  OTHER: Package,
};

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
  const tabs = [
    ['', 'All'],
    ...Object.entries(CATEGORIES).filter(([k]) => counts[k]),
    ...custom.map((k) => [k, categoryLabel(k)]),
  ];

  return (
    <>
      {/* Full-width banner with violet light glowing behind the heading */}
      <section className="violet-glow relative overflow-hidden border-b border-violet-400/20">
        <div className="pointer-events-none absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-gradient-to-b from-fuchsia-300/80 via-violet-400/30 to-transparent" />
        <div className="mx-auto max-w-6xl px-4 py-12 text-center sm:px-6 sm:py-14">
          <h1 className="font-display relative text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl">
            Creator assets that save you hours.
          </h1>
          <p className="relative mx-auto mt-4 max-w-2xl text-violet-200/75">
            Ready-made AI skills, editing packs, motion templates and colour presets built by working creators.
            Watch the preview, buy in one click and start using it today.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-3 pb-12 pt-6 sm:px-6 sm:pt-8">
        {/* Filter toolbar: categories + sort */}
        <div className="glass flex flex-col gap-2 rounded-2xl px-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="-mx-3 flex gap-1 overflow-x-auto px-3 [scrollbar-width:none] lg:mx-0 lg:px-0 [&::-webkit-scrollbar]:hidden">
            {tabs.map(([key, label]) => {
              const Icon = CATEGORY_ICONS[key] || Package;
              const active = category === key;
              return (
                <button
                  key={key}
                  onClick={() => setCategory(key)}
                  className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-3.5 text-sm font-semibold transition sm:gap-2 sm:px-4 sm:py-4 ${
                    active ? 'border-violet-400 text-white' : 'border-transparent text-violet-200/60 hover:border-violet-400/40 hover:text-white'
                  }`}
                >
                  <Icon size={16} className={active ? 'text-violet-300' : 'text-violet-300/50'} />
                  {label}
                  <span className={`text-xs font-medium ${active ? 'text-violet-300' : 'text-violet-300/40'}`}>{counts[key] || 0}</span>
                </button>
              );
            })}
          </div>
          <label className="flex items-center gap-2 pb-3 text-sm text-violet-200/60 lg:pb-0">
            <span className="whitespace-nowrap">Sort by</span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="h-10 rounded-xl border border-white/10 bg-white/5 px-3 text-sm font-medium text-white outline-none focus:border-violet-400 [&>option]:bg-[#140b24]"
            >
              {Object.entries(SORTS).map(([k, s]) => (
                <option key={k} value={k}>{s.label}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="h-4 sm:h-6" />

        <ErrorBox error={error} />
        {loading ? (
          <div className="glass rounded-2xl">
            <Spinner />
          </div>
        ) : products.length ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4 lg:gap-5">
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

