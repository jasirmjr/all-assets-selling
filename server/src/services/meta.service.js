// Meta (Facebook/Instagram ads) tracking.
// - The Pixel ID and an optional test event code are set by the admin (SiteSetting table).
// - The Conversions API access token is a secret: env var META_CAPI_TOKEN only, never sent to browsers.
// The browser Pixel and the server send each purchase with the same event id (the order id),
// so Meta counts it once even when both arrive.
import crypto from 'node:crypto';
import { prisma } from '../lib/prisma.js';
import { env } from '../config/env.js';

const GRAPH = 'https://graph.facebook.com/v21.0';
// Forgiving about how the token was pasted: spaces, line breaks, quotes or a "Bearer " prefix are removed.
const capiToken = () =>
  (process.env.META_CAPI_TOKEN || '')
    .trim()
    .replace(/^['"]+|['"]+$/g, '')
    .trim()
    .replace(/^bearer\s+/i, '')
    .replace(/\s+/g, '');
// What the token looks like, without revealing it: for the logs when Meta can't read it.
const tokenShape = (t = capiToken()) =>
  `token length ${t.length}, starts with "${t.slice(0, 3)}"${/[<>{}=();]/.test(t) ? ', contains code characters' : ''}`;
export const capiConfigured = () => Boolean(capiToken());

// The live database can't be reached by `prisma db push` from every machine, so the tables are
// created here on first use. They match what `prisma db push` makes for SiteSetting and MetaEventContext.
let ready;
export function ensureMetaTables() {
  ready ??= (async () => {
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "SiteSetting" (
        "key" TEXT NOT NULL,
        "value" TEXT NOT NULL,
        "updatedAt" TIMESTAMP(3) NOT NULL,
        CONSTRAINT "SiteSetting_pkey" PRIMARY KEY ("key")
      )`);
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "MetaEventContext" (
        "orderId" TEXT NOT NULL,
        "fbp" TEXT,
        "fbc" TEXT,
        "ip" TEXT,
        "userAgent" TEXT,
        "sourceUrl" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "MetaEventContext_pkey" PRIMARY KEY ("orderId")
      )`);
  })().catch((e) => {
    ready = undefined; // try again on the next request
    throw e;
  });
  return ready;
}

const KEYS = { pixelId: 'meta.pixelId', testEventCode: 'meta.testEventCode' };

/** { pixelId, testEventCode } ('' when not set). Cached for a minute per server instance. */
let cache = { at: 0, value: null };
export async function getMetaSettings() {
  if (cache.value && Date.now() - cache.at < 60_000) return cache.value;
  await ensureMetaTables();
  const rows = await prisma.siteSetting.findMany({ where: { key: { in: Object.values(KEYS) } } });
  const get = (k) => rows.find((r) => r.key === k)?.value || '';
  cache = { at: Date.now(), value: { pixelId: get(KEYS.pixelId), testEventCode: get(KEYS.testEventCode) } };
  return cache.value;
}

export async function saveMetaSettings({ pixelId, testEventCode }) {
  await ensureMetaTables();
  for (const [field, key] of Object.entries(KEYS)) {
    const value = ({ pixelId, testEventCode })[field] || '';
    if (value) await prisma.siteSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
    else await prisma.siteSetting.deleteMany({ where: { key } });
  }
  cache = { at: 0, value: null };
  return getMetaSettings();
}

/** Remembers the browser details Meta needs to match a purchase to the ad click (saved at checkout). */
export async function saveEventContext(orderId, { fbp, fbc, ip, userAgent, sourceUrl }) {
  try {
    if (!capiConfigured()) return;
    await ensureMetaTables();
    await prisma.metaEventContext.create({
      data: { orderId, fbp: fbp || null, fbc: fbc || null, ip: ip || null, userAgent: userAgent || null, sourceUrl: sourceUrl || null },
    });
  } catch (e) {
    console.error('meta context', e.message); // tracking must never block a sale
  }
}

const sha256 = (v) => crypto.createHash('sha256').update(v).digest('hex');
const hashEmail = (e) => (e ? sha256(e.trim().toLowerCase()) : undefined);
// Meta wants digits only, with the country code: 10-digit Indian numbers get 91 in front
function hashPhone(p) {
  let d = String(p || '').replace(/\D/g, '');
  if (!d) return undefined;
  if (d.length === 10) d = `91${d}`;
  return sha256(d);
}

/** Meta's user_data: hashed email, phone, visitor id and country, plus the browser details. */
function buildUserData({ email, phone, visitorId, fbp, fbc, ip, userAgent }) {
  return Object.fromEntries(
    Object.entries({
      em: hashEmail(email) && [hashEmail(email)],
      ph: hashPhone(phone) && [hashPhone(phone)],
      external_id: visitorId ? [sha256(visitorId)] : undefined, // the Pixel sends the same visitor id
      country: [sha256('in')],
      fbp,
      fbc,
      client_ip_address: ip,
      client_user_agent: userAgent,
    }).filter(([, v]) => v),
  );
}

/** Posts one event to the Conversions API. Never throws: tracking must not affect the buyer. */
async function sendEvent({ name, eventId, time, sourceUrl, userData, customData }) {
  try {
    if (!capiConfigured()) return;
    const { pixelId, testEventCode } = await getMetaSettings();
    if (!pixelId) return;
    const body = {
      data: [
        {
          event_name: name,
          event_time: Math.floor((time ? new Date(time) : new Date()).getTime() / 1000),
          event_id: eventId, // same id the browser Pixel uses, so Meta counts the event once
          action_source: 'website',
          event_source_url: sourceUrl || env.clientUrl,
          user_data: userData,
          custom_data: customData,
        },
      ],
      ...(testEventCode ? { test_event_code: testEventCode } : {}),
    };
    const res = await fetch(`${GRAPH}/${encodeURIComponent(pixelId)}/events?access_token=${encodeURIComponent(capiToken())}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      const text = (await res.text()).slice(0, 300);
      console.error(`Meta Conversions API (${name})`, res.status, text, text.includes('"code":190') ? `[${tokenShape()}]` : '');
    }
  } catch (e) {
    console.error(`Meta Conversions API (${name})`, e.message);
  }
}

/**
 * Sends InitiateCheckout when a buyer starts paying. eventId comes from the browser, which sends
 * its own copy with the same id. Without an id there is nothing to merge with, so nothing is sent.
 */
export async function sendCheckoutToMeta({ eventId, product, amount, email, visitorId, fbp, fbc, ip, userAgent, sourceUrl }) {
  if (!eventId || !capiConfigured()) return;
  await sendEvent({
    name: 'InitiateCheckout',
    eventId,
    sourceUrl,
    userData: buildUserData({ email, visitorId, fbp, fbc, ip, userAgent }),
    customData: {
      currency: 'INR',
      value: amount / 100,
      content_ids: [product.id],
      content_type: 'product',
      content_name: product.title,
      content_category: product.category,
      num_items: 1,
    },
  });
}

/** Sends a Purchase to the Conversions API. Called once, when an order first becomes PAID. */
export async function sendPurchaseToMeta(order) {
  try {
    if (!capiConfigured() || !order) return;
    const [ctx, product] = await Promise.all([
      prisma.metaEventContext.findUnique({ where: { orderId: order.id } }).catch(() => null),
      prisma.product.findUnique({ where: { id: order.productId }, select: { title: true, category: true } }),
    ]);
    await sendEvent({
      name: 'Purchase',
      eventId: order.id,
      time: order.paidAt,
      sourceUrl: ctx?.sourceUrl,
      userData: buildUserData({
        email: order.customerEmail,
        phone: order.customerPhone,
        visitorId: order.visitorId,
        fbp: ctx?.fbp,
        fbc: ctx?.fbc,
        ip: ctx?.ip,
        userAgent: ctx?.userAgent,
      }),
      customData: {
        currency: 'INR',
        value: order.amount / 100,
        content_ids: [order.productId],
        content_type: 'product',
        content_name: product?.title,
        content_category: product?.category,
        num_items: 1,
      },
    });
  } catch (e) {
    console.error('Meta Conversions API (Purchase)', e.message);
  }
}
