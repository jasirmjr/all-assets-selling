import { Link } from 'react-router';
import { CheckCircle2, ChevronRight, Film } from 'lucide-react';
import { formatINR } from '../../lib/format';
import { embedUrl, thumbnailUrl } from '../../lib/video';
import { useOwned } from '../../context/OwnedContext';

/** The store's other packs: same category first, then the rest in featured order. */
export function otherPacks(all, product) {
  const others = (all || []).filter((p) => p.id !== product.id);
  return [...others.filter((p) => p.category === product.category), ...others.filter((p) => p.category !== product.category)];
}

/** Small preview: image for YouTube/Drive, the muted video for uploads, icon otherwise. */
function Thumb({ product }) {
  const img = product.thumbnail || thumbnailUrl(product.previewVideo);
  const src = product.previewVideo;
  const box = 'aspect-video w-full overflow-hidden bg-brand-900';
  if (img) return <img src={img} alt="" loading="lazy" className={`${box} object-cover`} />;
  // Uploaded video: play it muted like the homepage cards (a paused first frame shows blank on many phones)
  if (src && !embedUrl(src)) {
    return <video src={src} autoPlay muted loop playsInline preload="metadata" className={`${box} object-cover`} />;
  }
  return (
    <div className={`${box} grid place-items-center text-brand-300`}>
      <Film size={20} strokeWidth={1.5} />
    </div>
  );
}

/**
 * Compact, sideways-scrolling row of the store's other packs right under the selected pack,
 * so they're close by when someone lands on a product page (e.g. from an influencer's link).
 */
export default function PackStrip({ products }) {
  const { owned } = useOwned();
  if (!products.length) return null;

  return (
    <section className="mt-6 border-t border-zinc-100 pt-5" aria-label="More packs">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">More packs</p>
        <span className="flex items-center gap-0.5 text-xs text-zinc-400">
          Swipe <ChevronRight size={13} />
        </span>
      </div>
      <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:thin] sm:-mx-6 sm:px-6">
        {products.map((p) => {
          const offer = p.couponPrice && p.couponPrice < p.price ? p.couponPrice : 0;
          return (
            <Link
              key={p.id}
              to={`/p/${p.slug}`}
              className="group w-36 shrink-0 snap-start overflow-hidden rounded-xl bg-white ring-1 ring-zinc-200 transition hover:-translate-y-0.5 hover:shadow-md hover:ring-brand-300 sm:w-44"
            >
              <Thumb product={p} />
              <div className="p-2.5">
                <p className="line-clamp-2 text-xs font-semibold leading-snug text-zinc-900 group-hover:text-brand-700 sm:text-[13px]">{p.title}</p>
                <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs">
                  {owned[p.id] ? (
                    <span className="inline-flex items-center gap-1 font-medium text-emerald-600">
                      <CheckCircle2 size={12} /> Purchased
                    </span>
                  ) : (
                    <>
                      <span className="font-semibold text-zinc-900">{formatINR(p.price)}</span>
                      {offer > 0 && <span className="text-brand-700">{formatINR(offer)} with coupon</span>}
                    </>
                  )}
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

/**
 * Phone-only version: small side-by-side tiles placed right under the Buy button,
 * so the other packs are visible on the first screen without scrolling.
 */
export function PackStripCompact({ products, className = '' }) {
  const { owned } = useOwned();
  if (!products.length) return null;

  return (
    <section className={className} aria-label="More packs">
      <div className="mb-1.5 flex items-center justify-between">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">More packs</p>
        {products.length > 1 && (
          <span className="flex items-center gap-0.5 text-[11px] text-zinc-400">
            Swipe <ChevronRight size={12} />
          </span>
        )}
      </div>
      <div className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {products.map((p) => {
          const offer = p.couponPrice && p.couponPrice < p.price ? p.couponPrice : 0;
          return (
            <Link
              key={p.id}
              to={`/p/${p.slug}`}
              className="flex w-60 shrink-0 snap-start items-center gap-2.5 rounded-xl bg-white p-1.5 pr-3 ring-1 ring-zinc-200 active:bg-zinc-50"
            >
              <div className="w-20 shrink-0 overflow-hidden rounded-lg">
                <Thumb product={p} />
              </div>
              <div className="min-w-0">
                <p className="line-clamp-2 text-xs font-semibold leading-snug text-zinc-900">{p.title}</p>
                <p className="mt-0.5 truncate text-[11px]">
                  {owned[p.id] ? (
                    <span className="inline-flex items-center gap-1 font-medium text-emerald-600">
                      <CheckCircle2 size={11} /> Purchased
                    </span>
                  ) : (
                    <>
                      <span className="font-semibold text-zinc-900">{formatINR(p.price)}</span>
                      {offer > 0 && <span className="text-brand-700"> · {formatINR(offer)} with coupon</span>}
                    </>
                  )}
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
