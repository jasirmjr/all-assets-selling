import { useState } from 'react';
import { api } from '../../api/client';
import Card, { PageHeader } from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import { Input } from '../../components/ui/Field';
import { useToast } from '../../components/ui/Toast';
import { useAuth } from '../../context/AuthContext';

/** Admin's own sign-in details: change the login email and password. */
export default function Account() {
  const toast = useToast();
  const { user, setUser } = useAuth();
  const [em, setEm] = useState({ newEmail: '', currentPassword: '' });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [busy, setBusy] = useState('');

  const changeEmail = async (e) => {
    e.preventDefault();
    setBusy('email');
    try {
      const { user: u } = await api.post('/auth/change-email', em);
      setUser(u);
      setEm({ newEmail: '', currentPassword: '' });
      toast('Login email changed');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy('');
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    setBusy('password');
    try {
      await api.post('/auth/change-password', pw);
      setPw({ currentPassword: '', newPassword: '' });
      toast('Password changed');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy('');
    }
  };

  return (
    <>
      <PageHeader title="Account" description="Change the email and password you use to sign in to the admin panel." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Login email">
          <form onSubmit={changeEmail} className="space-y-4">
            <Input label="Current email" value={user?.email || ''} disabled />
            <Input label="New email" type="email" required value={em.newEmail} onChange={(e) => setEm({ ...em, newEmail: e.target.value })} />
            <Input label="Current password" type="password" required value={em.currentPassword} onChange={(e) => setEm({ ...em, currentPassword: e.target.value })} />
            <Button type="submit" loading={busy === 'email'}>Update email</Button>
          </form>
        </Card>
        <Card title="Password">
          <form onSubmit={changePassword} className="space-y-4">
            <Input label="Current password" type="password" required value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />
            <Input label="New password" type="password" required minLength={8} value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} />
            <Button type="submit" loading={busy === 'password'}>Update password</Button>
          </form>
        </Card>
      </div>
    </>
  );
}
