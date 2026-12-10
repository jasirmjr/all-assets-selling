import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router';
import { CheckCircle2, Mail } from 'lucide-react';
import { api } from '../api/client';
import { formatINR } from '../lib/format';
import { getReferral, getVisitorId } from '../lib/referral';
import { loadRazorpay } from '../lib/razorpay';
import { getBuyerEmail, getOwnedToken } from '../lib/owned';
import { useOwned } from '../context/OwnedContext';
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
 *   const { buy, buyingId, buyDialog } = useBuyNow();
 *   buy(product, couponCode?)   and render {buyDialog}
 */
export function useBuyNow() {
  const navigate = useNavigate();
  const toast = useToast();
  const ownedCtx = useOwned();
  const [buyingId, setBuyingId] = useState(null);
  const [pending, setPending] = useState(null); // { product, couponCode }
  const [email, setEmail] = useState('');
  const [ownedResp, setOwnedResp] = useState(null); // { email, emailTestMode } once the server says "already yours"

  const close = useCallback(() => {
    setPending(null);
    setOwnedResp(null);
    setBuyingId(null);
  }, []);

  const buy = useCallback(
    (product, couponCode) => {
      const token = ownedCtx?.owned?.[product.id]?.token || getOwnedToken(product.id);
      if (token) return navigate(`/order/${token}`);
      setEmail(ownedCtx?.buyerEmail || getBuyerEmail());
      setOwnedResp(null);
      setPending({ product, couponCode });
    },
    [navigate, ownedCtx],
  );

  const pay = async (e) => {
    e.preventDefault();
    const { product, couponCode } = pending;
    const buyerEmail = email.trim().toLowerCase();
    ownedCtx?.setBuyerEmail(buyerEmail);
    setBuyingId(product.id);
    const done = () => setBuyingId(null);
    try {
      // Server decides the price, coupon discount and influencer attribution, and checks ownership
      const order = await api.post('/checkout/order', {
        productId: product.id,
        email: buyerEmail,
        couponCode: couponCode || undefined,
        ref: getReferral() || undefined,
        visitorId: getVisitorId(),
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
            <Mail size={16} /> Continue to payment
          </Button>
        </form>
      )}
    </Modal>
  );

  return { buy, buyingId, buyDialog };
}
