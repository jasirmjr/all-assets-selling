import { Link } from 'react-router';
import { CheckCircle2, PlayCircle } from 'lucide-react';
import { categoryLabel, formatINR } from '../../lib/format';
import Button from '../ui/Button';
import VideoPreview from './VideoPreview';
import { useOwned } from '../../context/OwnedContext';

/** Product card for the landing page (violet night theme: dark glass with violet accents). */
export default function ProductCard({ product, onBuy, onCoupon, buying }) {
  // Offer price buyers get with any influencer's coupon
  const offer = product.couponPrice && product.couponPrice < product.price ? product.couponPrice : 0;
  const { owned } = useOwned();
  const ownedItem = owned[product.id];
  const ownedToken = ownedItem?.token;
  const howToVideo = ownedItem?.howToVideo;

  return (
    <div className="glass group flex flex-col overflow-hidden rounded-2xl transition duration-300 hover:-translate-y-0.5 hover:border-violet-300/50 hover:shadow-[0_0_45px_-8px_rgba(168,85,247,0.7)]">
      <div className="relative">
        {/* Preview plays automatically; the link sits on top so the card stays clickable */}
        <VideoPreview src={product.previewVideo} title={product.title} background />
        <Link to={`/p/${product.slug}`} className="absolute inset-0" aria-label={product.title} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col border-t border-violet-300/15 p-3 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <p className="truncate text-[10px] font-medium uppercase tracking-wide text-violet-300/80 sm:text-xs">{categoryLabel(product.category)}</p>
          {ownedToken && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-300 sm:px-2.5 sm:text-[11px] ring-1 ring-inset ring-emerald-400/30">
              <CheckCircle2 size={12} /> Purchased
            </span>
          )}
        </div>
        <Link to={`/p/${product.slug}`} className="mt-1 line-clamp-2 text-sm font-semibold leading-snug text-white hover:text-violet-200 sm:text-base">
          {product.title}
        </Link>
        {product.shortDesc && <p className="mt-1 line-clamp-2 text-xs text-violet-100/60 sm:mt-1.5 sm:text-sm">{product.shortDesc}</p>}
        <div className="mt-auto flex flex-col gap-2.5 pt-3 sm:flex-row sm:items-center sm:justify-between sm:pt-5">
          <div className="min-w-0">
            <span className="text-base font-semibold text-white sm:text-lg">{formatINR(product.price)}</span>
            {!ownedToken && offer > 0 && (
              <button
                type="button"
                onClick={onCoupon}
                className="block text-left text-[11px] leading-snug text-violet-100/60 hover:text-violet-100 sm:text-xs"
              >
                <b className="text-violet-300">{formatINR(offer)}</b> with a creator coupon{' '}
                <span className="whitespace-nowrap font-medium text-violet-300 underline underline-offset-2">Apply code</span>
              </button>
            )}
          </div>
          {ownedToken ? (
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
              {howToVideo && (
                <a
                  href={howToVideo}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-violet-300/30 bg-white/10 px-3 text-xs font-medium text-violet-100 transition hover:bg-white/20"
                >
                  <PlayCircle size={14} /> How to use
                </a>
              )}
              <Link
                to={`/order/${ownedToken}`}
                className="inline-flex h-9 items-center justify-center whitespace-nowrap rounded-lg bg-emerald-500 px-3 text-xs font-medium text-white shadow-lg shadow-emerald-500/30 hover:bg-emerald-600 sm:text-sm"
              >
                Open download
              </Link>
            </div>
          ) : (
            <Button size="sm" onClick={onBuy} loading={buying} className="w-full shadow-lg shadow-violet-600/30 sm:w-auto">
              Buy now
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
