import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { Download, IndianRupee, Tag, Ticket, TrendingDown } from 'lucide-react';
import { useFetch } from '../../hooks/useFetch';
import { formatINR, formatPercent } from '../../lib/format';
import { downloadCsv } from '../../lib/csv';
import { STATE_HELP, usesText, validityText } from '../../lib/coupons';
import Card, { ErrorBox, PageHeader, Spinner, StatCard } from '../../components/ui/Card';
import Table from '../../components/ui/Table';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Input, Select } from '../../components/ui/Field';

const STATES = ['ACTIVE', 'NO_COUPON', 'PAUSED', 'SCHEDULED', 'EXPIRED', 'LIMIT_REACHED', 'INFLUENCER_INACTIVE', 'PACK_INACTIVE'];

/** Every influencer x pack assignment: code, buyer price, commission, validity, usage and sales. */
export default function Coupons() {
  const navigate = useNavigate();
  const { data, loading, error } = useFetch('/admin/coupons');
  const [q, setQ] = useState('');
  const [state, setState] = useState('');
  const [influencer, setInfluencer] = useState('');
  const [pack, setPack] = useState('');

  const rows = data?.promotions || [];
  const influencers = useMemo(() => [...new Map(rows.map((p) => [p.influencerId, p.influencer.user.name])).entries()], [rows]);
  const packs = useMemo(() => [...new Map(rows.map((p) => [p.productId, p.product.title])).entries()], [rows]);
  const shown = rows.filter(
    (p) =>
      (!q || `${p.couponCode || ''} ${p.influencer.user.name} ${p.influencer.code} ${p.product.title}`.toLowerCase().includes(q.toLowerCase())) &&
      (!state || p.state === state) &&
      (!influencer || p.influencerId === influencer) &&
      (!pack || p.productId === pack),
  );
  const s = data?.summary;

  const exportCsv = () =>
    downloadCsv(
      'coupons.csv',
      shown.map((p) => ({
        Code: p.couponCode || '',
        Influencer: p.influencer.user.name,
        'Referral code': p.influencer.code,
        Pack: p.product.title,
        'Pack price': p.product.price / 100,
        'Buyer pays with code': p.buyerPrice != null ? p.buyerPrice / 100 : '',
        'Custom price': p.couponPrice != null ? 'yes' : 'no',
        'Commission %': p.effectiveRate,
        'Valid from': p.startsAt || '',
        'Valid until': p.endsAt || '',
        Uses: p.uses,
        'Max uses': p.maxUses ?? '',
        Status: p.state,
        Clicks: p.clicks,
        'Coupon sales': p.stats.couponSales,
        'Link sales': p.stats.linkSales,
        Revenue: p.stats.revenue / 100,
        'Discount given': p.stats.discount / 100,
        Commission: p.stats.commission / 100,
      })),
    );

  return (
    <>
      <PageHeader title="Coupons" description="Every influencer and pack pairing: which code works where, at what price, until when, and how it is performing.">
        <Button variant="secondary" onClick={exportCsv} disabled={!shown.length}>
          <Download size={15} /> Export CSV
        </Button>
      </PageHeader>

      <ErrorBox error={error} />
      {loading && !data ? (
        <Spinner />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <StatCard label="Coupon codes" value={s.codes} sub={`${s.activeCodes} working now · ${s.assignments} pack assignments`} icon={Ticket} tone="violet" />
            <StatCard label="Sales via influencers" value={s.couponSales + s.linkSales} sub={`${s.couponSales} coupon · ${s.linkSales} link`} icon={Tag} tone="green" />
            <StatCard label="Revenue" value={formatINR(s.revenue)} sub={`Commission ${formatINR(s.commission)}`} icon={IndianRupee} tone="blue" />
            <StatCard label="Discount given" value={formatINR(s.discount)} sub="vs full pack prices" icon={TrendingDown} tone="amber" />
          </div>

          <Card className="mt-6" padded={false}>
            <div className="grid gap-3 border-b border-zinc-100 p-4 sm:grid-cols-4">
              <Input placeholder="Search code, influencer or pack" value={q} onChange={(e) => setQ(e.target.value)} />
              <Select value={state} onChange={(e) => setState(e.target.value)}>
                <option value="">All statuses</option>
                {STATES.map((st) => (
                  <option key={st} value={st}>{st.charAt(0) + st.slice(1).toLowerCase().replace(/_/g, ' ')} ({s.states[st] || 0})</option>
                ))}
              </Select>
              <Select value={influencer} onChange={(e) => setInfluencer(e.target.value)}>
                <option value="">All influencers</option>
                {influencers.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
              </Select>
              <Select value={pack} onChange={(e) => setPack(e.target.value)}>
                <option value="">All packs</option>
                {packs.map(([id, title]) => <option key={id} value={id}>{title}</option>)}
              </Select>
            </div>
            <Table
              empty={rows.length ? 'Nothing matches these filters' : 'No packs assigned to influencers yet'}
              emptyDescription={rows.length ? undefined : 'Open an influencer and use "Assign packs" to create codes.'}
              rows={shown}
              onRowClick={(p) => navigate(`/admin/influencers/${p.influencerId}`)}
              columns={[
                { key: 'code', label: 'Code', render: (p) => (p.couponCode ? <span className="font-mono text-xs font-semibold text-brand-700">{p.couponCode}</span> : <span className="text-xs text-zinc-400">Link only</span>) },
                { key: 'influencer', label: 'Influencer', render: (p) => <span className="font-medium">{p.influencer.user.name}</span> },
                { key: 'pack', label: 'Pack', render: (p) => p.product.title },
                {
                  key: 'price',
                  label: 'Buyer pays',
                  align: 'right',
                  render: (p) =>
                    p.couponCode ? (
                      <span>
                        {formatINR(p.buyerPrice)}
                        {p.buyerPrice < p.product.price && <span className="block text-[11px] text-zinc-400 line-through">{formatINR(p.product.price)}</span>}
                      </span>
                    ) : (
                      formatINR(p.product.price)
                    ),
                },
                { key: 'rate', label: 'Commission', align: 'right', render: (p) => formatPercent(p.effectiveRate) },
                { key: 'valid', label: 'Valid', render: (p) => <span className="whitespace-nowrap text-xs">{p.couponCode ? validityText(p) : '—'}</span> },
                { key: 'uses', label: 'Uses', align: 'right', render: (p) => (p.couponCode ? usesText(p) : '—') },
                { key: 'sales', label: 'Sales', align: 'right', render: (p) => <span title={`${p.stats.couponSales} coupon · ${p.stats.linkSales} link · ${p.clicks} clicks`}>{p.stats.sales}</span> },
                { key: 'revenue', label: 'Revenue', align: 'right', render: (p) => formatINR(p.stats.revenue) },
                { key: 'commission', label: 'Commission earned', align: 'right', render: (p) => <span className="text-emerald-700">{formatINR(p.stats.commission)}</span> },
                { key: 'state', label: 'Status', render: (p) => <span title={STATE_HELP[p.state]}><Badge>{p.state}</Badge></span> },
              ]}
            />
          </Card>
        </>
      )}
    </>
  );
}
