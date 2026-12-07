import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { api } from '../api/client';
import { getVisitorId, saveReferral } from '../lib/referral';

/**
 * Watches for ?ref=CODE on any store page, records the click once,
 * remembers the referral, then removes ?ref from the URL (so refresh doesn't double count).
 */
export function useReferralCapture() {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const ref = params.get('ref');
    if (!ref) return;

    const productSlug = location.pathname.match(/^\/p\/([^/]+)/)?.[1];
    api
      .post('/track/click', {
        ref,
        visitorId: getVisitorId(),
        productSlug,
        landingPath: location.pathname,
        referrer: document.referrer || undefined,
      })
      .then((r) => r.tracked && saveReferral(r.code))
      .catch(() => {});

    params.delete('ref');
    const search = params.toString();
    navigate({ pathname: location.pathname, search: search ? `?${search}` : '' }, { replace: true });
  }, [location.pathname, location.search, navigate]);
}
