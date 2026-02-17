import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext.jsx';
import { API_URL } from '../lib/config';

export default function Topbar(){
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [theme, setTheme] = useState(() => {
    if (typeof window === 'undefined') return 'light';
    try {
      const stored = window.localStorage.getItem('theme');
      if (stored === 'light' || stored === 'dark') return stored;
    } catch (err) {
      // ignore storage errors
    }
    return 'light';
  });

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem('theme', theme);
    } catch (err) {
      // ignore storage errors
    }
  }, [theme]);

  const [notifications, setNotifications] = useState([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifLoading, setNotifLoading] = useState(false);

  const userId = user?.id;

  async function loadNotifications(){
    if (!userId) return;
    try {
      setNotifLoading(true);
      const res = await fetch(`${API_URL}/api/notifications/user/${userId}`);
      const json = await res.json();
      setNotifications(Array.isArray(json) ? json : []);
    } catch (err) {
      console.error(err);
    } finally {
      setNotifLoading(false);
    }
  }

  useEffect(() => {
    loadNotifications();
  }, [userId]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const toggleTheme = () => {
    setTheme(prev => (prev === 'dark' ? 'light' : 'dark'));
  };

  const unreadCount = notifications.filter(n => !n.read).length;

  async function markAsRead(id){
    try {
      const res = await fetch(`${API_URL}/api/notifications/${id}/read`, {
        method: 'PUT'
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to update');
      setNotifications(prev => prev.map(n => n._id === id ? json : n));
    } catch (err) {
      console.error(err);
    }
  }

  const name = user?.name || 'User';
  const roleLabel = user?.role === 'recruiter' ? 'Recruiter' : 'Student';

  return (
    <div className="topbar h-16 flex items-center justify-between px-6">
      <div className="text-gray-600">
        Welcome, <span className="font-semibold text-black">{name}</span>
        <span className="ml-2 text-xs px-2 py-0.5 rounded-full border border-gray-300 text-gray-600">{roleLabel}</span>
      </div>
      <div className="flex items-center gap-3">
        <div className="relative">
          <button
            onClick={() => setNotifOpen(o => !o)}
            className="relative text-xs border border-gray-300 rounded-full px-3 py-1 text-gray-700 hover:bg-gray-100 flex items-center gap-1"
          >
            <span>Notifications</span>
            {unreadCount > 0 && (
              <span className="ml-1 inline-flex items-center justify-center w-4 h-4 rounded-full bg-red-500 text-white text-[10px]">
                {unreadCount}
              </span>
            )}
          </button>
          {notifOpen && (
            <div className="absolute right-0 mt-2 w-64 bg-white border border-gray-200 rounded-lg shadow-lg text-xs z-20">
              <div className="px-3 py-2 border-b border-gray-100 flex items-center justify-between">
                <span className="font-semibold text-gray-700">Notifications</span>
                {notifLoading && <span className="text-[10px] text-gray-400">Loading...</span>}
              </div>
              <div className="max-h-64 overflow-y-auto">
                {notifications.length === 0 ? (
                  <div className="px-3 py-3 text-gray-500">No notifications yet.</div>
                ) : notifications.map(n => (
                  <button
                    key={n._id}
                    onClick={() => markAsRead(n._id)}
                    className={`w-full text-left px-3 py-2 border-b border-gray-100 ${n.read ? 'bg-white text-gray-600' : 'bg-gray-50 text-gray-800 font-medium'}`}
                  >
                    <div className="text-[11px] text-gray-500">{new Date(n.createdAt).toLocaleString()}</div>
                    <div>{n.title}</div>
                    <div className="text-[11px] text-gray-600">{n.message}</div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
        <button
          onClick={toggleTheme}
          className="text-xs border border-gray-300 rounded-full px-3 py-1 text-gray-700 hover:bg-gray-100"
        >
          {theme === 'dark' ? 'Light mode' : 'Dark mode'}
        </button>
        <button
          onClick={handleLogout}
          className="ml-3 text-xs border border-gray-300 rounded-full px-3 py-1 text-gray-700 hover:bg-gray-100"
        >
          Logout
        </button>
      </div>
    </div>
  )
}
