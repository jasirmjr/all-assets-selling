import { Link } from 'react-router';
import { CATEGORIES, formatINR } from '../../lib/format';
import Button from '../ui/Button';
import VideoPreview from './VideoPreview';

/** Product card for the landing page (violet night theme: dark glass with violet accents). */
export default function ProductCard({ product, onBuy, buying }) {
  // Offer price buyers get with any influencer's coupon
  const offer = product.couponPrice && product.couponPrice < product.price ? product.couponPrice : 0;

  return (
    <div className="glass group flex flex-col overflow-hidden rounded-2xl transition duration-300 hover:-translate-y-0.5 hover:border-violet-300/50 hover:shadow-[0_0_45px_-8px_rgba(168,85,247,0.7)]">
      <div className="relative">
        {/* Preview plays automatically; the link sits on top so the card stays clickable */}
        <VideoPreview src={product.previewVideo} title={product.title} background />
        <Link to={`/p/${product.slug}`} className="absolute inset-0" aria-label={product.title} />
      </div>
      <div className="flex flex-1 flex-col border-t border-violet-300/15 p-5">
        <p className="text-xs font-medium uppercase tracking-wide text-violet-300/80">{CATEGORIES[product.category]}</p>
        <Link to={`/p/${product.slug}`} className="mt-1 font-semibold leading-snug text-white hover:text-violet-200">
          {product.title}
        </Link>
        {product.shortDesc && <p className="mt-1.5 line-clamp-2 text-sm text-violet-100/60">{product.shortDesc}</p>}
        <div className="mt-auto flex items-center justify-between pt-5">
          <div>
            <span className="text-lg font-semibold text-white">{formatINR(product.price)}</span>
            {offer > 0 && (
              <p className="text-xs text-violet-100/60">
                <b className="text-violet-300">{formatINR(offer)}</b> with a creator coupon
              </p>
            )}
          </div>
          <Button size="sm" onClick={onBuy} loading={buying} className="shadow-lg shadow-violet-600/30">
            Buy now
          </Button>
        </div>
      </div>
    </div>
  );
}
