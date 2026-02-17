import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { API_URL } from '../lib/config';
import { useAuth } from '../lib/AuthContext.jsx';

export default function Login(){
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email:'', password:'' });
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      setError(null);
      if (!form.email.trim() || !form.password.trim()) {
        setLoading(false);
        setError('Email and password are required');
        return;
      }
      const res = await fetch(`${API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Login failed');
      login(data.token, data.user);
      if (data.user.role === 'recruiter') navigate('/recruiter');
      else navigate('/');
    } catch (err) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="w-full max-w-md bg-white border border-gray-200 rounded-lg p-6 space-y-4">
        <div className="text-xl font-semibold">Login</div>
        {error && <div className="text-sm text-red-600">{error}</div>}
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="text-xs text-gray-600">Email</label>
            <input
              type="email"
              className="w-full border border-gray-300 rounded px-3 py-2"
              value={form.email}
              onChange={e=>setForm({...form, email:e.target.value})}
            />
          </div>
          <div>
            <label className="text-xs text-gray-600">Password</label>
            <input
              type="password"
              className="w-full border border-gray-300 rounded px-3 py-2"
              value={form.password}
              onChange={e=>setForm({...form, password:e.target.value})}
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-black text-white rounded px-3 py-2 text-sm disabled:opacity-60"
          >
            {loading ? 'Logging in...' : 'Login'}
          </button>
        </form>
        <div className="text-xs text-gray-600">
          Don&apos;t have an account? <Link to="/signup" className="underline">Sign up</Link>
        </div>
      </div>
    </div>
  );
}
