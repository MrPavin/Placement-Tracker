import { useEffect, useRef, useState } from 'react';
import { Icon } from '../../components/Icons.jsx';
import {
  Card, PageHeader, Modal, Field, Input, Textarea, Select, Badge, Spinner,
  EmptyState, LoadingBlock, ConfirmDialog
} from '../../components/ui.jsx';
import { api } from '../../lib/api.js';
import { useCatalog } from '../../lib/catalog.jsx';
import { useToast } from '../../lib/toast.jsx';
import { formatDate } from '../../lib/format.js';

const CATEGORY_COPY = {
  winner: { label: 'Winner', tone: 'badge-success', icon: 'award' },
  certification: { label: 'Certification', tone: 'badge-brand', icon: 'certificate' },
  participation: { label: 'Participation', tone: 'badge-neutral', icon: 'book' }
};

const TIER_COPY = {
  1: 'Tier 1 · industry recognised',
  2: 'Tier 2 · established provider',
  3: 'Tier 3 · general'
};

const emptyForm = () => ({
  title: '', issuer: '', description: '', category: 'certification', position: 1,
  tier: 2, skills: [], issueDate: new Date().toISOString().slice(0, 10), credentialUrl: '', credentialId: ''
});

export default function StudentCertificates() {
  const toast = useToast();
  const [items, setItems] = useState(null);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const load = () => api.get('/certificates').then(setItems).catch((err) => toast.error(err.message));
  useEffect(() => { load(); }, []);

  const remove = async () => {
    await api.del(`/certificates/${deleting._id}`);
    toast.success('Certificate removed — scores recomputed');
    load();
  };

  if (!items) return <LoadingBlock label="Loading certificates" />;

  return (
    <>
      <PageHeader
        title="Certificates"
        subtitle="Upload certifications, contest wins and participation records. Each one is classified into the skills it proves."
        icon="certificate"
      >
        <button className="btn-primary btn-sm" onClick={() => { setEditing(null); setOpen(true); }}>
          <Icon name="upload" className="h-3.5 w-3.5" /> Add certificate
        </button>
      </PageHeader>

      {items.length === 0 ? (
        <EmptyState
          icon="certificate"
          title="No certificates yet"
          body="Add your first certificate — the title and issuer alone are enough for the analyzer to work out the category, tier and skills."
          action={<button className="btn-primary" onClick={() => setOpen(true)}>Add your first certificate</button>}
        />
      ) : (
        <div className="stagger grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => (
            <CertificateCard
              key={item._id}
              item={item}
              onEdit={() => { setEditing(item); setOpen(true); }}
              onDelete={() => setDeleting(item)}
            />
          ))}
        </div>
      )}

      <CertificateDialog
        open={open}
        editing={editing}
        onClose={() => { setOpen(false); setEditing(null); }}
        onSaved={() => { setOpen(false); setEditing(null); load(); }}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={remove}
        title="Delete this certificate?"
        body={`"${deleting?.title}" will be removed and every skill score it contributed to will be recalculated.`}
      />
    </>
  );
}

function CertificateCard({ item, onEdit, onDelete }) {
  const catalog = useCatalog();
  const category = CATEGORY_COPY[item.category] || CATEGORY_COPY.certification;

  return (
    <Card hover className="flex flex-col p-5">
      <div className="mb-3 flex items-start justify-between gap-3">
        <Badge tone={category.tone}>
          <Icon name={category.icon} className="h-3 w-3" />
          {category.label}
          {item.category === 'winner' && item.position ? ` · ${['1st', '2nd', '3rd'][item.position - 1]}` : ''}
        </Badge>
        {item.verified && (
          <Badge tone="badge-success" title="Has a credential link or an uploaded file">
            <Icon name="shield" className="h-3 w-3" /> Verified
          </Badge>
        )}
      </div>

      <h3 className="text-sm font-semibold leading-snug">{item.title}</h3>
      <p className="mt-1 text-xs text-muted">{item.issuer || 'Unknown issuer'}</p>
      <p className="mt-0.5 text-[11px] text-faint">{TIER_COPY[item.tier]} · {formatDate(item.issueDate)}</p>

      {item.skills?.length > 0 && (
        <div className="mt-3.5 flex flex-wrap gap-1.5">
          {item.skills.map((slug) => {
            const skill = catalog.skillBySlug?.get(slug);
            return (
              <span
                key={slug}
                className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                style={{
                  color: skill?.accent || 'rgb(var(--muted))',
                  background: `color-mix(in srgb, ${skill?.accent || '#94a3b8'} 15%, transparent)`
                }}
              >
                {skill?.name || slug}
              </span>
            );
          })}
        </div>
      )}

      <div className="mt-auto flex items-center gap-1.5 pt-4">
        {item.filePath && (
          <a href={item.filePath} target="_blank" rel="noreferrer" className="btn-ghost btn-sm">
            <Icon name="external" className="h-3.5 w-3.5" /> File
          </a>
        )}
        {item.credentialUrl && (
          <a href={item.credentialUrl} target="_blank" rel="noreferrer" className="btn-ghost btn-sm">
            <Icon name="link" className="h-3.5 w-3.5" /> Credential
          </a>
        )}
        <div className="ml-auto flex gap-1">
          <button onClick={onEdit} className="btn-ghost btn-sm !px-2" aria-label="Edit certificate">
            <Icon name="edit" className="h-3.5 w-3.5" />
          </button>
          <button onClick={onDelete} className="btn-ghost btn-sm !px-2 hover:!text-danger" aria-label="Delete certificate">
            <Icon name="trash" className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </Card>
  );
}

function CertificateDialog({ open, editing, onClose, onSaved }) {
  const catalog = useCatalog();
  const toast = useToast();
  const fileRef = useRef(null);

  const [form, setForm] = useState(emptyForm());
  const [file, setFile] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [analysis, setAnalysis] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFile(null);
    setAnalysis(null);
    setForm(editing
      ? {
          title: editing.title, issuer: editing.issuer || '', description: editing.description || '',
          category: editing.category, position: editing.position || 1, tier: editing.tier || 2,
          skills: editing.skills || [], issueDate: (editing.issueDate || '').slice(0, 10),
          credentialUrl: editing.credentialUrl || '', credentialId: editing.credentialId || ''
        }
      : emptyForm());
  }, [open, editing]);

  // Ask the server what it makes of the title/issuer, debounced while typing.
  useEffect(() => {
    if (!open || editing || form.title.trim().length < 4) { setAnalysis(null); return undefined; }
    const timer = setTimeout(() => {
      api.post('/certificates/analyze', { title: form.title, issuer: form.issuer, description: form.description })
        .then((result) => {
          setAnalysis(result);
          setForm((prev) => ({
            ...prev,
            category: result.category,
            position: result.position || prev.position,
            tier: result.tier,
            skills: prev.skills.length ? prev.skills : result.skills
          }));
        })
        .catch(() => {});
    }, 550);
    return () => clearTimeout(timer);
  }, [open, editing, form.title, form.issuer, form.description]);

  const toggleSkill = (slug) => setForm((prev) => ({
    ...prev,
    skills: prev.skills.includes(slug) ? prev.skills.filter((s) => s !== slug) : [...prev.skills, slug]
  }));

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      if (editing) {
        await api.put(`/certificates/${editing._id}`, form);
        toast.success('Certificate updated');
      } else {
        const data = new FormData();
        Object.entries(form).forEach(([key, value]) => {
          data.append(key, key === 'skills' ? JSON.stringify(value) : value ?? '');
        });
        if (file) data.append('file', file);
        await api.form('/certificates', data);
        toast.success('Certificate added — your skill scores were recomputed');
      }
      onSaved();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const onDrop = (event) => {
    event.preventDefault();
    setDragging(false);
    const dropped = event.dataTransfer.files?.[0];
    if (dropped) setFile(dropped);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit certificate' : 'Add certificate'}
      subtitle="Title and issuer are enough — everything else is suggested for you."
      size="lg"
      footer={
        <>
          <button className="btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button className="btn-primary" onClick={submit} disabled={busy || !form.title.trim()}>
            {busy ? <Spinner className="h-4 w-4" /> : <Icon name="check" className="h-4 w-4" />}
            {editing ? 'Save changes' : 'Add certificate'}
          </button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-5">
        <Field label="Certificate title" hint="e.g. Oracle Certified Professional: Java SE 17 Developer">
          <Input
            required autoFocus placeholder="What is the certificate called?"
            value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Issuer">
            <Input placeholder="Oracle, Coursera, NPTEL…" value={form.issuer}
              onChange={(e) => setForm({ ...form, issuer: e.target.value })} />
          </Field>
          <Field label="Issue date">
            <Input type="date" value={form.issueDate}
              onChange={(e) => setForm({ ...form, issueDate: e.target.value })} />
          </Field>
        </div>

        {analysis && (
          <div className="flex items-start gap-3 rounded-xl border border-brand/25 bg-brand/[0.08] p-3.5">
            <Icon name="spark" className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
            <div className="min-w-0 text-xs leading-relaxed text-muted">
              <p className="font-semibold text-ink">Analyzer suggestion</p>
              <p className="mt-1">
                Classified as <strong className="text-ink">{CATEGORY_COPY[analysis.category].label}</strong>,{' '}
                <strong className="text-ink">tier {analysis.tier}</strong>
                {analysis.matchedOn?.length > 0 && <> — matched on "{analysis.matchedOn.slice(0, 3).join('", "')}"</>}.
                {analysis.skills.length === 0 && ' No skills detected, so please tag them below.'}
              </p>
            </div>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Category">
            <Select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              options={[
                { value: 'certification', label: 'Certification' },
                { value: 'winner', label: 'Contest win' },
                { value: 'participation', label: 'Participation' }
              ]}
            />
          </Field>
          {form.category === 'winner' ? (
            <Field label="Position">
              <Select
                value={form.position}
                onChange={(e) => setForm({ ...form, position: Number(e.target.value) })}
                options={[
                  { value: 1, label: '1st place' },
                  { value: 2, label: '2nd place' },
                  { value: 3, label: '3rd place' }
                ]}
              />
            </Field>
          ) : (
            <Field label="Tier" hint="Higher tiers score more">
              <Select
                value={form.tier}
                onChange={(e) => setForm({ ...form, tier: Number(e.target.value) })}
                options={[
                  { value: 1, label: 'Tier 1 — industry recognised' },
                  { value: 2, label: 'Tier 2 — established provider' },
                  { value: 3, label: 'Tier 3 — general' }
                ]}
              />
            </Field>
          )}
          <Field label="Credential ID">
            <Input placeholder="Optional" value={form.credentialId}
              onChange={(e) => setForm({ ...form, credentialId: e.target.value })} />
          </Field>
        </div>

        <Field label="Credential URL" hint="A verifiable link is weighted 15% higher and earns a verified badge">
          <Input type="url" placeholder="https://…" value={form.credentialUrl}
            onChange={(e) => setForm({ ...form, credentialUrl: e.target.value })} />
        </Field>

        <Field label="Skills this proves" hint="Tap to toggle. The analyzer pre-selects what it detected.">
          <div className="max-h-44 overflow-y-auto rounded-xl border border-[rgb(var(--line)/0.12)] p-2.5">
            <div className="flex flex-wrap gap-1.5">
              {catalog.skills.map((skill) => {
                const active = form.skills.includes(skill.slug);
                return (
                  <button
                    key={skill.slug}
                    type="button"
                    onClick={() => toggleSkill(skill.slug)}
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-all ${
                      active ? 'text-white' : 'border-[rgb(var(--line)/0.15)] text-muted hover:text-ink'
                    }`}
                    style={active ? { background: skill.accent, borderColor: skill.accent } : undefined}
                  >
                    {skill.name}
                  </button>
                );
              })}
            </div>
          </div>
        </Field>

        <Field label="Notes">
          <Textarea rows={2} placeholder="Anything else worth knowing about this certificate"
            value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>

        {!editing && (
          <Field label="Certificate file" hint="PDF, PNG, JPG or WEBP up to 8 MB — optional">
            <div
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              onClick={() => fileRef.current?.click()}
              className={`cursor-pointer rounded-xl border-2 border-dashed px-4 py-7 text-center transition-colors ${
                dragging ? 'border-brand bg-brand/10' : 'border-[rgb(var(--line)/0.18)] hover:border-brand/50'
              }`}
            >
              <input
                ref={fileRef} type="file" className="hidden"
                accept=".pdf,.png,.jpg,.jpeg,.webp"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
              {file ? (
                <div className="flex items-center justify-center gap-2 text-sm">
                  <Icon name="check-circle" className="h-4 w-4 text-success" />
                  <span className="font-medium">{file.name}</span>
                  <span className="text-faint">({Math.round(file.size / 1024)} KB)</span>
                </div>
              ) : (
                <>
                  <Icon name="upload" className="mx-auto h-6 w-6 text-faint" />
                  <p className="mt-2 text-sm text-muted">
                    <span className="font-semibold text-brand">Click to upload</span> or drag a file here
                  </p>
                </>
              )}
            </div>
          </Field>
        )}
      </form>
    </Modal>
  );
}
