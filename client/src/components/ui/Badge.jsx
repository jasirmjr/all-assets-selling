// Status shown as plain coloured text (no pill background), used across all tables
const tones = {
  green: 'text-emerald-700',
  yellow: 'text-amber-700',
  red: 'text-red-600',
  blue: 'text-sky-700',
  violet: 'text-brand-600',
  pink: 'text-pink-700',
  gray: 'text-zinc-500',
};

// Status -> colour
const statusTone = {
  ACTIVE: 'green',
  PAID: 'green',
  PENDING: 'yellow',
  CREATED: 'yellow',
  DRAFT: 'gray',
  ARCHIVED: 'gray',
  SUSPENDED: 'red',
  FAILED: 'red',
  REFUNDED: 'red',
  VOID: 'gray',
  COUPON: 'violet',
  LINK: 'violet',
  DIRECT: 'gray',
  AD: 'blue',
  // Ledger entry types
  SALE: 'green',
  REFUND: 'red',
  COMMISSION: 'green',
  REVERSAL: 'red',
  PAYOUT: 'violet',
  PAYOUT_VOID: 'gray',
  // Coupon / pack assignment states
  PAUSED: 'gray',
  SCHEDULED: 'blue',
  EXPIRED: 'red',
  LIMIT_REACHED: 'red',
  NO_COUPON: 'gray',
  INFLUENCER_INACTIVE: 'yellow',
  PACK_INACTIVE: 'gray',
};

const labels = {
  PAYOUT_VOID: 'Payout voided',
  AD: 'Ad',
  CREATED: 'Not paid',
  SCHEDULED: 'Starts later',
  LIMIT_REACHED: 'Limit reached',
  NO_COUPON: 'Link only',
  INFLUENCER_INACTIVE: 'Influencer not active',
  PACK_INACTIVE: 'Pack not live',
};

export default function Badge({ tone, children }) {
  const t = tone || statusTone[children] || 'gray';
  const text =
    typeof children === 'string'
      ? labels[children] || children.charAt(0) + children.slice(1).toLowerCase().replace(/_/g, ' ')
      : children;
  return <span className={`text-xs font-semibold ${tones[t]}`}>{text}</span>;
}
