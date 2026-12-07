import { Link, useParams } from 'react-router';
import { CheckCircle2, Download } from 'lucide-react';
import { useFetch } from '../../hooks/useFetch';
import { formatINR } from '../../lib/format';
import { EmptyState, Spinner } from '../../components/ui/Card';

export default function OrderSuccess() {
  const { token } = useParams();
  const { data, loading, error } = useFetch(`/orders/${token}`);

  if (loading) return <Spinner />;
  if (error) return <EmptyState title="Order not found" />;

  const o = data.order;
  const paid = o.status === 'PAID';

  return (
    <div className="mx-auto max-w-lg px-4 py-16 text-center">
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

      {paid && o.hasDownload && (
        <a
          href={`/api/download/${token}`}
          className="mt-8 inline-flex h-12 items-center gap-2 rounded-xl bg-brand-600 px-6 font-medium text-white hover:bg-brand-700"
        >
          <Download size={18} /> Download now
        </a>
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
