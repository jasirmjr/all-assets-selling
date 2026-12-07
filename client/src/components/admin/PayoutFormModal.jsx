import { useEffect, useState } from 'react';
import { api } from '../../api/client';
import { formatINR, toPaise, toRupees } from '../../lib/format';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import { Input, Select, Textarea } from '../ui/Field';
import { ErrorBox } from '../ui/Card';

/**
 * Record a manual commission payment.
 * `influencers` = payout summary rows ({ influencerId, name, pending, upiId, ... })
 */
export default function PayoutFormModal({ open, influencers = [], defaultInfluencerId, onClose, onSaved }) {
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const selected = influencers.find((i) => i.influencerId === form.influencerId);

  useEffect(() => {
    if (!open) return;
    const id = defaultInfluencerId || influencers.find((i) => i.pending > 0)?.influencerId || influencers[0]?.influencerId || '';
    const inf = influencers.find((i) => i.influencerId === id);
    setError(null);
    setForm({
      influencerId: id,
      amount: inf && inf.pending > 0 ? toRupees(inf.pending) : '',
      method: inf?.payoutMethod || 'UPI',
      reference: '',
      note: '',
      paidAt: today,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultInfluencerId]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const onInfluencer = (e) => {
    const inf = influencers.find((i) => i.influencerId === e.target.value);
    setForm((f) => ({
      ...f,
      influencerId: e.target.value,
      amount: inf?.pending > 0 ? toRupees(inf.pending) : '',
      method: inf?.payoutMethod || f.method,
    }));
  };

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.post('/admin/payouts', {
        influencerId: form.influencerId,
        amount: toPaise(form.amount),
        method: form.method,
        reference: form.reference || null,
        note: form.note || null,
        paidAt: form.paidAt,
      });
      onSaved();
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  const over = selected && toPaise(form.amount) > selected.pending;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Record payout"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="payout-form" loading={saving}>Save payout</Button>
        </>
      }
    >
      <form id="payout-form" onSubmit={submit} className="space-y-4">
        <Select label="Influencer" required value={form.influencerId || ''} onChange={onInfluencer}>
          {influencers.map((i) => (
            <option key={i.influencerId} value={i.influencerId}>
              {i.name} ({i.code}) — pending {formatINR(i.pending)}
            </option>
          ))}
        </Select>

        {selected && (
          <div className="grid grid-cols-3 gap-2 rounded-lg bg-zinc-50 p-3 text-center text-xs">
            <div><p className="text-zinc-500">Earned</p><p className="mt-0.5 font-semibold">{formatINR(selected.earned)}</p></div>
            <div><p className="text-zinc-500">Paid</p><p className="mt-0.5 font-semibold">{formatINR(selected.paid)}</p></div>
            <div><p className="text-zinc-500">Pending</p><p className="mt-0.5 font-semibold">{formatINR(selected.pending)}</p></div>
            {(selected.upiId || selected.bankDetails) && (
              <p className="col-span-3 border-t border-zinc-200 pt-2 text-left text-zinc-600">
                {selected.upiId && <>UPI: <b className="font-mono">{selected.upiId}</b> </>}
                {selected.bankDetails && <span className="block whitespace-pre-line">{selected.bankDetails}</span>}
              </p>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 gap-4">
          <Input label="Amount" prefix="₹" type="number" min="0.01" step="0.01" required value={form.amount ?? ''} onChange={set('amount')} />
          <Input label="Paid on" type="date" required value={form.paidAt || today} onChange={set('paidAt')} />
        </div>
        {over && <p className="-mt-2 text-xs text-amber-600">This is more than the pending balance (it will show as an advance).</p>}
        <div className="grid grid-cols-2 gap-4">
          <Select label="Method" value={form.method || 'UPI'} onChange={set('method')}>
            <option value="UPI">UPI</option>
            <option value="BANK">Bank transfer</option>
            <option value="CASH">Cash</option>
            <option value="OTHER">Other</option>
          </Select>
          <Input label="Reference / UTR" value={form.reference || ''} onChange={set('reference')} />
        </div>
        <Textarea label="Note" value={form.note || ''} onChange={set('note')} placeholder="e.g. November commission" />
        <ErrorBox error={error} />
      </form>
    </Modal>
  );
}
