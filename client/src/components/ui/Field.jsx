// Form controls: <Input>, <Select>, <Textarea> — all share the same label/hint layout.

const control =
  'w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm outline-none transition placeholder:text-zinc-400 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10 disabled:bg-zinc-50';

function Wrap({ label, hint, className = '', children }) {
  return (
    <label className={`block ${className}`}>
      {label && <span className="mb-1.5 block text-sm font-medium text-zinc-700">{label}</span>}
      {children}
      {hint && <span className="mt-1 block text-xs text-zinc-500">{hint}</span>}
    </label>
  );
}

export function Input({ label, hint, className, prefix, ...props }) {
  return (
    <Wrap label={label} hint={hint} className={className}>
      <div className="relative">
        {prefix && <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-zinc-500">{prefix}</span>}
        <input className={`${control} h-10 ${prefix ? 'pl-7' : ''}`} {...props} />
      </div>
    </Wrap>
  );
}

export function Select({ label, hint, className, children, ...props }) {
  return (
    <Wrap label={label} hint={hint} className={className}>
      <select className={`${control} h-10`} {...props}>
        {children}
      </select>
    </Wrap>
  );
}

export function Textarea({ label, hint, className, ...props }) {
  return (
    <Wrap label={label} hint={hint} className={className}>
      <textarea className={`${control} min-h-24 py-2`} {...props} />
    </Wrap>
  );
}

export function Toggle({ label, checked, onChange }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 text-sm text-zinc-700">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-5 w-9 rounded-full transition ${checked ? 'bg-brand-600' : 'bg-zinc-300'}`}
      >
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition ${checked ? 'left-4.5' : 'left-0.5'}`} />
      </button>
      {label}
    </label>
  );
}
