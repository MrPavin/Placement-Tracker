import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../../components/Icons.jsx';
import {
  Card, PageHeader, Avatar, Badge, Select, EmptyState, LoadingBlock, Tabs
} from '../../components/ui.jsx';
import { api } from '../../lib/api.js';
import { useToast } from '../../lib/toast.jsx';
import { STAGE_COPY, relativeTime, scoreColor } from '../../lib/format.js';

export default function RecruiterPipeline() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [view, setView] = useState('board');

  const load = () => api.get('/recruiter/pipeline').then(setData).catch((err) => toast.error(err.message));
  useEffect(() => { load(); }, []);

  const move = async (candidate, stage) => {
    try {
      await api.put(`/recruiter/candidates/${candidate.id}/pipeline`, { stage });
      toast.success(`${candidate.name} → ${STAGE_COPY[stage].label}`);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (!data) return <LoadingBlock label="Loading your pipeline" />;

  if (!data.candidates.length) {
    return (
      <>
        <PageHeader title="Pipeline" subtitle="Everyone you have shortlisted or moved forward." icon="layers" />
        <EmptyState
          icon="layers"
          title="Your pipeline is empty"
          body="Shortlist candidates from Talent Search and they will appear here, grouped by stage."
          action={<Link to="/recruiter/search" className="btn-primary">Find candidates</Link>}
        />
      </>
    );
  }

  const visibleStages = data.stages.filter((stage) => data.byStage[stage]?.length > 0);

  return (
    <>
      <PageHeader title="Pipeline" subtitle="Everyone you have shortlisted or moved forward." icon="layers">
        <Tabs
          value={view}
          onChange={setView}
          tabs={[
            { value: 'board', label: 'Board', icon: 'layers' },
            { value: 'list', label: 'List', icon: 'filter' }
          ]}
        />
      </PageHeader>

      {view === 'board' ? (
        <div className="no-scrollbar flex gap-4 overflow-x-auto pb-4">
          {visibleStages.map((stage) => (
            <div key={stage} className="w-72 shrink-0">
              <div className="mb-3 flex items-center justify-between px-1">
                <Badge tone={STAGE_COPY[stage].tone}>{STAGE_COPY[stage].label}</Badge>
                <span className="font-mono text-xs font-bold text-faint">{data.byStage[stage].length}</span>
              </div>
              <div className="space-y-2.5">
                {data.byStage[stage].map((candidate) => (
                  <Card key={candidate.id} hover className="p-3.5">
                    <Link to={`/recruiter/candidates/${candidate.id}`} className="flex items-center gap-2.5">
                      <Avatar name={candidate.name} color={candidate.avatarColor} size={34} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{candidate.name}</p>
                        <p className="truncate text-[11px] text-muted">
                          {candidate.profile.institution || candidate.profile.headline || 'Student'}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-xs font-bold"
                        style={{ color: scoreColor(candidate.readiness.overall / 10) }}>
                        {candidate.readiness.overall}
                      </span>
                    </Link>

                    <div className="mt-2.5 flex flex-wrap gap-1">
                      {candidate.topSkills.slice(0, 3).map((skill) => (
                        <span
                          key={skill.name}
                          className="rounded-full px-1.5 py-0.5 text-[9px] font-semibold"
                          style={{ color: skill.accent, background: `color-mix(in srgb, ${skill.accent} 14%, transparent)` }}
                        >
                          {skill.name} {skill.score}
                        </span>
                      ))}
                    </div>

                    <Select
                      className="mt-2.5 !py-1.5 !text-xs"
                      value={candidate.stage}
                      onChange={(event) => move(candidate, event.target.value)}
                      options={data.stages.map((option) => ({ value: option, label: STAGE_COPY[option].label }))}
                    />
                  </Card>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[44rem] border-collapse">
            <thead>
              <tr className="border-b border-[rgb(var(--line)/0.1)]">
                <th className="table-head px-5 py-3">Candidate</th>
                <th className="table-head px-3 py-3">Readiness</th>
                <th className="table-head px-3 py-3">Top skills</th>
                <th className="table-head px-3 py-3">Updated</th>
                <th className="table-head px-5 py-3">Stage</th>
              </tr>
            </thead>
            <tbody>
              {data.candidates.map((candidate) => (
                <tr key={candidate.id} className="border-b border-[rgb(var(--line)/0.06)] transition-colors last:border-0 hover:bg-[rgb(var(--line)/0.03)]">
                  <td className="px-5 py-3">
                    <Link to={`/recruiter/candidates/${candidate.id}`} className="flex items-center gap-2.5">
                      <Avatar name={candidate.name} color={candidate.avatarColor} size={32} />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{candidate.name}</p>
                        <p className="truncate text-[11px] text-faint">{candidate.email}</p>
                      </div>
                    </Link>
                  </td>
                  <td className="px-3 py-3">
                    <span className="font-mono text-sm font-bold" style={{ color: scoreColor(candidate.readiness.overall / 10) }}>
                      {candidate.readiness.overall}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex flex-wrap gap-1">
                      {candidate.topSkills.slice(0, 3).map((skill) => (
                        <span
                          key={skill.name}
                          className="rounded-full px-1.5 py-0.5 text-[9px] font-semibold"
                          style={{ color: skill.accent, background: `color-mix(in srgb, ${skill.accent} 14%, transparent)` }}
                        >
                          {skill.name} {skill.score}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-xs text-faint">{relativeTime(candidate.updatedAt)}</td>
                  <td className="px-5 py-3">
                    <Select
                      className="!py-1.5 !text-xs"
                      value={candidate.stage}
                      onChange={(event) => move(candidate, event.target.value)}
                      options={data.stages.map((option) => ({ value: option, label: STAGE_COPY[option].label }))}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}
