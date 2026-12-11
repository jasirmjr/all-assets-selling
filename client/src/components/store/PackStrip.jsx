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
 * The store's other packs under the selected pack: big swipeable cards on phones, a grid from
 * tablet size up, so they're close by when someone lands on a product page (e.g. from an influencer's link).
 */
export default function PackStrip({ products }) {
  const { owned } = useOwned();
  if (!products.length) return null;

  return (
    <section className="mt-6 border-t border-zinc-200/70 pt-5 md:mt-8 md:pt-6" aria-label="More packs">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-semibold">More packs</h2>
        {products.length > 1 && (
          <span className="flex items-center gap-0.5 text-xs text-zinc-400 md:hidden">
            Swipe <ChevronRight size={13} />
          </span>
        )}
      </div>
      {/* Phones: big swipeable cards (about 1.5 on screen). Tablets and up: a grid */}
      <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:-mx-6 sm:px-6 md:mx-0 md:grid md:grid-cols-3 md:gap-4 md:overflow-visible md:px-0 md:pb-0 lg:grid-cols-5 [&::-webkit-scrollbar]:hidden">
        {products.map((p) => {
          const offer = p.couponPrice && p.couponPrice < p.price ? p.couponPrice : 0;
          return (
            <Link
              key={p.id}
              to={`/p/${p.slug}`}
              className="group w-[64%] shrink-0 snap-start overflow-hidden rounded-xl md:w-auto md:min-w-0 bg-white ring-1 ring-zinc-200 transition hover:-translate-y-0.5 hover:shadow-md hover:ring-brand-300"
            >
              <Thumb product={p} />
              <div className="p-3 md:p-2.5">
                <p className="line-clamp-2 text-sm font-semibold leading-snug text-zinc-900 group-hover:text-brand-700 md:text-[13px]">{p.title}</p>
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
