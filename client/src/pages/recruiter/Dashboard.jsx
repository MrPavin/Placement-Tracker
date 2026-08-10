import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Icon } from '../../components/Icons.jsx';
import {
  Card, PageHeader, Stat, Section, Avatar, Badge, EmptyState, LoadingBlock
} from '../../components/ui.jsx';
import { ChartTooltip } from '../student/Dashboard.jsx';
import { api } from '../../lib/api.js';
import { useAuth } from '../../lib/auth.jsx';
import { STAGE_COPY, relativeTime, scoreColor } from '../../lib/format.js';

export default function RecruiterDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/recruiter/overview').then(setData).catch((err) => setError(err.message));
  }, []);

  if (error) return <EmptyState icon="alert" title="Couldn't load your dashboard" body={error} />;
  if (!data) return <LoadingBlock label="Loading the talent pool" />;

  const skillChart = data.topSkills.map((skill) => ({
    name: skill.name.length > 16 ? `${skill.name.slice(0, 15)}…` : skill.name,
    strong: skill.strong,
    average: skill.average,
    accent: skill.accent,
    slug: skill.slug
  }));

  const activeStages = Object.entries(data.stageCounts).filter(([, count]) => count > 0);

  return (
    <>
      <PageHeader
        title={`${user?.company || 'Recruiter'} hiring desk`}
        subtitle="Search the pool by skill, shortlist the strongest evidence, and send offers."
        icon="briefcase"
      >
        <Link to="/recruiter/search" className="btn-primary btn-sm">
          <Icon name="search" className="h-3.5 w-3.5" /> Search talent
        </Link>
      </PageHeader>

      <div className="stagger space-y-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Students in pool" value={data.poolSize} sublabel="With scored profiles" icon="users" />
          <Stat label="Placement ready" value={data.placementReady} sublabel="Scoring 80+/100" icon="shield" accent="rgb(var(--success))" />
          <Stat label="Average readiness" value={`${data.averageReadiness}/100`} sublabel="Across the whole pool" icon="trending" accent="rgb(var(--violet))" />
          <Stat label="Your shortlist" value={data.shortlisted} sublabel="Candidates you flagged" icon="star" accent="rgb(var(--warning))" />
        </div>

        <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
          {/* Skill supply */}
          <Section
            title="Where this batch is strong"
            subtitle="Students scoring 7+/10, by skill. Click a bar to search that category."
          >
            <Card className="p-5">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={skillChart} margin={{ top: 8, right: 8, bottom: 0, left: -26 }}>
                    <XAxis
                      dataKey="name" tick={{ fontSize: 10, fill: 'rgb(var(--faint))' }}
                      axisLine={false} tickLine={false} interval={0} angle={-18} textAnchor="end" height={54}
                    />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'rgb(var(--faint))' }} axisLine={false} tickLine={false} width={38} />
                    <Tooltip cursor={{ fill: 'rgb(var(--line) / 0.06)' }} content={<ChartTooltip />} />
                    <Bar
                      dataKey="strong" name="Students at 7+" radius={[6, 6, 0, 0]} maxBarSize={44}
                      className="cursor-pointer"
                      onClick={(entry) => navigate(`/recruiter/search?skill=${entry.slug}`)}
                    >
                      {skillChart.map((entry) => <Cell key={entry.slug} fill={entry.accent} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[rgb(var(--line)/0.08)] pt-4">
                {data.topSkills.map((skill) => (
                  <Link
                    key={skill.slug}
                    to={`/recruiter/search?skill=${skill.slug}`}
                    className="rounded-full border border-[rgb(var(--line)/0.12)] px-2.5 py-1 text-[11px] font-medium text-muted transition-colors hover:border-brand/40 hover:text-ink"
                  >
                    {skill.name}
                    <span className="ml-1.5 font-mono text-faint">avg {skill.average}</span>
                  </Link>
                ))}
              </div>
            </Card>
          </Section>

          {/* Spotlight */}
          <Section title="Top of the pool" subtitle="Highest placement readiness right now.">
            <Card className="divide-y divide-[rgb(var(--line)/0.08)]">
              {data.spotlight.map((student, index) => (
                <Link
                  key={student.id}
                  to={`/recruiter/candidates/${student.id}`}
                  className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-[rgb(var(--line)/0.04)]"
                >
                  <span className="w-4 shrink-0 text-center font-mono text-xs font-bold text-faint">{index + 1}</span>
                  <Avatar name={student.name} color={student.avatarColor} size={36} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{student.name}</p>
                    <p className="truncate text-[11px] text-muted">{student.headline}</p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {student.topSkills.map((skill) => (
                        <span
                          key={skill.name}
                          className="rounded-full px-1.5 py-0.5 text-[9px] font-semibold"
                          style={{ color: skill.accent, background: `color-mix(in srgb, ${skill.accent} 14%, transparent)` }}
                        >
                          {skill.name} {skill.score}
                        </span>
                      ))}
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-sm font-bold" style={{ color: scoreColor(student.readiness / 10) }}>
                    {student.readiness}
                  </span>
                </Link>
              ))}
            </Card>
          </Section>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          {/* Pipeline */}
          <Section
            title="Your pipeline"
            subtitle="Candidates you are actively working."
            action={<Link to="/recruiter/pipeline" className="btn-ghost btn-sm">Open <Icon name="chevron" className="h-3.5 w-3.5" /></Link>}
          >
            <Card className="p-5">
              {activeStages.length === 0 ? (
                <div className="py-8 text-center">
                  <p className="text-sm text-muted">Nothing in your pipeline yet.</p>
                  <Link to="/recruiter/search" className="btn-soft btn-sm mt-4">Find candidates</Link>
                </div>
              ) : (
                <div className="space-y-3">
                  {activeStages.map(([stage, count]) => {
                    const max = Math.max(...Object.values(data.stageCounts));
                    return (
                      <div key={stage}>
                        <div className="mb-1.5 flex items-baseline justify-between text-xs">
                          <span className="font-medium">{STAGE_COPY[stage].label}</span>
                          <span className="font-mono font-bold tabular-nums">{count}</span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-[rgb(var(--line)/0.1)]">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-brand to-violet2 transition-all duration-700"
                            style={{ width: `${(count / max) * 100}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </Section>

          {/* Offers */}
          <Section
            title="Recent offers"
            action={<Link to="/recruiter/offers" className="btn-ghost btn-sm">All offers <Icon name="chevron" className="h-3.5 w-3.5" /></Link>}
          >
            <Card className="divide-y divide-[rgb(var(--line)/0.08)]">
              {data.offers.length === 0 ? (
                <p className="px-4 py-10 text-center text-sm text-muted">No offers sent yet.</p>
              ) : (
                data.offers.map((offer) => (
                  <Link
                    key={offer._id}
                    to={`/recruiter/candidates/${offer.studentId}`}
                    className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-[rgb(var(--line)/0.04)]"
                  >
                    <Avatar name={offer.studentName} color={offer.student?.avatarColor} size={32} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{offer.studentName}</p>
                      <p className="truncate text-[11px] text-muted">{offer.role} · {relativeTime(offer.createdAt)}</p>
                    </div>
                    <Badge tone={
                      offer.status === 'accepted' ? 'badge-success'
                        : offer.status === 'declined' ? 'badge-neutral' : 'badge-warning'
                    }>
                      {offer.status}
                    </Badge>
                  </Link>
                ))
              )}
            </Card>
          </Section>
        </div>
      </div>
    </>
  );
}
