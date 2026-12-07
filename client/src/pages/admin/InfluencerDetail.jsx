import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ArrowLeft, Copy, Download, IndianRupee, MousePointerClick, Pencil, ShoppingBag, Trash2, Wallet } from 'lucide-react';
import { api, qs } from '../../api/client';
import { useFetch } from '../../hooks/useFetch';
import { formatDate, formatDateTime, formatINR, formatPercent } from '../../lib/format';
import { productLink, storeLink } from '../../lib/referral';
import Card, { ErrorBox, PageHeader, Spinner, StatCard, Tabs } from '../../components/ui/Card';
import DateRange from '../../components/ui/DateRange';
import StatementTable, { exportStatement } from '../../components/money/StatementTable';
import PerformanceTable from '../../components/money/PerformanceTable';
import Table from '../../components/ui/Table';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import CopyField from '../../components/ui/CopyField';
import { Select } from '../../components/ui/Field';
import { useToast } from '../../components/ui/Toast';
import InfluencerFormModal from '../../components/admin/InfluencerFormModal';
import PayoutFormModal from '../../components/admin/PayoutFormModal';

export default function InfluencerDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { data, loading, error, reload } = useFetch(`/admin/influencers/${id}`);
  const { data: productData } = useFetch('/admin/products');
  const [editing, setEditing] = useState(false);
  const [paying, setPaying] = useState(false);
  const [addProduct, setAddProduct] = useState('');
  const [tab, setTab] = useState('statement');
  const [range, setRange] = useState({ from: '', to: '' });
  const { data: statement, reload: reloadStatement } = useFetch(tab === 'statement' ? `/admin/influencers/${id}/statement${qs(range)}` : null);
  const { data: perf } = useFetch(tab === 'daily' ? `/admin/influencers/${id}/performance${qs(range)}` : null);

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorBox error={error} />;

  const { influencer: inf, orders, stats, products: productStats } = data;
  const perProduct = new Map(productStats.map((p) => [p.productId, p]));
  const assigned = new Set(inf.promotions.map((p) => p.productId));
  const available = (productData?.products || []).filter((p) => !assigned.has(p.id) && p.status !== 'ARCHIVED');

  const run = async (fn, msg) => {
    try {
      await fn();
      if (msg) toast(msg);
      reload();
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  const assign = () =>
    addProduct &&
    run(() => api.put(`/admin/influencers/${inf.id}/promotions/${addProduct}`, {}), 'Product assigned').then(() => setAddProduct(''));

  const setPromoCommission = (promo) => {
    const value = window.prompt(
      `Commission % for "${promo.product.title}"\nLeave empty to use their default (${inf.commissionRate}%)`,
      promo.commissionRate ?? '',
    );
    if (value === null) return;
    const rate = value.trim() === '' ? null : Number(value);
    if (rate !== null && (Number.isNaN(rate) || rate < 0 || rate > 100)) return toast('Enter a number between 0 and 100', 'error');
    run(() => api.put(`/admin/influencers/${inf.id}/promotions/${promo.productId}`, { commissionRate: rate }), 'Commission updated');
  };

  const deleteInfluencer = async () => {
    if (!window.confirm(`Delete ${inf.user.name}? This only works for accounts with no sales or payouts. Suspending is usually better.`)) return;
    try {
      await api.del(`/admin/influencers/${inf.id}`);
      toast('Influencer deleted');
      navigate('/admin/influencers');
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  const payoutSummary = [{ influencerId: inf.id, name: inf.user.name, code: inf.code, payoutMethod: inf.payoutMethod, upiId: inf.upiId, bankDetails: inf.bankDetails, ...stats.balance }];

  return (
    <>
      <Link to="/admin/influencers" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-zinc-500 hover:text-brand-700">
        <ArrowLeft size={15} /> Influencers
      </Link>
      <PageHeader
        title={
          <span className="flex items-center gap-3">
            {inf.user.name} <Badge>{inf.status}</Badge>
          </span>
        }
        description={`${inf.user.email}${inf.phone ? ` · ${inf.phone}` : ''}${inf.instagram ? ` · ${inf.instagram}` : ''}`}
      >
        <Button variant="secondary" onClick={() => setEditing(true)}>
          <Pencil size={15} /> Edit
        </Button>
        <Button onClick={() => setPaying(true)}>
          <Wallet size={15} /> Record payout
        </Button>
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Clicks" value={stats.clicks} sub={`${stats.uniqueVisitors} unique visitors`} icon={MousePointerClick} tone="blue" />
        <StatCard label="Sales" value={stats.sales} sub={`${formatPercent(stats.conversionRate)} conversion · ${stats.checkouts} checkouts`} icon={ShoppingBag} tone="green" />
        <StatCard label="Revenue generated" value={formatINR(stats.revenue)} sub={`${stats.couponSales} coupon · ${stats.linkSales} link`} icon={IndianRupee} tone="violet" />
        <StatCard label="Commission pending" value={formatINR(stats.balance.pending)} sub={`Earned ${formatINR(stats.balance.earned)} · Paid ${formatINR(stats.balance.paid)}`} icon={Wallet} tone="amber" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card title="Links & coupon">
          <div className="space-y-4">
            <CopyField label="Store tracking link" value={storeLink(inf.code)} />
            {inf.couponCode && <CopyField label="Coupon code (buyers get each product's offer price)" value={inf.couponCode} />}
            <div className="grid grid-cols-2 gap-3 rounded-lg bg-zinc-50 p-3 text-xs">
              <div><p className="text-zinc-500">Default commission</p><p className="mt-0.5 font-semibold">{formatPercent(inf.commissionRate)}</p></div>
              <div><p className="text-zinc-500">Payout</p><p className="mt-0.5 font-semibold">{inf.upiId || inf.payoutMethod || '—'}</p></div>
            </div>
            {inf.notes && <p className="whitespace-pre-line text-xs text-zinc-500">{inf.notes}</p>}
          </div>
        </Card>

        <Card
          title="Products promoted"
          className="lg:col-span-2"
          padded={false}
          action={
            <div className="flex items-center gap-2">
              <Select value={addProduct} onChange={(e) => setAddProduct(e.target.value)} className="w-52">
                <option value="">Assign a product…</option>
                {available.map((p) => (
                  <option key={p.id} value={p.id}>{p.title}</option>
                ))}
              </Select>
              <Button size="sm" onClick={assign} disabled={!addProduct}>Add</Button>
            </div>
          }
        >
          <Table
            empty="No products assigned yet"
            rows={inf.promotions}
            columns={[
              { key: 'product', label: 'Product', render: (p) => <span className="font-medium">{p.product.title}</span> },
              {
                key: 'commission',
                label: 'Commission',
                render: (p) => (
                  <button onClick={() => setPromoCommission(p)} className="inline-flex items-center gap-1 rounded-md px-2 py-1 -mx-2 hover:bg-zinc-100">
                    {p.commissionRate == null ? <span className="text-zinc-500">{formatPercent(inf.commissionRate)} (default)</span> : <b>{formatPercent(p.commissionRate)}</b>}
                    <Pencil size={11} className="text-zinc-400" />
                  </button>
                ),
              },
              { key: 'clicks', label: 'Clicks', align: 'right', render: (p) => perProduct.get(p.productId)?.clicks || 0 },
              { key: 'sales', label: 'Sales', align: 'right', render: (p) => perProduct.get(p.productId)?.sales || 0 },
              { key: 'revenue', label: 'Revenue', align: 'right', render: (p) => formatINR(perProduct.get(p.productId)?.revenue) },
              {
                key: 'actions',
                label: '',
                align: 'right',
                render: (p) => (
                  <div className="flex justify-end gap-1">
                    <button
                      title="Copy selling link"
                      onClick={() => navigator.clipboard.writeText(productLink(p.product.slug, inf.code)).then(() => toast('Selling link copied'))}
                      className="rounded-md p-2 text-zinc-500 hover:bg-zinc-100"
                    >
                      <Copy size={15} />
                    </button>
                    <button
                      title="Remove"
                      onClick={() => run(() => api.del(`/admin/influencers/${inf.id}/promotions/${p.productId}`), 'Product removed')}
                      className="rounded-md p-2 text-zinc-500 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ),
              },
            ]}
          />
        </Card>
      </div>

      <Card
        className="mt-6"
        padded={false}
        title="History"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Tabs
              value={tab}
              onChange={setTab}
              options={[
                ['statement', 'Statement'],
                ['orders', 'Orders', orders.length],
                ['daily', 'Daily'],
                ['payouts', 'Payouts', inf.payouts.length],
              ]}
            />
            {tab === 'statement' && statement?.entries.length > 0 && (
              <Button size="sm" variant="secondary" onClick={() => exportStatement(`statement-${inf.code}.csv`, statement)}>
                <Download size={13} /> CSV
              </Button>
            )}
          </div>
        }
      >
        {(tab === 'statement' || tab === 'daily') && (
          <div className="border-b border-zinc-100 px-5 py-3">
            <DateRange value={range} onChange={setRange} />
          </div>
        )}
        {tab === 'statement' && (statement ? <StatementTable data={statement} /> : <Spinner />)}
        {tab === 'daily' && (perf ? <PerformanceTable days={perf.days} /> : <Spinner />)}
        {tab === 'orders' && (
          <Table
            empty="No orders yet"
            rows={orders}
            columns={[
              { key: 'date', label: 'Date', render: (o) => formatDateTime(o.createdAt) },
              { key: 'product', label: 'Product', render: (o) => <span className="font-medium">{o.product.title}</span> },
              { key: 'customer', label: 'Buyer', render: (o) => <span className="text-zinc-500">{o.customerEmail || o.customerPhone || '—'}</span> },
              { key: 'source', label: 'Via', render: (o) => <Badge>{o.source}</Badge> },
              { key: 'amount', label: 'Amount', align: 'right', render: (o) => formatINR(o.amount) },
              { key: 'commission', label: 'Commission', align: 'right', render: (o) => `${formatINR(o.commissionAmount)} (${formatPercent(o.commissionRate)})` },
              {
                key: 'status',
                label: 'Status',
                render: (o) => (
                  <span title={o.refundReason || ''}>
                    <Badge>{o.status}</Badge>
                    {o.refundedAt && <span className="ml-1.5 text-[11px] text-zinc-500">{formatDate(o.refundedAt)}</span>}
                  </span>
                ),
              },
            ]}
          />
        )}
        {tab === 'payouts' && (
          <Table
            empty="No payouts yet"
            rows={inf.payouts}
            rowClassName={(p) => (p.status === 'VOID' ? 'bg-zinc-50/60 text-zinc-400' : '')}
            columns={[
              { key: 'paidAt', label: 'Date', render: (p) => formatDate(p.paidAt) },
              { key: 'amount', label: 'Amount', align: 'right', render: (p) => <span className={`font-semibold ${p.status === 'VOID' ? 'line-through' : ''}`}>{formatINR(p.amount)}</span> },
              { key: 'method', label: 'Method' },
              { key: 'reference', label: 'Reference', render: (p) => <span className="font-mono text-xs">{p.reference || '—'}</span> },
              { key: 'note', label: 'Note', render: (p) => <span className="text-zinc-500">{p.note || ''}</span> },
              { key: 'status', label: 'Status', render: (p) => <span title={p.voidReason || ''}><Badge>{p.status}</Badge></span> },
            ]}
          />
        )}
      </Card>

      <div className="mt-10 border-t border-zinc-200 pt-6">
        <Button variant="danger" size="sm" onClick={deleteInfluencer}>
          <Trash2 size={14} /> Delete influencer
        </Button>
      </div>

      <InfluencerFormModal
        open={editing}
        influencer={inf}
        onClose={() => setEditing(false)}
        onSaved={() => {
          toast('Saved');
          setEditing(false);
          reload();
        }}
      />
      <PayoutFormModal
        open={paying}
        influencers={payoutSummary}
        defaultInfluencerId={inf.id}
        onClose={() => setPaying(false)}
        onSaved={() => {
          toast('Payout recorded');
          setPaying(false);
          reload();
          reloadStatement();
        }}
      />
    </>
  );
}
