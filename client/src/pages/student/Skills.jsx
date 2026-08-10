import { useEffect, useMemo, useState } from 'react';
import { Icon } from '../../components/Icons.jsx';
import {
  Card, PageHeader, SkillMeter, Slider, Badge, Modal, Spinner, Tabs, EmptyState, LoadingBlock, Section
} from '../../components/ui.jsx';
import { api } from '../../lib/api.js';
import { useCatalog } from '../../lib/catalog.jsx';
import { useToast } from '../../lib/toast.jsx';
import { CONFIDENCE_COPY, scoreColor, scoreLabel, formatDate } from '../../lib/format.js';

export default function StudentSkills() {
  const catalog = useCatalog();
  const toast = useToast();

  const [skills, setSkills] = useState(null);
  const [levels, setLevels] = useState({});
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState('scores');
  const [expanded, setExpanded] = useState(null);

  const load = async () => {
    const [overview, assessments] = await Promise.all([
      api.get('/student/overview'),
      api.get('/student/assessments')
    ]);
    setSkills(overview.skills);
    setLevels(Object.fromEntries(assessments.map((a) => [a.skillSlug, a.level])));
  };

  useEffect(() => { load().catch((err) => toast.error(err.message)); }, []);

  const save = async () => {
    setSaving(true);
    try {
      const payload = Object.entries(levels)
        .filter(([, level]) => level > 0)
        .map(([skillSlug, level]) => ({ skillSlug, level }));
      const { skills: next } = await api.put('/student/assessments', { assessments: payload });
      setSkills(next);
      toast.success('Self-assessment saved — your scores were recomputed');
      setTab('scores');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const ratedCount = useMemo(() => Object.values(levels).filter((v) => v > 0).length, [levels]);

  if (!skills) return <LoadingBlock label="Loading your skills" />;

  const detail = expanded ? skills.find((s) => s.slug === expanded) : null;

  return (
    <>
      <PageHeader
        title="My Skills"
        subtitle="Every skill is scored out of 10. Your self-rating is one input — evidence decides the rest."
        icon="spark"
      >
        {tab === 'assess' && (
          <button onClick={save} className="btn-primary btn-sm" disabled={saving}>
            {saving ? <Spinner className="h-3.5 w-3.5" /> : <Icon name="check" className="h-3.5 w-3.5" />}
            Save {ratedCount} rating{ratedCount === 1 ? '' : 's'}
          </button>
        )}
      </PageHeader>

      <Tabs
        className="mb-5 w-fit"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'scores', label: 'Scored skills', icon: 'target', count: skills.length },
          { value: 'assess', label: 'Rate my knowledge', icon: 'sliders', count: ratedCount }
        ]}
      />

      {tab === 'scores' ? (
        skills.length === 0 ? (
          <EmptyState
            icon="spark"
            title="No skills scored yet"
            body="Rate your subject knowledge and add a certificate, project or coding profile — scores appear as soon as there is something to score."
            action={<button className="btn-primary" onClick={() => setTab('assess')}>Rate my knowledge</button>}
          />
        ) : (
          <div className="stagger grid gap-4 lg:grid-cols-2">
            {skills.map((skill) => (
              <ScoreCard key={skill.slug} skill={skill} onOpen={() => setExpanded(skill.slug)} />
            ))}
          </div>
        )
      ) : (
        <AssessmentEditor catalog={catalog} levels={levels} setLevels={setLevels} />
      )}

      <Modal
        open={Boolean(detail)}
        onClose={() => setExpanded(null)}
        title={detail?.name}
        subtitle={detail ? `${detail.score}/10 · ${scoreLabel(detail.score)} · ${CONFIDENCE_COPY[detail.confidence].label}` : ''}
        size="lg"
      >
        {detail && <SkillDetail skill={detail} />}
      </Modal>
    </>
  );
}

function ScoreCard({ skill, onOpen }) {
  const confidence = CONFIDENCE_COPY[skill.confidence];
  return (
    <Card hover className="cursor-pointer p-5" onClick={onOpen} role="button" tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && onOpen()}>
      <div className="mb-3.5 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-semibold">{skill.name}</p>
          <p className="mt-0.5 text-xs text-muted">{scoreLabel(skill.score)}</p>
        </div>
        <Badge tone={confidence.tone} title={confidence.hint}>{confidence.label}</Badge>
      </div>

      <SkillMeter name="" score={skill.score} accent={skill.accent} />

      <div className="mt-4 grid grid-cols-4 gap-2 text-center">
        <Component label="Platform" value={skill.components.platform} />
        <Component label="Projects" value={skill.components.projects} />
        <Component label="Certs" value={skill.components.certificates} />
        <Component label="Self" value={skill.components.self} />
      </div>

      <p className="mt-3.5 flex items-center gap-1.5 text-xs text-brand">
        <Icon name="info" className="h-3.5 w-3.5" />
        {skill.evidenceCount} piece{skill.evidenceCount === 1 ? '' : 's'} of evidence
      </p>
    </Card>
  );
}

function Component({ label, value }) {
  const inactive = value === null;
  return (
    <div className={`rounded-lg border border-[rgb(var(--line)/0.1)] px-1.5 py-2 ${inactive ? 'opacity-40' : ''}`}>
      <p className="text-[10px] font-semibold uppercase tracking-wide text-faint">{label}</p>
      <p className="mt-0.5 font-mono text-sm font-bold tabular-nums"
        style={{ color: inactive ? 'rgb(var(--faint))' : scoreColor(value) }}>
        {inactive ? 'n/a' : value.toFixed(1)}
      </p>
    </div>
  );
}

function SkillDetail({ skill }) {
  const weights = skill.weights || {};
  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-[rgb(var(--line)/0.1)] bg-[rgb(var(--line)/0.04)] p-4">
        <p className="text-xs leading-relaxed text-muted">{CONFIDENCE_COPY[skill.confidence].hint}</p>
      </div>

      <Section title="How this score is composed">
        <div className="space-y-3">
          {[
            { key: 'platform', label: 'Coding platforms', value: skill.components.platform },
            { key: 'projects', label: 'Projects', value: skill.components.projects },
            { key: 'certificates', label: 'Certificates', value: skill.components.certificates },
            { key: 'self', label: 'Self-assessment', value: skill.components.self }
          ].map((row) => (
            <div key={row.key} className={row.value === null ? 'opacity-45' : ''}>
              <div className="mb-1 flex items-baseline justify-between text-xs">
                <span className="font-medium">
                  {row.label}
                  {weights[row.key] != null && (
                    <span className="ml-1.5 text-faint">weight {Math.round(weights[row.key] * 100)}%</span>
                  )}
                </span>
                <span className="font-mono font-bold">{row.value === null ? 'not applicable' : `${row.value}/10`}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-[rgb(var(--line)/0.1)]">
                <div className="h-full rounded-full transition-all duration-700"
                  style={{ width: `${((row.value || 0) / 10) * 100}%`, background: scoreColor(row.value || 0) }} />
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Evidence trail" subtitle="What the engine actually counted.">
        {skill.evidence?.length ? (
          <ul className="space-y-2">
            {skill.evidence.map((item, index) => (
              <li key={index} className="flex items-start gap-3 rounded-xl border border-[rgb(var(--line)/0.1)] px-3.5 py-3">
                <Icon
                  name={item.type === 'platform' ? 'code' : item.type === 'project' ? 'folder' : 'certificate'}
                  className="mt-0.5 h-4 w-4 shrink-0 text-brand"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{item.label}</p>
                  <p className="truncate text-xs text-muted">{item.detail}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-mono text-xs font-bold text-brand">+{item.weight}</p>
                  {item.date && <p className="text-[10px] text-faint">{formatDate(item.date, { month: 'short', year: 'numeric' })}</p>}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl border border-dashed border-[rgb(var(--line)/0.18)] px-4 py-6 text-center text-sm text-faint">
            No external evidence yet — this score is capped at 4/10.
          </p>
        )}
      </Section>
    </div>
  );
}

function AssessmentEditor({ catalog, levels, setLevels }) {
  const [query, setQuery] = useState('');

  const groups = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return catalog.byCategory
      .map((category) => ({
        ...category,
        skills: category.skills.filter((skill) => !needle || skill.name.toLowerCase().includes(needle))
      }))
      .filter((category) => category.skills.length > 0);
  }, [catalog.byCategory, query]);

  return (
    <div className="space-y-5">
      <Card className="flex items-start gap-3 border-brand/20 bg-brand/[0.07] p-4">
        <Icon name="info" className="mt-0.5 h-[18px] w-[18px] shrink-0 text-brand" />
        <p className="text-xs leading-relaxed text-muted">
          Rate how well you know each subject. This is one of four inputs — a high self-rating with no
          certificate, project or platform activity behind it stays capped at <strong className="text-ink">4/10</strong>{' '}
          and is shown to recruiters as self-reported.
        </p>
      </Card>

      <div className="relative">
        <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
        <input
          className="input pl-10"
          placeholder="Find a skill…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>

      {groups.length === 0 ? (
        <p className="py-10 text-center text-sm text-faint">No skills match "{query}".</p>
      ) : (
        groups.map((category) => (
          <Section key={category.key} title={category.label}>
            <Card className="divide-y divide-[rgb(var(--line)/0.08)]">
              {category.skills.map((skill) => {
                const level = levels[skill.slug] || 0;
                return (
                  <div key={skill.slug} className="grid items-center gap-4 px-5 py-3.5 sm:grid-cols-[13rem_1fr]">
                    <div className="flex items-center gap-2.5">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: skill.accent }} />
                      <span className={`text-sm ${level > 0 ? 'font-semibold' : 'text-muted'}`}>{skill.name}</span>
                    </div>
                    <Slider
                      value={level}
                      label={`${skill.name} knowledge level`}
                      onChange={(value) => setLevels((prev) => ({ ...prev, [skill.slug]: value }))}
                      accent={level > 0 ? skill.accent : 'rgb(var(--line) / 0.3)'}
                    />
                  </div>
                );
              })}
            </Card>
          </Section>
        ))
      )}
    </div>
  );
}
