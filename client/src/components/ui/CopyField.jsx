import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

/** Read-only value with a copy button — used for referral links & coupon codes. */
export default function CopyField({ label, value }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <div>
      {label && <p className="mb-1.5 text-xs font-medium text-zinc-500">{label}</p>}
      <div className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 py-1 pl-3 pr-1">
        <span className="min-w-0 flex-1 truncate font-mono text-xs text-zinc-700">{value}</span>
        <button
          onClick={copy}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-xs font-medium text-brand-700 shadow-sm ring-1 ring-zinc-200 hover:bg-brand-50"
        >
          {copied ? <Check size={13} /> : <Copy size={13} />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
    </div>
  );
}
