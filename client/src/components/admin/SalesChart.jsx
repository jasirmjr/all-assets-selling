import { formatINR } from '../../lib/format';

/** Lightweight daily revenue bar chart (no chart library needed). */
export default function SalesChart({ data = [] }) {
  const max = Math.max(...data.map((d) => d.revenue), 1);
  const total = data.reduce((s, d) => s + d.revenue, 0);

  return (
    <div>
      <p className="num text-2xl font-semibold tracking-tight">{formatINR(total)}</p>
      <p className="text-xs text-zinc-500">Revenue, last 30 days</p>
      <div className="mt-6 flex h-40 items-end gap-[3px]">
        {data.map((d) => (
          <div key={d.date} className="group relative flex h-full flex-1 items-end">
            <div
              className="w-full rounded-t-md bg-brand-600 transition group-hover:bg-brand-800"
              style={{ height: `${Math.max((d.revenue / max) * 100, d.revenue ? 3 : 1)}%`, opacity: d.revenue ? 1 : 0.15 }}
            />
            <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-brand-900 px-2 py-1 text-xs text-white group-hover:block">
              {new Date(d.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}: {formatINR(d.revenue)} · {d.sales} sales
            </div>
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[11px] text-zinc-400">
        <span>{data[0] && new Date(data[0].date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>
        <span>Today</span>
      </div>
    </div>
  );
}
