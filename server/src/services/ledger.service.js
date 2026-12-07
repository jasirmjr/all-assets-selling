// Money history, built from the orders and payouts themselves (no separate ledger table to drift).
//
// Influencer statement (what the store owes the influencer):
//   COMMISSION   + commission when a sale is paid
//   REVERSAL     - same commission when that order is later refunded
//   PAYOUT       - money the admin paid them
//   PAYOUT_VOID  + a payout that was recorded by mistake and voided
//
// Store transactions (all money moving through the store):
//   SALE         money in from a buyer
//   REFUND       money back to a buyer
//   PAYOUT       money out to an influencer
//   PAYOUT_VOID  a voided payout, reversing the PAYOUT
import { prisma } from '../lib/prisma.js';

const shortId = (id) => id.slice(-8).toUpperCase();
const inRange = (date, range) =>
  !range || ((!range.gte || date >= range.gte) && (!range.lte || date <= range.lte));

/** Orders that were ever paid (refunded ones were paid first). */
const everPaid = { status: { in: ['PAID', 'REFUNDED'] }, paidAt: { not: null } };

/**
 * Influencer statement with a running balance.
 * With a date range, `opening` is the balance carried in from before the range.
 * Entries are returned newest first.
 */
export async function influencerStatement(influencerId, range) {
  const [orders, payouts] = await Promise.all([
    prisma.order.findMany({
      where: { influencerId, ...everPaid },
      include: { product: { select: { title: true } } },
    }),
    prisma.payout.findMany({ where: { influencerId } }),
  ]);

  const entries = [];
  for (const o of orders) {
    if (o.commissionAmount <= 0) continue;
    const base = { orderId: o.id, product: o.product.title, source: o.source, saleAmount: o.amount, rate: o.commissionRate };
    entries.push({
      ...base,
      id: `c_${o.id}`,
      date: o.paidAt,
      type: 'COMMISSION',
      description: `${o.commissionRate}% of ${o.product.title} sale`,
      reference: `Order ${shortId(o.id)}`,
      credit: o.commissionAmount,
      debit: 0,
    });
    if (o.status === 'REFUNDED') {
      entries.push({
        ...base,
        id: `r_${o.id}`,
        date: o.refundedAt || o.updatedAt,
        type: 'REVERSAL',
        description: `Refunded: ${o.product.title}${o.refundReason ? ` (${o.refundReason})` : ''}`,
        reference: `Order ${shortId(o.id)}`,
        credit: 0,
        debit: o.commissionAmount,
      });
    }
  }
  for (const p of payouts) {
    entries.push({
      id: `p_${p.id}`,
      payoutId: p.id,
      date: p.paidAt,
      type: 'PAYOUT',
      description: `Paid via ${p.method}${p.note ? ` · ${p.note}` : ''}`,
      reference: p.reference || '',
      method: p.method,
      credit: 0,
      debit: p.amount,
      voided: p.status === 'VOID',
    });
    if (p.status === 'VOID') {
      entries.push({
        id: `v_${p.id}`,
        payoutId: p.id,
        date: p.voidedAt || p.createdAt,
        type: 'PAYOUT_VOID',
        description: `Payout voided${p.voidReason ? `: ${p.voidReason}` : ''}`,
        reference: p.reference || '',
        credit: p.amount,
        debit: 0,
      });
    }
  }

  // Oldest first to compute the running balance
  entries.sort((a, b) => a.date - b.date || (a.type === 'COMMISSION' ? -1 : 1));
  let balance = 0;
  let opening = 0;
  const shown = [];
  const totals = { commission: 0, reversals: 0, paid: 0, voided: 0 };
  for (const e of entries) {
    balance += e.credit - e.debit;
    e.balance = balance;
    if (!inRange(e.date, range)) {
      if (range?.gte && e.date < range.gte) opening = balance;
      continue;
    }
    shown.push(e);
    if (e.type === 'COMMISSION') totals.commission += e.credit;
    if (e.type === 'REVERSAL') totals.reversals += e.debit;
    if (e.type === 'PAYOUT') totals.paid += e.debit;
    if (e.type === 'PAYOUT_VOID') totals.voided += e.credit;
  }
  const closing = shown.length ? shown[shown.length - 1].balance : opening;

  return { entries: shown.reverse(), opening, closing, current: balance, totals };
}

/** Every money movement in the store, newest first, plus a summary for the range. */
export async function storeTransactions(range, { type } = {}) {
  // Only filter by date when a range is given (an OR of empty filters would match nothing)
  const when = (a, b) => (range ? { OR: [{ [a]: range }, { [b]: range }] } : {});
  const [orders, payouts] = await Promise.all([
    prisma.order.findMany({
      where: { ...everPaid, ...when('paidAt', 'refundedAt') },
      include: {
        product: { select: { title: true } },
        influencer: { select: { id: true, code: true, user: { select: { name: true } } } },
      },
    }),
    prisma.payout.findMany({
      where: when('paidAt', 'voidedAt'),
      include: { influencer: { select: { id: true, code: true, user: { select: { name: true } } } } },
    }),
  ]);

  const entries = [];
  for (const o of orders) {
    const customer = o.customerEmail || o.customerPhone || 'Unknown buyer';
    const influencer = o.influencer ? { id: o.influencer.id, name: o.influencer.user.name, code: o.influencer.code } : null;
    if (inRange(o.paidAt, range)) {
      entries.push({
        id: `s_${o.id}`,
        orderId: o.id,
        date: o.paidAt,
        type: 'SALE',
        party: customer,
        description: o.product.title,
        influencer,
        source: o.source,
        reference: o.razorpayPaymentId || '',
        moneyIn: o.amount,
        moneyOut: 0,
        commission: o.commissionAmount,
        refunded: o.status === 'REFUNDED',
      });
    }
    if (o.status === 'REFUNDED' && inRange(o.refundedAt || o.updatedAt, range)) {
      entries.push({
        id: `r_${o.id}`,
        orderId: o.id,
        date: o.refundedAt || o.updatedAt,
        type: 'REFUND',
        party: customer,
        description: `${o.product.title}${o.refundReason ? ` · ${o.refundReason}` : ''}`,
        influencer,
        reference: o.razorpayPaymentId || '',
        moneyIn: 0,
        moneyOut: o.amount,
        commission: -o.commissionAmount,
      });
    }
  }
  for (const p of payouts) {
    const influencer = { id: p.influencer.id, name: p.influencer.user.name, code: p.influencer.code };
    if (inRange(p.paidAt, range)) {
      entries.push({
        id: `p_${p.id}`,
        payoutId: p.id,
        date: p.paidAt,
        type: 'PAYOUT',
        party: influencer.name,
        description: `Commission payout via ${p.method}${p.note ? ` · ${p.note}` : ''}`,
        influencer,
        reference: p.reference || '',
        moneyIn: 0,
        moneyOut: p.amount,
        voided: p.status === 'VOID',
      });
    }
    if (p.status === 'VOID' && inRange(p.voidedAt || p.createdAt, range)) {
      entries.push({
        id: `v_${p.id}`,
        payoutId: p.id,
        date: p.voidedAt || p.createdAt,
        type: 'PAYOUT_VOID',
        party: influencer.name,
        description: `Payout voided${p.voidReason ? `: ${p.voidReason}` : ''}`,
        influencer,
        reference: p.reference || '',
        moneyIn: p.amount,
        moneyOut: 0,
      });
    }
  }

  const sum = (t, k) => entries.filter((e) => e.type === t).reduce((s, e) => s + e[k], 0);
  const sales = sum('SALE', 'moneyIn');
  const refunds = sum('REFUND', 'moneyOut');
  const commissionEarned = sum('SALE', 'commission') + sum('REFUND', 'commission');
  const payoutsOut = sum('PAYOUT', 'moneyOut') - sum('PAYOUT_VOID', 'moneyIn');
  const summary = {
    sales,
    salesCount: entries.filter((e) => e.type === 'SALE').length,
    refunds,
    refundsCount: entries.filter((e) => e.type === 'REFUND').length,
    netSales: sales - refunds,
    commissionEarned,
    payouts: payoutsOut,
    // What the store keeps after refunds and influencer commission (before Razorpay fees and tax)
    storeEarnings: sales - refunds - commissionEarned,
    cashFlow: sales - refunds - payoutsOut,
  };

  const filtered = type ? entries.filter((e) => e.type === type) : entries;
  filtered.sort((a, b) => b.date - a.date);
  return { entries: filtered.slice(0, 2000), summary };
}

/** Day-by-day performance for one influencer (clicks, visitors, sales, commission). */
export async function influencerDaily(influencerId, range) {
  const from = range?.gte || new Date(Date.now() - 29 * 86400000);
  const to = range?.lte || new Date();
  const [clicks, orders] = await Promise.all([
    prisma.click.findMany({
      where: { influencerId, createdAt: { gte: startOfDay(from), lte: to } },
      select: { createdAt: true, visitorId: true },
    }),
    prisma.order.findMany({
      where: { influencerId, ...everPaid, paidAt: { gte: startOfDay(from), lte: to } },
      select: { paidAt: true, amount: true, commissionAmount: true, status: true },
    }),
  ]);

  const days = new Map();
  for (let d = startOfDay(to); d >= startOfDay(from); d = new Date(d.getTime() - 86400000)) {
    days.set(dayKey(d), { date: dayKey(d), clicks: 0, visitors: new Set(), sales: 0, revenue: 0, commission: 0, refunds: 0 });
  }
  for (const c of clicks) {
    const row = days.get(dayKey(c.createdAt));
    if (row) {
      row.clicks++;
      row.visitors.add(c.visitorId);
    }
  }
  for (const o of orders) {
    const row = days.get(dayKey(o.paidAt));
    if (!row) continue;
    row.sales++;
    row.revenue += o.amount;
    row.commission += o.commissionAmount;
    if (o.status === 'REFUNDED') row.refunds++;
  }
  return [...days.values()].map(({ visitors, ...r }) => ({ ...r, uniqueVisitors: visitors.size }));
}

function startOfDay(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
function dayKey(d) {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}
