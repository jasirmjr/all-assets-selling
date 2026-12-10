import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { CheckCircle2, Download, ExternalLink, MailCheck, PlayCircle } from 'lucide-react';
import { api } from '../../api/client';
import { useOwned } from '../../context/OwnedContext';
import { Input } from '../../components/ui/Field';
import Button from '../../components/ui/Button';

/**
 * "My downloads":
 *  - Shows packs already purchased/restored on this browser (with Download & How to use buttons).
 *  - Handles ?restore=<token> magic links emailed to the buyer (unlocks all their purchases on this browser).
 *  - Auto-fills the buyer's email when known so restoring on another device takes one click.
 */
export default function FindDownloads() {
  const { owned, buyerEmail, applyRestored, forgetBuyer } = useOwned();
  const [searchParams, setSearchParams] = useSearchParams();
  const [email, setEmail] = useState(buyerEmail);
  const [emailEdited, setEmailEdited] = useState(false);
  const [sending, setSending] = useState(false);
  const [sentTo, setSentTo] = useState('');
  const [restoring, setRestoring] = useState(false);
  const [restoredEmail, setRestoredEmail] = useState('');
  const [error, setError] = useState('');

  // Auto-fill email when buyerEmail arrives from session sync
  useEffect(() => {
    if (buyerEmail && !emailEdited) setEmail(buyerEmail);
  }, [buyerEmail, emailEdited]);

  // Verify ?restore=<jwt> magic link from email
  const restoreToken = searchParams.get('restore');
  useEffect(() => {
    if (!restoreToken) return;
    let cancelled = false;
    setRestoring(true);
    setError('');
    api
      .post('/orders/restore', { token: restoreToken })
      .then((res) => {
        if (cancelled) return;
        applyRestored(res);
        setRestoredEmail(res.email);
        const next = new URLSearchParams(searchParams);
        next.delete('restore');
        setSearchParams(next, { replace: true });
      })
      .catch((err) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setRestoring(false));
    return () => {
      cancelled = true;
    };
  }, [restoreToken, applyRestored, searchParams, setSearchParams]);

  const submit = async (e) => {
    e.preventDefault();
    setSending(true);
    setError('');
    try {
      await api.post('/orders/resend', { email });
      setSentTo(email);
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  const items = Object.values(owned).filter((o) => o.title);

  return (
    <div className="mx-auto max-w-xl px-4 py-12 sm:py-16">
      <h1 className="text-2xl font-semibold tracking-tight">My downloads</h1>
      <p className="mt-2 text-zinc-500">
        Access everything you've bought, or restore your purchases on a new browser or device.
      </p>

      {restoring && (
        <div className="mt-6 rounded-xl border border-brand-200 bg-brand-50 p-4 text-sm text-brand-800">
          Restoring your purchases…
        </div>
      )}

      {restoredEmail && (
        <div className="mt-6 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-emerald-600" />
          <div>
            <p className="font-medium">Purchases restored for {restoredEmail}</p>
            <p className="mt-0.5 text-emerald-700">
              All packs you've purchased now appear as owned across the store.{' '}
              <Link to="/" className="font-semibold underline">Browse store</Link>
            </p>
          </div>
        </div>
      )}

      {items.length > 0 && (
        <div className="mt-8 rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">Your purchased packs ({items.length})</h2>
              {buyerEmail && <p className="text-xs text-zinc-500">Signed in as {buyerEmail}</p>}
            </div>
            <button
              type="button"
              onClick={forgetBuyer}
              className="text-xs text-zinc-400 underline hover:text-zinc-700"
            >
              Clear on this device
            </button>
          </div>
          <ul className="mt-4 divide-y divide-zinc-100">
            {items.map((o) => (
              <li key={o.productId} className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                <Link to={`/p/${o.slug}`} className="font-medium text-zinc-900 hover:text-brand-700">
                  {o.title}
                </Link>
                <div className="flex flex-wrap items-center gap-2">
                  {o.howToVideo && (
                    <a
                      href={o.howToVideo}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                    >
                      <PlayCircle size={14} /> How to use <ExternalLink size={12} className="opacity-60" />
                    </a>
                  )}
                  {o.hasDownload && (
                    <a
                      href={`/api/download/${o.token}`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-600 px-3 text-xs font-medium text-white hover:bg-brand-700"
                    >
                      <Download size={14} /> Download
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-8 rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-zinc-900">
          {items.length > 0 ? 'Restore on another device or switch email' : 'Restore your purchases'}
        </h2>
        <p className="mt-1 text-sm text-zinc-500">
          Enter the email you used at checkout and we'll send you a one-click link to unlock all your packs on this browser.
        </p>

        {sentTo ? (
          <div className="mt-5 rounded-xl bg-zinc-50 p-4 text-sm text-zinc-600">
            <MailCheck size={22} className="mb-2 text-emerald-500" />
            If <b className="text-zinc-900">{sentTo}</b> has any purchases, an email with a one-click restore link and your downloads is on its way.
            Check your spam folder if you don't see it in a few minutes.
          </div>
        ) : (
          <form onSubmit={submit} className="mt-5 space-y-4">
            <Input
              label="Email"
              type="email"
              required
              value={email}
              onChange={(e) => {
                setEmailEdited(true);
                setEmail(e.target.value);
              }}
              placeholder="you@example.com"
            />
            {error && <p className="text-sm text-red-600">{error}</p>}
            <Button type="submit" loading={sending} className="w-full">
              Email me my restore link
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
