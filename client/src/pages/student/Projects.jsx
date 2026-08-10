import { useEffect, useState } from 'react';
import { Icon } from '../../components/Icons.jsx';
import {
  Card, PageHeader, Modal, Field, Input, Textarea, Spinner,
  EmptyState, LoadingBlock, ConfirmDialog
} from '../../components/ui.jsx';
import { api } from '../../lib/api.js';
import { useCatalog } from '../../lib/catalog.jsx';
import { useToast } from '../../lib/toast.jsx';

const emptyForm = () => ({
  name: '', description: '', role: '', stack: '', highlights: '', repo: '', demo: '', teamSize: 1
});

export default function StudentProjects() {
  const toast = useToast();
  const [items, setItems] = useState(null);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const load = () => api.get('/projects').then(setItems).catch((err) => toast.error(err.message));
  useEffect(() => { load(); }, []);

  const remove = async () => {
    await api.del(`/projects/${deleting._id}`);
    toast.success('Project removed — scores recomputed');
    load();
  };

  if (!items) return <LoadingBlock label="Loading projects" />;

  return (
    <>
      <PageHeader
        title="Projects"
        subtitle="Shipped work is the heaviest evidence for applied skills like React, Node and Machine Learning."
        icon="folder"
      >
        <button className="btn-primary btn-sm" onClick={() => { setEditing(null); setOpen(true); }}>
          <Icon name="plus" className="h-3.5 w-3.5" /> Add project
        </button>
      </PageHeader>

      {items.length === 0 ? (
        <EmptyState
          icon="folder"
          title="No projects yet"
          body="Add a project with its tech stack. A repo link, a live demo and a real description each add measurable weight to the skills it proves."
          action={<button className="btn-primary" onClick={() => setOpen(true)}>Add your first project</button>}
        />
      ) : (
        <div className="stagger grid gap-4 md:grid-cols-2">
          {items.map((item) => (
            <ProjectCard
              key={item._id}
              item={item}
              onEdit={() => { setEditing(item); setOpen(true); }}
              onDelete={() => setDeleting(item)}
            />
          ))}
        </div>
      )}

      <ProjectDialog
        open={open}
        editing={editing}
        onClose={() => { setOpen(false); setEditing(null); }}
        onSaved={() => { setOpen(false); setEditing(null); load(); }}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={remove}
        title="Delete this project?"
        body={`"${deleting?.name}" will be removed and the skills it evidenced will be recalculated.`}
      />
    </>
  );
}

function ProjectCard({ item, onEdit, onDelete }) {
  const catalog = useCatalog();
  const strength = [item.repo && 'repo', item.demo && 'live demo'].filter(Boolean);

  return (
    <Card hover className="flex flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-semibold leading-snug">{item.name}</h3>
          {item.role && <p className="mt-0.5 text-xs text-muted">{item.role}</p>}
        </div>
        <div className="flex shrink-0 gap-1">
          <button onClick={onEdit} className="btn-ghost btn-sm !px-2" aria-label="Edit project">
            <Icon name="edit" className="h-3.5 w-3.5" />
          </button>
          <button onClick={onDelete} className="btn-ghost btn-sm !px-2 hover:!text-danger" aria-label="Delete project">
            <Icon name="trash" className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {item.description && (
        <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-muted">{item.description}</p>
      )}

      {item.highlights?.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {item.highlights.map((highlight) => (
            <li key={highlight} className="flex items-start gap-2 text-xs text-muted">
              <Icon name="check" className="mt-0.5 h-3 w-3 shrink-0 text-success" strokeWidth={2.6} />
              {highlight}
            </li>
          ))}
        </ul>
      )}

      {item.stack?.length > 0 && (
        <div className="mt-3.5 flex flex-wrap gap-1.5">
          {item.stack.map((tech) => (
            <span key={tech} className="rounded-full border border-[rgb(var(--line)/0.12)] px-2 py-0.5 text-[10px] font-medium text-muted">
              {tech}
            </span>
          ))}
        </div>
      )}

      {item.detectedSkills?.length > 0 && (
        <p className="mt-3 text-[11px] text-faint">
          Feeds:{' '}
          {item.detectedSkills.map((slug, index) => {
            const skill = catalog.skillBySlug?.get(slug);
            return (
              <span key={slug} style={{ color: skill?.accent }} className="font-semibold">
                {skill?.name || slug}{index < item.detectedSkills.length - 1 ? ', ' : ''}
              </span>
            );
          })}
        </p>
      )}

      <div className="mt-auto flex items-center gap-1.5 pt-4">
        {item.repo && (
          <a href={item.repo} target="_blank" rel="noreferrer" className="btn-ghost btn-sm">
            <Icon name="code" className="h-3.5 w-3.5" /> Repo
          </a>
        )}
        {item.demo && (
          <a href={item.demo} target="_blank" rel="noreferrer" className="btn-ghost btn-sm">
            <Icon name="external" className="h-3.5 w-3.5" /> Demo
          </a>
        )}
        {strength.length < 2 && (
          <span className="ml-auto text-[11px] text-faint">
            {strength.length === 0 ? 'Add a repo link to score higher' : 'Add a demo to score higher'}
          </span>
        )}
      </div>
    </Card>
  );
}

function ProjectDialog({ open, editing, onClose, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(emptyForm());
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(editing
      ? {
          name: editing.name, description: editing.description || '', role: editing.role || '',
          stack: (editing.stack || []).join(', '), highlights: (editing.highlights || []).join('\n'),
          repo: editing.repo || '', demo: editing.demo || '', teamSize: editing.teamSize || 1
        }
      : emptyForm());
  }, [open, editing]);

  const set = (key) => (event) => setForm({ ...form, [key]: event.target.value });

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      const payload = {
        ...form,
        stack: form.stack.split(',').map((s) => s.trim()).filter(Boolean),
        highlights: form.highlights.split('\n').map((s) => s.trim()).filter(Boolean),
        teamSize: Number(form.teamSize) || 1
      };
      if (editing) {
        await api.put(`/projects/${editing._id}`, payload);
        toast.success('Project updated');
      } else {
        await api.post('/projects', payload);
        toast.success('Project added — your skill scores were recomputed');
      }
      onSaved();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit project' : 'Add project'}
      subtitle="The tech stack is what maps this project to your skill scores."
      size="lg"
      footer={
        <>
          <button className="btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button className="btn-primary" onClick={submit} disabled={busy || !form.name.trim()}>
            {busy ? <Spinner className="h-4 w-4" /> : <Icon name="check" className="h-4 w-4" />}
            {editing ? 'Save changes' : 'Add project'}
          </button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="Project name">
          <Input required autoFocus placeholder="Reva — Campus marketplace" value={form.name} onChange={set('name')} />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Your role" hint="Lead or solo roles score slightly higher">
            <Input placeholder="Lead developer" value={form.role} onChange={set('role')} />
          </Field>
          <Field label="Team size">
            <Input type="number" min="1" value={form.teamSize} onChange={set('teamSize')} />
          </Field>
        </div>

        <Field label="Tech stack" hint="Comma separated — e.g. React, Node.js, MongoDB, Tailwind">
          <Input placeholder="React, Node.js, MongoDB" value={form.stack} onChange={set('stack')} />
        </Field>

        <Field label="Description" hint="Detail matters: a real explanation of what you built scores higher than one line">
          <Textarea rows={4} placeholder="What does it do, who uses it, and what was hard about it?"
            value={form.description} onChange={set('description')} />
        </Field>

        <Field label="Highlights" hint="One per line — measurable outcomes work best">
          <Textarea rows={3} placeholder={'1,800 monthly active students\nSub-200ms p95 API latency'}
            value={form.highlights} onChange={set('highlights')} />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Repository URL">
            <Input type="url" placeholder="https://github.com/…" value={form.repo} onChange={set('repo')} />
          </Field>
          <Field label="Live demo URL">
            <Input type="url" placeholder="https://…" value={form.demo} onChange={set('demo')} />
          </Field>
        </div>
      </form>
    </Modal>
  );
}
