import { Link } from 'react-router';
import { CATEGORIES, formatINR } from '../../lib/format';
import Button from '../ui/Button';
import VideoPreview from './VideoPreview';

export default function ProductCard({ product, onBuy, buying }) {
  // Offer price buyers get with any influencer's coupon
  const offer = product.couponPrice && product.couponPrice < product.price ? product.couponPrice : 0;
  const off = offer ? Math.round((1 - offer / product.price) * 100) : 0;

  return (
    <div className="group flex flex-col overflow-hidden rounded-2xl border border-brand-100 bg-white transition hover:border-brand-300 hover:shadow-lg hover:shadow-brand-900/5">
      <div className="relative">
        {/* Preview plays automatically; the link sits on top so the card stays clickable */}
        <VideoPreview src={product.previewVideo} title={product.title} background />
        <Link to={`/p/${product.slug}`} className="absolute inset-0" aria-label={product.title} />
        {off > 0 && (
          <span className="pointer-events-none absolute right-3 top-3 rounded-full bg-brand-800 px-2.5 py-1 text-xs font-semibold text-brand-100 shadow-sm">
            -{off}% with coupon
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <p className="text-xs font-medium uppercase tracking-wide text-brand-500">{CATEGORIES[product.category]}</p>
        <Link to={`/p/${product.slug}`} className="mt-1 font-semibold leading-snug text-brand-900 hover:underline">
          {product.title}
        </Link>
        {product.shortDesc && <p className="mt-1.5 line-clamp-2 text-sm text-zinc-500">{product.shortDesc}</p>}
        <div className="mt-auto flex items-center justify-between pt-5">
          <div>
            <span className="text-lg font-semibold text-brand-900">{formatINR(product.price)}</span>
            {offer > 0 && (
              <p className="text-xs text-zinc-500">
                <b className="text-brand-600">{formatINR(offer)}</b> with a creator coupon
              </p>
            )}
          </div>
          <Button size="sm" onClick={onBuy} loading={buying}>
            Buy now
          </Button>
        </div>
      </div>
    </div>
  );
}
