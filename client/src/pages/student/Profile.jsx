import { useEffect, useState } from 'react';
import { Icon } from '../../components/Icons.jsx';
import {
  Card, PageHeader, Field, Input, Textarea, Select, Spinner, Avatar, Badge, LoadingBlock, Section
} from '../../components/ui.jsx';
import { api } from '../../lib/api.js';
import { useAuth } from '../../lib/auth.jsx';
import { useCatalog } from '../../lib/catalog.jsx';
import { useToast } from '../../lib/toast.jsx';

const FIELDS = ['headline', 'institution', 'degree', 'branch', 'graduationYear', 'location', 'bio', 'phone'];

export default function StudentProfile() {
  const { user } = useAuth();
  const catalog = useCatalog();
  const toast = useToast();

  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get('/student/profile')
      .then((profile) => setForm({
        headline: profile.headline || '', institution: profile.institution || '',
        degree: profile.degree || '', branch: profile.branch || '',
        graduationYear: profile.graduationYear || '', location: profile.location || '',
        availability: profile.availability || 'full_time', phone: profile.phone || '',
        bio: profile.bio || '',
        links: { github: '', linkedin: '', portfolio: '', ...(profile.links || {}) }
      }))
      .catch((err) => toast.error(err.message));
  }, []);

  if (!form) return <LoadingBlock label="Loading your profile" />;

  const set = (key) => (event) => setForm({ ...form, [key]: event.target.value });
  const setLink = (key) => (event) => setForm({ ...form, links: { ...form.links, [key]: event.target.value } });

  const filled = FIELDS.filter((field) => String(form[field] ?? '').trim() !== '').length;
  const linkCount = ['github', 'linkedin', 'portfolio'].filter((key) => form.links[key]).length;
  const completeness = Math.round(((filled / FIELDS.length) * 0.8 + (linkCount / 3) * 0.2) * 100);

  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      await api.put('/student/profile', form);
      toast.success('Profile saved');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Profile"
        subtitle="Recruiters filter on graduation year, location and availability — empty fields keep you out of those results."
        icon="user"
      >
        <button className="btn-primary btn-sm" onClick={save} disabled={busy}>
          {busy ? <Spinner className="h-3.5 w-3.5" /> : <Icon name="check" className="h-3.5 w-3.5" />}
          Save profile
        </button>
      </PageHeader>

      <div className="grid gap-5 lg:grid-cols-[1fr_20rem]">
        <form onSubmit={save} className="space-y-5">
          <Card className="space-y-5 p-6">
            <Section title="Basics" />
            <Field label="Headline" hint="One line recruiters see first in search results">
              <Input placeholder="Backend engineer who lives in Spring Boot" value={form.headline} onChange={set('headline')} />
            </Field>
            <Field label="About you">
              <Textarea rows={4} placeholder="What you build, what you are good at, what you are looking for."
                value={form.bio} onChange={set('bio')} />
            </Field>
          </Card>

          <Card className="space-y-5 p-6">
            <Section title="Education" />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Institution">
                <Input placeholder="PSG College of Technology" value={form.institution} onChange={set('institution')} />
              </Field>
              <Field label="Degree">
                <Input placeholder="B.E. Computer Science" value={form.degree} onChange={set('degree')} />
              </Field>
              <Field label="Branch">
                <Input placeholder="CSE" value={form.branch} onChange={set('branch')} />
              </Field>
              <Field label="Graduation year">
                <Input type="number" min="1950" max="2100" placeholder="2026"
                  value={form.graduationYear} onChange={set('graduationYear')} />
              </Field>
            </div>
          </Card>

          <Card className="space-y-5 p-6">
            <Section title="Availability & contact" />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Looking for">
                <Select
                  value={form.availability}
                  onChange={set('availability')}
                  options={(catalog.availability || []).map((option) => ({ value: option.key, label: option.label }))}
                />
              </Field>
              <Field label="Location">
                <Input placeholder="Chennai, India" value={form.location} onChange={set('location')} />
              </Field>
              <Field label="Phone" className="sm:col-span-2">
                <Input placeholder="Optional" value={form.phone} onChange={set('phone')} />
              </Field>
            </div>
          </Card>

          <Card className="space-y-5 p-6">
            <Section title="Links" />
            <div className="grid gap-4">
              <Field label="GitHub">
                <Input type="url" placeholder="https://github.com/you" value={form.links.github} onChange={setLink('github')} />
              </Field>
              <Field label="LinkedIn">
                <Input type="url" placeholder="https://linkedin.com/in/you" value={form.links.linkedin} onChange={setLink('linkedin')} />
              </Field>
              <Field label="Portfolio">
                <Input type="url" placeholder="https://you.dev" value={form.links.portfolio} onChange={setLink('portfolio')} />
              </Field>
            </div>
          </Card>

          <button type="submit" className="btn-primary w-full sm:hidden" disabled={busy}>
            {busy ? <Spinner className="h-4 w-4" /> : <Icon name="check" className="h-4 w-4" />} Save profile
          </button>
        </form>

        {/* Live preview */}
        <div className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          <Card className="p-5">
            <p className="label">How recruiters see you</p>
            <div className="mt-3 flex items-start gap-3">
              <Avatar name={user?.name} color={user?.avatarColor} size={44} />
              <div className="min-w-0">
                <p className="truncate font-semibold">{user?.name}</p>
                <p className="truncate text-xs text-muted">{form.headline || 'Add a headline'}</p>
                <p className="mt-1 truncate text-[11px] text-faint">
                  {[form.degree, form.graduationYear, form.location].filter(Boolean).join(' · ') || 'Add your education'}
                </p>
              </div>
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex items-baseline justify-between">
              <p className="label !mb-0">Profile completeness</p>
              <span className="font-mono text-lg font-bold" style={{ color: completeness >= 70 ? 'rgb(var(--success))' : 'rgb(var(--warning))' }}>
                {completeness}%
              </span>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-[rgb(var(--line)/0.1)]">
              <div
                className="h-full rounded-full transition-all duration-700"
                style={{
                  width: `${completeness}%`,
                  background: completeness >= 70 ? 'rgb(var(--success))' : 'rgb(var(--warning))'
                }}
              />
            </div>
            <p className="mt-3 text-xs leading-relaxed text-muted">
              Completeness is 15% of your placement readiness score, and missing fields exclude you from
              filtered searches.
            </p>
            {completeness < 100 && (
              <ul className="mt-3 space-y-1.5">
                {FIELDS.filter((field) => !String(form[field] ?? '').trim()).map((field) => (
                  <li key={field} className="flex items-center gap-2 text-[11px] text-faint">
                    <Icon name="plus" className="h-3 w-3" /> Add your {field.replace(/([A-Z])/g, ' $1').toLowerCase()}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-5">
            <p className="label">Account</p>
            <div className="mt-2 space-y-2 text-xs">
              <p className="flex items-center gap-2 text-muted">
                <Icon name="mail" className="h-3.5 w-3.5 text-faint" /> {user?.email}
              </p>
              <Badge tone="badge-success">Student account</Badge>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
