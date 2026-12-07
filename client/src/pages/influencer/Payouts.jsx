import { Download, Hourglass, IndianRupee, Wallet } from 'lucide-react';
import { useFetch } from '../../hooks/useFetch';
import { formatDate, formatINR } from '../../lib/format';
import { downloadCsv } from '../../lib/csv';
import Card, { ErrorBox, PageHeader, Spinner, StatCard } from '../../components/ui/Card';
import Table from '../../components/ui/Table';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';

const METHOD = { UPI: 'UPI', BANK: 'Bank transfer', CASH: 'Cash', OTHER: 'Other' };

export default function Payouts() {
  const { data, loading, error } = useFetch('/influencer/payouts');

  if (loading) return <Spinner />;
  if (error) return <ErrorBox error={error} />;
  const { payouts, balance } = data;
  const received = payouts.filter((p) => p.status !== 'VOID');

  return (
    <>
      <PageHeader title="Payouts" description="Every payment the store has made to you.">
        <Button
          variant="secondary"
          disabled={!payouts.length}
          onClick={() =>
            downloadCsv(
              'my-payouts.csv',
              payouts.map((p) => ({
                Date: formatDate(p.paidAt),
                Amount: p.amount / 100,
                Method: METHOD[p.method] || p.method,
                Reference: p.reference || '',
                Note: p.note || '',
                Status: p.status,
                'Void reason': p.voidReason || '',
              })),
            )
          }
        >
          <Download size={15} /> Export
        </Button>
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Total earned" value={formatINR(balance.earned)} icon={IndianRupee} tone="green" />
        <StatCard label="Received" value={formatINR(balance.paid)} sub={`${received.length} payment${received.length === 1 ? '' : 's'}`} icon={Wallet} tone="violet" />
        <StatCard label="Pending" value={formatINR(balance.pending)} sub="Paid manually by the store" icon={Hourglass} tone="amber" />
      </div>

      <Card title="Payment history" subtitle="Use the reference (UTR) to find a payment in your bank or UPI app." className="mt-6" padded={false}>
        <Table
          empty="No payouts yet"
          rows={payouts}
          rowClassName={(p) => (p.status === 'VOID' ? 'bg-zinc-50/60 text-zinc-400' : '')}
          columns={[
            { key: 'paidAt', label: 'Date', render: (p) => formatDate(p.paidAt) },
            { key: 'amount', label: 'Amount', align: 'right', render: (p) => <span className={`font-semibold ${p.status === 'VOID' ? 'line-through' : ''}`}>{formatINR(p.amount)}</span> },
            { key: 'method', label: 'Method', render: (p) => METHOD[p.method] || p.method },
            { key: 'reference', label: 'Reference / UTR', render: (p) => <span className="font-mono text-xs">{p.reference || '—'}</span> },
            { key: 'note', label: 'Note', render: (p) => <span className="text-zinc-500">{p.note || ''}</span> },
            {
              key: 'status',
              label: 'Status',
              render: (p) =>
                p.status === 'VOID' ? (
                  <span className="inline-flex items-center gap-1.5" title={p.voidReason || ''}>
                    <Badge>VOID</Badge> <span className="text-xs">{p.voidReason}</span>
                  </span>
                ) : (
                  <Badge>PAID</Badge>
                ),
            },
          ]}
          footer={payouts.length ? ['Total received', formatINR(balance.paid), '', '', '', ''] : undefined}
        />
      </Card>
    </>
  );
}
