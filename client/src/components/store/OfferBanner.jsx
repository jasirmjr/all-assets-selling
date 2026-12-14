import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api } from '../../api/client';

// Countdown offer card at the top of the store. Display only: it never changes a price.
// It appears on its own at the offer's start time and disappears when the countdown ends.

// True while a countdown offer is on screen: product cards then hide their "-x%" coupon badge
export const OfferLiveContext = createContext(false);
export const useOfferLive = () => useContext(OfferLiveContext);

const pad = (n) => String(n).padStart(2, '0');

function parts(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}

/** `preview` = render this offer (admin preview) instead of loading the live one. */
/** `onLiveChange(bool)` is told whenever the banner appears or disappears. */
export default function OfferBanner({ preview, onLiveChange, className = '' }) {
  const [data, setData] = useState(null); // { live, next }
  const offset = useRef(0); // server clock minus this device's clock, so a wrong phone clock doesn't matter
  const [now, setNow] = useState(Date.now());
  const loading = useRef(false);

  const load = useCallback(async () => {
    if (preview || loading.current) return;
    loading.current = true;
    try {
      const sent = Date.now();
      const d = await api.get('/announcement');
      offset.current = new Date(d.now).getTime() - (sent + Date.now()) / 2;
      setData({ live: d.live, next: d.next });
    } catch {
      // A banner is optional: never break the page over it
    } finally {
      loading.current = false;
    }
  }, [preview]);

  // Load now, every 5 minutes (so a newly created offer shows up), and when the tab comes back
  useEffect(() => {
    if (preview) return;
    load();
    const id = setInterval(load, 5 * 60 * 1000);
    const onVisible = () => document.visibilityState === 'visible' && load();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [load, preview]);

  // Tick every second
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const t = now + offset.current;
  let offer = preview || data?.live;
  const next = data?.next;

  // Switch exactly on time without waiting for the next reload
  if (!preview) {
    if (offer && t >= new Date(offer.endsAt).getTime()) offer = null;
    if (!offer && next && t >= new Date(next.startsAt).getTime() && t < new Date(next.endsAt).getTime()) offer = next;
  }
  const shownId = offer?.id;
  const stale = !preview && data && ((data.live && data.live.id !== shownId) || (!data.live && shownId));
  useEffect(() => {
    if (stale) load(); // the live/next pair changed: fetch the new state from the server
  }, [stale, load]);

  const isLive = !!offer;
  useEffect(() => {
    onLiveChange?.(isLive);
  }, [isLive, onLiveChange]);

  if (!offer) return null;
  const { d, h, m, s } = parts(new Date(offer.endsAt).getTime() - t);
  const units = [...(d > 0 ? [[d, d === 1 ? 'Day' : 'Days']] : []), [h, 'Hrs'], [m, 'Min'], [s, 'Sec']];

  return (
    <div
      role="region"
      aria-label="Limited-time offer"
      className={`relative overflow-hidden rounded-2xl bg-gradient-to-r from-blue-700 via-blue-600 to-sky-500 p-4 text-white shadow-lg shadow-blue-900/40 ring-1 ring-inset ring-white/15 sm:px-6 ${className}`}
    >
      <div className="pointer-events-none absolute -right-10 -top-16 h-40 w-40 rounded-full bg-white/10 blur-2xl" />
      <div className="relative flex flex-col items-center gap-3 text-center sm:flex-row sm:justify-between sm:text-left">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-sky-100/80">Limited-time offer</p>
          <p className="mt-0.5 font-display text-lg font-semibold leading-snug sm:text-xl">{offer.title}</p>
          {offer.message && <p className="mt-0.5 text-sm text-white/85">{offer.message}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2" aria-label="Time left">
          {units.map(([v, label], i) => (
            <div key={label} className="flex items-center gap-1.5 sm:gap-2">
              {i > 0 && <span className="text-lg font-semibold text-white/60">:</span>}
              <div className="min-w-[3.25rem] rounded-xl bg-blue-950/30 px-2 py-1.5 text-center ring-1 ring-inset ring-white/15 backdrop-blur-sm">
                <p className="num text-xl font-bold tabular-nums leading-none sm:text-2xl">{pad(v)}</p>
                <p className="mt-1 text-[10px] font-medium uppercase tracking-wide text-sky-100/75">{label}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
