// Packs bought on this device: productId -> download token (the order page link).
// Lets a returning buyer open their download straight away instead of paying again.
const KEY = 'owned';
const EMAIL_KEY = 'buyerEmail';

function read() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}

export const getOwnedMap = () => read();
export const getOwnedToken = (productId) => (productId ? read()[productId] || null : null);

export function saveOwned(productId, token) {
  if (!productId || !token) return;
  localStorage.setItem(KEY, JSON.stringify({ ...read(), [productId]: token }));
}

/** Replaces the local owned map from the server-verified PAID list (drops refunded tokens). */
export function replaceOwned(ownedMap = {}) {
  const next = {};
  for (const [productId, item] of Object.entries(ownedMap)) {
    if (item?.token) next[productId] = item.token;
  }
  localStorage.setItem(KEY, JSON.stringify(next));
}

export function clearOwned() {
  localStorage.removeItem(KEY);
  localStorage.removeItem(EMAIL_KEY);
}

export const getBuyerEmail = () => localStorage.getItem(EMAIL_KEY) || '';
export const saveBuyerEmail = (email) => (email ? localStorage.setItem(EMAIL_KEY, email) : localStorage.removeItem(EMAIL_KEY));
