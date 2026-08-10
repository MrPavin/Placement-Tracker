import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Icon } from '../../components/Icons.jsx';
import {
  Card, PageHeader, Avatar, Badge, Field, Input, Select, Slider, Modal,
  EmptyState, Spinner, SkillMeter, Tabs
} from '../../components/ui.jsx';
import { api } from '../../lib/api.js';
import { useCatalog } from '../../lib/catalog.jsx';
import { useToast } from '../../lib/toast.jsx';
import { AVAILABILITY_COPY, CONFIDENCE_COPY, scoreColor, scoreLabel, STAGE_COPY } from '../../lib/format.js';

const SORTS = [
  { value: 'score', label: 'Skill score (high to low)' },
  { value: 'readiness', label: 'Placement readiness' },
  { value: 'coding', label: 'Coding strength' },
  { value: 'evidence', label: 'Most evidence' },
  { value: 'graduation', label: 'Graduating soonest' },
  { value: 'name', label: 'Name (A-Z)' }
];

const defaultFilters = () => ({
  min: 0, availability: 'any', graduationYear: '', location: '', institution: '', confidence: '', sort: 'score', q: ''
});

export default function RecruiterSearch() {
  const catalog = useCatalog();
  const toast = useToast();
  const [params, setParams] = useSearchParams();

  const [mode, setMode] = useState(params.get('role') ? 'role' : 'skill');
  const [skill, setSkill] = useState(params.get('skill') || 'java');
  const [role, setRole] = useState(params.get('role') || 'java-backend');
  const [filters, setFilters] = useState(defaultFilters());
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [compare, setCompare] = useState([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  const run = useCallback(async () => {
    setLoading(true);
    try {
      const query = new URLSearchParams();
      if (mode === 'skill') query.set('skill', skill);
      else query.set('role', role);
      if (filters.min) query.set('min', filters.min);
      if (filters.availability && filters.availability !== 'any') query.set('availability', filters.availability);
      if (filters.graduationYear) query.set('graduationYear', filters.graduationYear);
      if (filters.location) query.set('location', filters.location);
      if (filters.institution) query.set('institution', filters.institution);
      if (filters.confidence) query.set('confidence', filters.confidence);
      if (filters.q) query.set('q', filters.q);
      query.set('sort', filters.sort);

      setParams(mode === 'skill' ? { skill } : { role }, { replace: true });
      setResult(await api.get(`/recruiter/search?${query}`));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [mode, skill, role, filters, setParams, toast]);

  useEffect(() => {
    const timer = setTimeout(run, 250);
    return () => clearTimeout(timer);
  }, [run]);

  const toggleShortlist = async (candidate) => {
    const next = !candidate.pipeline.shortlisted;
    try {
      await api.post(`/recruiter/candidates/${candidate.id}/shortlist`, { shortlisted: next });
      toast.success(next ? `${candidate.name} shortlisted` : `${candidate.name} removed from shortlist`);
      setResult((prev) => ({
        ...prev,
        candidates: prev.candidates.map((item) => item.id === candidate.id
          ? { ...item, pipeline: { ...item.pipeline, shortlisted: next, stage: next ? 'shortlisted' : 'new' } }
          : item)
      }));
    } catch (err) {
      toast.error(err.message);
    }
  };

  const toggleCompare = (id) => setCompare((prev) => (
    prev.includes(id) ? prev.filter((item) => item !== id) : prev.length < 4 ? [...prev, id] : prev
  ));

  const activeFilterCount = useMemo(() => {
    const base = defaultFilters();
    return Object.keys(base).filter((key) => String(filters[key]) !== String(base[key])).length;
  }, [filters]);

  const selectedSkill = catalog.skillBySlug?.get(skill);

  return (
    <>
      <PageHeader
        title="Talent Search"
        subtitle="Pick a category and every student is ranked by their score in it, highest first."
        icon="search"
      >
        {compare.length >= 2 && (
          <button className="btn-soft btn-sm" onClick={() => setCompareOpen(true)}>
            <Icon name="compare" className="h-3.5 w-3.5" /> Compare {compare.length}
          </button>
        )}
        <button
          className={`btn-sm ${activeFilterCount ? 'btn-soft' : 'btn-ghost'}`}
          onClick={() => setShowFilters((value) => !value)}
        >
          <Icon name="filter" className="h-3.5 w-3.5" />
          Filters{activeFilterCount ? ` · ${activeFilterCount}` : ''}
        </button>
      </PageHeader>

      {/* Category selector */}
      <Card className="mb-5 p-5">
        <Tabs
          className="mb-4 w-fit"
          value={mode}
          onChange={setMode}
          tabs={[
            { value: 'skill', label: 'By skill', icon: 'spark' },
            { value: 'role', label: 'By role profile', icon: 'briefcase' }
          ]}
        />

        {mode === 'skill' ? (
          <div className="space-y-4">
            {catalog.byCategory?.map((category) => (
              <div key={category.key}>
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-faint">{category.label}</p>
                <div className="flex flex-wrap gap-1.5">
                  {category.skills.map((item) => {
                    const active = skill === item.slug;
                    return (
                      <button
                        key={item.slug}
                        onClick={() => setSkill(item.slug)}
                        className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-all duration-200 ${
                          active ? 'text-white shadow-lg' : 'border-[rgb(var(--line)/0.14)] text-muted hover:border-[rgb(var(--line)/0.3)] hover:text-ink'
                        }`}
                        style={active ? { background: item.accent, borderColor: item.accent, boxShadow: `0 8px 24px -10px ${item.accent}` } : undefined}
                      >
                        {item.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {catalog.roles?.map((preset) => {
              const active = role === preset.key;
              return (
                <button
                  key={preset.key}
                  onClick={() => setRole(preset.key)}
                  className={`rounded-xl border p-3.5 text-left transition-all duration-200 ${
                    active ? 'border-brand/50 bg-brand/10' : 'border-[rgb(var(--line)/0.12)] hover:border-[rgb(var(--line)/0.28)]'
                  }`}
                >
                  <p className="text-sm font-semibold">{preset.label}</p>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
                    {preset.skills.map((s) => `${s.name} ${Math.round(s.weight * 100)}%`).join(' · ')}
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </Card>

      {/* Filters */}
      {showFilters && (
        <Card className="mb-5 animate-fade-up p-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <span className="label">Minimum score</span>
              <Slider value={filters.min} onChange={(value) => setFilters({ ...filters, min: value })} label="Minimum score" />
            </div>
            <Field label="Availability">
              <Select
                value={filters.availability}
                onChange={(e) => setFilters({ ...filters, availability: e.target.value })}
                options={[{ value: 'any', label: 'Any' },
                  ...(catalog.availability || []).map((a) => ({ value: a.key, label: a.label }))]}
              />
            </Field>
            <Field label="Evidence confidence">
              <Select
                value={filters.confidence}
                onChange={(e) => setFilters({ ...filters, confidence: e.target.value })}
                options={[
                  { value: '', label: 'Any' },
                  { value: 'high', label: 'Verified only' },
                  { value: 'medium', label: 'Partial evidence' },
                  { value: 'low', label: 'Self-reported' }
                ]}
              />
            </Field>
            <Field label="Graduation year">
              <Input type="number" placeholder="2026" value={filters.graduationYear}
                onChange={(e) => setFilters({ ...filters, graduationYear: e.target.value })} />
            </Field>
            <Field label="Location">
              <Input placeholder="Bengaluru" value={filters.location}
                onChange={(e) => setFilters({ ...filters, location: e.target.value })} />
            </Field>
            <Field label="Institution">
              <Input placeholder="NIT" value={filters.institution}
                onChange={(e) => setFilters({ ...filters, institution: e.target.value })} />
            </Field>
            <Field label="Keyword">
              <Input placeholder="Name, email, headline…" value={filters.q}
                onChange={(e) => setFilters({ ...filters, q: e.target.value })} />
            </Field>
            <Field label="Sort by">
              <Select value={filters.sort} onChange={(e) => setFilters({ ...filters, sort: e.target.value })} options={SORTS} />
            </Field>
            <div className="flex items-end">
              <button className="btn-ghost w-full" onClick={() => setFilters(defaultFilters())}>
                <Icon name="refresh" className="h-4 w-4" /> Reset filters
              </button>
            </div>
          </div>
        </Card>
      )}

      {/* Result summary */}
      {result && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted">
            <span className="font-bold text-ink">{result.total}</span> of {result.poolSize} students match
            {result.query.skillName && <> for <span className="font-semibold" style={{ color: selectedSkill?.accent }}>{result.query.skillName}</span></>}
            {result.query.roleLabel && <> for <span className="font-semibold text-brand">{result.query.roleLabel}</span></>}
            {filters.min > 0 && <> scoring {filters.min}+</>}
          </p>
          <Distribution buckets={result.distribution} total={result.total} />
        </div>
      )}

      {/* Results */}
      {loading && !result ? (
        <div className="grid place-items-center py-20"><Spinner className="h-7 w-7 text-brand" /></div>
      ) : !result?.candidates.length ? (
        <EmptyState
          icon="search"
          title="No candidates match"
          body="Try lowering the minimum score, clearing a filter, or picking a different category."
          action={<button className="btn-ghost" onClick={() => setFilters(defaultFilters())}>Reset filters</button>}
        />
      ) : (
        <div className={`stagger space-y-3 ${loading ? 'opacity-60 transition-opacity' : ''}`}>
          {result.candidates.map((candidate, index) => (
            <CandidateRow
              key={candidate.id}
              candidate={candidate}
              rank={index + 1}
              mode={mode}
              comparing={compare.includes(candidate.id)}
              onCompare={() => toggleCompare(candidate.id)}
              onShortlist={() => toggleShortlist(candidate)}
            />
          ))}
        </div>
      )}

      <CompareModal open={compareOpen} ids={compare} onClose={() => setCompareOpen(false)} />
    </>
  );
}

function Distribution({ buckets, total }) {
  if (!total) return null;
  return (
    <div className="flex items-end gap-1" title="Score distribution across matches">
      {buckets.map((bucket) => {
        const height = total ? Math.max(3, (bucket.count / total) * 34) : 3;
        return (
          <div key={bucket.label} className="flex flex-col items-center gap-1">
            <div
              className="w-5 rounded-t"
              style={{ height, background: bucket.count ? scoreColor(bucket.min + 0.5) : 'rgb(var(--line) / 0.12)' }}
            />
            <span className="text-[9px] text-faint">{bucket.label}</span>
          </div>
        );
      })}
    </div>
  );
}

function CandidateRow({ candidate, rank, mode, comparing, onCompare, onShortlist }) {
  const matched = candidate.matchedSkill;
  const color = scoreColor(candidate.rank);
  const stage = STAGE_COPY[candidate.pipeline.stage] || STAGE_COPY.new;

  return (
    <Card hover className="p-4 sm:p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
        {/* Rank + score */}
        <div className="flex items-center gap-4">
          <span className="w-6 shrink-0 text-center font-mono text-sm font-bold text-faint">#{rank}</span>
          <div
            className="grid h-16 w-16 shrink-0 place-content-center rounded-2xl text-center"
            style={{ background: `color-mix(in srgb, ${color} 14%, transparent)`, border: `1px solid color-mix(in srgb, ${color} 32%, transparent)` }}
          >
            <span className="font-mono text-xl font-extrabold leading-none" style={{ color }}>
              {candidate.rank.toFixed(1)}
            </span>
            <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-wide text-faint">/ 10</span>
          </div>
        </div>

        {/* Identity */}
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <Avatar name={candidate.name} color={candidate.avatarColor} size={44} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Link to={`/recruiter/candidates/${candidate.id}`} className="truncate font-semibold hover:text-brand">
                {candidate.name}
              </Link>
              {matched && (
                <Badge tone={CONFIDENCE_COPY[matched.confidence].tone} title={CONFIDENCE_COPY[matched.confidence].hint}>
                  {CONFIDENCE_COPY[matched.confidence].label}
                </Badge>
              )}
              {candidate.pipeline.stage !== 'new' && <Badge tone={stage.tone}>{stage.label}</Badge>}
            </div>

            <p className="mt-0.5 truncate text-xs text-muted">
              {candidate.profile.headline || candidate.bestRole?.label || 'Student'}
            </p>
            <p className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-faint">
              {candidate.profile.institution && <span>{candidate.profile.institution}</span>}
              {candidate.profile.graduationYear && <span>Class of {candidate.profile.graduationYear}</span>}
              {candidate.profile.location && <span>{candidate.profile.location}</span>}
              <span>{AVAILABILITY_COPY[candidate.profile.availability]}</span>
            </p>

            {/* Top skills */}
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {candidate.topSkills.map((skill) => (
                <span
                  key={skill.slug}
                  className="flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                  style={{ color: skill.accent, background: `color-mix(in srgb, ${skill.accent} 14%, transparent)` }}
                >
                  {skill.name}
                  <span className="font-mono">{skill.score}</span>
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Metrics */}
        <div className="flex shrink-0 items-center gap-5 lg:w-52">
          <Metric label="Readiness" value={candidate.readiness.overall} suffix="/100" />
          <Metric label="Coding" value={candidate.coding.strength} suffix="/10" />
          <Metric label="Evidence" value={candidate.counts.certificates + candidate.counts.projects} />
        </div>

        {/* Actions */}
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            onClick={onCompare}
            className={`btn-sm !px-2 ${comparing ? 'btn-soft' : 'btn-ghost'}`}
            title="Add to comparison"
            aria-label="Add to comparison"
          >
            <Icon name="compare" className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={onShortlist}
            className={`btn-sm !px-2 ${candidate.pipeline.shortlisted ? 'btn-soft' : 'btn-ghost'}`}
            title={candidate.pipeline.shortlisted ? 'Remove from shortlist' : 'Shortlist'}
            aria-label={candidate.pipeline.shortlisted ? 'Remove from shortlist' : 'Shortlist'}
          >
            <Icon name="star" className="h-3.5 w-3.5" />
          </button>
          <Link to={`/recruiter/candidates/${candidate.id}`} className="btn-primary btn-sm">
            View <Icon name="chevron" className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {mode === 'role' && candidate.roleFit && (
        <div className="mt-4 grid gap-3 border-t border-[rgb(var(--line)/0.08)] pt-4 sm:grid-cols-2 lg:grid-cols-5">
          {candidate.roleFit.breakdown.map((row) => (
            <SkillMeter key={row.slug} name={row.name} score={row.score} compact />
          ))}
        </div>
      )}
    </Card>
  );
}

function Metric({ label, value, suffix = '' }) {
  return (
    <div className="text-center">
      <p className="font-mono text-base font-bold tabular-nums leading-none">
        {value}<span className="text-[10px] text-faint">{suffix}</span>
      </p>
      <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-faint">{label}</p>
    </div>
  );
}

function CompareModal({ open, ids, onClose }) {
  const [data, setData] = useState(null);

  useEffect(() => {
    if (!open || ids.length < 2) return;
    setData(null);
    api.post('/recruiter/compare', { ids }).then(setData).catch(() => setData({ candidates: [], rows: [] }));
  }, [open, ids]);

  return (
    <Modal open={open} onClose={onClose} title="Compare candidates" size="xl">
      {!data ? (
        <div className="grid place-items-center py-12"><Spinner className="h-6 w-6 text-brand" /></div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[36rem] border-collapse">
            <thead>
              <tr>
                <th className="table-head sticky left-0 bg-[rgb(var(--surface))] py-3 pr-4">Skill</th>
                {data.candidates.map((candidate) => (
                  <th key={candidate.id} className="px-3 py-3 text-center">
                    <Avatar name={candidate.name} color={candidate.avatarColor} size={36} className="mx-auto" />
                    <p className="mt-2 text-xs font-semibold">{candidate.name}</p>
                    <p className="text-[10px] text-faint">{candidate.readiness.overall}/100 ready</p>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row) => {
                const best = Math.max(...row.scores);
                return (
                  <tr key={row.slug} className="border-t border-[rgb(var(--line)/0.08)]">
                    <td className="sticky left-0 bg-[rgb(var(--surface))] py-2.5 pr-4 text-xs font-medium">
                      <span className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full" style={{ background: row.accent }} />
                        {row.name}
                      </span>
                    </td>
                    {row.scores.map((score, index) => (
                      <td key={index} className="px-3 py-2.5 text-center">
                        <span
                          className={`inline-block min-w-11 rounded-lg px-2 py-1 font-mono text-xs font-bold ${
                            score === best && score > 0 ? 'ring-1' : ''
                          }`}
                          style={{
                            color: score > 0 ? scoreColor(score) : 'rgb(var(--faint))',
                            background: score > 0 ? `color-mix(in srgb, ${scoreColor(score)} 12%, transparent)` : 'transparent',
                            '--tw-ring-color': scoreColor(score)
                          }}
                          title={score > 0 ? scoreLabel(score) : 'No evidence'}
                        >
                          {score > 0 ? score.toFixed(1) : '—'}
                        </span>
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  );
}
