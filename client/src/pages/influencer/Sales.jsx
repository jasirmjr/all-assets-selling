import { useState } from 'react';
import { Download } from 'lucide-react';
import { qs } from '../../api/client';
import { useFetch } from '../../hooks/useFetch';
import { formatDateTime, formatINR, formatPercent } from '../../lib/format';
import { downloadCsv } from '../../lib/csv';
import Card, { ErrorBox, PageHeader, Spinner, Tabs } from '../../components/ui/Card';
import Table from '../../components/ui/Table';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import DateRange from '../../components/ui/DateRange';

export default function Sales() {
  const [range, setRange] = useState({ from: '', to: '' });
  const [status, setStatus] = useState('');
  const { data, loading, error } = useFetch(`/influencer/sales${qs(range)}`);
  const all = data?.sales || [];
  const sales = status ? all.filter((o) => o.status === status) : all;
  const paid = sales.filter((o) => o.status === 'PAID');

  return (
    <>
      <PageHeader title="Sales" description="Every sale made through your link or coupon.">
        <DateRange value={range} onChange={setRange} />
        <Button
          variant="secondary"
          disabled={!sales.length}
          onClick={() =>
            downloadCsv(
              'my-sales.csv',
              sales.map((o) => ({
                Date: new Date(o.date).toLocaleString('en-IN'),
                Product: o.product,
                Buyer: o.customer,
                Via: o.source,
                'Sale amount': o.amount / 100,
                'Commission %': o.commissionRate,
                Commission: o.commissionAmount / 100,
                Status: o.status,
                'Refunded at': o.refundedAt ? new Date(o.refundedAt).toLocaleString('en-IN') : '',
              })),
            )
          }
        >
          <Download size={15} /> Export
        </Button>
      </PageHeader>

      <ErrorBox error={error} />
      <Card
        padded={false}
        title={`${sales.length} sale${sales.length === 1 ? '' : 's'}`}
        action={
          <Tabs
            value={status}
            onChange={setStatus}
            options={[
              ['', 'All', all.length],
              ['PAID', 'Paid', all.filter((o) => o.status === 'PAID').length],
              ['REFUNDED', 'Refunded', all.filter((o) => o.status === 'REFUNDED').length],
            ]}
          />
        }
      >
        {loading && !data ? (
          <Spinner />
        ) : (
          <Table
            empty="No sales yet"
            emptyDescription="Share your links to get started!"
            rows={sales}
            columns={[
              { key: 'date', label: 'Date', render: (o) => formatDateTime(o.date) },
              { key: 'product', label: 'Product', render: (o) => <span className="font-medium">{o.product}</span> },
              { key: 'customer', label: 'Buyer', render: (o) => <span className="text-zinc-500">{o.customer}</span> },
              { key: 'source', label: 'Via', render: (o) => <Badge>{o.source}</Badge> },
              { key: 'amount', label: 'Sale', align: 'right', render: (o) => formatINR(o.amount) },
              { key: 'rate', label: 'Rate', align: 'right', render: (o) => formatPercent(o.commissionRate) },
              {
                key: 'commission',
                label: 'You earn',
                align: 'right',
                render: (o) =>
                  o.status === 'REFUNDED' ? (
                    <span className="text-zinc-400 line-through" title="Reversed because the buyer was refunded">
                      {formatINR(o.originalCommission)}
                    </span>
                  ) : (
                    <span className="font-semibold text-emerald-600">{formatINR(o.commissionAmount)}</span>
                  ),
              },
              {
                key: 'status',
                label: 'Status',
                render: (o) => (
                  <div>
                    <Badge>{o.status}</Badge>
                    {o.refundedAt && <p className="mt-0.5 text-[11px] text-zinc-500">on {formatDateTime(o.refundedAt)}</p>}
                  </div>
                ),
              },
            ]}
            footer={
              sales.length
                ? ['Total (paid)', '', '', '', formatINR(paid.reduce((s, o) => s + o.amount, 0)), '', formatINR(paid.reduce((s, o) => s + o.commissionAmount, 0)), '']
                : undefined
            }
          />
        )}
      </Card>
    </>
  );
}
