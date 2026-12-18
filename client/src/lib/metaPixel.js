// Meta Pixel (Facebook/Instagram ads). The Pixel ID comes from the server (/site-config, set in admin),
// so nothing loads until the admin adds one. Events fired before it is ready wait in a queue.
//
//   initMetaPixel(id)                     once, from the store layout
//   trackMeta('ViewContent', {...})       standard events
//   trackMeta('Purchase', {...}, orderId) the event id lets Meta merge it with the server's copy
//   setMetaUser({ em })                   advanced matching once the buyer's email is known

let state = 'waiting'; // waiting | on | off
let queue = [];
let pixel = null;
let user = {};

// Meta hashes these itself before sending; empty values are left out.
const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v));

function loadScript(pixelId) {
  /* eslint-disable */
  // Meta's standard base code
  !(function (f, b, e, v, n, t, s) {
    if (f.fbq) return;
    n = f.fbq = function () {
      n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
    };
    if (!f._fbq) f._fbq = n;
    n.push = n;
    n.loaded = !0;
    n.version = '2.0';
    n.queue = [];
    t = b.createElement(e);
    t.async = !0;
    t.src = v;
    s = b.getElementsByTagName(e)[0];
    s.parentNode.insertBefore(t, s);
  })(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
  /* eslint-enable */
  window.fbq('init', pixelId, clean(user));
}

/**
 * Call once with the Pixel ID (or null when there is none: queued events are then dropped).
 * user: advanced matching, e.g. { external_id, em }. external_id must be the same visitor id the
 * server sends to the Conversions API.
 */
export function initMetaPixel(pixelId, userData = {}) {
  if (state !== 'waiting') return;
  user = { ...user, ...userData };
  if (!pixelId) {
    state = 'off';
    queue = [];
    return;
  }
  pixel = pixelId;
  loadScript(pixelId);
  state = 'on';
  for (const args of queue) send(...args);
  queue = [];
}

function send(event, params, eventId) {
  window.fbq('track', event, params || {}, eventId ? { eventID: eventId } : undefined);
}

/** Adds advanced matching data (e.g. the email typed at checkout) for the events that follow. */
export function setMetaUser(userData) {
  const next = { ...user, ...clean(userData) };
  if (JSON.stringify(next) === JSON.stringify(user)) return;
  user = next;
  if (state === 'on') window.fbq('init', pixel, clean(user));
}

/** A fresh id for an event that the server also sends, so Meta counts it once. */
export const metaEventId = () => crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export function trackMeta(event, params, eventId) {
  if (state === 'on') send(event, params, eventId);
  else if (state === 'waiting') queue.push([event, params, eventId]);
}

const getCookie = (name) => document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`))?.[1];

/**
 * Keeps the ad click id from the landing URL (?fbclid=...) in the _fbc cookie, the way Meta's Pixel
 * does, so a sale still matches the ad after the visitor moves to other pages or when the Pixel
 * script is blocked. Call on every store page load, before the address bar changes.
 */
export function captureFbclid() {
  const fbclid = new URLSearchParams(window.location.search).get('fbclid');
  if (!fbclid) return;
  const current = getCookie('_fbc');
  if (current && current.split('.').slice(3).join('.') === fbclid) return; // same click
  const days = 90; // Meta's own lifetime for _fbc
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `_fbc=fb.1.${Date.now()}.${fbclid}; Max-Age=${days * 86400}; Path=/; SameSite=Lax${secure}`;
}

/** Pixel cookies for the server's Conversions API copy. */
export function metaCookies() {
  captureFbclid();
  return { fbp: getCookie('_fbp'), fbc: getCookie('_fbc') };
}

/** Rupees, for Meta's value field. */
export const metaValue = (paise) => Math.round(paise) / 100;
