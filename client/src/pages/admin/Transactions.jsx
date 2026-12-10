import { useState } from 'react';
import { Link } from 'react-router';
import { Download, IndianRupee, RotateCcw, Wallet, Percent, Landmark } from 'lucide-react';
import { qs } from '../../api/client';
import { useFetch } from '../../hooks/useFetch';
import { formatDateTime, formatINR } from '../../lib/format';
import { downloadCsv } from '../../lib/csv';
import Card, { ErrorBox, HeroCard, PageHeader, Spinner, StatCard, Tabs } from '../../components/ui/Card';
import Table from '../../components/ui/Table';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import DateRange from '../../components/ui/DateRange';
import { Money } from '../../components/money/StatementTable';

const TYPES = [
  ['', 'All'],
  ['SALE', 'Sales'],
  ['REFUND', 'Refunds'],
  ['PAYOUT', 'Payouts'],
  ['PAYOUT_VOID', 'Voided payouts'],
];

/** Every rupee in and out: buyer payments, refunds and influencer payouts. */
export default function Transactions() {
  const [filters, setFilters] = useState({ from: '', to: '', type: '' });
  const { data, loading, error } = useFetch(`/admin/reports/transactions${qs(filters)}`);
  const s = data?.summary;

  const exportCsv = () =>
    downloadCsv(
      'transactions.csv',
      data.entries.map((e) => ({
        Date: new Date(e.date).toLocaleString('en-IN'),
        Type: e.type,
        Party: e.party,
        Details: e.description,
        Influencer: e.influencer?.name || '',
        Reference: e.reference || '',
        'Money in': e.moneyIn / 100,
        'Money out': e.moneyOut / 100,
        Commission: e.commission != null ? e.commission / 100 : '',
        Note: e.voided ? 'voided' : e.refunded ? 'later refunded' : '',
      })),
    );

  return (
    <>
      <PageHeader title="Transactions" description="Every payment received, refund given and payout made, in one ledger.">
        <DateRange value={filters} onChange={(r) => setFilters({ ...filters, ...r })} />
        <Button variant="secondary" onClick={exportCsv} disabled={!data?.entries.length}>
          <Download size={15} /> Export CSV
        </Button>
      </PageHeader>

      <ErrorBox error={error} />
      {loading && !data ? (
        <Spinner />
      ) : (
        s && (
          <>
            <HeroCard
              label="Store earnings"
              value={formatINR(s.storeEarnings)}
              sub="Sales − refunds − influencer commission, for the selected period (before Razorpay fees and tax)"
              items={[
                { label: 'Received from buyers', value: formatINR(s.sales) },
                { label: 'Refunded', value: formatINR(s.refunds) },
                { label: 'Commission earned', value: formatINR(s.commissionEarned) },
                { label: 'Paid to influencers', value: formatINR(s.payouts) },
              ]}
            />

            <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              <StatCard label="Sales" value={s.salesCount} sub={`${formatINR(s.sales)} received`} icon={IndianRupee} tone="green" />
              <StatCard label="Refunds" value={s.refundsCount} sub={`${formatINR(s.refunds)} returned`} icon={RotateCcw} tone="red" />
              <StatCard label="Net sales" value={formatINR(s.netSales)} sub="after refunds" icon={Percent} tone="violet" />
              <StatCard label="Net cash flow" value={formatINR(s.cashFlow)} sub="received − refunded − paid out" icon={Landmark} tone="blue" />
            </div>

            <Card
              className="mt-6"
              padded={false}
              title="Ledger"
              subtitle="Newest first"
              action={<Tabs value={filters.type} onChange={(type) => setFilters({ ...filters, type })} options={TYPES} />}
            >
              <Table
                rows={data.entries}
                empty="No transactions in this period"
                rowClassName={(e) => (e.voided ? 'opacity-50 [&_td]:line-through' : '')}
                columns={[
                  { key: 'date', label: 'Date', render: (e) => formatDateTime(e.date) },
                  { key: 'type', label: 'Type', render: (e) => <Badge>{e.type}</Badge> },
                  {
                    key: 'party',
                    label: 'Party',
                    render: (e) =>
                      e.type.startsWith('PAYOUT') ? (
                        <Link to={`/admin/influencers/${e.influencer.id}`} className="font-medium text-brand-700 hover:underline">
                          {e.party}
                        </Link>
                      ) : (
                        <span className="text-zinc-700">{e.party}</span>
                      ),
                  },
                  {
                    key: 'description',
                    label: 'Details',
                    className: 'max-w-[260px] truncate',
                    render: (e) => (
                      <span title={e.description}>
                        {e.description}
                        {e.refunded && <span className="ml-1.5 text-xs text-red-500">(refunded later)</span>}
                      </span>
                    ),
                  },
                  {
                    key: 'influencer',
                    label: 'Influencer',
                    render: (e) =>
                      e.type === 'SALE' || e.type === 'REFUND' ? (
                        e.influencer ? (
                          <Link to={`/admin/influencers/${e.influencer.id}`} className="text-xs font-medium text-zinc-600 hover:text-brand-700">
                            {e.influencer.name}
                          </Link>
                        ) : (
                          <span className="text-xs text-zinc-400">Direct</span>
                        )
                      ) : (
                        ''
                      ),
                  },
                  { key: 'reference', label: 'Reference', render: (e) => <span className="font-mono text-xs text-zinc-500">{e.reference || '—'}</span> },
                  { key: 'in', label: 'Money in', align: 'right', render: (e) => <Money value={e.moneyIn} sign="+" /> },
                  { key: 'out', label: 'Money out', align: 'right', render: (e) => <Money value={e.moneyOut} sign="−" /> },
                  {
                    key: 'commission',
                    label: 'Commission',
                    align: 'right',
                    render: (e) =>
                      e.commission ? (
                        <span className={e.commission < 0 ? 'text-red-600' : 'text-zinc-700'}>{formatINR(e.commission)}</span>
                      ) : (
                        <span className="text-zinc-300">—</span>
                      ),
                  },
                ]}
                footer={
                  data.entries.length
                    ? [
                        `${data.entries.length} entries`,
                        '',
                        '',
                        '',
                        '',
                        '',
                        <span key="i" className="text-emerald-600">+{formatINR(data.entries.reduce((t, e) => t + e.moneyIn, 0))}</span>,
                        <span key="o" className="text-red-600">−{formatINR(data.entries.reduce((t, e) => t + e.moneyOut, 0))}</span>,
                        formatINR(data.entries.reduce((t, e) => t + (e.commission || 0), 0)),
                      ]
                    : undefined
                }
              />
            </Card>
            <p className="mt-4 flex items-center gap-1.5 text-xs text-zinc-500">
              <Wallet size={13} /> Voided payouts stay in the ledger crossed out, with a matching "Payout voided" entry, so nothing is ever erased.
            </p>
          </>
        )
      )}
    </>
  );
}
