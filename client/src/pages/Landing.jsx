import { Link } from 'react-router-dom';
import { Icon, Logo } from '../components/Icons.jsx';
import { Card, SkillMeter, Badge } from '../components/ui.jsx';
import { useAuth } from '../lib/auth.jsx';

const SAMPLE = [
  { name: 'Java', score: 8.8, accent: '#f8a13f' },
  { name: 'Data Structures & Algorithms', score: 7.8, accent: '#fbbf24' },
  { name: 'SQL & Databases', score: 7.2, accent: '#e8a33d' },
  { name: 'Backend Engineering', score: 4.6, accent: '#34d399' },
  { name: 'C', score: 2.4, accent: '#7a86b8' }
];

const HOW = [
  {
    icon: 'certificate',
    title: 'Students upload evidence',
    body: 'Certificates, hackathon wins, shipped projects, and LeetCode or GeeksforGeeks handles. Each upload is auto-classified into the skills it actually proves.'
  },
  {
    icon: 'target',
    title: 'Every skill gets scored out of 10',
    body: 'Four evidence channels are weighted into one number. A claim with nothing behind it is capped at 4/10 and flagged, so the ranking means something.'
  },
  {
    icon: 'search',
    title: 'Recruiters search by category',
    body: 'Pick Java and get every student ranked by their Java score, highest first. Open a profile for the full picture, then hire in one click.'
  }
];

const CHANNELS = [
  { label: 'Coding platforms', weight: 'up to 45%', icon: 'code', body: 'Problems solved, difficulty mix, contest rating and streak.' },
  { label: 'Projects', weight: 'up to 44%', icon: 'folder', body: 'Shipped work using the skill, weighted by repo, demo and depth.' },
  { label: 'Certificates', weight: 'up to 30%', icon: 'certificate', body: 'Tiered by issuer, with wins ranked above participation.' },
  { label: 'Self-assessment', weight: 'up to 26%', icon: 'user', body: 'What the student claims - capped hard without backing evidence.' }
];

export default function Landing() {
  const { user } = useAuth();
  const portal = user ? (user.role === 'recruiter' ? '/recruiter' : '/student') : null;

  return (
    <div className="min-h-screen">
      {/* Nav */}
      <header className="sticky top-0 z-40 border-b border-[rgb(var(--line)/0.08)] bg-[rgb(var(--canvas)/0.7)] backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-5">
          <Link to="/" className="flex items-center gap-2.5">
            <Logo className="h-8 w-8" />
            <span className="text-[15px] font-bold tracking-tight">
              Placement <span className="gradient-text">Tracker</span>
            </span>
          </Link>
          <div className="flex items-center gap-2">
            {portal ? (
              <Link to={portal} className="btn-primary btn-sm">
                Go to your portal <Icon name="arrow" className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn-ghost btn-sm">Sign in</Link>
                <Link to="/signup" className="btn-primary btn-sm">Get started</Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="grid-bg pointer-events-none absolute inset-0 opacity-60 [mask-image:radial-gradient(60%_50%_at_50%_0%,#000,transparent)]" />
        <div className="relative mx-auto grid w-full max-w-6xl gap-12 px-5 py-16 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:py-24">
          <div className="animate-fade-up">
            <Badge tone="badge-brand" className="mb-5">
              <Icon name="spark" className="h-3.5 w-3.5" />
              Evidence-scored talent, not self-reported résumés
            </Badge>
            <h1 className="text-balance text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
              Hire on what students
              <br />
              can <span className="gradient-text">actually prove</span>.
            </h1>
            <p className="mt-6 max-w-xl text-[17px] leading-relaxed text-muted">
              Students upload certificates, projects and coding profiles. Every skill is scored out of 10 from
              real evidence. Recruiters pick a category — Java, React, Machine Learning — and get a ranked
              shortlist in seconds.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/signup" className="btn-primary btn-lg">
                Create your profile <Icon name="arrow" className="h-4 w-4" />
              </Link>
              <Link to="/login" className="btn-ghost btn-lg">
                <Icon name="briefcase" className="h-4 w-4" /> I'm hiring
              </Link>
            </div>
            <p className="mt-5 text-xs text-faint">
              Try the demo — <span className="font-mono text-muted">recruiter@demo.com</span> or{' '}
              <span className="font-mono text-muted">arjun@demo.com</span>, password{' '}
              <span className="font-mono text-muted">password123</span>
            </p>
          </div>

          {/* Live-looking profile preview */}
          <div className="relative animate-fade-up [animation-delay:.12s]">
            <div className="absolute -inset-6 -z-10 rounded-[3rem] bg-gradient-to-br from-brand/25 via-violet2/15 to-transparent blur-3xl" />
            <Card className="gradient-border overflow-hidden p-6">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-brand to-violet2 text-base font-bold text-white">
                    AM
                  </span>
                  <div>
                    <p className="font-semibold leading-tight">Arjun Menon</p>
                    <p className="text-xs text-muted">B.E. CSE · 2026 · Coimbatore</p>
                  </div>
                </div>
                <Badge tone="badge-success">
                  <Icon name="shield" className="h-3 w-3" /> 80 ready
                </Badge>
              </div>

              <div className="mt-6 space-y-4">
                {SAMPLE.map((skill) => (
                  <SkillMeter key={skill.name} {...skill} />
                ))}
              </div>

              <div className="mt-6 flex items-center gap-2 rounded-xl border border-[rgb(var(--line)/0.1)] bg-[rgb(var(--line)/0.04)] px-3.5 py-3">
                <Icon name="info" className="h-4 w-4 shrink-0 text-brand" />
                <p className="text-xs leading-relaxed text-muted">
                  Java 8.8 is backed by <strong className="text-ink">612 LeetCode problems</strong>, an Oracle
                  certification and 2 Spring Boot projects.
                </p>
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto w-full max-w-6xl px-5 py-16">
        <div className="mb-10 text-center">
          <h2 className="text-3xl font-bold tracking-tight">How the score is built</h2>
          <p className="mx-auto mt-3 max-w-2xl text-muted">
            Anyone can write "expert in Java" on a résumé. Here that claim has to survive four independent
            checks before it turns into a number a recruiter can sort by.
          </p>
        </div>

        <div className="stagger grid gap-5 md:grid-cols-3">
          {HOW.map((step, index) => (
            <Card key={step.title} hover className="p-6">
              <div className="mb-4 flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand/12 text-brand ring-1 ring-brand/25">
                  <Icon name={step.icon} className="h-5 w-5" />
                </span>
                <span className="font-mono text-xs font-bold text-faint">0{index + 1}</span>
              </div>
              <h3 className="text-base font-semibold">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{step.body}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* Channels */}
      <section className="mx-auto w-full max-w-6xl px-5 pb-16">
        <Card className="overflow-hidden">
          <div className="grid gap-px bg-[rgb(var(--line)/0.08)] sm:grid-cols-2 lg:grid-cols-4">
            {CHANNELS.map((channel) => (
              <div key={channel.label} className="bg-[rgb(var(--surface))] p-6">
                <Icon name={channel.icon} className="h-5 w-5 text-brand" />
                <p className="mt-3.5 text-sm font-semibold">{channel.label}</p>
                <p className="mt-0.5 font-mono text-xs font-bold text-brand">{channel.weight}</p>
                <p className="mt-2.5 text-xs leading-relaxed text-muted">{channel.body}</p>
              </div>
            ))}
          </div>
        </Card>
      </section>

      {/* Split CTA */}
      <section className="mx-auto w-full max-w-6xl px-5 pb-24">
        <div className="grid gap-5 md:grid-cols-2">
          <Card hover className="relative overflow-hidden p-8">
            <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-brand/15 blur-3xl" />
            <Icon name="user" className="h-7 w-7 text-brand" />
            <h3 className="mt-4 text-xl font-bold">For students</h3>
            <p className="mt-2.5 text-sm leading-relaxed text-muted">
              Turn scattered certificates and side projects into one profile recruiters can rank. See exactly
              which evidence is missing and what it would add to each score.
            </p>
            <Link to="/signup?role=student" className="btn-primary mt-6">
              Build my profile <Icon name="arrow" className="h-4 w-4" />
            </Link>
          </Card>

          <Card hover className="relative overflow-hidden p-8">
            <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-violet2/15 blur-3xl" />
            <Icon name="briefcase" className="h-7 w-7 text-violet2" />
            <h3 className="mt-4 text-xl font-bold">For recruiters</h3>
            <p className="mt-2.5 text-sm leading-relaxed text-muted">
              Filter a whole batch down to the three people worth interviewing. Search one skill or a full role
              profile, compare side by side, then send the offer.
            </p>
            <Link to="/signup?role=recruiter" className="btn-soft mt-6">
              Start hiring <Icon name="arrow" className="h-4 w-4" />
            </Link>
          </Card>
        </div>
      </section>

      <footer className="border-t border-[rgb(var(--line)/0.08)] py-8">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-3 px-5 text-xs text-faint sm:flex-row">
          <span className="flex items-center gap-2">
            <Logo className="h-5 w-5" /> Placement Tracker
          </span>
          <span>Built for campus placement teams.</span>
        </div>
      </footer>
    </div>
  );
}
