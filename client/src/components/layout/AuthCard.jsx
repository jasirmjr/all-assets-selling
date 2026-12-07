import { Link } from 'react-router';

/** Centered card used by the Login page. */
export default function AuthCard({ title, subtitle, children, footer }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-12">
      <Link to="/" className="mb-8 flex items-center gap-2 font-semibold tracking-tight">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-700 text-sm font-bold text-white shadow-md shadow-brand-600/30">A</span>
        Asset Store
      </Link>
      <div className="w-full max-w-sm rounded-2xl border border-zinc-200/70 bg-white p-8 shadow-xl shadow-brand-900/5">
        <h1 className="text-lg font-semibold">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-zinc-500">{subtitle}</p>}
        <div className="mt-6">{children}</div>
      </div>
      {footer && <p className="mt-6 text-sm text-zinc-500">{footer}</p>}
    </div>
  );
}
