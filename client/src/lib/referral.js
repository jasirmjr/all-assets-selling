// Visitor + referral storage for influencer attribution.
// The server double-checks every referral against a recorded click, so this is not trusted blindly.

const VISITOR_KEY = 'vid';
const REF_KEY = 'ref';
const WINDOW_MS = 30 * 24 * 60 * 60 * 1000; // keep in sync with REFERRAL_WINDOW_DAYS

export function getVisitorId() {
  let id = localStorage.getItem(VISITOR_KEY);
  if (!id) {
    id = crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    localStorage.setItem(VISITOR_KEY, id);
  }
  return id;
}

export function saveReferral(code) {
  localStorage.setItem(REF_KEY, JSON.stringify({ code, at: Date.now() }));
}

export function getReferral() {
  try {
    const r = JSON.parse(localStorage.getItem(REF_KEY));
    if (r && Date.now() - r.at < WINDOW_MS) return r.code;
  } catch {
    /* ignore */
  }
  return null;
}

/** Links handed to influencers */
export const storeLink = (code) => `${window.location.origin}/?ref=${code}`;
export const productLink = (slug, code) => `${window.location.origin}/p/${slug}?ref=${code}`;
