import { useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight, IndianRupee, MousePointerClick, Percent, ShoppingBag } from 'lucide-react';
import { qs } from '../../api/client';
import { useFetch } from '../../hooks/useFetch';
import { formatINR, formatPercent } from '../../lib/format';
import { storeLink } from '../../lib/referral';
import Card, { ErrorBox, HeroCard, PageHeader, Spinner, StatCard } from '../../components/ui/Card';
import Table from '../../components/ui/Table';
import CopyField from '../../components/ui/CopyField';
import DateRange from '../../components/ui/DateRange';
import Badge from '../../components/ui/Badge';
import { STATE_HELP } from '../../lib/coupons';

export default function Overview() {
  const [range, setRange] = useState({ from: '', to: '' });
  const { data, loading, error } = useFetch(`/influencer/dashboard${qs(range)}`);

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorBox error={error} />;

  const { profile, stats, balance, promotions } = data;

  return (
    <>
      <PageHeader title={`Hi, ${profile.name.split(' ')[0]} 👋`} description="Your clicks, sales and earnings.">
        <DateRange value={range} onChange={setRange} />
      </PageHeader>

      <HeroCard
        label="Balance owed to you"
        value={formatINR(balance.pending)}
        sub="Paid to you by the store manually, usually to your UPI or bank."
        items={[
          { label: 'Total earned', value: formatINR(balance.earned) },
          { label: 'Received so far', value: formatINR(balance.paid) },
          { label: 'Default commission', value: formatPercent(profile.commissionRate) },
          { label: 'Coupon codes', value: profile.couponCodes.length ? profile.couponCodes.join(', ') : 'None yet' },
        ]}
      >
        <Link to="/dashboard/statement" className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-medium ring-1 ring-inset ring-white/25 hover:bg-white/25">
          See full statement <ArrowRight size={13} />
        </Link>
      </HeroCard>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Link clicks" value={stats.clicks} sub={`${stats.uniqueVisitors} unique visitors`} icon={MousePointerClick} tone="blue" />
        <StatCard label="Sales" value={stats.sales} sub={`${stats.couponSales} coupon · ${stats.linkSales} link`} icon={ShoppingBag} tone="green" />
        <StatCard label="Conversion" value={formatPercent(stats.conversionRate)} sub="sales / unique visitors" icon={Percent} tone="pink" />
        <StatCard label="Commission earned" value={formatINR(stats.commission)} sub="in selected period" icon={IndianRupee} tone="violet" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card title="Share & earn">
          <div className="space-y-4">
            <CopyField label="Your store link" value={storeLink(profile.code)} />
            <p className="text-xs text-zinc-500">
              You earn commission on sales of <b>your products</b> through your link or their coupon code. Each code works only on the
              products it is listed with.{' '}
              <Link to="/dashboard/links" className="font-medium text-brand-700 hover:underline">Codes & links per product →</Link>
            </p>
          </div>
        </Card>

        <Card title="Your products" subtitle="For the selected period" className="lg:col-span-2" padded={false}>
          <Table
            rowKey="productId"
            empty="No products assigned yet"
            emptyDescription="The admin will assign products for you to promote."
            rows={promotions}
            columns={[
              { key: 'title', label: 'Product', render: (p) => <span className="font-medium">{p.title}</span> },
              { key: 'code', label: 'Coupon', render: (p) => (p.couponCode ? <span className="font-mono text-xs font-semibold text-brand-700">{p.couponCode}</span> : <span className="text-xs text-zinc-400">Link only</span>) },
              { key: 'rate', label: 'Commission', align: 'right', render: (p) => formatPercent(p.commissionRate) },
              { key: 'clicks', label: 'Clicks', align: 'right', render: (p) => p.stats?.clicks || 0 },
              { key: 'sales', label: 'Sales', align: 'right', render: (p) => p.stats?.sales || 0 },
              { key: 'earned', label: 'Earned', align: 'right', render: (p) => <span className="font-semibold text-emerald-600">{formatINR(p.stats?.commission)}</span> },
              { key: 'state', label: 'Status', render: (p) => <span title={STATE_HELP[p.state]}><Badge>{p.state}</Badge></span> },
            ]}
          />
        </Card>
      </div>
    </>
  );
}
