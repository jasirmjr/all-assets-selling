import { useState } from 'react';
import { Link } from 'react-router';
import { Download } from 'lucide-react';
import { qs } from '../../api/client';
import { useFetch } from '../../hooks/useFetch';
import { formatINR, formatPercent } from '../../lib/format';
import { downloadCsv } from '../../lib/csv';
import Card, { ErrorBox, PageHeader, Spinner, StatCard } from '../../components/ui/Card';
import Table from '../../components/ui/Table';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import DateRange from '../../components/ui/DateRange';

/**
 * The full influencer performance report:
 * visits → unique visitors → checkouts → sales → revenue → commission → paid / pending
 */
export default function Tracking() {
  const [range, setRange] = useState({ from: '', to: '' });
  const { data, loading, error } = useFetch(`/admin/reports/tracking${qs(range)}`);
  const t = data?.totals;

  const exportCsv = () =>
    downloadCsv(
      'influencer-tracking.csv',
      data.influencers.map((r) => ({
        Influencer: r.name,
        Email: r.email,
        Code: r.code,
        'Coupon codes': (r.couponCodes || []).join(' '),
        'Commission %': r.commissionRate,
        Clicks: r.clicks,
        'Unique visitors': r.uniqueVisitors,
        Checkouts: r.checkouts,
        Sales: r.sales,
        'Coupon sales': r.couponSales,
        'Link sales': r.linkSales,
        'Conversion %': r.conversionRate.toFixed(2),
        Revenue: r.revenue / 100,
        'Discount given': r.discount / 100,
        'Commission (period)': r.commission / 100,
        'Total earned': r.balance.earned / 100,
        'Total paid': r.balance.paid / 100,
        Pending: r.balance.pending / 100,
      })),
    );

  return (
    <>
      <PageHeader title="Influencer tracking" description="Visitors, conversions, revenue and commission for every influencer.">
        <Button variant="secondary" onClick={exportCsv} disabled={!data}>
          <Download size={15} /> Export CSV
        </Button>
      </PageHeader>

      <div className="mb-6">
        <DateRange value={range} onChange={setRange} />
      </div>

      <ErrorBox error={error} />
      {loading && !data ? (
        <Spinner />
      ) : (
        data && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <StatCard label="Clicks" value={t.clicks} sub={`${t.uniqueVisitors} unique visitors`} />
              <StatCard label="Checkouts started" value={t.checkouts} />
              <StatCard label="Sales" value={t.sales} sub={`${formatPercent(t.conversionRate)} conversion`} />
              <StatCard label="Revenue via influencers" value={formatINR(t.revenue)} />
              <StatCard label="Commission" value={formatINR(t.commission)} sub={`Pending overall ${formatINR(t.pending)}`} />
            </div>

            <Card title="By influencer" className="mt-6" padded={false}>
              <Table
                rowKey="influencerId"
                empty="No influencers yet"
                rows={data.influencers}
                columns={[
                  {
                    key: 'name',
                    label: 'Influencer',
                    render: (r) => (
                      <Link to={`/admin/influencers/${r.influencerId}`} className="font-medium hover:underline">
                        {r.name} <span className="ml-1 font-mono text-xs text-zinc-400">{r.code}</span>
                      </Link>
                    ),
                  },
                  { key: 'status', label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
                  { key: 'clicks', label: 'Clicks', align: 'right' },
                  { key: 'uniqueVisitors', label: 'Visitors', align: 'right' },
                  { key: 'checkouts', label: 'Checkouts', align: 'right' },
                  { key: 'sales', label: 'Sales', align: 'right', render: (r) => <span title={`${r.couponSales} coupon · ${r.linkSales} link`}>{r.sales}</span> },
                  { key: 'conversionRate', label: 'Conv.', align: 'right', render: (r) => formatPercent(r.conversionRate) },
                  { key: 'revenue', label: 'Revenue', align: 'right', render: (r) => formatINR(r.revenue) },
                  { key: 'rate', label: 'Rate', align: 'right', render: (r) => formatPercent(r.commissionRate) },
                  { key: 'commission', label: 'Commission', align: 'right', render: (r) => formatINR(r.commission) },
                  { key: 'paid', label: 'Paid (all time)', align: 'right', render: (r) => formatINR(r.balance.paid) },
                  {
                    key: 'pending',
                    label: 'Pending',
                    align: 'right',
                    render: (r) => <span className={r.balance.pending > 0 ? 'font-semibold text-amber-700' : ''}>{formatINR(r.balance.pending)}</span>,
                  },
                ]}
                footer={[
                  'Total', '', t.clicks, t.uniqueVisitors, t.checkouts, t.sales, formatPercent(t.conversionRate),
                  formatINR(t.revenue), '', formatINR(t.commission), formatINR(t.paid), formatINR(t.pending),
                ]}
              />
            </Card>

            <Card title="By influencer × product" className="mt-6" padded={false}>
              <Table
                rowKey="key"
                empty="No product-level activity yet"
                rows={data.products.map((r) => ({ ...r, key: `${r.influencerId}-${r.productId}` }))}
                columns={[
                  { key: 'influencerName', label: 'Influencer', render: (r) => <span className="font-medium">{r.influencerName}</span> },
                  { key: 'productTitle', label: 'Product' },
                  { key: 'clicks', label: 'Clicks', align: 'right' },
                  { key: 'uniqueVisitors', label: 'Visitors', align: 'right' },
                  { key: 'checkouts', label: 'Checkouts', align: 'right' },
                  { key: 'sales', label: 'Sales', align: 'right' },
                  { key: 'conversionRate', label: 'Conv.', align: 'right', render: (r) => formatPercent(r.conversionRate) },
                  { key: 'revenue', label: 'Revenue', align: 'right', render: (r) => formatINR(r.revenue) },
                  { key: 'commission', label: 'Commission', align: 'right', render: (r) => formatINR(r.commission) },
                ]}
              />
            </Card>
            <p className="mt-3 text-xs text-zinc-500">
              Clicks on the store link (not a product link) count toward the influencer total but not a specific product.
              Coupon sales can happen without a click.
            </p>
          </>
        )
      )}
    </>
  );
}
