import { useState } from 'react';
import { Download } from 'lucide-react';
import { qs } from '../../api/client';
import { useFetch } from '../../hooks/useFetch';
import Card, { ErrorBox, PageHeader, Spinner } from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import DateRange from '../../components/ui/DateRange';
import PerformanceTable, { exportPerformance } from '../../components/money/PerformanceTable';

const iso = (d) => d.toISOString().slice(0, 10);

/** Day-by-day breakdown of clicks, visitors, sales and commission. */
export default function Performance() {
  const [range, setRange] = useState({ from: iso(new Date(Date.now() - 29 * 86400000)), to: iso(new Date()) });
  const [hideEmpty, setHideEmpty] = useState(false);
  const { data, loading, error } = useFetch(`/influencer/performance${qs(range)}`);

  return (
    <>
      <PageHeader title="Daily performance" description="How your links performed each day. Defaults to the last 30 days.">
        <DateRange value={range} onChange={setRange} />
        <Button variant="secondary" disabled={!data?.days.length} onClick={() => exportPerformance('my-performance.csv', data.days)}>
          <Download size={15} /> Export
        </Button>
      </PageHeader>

      <ErrorBox error={error} />
      <Card
        title="Day by day"
        padded={false}
        action={
          <label className="flex items-center gap-2 text-xs text-zinc-600">
            <input type="checkbox" checked={hideEmpty} onChange={(e) => setHideEmpty(e.target.checked)} className="accent-brand-600" />
            Hide days with no activity
          </label>
        }
      >
        {loading && !data ? <Spinner /> : <PerformanceTable days={data?.days} hideEmpty={hideEmpty} />}
      </Card>
    </>
  );
}
