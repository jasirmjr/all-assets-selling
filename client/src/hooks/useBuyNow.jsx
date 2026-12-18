import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router';
import { CheckCircle2, Mail, TicketPercent } from 'lucide-react';
import { api } from '../api/client';
import { formatINR } from '../lib/format';
import { getReferral, getVisitorId } from '../lib/referral';
import { loadRazorpay } from '../lib/razorpay';
import { getBuyerEmail, getOwnedToken } from '../lib/owned';
import { useOwned } from '../context/OwnedContext';
import { adPrice, useAdOffer } from '../context/AdOfferContext';
import { metaCookies, metaEventId, metaValue, setMetaUser, trackMeta } from '../lib/metaPixel';
import { useToast } from '../components/ui/Toast';
import Modal from '../components/ui/Modal';
import Button from '../components/ui/Button';
import { Input } from '../components/ui/Field';

/**
 * Purchase flow:
 *  1. Bought on this device/session before? Open the download page, no payment.
 *  2. Ask for the email (auto-filled when known). If that email already owns the pack, the server emails the link, no payment.
 *  3. Otherwise open Razorpay (email pre-filled).
 *
 * When the pack has a coupon offer and no coupon was passed in, the dialog also lets the buyer
 * paste a coupon code, so it works from the landing page as well as the product page.
 *
 *   const { buy, buyingId, buyDialog } = useBuyNow();
 *   buy(product, couponCode?, { openCoupon? })   and render {buyDialog}
 */
export function useBuyNow() {
  const navigate = useNavigate();
  const toast = useToast();
  const ownedCtx = useOwned();
  const adCode = useAdOffer(); // from an ad link: offer price without a code
  const [buyingId, setBuyingId] = useState(null);
  const [pending, setPending] = useState(null); // { product, couponCode }
  const [email, setEmail] = useState('');
  const [ownedResp, setOwnedResp] = useState(null); // { email, emailTestMode } once the server says "already yours"
  // Optional coupon typed inside the dialog
  const [showCoupon, setShowCoupon] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [coupon, setCoupon] = useState(null); // { code, amount } once checked
  const [couponError, setCouponError] = useState('');
  const [checking, setChecking] = useState(false);

  const close = useCallback(() => {
    setPending(null);
    setOwnedResp(null);
    setBuyingId(null);
  }, []);

  const buy = useCallback(
    (product, couponCode, { openCoupon = false } = {}) => {
      const token = ownedCtx?.owned?.[product.id]?.token || getOwnedToken(product.id);
      if (token) return navigate(`/order/${token}`);
      setEmail(ownedCtx?.buyerEmail || getBuyerEmail());
      setOwnedResp(null);
      setShowCoupon(openCoupon);
      setCouponInput('');
      setCoupon(null);
      setCouponError('');
      setPending({ product, couponCode });
    },
    [navigate, ownedCtx],
  );

  const applyCoupon = async () => {
    const code = couponInput.trim();
    if (!code || !pending) return;
    setCouponError('');
    setChecking(true);
    try {
      const r = await api.post('/coupon/check', { code, productId: pending.product.id });
      if (r.valid) setCoupon(r);
      else setCouponError(r.error || 'This coupon code is not valid');
    } catch (err) {
      setCouponError(err.message);
    } finally {
      setChecking(false);
    }
  };

  const pay = async (e) => {
    e.preventDefault();
    const { product } = pending;
    const couponCode = pending.couponCode || coupon?.code;
    const adP = adPrice(adCode, product);
    const buyerEmail = email.trim().toLowerCase();
    ownedCtx?.setBuyerEmail(buyerEmail);
    setBuyingId(product.id);
    const done = () => setBuyingId(null);
    const expected = coupon?.amount || (!couponCode && adP) || product.price;
    const checkoutEventId = metaEventId(); // the server sends the same InitiateCheckout with this id
    setMetaUser({ em: buyerEmail });
    trackMeta('InitiateCheckout', { content_ids: [product.id], content_name: product.title, content_type: 'product', num_items: 1, value: metaValue(expected), currency: 'INR' }, checkoutEventId);
    try {
      // Server decides the price, coupon discount and influencer attribution, and checks ownership
      const order = await api.post('/checkout/order', {
        productId: product.id,
        email: buyerEmail,
        couponCode: couponCode || undefined,
        adCode: !couponCode && adP ? adCode : undefined,
        ref: getReferral() || undefined,
        visitorId: getVisitorId(),
        ...metaCookies(),
        checkoutEventId,
        pageUrl: window.location.href,
      });

      if (order.alreadyOwned) {
        setOwnedResp(order);
        return done();
      }
      setPending(null);

      // Without Razorpay keys (local development / trial deploy)
      if (order.testMode) {
        const ok = window.confirm(`TEST MODE (no Razorpay keys set)\n\nSimulate a successful payment of ${formatINR(order.amount)}?`);
        if (!ok) return done();
        const { token } = await api.post('/checkout/test-pay', { razorpayOrderId: order.razorpayOrderId, email: buyerEmail });
        done();
        return navigate(`/order/${token}`);
      }

      if (!(await loadRazorpay())) throw new Error('Could not load Razorpay. Check your internet connection.');

      const rzp = new window.Razorpay({
        key: order.keyId,
        order_id: order.razorpayOrderId,
        amount: order.amount,
        currency: order.currency,
        name: 'EditProKit',
        description: order.productTitle,
        prefill: { email: buyerEmail },
        theme: { color: '#7c3aed' },
        handler: async (response) => {
          try {
            const { token } = await api.post('/checkout/verify', response);
            navigate(`/order/${token}`);
          } catch (err) {
            toast(err.message, 'error');
          } finally {
            done();
          }
        },
        modal: { ondismiss: done },
      });
      rzp.on('payment.failed', () => {
        api.post('/checkout/failed', { razorpayOrderId: order.razorpayOrderId }).catch(() => {});
      });
      rzp.open();
    } catch (err) {
      toast(err.message, 'error');
      done();
    }
  };

  // Coupon section: only when the pack has an offer and no coupon was applied before opening the dialog
  const product = pending?.product;
  const offer = product?.couponPrice && product.couponPrice < product.price ? product.couponPrice : 0;
  const adP = adPrice(adCode, product);
  const payAmount = coupon?.amount || (!pending?.couponCode && adP) || null;
  const couponBox =
    !product || pending.couponCode || !offer || adP ? null : coupon ? (
      <div className="mt-4 flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
        <span>
          <b>{coupon.code}</b> applied — you pay <b>{formatINR(coupon.amount)}</b>
        </span>
        <button type="button" onClick={() => setCoupon(null)} className="text-xs underline">Remove</button>
      </div>
    ) : showCoupon ? (
      <div className="mt-4">
        <span className="mb-1.5 block text-sm font-medium text-zinc-700">Coupon code</span>
        <div className="flex gap-2">
          <input
            autoFocus
            value={couponInput}
            onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
            onKeyDown={(e) => {
              // Enter applies the coupon instead of submitting the email form
              if (e.key === 'Enter') {
                e.preventDefault();
                applyCoupon();
              }
            }}
            placeholder="Paste your code"
            className="h-10 min-w-0 flex-1 rounded-xl border border-zinc-200 px-3 text-sm uppercase outline-none focus:border-brand-500"
          />
          <Button type="button" variant="secondary" loading={checking} disabled={!couponInput.trim()} onClick={applyCoupon}>
            Apply
          </Button>
        </div>
        {couponError && <p className="mt-1 text-xs text-red-600">{couponError}</p>}
      </div>
    ) : (
      <button
        type="button"
        onClick={() => setShowCoupon(true)}
        className="mt-4 flex w-full items-center justify-between gap-2 rounded-xl bg-brand-50 px-3 py-2.5 text-left text-sm text-brand-800 ring-1 ring-inset ring-brand-100 hover:bg-brand-100"
      >
        <span className="flex items-center gap-2">
          <TicketPercent size={16} className="shrink-0" />
          <span>
            Have a creator's coupon? Pay only <b>{formatINR(offer)}</b>
          </span>
        </span>
        <span className="rounded-full bg-brand-700 px-2 py-0.5 text-xs font-semibold text-brand-100">
          -{Math.round((1 - offer / product.price) * 100)}%
        </span>
      </button>
    );

  const buyDialog = (
    <Modal open={Boolean(pending)} onClose={close} title={ownedResp ? 'You already own this pack' : 'Where should we send your download?'} size="sm">
      {ownedResp ? (
        <div className="text-center">
          <CheckCircle2 size={40} strokeWidth={1.5} className="mx-auto text-emerald-500" />
          <p className="mt-3 text-sm text-zinc-600">
            <b className="text-zinc-900">{ownedResp.email}</b> has already bought <b className="text-zinc-900">{pending?.product.title}</b>, so
            there's nothing to pay. We've emailed your download link (plus a one-click restore link for this browser) to that address.
          </p>
          <p className="mt-2 text-xs text-zinc-500">Check your spam folder if you don't see it in a minute.</p>
          {ownedResp.emailTestMode && (
            <p className="mt-3 rounded-lg bg-amber-50 p-2 text-xs text-amber-700">Email sending isn't set up yet, so the email was only written to the server log.</p>
          )}
          <Button className="mt-5 w-full" onClick={close}>Done</Button>
        </div>
      ) : (
        <form onSubmit={pay}>
          <p className="text-sm text-zinc-600">
            Your download link is sent to this email. Bought <b>{pending?.product.title}</b> before? Use the same email and you won't be charged again.
          </p>
          {couponBox}
          <Input
            className="mt-4"
            label="Email"
            type="email"
            required
            autoFocus
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
          <Button type="submit" className="mt-5 w-full" loading={buyingId === pending?.product.id}>
            <Mail size={16} /> Continue to payment{payAmount ? ` — ${formatINR(payAmount)}` : ''}
          </Button>
        </form>
      )}
    </Modal>
  );

  return { buy, buyingId, buyDialog };
}
