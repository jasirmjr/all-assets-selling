import { useState } from 'react';
import { Link } from 'react-router';
import { Ban, Download, IndianRupee, Plus, Wallet, Hourglass } from 'lucide-react';
import { api } from '../../api/client';
import { useFetch } from '../../hooks/useFetch';
import { formatDate, formatINR } from '../../lib/format';
import { downloadCsv } from '../../lib/csv';
import Card, { ErrorBox, PageHeader, Spinner, StatCard } from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Table from '../../components/ui/Table';
import Button from '../../components/ui/Button';
import { useToast } from '../../components/ui/Toast';
import PayoutFormModal from '../../components/admin/PayoutFormModal';

/** Track manual commission payments: who's owed what, and everything paid so far. */
export default function Payouts() {
  const toast = useToast();
  const { data, loading, error, reload } = useFetch('/admin/payouts');
  const [paying, setPaying] = useState(null); // influencerId or '' for any

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorBox error={error} />;

  const totals = data.summary.reduce(
    (t, s) => ({ earned: t.earned + s.earned, paid: t.paid + s.paid, pending: t.pending + Math.max(s.pending, 0) }),
    { earned: 0, paid: 0, pending: 0 },
  );

  const voidPayout = async (p) => {
    const reason = window.prompt(
      `Void this ${formatINR(p.amount)} payout to ${p.influencer.user.name}?

The record stays in the history (crossed out) and the amount is added back to their balance.

Reason:`,
    );
    if (!reason) return;
    try {
      await api.post(`/admin/payouts/${p.id}/void`, { reason });
      toast('Payout voided');
      reload();
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  return (
    <>
      <PageHeader title="Payouts" description="Record the commission you pay each influencer and see what's still pending.">
        <Button
          variant="secondary"
          disabled={!data.payouts.length}
          onClick={() =>
            downloadCsv(
              'payouts.csv',
              data.payouts.map((p) => ({
                Date: formatDate(p.paidAt),
                Influencer: p.influencer.user.name,
                Code: p.influencer.code,
                Amount: p.amount / 100,
                Method: p.method,
                Reference: p.reference || '',
                Note: p.note || '',
                Status: p.status,
                'Void reason': p.voidReason || '',
              })),
            )
          }
        >
          <Download size={15} /> Export CSV
        </Button>
        <Button onClick={() => setPaying('')}>
          <Plus size={16} /> Record payout
        </Button>
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Total commission earned" value={formatINR(totals.earned)} icon={IndianRupee} tone="green" />
        <StatCard label="Total paid" value={formatINR(totals.paid)} icon={Wallet} tone="violet" />
        <StatCard label="Pending to pay" value={formatINR(totals.pending)} icon={Hourglass} tone="amber" />
      </div>

      <Card title="Balance per influencer" className="mt-6" padded={false}>
        <Table
          rowKey="influencerId"
          rows={data.summary}
          empty="No influencers yet"
          columns={[
            { key: 'name', label: 'Influencer', render: (s) => <Link to={`/admin/influencers/${s.influencerId}`} className="font-medium text-brand-700 hover:underline">{s.name}</Link> },
            { key: 'payTo', label: 'Pay to', render: (s) => <span className="font-mono text-xs text-zinc-600">{s.upiId || (s.bankDetails ? 'Bank (see profile)' : '—')}</span> },
            { key: 'earned', label: 'Earned', align: 'right', render: (s) => formatINR(s.earned) },
            { key: 'paid', label: 'Paid', align: 'right', render: (s) => formatINR(s.paid) },
            {
              key: 'pending',
              label: 'Pending',
              align: 'right',
              render: (s) => <span className={s.pending > 0 ? 'font-semibold text-amber-700' : s.pending < 0 ? 'text-sky-700' : ''}>{formatINR(s.pending)}{s.pending < 0 && ' (advance)'}</span>,
            },
            {
              key: 'action',
              label: '',
              align: 'right',
              render: (s) =>
                s.pending > 0 && (
                  <Button size="sm" variant="secondary" onClick={() => setPaying(s.influencerId)}>
                    Pay
                  </Button>
                ),
            },
          ]}
        />
      </Card>

      <Card title="Payment history" subtitle="Voided payouts stay here crossed out, so the record is complete." className="mt-6" padded={false}>
        <Table
          rows={data.payouts}
          empty="No payouts recorded yet"
          rowClassName={(p) => (p.status === 'VOID' ? 'bg-zinc-50/60 text-zinc-400' : '')}
          columns={[
            { key: 'paidAt', label: 'Date', render: (p) => formatDate(p.paidAt) },
            { key: 'influencer', label: 'Influencer', render: (p) => p.influencer.user.name },
            { key: 'amount', label: 'Amount', align: 'right', render: (p) => <span className={`font-medium ${p.status === 'VOID' ? 'line-through' : ''}`}>{formatINR(p.amount)}</span> },
            { key: 'method', label: 'Method' },
            { key: 'reference', label: 'Reference', render: (p) => <span className="font-mono text-xs">{p.reference || '—'}</span> },
            { key: 'note', label: 'Note', render: (p) => <span className="text-zinc-500">{p.note || ''}</span> },
            {
              key: 'status',
              label: 'Status',
              render: (p) =>
                p.status === 'VOID' ? (
                  <span title={`Voided ${formatDate(p.voidedAt)}: ${p.voidReason}`} className="inline-flex items-center gap-1.5">
                    <Badge>VOID</Badge>
                    <span className="max-w-[160px] truncate text-xs">{p.voidReason}</span>
                  </span>
                ) : (
                  <Badge>PAID</Badge>
                ),
            },
            {
              key: 'void',
              label: '',
              align: 'right',
              render: (p) =>
                p.status !== 'VOID' && (
                  <button onClick={() => voidPayout(p)} className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-zinc-400 hover:bg-red-50 hover:text-red-600" title="Void (recorded by mistake)">
                    <Ban size={14} /> Void
                  </button>
                ),
            },
          ]}
        />
      </Card>

      <PayoutFormModal
        open={paying !== null}
        influencers={data.summary}
        defaultInfluencerId={paying || undefined}
        onClose={() => setPaying(null)}
        onSaved={() => {
          toast('Payout recorded');
          setPaying(null);
          reload();
        }}
      />
    </>
  );
}
