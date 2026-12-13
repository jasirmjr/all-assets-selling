import { useState } from 'react';
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from 'lucide-react';
import { api } from '../../api/client';
import { useFetch } from '../../hooks/useFetch';
import Card, { ErrorBox, PageHeader, Spinner } from '../../components/ui/Card';
import Table from '../../components/ui/Table';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import { Input, Toggle } from '../../components/ui/Field';
import { useToast } from '../../components/ui/Toast';
import StatCards from '../../components/store/StatCards';

const display = (c) => `${c.prefix || ''}${Number(c.value).toLocaleString('en-IN')}${c.suffix || ''}`;

/** Number cards above the store footer: add, edit, reorder, hide, delete. */
export default function StatCardsAdmin() {
  const toast = useToast();
  const { data, loading, error, reload } = useFetch('/admin/stat-cards');
  const [editing, setEditing] = useState(null); // null = closed, {} = new, row = edit
  const [busy, setBusy] = useState('');
  const rows = data?.counters || [];
  const shown = rows.filter((c) => c.active);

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

  const remove = (c) => confirm(`Delete the card "${display(c)} ${c.label}"?`) && run(c.id, () => api.del(`/admin/stat-cards/${c.id}`), 'Card deleted');
  const move = (c, dir) => run(c.id, () => api.post(`/admin/stat-cards/${c.id}/move`, { dir }));

  const columns = [
    {
      key: 'label',
      label: 'Card',
      render: (c) => (
        <div className="flex items-baseline gap-2">
          <span className="num text-base font-semibold text-zinc-900">{display(c)}</span>
          <span className="text-zinc-600">{c.label}</span>
        </div>
      ),
    },
    { key: 'active', label: 'Status', render: (c) => <Badge tone={c.active ? 'green' : 'gray'}>{c.active ? 'Shown' : 'Hidden'}</Badge> },
    {
      key: 'actions',
      align: 'right',
      render: (c) => {
        const i = rows.indexOf(c);
        return (
          <div className="flex justify-end gap-1">
            <Button size="sm" variant="ghost" disabled={i === 0 || !!busy} onClick={() => move(c, -1)} aria-label="Move up"><ArrowUp size={14} /></Button>
            <Button size="sm" variant="ghost" disabled={i === rows.length - 1 || !!busy} onClick={() => move(c, 1)} aria-label="Move down"><ArrowDown size={14} /></Button>
            <Button size="sm" variant="ghost" onClick={() => setEditing(c)} aria-label="Edit"><Pencil size={14} /></Button>
            <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => remove(c)} aria-label="Delete"><Trash2 size={14} /></Button>
          </div>
        );
      },
    },
  ];

  return (
    <>
      <PageHeader
        title="Number cards"
        description="Shown on the store home page just above the footer. Each number counts up from 0 when visitors scroll to it."
      >
        <Button onClick={() => setEditing({})}><Plus size={16} /> New card</Button>
      </PageHeader>
      <ErrorBox error={error} />
      <div className="space-y-6">
        <Card padded={false} subtitle="Use the arrows to change the order (top = first on the store)." title="Cards">
          {loading && !data ? <Spinner /> : <Table columns={columns} rows={rows} empty="No cards yet" emptyDescription="Add one to show it above the store footer." />}
        </Card>
        {shown.length > 0 && (
          <Card title="Preview" subtitle="How the shown cards look on the store.">
            <div className="theme-violet rounded-2xl p-4 sm:p-6">
              <StatCards key={shown.map((c) => c.id + c.value).join()} counters={shown} />
            </div>
          </Card>
        )}
      </div>
      <CardFormModal
        card={editing}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          reload();
        }}
      />
    </>
  );
}

function CardFormModal({ card, onClose, onSaved }) {
  const toast = useToast();
  const open = Boolean(card);
  const isNew = open && !card.id;
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  // Reset the form whenever a different card is opened
  const [openedFor, setOpenedFor] = useState(null);
  if (open && openedFor !== card) {
    setOpenedFor(card);
    setError(null);
    setForm({
      value: card.value ?? '',
      prefix: card.prefix || '',
      suffix: card.suffix ?? (isNew ? '+' : ''),
      label: card.label || '',
      active: card.active ?? true,
    });
  }
  if (!open && openedFor) setOpenedFor(null);
  if (!open || !form) return null;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const body = { ...form, value: Number(form.value) };
    try {
      if (isNew) await api.post('/admin/stat-cards', body);
      else await api.put(`/admin/stat-cards/${card.id}`, body);
      toast(isNew ? 'Card added' : 'Card saved');
      onSaved();
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={isNew ? 'New number card' : 'Edit number card'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="stat-card-form" loading={saving}>{isNew ? 'Add card' : 'Save'}</Button>
        </>
      }
    >
      <form id="stat-card-form" onSubmit={submit} className="space-y-4">
        <ErrorBox error={error} />
        <div className="grid grid-cols-[5rem_1fr_5rem] gap-3">
          <Input label="Before" maxLength={5} placeholder="₹" value={form.prefix} onChange={set('prefix')} />
          <Input label="Number" type="number" required min={0} step={1} placeholder="100" value={form.value} onChange={set('value')} />
          <Input label="After" maxLength={5} placeholder="+" value={form.suffix} onChange={set('suffix')} />
        </div>
        <Input label="Label" required maxLength={60} placeholder="Happy customers" value={form.label} onChange={set('label')} />
        <p className="text-xs text-zinc-500">
          Shows as <span className="font-semibold text-zinc-800">{display({ ...form, value: Number(form.value) || 0 })}</span> {form.label || 'Label'}. Before and after are optional, e.g. "+", "%", "K+".
        </p>
        <Toggle label="Show on the store" checked={form.active} onChange={set('active')} />
      </form>
    </Modal>
  );
}
