import { Link } from 'react-router';
import { ArrowRight, MousePointerClick, Percent, ShoppingBag, Wallet } from 'lucide-react';
import { useFetch } from '../../hooks/useFetch';
import { formatDateTime, formatINR, formatPercent } from '../../lib/format';
import Card, { ErrorBox, HeroCard, PageHeader, Spinner, StatCard } from '../../components/ui/Card';
import Table from '../../components/ui/Table';
import Badge from '../../components/ui/Badge';
import SalesChart from '../../components/admin/SalesChart';

const viewAll = (to, label) => (
  <Link to={to} className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:text-brand-900">
    {label} <ArrowRight size={13} />
  </Link>
);

export default function Overview() {
  const { data, loading, error } = useFetch('/admin/reports/overview');

  if (loading) return <Spinner />;
  if (error) return <ErrorBox error={error} />;

  return (
    <>
      <PageHeader title="Overview" description="Your store at a glance." />

      {data.pendingApprovals > 0 && (
        <Link
          to="/admin/influencers"
          className="mb-6 flex items-center justify-between rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3 text-sm text-amber-800 hover:bg-amber-100"
        >
          {data.pendingApprovals} influencer{data.pendingApprovals > 1 ? 's are' : ' is'} waiting for approval
          <ArrowRight size={15} />
        </Link>
      )}

      <HeroCard
        label="Total revenue"
        value={formatINR(data.revenue)}
        sub={`${data.sales} paid sales, all time`}
        items={[
          { label: 'Via influencers', value: data.influencerSales },
          { label: 'Direct', value: data.directSales },
          { label: 'Commission owed', value: formatINR(data.tracking.pending) },
          { label: 'Commission paid', value: formatINR(data.tracking.paid) },
        ]}
      >
        <Link to="/admin/transactions" className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-medium ring-1 ring-inset ring-white/25 hover:bg-white/25">
          Open transactions ledger <ArrowRight size={13} />
        </Link>
      </HeroCard>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Sales" value={data.sales} sub={`${data.influencerSales} via influencers · ${data.directSales} direct`} icon={ShoppingBag} tone="green" />
        <StatCard label="Link clicks" value={data.tracking.clicks} sub={`${data.tracking.uniqueVisitors} unique visitors`} icon={MousePointerClick} tone="blue" />
        <StatCard label="Influencer conversion" value={formatPercent(data.tracking.conversionRate)} sub="sales / unique visitors" icon={Percent} tone="pink" />
        <StatCard label="Commission pending" value={formatINR(data.tracking.pending)} sub={`${formatINR(data.tracking.paid)} paid so far`} icon={Wallet} tone="amber" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <SalesChart data={data.daily} />
        </Card>
        <Card title="Top influencers" className="lg:col-span-2" padded={false} action={viewAll('/admin/tracking', 'View all')}>
          <Table
            rowKey="influencerId"
            empty="No influencer sales yet"
            rows={data.topInfluencers.filter((i) => i.sales || i.clicks)}
            columns={[
              {
                key: 'name',
                label: 'Influencer',
                render: (r) => (
                  <Link to={`/admin/influencers/${r.influencerId}`} className="font-medium text-zinc-900 hover:text-brand-700">
                    {r.name}
                  </Link>
                ),
              },
              { key: 'sales', label: 'Sales', align: 'right' },
              { key: 'revenue', label: 'Revenue', align: 'right', render: (r) => <span className="font-medium">{formatINR(r.revenue)}</span> },
            ]}
          />
        </Card>
      </div>

      <Card title="Recent sales" className="mt-6" padded={false} action={viewAll('/admin/orders', 'All orders')}>
        <Table
          empty="No sales yet"
          rows={data.recentOrders}
          columns={[
            { key: 'date', label: 'Date', render: (r) => formatDateTime(r.createdAt) },
            { key: 'product', label: 'Product', render: (r) => <span className="font-medium">{r.product.title}</span> },
            { key: 'customer', label: 'Customer', render: (r) => <span className="text-zinc-600">{r.customerEmail || r.customerPhone || '—'}</span> },
            {
              key: 'source',
              label: 'Source',
              render: (r) =>
                r.influencer ? (
                  <span className="flex items-center gap-1.5">
                    <Badge>{r.source}</Badge> <span className="text-xs text-zinc-500">{r.influencer.code}</span>
                  </span>
                ) : (
                  <Badge>DIRECT</Badge>
                ),
            },
            { key: 'amount', label: 'Amount', align: 'right', render: (r) => <span className="font-semibold">{formatINR(r.amount)}</span> },
          ]}
        />
      </Card>
    </>
  );
}
