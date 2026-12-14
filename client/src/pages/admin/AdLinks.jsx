import { useState } from 'react';
import { CheckCircle2, CircleAlert, Pencil, Plus, Trash2 } from 'lucide-react';
import { api } from '../../api/client';
import { useFetch } from '../../hooks/useFetch';
import { formatINR } from '../../lib/format';
import Card, { ErrorBox, PageHeader, Spinner } from '../../components/ui/Card';
import Table from '../../components/ui/Table';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import CopyField from '../../components/ui/CopyField';
import { Input, Toggle } from '../../components/ui/Field';
import { useToast } from '../../components/ui/Toast';

const linkFor = (code) => `${window.location.origin}/?offer=${code}`;

/** Ad links (e.g. for Meta ads): visitors from the link pay each pack's offer price without typing a code. */
export default function AdLinks() {
  const toast = useToast();
  const { data, loading, error, reload } = useFetch('/admin/ad-offers');
  const [editing, setEditing] = useState(null); // null = closed, {} = new, row = edit
  const [busy, setBusy] = useState('');
  const rows = data?.adOffers || [];

  const run = async (key, fn, done) => {
    setBusy(key);
    try {
      await fn();
      if (done) toast(done);
      reload();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy('');
    }
  };

  const toggle = (a) =>
    run(a.id, () => api.put(`/admin/ad-offers/${a.id}`, { name: a.name, code: a.code, active: !a.active }), a.active ? 'Ad link switched off' : 'Ad link switched on');
  const remove = (a) =>
    confirm(`Delete the ad link "${a.name}"? People who open ${linkFor(a.code)} will pay full price.`) &&
    run(a.id, () => api.del(`/admin/ad-offers/${a.id}`), 'Ad link deleted');

  const columns = [
    {
      key: 'name',
      label: 'Ad link',
      render: (a) => (
        <div className="min-w-[16rem] max-w-md">
          <p className="font-medium text-zinc-900">{a.name}</p>
          <div className="mt-1.5">
            <CopyField value={linkFor(a.code)} />
          </div>
        </div>
      ),
    },
    { key: 'active', label: 'Status', render: (a) => <Badge tone={a.active ? 'green' : 'gray'}>{a.active ? 'On' : 'Off'}</Badge> },
    { key: 'clicks', label: 'Clicks', align: 'right', render: (a) => <span className="num">{a.clicks ?? 0}</span> },
    { key: 'sales', label: 'Sales', align: 'right', render: (a) => <span className="num">{a.sales}</span> },
    {
      key: 'conversion',
      label: 'Converted',
      align: 'right',
      render: (a) => <span className="num">{a.clicks ? `${((a.sales / a.clicks) * 100).toFixed(1)}%` : '–'}</span>,
    },
    { key: 'revenue', label: 'Revenue', align: 'right', render: (a) => <span className="num">{formatINR(a.revenue)}</span> },
    {
      key: 'actions',
      align: 'right',
      render: (a) => (
        <div className="flex justify-end gap-1">
          <Button size="sm" variant="secondary" disabled={!!busy} loading={busy === a.id} onClick={() => toggle(a)}>
            {a.active ? 'Switch off' : 'Switch on'}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setEditing(a)} aria-label="Edit"><Pencil size={14} /></Button>
          <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => remove(a)} aria-label="Delete"><Trash2 size={14} /></Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Ad links"
        description="Put one of these links in your Meta ad. Anyone who opens the store from it sees each pack's offer price and pays it automatically, with no coupon to type. Everyone else still pays full price."
      >
        <Button onClick={() => setEditing({})}><Plus size={16} /> New ad link</Button>
      </PageHeader>
      <ErrorBox error={error} />
      <div className="space-y-6">
        <Card padded={false} title="Links" subtitle="The offer price is the one set on each pack. Packs without an offer price stay at full price.">
          {loading && !data ? (
            <Spinner />
          ) : (
            <Table columns={columns} rows={rows} empty="No ad links yet" emptyDescription="Create one, then paste its link into your ad." />
          )}
        </Card>
        <MetaPixelCard />
        <Card title="Good to know">
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-zinc-600">
            <li>The offer stays on until you switch the link off. Switching off works straight away, even for people who opened the link earlier.</li>
            <li>A visitor's browser remembers the link for 30 days, so they still get the price if they come back later without the ad.</li>
            <li>Ad link sales earn no influencer commission. They show in Orders with the source "Ad".</li>
            <li>Anyone who has the link gets the price, so it works like a public coupon.</li>
            <li>Clicks count every time the link is opened, so one person opening it twice counts twice.</li>
          </ul>
        </Card>
      </div>
      <AdLinkFormModal
        adLink={editing}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          reload();
        }}
      />
    </>
  );
}

function AdLinkFormModal({ adLink, onClose, onSaved }) {
  const toast = useToast();
  const open = Boolean(adLink);
  const isNew = open && !adLink.id;
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  // Reset the form whenever a different link is opened
  const [openedFor, setOpenedFor] = useState(null);
  if (open && openedFor !== adLink) {
    setOpenedFor(adLink);
    setError(null);
    setForm({ name: adLink.name || '', code: adLink.code || (isNew ? 'META' : ''), active: adLink.active ?? true });
  }
  if (!open && openedFor) setOpenedFor(null);
  if (!open || !form) return null;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (isNew) await api.post('/admin/ad-offers', form);
      else await api.put(`/admin/ad-offers/${adLink.id}`, form);
      toast(isNew ? 'Ad link created' : 'Ad link saved');
      onSaved();
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  const code = form.code.trim().toUpperCase();
  return (
    <Modal
      open
      onClose={onClose}
      title={isNew ? 'New ad link' : 'Edit ad link'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="ad-link-form" loading={saving}>{isNew ? 'Create link' : 'Save'}</Button>
        </>
      }
    >
      <form id="ad-link-form" onSubmit={submit} className="space-y-4">
        <ErrorBox error={error} />
        <Input label="Name" required maxLength={80} placeholder="Meta ads December" value={form.name} onChange={set('name')} hint="Only you see this." />
        <Input
          label="Code"
          required
          maxLength={30}
          pattern="[A-Za-z0-9_\-]+"
          placeholder="META"
          value={form.code}
          onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
          hint="Letters, numbers, - and _. Changing it breaks links already in ads."
        />
        <p className="break-all text-xs text-zinc-500">
          Link: <span className="font-mono text-zinc-800">{linkFor(code || 'CODE')}</span>
        </p>
        <Toggle label="Switched on" checked={form.active} onChange={set('active')} />
      </form>
    </Modal>
  );
}

/** Meta Pixel ID + test event code. The Conversions API token lives only on the server (META_CAPI_TOKEN). */
function MetaPixelCard() {
  const toast = useToast();
  const { data, loading, error, reload } = useFetch('/admin/tracking/meta');
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  if (data && !form) setForm({ pixelId: data.pixelId || '', testEventCode: data.testEventCode || '' });

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaveError(null);
    try {
      await api.put('/admin/tracking/meta', form);
      toast(form.pixelId ? 'Meta Pixel saved' : 'Meta Pixel removed');
      setForm(null);
      reload();
    } catch (err) {
      setSaveError(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card
      title="Meta Pixel"
      subtitle="Sends page views, pack views, checkouts started and purchases (with the amount paid) to Meta, so Ads Manager shows the results of each ad."
    >
      <ErrorBox error={error || saveError} />
      {loading && !form ? (
        <Spinner />
      ) : form ? (
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Pixel ID"
              inputMode="numeric"
              placeholder="123456789012345"
              value={form.pixelId}
              onChange={(e) => setForm((f) => ({ ...f, pixelId: e.target.value.replace(/\D/g, '') }))}
              hint="Events Manager → Data sources → your Pixel. Leave empty to switch tracking off."
            />
            <Input
              label="Test event code (optional)"
              placeholder="TEST12345"
              value={form.testEventCode}
              onChange={(e) => setForm((f) => ({ ...f, testEventCode: e.target.value.trim() }))}
              hint="From Events Manager → Test events. Only while testing; clear it before the ads run."
            />
          </div>
          <div className="flex items-start gap-2 rounded-lg bg-zinc-50 p-3 text-sm">
            {data?.capiConfigured ? (
              <>
                <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-600" />
                <p className="text-zinc-700">Conversions API is on: purchases are also sent from the server, so sales count even when a browser blocks the Pixel.</p>
              </>
            ) : (
              <>
                <CircleAlert size={16} className="mt-0.5 shrink-0 text-amber-600" />
                <p className="text-zinc-700">
                  Conversions API is off. For more accurate sale counts, create an access token in Events Manager → your Pixel → Settings, add it
                  to Vercel as the environment variable <span className="font-mono text-xs">META_CAPI_TOKEN</span>, then redeploy.
                </p>
              </>
            )}
          </div>
          <div className="flex justify-end">
            <Button type="submit" loading={saving}>Save</Button>
          </div>
        </form>
      ) : null}
    </Card>
  );
}
