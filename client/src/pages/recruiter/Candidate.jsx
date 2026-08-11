import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from 'recharts';
import { Icon } from '../../components/Icons.jsx';
import {
  Card, PageHeader, Avatar, Badge, ScoreRing, SkillMeter, Modal, Field, Input,
  Textarea, Select, Spinner, Section, EmptyState, LoadingBlock, Tabs
} from '../../components/ui.jsx';
import { ChartTooltip } from '../student/Dashboard.jsx';
import CodingStanding, { LanguageBreakdown, HardestProblems } from '../../components/CodingStanding.jsx';
import { api } from '../../lib/api.js';
import { useAuth } from '../../lib/auth.jsx';
import { useToast } from '../../lib/toast.jsx';
import {
  AVAILABILITY_COPY, CONFIDENCE_COPY, PLATFORM_COPY, STAGE_COPY,
  formatDate, scoreColor, scoreLabel, titleCase
} from '../../lib/format.js';

const STAGES = ['new', 'shortlisted', 'contacted', 'interviewing', 'offer', 'hired', 'rejected'];

export default function RecruiterCandidate() {
  const { id } = useParams();
  const toast = useToast();
  const [candidate, setCandidate] = useState(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('skills');
  const [hireOpen, setHireOpen] = useState(false);
  const [savingStage, setSavingStage] = useState(false);

  const load = () => api.get(`/recruiter/candidates/${id}`).then(setCandidate).catch((err) => setError(err.message));
  useEffect(() => { load(); }, [id]);

  const setStage = async (stage) => {
    setSavingStage(true);
    try {
      await api.put(`/recruiter/candidates/${id}/pipeline`, { stage });
      setCandidate((prev) => ({ ...prev, pipeline: { ...prev.pipeline, stage } }));
      toast.success(`Moved to ${STAGE_COPY[stage].label.toLowerCase()}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingStage(false);
    }
  };

  const toggleShortlist = async () => {
    const next = !candidate.pipeline.shortlisted;
    await api.post(`/recruiter/candidates/${id}/shortlist`, { shortlisted: next });
    setCandidate((prev) => ({
      ...prev,
      pipeline: { ...prev.pipeline, shortlisted: next, stage: next ? 'shortlisted' : 'new' }
    }));
    toast.success(next ? 'Added to your shortlist' : 'Removed from your shortlist');
  };

  if (error) return <EmptyState icon="alert" title="Couldn't load this candidate" body={error} />;
  if (!candidate) return <LoadingBlock label="Loading candidate" />;

  const pendingOffer = candidate.offers.find((offer) => offer.status === 'pending' && offer.isMine);
  const profile = candidate.profile || {};

  return (
    <>
      <Link to="/recruiter/search" className="btn-ghost btn-sm mb-5">
        <Icon name="arrow-left" className="h-3.5 w-3.5" /> Back to search
      </Link>

      {/* Hero */}
      <Card className="gradient-border mb-5 overflow-hidden">
        <div className="grid gap-6 p-6 lg:grid-cols-[1fr_auto] lg:items-start">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <Avatar name={candidate.name} color={candidate.avatarColor} size={72} />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-bold tracking-tight">{candidate.name}</h1>
                <Badge tone={STAGE_COPY[candidate.pipeline.stage].tone}>
                  {STAGE_COPY[candidate.pipeline.stage].label}
                </Badge>
                {candidate.pipeline.shortlisted && (
                  <Badge tone="badge-warning"><Icon name="star" className="h-3 w-3" /> Shortlisted</Badge>
                )}
              </div>

              <p className="mt-1.5 text-sm text-muted">{profile.headline || candidate.bestRole?.label || 'Student'}</p>

              <div className="mt-3.5 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted">
                {profile.institution && <Meta icon="book" value={profile.institution} />}
                {profile.degree && <Meta icon="award" value={`${profile.degree}${profile.branch ? ` · ${profile.branch}` : ''}`} />}
                {profile.graduationYear && <Meta icon="calendar" value={`Class of ${profile.graduationYear}`} />}
                {profile.location && <Meta icon="location" value={profile.location} />}
                <Meta icon="briefcase" value={AVAILABILITY_COPY[profile.availability] || 'Full time'} />
                <Meta icon="mail" value={candidate.email} />
              </div>

              {profile.bio && <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted">{profile.bio}</p>}

              {profile.links && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {Object.entries(profile.links).filter(([, url]) => url).map(([key, url]) => (
                    <a key={key} href={url} target="_blank" rel="noreferrer" className="btn-ghost btn-sm">
                      <Icon name={key === 'github' ? 'code' : 'link'} className="h-3.5 w-3.5" />
                      {titleCase(key)}
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col items-center gap-4">
            <ScoreRing value={candidate.readiness.overall} max={100} size={104} stroke={9} sublabel="ready" />
            <p className="text-xs font-semibold" style={{ color: scoreColor(candidate.readiness.overall / 10) }}>
              {candidate.readiness.band}
            </p>
          </div>
        </div>

        {/* Action bar */}
        <div className="flex flex-wrap items-center gap-2 border-t border-[rgb(var(--line)/0.08)] bg-[rgb(var(--line)/0.03)] px-6 py-4">
          <button onClick={toggleShortlist} className={candidate.pipeline.shortlisted ? 'btn-soft btn-sm' : 'btn-ghost btn-sm'}>
            <Icon name="star" className="h-3.5 w-3.5" />
            {candidate.pipeline.shortlisted ? 'Shortlisted' : 'Shortlist'}
          </button>

          <div className="flex items-center gap-2">
            <span className="text-xs text-faint">Stage</span>
            <Select
              value={candidate.pipeline.stage}
              disabled={savingStage}
              onChange={(event) => setStage(event.target.value)}
              options={STAGES.map((stage) => ({ value: stage, label: STAGE_COPY[stage].label }))}
              className="!py-1.5"
            />
          </div>

          <a href={`mailto:${candidate.email}`} className="btn-ghost btn-sm">
            <Icon name="mail" className="h-3.5 w-3.5" /> Email
          </a>

          <div className="ml-auto">
            {pendingOffer ? (
              <Badge tone="badge-success">
                <Icon name="check-circle" className="h-3 w-3" /> Offer sent {formatDate(pendingOffer.createdAt)}
              </Badge>
            ) : (
              <button className="btn-primary btn-sm" onClick={() => setHireOpen(true)}>
                <Icon name="briefcase" className="h-3.5 w-3.5" /> Hire this candidate
              </button>
            )}
          </div>
        </div>
      </Card>

      {/* Snapshot */}
      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Snapshot label="Skills scored" value={candidate.skills.length}
          sub={`${candidate.skills.filter((s) => s.score >= 7).length} at 7+/10`} icon="spark" />
        <Snapshot label="Coding strength" value={`${candidate.coding.strength}/10`}
          sub={`${candidate.coding.platforms.length} platform${candidate.coding.platforms.length === 1 ? '' : 's'}`} icon="code" />
        <Snapshot label="Certificates" value={candidate.certificates.length}
          sub={`${candidate.certificates.filter((c) => c.verified).length} verified`} icon="certificate" />
        <Snapshot label="Projects" value={candidate.projects.length}
          sub={`${candidate.projects.filter((p) => p.repo).length} with repos`} icon="folder" />
      </div>

      <Tabs
        className="mb-5 w-fit"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'skills', label: 'Skills', icon: 'target', count: candidate.skills.length },
          { value: 'roles', label: 'Role fit', icon: 'briefcase' },
          { value: 'certificates', label: 'Certificates', icon: 'certificate', count: candidate.certificates.length },
          { value: 'projects', label: 'Projects', icon: 'folder', count: candidate.projects.length },
          { value: 'coding', label: 'Coding', icon: 'code', count: candidate.coding.platforms.length }
        ]}
      />

      {tab === 'skills' && <SkillsTab candidate={candidate} />}
      {tab === 'roles' && <RolesTab roles={candidate.roles} />}
      {tab === 'certificates' && <CertificatesTab items={candidate.certificates} />}
      {tab === 'projects' && <ProjectsTab items={candidate.projects} />}
      {tab === 'coding' && <CodingTab coding={candidate.coding} />}

      <HireDialog
        open={hireOpen}
        candidate={candidate}
        onClose={() => setHireOpen(false)}
        onHired={() => { setHireOpen(false); load(); }}
      />
    </>
  );
}

function Meta({ icon, value }) {
  return (
    <span className="flex items-center gap-1.5">
      <Icon name={icon} className="h-3.5 w-3.5 shrink-0 text-faint" />
      <span className="truncate">{value}</span>
    </span>
  );
}

function Snapshot({ label, value, sub, icon }) {
  return (
    <Card className="flex items-center gap-3.5 p-4">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand/12 text-brand ring-1 ring-brand/20">
        <Icon name={icon} className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="text-xl font-bold tabular-nums leading-tight">{value}</p>
        <p className="truncate text-[11px] text-faint">{label} · {sub}</p>
      </div>
    </Card>
  );
}

function SkillsTab({ candidate }) {
  return (
    <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
      <Section title="Every scored skill" subtitle="With the evidence behind each number.">
        <div className="space-y-3">
          {candidate.skills.map((skill) => (
            <Card key={skill.slug} className="p-4">
              <div className="mb-3 flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">{skill.name}</p>
                  <p className="text-[11px] text-faint">{scoreLabel(skill.score)}</p>
                </div>
                <Badge tone={CONFIDENCE_COPY[skill.confidence].tone} title={CONFIDENCE_COPY[skill.confidence].hint}>
                  {CONFIDENCE_COPY[skill.confidence].label}
                </Badge>
              </div>
              <SkillMeter name="" score={skill.score} accent={skill.accent} />
              {skill.evidence?.length > 0 && (
                <ul className="mt-3 space-y-1">
                  {skill.evidence.slice(0, 3).map((item, index) => (
                    <li key={index} className="flex items-center gap-2 text-[11px] text-muted">
                      <Icon
                        name={item.type === 'platform' ? 'code' : item.type === 'project' ? 'folder' : 'certificate'}
                        className="h-3 w-3 shrink-0 text-faint"
                      />
                      <span className="truncate">{item.label}</span>
                      <span className="ml-auto shrink-0 font-mono text-brand">+{item.weight}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          ))}
        </div>
      </Section>

      <div className="space-y-5">
        <Section title="Growth over 6 months" subtitle="Readiness recomputed from evidence that existed each month.">
          <Card className="p-5">
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={candidate.timeline} margin={{ top: 8, right: 8, bottom: 0, left: -24 }}>
                  <defs>
                    <linearGradient id="candidateFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="rgb(var(--violet))" stopOpacity={0.45} />
                      <stop offset="100%" stopColor="rgb(var(--violet))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--line) / 0.08)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'rgb(var(--faint))' }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: 'rgb(var(--faint))' }} axisLine={false} tickLine={false} width={34} />
                  <Tooltip content={<ChartTooltip suffix="/100" />} />
                  <Area type="monotone" dataKey="readiness" name="Readiness"
                    stroke="rgb(var(--violet))" strokeWidth={2.5} fill="url(#candidateFill)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </Section>

        <Section title="Readiness components">
          <Card className="space-y-3.5 p-5">
            {Object.entries(candidate.readiness.components).map(([key, value]) => (
              <SkillMeter key={key} name={titleCase(key)} score={value} compact />
            ))}
          </Card>
        </Section>
      </div>
    </div>
  );
}

function RolesTab({ roles }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {roles.map((role) => (
        <Card key={role.key} className="p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <p className="font-semibold">{role.label}</p>
              <p className="text-[11px] text-faint">Weighted fit across {role.breakdown.length} skills</p>
            </div>
            <span className="font-mono text-2xl font-bold" style={{ color: scoreColor(role.fit) }}>
              {role.fit}<span className="text-xs text-faint">/10</span>
            </span>
          </div>
          <div className="space-y-3">
            {role.breakdown.map((row) => (
              <div key={row.slug}>
                <SkillMeter name={`${row.name} · ${Math.round(row.weight * 100)}%`} score={row.score} compact />
              </div>
            ))}
          </div>
          {role.missing.length > 0 && (
            <p className="mt-4 flex items-start gap-2 text-[11px] text-warning">
              <Icon name="info" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Weak or missing: {role.missing.join(', ')}
            </p>
          )}
        </Card>
      ))}
    </div>
  );
}

function CertificatesTab({ items }) {
  if (!items.length) return <EmptyState icon="certificate" title="No certificates" body="This student hasn't uploaded any certificates yet." />;
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {items.map((item) => (
        <Card key={item._id} className="p-5">
          <div className="mb-3 flex items-start justify-between gap-2">
            <Badge tone={item.category === 'winner' ? 'badge-success' : item.category === 'participation' ? 'badge-neutral' : 'badge-brand'}>
              {item.category === 'winner'
                ? `Winner${item.position ? ` · ${['1st', '2nd', '3rd'][item.position - 1]}` : ''}`
                : item.category === 'participation' ? 'Participation' : `Tier ${item.tier}`}
            </Badge>
            {item.verified && <Badge tone="badge-success"><Icon name="shield" className="h-3 w-3" /> Verified</Badge>}
          </div>
          <p className="text-sm font-semibold leading-snug">{item.title}</p>
          <p className="mt-1 text-xs text-muted">{item.issuer}</p>
          <p className="mt-0.5 text-[11px] text-faint">{formatDate(item.issueDate)}</p>
          <div className="mt-3 flex gap-1.5">
            {item.filePath && (
              <a href={item.filePath} target="_blank" rel="noreferrer" className="btn-ghost btn-sm">
                <Icon name="external" className="h-3.5 w-3.5" /> View file
              </a>
            )}
            {item.credentialUrl && (
              <a href={item.credentialUrl} target="_blank" rel="noreferrer" className="btn-ghost btn-sm">
                <Icon name="link" className="h-3.5 w-3.5" /> Verify
              </a>
            )}
          </div>
        </Card>
      ))}
    </div>
  );
}

function ProjectsTab({ items }) {
  if (!items.length) return <EmptyState icon="folder" title="No projects" body="This student hasn't added any projects yet." />;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {items.map((item) => (
        <Card key={item._id} className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-semibold leading-snug">{item.name}</p>
              {item.role && <p className="mt-0.5 text-xs text-muted">{item.role} · team of {item.teamSize}</p>}
            </div>
            <div className="flex shrink-0 gap-1.5">
              {item.repo && (
                <a href={item.repo} target="_blank" rel="noreferrer" className="btn-ghost btn-sm !px-2" aria-label="Repository">
                  <Icon name="code" className="h-3.5 w-3.5" />
                </a>
              )}
              {item.demo && (
                <a href={item.demo} target="_blank" rel="noreferrer" className="btn-ghost btn-sm !px-2" aria-label="Live demo">
                  <Icon name="external" className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </div>
          {item.description && <p className="mt-3 text-sm leading-relaxed text-muted">{item.description}</p>}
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
        </Card>
      ))}
    </div>
  );
}

function CodingTab({ coding }) {
  if (!coding.platforms.length) {
    return <EmptyState icon="code" title="No coding profiles" body="This student hasn't linked any judge platforms." />;
  }

  return (
    <div className="space-y-5">
      <Section title="Standing in the batch" subtitle="Coding scores are ranked against every other student, so 5/10 is exactly average.">
        <CodingStanding coding={coding} compact />
      </Section>

      {coding.languageBreakdown?.length > 0 && (
        <Section title="Languages, detected from their solves" subtitle="Each language ranked against the students who also write it.">
          <LanguageBreakdown breakdown={coding.languageBreakdown} title="Verified language activity" />
        </Section>
      )}

      <Section title="Linked platforms">
        <div className="grid gap-4 md:grid-cols-2">
          {coding.platforms.map((platform) => (
            <Card key={platform.platform} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">{PLATFORM_COPY[platform.platform] || platform.platform}</p>
                  <a href={platform.url} target="_blank" rel="noreferrer" className="text-xs text-brand hover:underline">
                    @{platform.handle}
                  </a>
                </div>
                <div className="text-right">
                  <span className="font-mono text-xl font-bold" style={{ color: scoreColor(Math.min(10, platform.problemPoints / 100)) }}>
                    {platform.problemPoints}
                  </span>
                  <p className="text-[10px] text-faint">problem points</p>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-4 gap-2 text-center">
                {[
                  { label: 'Solved', value: platform.solved || 0 },
                  { label: 'Medium', value: platform.stats.medium || 0 },
                  { label: 'Hard', value: platform.stats.hard || 0 },
                  { label: 'Rating', value: platform.stats.rating || '—' }
                ].map((cell) => (
                  <div key={cell.label} className="rounded-lg border border-[rgb(var(--line)/0.1)] px-1 py-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-faint">{cell.label}</p>
                    <p className="mt-0.5 font-mono text-sm font-bold tabular-nums">{cell.value}</p>
                  </div>
                ))}
              </div>

              {platform.detectedLanguages?.length > 0 && (
                <div className="mt-3.5 flex flex-wrap gap-1.5">
                  {platform.detectedLanguages.map((language) => (
                    <span key={language.name} className="rounded-full border border-[rgb(var(--line)/0.14)] px-2 py-0.5 text-[10px] font-semibold text-muted">
                      {language.name}<span className="ml-1 font-mono text-faint">{language.solved}</span>
                    </span>
                  ))}
                </div>
              )}

              <HardestProblems problems={platform.hardestProblems} />

              {platform.exact && (
                <p className="mt-3 text-[11px] text-success">Scored problem by problem from the platform's own difficulty ratings</p>
              )}
            </Card>
          ))}
        </div>
      </Section>
    </div>
  );
}

function HireDialog({ open, candidate, onClose, onHired }) {
  const { user } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ role: '', company: '', employmentType: 'full_time', location: '', ctc: '', startDate: '', message: '' });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm({
      role: candidate.bestRole?.label || '',
      company: user?.company || '',
      employmentType: candidate.profile?.availability === 'internship' ? 'internship' : 'full_time',
      location: candidate.profile?.location || '',
      ctc: '',
      startDate: '',
      message: `Hi ${candidate.name.split(' ')[0]}, your profile stood out to us — particularly ${
        candidate.skills[0] ? `${candidate.skills[0].name} at ${candidate.skills[0].score}/10` : 'your work'
      }. We'd love to have you on the team.`
    });
  }, [open, candidate, user]);

  const set = (key) => (event) => setForm({ ...form, [key]: event.target.value });

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      await api.post(`/recruiter/candidates/${candidate.id}/hire`, form);
      toast.success(`Offer sent to ${candidate.name}`);
      onHired();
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
      title={`Hire ${candidate.name}`}
      subtitle="This sends the offer straight to their portal and notifies them."
      footer={
        <>
          <button className="btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button className="btn-primary" onClick={submit} disabled={busy || !form.role.trim()}>
            {busy ? <Spinner className="h-4 w-4" /> : <Icon name="briefcase" className="h-4 w-4" />}
            Send offer
          </button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="flex items-center gap-3 rounded-xl border border-[rgb(var(--line)/0.1)] bg-[rgb(var(--line)/0.04)] p-3.5">
          <Avatar name={candidate.name} color={candidate.avatarColor} size={40} />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{candidate.name}</p>
            <p className="truncate text-xs text-muted">
              {candidate.readiness.overall}/100 ready
              {candidate.skills[0] && ` · ${candidate.skills[0].name} ${candidate.skills[0].score}/10`}
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Role">
            <Input required autoFocus placeholder="Backend Engineer" value={form.role} onChange={set('role')} />
          </Field>
          <Field label="Company">
            <Input placeholder="Your company" value={form.company} onChange={set('company')} />
          </Field>
          <Field label="Employment type">
            <Select
              value={form.employmentType}
              onChange={set('employmentType')}
              options={[
                { value: 'full_time', label: 'Full time' },
                { value: 'internship', label: 'Internship' },
                { value: 'contract', label: 'Contract' }
              ]}
            />
          </Field>
          <Field label="Location">
            <Input placeholder="Bengaluru / Remote" value={form.location} onChange={set('location')} />
          </Field>
          <Field label="Compensation">
            <Input placeholder="18 LPA" value={form.ctc} onChange={set('ctc')} />
          </Field>
          <Field label="Start date">
            <Input type="date" value={form.startDate} onChange={set('startDate')} />
          </Field>
        </div>

        <Field label="Message to the candidate">
          <Textarea rows={4} value={form.message} onChange={set('message')} />
        </Field>
      </form>
    </Modal>
  );
}
