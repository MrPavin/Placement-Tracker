import { Icon } from './Icons.jsx';
import { Card, ScoreRing, SkillMeter, Badge } from './ui.jsx';
import { scoreColor } from '../lib/format.js';

const MODE_COPY = {
  relative: { label: 'Ranked against your batch', tone: 'badge-brand' },
  blended: { label: 'Partly ranked — batch still small', tone: 'badge-warning' },
  absolute: { label: 'Absolute scale — batch too small to rank', tone: 'badge-neutral' },
  flat: { label: 'Everyone in the batch is level', tone: 'badge-neutral' },
  none: { label: 'No coding activity yet', tone: 'badge-neutral' }
};

/**
 * The headline coding score, plus the batch comparison that produced it.
 * Shared by the student's own coding page and the recruiter candidate view.
 */
export default function CodingStanding({ coding, compact = false }) {
  if (!coding) return null;
  const mode = MODE_COPY[coding.mode] || MODE_COPY.none;
  const rank = coding.cohortRank;

  return (
    <Card className="p-5">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <ScoreRing value={coding.strength} size={compact ? 84 : 96} stroke={8} sublabel="/ 10" />
          <div>
            <Badge tone={mode.tone}>{mode.label}</Badge>
            {coding.percentile != null && (
              <p className="mt-2 text-sm">
                Ahead of <span className="font-bold text-ink">{coding.percentile}%</span> of the batch
              </p>
            )}
            {rank?.rank && (
              <p className="mt-0.5 text-xs text-muted">
                Rank <span className="font-mono font-bold text-ink">#{rank.rank}</span> of {rank.of} students with a linked profile
              </p>
            )}
          </div>
        </div>

        <div className="grid flex-1 grid-cols-2 gap-3 sm:grid-cols-4">
          <Metric label="Problems solved" value={coding.solvedCount ?? 0} />
          <Metric label="Problem points" value={coding.volumePoints ?? 0} hint="Weighted by difficulty" />
          <Metric label="Your total" value={coding.raw ?? 0} hint="Volume + contests + streak" />
          <Metric
            label="Batch average"
            value={coding.cohortAverageRaw ?? '—'}
            hint={coding.cohortSize ? `Across ${coding.cohortSize} students` : 'Not enough data'}
          />
        </div>
      </div>

      {coding.mode === 'relative' && coding.cohortAverageRaw > 0 && (
        <p className="mt-4 flex items-start gap-2 border-t border-[rgb(var(--line)/0.08)] pt-3.5 text-xs leading-relaxed text-muted">
          <Icon name="info" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />
          Your score is your standing in the batch, not a fixed target. The average student scores 5/10;
          you are on <strong className="text-ink">{coding.raw}</strong> points against a batch average of{' '}
          <strong className="text-ink">{coding.cohortAverageRaw}</strong>.
        </p>
      )}
    </Card>
  );
}

function Metric({ label, value, hint }) {
  return (
    <div className="rounded-xl border border-[rgb(var(--line)/0.1)] px-3 py-2.5">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-faint">{label}</p>
      <p className="mt-0.5 font-mono text-lg font-bold tabular-nums">{value}</p>
      {hint && <p className="mt-0.5 text-[10px] leading-tight text-faint">{hint}</p>}
    </div>
  );
}

/** Per-language points and score, both auto-detected from the platforms. */
export function LanguageBreakdown({ breakdown = [], title = 'Languages detected from your solves' }) {
  if (!breakdown.length) return null;

  return (
    <Card className="p-5">
      {title && (
        <div className="mb-4 flex items-center gap-2">
          <Icon name="code" className="h-4 w-4 text-brand" />
          <h3 className="text-sm font-semibold">{title}</h3>
        </div>
      )}

      <div className="space-y-4">
        {breakdown.map((language) => (
          <div key={language.slug}>
            <SkillMeter name={language.name} score={language.score} accent={language.accent} />
            <p className="mt-1 text-[11px] text-faint">
              {language.points} problem points
              {language.percentile != null
                ? ` · ahead of ${language.percentile}% of the ${language.cohortSize} students who write it`
                : language.cohortSize > 1
                  ? ` · only ${language.cohortSize} students use it, so this is an absolute score`
                  : ' · nobody else in the batch uses it yet'}
            </p>
          </div>
        ))}
      </div>
    </Card>
  );
}

/** The hardest individual problems, when the platform exposes them. */
export function HardestProblems({ problems = [] }) {
  if (!problems.length) return null;
  return (
    <div className="mt-4 border-t border-[rgb(var(--line)/0.08)] pt-3.5">
      <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-faint">Hardest problems solved</p>
      <ul className="space-y-1.5">
        {problems.slice(0, 5).map((problem) => (
          <li key={problem.id} className="flex items-center gap-2 text-xs">
            <span className="truncate text-muted">{problem.name}</span>
            {problem.rating && (
              <span className="shrink-0 font-mono text-[10px] text-faint">{problem.rating}</span>
            )}
            <span
              className="ml-auto shrink-0 font-mono text-[11px] font-bold"
              style={{ color: scoreColor(Math.min(10, problem.points)) }}
            >
              +{problem.points}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
