import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router';
import { LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const initials = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

/**
 * Shared sidebar layout used by both the admin and influencer dashboards.
 * nav: [{ to, label, icon, end? } | { section: 'Title' }]
 */
export default function DashboardShell({ nav, badge, banner }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const onLogout = async () => {
    await logout();
    navigate('/', { replace: true });
  };

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-2.5 px-5">
        <Link to="/" className="flex items-center gap-2.5 font-semibold tracking-tight text-brand-50">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-brand-100 text-sm font-bold text-brand-900">
            P
          </span>
          EditProKit
        </Link>
        <span className="ml-auto rounded-full bg-brand-700 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-brand-200">
          {badge}
        </span>
      </div>

      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-3">
        {nav.map((item, i) =>
          item.section ? (
            <p key={`s${i}`} className="px-3 pb-1.5 pt-5 text-[11px] font-semibold uppercase tracking-wider text-brand-400 first:pt-1">
              {item.section}
            </p>
          ) : (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `group flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition ${
                  isActive ? 'bg-brand-700 text-white' : 'text-brand-200 hover:bg-brand-800 hover:text-white'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`grid h-7 w-7 place-items-center rounded-lg transition ${
                      isActive ? 'bg-brand-300 text-brand-900' : 'text-brand-300 group-hover:text-brand-100'
                    }`}
                  >
                    <item.icon size={16} strokeWidth={2} />
                  </span>
                  {item.label}
                </>
              )}
            </NavLink>
          ),
        )}
      </nav>

      <div className="m-3 rounded-2xl bg-brand-800 p-3">
        <div className="flex items-center gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-300 text-xs font-semibold text-brand-900">
            {initials(user?.name)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-brand-50">{user?.name}</p>
            <p className="truncate text-xs text-brand-300">{user?.email}</p>
          </div>
        </div>
        <button
          onClick={onLogout}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-brand-700 px-3 py-2 text-sm font-medium text-brand-100 hover:bg-brand-600 hover:text-white"
        >
          <LogOut size={15} /> Log out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-64 bg-brand-900 lg:block">{sidebar}</aside>

      {/* Mobile sidebar */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-zinc-900/30 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 bg-brand-900 shadow-xl">
            <button className="absolute right-3 top-5 p-1 text-brand-300" onClick={() => setOpen(false)}>
              <X size={18} />
            </button>
            {sidebar}
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-14 items-center bg-brand-900 px-4 text-brand-50 lg:hidden">
          <button onClick={() => setOpen(true)} className="p-1">
            <Menu size={20} />
          </button>
          <span className="ml-3 flex items-center gap-2 font-semibold">
            <span className="grid h-6 w-6 place-items-center rounded-lg bg-brand-100 text-[11px] font-bold text-brand-900">P</span>
            EditProKit
          </span>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8">
          {banner}
          <Outlet />
        </main>
      </div>
    </div>
  );
}
