import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import Button from '../../components/ui/Button';
import { Input } from '../../components/ui/Field';
import { ErrorBox } from '../../components/ui/Card';
import AuthCard from '../../components/layout/AuthCard';

/** Sign-in form, rendered in place by ProtectedRoute on the private links. */
export default function Login() {
  const { login } = useAuth();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      // On success the auth state updates and ProtectedRoute shows the page.
      await login(form.email, form.password);
    } catch (err) {
      setError(err);
      setLoading(false);
    }
  };

  return (
    <AuthCard title="Sign in" subtitle="Enter your account details to continue">
      <form onSubmit={submit} className="space-y-4">
        <Input label="Email" type="email" required autoFocus value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <Input label="Password" type="password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        <ErrorBox error={error} />
        <Button type="submit" className="w-full" loading={loading}>
          Sign in
        </Button>
      </form>
    </AuthCard>
  );
}
