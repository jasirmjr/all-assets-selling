import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../api/client';
import { formatINR } from '../lib/format';
import { getReferral, getVisitorId } from '../lib/referral';
import { loadRazorpay } from '../lib/razorpay';
import { useToast } from '../components/ui/Toast';

/**
 * One-click purchase: Buy now → Razorpay popup directly.
 * The buyer enters phone/email inside Razorpay; the server copies them onto the order.
 *
 *   const { buy, buyingId } = useBuyNow();
 *   buy(product, couponCode?)
 */
export function useBuyNow() {
  const navigate = useNavigate();
  const toast = useToast();
  const [buyingId, setBuyingId] = useState(null);

  const buy = useCallback(
    async (product, couponCode) => {
      setBuyingId(product.id);
      const done = () => setBuyingId(null);
      try {
        // Server decides the price, coupon discount and influencer attribution
        const order = await api.post('/checkout/order', {
          productId: product.id,
          couponCode: couponCode || undefined,
          ref: getReferral() || undefined,
          visitorId: getVisitorId(),
        });

        // Local development without Razorpay keys
        if (order.testMode) {
          const email = window.prompt(
            `TEST MODE (no Razorpay keys set)\n\nSimulate a successful payment of ${formatINR(order.amount)}?\nEmail for the receipt (optional, Razorpay asks for this in live mode):`,
            '',
          );
          if (email === null) return done();
          const { token } = await api.post('/checkout/test-pay', {
            razorpayOrderId: order.razorpayOrderId,
            email: email.trim() || undefined,
          });
          done();
          return navigate(`/order/${token}`);
        }

        if (!(await loadRazorpay())) throw new Error('Could not load Razorpay. Check your internet connection.');

        const rzp = new window.Razorpay({
          key: order.keyId,
          order_id: order.razorpayOrderId,
          amount: order.amount,
          currency: order.currency,
          name: 'Asset Store',
          description: order.productTitle,
          theme: { color: '#18181b' },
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
    },
    [navigate, toast],
  );

  return { buy, buyingId };
}
