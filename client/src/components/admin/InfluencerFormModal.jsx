import { useEffect, useState } from 'react';
import { api } from '../../api/client';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import { Input, Select, Textarea } from '../ui/Field';
import { storeLink } from '../../lib/referral';
import { ErrorBox } from '../ui/Card';

// A fresh random password for each new influencer (no shared default that anyone could guess)
const ALPHABET = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
const randomPassword = () =>
  Array.from(crypto.getRandomValues(new Uint32Array(12)), (n) => ALPHABET[n % ALPHABET.length]).join('');

const blank = {
  name: '',
  email: '',
  password: '',
  status: 'ACTIVE',
  commissionRate: 10,
  code: '',
  phone: '',
  instagram: '',
  youtube: '',
  notes: '',
};

const Section = ({ children }) => (
  <p className="pt-2 text-xs font-semibold uppercase tracking-wide text-zinc-500 sm:col-span-2">{children}</p>
);

/** Create or edit an influencer: login, commission %, coupon code (also their link code) and contact details.
 * Payout details (UPI / bank) are not collected here: the influencer adds them in their own Profile. */
export default function InfluencerFormModal({ open, influencer, onClose, onSaved }) {
  const [form, setForm] = useState(blank);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setForm(
      influencer
        ? {
            ...blank,
            ...Object.fromEntries(Object.entries(influencer).map(([k, v]) => [k, v ?? ''])),
            name: influencer.user.name,
            email: influencer.user.email,
            password: '',
          }
        : { ...blank, password: randomPassword() },
    );
  }, [open, influencer]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }));
  const upper = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value.toUpperCase().replace(/\s/g, '') }));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const body = {
      name: form.name,
      email: form.email,
      status: form.status,
      commissionRate: Number(form.commissionRate),
      code: form.code,
      phone: form.phone,
      instagram: form.instagram,
      youtube: form.youtube,
      notes: form.notes,
    };
    if (form.password) body.password = form.password;
    try {
      if (influencer) await api.patch(`/admin/influencers/${influencer.id}`, body);
      else await api.post('/admin/influencers', body);
      onSaved();
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={influencer ? 'Edit influencer' : 'Add influencer'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="influencer-form" loading={saving}>
            {influencer ? 'Save changes' : 'Add influencer'}
          </Button>
        </>
      }
    >
      <form id="influencer-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Section>Account</Section>
        <Input label="Name" required value={form.name} onChange={set('name')} />
        <Input label="Email (login)" type="email" required value={form.email} onChange={set('email')} />
        <Input
          label={influencer ? 'New password' : 'Password'}
          type="text"
          minLength={8}
          placeholder=""
          value={form.password}
          onChange={set('password')}
          hint={influencer ? 'Leave empty to keep current password' : 'A random password is filled in. Copy it and share it privately with the influencer.'}
        />
        <Select label="Status" value={form.status} onChange={set('status')}>
          <option value="ACTIVE">Active</option>
          <option value="PENDING">Pending approval</option>
          <option value="SUSPENDED">Suspended (links & coupon stop working)</option>
        </Select>

        <Section>Commission & referral code</Section>
        <Input
          label="Commission"
          type="number"
          min="0"
          max="100"
          step="0.1"
          required
          value={form.commissionRate}
          onChange={set('commissionRate')}
          hint="% of what the buyer pays. Can be changed per pack."
        />
        <Input
          label="Referral code"
          required
          pattern="[A-Z0-9_\-]{3,20}"
          title="3-20 letters, numbers, - or _"
          value={form.code}
          onChange={upper('code')}
          placeholder="e.g. RAHUL"
          hint="Used in their tracking links"
        />
        <p className="-mt-1 rounded-xl bg-brand-50 px-4 py-3 text-xs text-brand-800 ring-1 ring-inset ring-brand-100 sm:col-span-2">
          Tracking link: <b className="font-mono">{storeLink(form.code || 'CODE')}</b>.
          Coupon codes, prices, limits and per-pack commission are set when you assign packs on the influencer&apos;s page.
          Link and coupon sales only earn commission on packs assigned to them.
          {influencer && form.code !== influencer.code && (
            <span className="mt-1 block text-amber-700">Changing the code means links they already shared with the old code stop tracking. Their coupon codes are not changed.</span>
          )}
        </p>

        <Section>Contact (optional)</Section>
        <Input label="Phone" value={form.phone} onChange={set('phone')} />
        <Input label="Instagram" value={form.instagram} onChange={set('instagram')} />
        <Textarea className="sm:col-span-2" label="Private notes" value={form.notes} onChange={set('notes')} />
        <div className="sm:col-span-2">
          <ErrorBox error={error} />
        </div>
      </form>
    </Modal>
  );
}
