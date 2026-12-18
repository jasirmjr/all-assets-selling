import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { OwnedProvider, useOwned } from '../../context/OwnedContext';
import { AdOfferProvider } from '../../context/AdOfferContext';
import { api } from '../../api/client';
import { captureFbclid, initMetaPixel, trackMeta } from '../../lib/metaPixel';
import { getVisitorId } from '../../lib/referral';
import { getBuyerEmail } from '../../lib/owned';
import { useReferralCapture } from '../../hooks/useReferralCapture';
import OfferBanner, { OfferLiveContext } from '../store/OfferBanner';
import StatCards from '../store/StatCards';

// Green store pages: light links on the dark green header. Landing page: violet night theme.
const linkStyles = {
  dark: 'rounded-lg px-3 py-2 font-medium text-brand-200 transition hover:bg-brand-800 hover:text-white',
  night: 'rounded-lg px-3 py-2 font-medium text-violet-200/80 transition hover:bg-white/10 hover:text-white',
};

export default function StoreLayout() {
  return (
    <OwnedProvider>
      <AdOfferProvider>
        <StoreShell />
      </AdOfferProvider>
    </OwnedProvider>
  );
}

function StoreShell() {
  useReferralCapture();
  useMetaPixel();
  const { owned } = useOwned();
  const ownedCount = Object.keys(owned).length;
  const [offerLive, setOfferLive] = useState(false);
  // The landing page uses the violet night theme; other store pages stay green
  const isLanding = useLocation().pathname === '/';
  const navLink = linkStyles[isLanding ? 'night' : 'dark'];
  const bar = isLanding ? 'border-violet-400/20 bg-[#1a0d38]/80 text-white backdrop-blur-md' : 'border-transparent bg-brand-900 text-brand-50';

  return (
    <div className={`flex min-h-screen flex-col ${isLanding ? 'theme-violet' : 'bg-canvas'}`}>
      <header className={`sticky top-0 z-30 border-b ${bar}`}>
        <div className={`mx-auto flex h-16 items-center justify-between px-4 sm:px-6 ${isLanding ? 'lg:px-8' : 'max-w-6xl'}`}>
          <Link to="/" className="flex items-center gap-2 font-semibold tracking-tight">
            EditProKit
          </Link>
          <nav className="flex items-center gap-1 text-sm">
            <Link to="/downloads" className={`inline-flex items-center gap-1.5 ${navLink}`}>
              My downloads
              {ownedCount > 0 && (
                <span className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold leading-none ${isLanding ? 'bg-emerald-500/25 text-emerald-200' : 'bg-emerald-500 text-white'}`}>
                  {ownedCount}
                </span>
              )}
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* Countdown offer set by the admin (shows only while an offer is running) */}
        <div className={`mx-auto px-3 pt-4 empty:hidden sm:px-5 sm:pt-6 ${isLanding ? 'lg:px-8' : 'max-w-6xl'}`}>
          <OfferBanner onLiveChange={setOfferLive} />
        </div>
        {/* Hero (home page only): description on the left, the admin's number rows on the right, two equal halves */}
        {isLanding && (
          <section className="px-3 pt-6 sm:px-5 sm:pt-10 lg:px-8">
            <div className="grid items-center gap-6 md:grid-cols-2 md:gap-12">
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-violet-300/80 sm:text-xs">EditProKit · Creator assets</p>
                <h1 className="mt-3 font-display text-3xl font-semibold leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl">
                  Everything you need to edit like a pro
                </h1>
                <p className="mt-4 max-w-xl text-sm font-light leading-relaxed text-violet-100/65 sm:text-base">
                  AI skills, editing packs, motion templates and colour presets made for creators. Preview every pack before you buy, pay
                  once and download instantly.
                </p>
              </div>
              <StatCards className="min-w-0" />
            </div>
          </section>
        )}
        <OfferLiveContext.Provider value={offerLive}>
          <Outlet />
        </OfferLiveContext.Provider>
      </main>

      <footer className={`border-t ${bar}`}>
        <div className={`mx-auto flex flex-col gap-2 px-4 py-8 text-sm sm:flex-row sm:justify-between sm:px-6 ${isLanding ? 'text-violet-200/60 lg:px-8' : 'max-w-6xl text-brand-300'}`}>
          <p>© {new Date().getFullYear()} EditProKit. Instant digital delivery.</p>
          <p>
            Bought before on another device?{' '}
            <Link to="/downloads" className={`font-medium underline ${isLanding ? 'text-violet-100' : 'text-brand-100'}`}>
              Restore your purchases
            </Link>
          </p>
        </div>
      </footer>
    </div>
  );
}

// Meta Pixel on store pages only (never in admin or the influencer dashboard): loads once with the
// Pixel ID set in admin, then counts a PageView on every page change.
// The ad click id is read now, before any page effect tidies the address bar.
if (typeof window !== 'undefined') captureFbclid();
let pixelRequested = false;
function useMetaPixel() {
  const { pathname } = useLocation();
  useEffect(() => {
    if (pixelRequested) return;
    pixelRequested = true;
    api
      .get('/site-config')
      .then((c) => initMetaPixel(c.metaPixelId, { external_id: getVisitorId(), em: getBuyerEmail() }))
      .catch(() => initMetaPixel(null));
  }, []);
  useEffect(() => {
    trackMeta('PageView');
  }, [pathname]);
}
