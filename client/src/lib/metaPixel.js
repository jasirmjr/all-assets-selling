// Meta Pixel (Facebook/Instagram ads). The Pixel ID comes from the server (/site-config, set in admin),
// so nothing loads until the admin adds one. Events fired before it is ready wait in a queue.
//
//   initMetaPixel(id)                     once, from the store layout
//   trackMeta('ViewContent', {...})       standard events
//   trackMeta('Purchase', {...}, orderId) the event id lets Meta merge it with the server's copy

let state = 'waiting'; // waiting | on | off
let queue = [];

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
  window.fbq('init', pixelId);
}

/** Call once with the Pixel ID (or null when there is none: queued events are then dropped). */
export function initMetaPixel(pixelId) {
  if (state !== 'waiting') return;
  if (!pixelId) {
    state = 'off';
    queue = [];
    return;
  }
  loadScript(pixelId);
  state = 'on';
  for (const args of queue) send(...args);
  queue = [];
}

function send(event, params, eventId) {
  window.fbq('track', event, params || {}, eventId ? { eventID: eventId } : undefined);
}

export function trackMeta(event, params, eventId) {
  if (state === 'on') send(event, params, eventId);
  else if (state === 'waiting') queue.push([event, params, eventId]);
}

/** Pixel cookies for the server's Conversions API copy (empty when the Pixel isn't running). */
export function metaCookies() {
  const get = (name) => document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`))?.[1];
  let fbc = get('_fbc');
  // Ad click id in the address bar but no cookie yet: build it the way Meta does
  const fbclid = new URLSearchParams(window.location.search).get('fbclid');
  if (!fbc && fbclid) fbc = `fb.1.${Date.now()}.${fbclid}`;
  return { fbp: get('_fbp'), fbc };
}

/** Rupees, for Meta's value field. */
export const metaValue = (paise) => Math.round(paise) / 100;
