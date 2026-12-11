// Display helpers. API money values are paise (integers).

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });

export const formatINR = (paise = 0) => inr.format((paise || 0) / 100).replace(/\.00$/, '');
export const toPaise = (rupees) => Math.round(Number(rupees || 0) * 100);
export const toRupees = (paise) => (paise == null ? '' : paise / 100);

export const formatDate = (d) =>
  d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

export const formatDateTime = (d) =>
  d
    ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
    : '—';

export const formatPercent = (n = 0) => `${Number(n || 0).toFixed(n % 1 ? 1 : 0)}%`;

export const CATEGORIES = {
  CLAUDE_SKILL: 'Claude Skills',
  PREMIERE_PACK: 'Premiere Pro Packs',
  AFTER_EFFECTS_PACK: 'After Effects Packs',
  LIGHTROOM_LUT: 'Lightroom LUTs',
  OTHER: 'Other',
};

// Built-in categories are stored as keys (CLAUDE_SKILL); ones the admin adds are stored as their own name.
export const categoryLabel = (c) => CATEGORIES[c] || c || '';

export const slugify = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
