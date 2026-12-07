import { formatDate, formatINR, formatPercent } from '../../lib/format';
import { downloadCsv } from '../../lib/csv';
import Table from '../ui/Table';

/** Day-by-day clicks, visitors, sales and commission. days = [{ date, clicks, uniqueVisitors, sales, revenue, commission, refunds }] */
export default function PerformanceTable({ days = [], hideEmpty }) {
  const rows = hideEmpty ? days.filter((d) => d.clicks || d.sales) : days;
  const t = days.reduce(
    (s, d) => ({
      clicks: s.clicks + d.clicks,
      uniqueVisitors: s.uniqueVisitors + d.uniqueVisitors,
      sales: s.sales + d.sales,
      revenue: s.revenue + d.revenue,
      commission: s.commission + d.commission,
      refunds: s.refunds + d.refunds,
    }),
    { clicks: 0, uniqueVisitors: 0, sales: 0, revenue: 0, commission: 0, refunds: 0 },
  );
  const conv = (sales, visitors) => (visitors ? formatPercent(Math.min(100, (sales / visitors) * 100)) : '—');
  const dim = (v, node) => (v ? node : <span className="text-zinc-300">0</span>);

  return (
    <Table
      rowKey="date"
      empty="No activity in this period"
      rows={rows}
      columns={[
        {
          key: 'date',
          label: 'Day',
          render: (d) => (
            <span className="font-medium">
              {formatDate(d.date)}{' '}
              <span className="text-xs font-normal text-zinc-400">{new Date(d.date).toLocaleDateString('en-IN', { weekday: 'short' })}</span>
            </span>
          ),
        },
        { key: 'clicks', label: 'Clicks', align: 'right', render: (d) => dim(d.clicks, d.clicks) },
        { key: 'uniqueVisitors', label: 'Visitors', align: 'right', render: (d) => dim(d.uniqueVisitors, d.uniqueVisitors) },
        { key: 'sales', label: 'Sales', align: 'right', render: (d) => dim(d.sales, <b>{d.sales}</b>) },
        { key: 'conv', label: 'Conversion', align: 'right', render: (d) => conv(d.sales, d.uniqueVisitors) },
        { key: 'revenue', label: 'Sales value', align: 'right', render: (d) => dim(d.revenue, formatINR(d.revenue)) },
        { key: 'commission', label: 'Commission', align: 'right', render: (d) => dim(d.commission, <span className="font-semibold text-emerald-600">{formatINR(d.commission)}</span>) },
        { key: 'refunds', label: 'Refunds', align: 'right', render: (d) => dim(d.refunds, <span className="text-red-600">{d.refunds}</span>) },
      ]}
      footer={['Total', t.clicks, t.uniqueVisitors, t.sales, conv(t.sales, t.uniqueVisitors), formatINR(t.revenue), formatINR(t.commission), t.refunds]}
    />
  );
}

export function exportPerformance(filename, days) {
  downloadCsv(
    filename,
    days.map((d) => ({
      Date: d.date,
      Clicks: d.clicks,
      'Unique visitors': d.uniqueVisitors,
      Sales: d.sales,
      'Sales value': d.revenue / 100,
      Commission: d.commission / 100,
      Refunds: d.refunds,
    })),
  );
}
