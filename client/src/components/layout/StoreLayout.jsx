import { Link, Outlet, useLocation } from 'react-router';
import { useAuth, homeFor } from '../../context/AuthContext';
import { useReferralCapture } from '../../hooks/useReferralCapture';

// Green store pages: light links on the dark green header. Landing page: violet night theme.
const linkStyles = {
  dark: 'rounded-lg px-3 py-2 font-medium text-brand-200 transition hover:bg-brand-800 hover:text-white',
  night: 'rounded-lg px-3 py-2 font-medium text-violet-200/80 transition hover:bg-white/10 hover:text-white',
};

export default function StoreLayout() {
  useReferralCapture();
  const { user } = useAuth();
  // The landing page uses the violet night theme; other store pages stay green
  const isLanding = useLocation().pathname === '/';
  const navLink = linkStyles[isLanding ? 'night' : 'dark'];
  const bar = isLanding ? 'border-violet-400/20 bg-[#1a0d38]/80 text-white backdrop-blur-md' : 'border-transparent bg-brand-900 text-brand-50';

  return (
    <div className={`flex min-h-screen flex-col ${isLanding ? 'theme-violet' : 'bg-canvas'}`}>
      <header className={`sticky top-0 z-30 border-b ${bar}`}>
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2 font-semibold tracking-tight">
            <span className={`grid h-8 w-8 place-items-center rounded-xl text-sm font-bold ${isLanding ? 'bg-violet-500 text-white shadow-lg shadow-violet-500/40' : 'bg-brand-100 text-brand-900'}`}>
              P
            </span>
            Prekit
          </Link>
          <nav className="flex items-center gap-1 text-sm">
            <Link to="/downloads" className={navLink}>
              My downloads
            </Link>
            {user ? (
              <Link to={homeFor(user)} className={navLink}>
                Dashboard
              </Link>
            ) : (
              <Link to="/login" className={navLink}>
                Log in
              </Link>
            )}
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className={`border-t ${bar}`}>
        <div className={`mx-auto flex max-w-6xl flex-col gap-2 px-4 py-8 text-sm sm:flex-row sm:justify-between sm:px-6 ${isLanding ? 'text-violet-200/60' : 'text-brand-300'}`}>
          <p>© {new Date().getFullYear()} Prekit. Instant digital delivery.</p>
          <p>Secure payments by Razorpay</p>
        </div>
      </footer>
    </div>
  );
}
