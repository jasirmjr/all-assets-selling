import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowLeft, Download, ExternalLink, PlayCircle, ShieldCheck, ShoppingCart, Zap } from 'lucide-react';
import { useFetch } from '../../hooks/useFetch';
import { categoryLabel, formatINR } from '../../lib/format';
import VideoPreview from '../../components/store/VideoPreview';
import PackStrip, { otherPacks } from '../../components/store/PackStrip';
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
          <h1 className="mt-1 text-2xl font-semibold leading-tight tracking-tight">{p.title}</h1>
          {p.shortDesc && <p className="mt-2 text-[15px] leading-relaxed text-zinc-500">{p.shortDesc}</p>}

          {/* Price and Buy now on one row */}
          <div className="mt-4 flex items-center gap-4">
            <div className="flex shrink-0 flex-col leading-none">
              {coupon && <span className="mb-1 text-sm font-medium text-zinc-400 line-through decoration-2">{formatINR(p.price)}</span>}
              <span className={`text-3xl font-bold tracking-tight ${coupon ? 'text-brand-700' : 'text-zinc-900'}`}>
                {formatINR(coupon ? coupon.amount : p.price)}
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

          {!ownedToken && !coupon && !showCoupon && !offer && (
            <button onClick={() => setShowCoupon(true)} className="mt-2 block w-full text-center text-xs text-zinc-500 underline">
              Have a coupon code?
            </button>
          )}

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

      {/* Description first, then the other packs */}
      {p.description && <Description text={p.description} />}
      <PackStrip products={others} />
      {buyDialog}
    </div>
  );
}

/** "What's inside": shortened on phones with a Read more toggle, so the other packs stay close. */
function Description({ text }) {
  const [open, setOpen] = useState(false);
  const long = text.length > 220;
  return (
    <section className="mt-6 border-t border-zinc-200/70 pt-5 md:mt-8 md:pt-6">
      <h2 className="text-lg font-semibold">What's inside</h2>
      <p className={`mt-2 max-w-3xl whitespace-pre-line leading-relaxed text-zinc-600 ${open ? '' : 'line-clamp-4 md:line-clamp-none'}`}>{text}</p>
      {long && (
        <button onClick={() => setOpen((v) => !v)} className="mt-1 text-sm font-medium text-brand-700 underline underline-offset-2 md:hidden">
          {open ? 'Show less' : 'Read more'}
        </button>
      )}
    </section>
  );
}
