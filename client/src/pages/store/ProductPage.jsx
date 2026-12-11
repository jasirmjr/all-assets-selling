import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowLeft, Download, ExternalLink, PlayCircle, ShieldCheck, Zap } from 'lucide-react';
import { useFetch } from '../../hooks/useFetch';
import { categoryLabel, formatINR } from '../../lib/format';
import VideoPreview from '../../components/store/VideoPreview';
import MorePacks, { otherPacks } from '../../components/store/MorePacks';
import PackStrip from '../../components/store/PackStrip';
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
  useEffect(() => window.scrollTo(0, 0), []);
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
    <>
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Link to="/" className="inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-900">
        <ArrowLeft size={15} /> All products
      </Link>

      <PackStrip products={others} />

      <div className="mt-5 grid gap-10 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <VideoPreview src={p.previewVideo} title={p.title} className="rounded-2xl shadow-lg shadow-brand-900/10" />
        </div>

        <div className="lg:col-span-2">
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">{categoryLabel(p.category)}</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">{p.title}</h1>
          {p.shortDesc && <p className="mt-3 text-zinc-500">{p.shortDesc}</p>}

          <div className="mt-6 flex items-baseline gap-3">
            <span className={`text-3xl font-semibold ${coupon ? 'text-zinc-400 line-through decoration-2' : ''}`}>{formatINR(p.price)}</span>
            {coupon && <span className="text-3xl font-semibold text-brand-700">{formatINR(coupon.amount)}</span>}
          </div>
          {ownedToken && (
            <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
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

          {!ownedToken && offer > 0 && !coupon && (
            <button
              onClick={() => setShowCoupon(true)}
              className="mt-3 flex w-full items-center justify-between rounded-xl bg-brand-50 px-4 py-2.5 text-left text-sm text-brand-800 ring-1 ring-inset ring-brand-100 hover:bg-brand-100"
            >
              <span>
                Have a creator's coupon? Pay only <b>{formatINR(offer)}</b>
              </span>
              <span className="rounded-full bg-brand-700 px-2 py-0.5 text-xs font-semibold text-brand-100">
                -{Math.round((1 - offer / p.price) * 100)}%
              </span>
            </button>
          )}

          {coupon && (
            <div className="mt-4 flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              <span>
                <b>{coupon.code}</b> applied — you pay <b>{formatINR(coupon.amount)}</b>
              </span>
              <button onClick={() => setCoupon(null)} className="text-xs underline">Remove</button>
            </div>
          )}

          {!ownedToken && (
            <Button size="lg" className="mt-6 w-full" loading={buyingId === p.id} onClick={() => buy(p, coupon?.code)}>
              Buy now{coupon ? ` — ${formatINR(coupon.amount)}` : ''}
            </Button>
          )}

          {!ownedToken && !coupon &&
            (showCoupon ? (
              <form onSubmit={applyCoupon} className="mt-3">
                <div className="flex gap-2">
                  <input
                    autoFocus
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Coupon code"
                    className="h-10 flex-1 rounded-xl border border-zinc-200 px-3 text-sm uppercase outline-none focus:border-brand-500"
                  />
                  <Button type="submit" variant="secondary" disabled={!couponInput.trim()}>Apply</Button>
                </div>
                {couponError && <p className="mt-1 text-xs text-red-600">{couponError}</p>}
              </form>
            ) : (
              <button onClick={() => setShowCoupon(true)} className="mt-3 block w-full text-center text-xs text-zinc-500 underline">
                Have a coupon code?
              </button>
            ))}

          {!ownedToken && (
            <p className="mt-3 text-center text-xs text-zinc-500">
              Bought this before?{' '}
              <Link to="/downloads" className="font-medium text-brand-700 underline">
                Restore your purchases
              </Link>
            </p>
          )}

          <ul className="mt-8 space-y-3 text-sm text-zinc-600">
            <li className="flex items-center gap-3"><Zap size={16} className="text-zinc-400" /> Instant download after payment</li>
            <li className="flex items-center gap-3"><ShieldCheck size={16} className="text-zinc-400" /> Secure checkout by Razorpay (UPI, cards, netbanking)</li>
            <li className="flex items-center gap-3"><Download size={16} className="text-zinc-400" /> Lifetime access to your download link</li>
          </ul>
        </div>
      </div>

      {p.description && (
        <div className="mt-12 max-w-3xl border-t border-zinc-100 pt-8">
          <h2 className="text-lg font-semibold">What's inside</h2>
          <p className="mt-3 whitespace-pre-line leading-relaxed text-zinc-600">{p.description}</p>
        </div>
      )}
    </div>
    <MorePacks products={others} buy={buy} buyingId={buyingId} />
    {buyDialog}
    </>
  );
}
