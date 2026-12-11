import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowLeft, Download, ExternalLink, PlayCircle, ShieldCheck, Zap } from 'lucide-react';
import { useFetch } from '../../hooks/useFetch';
import { categoryLabel, formatINR } from '../../lib/format';
import VideoPreview from '../../components/store/VideoPreview';
import PackStrip, { PackStripCompact, otherPacks } from '../../components/store/PackStrip';
import { useBuyNow } from '../../hooks/useBuyNow';
import { useOwned } from '../../context/OwnedContext';
import { api } from '../../api/client';
import Button from '../../components/ui/Button';
import { EmptyState, Spinner } from '../../components/ui/Card';

export default function ProductPage() {
  const { slug } = useParams();
  // Fresh state (coupon, form) for every pack, e.g. when opened from "More packs"
  return <ProductView key={slug} slug={slug} />;
}

function ProductView({ slug }) {
  const { data, loading, error } = useFetch(`/products/${slug}`);
  const { data: store } = useFetch('/products');
  const { owned } = useOwned();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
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

  return (
    <div className="mx-auto max-w-6xl px-4 py-4 sm:px-6 sm:py-6">
      <Link to="/" className="inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-900">
        <ArrowLeft size={15} /> All products
      </Link>

      {/* Selected pack: compact, side by side from tablet size up */}
      <div className="mt-3 grid grid-cols-1 gap-4 md:mt-4 md:grid-cols-2 md:items-start md:gap-10">
        <div className="min-w-0">
          <VideoPreview src={p.previewVideo} title={p.title} className="rounded-2xl shadow-lg shadow-brand-900/10" />
        </div>

        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">{categoryLabel(p.category)}</p>
          <h1 className="mt-1 text-xl font-semibold tracking-tight sm:text-2xl">{p.title}</h1>
          {p.shortDesc && <p className="mt-1.5 line-clamp-2 text-sm text-zinc-500 md:line-clamp-none">{p.shortDesc}</p>}

          <div className="mt-3 flex items-baseline gap-3">
            <span className={`text-2xl font-semibold ${coupon ? 'text-zinc-400 line-through decoration-2' : ''}`}>{formatINR(p.price)}</span>
            {coupon && <span className="text-2xl font-semibold text-brand-700">{formatINR(coupon.amount)}</span>}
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
          {!ownedToken && !coupon && !showCoupon && offer > 0 && (
            <button
              onClick={() => setShowCoupon(true)}
              className="mt-3 flex w-full items-center justify-between gap-3 rounded-xl bg-brand-50 px-4 py-2.5 text-left text-sm text-brand-800 ring-1 ring-inset ring-brand-100 hover:bg-brand-100"
            >
              <span>
                Have a creator's coupon? Pay only <b>{formatINR(offer)}</b>
              </span>
              <span className="shrink-0 rounded-full bg-brand-700 px-2 py-0.5 text-xs font-semibold text-brand-100">
                -{Math.round((1 - offer / p.price) * 100)}%
              </span>
            </button>
          )}

          {!ownedToken && !coupon && showCoupon && (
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

          {!ownedToken && (
            <Button size="lg" className="mt-3 w-full" loading={buyingId === p.id} onClick={() => buy(p, coupon?.code)}>
              Buy now{coupon ? ` — ${formatINR(coupon.amount)}` : ''}
            </Button>
          )}

          {!ownedToken && !coupon && !showCoupon && !offer && (
            <button onClick={() => setShowCoupon(true)} className="mt-2 block w-full text-center text-xs text-zinc-500 underline">
              Have a coupon code?
            </button>
          )}

          {/* Phones: other packs right under the Buy button, visible without scrolling */}
          <PackStripCompact products={others} className="mt-4 md:hidden" />

          {!ownedToken && (
            <p className="mt-3 text-center text-xs text-zinc-500">
              Bought this before?{' '}
              <Link to="/downloads" className="font-medium text-brand-700 underline">
                Restore your purchases
              </Link>
            </p>
          )}

          <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-zinc-500">
            <li className="flex items-center gap-1.5"><Zap size={13} className="text-zinc-400" /> Instant download</li>
            <li className="flex items-center gap-1.5"><ShieldCheck size={13} className="text-zinc-400" /> Secure checkout (UPI, cards)</li>
            <li className="flex items-center gap-1.5"><Download size={13} className="text-zinc-400" /> Lifetime access</li>
          </ul>
        </div>
      </div>

      {/* Tablets and up: other packs right under the selected one */}
      <div className="hidden md:block">
        <PackStrip products={others} />
      </div>

      {p.description && (
        <div className="mt-8 max-w-3xl border-t border-zinc-100 pt-6">
          <h2 className="text-lg font-semibold">What's inside</h2>
          <p className="mt-3 whitespace-pre-line leading-relaxed text-zinc-600">{p.description}</p>
        </div>
      )}
      {buyDialog}
    </div>
  );
}
