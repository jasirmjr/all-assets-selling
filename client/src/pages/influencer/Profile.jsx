import { useEffect, useState } from 'react';
import { api } from '../../api/client';
import { useFetch } from '../../hooks/useFetch';
import Card, { ErrorBox, PageHeader, Spinner } from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import { Input, Select, Textarea } from '../../components/ui/Field';
import { useToast } from '../../components/ui/Toast';

export default function Profile() {
  const toast = useToast();
  const { data, loading, error } = useFetch('/influencer/profile');
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });

  useEffect(() => {
    if (data) setForm({ ...data.profile, payoutMethod: data.profile.payoutMethod || 'UPI' });
  }, [data]);

  if (loading || !form) return error ? <ErrorBox error={error} /> : <Spinner />;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { email: _e, ...body } = form;
      await api.patch('/influencer/profile', body);
      toast('Profile saved');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    try {
      await api.post('/auth/change-password', pw);
      setPw({ currentPassword: '', newPassword: '' });
      toast('Password changed');
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  return (
    <>
      <PageHeader title="Profile" description="Keep your payout details up to date so the admin can pay you." />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Details & payout" className="lg:col-span-2">
          <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
            <Input label="Name" value={form.name || ''} onChange={set('name')} />
            <Input label="Email" value={form.email} disabled />
            <Input label="Phone / WhatsApp" value={form.phone || ''} onChange={set('phone')} />
            <Input label="Instagram" value={form.instagram || ''} onChange={set('instagram')} />
            <Input label="YouTube" value={form.youtube || ''} onChange={set('youtube')} />
            <Select label="Preferred payout" value={form.payoutMethod} onChange={set('payoutMethod')}>
              <option value="UPI">UPI</option>
              <option value="BANK">Bank transfer</option>
            </Select>
            <Input className="sm:col-span-2" label="UPI ID" value={form.upiId || ''} onChange={set('upiId')} placeholder="name@upi" />
            <Textarea className="sm:col-span-2" label="Bank details" value={form.bankDetails || ''} onChange={set('bankDetails')} placeholder="Account holder, account number, IFSC" />
            <div className="sm:col-span-2">
              <Button type="submit" loading={saving}>Save</Button>
            </div>
          </form>
        </Card>

        <Card title="Change password">
          <form onSubmit={changePassword} className="space-y-4">
            <Input label="Current password" type="password" required value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />
            <Input label="New password" type="password" required minLength={8} value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} />
            <Button type="submit" variant="secondary">Update password</Button>
          </form>
        </Card>
      </div>
    </>
  );
}
