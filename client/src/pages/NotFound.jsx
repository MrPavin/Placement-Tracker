import { Link } from 'react-router-dom';
import { Icon, Logo } from '../components/Icons.jsx';
import { useAuth } from '../lib/auth.jsx';

export default function NotFound() {
  const { user } = useAuth();
  const home = user ? (user.role === 'recruiter' ? '/recruiter' : '/student') : '/';

  return (
    <div className="grid min-h-screen place-items-center px-5 text-center">
      <div className="animate-fade-up">
        <Logo className="mx-auto h-12 w-12" />
        <p className="mt-8 font-mono text-6xl font-extrabold gradient-text">404</p>
        <h1 className="mt-4 text-2xl font-bold tracking-tight">This page doesn't exist</h1>
        <p className="mx-auto mt-2 max-w-sm text-sm text-muted">
          The link may be out of date, or the page moved somewhere else.
        </p>
        <Link to={home} className="btn-primary mt-8">
          <Icon name="arrow-left" className="h-4 w-4" /> Back to safety
        </Link>
      </div>
    </div>
  );
}
