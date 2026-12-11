import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import ProductCard from './ProductCard';

/** The store's other packs: same category first, then the rest in featured order. */
export function otherPacks(all, product) {
  const others = (all || []).filter((p) => p.id !== product.id);
  return [...others.filter((p) => p.category === product.category), ...others.filter((p) => p.category !== product.category)];
}

/**
 * Full "More packs" grid under a product page, so a visitor who lands on one pack
 * (e.g. from an influencer's link) sees the rest of the store with full details.
 */
export default function MorePacks({ products: list, buy, buyingId }) {
  if (!list.length) return null;

  return (
    // Dark violet band so the homepage cards look as they do in the store
    <section className="theme-violet mt-16 border-t border-violet-400/20" style={{ backgroundAttachment: 'scroll' }}>
      <div className="mx-auto max-w-6xl px-3 py-10 sm:px-6 sm:py-14">
        <div className="mb-5 flex items-end justify-between gap-4 px-1 sm:mb-8">
          <div>
            <h2 className="font-display text-xl font-bold tracking-tight text-white sm:text-2xl">More packs you might like</h2>
            <p className="mt-1 text-sm text-violet-200/70">Skills, editing packs and presets from the same store.</p>
          </div>
          <Link to="/" className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-violet-200 hover:text-white">
            View all <ArrowRight size={15} />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-3">
          {list.map((p) => (
            <ProductCard key={p.id} product={p} onBuy={() => buy(p)} buying={buyingId === p.id} />
          ))}
        </div>
      </div>
    </section>
  );
}
