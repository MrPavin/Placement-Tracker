import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import AuthLayout from './AuthLayout.jsx';
import { Field, Input, Spinner } from '../components/ui.jsx';
import { Icon } from '../components/Icons.jsx';
import { useAuth } from '../lib/auth.jsx';
import { useToast } from '../lib/toast.jsx';

const ROLES = [
  {
    key: 'student',
    label: 'Student',
    icon: 'user',
    body: 'Upload certificates and projects, get every skill scored, and be found by recruiters.'
  },
  {
    key: 'recruiter',
    label: 'Recruiter',
    icon: 'briefcase',
    body: 'Search the talent pool by skill, compare candidates, and make offers.'
  }
];

export default function Signup() {
  const { signup } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [params] = useSearchParams();

  const [role, setRole] = useState(params.get('role') === 'recruiter' ? 'recruiter' : 'student');
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '', company: '', title: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (key) => (event) => setForm({ ...form, [key]: event.target.value });

  const submit = async (event) => {
    event.preventDefault();
    setError('');

    if (form.password.length < 6) return setError('Password must be at least 6 characters');
    if (form.password !== form.confirm) return setError('Passwords do not match');

    setBusy(true);
    try {
      const user = await signup({
        name: form.name,
        email: form.email,
        password: form.password,
        role,
        company: form.company,
        title: form.title
      });
      toast.success(`Account created — welcome, ${user.name.split(' ')[0]}`);
      navigate(user.role === 'recruiter' ? '/recruiter' : '/student', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Choose how you'll use Placement Tracker."
      footer={<>Already have an account? <Link to="/login" className="font-semibold text-brand hover:underline">Sign in</Link></>}
    >
      <div className="mb-6 grid grid-cols-2 gap-3">
        {ROLES.map((option) => {
          const active = role === option.key;
          return (
            <button
              key={option.key}
              type="button"
              onClick={() => setRole(option.key)}
              aria-pressed={active}
              className={`rounded-2xl border p-4 text-left transition-all duration-200 ${
                active
                  ? 'border-brand/50 bg-brand/10 shadow-[0_0_0_3px_rgb(var(--brand)/0.12)]'
                  : 'border-[rgb(var(--line)/0.12)] hover:border-[rgb(var(--line)/0.25)]'
              }`}
            >
              <span className={`grid h-9 w-9 place-items-center rounded-xl ${active ? 'bg-brand text-white' : 'bg-[rgb(var(--line)/0.08)] text-muted'}`}>
                <Icon name={option.icon} className="h-[18px] w-[18px]" />
              </span>
              <p className="mt-3 text-sm font-semibold">{option.label}</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">{option.body}</p>
            </button>
          );
        })}
      </div>

      <form onSubmit={submit} className="space-y-4">
        <Field label="Full name">
          <Input required placeholder="Priya Raghavan" value={form.name} onChange={set('name')} autoComplete="name" />
        </Field>

        <Field label="Email">
          <Input type="email" required placeholder="you@college.edu" value={form.email} onChange={set('email')} autoComplete="email" />
        </Field>

        {role === 'recruiter' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Company">
              <Input placeholder="Northwind Technologies" value={form.company} onChange={set('company')} autoComplete="organization" />
            </Field>
            <Field label="Your title">
              <Input placeholder="Technical Recruiter" value={form.title} onChange={set('title')} autoComplete="organization-title" />
            </Field>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Password" hint="At least 6 characters">
            <Input type="password" required value={form.password} onChange={set('password')} autoComplete="new-password" />
          </Field>
          <Field label="Confirm password">
            <Input type="password" required value={form.confirm} onChange={set('confirm')} autoComplete="new-password" />
          </Field>
        </div>

        {error && (
          <div className="flex items-start gap-2.5 rounded-xl border border-danger/25 bg-danger/10 px-3.5 py-3 text-sm text-danger">
            <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        <button type="submit" className="btn-primary w-full" disabled={busy}>
          {busy ? <Spinner className="h-4 w-4" /> : <Icon name="spark" className="h-4 w-4" />}
          Create {role === 'recruiter' ? 'recruiter' : 'student'} account
        </button>
      </form>
    </AuthLayout>
  );
}
