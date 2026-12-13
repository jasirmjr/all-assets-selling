import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { api } from '../../api/client';
import { useFetch } from '../../hooks/useFetch';
import { formatDateTime } from '../../lib/format';
import Card, { ErrorBox, PageHeader, Spinner } from '../../components/ui/Card';
import Table from '../../components/ui/Table';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import { Input, Textarea, Toggle } from '../../components/ui/Field';
import { useToast } from '../../components/ui/Toast';
import OfferBanner from '../../components/store/OfferBanner';

const STATE_TONE = { LIVE: 'green', SCHEDULED: 'blue', ENDED: 'gray', PAUSED: 'gray' };
const STATE_LABEL = { LIVE: 'Live now', SCHEDULED: 'Starts later', ENDED: 'Ended', PAUSED: 'Hidden' };

// <input type="datetime-local"> works in the admin's local time: "2026-12-20T18:00"
const pad = (n) => String(n).padStart(2, '0');
function toLocalInput(d) {
  if (!d) return '';
  const x = new Date(d);
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}T${pad(x.getHours())}:${pad(x.getMinutes())}`;
}

/** Countdown offer banners: shown at the top of the store between the start and end time. Prices never change. */
export default function Offers() {
  const toast = useToast();
  const { data, loading, error, reload } = useFetch('/admin/announcements');
  const [editing, setEditing] = useState(null); // null = closed, {} = new, row = edit

  const remove = async (a) => {
    if (!confirm(`Delete the offer "${a.title}"?`)) return;
    try {
      await api.del(`/admin/announcements/${a.id}`);
      toast('Offer deleted');
      reload();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const columns = [
    {
      key: 'title',
      label: 'Offer',
      render: (a) => (
        <div>
          <p className="font-medium text-zinc-900">{a.title}</p>
          {a.message && <p className="mt-0.5 text-xs text-zinc-500">{a.message}</p>}
        </div>
      ),
    },
    { key: 'startsAt', label: 'Starts', render: (a) => formatDateTime(a.startsAt) },
    { key: 'endsAt', label: 'Ends', render: (a) => formatDateTime(a.endsAt) },
    { key: 'state', label: 'Status', render: (a) => <Badge tone={STATE_TONE[a.state]}>{STATE_LABEL[a.state]}</Badge> },
    {
      key: 'actions',
      align: 'right',
      render: (a) => (
        <div className="flex justify-end gap-1">
          <Button size="sm" variant="ghost" onClick={() => setEditing(a)} aria-label="Edit"><Pencil size={14} /></Button>
          <Button size="sm" variant="ghost" onClick={() => remove(a)} aria-label="Delete"><Trash2 size={14} /></Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Offer banner"
        description="Announce an offer with a countdown at the top of the store. It appears at the start time and disappears at the end time on its own. Prices are not changed."
      >
        <Button onClick={() => setEditing({})}><Plus size={16} /> New offer</Button>
      </PageHeader>
      <ErrorBox error={error} />
      <Card padded={false}>
        {loading && !data ? (
          <Spinner />
        ) : (
          <Table
            columns={columns}
            rows={data?.announcements || []}
            empty="No offers yet"
            emptyDescription="Create one to show a countdown banner on the store."
          />
        )}
      </Card>
      <OfferFormModal
        offer={editing}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          reload();
        }}
      />
    </>
  );
}

function OfferFormModal({ offer, onClose, onSaved }) {
  const toast = useToast();
  const open = Boolean(offer);
  const isNew = open && !offer.id;
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  // Reset the form whenever a different offer is opened
  const [openedFor, setOpenedFor] = useState(null);
  if (open && openedFor !== offer) {
    setOpenedFor(offer);
    setError(null);
    const start = new Date();
    start.setMinutes(start.getMinutes() < 30 ? 30 : 60, 0, 0);
    setForm({
      title: offer.title || '',
      message: offer.message || '',
      startsAt: toLocalInput(offer.startsAt || start),
      endsAt: toLocalInput(offer.endsAt || new Date(start.getTime() + 24 * 3600 * 1000)),
      active: offer.active ?? true,
    });
  }
  if (!open && openedFor) setOpenedFor(null);
  if (!open || !form) return null;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }));

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    const startsAt = new Date(form.startsAt);
    const endsAt = new Date(form.endsAt);
    if (!(endsAt > startsAt)) return setError(new Error('End time must be after the start time'));
    setSaving(true);
    const body = { title: form.title, message: form.message || null, startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(), active: form.active };
    try {
      if (isNew) await api.post('/admin/announcements', body);
      else await api.put(`/admin/announcements/${offer.id}`, body);
      toast(isNew ? 'Offer created' : 'Offer saved');
      onSaved();
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  // Live preview, counting down from the chosen end time
  const preview = form.title && form.endsAt ? { id: 'preview', title: form.title, message: form.message, endsAt: new Date(form.endsAt).toISOString() } : null;

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={isNew ? 'New offer banner' : 'Edit offer banner'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="offer-form" loading={saving}>{isNew ? 'Create offer' : 'Save'}</Button>
        </>
      }
    >
      <form id="offer-form" onSubmit={submit} className="space-y-4">
        <ErrorBox error={error} />
        <Input label="Headline" required maxLength={120} placeholder="New Year Sale: 50% off every pack" value={form.title} onChange={set('title')} />
        <Textarea label="Short message (optional)" maxLength={300} placeholder="Grab your packs before the timer runs out." value={form.message} onChange={set('message')} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Starts" type="datetime-local" required value={form.startsAt} onChange={set('startsAt')} hint="The banner appears at this time" />
          <Input label="Ends" type="datetime-local" required value={form.endsAt} onChange={set('endsAt')} hint="The countdown reaches zero here" />
        </div>
        <Toggle label="Show this offer" checked={form.active} onChange={set('active')} />
        <p className="text-xs text-zinc-500">Display only: pack prices and coupons stay exactly as they are.</p>
        {preview && (
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">Preview</p>
            <div className="theme-violet rounded-2xl p-3">
              <OfferBanner preview={preview} />
            </div>
          </div>
        )}
      </form>
    </Modal>
  );
}
