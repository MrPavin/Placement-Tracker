import { Link } from 'react-router-dom';
import { Logo, Icon } from '../components/Icons.jsx';
import { Card } from '../components/ui.jsx';

const POINTS = [
  'Every skill scored 0-10 from real evidence',
  'Certificates auto-classified into the skills they prove',
  'Recruiters rank candidates by one category in seconds'
];

/** Shared two-column frame for the sign in and sign up screens. */
export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Brand panel */}
      <div className="relative hidden overflow-hidden border-r border-[rgb(var(--line)/0.08)] lg:block">
        <div className="grid-bg absolute inset-0 opacity-50" />
        <div className="absolute -left-24 top-1/4 h-96 w-96 rounded-full bg-brand/20 blur-[100px]" />
        <div className="absolute -right-16 bottom-10 h-80 w-80 rounded-full bg-violet2/20 blur-[100px]" />

        <div className="relative flex h-full flex-col justify-between p-12">
          <Link to="/" className="flex items-center gap-2.5">
            <Logo className="h-9 w-9" />
            <span className="text-base font-bold tracking-tight">
              Placement <span className="gradient-text">Tracker</span>
            </span>
          </Link>

          <div>
            <h2 className="max-w-md text-balance text-4xl font-extrabold leading-tight tracking-tight">
              Proof beats a <span className="gradient-text">résumé bullet</span>.
            </h2>
            <ul className="mt-8 space-y-3.5">
              {POINTS.map((point) => (
                <li key={point} className="flex items-start gap-3 text-sm text-muted">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-success/15 text-success">
                    <Icon name="check" className="h-3 w-3" strokeWidth={2.6} />
                  </span>
                  {point}
                </li>
              ))}
            </ul>
          </div>

          <Card className="p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-faint">Demo accounts</p>
            <div className="mt-2.5 space-y-1.5 font-mono text-xs text-muted">
              <p><span className="text-ink">recruiter@demo.com</span> — recruiter portal</p>
              <p><span className="text-ink">arjun@demo.com</span> — student portal</p>
              <p className="text-faint">password: password123</p>
            </div>
          </Card>
        </div>
      </div>

      {/* Form panel */}
      <div className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-md animate-fade-up">
          <Link to="/" className="mb-8 flex items-center gap-2.5 lg:hidden">
            <Logo className="h-8 w-8" />
            <span className="text-[15px] font-bold tracking-tight">
              Placement <span className="gradient-text">Tracker</span>
            </span>
          </Link>

          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
          <p className="mt-2 text-sm text-muted">{subtitle}</p>

          <div className="mt-8">{children}</div>

          {footer && <div className="mt-6 text-center text-sm text-muted">{footer}</div>}
        </div>
      </div>
    </div>
  );
}
