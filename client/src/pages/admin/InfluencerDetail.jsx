import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ArrowLeft, Copy, Download, IndianRupee, MousePointerClick, Pause, Pencil, Play, Plus, ShoppingBag, Trash2, Wallet } from 'lucide-react';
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
import { useToast } from '../../components/ui/Toast';
import InfluencerFormModal from '../../components/admin/InfluencerFormModal';
import PayoutFormModal from '../../components/admin/PayoutFormModal';
import PromotionFormModal from '../../components/admin/PromotionFormModal';
import { STATE_HELP, usesText, validityText } from '../../lib/coupons';

export default function InfluencerDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { data, loading, error, reload } = useFetch(`/admin/influencers/${id}`);
  const { data: productData } = useFetch('/admin/products');
  const [editing, setEditing] = useState(false);
  const [paying, setPaying] = useState(false);
  const [promoForm, setPromoForm] = useState(null); // { promotion } or {} for a new assignment
  const [tab, setTab] = useState('statement');
  const [range, setRange] = useState({ from: '', to: '' });
  const { data: statement, reload: reloadStatement } = useFetch(tab === 'statement' ? `/admin/influencers/${id}/statement${qs(range)}` : null);
  const { data: perf } = useFetch(tab === 'daily' ? `/admin/influencers/${id}/performance${qs(range)}` : null);

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorBox error={error} />;

  const { influencer: inf, orders, stats } = data;
  const codes = [...new Set(inf.promotions.map((p) => p.couponCode).filter(Boolean))];

  const run = async (fn, msg) => {
    try {
      await fn();
      if (msg) toast(msg);
      reload();
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  const togglePause = (p) =>
    run(() => api.put(`/admin/influencers/${inf.id}/promotions/${p.productId}`, { active: !p.active }), p.active ? 'Paused' : 'Resumed');
  const removePromo = (p) =>
    window.confirm(`Remove "${p.product.title}" from ${inf.user.name}?`) &&
    run(() => api.del(`/admin/influencers/${inf.id}/promotions/${p.productId}`), 'Pack removed');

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

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Clicks" value={stats.clicks} sub={`${stats.uniqueVisitors} unique visitors`} icon={MousePointerClick} tone="blue" />
        <StatCard label="Sales" value={stats.sales} sub={`${formatPercent(stats.conversionRate)} conversion · ${stats.checkouts} checkouts`} icon={ShoppingBag} tone="green" />
        <StatCard label="Revenue generated" value={formatINR(stats.revenue)} sub={`${stats.couponSales} coupon · ${stats.linkSales} link`} icon={IndianRupee} tone="violet" />
        <StatCard label="Commission pending" value={formatINR(stats.balance.pending)} sub={`Earned ${formatINR(stats.balance.earned)} · Paid ${formatINR(stats.balance.paid)}`} icon={Wallet} tone="amber" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card title="Referral link & codes">
          <div className="space-y-4">
            <CopyField label="Store tracking link" value={storeLink(inf.code)} />
            <div>
              <p className="mb-1.5 text-xs font-medium text-zinc-500">Coupon codes (each works only on its packs)</p>
              {codes.length ? (
                <div className="flex flex-wrap gap-1.5">
                  {codes.map((c) => (
                    <span key={c} className="rounded-md bg-brand-50 px-2 py-1 font-mono text-xs font-semibold text-brand-700 ring-1 ring-inset ring-brand-100">
                      {c} <span className="font-sans font-normal text-zinc-500">· {inf.promotions.filter((p) => p.couponCode === c).length} pack(s)</span>
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-zinc-500">No coupon codes yet. Assign a pack with a code.</p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3 rounded-lg bg-zinc-50 p-3 text-xs">
              <div><p className="text-zinc-500">Default commission</p><p className="mt-0.5 font-semibold">{formatPercent(inf.commissionRate)}</p></div>
              <div><p className="text-zinc-500">Payout</p><p className="mt-0.5 font-semibold">{inf.upiId || inf.payoutMethod || '—'}</p></div>
            </div>
            {inf.notes && <p className="whitespace-pre-line text-xs text-zinc-500">{inf.notes}</p>}
          </div>
        </Card>

        <Card
          title="Packs & coupon settings"
          subtitle="Commission is earned only on these packs, and only while active"
          className="lg:col-span-2"
          padded={false}
          action={
            <Button size="sm" onClick={() => setPromoForm({})}>
              <Plus size={14} /> Assign packs
            </Button>
          }
        >
          <Table
            empty="No packs assigned yet"
            emptyDescription="Assign packs to give this influencer coupon codes and link commission."
            rows={inf.promotions}
            rowClassName={(p) => (p.state === 'ACTIVE' || p.state === 'NO_COUPON' ? '' : 'bg-zinc-50/70')}
            columns={[
              {
                key: 'product',
                label: 'Pack',
                render: (p) => (
                  <div>
                    <p className="font-medium">{p.product.title}</p>
                    <p className="text-xs text-zinc-500">{formatINR(p.product.price)}</p>
                  </div>
                ),
              },
              {
                key: 'code',
                label: 'Code',
                render: (p) => (p.couponCode ? <span className="font-mono text-xs font-semibold text-brand-700">{p.couponCode}</span> : <span className="text-xs text-zinc-400">—</span>),
              },
              {
                key: 'price',
                label: 'Buyer pays',
                align: 'right',
                render: (p) =>
                  p.couponCode ? (
                    <span title={p.couponPrice != null ? 'Custom price for this influencer' : "Pack's offer price"}>
                      {formatINR(p.buyerPrice)}
                      {p.couponPrice != null && <span className="ml-1 text-[10px] font-semibold text-brand-600">CUSTOM</span>}
                    </span>
                  ) : (
                    <span className="text-zinc-400">—</span>
                  ),
              },
              {
                key: 'rate',
                label: 'Commission',
                align: 'right',
                render: (p) => (p.commissionRate == null ? <span className="text-zinc-500">{formatPercent(p.effectiveRate)}</span> : <b>{formatPercent(p.effectiveRate)}</b>),
              },
              { key: 'valid', label: 'Valid', render: (p) => <span className="whitespace-nowrap text-xs text-zinc-600">{p.couponCode ? validityText(p) : '—'}</span> },
              { key: 'uses', label: 'Uses', align: 'right', render: (p) => (p.couponCode ? usesText(p) : '—') },
              { key: 'sales', label: 'Sales', align: 'right', render: (p) => <span title={`${p.stats.couponSales} coupon · ${p.stats.linkSales} link · ${p.clicks} clicks`}>{p.stats.sales}</span> },
              { key: 'revenue', label: 'Revenue', align: 'right', render: (p) => formatINR(p.stats.revenue) },
              { key: 'earned', label: 'Earned', align: 'right', render: (p) => <span className="text-emerald-700">{formatINR(p.stats.commission)}</span> },
              { key: 'state', label: 'Status', render: (p) => <span title={STATE_HELP[p.state]}><Badge>{p.state}</Badge></span> },
              {
                key: 'actions',
                label: '',
                align: 'right',
                render: (p) => (
                  <div className="flex justify-end gap-0.5">
                    <button title="Edit settings" onClick={() => setPromoForm({ promotion: p })} className="rounded-md p-2 text-zinc-500 hover:bg-zinc-100">
                      <Pencil size={14} />
                    </button>
                    <button title={p.active ? 'Pause' : 'Resume'} onClick={() => togglePause(p)} className="rounded-md p-2 text-zinc-500 hover:bg-zinc-100">
                      {p.active ? <Pause size={14} /> : <Play size={14} />}
                    </button>
                    <button
                      title="Copy selling link"
                      onClick={() => navigator.clipboard.writeText(productLink(p.product.slug, inf.code)).then(() => toast('Selling link copied'))}
                      className="rounded-md p-2 text-zinc-500 hover:bg-zinc-100"
                    >
                      <Copy size={14} />
                    </button>
                    <button title="Remove" onClick={() => removePromo(p)} className="rounded-md p-2 text-zinc-500 hover:bg-red-50 hover:text-red-600">
                      <Trash2 size={14} />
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
      <PromotionFormModal
        open={Boolean(promoForm)}
        influencer={inf}
        products={productData?.products || []}
        promotion={promoForm?.promotion}
        onClose={() => setPromoForm(null)}
        onSaved={(opts) => {
          reload();
          if (opts?.keepOpen) return;
          toast(promoForm?.promotion ? 'Settings saved' : 'Packs assigned');
          setPromoForm(null);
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
