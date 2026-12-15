import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { api } from '../api/client';

// Ad links: a Meta (or any) ad points to /?offer=CODE. Visitors who arrive that way see and pay
// each pack's offer price, with no code to type. The code is remembered on this device for 30 days,
// and checked again on every visit, so switching the link off in admin stops it straight away.
// The server re-checks the code at checkout, so this is never trusted blindly.

const KEY = 'adOffer';
const WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

function stored() {
  try {
    const r = JSON.parse(localStorage.getItem(KEY));
    if (r?.code && Date.now() - r.at < WINDOW_MS) return r.code;
  } catch {
    /* ignore */
  }
  return null;
}

const AdOfferContext = createContext(null);

/** The active ad code for this visitor, or null. */
export const useAdOffer = () => useContext(AdOfferContext);

/** The price this visitor sees for a pack: the offer price when they came from an ad link. */
export function adPrice(adCode, product) {
  return adCode && product?.couponPrice && product.couponPrice < product.price ? product.couponPrice : null;
}

export function AdOfferProvider({ children }) {
  const location = useLocation();
  const navigate = useNavigate();
  const fromUrl = new URLSearchParams(location.search).get('offer');
  const [code, setCode] = useState(() => stored());
  const checkedStored = useRef(false);

  useEffect(() => {
    // A new ?offer= link, or (once, on first load) the code remembered from an earlier visit
    const candidate = fromUrl || (checkedStored.current ? null : stored());
    checkedStored.current = true;
    if (fromUrl) {
      // Take ?offer off the address bar (keep anything else, e.g. Meta's fbclid)
      const params = new URLSearchParams(location.search);
      params.delete('offer');
      const search = params.toString();
      navigate({ pathname: location.pathname, search: search ? `?${search}` : '' }, { replace: true });
    }
    if (!candidate) return;
    const code = encodeURIComponent(candidate);
    // A fresh link opening counts as a click; a remembered code is only re-checked
    (fromUrl ? api.post(`/ad-offer/${code}/click`) : api.get(`/ad-offer/${code}`))
      .then((r) => {
        if (r.valid) {
          // A fresh click restarts the 30 days; a repeat visit keeps the original date
          if (fromUrl || !stored()) {
            try {
              localStorage.setItem(KEY, JSON.stringify({ code: r.code, at: Date.now() }));
            } catch {
              /* ignore storage errors (e.g. private/restricted in-app browsers) */
            }
          }
          setCode(r.code);
        } else if (!fromUrl) {
          // Switched off or deleted in admin
          try {
            localStorage.removeItem(KEY);
          } catch {
            /* ignore */
          }
          setCode(null);
        }
      })
      .catch(() => {});
  }, [fromUrl]); // eslint-disable-line react-hooks/exhaustive-deps

  return <AdOfferContext.Provider value={code}>{children}</AdOfferContext.Provider>;
}
