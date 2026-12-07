import { useState } from 'react';
import { MailCheck } from 'lucide-react';
import { api } from '../../api/client';
import { Input } from '../../components/ui/Field';
import Button from '../../components/ui/Button';

/** "Lost your download?": buyer enters their email and gets links to everything they bought. */
export default function FindDownloads() {
  const [email, setEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [sentTo, setSentTo] = useState('');
  const [error, setError] = useState('');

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

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="text-2xl font-semibold tracking-tight">Get your downloads</h1>
      <p className="mt-2 text-zinc-500">
        Enter the email you used at checkout and we'll send you links to everything you bought.
      </p>

      {sentTo ? (
        <div className="mt-8 rounded-lg bg-zinc-50 p-5 text-sm text-zinc-600">
          <MailCheck size={22} className="mb-2 text-emerald-500" />
          If <b className="text-zinc-900">{sentTo}</b> has any purchases, an email with your download links is on its way.
          Check your spam folder if you don't see it in a few minutes.
        </div>
      ) : (
        <form onSubmit={submit} className="mt-8 space-y-4">
          <Input
            label="Email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <Button type="submit" loading={sending} className="w-full">
            Email me my links
          </Button>
        </form>
      )}
    </div>
  );
}
