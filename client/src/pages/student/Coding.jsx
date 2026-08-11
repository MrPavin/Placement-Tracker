import { useEffect, useState } from 'react';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Icon } from '../../components/Icons.jsx';
import {
  Card, PageHeader, Modal, Field, Input, Select, Badge, Spinner, SkillMeter,
  EmptyState, LoadingBlock, ConfirmDialog, Section
} from '../../components/ui.jsx';
import { ChartTooltip } from './Dashboard.jsx';
import CodingStanding, { LanguageBreakdown, HardestProblems } from '../../components/CodingStanding.jsx';
import { api } from '../../lib/api.js';
import { useCatalog } from '../../lib/catalog.jsx';
import { useToast } from '../../lib/toast.jsx';
import { PLATFORM_COPY, relativeTime, scoreColor } from '../../lib/format.js';

const STAT_FIELDS = [
  { key: 'solved', label: 'Total solved' },
  { key: 'easy', label: 'Easy' },
  { key: 'medium', label: 'Medium' },
  { key: 'hard', label: 'Hard' },
  { key: 'rating', label: 'Contest rating' },
  { key: 'contests', label: 'Contests' },
  { key: 'streak', label: 'Best streak (days)' }
];

const emptyForm = () => ({
  platform: 'leetcode', handle: '', url: '', languages: [],
  stats: { solved: 0, easy: 0, medium: 0, hard: 0, rating: 0, contests: 0, streak: 0 }
});

export default function StudentCoding() {
  const toast = useToast();
  const [profiles, setProfiles] = useState(null);
  const [coding, setCoding] = useState(null);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [syncing, setSyncing] = useState(null);

  const load = () => Promise.all([api.get('/coding'), api.get('/student/overview')])
    .then(([list, overview]) => { setProfiles(list); setCoding(overview.coding); })
    .catch((err) => toast.error(err.message));
  useEffect(() => { load(); }, []);

  const sync = async (profile) => {
    setSyncing(profile._id);
    try {
      const result = await api.post(`/coding/${profile._id}/sync`);
      if (result.sync?.status === 'ok') toast.success(`${PLATFORM_COPY[profile.platform]} stats refreshed`);
      else toast.info(result.sync?.message || 'Live stats are not available for this platform');
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSyncing(null);
    }
  };

  const remove = async () => {
    await api.del(`/coding/${deleting._id}`);
    toast.success('Coding profile removed');
    load();
  };

  if (!profiles) return <LoadingBlock label="Loading coding profiles" />;

  const chartData = profiles.map((profile) => ({
    name: PLATFORM_COPY[profile.platform] || profile.platform,
    strength: profile.strength
  }));

  return (
    <>
      <PageHeader
        title="Coding Profiles"
        subtitle="Link a profile and every solved problem is scored automatically — by difficulty, by language, and against your batch."
        icon="code"
      >
        <button className="btn-primary btn-sm" onClick={() => { setEditing(null); setOpen(true); }}>
          <Icon name="plus" className="h-3.5 w-3.5" /> Link platform
        </button>
      </PageHeader>

      {profiles.length === 0 ? (
        <EmptyState
          icon="code"
          title="No platforms linked"
          body="Link LeetCode, GeeksforGeeks, CodeChef or any other judge. LeetCode and Codeforces stats can be pulled automatically; the rest you enter once."
          action={<button className="btn-primary" onClick={() => setOpen(true)}>Link your first platform</button>}
        />
      ) : (
        <div className="space-y-5">
          <Section
            title="Where you stand"
            subtitle="Your coding score is your position in the batch — the average student scores 5/10."
          >
            <CodingStanding coding={coding} />
          </Section>

          {coding?.languageBreakdown?.length > 0 && (
            <Section
              title="Languages"
              subtitle="Worked out from the languages you actually solved in — you never typed these."
            >
              <LanguageBreakdown breakdown={coding.languageBreakdown} title={null} />
            </Section>
          )}

          <Section title="Practice strength by platform" subtitle="Each platform priced on the same difficulty-weighted scale.">
            <Card className="p-5">
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: -24 }}>
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'rgb(var(--faint))' }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 10]} tick={{ fontSize: 11, fill: 'rgb(var(--faint))' }} axisLine={false} tickLine={false} width={38} />
                    <Tooltip cursor={{ fill: 'rgb(var(--line) / 0.06)' }} content={<ChartTooltip suffix="/10" />} />
                    <Bar dataKey="strength" name="Strength" radius={[6, 6, 0, 0]} maxBarSize={64}>
                      {chartData.map((entry) => (
                        <Cell key={entry.name} fill={scoreColor(entry.strength)} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </Section>

          <div className="stagger grid gap-4 md:grid-cols-2">
            {profiles.map((profile) => (
              <PlatformCard
                key={profile._id}
                profile={profile}
                syncing={syncing === profile._id}
                onSync={() => sync(profile)}
                onEdit={() => { setEditing(profile); setOpen(true); }}
                onDelete={() => setDeleting(profile)}
              />
            ))}
          </div>
        </div>
      )}

      <PlatformDialog
        open={open}
        editing={editing}
        existing={profiles}
        onClose={() => { setOpen(false); setEditing(null); }}
        onSaved={() => { setOpen(false); setEditing(null); load(); }}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={remove}
        title="Unlink this platform?"
        body={`Your ${PLATFORM_COPY[deleting?.platform] || ''} stats will be removed and DSA and language scores recalculated.`}
        confirmLabel="Unlink"
      />
    </>
  );
}

function PlatformCard({ profile, onSync, onEdit, onDelete, syncing }) {
  const catalog = useCatalog();
  const stats = profile.stats || {};

  return (
    <Card hover className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-semibold">{PLATFORM_COPY[profile.platform] || profile.platform}</h3>
          <a
            href={profile.url} target="_blank" rel="noreferrer"
            className="mt-0.5 inline-flex items-center gap-1 text-xs text-brand hover:underline"
          >
            @{profile.handle} <Icon name="external" className="h-3 w-3" />
          </a>
        </div>
        <div className="flex gap-1">
          <button onClick={onSync} disabled={syncing} className="btn-ghost btn-sm !px-2" aria-label="Sync stats" title="Refresh from the platform">
            {syncing ? <Spinner className="h-3.5 w-3.5" /> : <Icon name="refresh" className="h-3.5 w-3.5" />}
          </button>
          <button onClick={onEdit} className="btn-ghost btn-sm !px-2" aria-label="Edit profile">
            <Icon name="edit" className="h-3.5 w-3.5" />
          </button>
          <button onClick={onDelete} className="btn-ghost btn-sm !px-2 hover:!text-danger" aria-label="Unlink profile">
            <Icon name="trash" className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="my-4">
        <SkillMeter name={`Problem points: ${profile.problemPoints ?? 0}`} score={profile.strength} />
      </div>

      <div className="grid grid-cols-4 gap-2 text-center">
        {[
          { label: 'Solved', value: profile.solvedCount || stats.solved || 0 },
          { label: 'Medium', value: stats.medium },
          { label: 'Hard', value: stats.hard },
          { label: 'Rating', value: stats.rating || '—' }
        ].map((cell) => (
          <div key={cell.label} className="rounded-lg border border-[rgb(var(--line)/0.1)] px-1 py-2">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-faint">{cell.label}</p>
            <p className="mt-0.5 font-mono text-sm font-bold tabular-nums">{cell.value}</p>
          </div>
        ))}
      </div>

      {/* Languages the platform reported, with the counts it gave us. */}
      {profile.detectedLanguages?.length > 0 ? (
        <div className="mt-3.5">
          <p className="mb-1.5 flex items-center gap-1.5 text-[11px] text-faint">
            <Icon name="spark" className="h-3 w-3 text-brand" />
            {profile.lastSyncedAt ? 'Detected from the platform' : 'Language split'}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {profile.detectedLanguages.map((language) => (
              <span
                key={language.name}
                className="rounded-full border border-[rgb(var(--line)/0.14)] px-2 py-0.5 text-[10px] font-semibold text-muted"
              >
                {language.name}
                <span className="ml-1 font-mono text-faint">{language.solved}</span>
              </span>
            ))}
          </div>
        </div>
      ) : profile.languages?.length > 0 && (
        <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-faint">Solves in:</span>
          {profile.languages.map((slug) => {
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

      <HardestProblems problems={profile.hardestProblems} />

      <p className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] text-faint">
        {profile.exact && (
          <span className="rounded-full bg-success/15 px-1.5 py-0.5 font-semibold text-success">
            scored problem by problem
          </span>
        )}
        {profile.lastSyncedAt
          ? <>Synced {relativeTime(profile.lastSyncedAt)}</>
          : <>Not synced yet{profile.syncMessage ? ` — ${profile.syncMessage}` : ''}</>}
      </p>
    </Card>
  );
}

function PlatformDialog({ open, editing, existing = [], onClose, onSaved }) {
  const catalog = useCatalog();
  const toast = useToast();
  const [form, setForm] = useState(emptyForm());
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(editing
      ? {
          platform: editing.platform, handle: editing.handle, url: editing.url || '',
          languages: editing.languages || [], stats: { ...emptyForm().stats, ...editing.stats }
        }
      : emptyForm());
  }, [open, editing]);

  const linkedPlatforms = new Set(existing.filter((p) => p._id !== editing?._id).map((p) => p.platform));
  const available = (catalog.platforms || []).filter((p) => !linkedPlatforms.has(p.key));
  const selected = (catalog.platforms || []).find((p) => p.key === form.platform);
  const languageSkills = (catalog.skills || []).filter((skill) => skill.category === 'language');

  const toggleLanguage = (slug) => setForm((prev) => ({
    ...prev,
    languages: prev.languages.includes(slug)
      ? prev.languages.filter((s) => s !== slug)
      : [...prev.languages, slug].slice(0, 6)
  }));

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      if (editing) {
        await api.put(`/coding/${editing._id}`, form);
        toast.success('Coding profile updated');
      } else {
        const created = await api.post('/coding', form);
        toast.success(created.sync?.status === 'ok'
          ? 'Linked and stats pulled from the platform'
          : 'Platform linked — your scores were recomputed');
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
      title={editing ? 'Edit coding profile' : 'Link a coding platform'}
      subtitle="Enter your stats — for LeetCode and Codeforces we try to fetch them for you."
      footer={
        <>
          <button className="btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button className="btn-primary" onClick={submit} disabled={busy || !form.handle.trim()}>
            {busy ? <Spinner className="h-4 w-4" /> : <Icon name="check" className="h-4 w-4" />}
            {editing ? 'Save changes' : 'Link platform'}
          </button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Platform">
            <Select
              value={form.platform}
              disabled={Boolean(editing)}
              onChange={(e) => setForm({ ...form, platform: e.target.value })}
              options={(editing ? catalog.platforms || [] : available).map((p) => ({ value: p.key, label: p.label }))}
            />
          </Field>
          <Field label="Username / handle">
            <Input required placeholder="your_handle" value={form.handle}
              onChange={(e) => setForm({ ...form, handle: e.target.value })} />
          </Field>
        </div>

        {selected && (
          <div className={`flex items-start gap-3 rounded-xl border p-3.5 text-xs leading-relaxed ${
            selected.liveFetch ? 'border-success/25 bg-success/[0.08]' : 'border-[rgb(var(--line)/0.12)] bg-[rgb(var(--line)/0.04)]'
          }`}>
            <Icon name={selected.liveFetch ? 'refresh' : 'info'}
              className={`mt-0.5 h-4 w-4 shrink-0 ${selected.liveFetch ? 'text-success' : 'text-faint'}`} />
            <p className="text-muted">
              {selected.liveFetch
                ? <><strong className="text-ink">{selected.label}</strong> supports automatic stat fetching. Leave the numbers at zero and we will pull them.</>
                : <><strong className="text-ink">{selected.label}</strong> has no public API, so enter your numbers manually. They are used exactly as typed.</>}
            </p>
          </div>
        )}

        <Field label="Languages you solve in" hint="This is how platform activity is attributed to a language score">
          <div className="flex flex-wrap gap-1.5">
            {languageSkills.map((skill) => {
              const active = form.languages.includes(skill.slug);
              return (
                <button
                  key={skill.slug} type="button" onClick={() => toggleLanguage(skill.slug)}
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
        </Field>

        <div>
          <p className="label">Your stats</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {STAT_FIELDS.map((field) => (
              <Field key={field.key} label={field.label}>
                <Input
                  type="number" min="0"
                  value={form.stats[field.key]}
                  onChange={(e) => setForm({
                    ...form,
                    stats: { ...form.stats, [field.key]: Number(e.target.value) || 0 }
                  })}
                />
              </Field>
            ))}
          </div>
        </div>
      </form>
    </Modal>
  );
}
