import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area, AreaChart, CartesianGrid, PolarAngleAxis, PolarGrid, Radar, RadarChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis
} from 'recharts';
import { Icon } from '../../components/Icons.jsx';
import {
  Card, PageHeader, ScoreRing, SkillMeter, Stat, Section, Badge, EmptyState, LoadingBlock
} from '../../components/ui.jsx';
import { api } from '../../lib/api.js';
import { useAuth } from '../../lib/auth.jsx';
import { CONFIDENCE_COPY, scoreColor } from '../../lib/format.js';

const TONE_STYLES = {
  critical: { icon: 'alert', className: 'text-danger', bg: 'bg-danger/10 border-danger/20' },
  warn: { icon: 'info', className: 'text-warning', bg: 'bg-warning/10 border-warning/20' },
  info: { icon: 'spark', className: 'text-brand', bg: 'bg-brand/10 border-brand/20' }
};

export default function StudentDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/student/overview').then(setData).catch((err) => setError(err.message));
  }, []);

  if (error) {
    return <EmptyState icon="alert" title="Couldn't load your dashboard" body={error} />;
  }
  if (!data) return <LoadingBlock label="Scoring your profile" />;

  const { readiness, skills, timeline, counts, suggestions, recruiterInterest, bestRole, coding, completeness } = data;
  const topSkills = skills.slice(0, 6);

  const radarData = [
    { axis: 'Top skills', value: readiness.components.topSkills },
    { axis: 'Coding', value: readiness.components.coding },
    { axis: 'Breadth', value: readiness.components.breadth },
    { axis: 'Evidence', value: readiness.components.evidence },
    { axis: 'Profile', value: readiness.components.profile }
  ];

  return (
    <>
      <PageHeader
        title={`Hello, ${user?.name?.split(' ')[0]}`}
        subtitle="Your placement readiness, recomputed from every piece of evidence on your profile."
        icon="dashboard"
      >
        <Link to="/student/certificates" className="btn-ghost btn-sm">
          <Icon name="upload" className="h-3.5 w-3.5" /> Add certificate
        </Link>
        <Link to="/student/skills" className="btn-primary btn-sm">
          <Icon name="spark" className="h-3.5 w-3.5" /> Rate my skills
        </Link>
      </PageHeader>

      <div className="stagger space-y-5">
        {/* Readiness hero */}
        <Card className="gradient-border overflow-hidden">
          <div className="grid gap-6 p-6 lg:grid-cols-[auto_1fr_auto] lg:items-center">
            <div className="flex items-center gap-5">
              <ScoreRing value={readiness.overall} max={100} size={112} stroke={9} sublabel="/ 100" />
              <div>
                <Badge tone={readiness.overall >= 80 ? 'badge-success' : readiness.overall >= 60 ? 'badge-brand' : 'badge-warning'}>
                  <Icon name="shield" className="h-3 w-3" /> {readiness.band}
                </Badge>
                <p className="mt-2.5 text-sm leading-relaxed text-muted">
                  {readiness.overall >= 80
                    ? 'You are in the top band recruiters filter for. Keep your evidence fresh.'
                    : 'Placement readiness blends your strongest skills, coding practice, breadth and profile completeness.'}
                </p>
                {bestRole && (
                  <p className="mt-2 text-sm">
                    Closest role fit:{' '}
                    <span className="font-semibold text-ink">{bestRole.label}</span>{' '}
                    <span className="font-mono font-bold" style={{ color: scoreColor(bestRole.fit) }}>
                      {bestRole.fit}/10
                    </span>
                  </p>
                )}
              </div>
            </div>

            <div className="h-40 min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={timeline} margin={{ top: 8, right: 8, bottom: 0, left: -22 }}>
                  <defs>
                    <linearGradient id="readinessFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="rgb(var(--brand))" stopOpacity={0.5} />
                      <stop offset="100%" stopColor="rgb(var(--brand))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--line) / 0.08)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'rgb(var(--faint))' }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: 'rgb(var(--faint))' }} axisLine={false} tickLine={false} width={38} />
                  <Tooltip content={<ChartTooltip suffix="/100" />} />
                  <Area
                    type="monotone" dataKey="readiness" name="Readiness"
                    stroke="rgb(var(--brand))" strokeWidth={2.5}
                    fill="url(#readinessFill)" dot={{ r: 3, strokeWidth: 0, fill: 'rgb(var(--brand))' }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            <div className="grid grid-cols-2 gap-3 lg:w-52">
              <MiniStat label="Profile" value={`${completeness}%`} tone={completeness >= 70 ? 'success' : 'warning'} />
              <MiniStat label="Shortlists" value={recruiterInterest.shortlists} tone="brand" />
            </div>
          </div>
        </Card>

        {/* Counters */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Skills scored" value={skills.length} sublabel={`${skills.filter((s) => s.score >= 7).length} at 7+/10`} icon="spark" />
          <Stat label="Certificates" value={counts.certificates} sublabel="Auto-classified by subject" icon="certificate" accent="rgb(var(--violet))" />
          <Stat label="Projects" value={counts.projects} sublabel="Feeding your applied skills" icon="folder" accent="rgb(var(--success))" />
          <Stat label="Coding strength" value={`${coding.strength}/10`} sublabel={`${counts.platforms} platform${counts.platforms === 1 ? '' : 's'} linked`} icon="code" accent="rgb(var(--warning))" />
        </div>

        <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
          {/* Skills */}
          <Section
            title="Your strongest skills"
            subtitle="Scored out of 10 from certificates, projects, coding platforms and your self-assessment."
            action={<Link to="/student/skills" className="btn-ghost btn-sm">View all <Icon name="chevron" className="h-3.5 w-3.5" /></Link>}
          >
            <Card className="p-5">
              {topSkills.length === 0 ? (
                <div className="py-8 text-center">
                  <p className="text-sm text-muted">No skills scored yet.</p>
                  <Link to="/student/skills" className="btn-soft btn-sm mt-4">Rate your subject knowledge</Link>
                </div>
              ) : (
                <div className="space-y-4">
                  {topSkills.map((skill) => (
                    <div key={skill.slug}>
                      <SkillMeter
                        name={skill.name}
                        score={skill.score}
                        accent={skill.accent}
                        confidence={skill.confidence}
                      />
                      <p className="mt-1 text-[11px] text-faint">
                        {CONFIDENCE_COPY[skill.confidence].label} · {describeComponents(skill.components)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </Section>

          {/* Radar */}
          <Section title="Readiness breakdown" subtitle="Where the 0-100 score comes from.">
            <Card className="p-5">
              <div className="h-[248px]">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={radarData} outerRadius="72%">
                    <PolarGrid stroke="rgb(var(--line) / 0.14)" />
                    <PolarAngleAxis dataKey="axis" tick={{ fontSize: 11, fill: 'rgb(var(--muted))' }} />
                    <Radar
                      dataKey="value" name="Score"
                      stroke="rgb(var(--violet))" strokeWidth={2}
                      fill="rgb(var(--violet))" fillOpacity={0.22}
                    />
                    <Tooltip content={<ChartTooltip suffix="/10" />} />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </Section>
        </div>

        {/* Suggestions */}
        {suggestions.length > 0 && (
          <Section title="What moves your score next" subtitle="Ranked by impact on your ranking in recruiter searches.">
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {suggestions.map((tip) => {
                const tone = TONE_STYLES[tip.tone] || TONE_STYLES.info;
                return (
                  <Card key={tip.title} className={`border p-5 ${tone.bg}`}>
                    <div className="flex items-start gap-3">
                      <Icon name={tone.icon} className={`mt-0.5 h-[18px] w-[18px] shrink-0 ${tone.className}`} />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold">{tip.title}</p>
                        <p className="mt-1.5 text-xs leading-relaxed text-muted">{tip.body}</p>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          </Section>
        )}
      </div>
    </>
  );
}

function MiniStat({ label, value, tone = 'brand' }) {
  const colors = {
    brand: 'text-brand bg-brand/10 border-brand/20',
    success: 'text-success bg-success/10 border-success/20',
    warning: 'text-warning bg-warning/10 border-warning/20'
  };
  return (
    <div className={`rounded-xl border px-3 py-3 ${colors[tone]}`}>
      <p className="text-[10px] font-semibold uppercase tracking-wider opacity-80">{label}</p>
      <p className="mt-1 text-xl font-bold tabular-nums">{value}</p>
    </div>
  );
}

function describeComponents(components) {
  const parts = [];
  if (components.platform !== null && components.platform > 0) parts.push(`platform ${components.platform}`);
  if (components.projects > 0) parts.push(`projects ${components.projects}`);
  if (components.certificates > 0) parts.push(`certs ${components.certificates}`);
  if (components.self > 0) parts.push(`self ${components.self}`);
  return parts.join(' · ') || 'no evidence yet';
}

/** Shared tooltip so every chart in the app reads the same. */
export function ChartTooltip({ active, payload, label, suffix = '' }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="card px-3 py-2 text-xs">
      {label && <p className="mb-1 font-semibold text-ink">{label}</p>}
      {payload.map((entry) => (
        <p key={entry.dataKey} className="flex items-center gap-2 text-muted">
          <span className="h-2 w-2 rounded-full" style={{ background: entry.color || entry.stroke }} />
          {entry.name}: <span className="font-mono font-bold text-ink">{entry.value}{suffix}</span>
        </p>
      ))}
    </div>
  );
}
