import { useEffect } from 'react';
import { Link, useParams } from 'react-router';
import { CheckCircle2, Download, ExternalLink, PlayCircle } from 'lucide-react';
import { saveOwned } from '../../lib/owned';
import { useOwned } from '../../context/OwnedContext';
import { useFetch } from '../../hooks/useFetch';
import { formatINR } from '../../lib/format';
import { metaValue, trackMeta } from '../../lib/metaPixel';
import { EmptyState, Spinner } from '../../components/ui/Card';

export default function OrderSuccess() {
  const { token } = useParams();
  const { data, loading, error } = useFetch(`/orders/${token}`);
  const { refreshOwned, setBuyerEmail } = useOwned() || {};

  // Remember the purchase on this device & sync any sibling purchases tied to the buyer's email
  const order = data?.order;
  useEffect(() => {
    if (order?.status === 'PAID') {
      saveOwned(order.productId, token);
      if (order.customerEmail) setBuyerEmail?.(order.customerEmail);
      refreshOwned?.();
    }
  }, [order, token, refreshOwned, setBuyerEmail]);

  // Meta: the sale, once per order on this device, and only right after paying (not when an old
  // download link is reopened). The server sends the same event id, so Meta counts it once.
  useEffect(() => {
    if (order?.status !== 'PAID' || !order.eventId) return;
    const key = `metaPurchase:${order.eventId}`;
    const recent = order.paidAt && Date.now() - new Date(order.paidAt).getTime() < 24 * 60 * 60 * 1000;
    if (!recent || localStorage.getItem(key)) return;
    localStorage.setItem(key, '1');
    trackMeta(
      'Purchase',
      { content_ids: [order.productId], content_name: order.productTitle, content_type: 'product', num_items: 1, value: metaValue(order.amount), currency: 'INR' },
      order.eventId,
    );
  }, [order]);

  if (loading) return <Spinner />;
  if (error) return <EmptyState title="Order not found" />;

  const o = data.order;
  const paid = o.status === 'PAID';

  return (
    <div className="mx-auto max-w-2xl px-4 py-16 text-center">
      {paid ? (
        <CheckCircle2 size={48} className="mx-auto text-emerald-500" strokeWidth={1.5} />
      ) : (
        <span className="mx-auto block h-10 w-10 animate-spin rounded-full border-2 border-zinc-900 border-r-transparent" />
      )}
      <h1 className="mt-5 text-2xl font-semibold tracking-tight">
        {paid ? `Thank you${o.customerName ? `, ${o.customerName.split(' ')[0]}` : ''}!` : 'Confirming your payment…'}
      </h1>
      <p className="mt-2 text-zinc-500">
        {paid ? (
          <>Your payment of <b className="text-zinc-900">{formatINR(o.amount)}</b> for <b className="text-zinc-900">{o.productTitle}</b> was successful.</>
        ) : (
          'This usually takes a few seconds. Refresh this page shortly.'
        )}
      </p>

      {paid && (o.hasDownload || o.howToVideo) && (
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          {o.hasDownload && (
            <a
              href={`/api/download/${token}`}
              className="inline-flex h-12 items-center gap-2 rounded-xl bg-brand-600 px-6 font-medium text-white hover:bg-brand-700"
            >
              <Download size={18} /> Download now
            </a>
          )}
          {o.howToVideo && (
            <a
              href={o.howToVideo}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-12 items-center gap-2 rounded-xl border border-brand-200 bg-white px-6 font-medium text-brand-700 shadow-sm hover:bg-brand-50"
            >
              <PlayCircle size={18} /> How to use <ExternalLink size={14} className="opacity-70" />
            </a>
          )}
        </div>
      )}
      {paid && !o.hasDownload && (
        <p className="mt-8 rounded-lg bg-zinc-50 p-4 text-sm text-zinc-600">
          Your files will be sent to you shortly{o.customerEmail && <> at <b>{o.customerEmail}</b></>}.
        </p>
      )}

      {paid && o.hasDownload && o.customerEmail && (
        <p className="mt-6 text-sm text-zinc-600">
          We've emailed this download link to <b>{o.customerEmail}</b>. Check your spam folder if you don't see it.
        </p>
      )}

      <p className="mt-3 text-xs text-zinc-500">
        Bookmark this page, it's your permanent download link. Lost it later?{' '}
        <Link to="/downloads" className="underline">Get your links by email</Link>.
      </p>
      <Link to="/" className="mt-8 inline-block text-sm font-medium underline">
        Continue shopping
      </Link>
    </div>
  );
}
