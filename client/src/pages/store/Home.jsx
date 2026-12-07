import { useState } from 'react';
import { useFetch } from '../../hooks/useFetch';
import { CATEGORIES } from '../../lib/format';
import ProductCard from '../../components/store/ProductCard';
import { useBuyNow } from '../../hooks/useBuyNow';
import { EmptyState, ErrorBox, Spinner } from '../../components/ui/Card';

export default function Home() {
  const [category, setCategory] = useState('');
  const { buy, buyingId } = useBuyNow();
  const { data, loading, error } = useFetch(`/products${category ? `?category=${category}` : ''}`);

  return (
    <>
      <section className="bg-brand-800">
        <div className="mx-auto max-w-6xl px-4 py-16 text-center sm:px-6 sm:py-20">
          <p className="text-sm font-medium text-brand-300">Claude Skills · Premiere Pro · After Effects · Lightroom</p>
          <h1 className="mx-auto mt-3 max-w-2xl text-4xl font-semibold tracking-tight text-brand-50 sm:text-5xl">
            Creator assets that save you hours.
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-brand-200">
            Watch the preview, buy in one click, download instantly.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="mb-8 flex gap-2 overflow-x-auto pb-1">
          {[['', 'All'], ...Object.entries(CATEGORIES)].map(([key, label]) => (
            <button
              key={key}
              onClick={() => setCategory(key)}
              className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition ${
                category === key ? 'bg-brand-700 text-white' : 'bg-white text-brand-700 ring-1 ring-inset ring-brand-100 hover:bg-brand-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <ErrorBox error={error} />
        {loading ? (
          <Spinner />
        ) : data?.products.length ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {data.products.map((p) => (
              <ProductCard key={p.id} product={p} onBuy={() => buy(p)} buying={buyingId === p.id} />
            ))}
          </div>
        ) : (
          <EmptyState title="No products here yet" description="Check back soon." />
        )}
      </section>
    </>
  );
}
