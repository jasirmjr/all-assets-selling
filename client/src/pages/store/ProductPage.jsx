import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowLeft, Download, ExternalLink, PlayCircle, ShoppingCart } from 'lucide-react';
import { useFetch } from '../../hooks/useFetch';
import { categoryLabel, formatINR } from '../../lib/format';
import VideoPreview from '../../components/store/VideoPreview';
import PackStrip, { otherPacks } from '../../components/store/PackStrip';
import { useBuyNow } from '../../hooks/useBuyNow';
import { useOwned } from '../../context/OwnedContext';
import { useOfferLive } from '../../components/store/OfferBanner';
import { adPrice, useAdOffer } from '../../context/AdOfferContext';
import { metaValue, trackMeta } from '../../lib/metaPixel';
import { api } from '../../api/client';
import Button from '../../components/ui/Button';
import { EmptyState, Spinner } from '../../components/ui/Card';

export default function ProductPage() {
  const { slug } = useParams();
  // Fresh state (coupon, form) for every pack, e.g. when opened from "More packs"
  return <ProductView key={slug} slug={slug} />;
}

function ProductView({ slug }) {
  const offerLive = useOfferLive(); // countdown offer showing: hide the "-x%" badge
  const adCode = useAdOffer();
  const { data, loading, error } = useFetch(`/products/${slug}`);
  const { data: store } = useFetch('/products');
  const { owned } = useOwned();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  // Meta: someone looked at this pack (once per pack page)
  const viewed = data?.product;
  useEffect(() => {
    if (!viewed) return;
    const price = adPrice(adCode, viewed) || viewed.price;
    trackMeta('ViewContent', { content_ids: [viewed.id], content_name: viewed.title, content_category: viewed.category, content_type: 'product', value: metaValue(price), currency: 'INR' });
  }, [viewed?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const { buy, buyingId, buyDialog } = useBuyNow();
  // Optional coupon — never required to buy
  const [showCoupon, setShowCoupon] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [coupon, setCoupon] = useState(null);
  const [couponError, setCouponError] = useState('');

  const applyCoupon = async (e) => {
    e.preventDefault();
    setCouponError('');
    try {
      const r = await api.post('/coupon/check', { code: couponInput.trim(), productId: data.product.id });
      if (r.valid) setCoupon(r);
      else setCouponError(r.error || 'This coupon code is not valid');
    } catch (err) {
      setCouponError(err.message);
    }
  };

  if (loading) return <Spinner />;
  if (error)
    return (
      <EmptyState
        title="Product not found"
        description="It may have been removed."
        action={<Link to="/" className="text-sm font-medium underline">Back to store</Link>}
      />
    );

  const p = data.product;
  const offer = p.couponPrice && p.couponPrice < p.price ? p.couponPrice : 0;
  const others = otherPacks(store?.products, p);
  const ownedItem = owned[p.id];
  const ownedToken = ownedItem?.token;
  const howToVideo = ownedItem?.howToVideo;
  // Came from an ad link: the offer price is the price, no coupon box
  const adP = ownedToken ? null : adPrice(adCode, p);
  const shownPrice = coupon ? coupon.amount : adP || p.price;

  return (
    <div className="mx-auto max-w-6xl px-4 py-3 sm:px-6 sm:py-6">
      <Link to="/" className="inline-flex items-center gap-1 text-xs text-zinc-500 sm:text-sm hover:text-zinc-900">
        <ArrowLeft size={15} /> All products
      </Link>

      {/* Selected pack: compact, side by side from tablet size up */}
      <div className="mt-2 grid grid-cols-1 gap-3 md:mt-4 md:grid-cols-2 md:items-start md:gap-10">
        <div className="min-w-0">
          <VideoPreview src={p.previewVideo} title={p.title} className="rounded-2xl shadow-lg shadow-brand-900/10" />
        </div>

        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">{categoryLabel(p.category)}</p>
          <h1 className="mt-0.5 text-xl sm:text-2xl font-semibold leading-tight tracking-tight">{p.title}</h1>
          {p.shortDesc && <p className="mt-1 line-clamp-2 text-sm leading-snug text-zinc-500 sm:mt-2 sm:line-clamp-none sm:text-[15px] sm:leading-relaxed">{p.shortDesc}</p>}

          {/* Price and Buy now on one row */}
          <div className="mt-3 flex items-center gap-4 sm:mt-4">
            <div className="flex shrink-0 flex-col leading-none">
              {shownPrice < p.price && (
                <span className="mb-1 flex items-center gap-1.5">
                  <span className="text-sm font-medium text-zinc-400 line-through decoration-2">{formatINR(p.price)}</span>
                  {adP && !offerLive && <span className="text-xs font-semibold text-brand-700">-{Math.round((1 - adP / p.price) * 100)}%</span>}
                </span>
              )}
              <span className={`text-3xl font-bold tracking-tight ${shownPrice < p.price ? 'text-brand-700' : 'text-zinc-900'}`}>
                {formatINR(shownPrice)}
              </span>
            </div>
            {!ownedToken && (
              <Button size="lg" className="min-w-0 flex-1 shadow-lg shadow-brand-600/25" loading={buyingId === p.id} onClick={() => buy(p, coupon?.code)}>
                <ShoppingCart size={18} /> Buy now
              </Button>
            )}
          </div>
          {ownedToken && (
            <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
              <p className="font-medium">You already own this pack.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link
                  to={`/order/${ownedToken}`}
                  className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 font-medium text-white hover:bg-emerald-700"
                >
                  <Download size={17} /> Open your download
                </Link>
                {howToVideo && (
                  <a
                    href={howToVideo}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-white px-4 font-medium text-emerald-800 hover:bg-emerald-100"
                  >
                    <PlayCircle size={17} /> How to use <ExternalLink size={14} className="opacity-70" />
                  </a>
                )}
              </div>
            </div>
          )}

          {/* Coupon: offer banner (or a small link when there's no offer) that opens the code box right here */}
          {!ownedToken && !adP && !coupon && !showCoupon && offer > 0 && (
            <button
              onClick={() => setShowCoupon(true)}
              className="mt-3 flex w-full items-center justify-between gap-3 rounded-xl bg-brand-50 px-4 py-2.5 text-left text-sm text-brand-800 ring-1 ring-inset ring-brand-100 hover:bg-brand-100"
            >
              <span>
                Have a creator's coupon? Pay only <b>{formatINR(offer)}</b>
              </span>
              {!offerLive && (
                <span className="shrink-0 rounded-full bg-brand-700 px-2 py-0.5 text-xs font-semibold text-brand-100">
                  -{Math.round((1 - offer / p.price) * 100)}%
                </span>
              )}
            </button>
          )}

          {!ownedToken && !adP && !coupon && showCoupon && (
            <form onSubmit={applyCoupon} className="mt-3">
              <div className="flex gap-2">
                <input
                  autoFocus
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Coupon code"
                  className="h-11 min-w-0 flex-1 rounded-xl border border-zinc-200 bg-white px-3 text-sm uppercase outline-none focus:border-brand-500"
                />
                <Button type="submit" variant="secondary" className="h-11" disabled={!couponInput.trim()}>Apply</Button>
              </div>
              {couponError && <p className="mt-1 text-xs text-red-600">{couponError}</p>}
            </form>
          )}

          {coupon && (
            <div className="mt-3 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
              <span>
                <b>{coupon.code}</b> applied — you pay <b>{formatINR(coupon.amount)}</b>
              </span>
              <button onClick={() => setCoupon(null)} className="text-xs underline">Remove</button>
            </div>
          )}

          {!ownedToken && !coupon && !showCoupon && !offer && (
            <button onClick={() => setShowCoupon(true)} className="mt-2 block w-full text-center text-xs text-zinc-500 underline">
              Have a coupon code?
            </button>
          )}

          {!ownedToken && (
            <p className="mt-2 text-center text-xs text-zinc-500 sm:mt-3">
              Bought this before?{' '}
              <Link to="/downloads" className="font-medium text-brand-700 underline">
                Restore your purchases
              </Link>
            </p>
          )}

        </div>
      </div>

      <PackStrip products={others} />
      {buyDialog}
    </div>
  );
}
