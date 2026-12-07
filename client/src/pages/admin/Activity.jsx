import { useState } from 'react';
import { useFetch } from '../../hooks/useFetch';
import { formatDateTime } from '../../lib/format';
import Card, { EmptyState, ErrorBox, PageHeader, Spinner } from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';

const FILTERS = [
  ['', 'Everything'],
  ['PRODUCT', 'Products & prices'],
  ['INFLUENCER', 'Influencers'],
  ['PROMOTION', 'Product assignments'],
  ['PAYOUT', 'Payouts'],
  ['ORDER', 'Refunds'],
];

/** Audit trail: every price change, commission change, payout, etc. */
export default function Activity() {
  const [entity, setEntity] = useState('');
  const { data, loading, error } = useFetch(`/admin/reports/activity${entity ? `?entity=${entity}` : ''}`);

  return (
    <>
      <PageHeader title="Activity log" description="A history of every important change — prices, commissions, coupons, payouts." />

      <div className="mb-4 flex flex-wrap gap-1">
        {FILTERS.map(([k, label]) => (
          <button
            key={k}
            onClick={() => setEntity(k)}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium ${entity === k ? 'bg-brand-600 text-white shadow-sm shadow-brand-600/25' : 'text-zinc-500 hover:bg-white hover:text-zinc-900'}`}
          >
            {label}
          </button>
        ))}
      </div>

      <ErrorBox error={error} />
      <Card padded={false}>
        {loading && !data ? (
          <Spinner />
        ) : !data?.logs.length ? (
          <EmptyState title="No activity yet" />
        ) : (
          <ul className="divide-y divide-zinc-100">
            {data.logs.map((l) => (
              <li key={l.id} className="flex flex-col gap-1 px-5 py-3.5 sm:flex-row sm:items-center sm:gap-4">
                <span className="w-32 shrink-0 text-xs text-zinc-500">{formatDateTime(l.createdAt)}</span>
                <span className="w-28 shrink-0">
                  <Badge tone="gray">{l.entity}</Badge>
                </span>
                <span className="flex-1 text-sm">{l.message}</span>
                <span className="text-xs text-zinc-400">{l.actor?.name}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
