import { Link } from 'react-router';
import { CheckCircle2, Download, PlayCircle, ShoppingCart } from 'lucide-react';
import { categoryLabel, formatINR } from '../../lib/format';
import VideoPreview from './VideoPreview';
import { useOwned } from '../../context/OwnedContext';
import { useOfferLive } from './OfferBanner';
import { adPrice, useAdOffer } from '../../context/AdOfferContext';

/** Product card for the landing page (violet night theme: dark glass with violet accents). */
export default function ProductCard({ product, onBuy, onCoupon, buying }) {
  // Offer price buyers get with any influencer's coupon
  const offer = product.couponPrice && product.couponPrice < product.price ? product.couponPrice : 0;
  // While the countdown offer card is showing, the "-x%" badge is hidden
  const offerLive = useOfferLive();
  const { owned } = useOwned();
  // Visitor came from an ad link: the offer price is the price, no code needed
  const adP = adPrice(useAdOffer(), product);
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
        <div className="mt-auto pt-3 sm:pt-4">
          {/* Price: actual price, plus the coupon offer when there is one (always one line) */}
          <div className="flex items-baseline gap-1.5 whitespace-nowrap sm:gap-2">
            {!ownedToken && adP ? (
              <>
                <span className="shrink-0 text-lg font-bold tracking-tight text-white sm:text-xl">{formatINR(adP)}</span>
                <span className="min-w-0 truncate text-[11px] font-medium text-violet-200/50 line-through sm:text-sm">{formatINR(product.price)}</span>
                {!offerLive && (
                  <span className="shrink-0 text-[10px] font-semibold text-violet-300 sm:text-xs">-{Math.round((1 - adP / product.price) * 100)}%</span>
                )}
              </>
            ) : (
              <span className="shrink-0 text-lg font-bold tracking-tight text-white sm:text-xl">{formatINR(product.price)}</span>
            )}
            {!ownedToken && !adP && offer > 0 && !offerLive && (
              <span className="min-w-0 truncate text-[10px] font-semibold text-violet-300 sm:text-xs">
                -{Math.round((1 - offer / product.price) * 100)}% with coupon
              </span>
            )}
          </div>
          {!ownedToken && !adP && offer > 0 && (
            <button
              type="button"
              onClick={onCoupon}
              className="mt-1 block text-left text-[11px] leading-snug text-violet-100/60 hover:text-violet-100 sm:text-xs"
            >
              Pay <b className="text-violet-300">{formatINR(offer)}</b> with a creator coupon ·{' '}
              <span className="whitespace-nowrap font-medium text-violet-300 underline underline-offset-2">Apply code</span>
            </button>
          )}

          {ownedToken ? (
            <div className="mt-3 flex flex-col gap-2">
              <Link
                to={`/order/${ownedToken}`}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-3 text-sm font-semibold text-white shadow-lg shadow-emerald-500/25 transition hover:bg-emerald-400"
              >
                <Download size={16} /> Open download
              </Link>
              {howToVideo && (
                <a
                  href={howToVideo}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-violet-300/30 bg-white/5 px-3 text-sm font-medium text-violet-100 transition hover:bg-white/15"
                >
                  <PlayCircle size={16} /> How to use
                </a>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={onBuy}
              disabled={buying}
              className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white shadow-lg shadow-violet-600/30 transition hover:bg-brand-700 active:scale-[0.98] disabled:cursor-wait disabled:opacity-70 sm:h-11"
            >
              {buying ? (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent" />
              ) : (
                <ShoppingCart size={16} />
              )}
              Buy now
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
