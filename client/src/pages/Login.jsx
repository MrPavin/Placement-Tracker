import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AuthLayout from './AuthLayout.jsx';
import { Field, Input, Spinner, Card } from '../components/ui.jsx';
import { Icon } from '../components/Icons.jsx';
import { useAuth } from '../lib/auth.jsx';
import { useToast } from '../lib/toast.jsx';

const DEMO = [
  { label: 'Recruiter', email: 'recruiter@demo.com', icon: 'briefcase' },
  { label: 'Student', email: 'arjun@demo.com', icon: 'user' }
];

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const user = await login(form.email, form.password);
      toast.success(`Welcome back, ${user.name.split(' ')[0]}`);
      const fallback = user.role === 'recruiter' ? '/recruiter' : '/student';
      navigate(location.state?.from || fallback, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const fillDemo = (email) => setForm({ email, password: 'password123' });

  return (
    <AuthLayout
      title="Sign in"
      subtitle="Pick up where you left off."
      footer={<>New here? <Link to="/signup" className="font-semibold text-brand hover:underline">Create an account</Link></>}
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email">
          <Input
            type="email"
            autoComplete="email"
            required
            placeholder="you@college.edu"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </Field>

        <Field label="Password">
          <Input
            type="password"
            autoComplete="current-password"
            required
            placeholder="••••••••"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
        </Field>

        {error && (
          <div className="flex items-start gap-2.5 rounded-xl border border-danger/25 bg-danger/10 px-3.5 py-3 text-sm text-danger">
            <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        <button type="submit" className="btn-primary w-full" disabled={busy}>
          {busy ? <Spinner className="h-4 w-4" /> : <Icon name="logout" className="h-4 w-4 rotate-180" />}
          Sign in
        </button>
      </form>

      <Card className="mt-6 p-4">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-faint">Try a demo account</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {DEMO.map((account) => (
            <button
              key={account.email}
              type="button"
              onClick={() => fillDemo(account.email)}
              className="btn-ghost btn-sm justify-start"
            >
              <Icon name={account.icon} className="h-3.5 w-3.5" />
              {account.label}
            </button>
          ))}
        </div>
      </Card>
    </AuthLayout>
  );
}
