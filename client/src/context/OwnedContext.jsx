import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api/client';
import { clearOwned, getBuyerEmail, getOwnedMap, replaceOwned, saveBuyerEmail } from '../lib/owned';

const OwnedContext = createContext(null);

function initialOwned() {
  const map = {};
  for (const [productId, token] of Object.entries(getOwnedMap())) {
    if (token) map[productId] = { productId, token };
  }
  return map;
}

export function OwnedProvider({ children }) {
  const [owned, setOwned] = useState(initialOwned);
  const [buyerEmail, setBuyerEmailState] = useState(getBuyerEmail);
  const versionRef = useRef(0);

  const syncFromServer = useCallback((res) => {
    const nextOwned = res?.owned || {};
    setOwned(nextOwned);
    replaceOwned(nextOwned);
    if (res?.email) {
      saveBuyerEmail(res.email);
      setBuyerEmailState(res.email);
    }
  }, []);

  const refreshOwned = useCallback(async () => {
    const version = versionRef.current;
    const tokens = Object.values(getOwnedMap()).filter(Boolean).slice(0, 50);
    try {
      const res = await api.post('/orders/owned', { tokens });
      if (version === versionRef.current) syncFromServer(res);
      return res;
    } catch {
      return null;
    }
  }, [syncFromServer]);

  useEffect(() => {
    refreshOwned();
  }, [refreshOwned]);

  const applyRestored = useCallback(
    (res) => {
      versionRef.current++;
      syncFromServer(res);
    },
    [syncFromServer],
  );

  const setBuyerEmail = useCallback((email) => {
    const clean = (email || '').trim().toLowerCase();
    saveBuyerEmail(clean);
    setBuyerEmailState(clean);
  }, []);

  const forgetBuyer = useCallback(async () => {
    versionRef.current++;
    await api.post('/orders/forget').catch(() => {});
    clearOwned();
    setOwned({});
    setBuyerEmailState('');
  }, []);

  const value = useMemo(
    () => ({
      owned,
      buyerEmail,
      setBuyerEmail,
      refreshOwned,
      applyRestored,
      forgetBuyer,
    }),
    [owned, buyerEmail, setBuyerEmail, refreshOwned, applyRestored, forgetBuyer],
  );

  return <OwnedContext.Provider value={value}>{children}</OwnedContext.Provider>;
}

export const useOwned = () => useContext(OwnedContext);
