import { Link, Outlet } from 'react-router';
import { useAuth, homeFor } from '../../context/AuthContext';
import { useReferralCapture } from '../../hooks/useReferralCapture';

const navLink = 'rounded-lg px-3 py-2 font-medium text-brand-200 transition hover:bg-brand-800 hover:text-white';

export default function StoreLayout() {
  useReferralCapture();
  const { user } = useAuth();

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <header className="sticky top-0 z-30 bg-brand-900">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2 font-semibold tracking-tight text-brand-50">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-brand-100 text-sm font-bold text-brand-900">A</span>
            Asset Store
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

      <footer className="bg-brand-900">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-8 text-sm text-brand-300 sm:flex-row sm:justify-between sm:px-6">
          <p>© {new Date().getFullYear()} Asset Store. Instant digital delivery.</p>
          <p>Secure payments by Razorpay</p>
        </div>
      </footer>
    </div>
  );
}
