import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { useAuth, homeFor } from '../../context/AuthContext';
import Button from '../../components/ui/Button';
import { Input } from '../../components/ui/Field';
import { ErrorBox } from '../../components/ui/Card';
import AuthCard from '../../components/layout/AuthCard';

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  if (user) return <Navigate to={homeFor(user)} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const u = await login(form.email, form.password);
      const from = location.state?.from;
      navigate(from && from.startsWith(homeFor(u)) ? from : homeFor(u), { replace: true });
    } catch (err) {
      setError(err);
      setLoading(false);
    }
  };

  return (
    <AuthCard
      title="Log in"
      subtitle="Admin and partner accounts"
      footer={<>Partner accounts are created by the store admin.</>}
    >
      <form onSubmit={submit} className="space-y-4">
        <Input label="Email" type="email" required autoFocus value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <Input label="Password" type="password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        <ErrorBox error={error} />
        <Button type="submit" className="w-full" loading={loading}>
          Log in
        </Button>
      </form>
    </AuthCard>
  );
}
