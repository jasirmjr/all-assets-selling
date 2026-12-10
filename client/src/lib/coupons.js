// Shared helpers for influencer x pack assignments (coupon codes, validity, usage).
import { formatDate } from './format';

/** Plain-language explanation of each coupon state, shown as a tooltip / hint. */
export const STATE_HELP = {
  ACTIVE: 'Code works and sales earn commission',
  PAUSED: 'Paused: the code does not work and link sales on this pack earn nothing',
  SCHEDULED: 'The code starts working on its start date',
  EXPIRED: 'The code passed its end date',
  LIMIT_REACHED: 'The code was used as many times as allowed',
  NO_COUPON: 'No coupon for this pack; only link sales earn commission',
  INFLUENCER_INACTIVE: 'The influencer is pending or suspended, so nothing works',
  PACK_INACTIVE: 'The pack is a draft or archived',
};

/** "12 Jan → 31 Jan", "from 12 Jan", "until 31 Jan" or "Always". */
export function validityText(p) {
  if (p.startsAt && p.endsAt) return `${formatDate(p.startsAt)} → ${formatDate(p.endsAt)}`;
  if (p.startsAt) return `From ${formatDate(p.startsAt)}`;
  if (p.endsAt) return `Until ${formatDate(p.endsAt)}`;
  return 'Always';
}

/** "3 / 10", or "3" when unlimited. */
export const usesText = (p) => (p.maxUses != null ? `${p.uses} / ${p.maxUses}` : String(p.uses ?? 0));

/** yyyy-mm-dd for <input type="date"> from an ISO date (local day). */
export function toDateInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Start of the chosen local day / end of the chosen local day, as ISO, or null. */
export const dayStart = (v) => (v ? new Date(`${v}T00:00:00`).toISOString() : null);
export const dayEnd = (v) => (v ? new Date(`${v}T23:59:59.999`).toISOString() : null);
