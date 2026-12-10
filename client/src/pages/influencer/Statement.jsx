import { useState } from 'react';
import { Download, IndianRupee, RotateCcw, Wallet, Scale } from 'lucide-react';
import { qs } from '../../api/client';
import { useFetch } from '../../hooks/useFetch';
import { formatINR } from '../../lib/format';
import Card, { ErrorBox, PageHeader, Spinner, StatCard } from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import DateRange from '../../components/ui/DateRange';
import StatementTable, { exportStatement } from '../../components/money/StatementTable';

/** Bank-statement style history of everything earned and paid. */
export default function Statement() {
  const [range, setRange] = useState({ from: '', to: '' });
  const { data, loading, error } = useFetch(`/influencer/statement${qs(range)}`);

  return (
    <>
      <PageHeader title="Earnings statement" description="Every commission you earned, every reversal and every payment, with your running balance.">
        <DateRange value={range} onChange={setRange} />
        <Button variant="secondary" disabled={!data?.entries.length} onClick={() => exportStatement('my-statement.csv', data)}>
          <Download size={15} /> Export
        </Button>
      </PageHeader>

      <ErrorBox error={error} />
      {loading && !data ? (
        <Spinner />
      ) : (
        data && (
          <>
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              <StatCard label="Commission earned" value={formatINR(data.totals.commission)} sub="in this period" icon={IndianRupee} tone="green" />
              <StatCard label="Reversed (refunds)" value={formatINR(data.totals.reversals)} sub="commission taken back" icon={RotateCcw} tone="red" />
              <StatCard label="Paid to you" value={formatINR(data.totals.paid - data.totals.voided)} sub="in this period" icon={Wallet} tone="violet" />
              <StatCard label="Balance owed to you" value={formatINR(data.current)} sub="as of today" icon={Scale} tone="amber" />
            </div>

            <Card title="Statement" subtitle="Newest first. Balance = what the store owes you after each entry." className="mt-6" padded={false}>
              <StatementTable data={data} />
            </Card>

            <p className="mt-4 text-xs text-zinc-500">
              <b>Commission</b> is added when a sale is paid. If the buyer is refunded, a <b>Reversal</b> takes that commission
              back. <b>Payouts</b> are payments the store made to you. A payout recorded by mistake shows as voided and is added back.
            </p>
          </>
        )
      )}
    </>
  );
}
