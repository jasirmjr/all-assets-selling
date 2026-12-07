// Date range filter with quick presets. value = { from, to } as YYYY-MM-DD strings.

const iso = (d) => d.toISOString().slice(0, 10);
const daysAgo = (n) => iso(new Date(Date.now() - n * 86400000));

const presets = [
  { label: 'All time', from: '', to: '' },
  { label: '7 days', from: () => daysAgo(6), to: () => iso(new Date()) },
  { label: '30 days', from: () => daysAgo(29), to: () => iso(new Date()) },
  {
    label: 'This month',
    from: () => iso(new Date(new Date().getFullYear(), new Date().getMonth(), 1)),
    to: () => iso(new Date()),
  },
];

export default function DateRange({ value, onChange }) {
  const val = (v) => (typeof v === 'function' ? v() : v);
  const active = (p) => val(p.from) === value.from && val(p.to) === value.to;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex rounded-xl border border-zinc-200 bg-white p-1 shadow-sm">
        {presets.map((p) => (
          <button
            key={p.label}
            onClick={() => onChange({ from: val(p.from), to: val(p.to) })}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
              active(p) ? 'bg-brand-600 text-white shadow-sm' : 'text-zinc-600 hover:text-brand-700'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>
      <input
        type="date"
        value={value.from}
        onChange={(e) => onChange({ ...value, from: e.target.value })}
        className="h-9 rounded-xl border border-zinc-200 bg-white px-2 text-xs shadow-sm outline-none focus:border-brand-500"
      />
      <span className="text-xs text-zinc-400">to</span>
      <input
        type="date"
        value={value.to}
        onChange={(e) => onChange({ ...value, to: e.target.value })}
        className="h-9 rounded-xl border border-zinc-200 bg-white px-2 text-xs shadow-sm outline-none focus:border-brand-500"
      />
    </div>
  );
}
