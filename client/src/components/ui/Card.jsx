export default function Card({ title, subtitle, action, className = '', children, padded = true }) {
  return (
    <div className={`overflow-hidden rounded-2xl border border-zinc-200/70 bg-white shadow-sm shadow-zinc-900/[0.03] ${className}`}>
      {(title || action) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 px-5 py-4">
          <div>
            <h3 className="text-sm font-semibold text-zinc-900">{title}</h3>
            {subtitle && <p className="mt-0.5 text-xs text-zinc-500">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      <div className={padded ? 'p-5' : ''}>{children}</div>
    </div>
  );
}

// Icon chip colours for stat cards
const chip = {
  violet: 'bg-brand-50 text-brand-600 ring-brand-100',
  green: 'bg-emerald-50 text-emerald-600 ring-emerald-100',
  amber: 'bg-amber-50 text-amber-600 ring-amber-100',
  blue: 'bg-sky-50 text-sky-600 ring-sky-100',
  pink: 'bg-pink-50 text-pink-600 ring-pink-100',
  red: 'bg-red-50 text-red-600 ring-red-100',
  gray: 'bg-zinc-100 text-zinc-600 ring-zinc-200',
};

export function StatCard({ label, value, sub, icon: Icon, tone = 'violet' }) {
  return (
    <div className="min-w-0 rounded-2xl border border-zinc-200/70 bg-white p-3.5 shadow-sm shadow-zinc-900/[0.03] sm:p-5">
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        <p className="text-xs font-medium text-zinc-500 sm:text-sm">{label}</p>
        {Icon && (
          <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg ring-1 ring-inset sm:h-9 sm:w-9 sm:rounded-xl ${chip[tone]}`}>
            <Icon size={15} strokeWidth={2} />
          </span>
        )}
      </div>
      <p className="num mt-1 break-words text-lg font-semibold tracking-tight text-zinc-900 sm:text-2xl">{value}</p>
      {sub && <p className="mt-1 text-[11px] leading-snug text-zinc-500 sm:text-xs">{sub}</p>}
    </div>
  );
}

/**
 * Gradient headline card: one big number plus a few supporting figures.
 * items: [{ label, value }]
 */
export function HeroCard({ label, value, sub, items = [], children, className = '' }) {
  return (
    <div className={`relative overflow-hidden rounded-2xl bg-brand-800 p-5 text-white sm:p-6 shadow-lg shadow-brand-900/15 ${className}`}>
      <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm font-medium text-brand-300">{label}</p>
          <p className="num mt-1 text-3xl font-semibold tracking-tight text-brand-50 sm:text-4xl">{value}</p>
          {sub && <p className="mt-1.5 text-sm text-brand-200/80">{sub}</p>}
          {children}
        </div>
        {items.length > 0 && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:min-w-[520px]">
            {items.map((it) => (
              <div key={it.label} className="min-w-0 rounded-xl bg-white/[0.06] px-3 py-2.5 ring-1 sm:px-4 sm:py-3 ring-inset ring-white/10">
                <p className="text-xs text-brand-300">{it.label}</p>
                <p className="num mt-0.5 break-words text-base font-semibold sm:text-lg">{it.value}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function PageHeader({ title, description, children }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">{title}</h1>
        {description && <p className="mt-1 text-sm text-zinc-500">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

/** Pill tabs: options = [[value, label, count?]] */
export function Tabs({ value, onChange, options }) {
  return (
    <div className="inline-flex flex-wrap gap-1 rounded-xl bg-zinc-100/80 p-1">
      {options.map(([k, label, count]) => (
        <button
          key={k}
          onClick={() => onChange(k)}
          className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
            value === k ? 'bg-white text-brand-700 shadow-sm' : 'text-zinc-500 hover:text-zinc-900'
          }`}
        >
          {label}
          {count != null && <span className="ml-1.5 text-xs text-zinc-400">{count}</span>}
        </button>
      ))}
    </div>
  );
}

export function EmptyState({ title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-400">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M3 7h18M3 12h18M3 17h10" strokeLinecap="round" />
        </svg>
      </div>
      <p className="text-sm font-medium text-zinc-900">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-zinc-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Spinner({ className = '' }) {
  return (
    <div className={`flex justify-center py-16 ${className}`}>
      <span className="h-7 w-7 animate-spin rounded-full border-2 border-brand-600 border-r-transparent" />
    </div>
  );
}

export function ErrorBox({ error }) {
  if (!error) return null;
  return <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-inset ring-red-100">{error.message || String(error)}</div>;
}
