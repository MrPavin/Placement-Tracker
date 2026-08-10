import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Icon, Logo } from './Icons.jsx';
import { Avatar, Badge } from './ui.jsx';
import { useAuth } from '../lib/auth.jsx';
import { api } from '../lib/api.js';
import { relativeTime } from '../lib/format.js';

const STUDENT_NAV = [
  { to: '/student', end: true, label: 'Dashboard', icon: 'dashboard' },
  { to: '/student/skills', label: 'My Skills', icon: 'spark' },
  { to: '/student/certificates', label: 'Certificates', icon: 'certificate' },
  { to: '/student/coding', label: 'Coding Profiles', icon: 'code' },
  { to: '/student/projects', label: 'Projects', icon: 'folder' },
  { to: '/student/offers', label: 'Offers', icon: 'briefcase' },
  { to: '/student/profile', label: 'Profile', icon: 'user' }
];

const RECRUITER_NAV = [
  { to: '/recruiter', end: true, label: 'Dashboard', icon: 'dashboard' },
  { to: '/recruiter/search', label: 'Talent Search', icon: 'search' },
  { to: '/recruiter/pipeline', label: 'Pipeline', icon: 'layers' },
  { to: '/recruiter/offers', label: 'Offers', icon: 'briefcase' }
];

export default function Shell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const nav = user?.role === 'recruiter' ? RECRUITER_NAV : STUDENT_NAV;

  useEffect(() => { setMobileOpen(false); }, [location.pathname]);

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[16rem_1fr]">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 border-r border-[rgb(var(--line)/0.1)] bg-[rgb(var(--surface))]
          transition-transform duration-300 lg:static lg:translate-x-0 lg:bg-transparent
          ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="flex h-full flex-col p-4">
          <NavLink to={user?.role === 'recruiter' ? '/recruiter' : '/student'} className="mb-7 flex items-center gap-2.5 px-1">
            <Logo className="h-9 w-9" />
            <div className="leading-tight">
              <div className="text-[15px] font-bold tracking-tight">Placement</div>
              <div className="-mt-0.5 text-[15px] font-bold tracking-tight gradient-text">Tracker</div>
            </div>
          </NavLink>

          <nav className="flex flex-1 flex-col gap-1">
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              >
                <Icon name={item.icon} className="h-[18px] w-[18px]" />
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="mt-4 rounded-2xl border border-[rgb(var(--line)/0.1)] bg-[rgb(var(--line)/0.04)] p-3">
            <div className="flex items-center gap-2.5">
              <Avatar name={user?.name} color={user?.avatarColor} size={36} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{user?.name}</p>
                <p className="truncate text-[11px] capitalize text-faint">
                  {user?.role === 'recruiter' ? user?.company || 'Recruiter' : 'Student'}
                </p>
              </div>
            </div>
            <button onClick={handleLogout} className="btn-ghost btn-sm mt-2.5 w-full">
              <Icon name="logout" className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        </div>
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Main column */}
      <div className="flex min-w-0 flex-col">
        <Topbar onMenu={() => setMobileOpen((open) => !open)} />
        <main className="flex-1 px-4 pb-16 pt-6 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}

function Topbar({ onMenu }) {
  const { user } = useAuth();
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || 'dark');

  const applyTheme = (next) => {
    setTheme(next);
    document.documentElement.classList.toggle('dark', next === 'dark');
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('pt-theme', next); } catch { /* storage blocked */ }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[rgb(var(--line)/0.09)] bg-[rgb(var(--canvas)/0.72)] backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-3 px-4 sm:px-6 lg:px-8">
        <button onClick={onMenu} className="btn-ghost btn-sm !px-2 lg:hidden" aria-label="Toggle navigation">
          <Icon name="menu" className="h-5 w-5" />
        </button>

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm text-muted">
            Welcome back, <span className="font-semibold text-ink">{user?.name?.split(' ')[0]}</span>
          </p>
        </div>

        <NotificationBell />

        <button
          onClick={() => applyTheme(theme === 'dark' ? 'light' : 'dark')}
          className="btn-ghost btn-sm !px-2"
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
        >
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} className="h-[18px] w-[18px]" />
        </button>
      </div>
    </header>
  );
}

function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState({ items: [], unread: 0 });
  const ref = useRef(null);

  const load = () => api.get('/notifications').then(setData).catch(() => {});

  useEffect(() => {
    load();
    const timer = setInterval(load, 45000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onClick = (event) => {
      if (ref.current && !ref.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  const markAll = async () => {
    await api.put('/notifications/read-all');
    load();
  };

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((value) => !value)}
        className="btn-ghost btn-sm relative !px-2"
        aria-label={`Notifications${data.unread ? `, ${data.unread} unread` : ''}`}
      >
        <Icon name="bell" className="h-[18px] w-[18px]" />
        {data.unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">
            {data.unread > 9 ? '9+' : data.unread}
          </span>
        )}
      </button>

      {open && (
        <div className="card animate-pop-in absolute right-0 top-11 z-50 w-[min(22rem,calc(100vw-2rem))] overflow-hidden">
          <div className="flex items-center justify-between border-b border-[rgb(var(--line)/0.1)] px-4 py-3">
            <span className="text-sm font-semibold">Notifications</span>
            {data.unread > 0 && (
              <button onClick={markAll} className="text-xs font-medium text-brand hover:underline">
                Mark all read
              </button>
            )}
          </div>
          <div className="max-h-80 overflow-y-auto">
            {data.items.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-faint">Nothing here yet.</p>
            ) : (
              data.items.map((item) => (
                <button
                  key={item._id}
                  onClick={async () => { await api.put(`/notifications/${item._id}/read`); load(); }}
                  className={`block w-full border-b border-[rgb(var(--line)/0.07)] px-4 py-3 text-left transition-colors last:border-0 hover:bg-[rgb(var(--line)/0.05)] ${
                    item.read ? '' : 'bg-brand/[0.06]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className={`text-sm ${item.read ? 'text-muted' : 'font-semibold text-ink'}`}>{item.title}</span>
                    {!item.read && <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />}
                  </div>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted">{item.message}</p>
                  <p className="mt-1 text-[11px] text-faint">{relativeTime(item.createdAt)}</p>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function RoleBadge({ role }) {
  return (
    <Badge tone={role === 'recruiter' ? 'badge-brand' : 'badge-success'}>
      {role === 'recruiter' ? 'Recruiter' : 'Student'}
    </Badge>
  );
}
