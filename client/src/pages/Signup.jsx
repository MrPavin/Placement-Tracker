import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { API_URL } from '../lib/config';
import { useAuth } from '../lib/AuthContext.jsx';

export default function Signup(){
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name:'', email:'', password:'', role:'student' });
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      setError(null);
      if (!form.name.trim() || !form.email.trim() || !form.password.trim()) {
        setLoading(false);
        setError('Name, email, and password are required');
        return;
      }
      if (form.password.length < 6) {
        setLoading(false);
        setError('Password should be at least 6 characters');
        return;
      }
      const res = await fetch(`${API_URL}/api/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Signup failed');
      login(data.token, data.user);
      if (data.user.role === 'recruiter') navigate('/recruiter');
      else navigate('/');
    } catch (err) {
      setError(err.message || 'Signup failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="w-full max-w-md bg-white border border-gray-200 rounded-lg p-6 space-y-4">
        <div className="text-xl font-semibold">Sign up</div>
        {error && <div className="text-sm text-red-600">{error}</div>}
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="text-xs text-gray-600">Name</label>
            <input
              className="w-full border border-gray-300 rounded px-3 py-2"
              value={form.name}
              onChange={e=>setForm({...form, name:e.target.value})}
            />
          </div>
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
          <div>
            <label className="text-xs text-gray-600">I am a</label>
            <select
              className="w-full border border-gray-300 rounded px-3 py-2"
              value={form.role}
              onChange={e=>setForm({...form, role:e.target.value})}
            >
              <option value="student">Student</option>
              <option value="recruiter">Recruiter</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-black text-white rounded px-3 py-2 text-sm disabled:opacity-60"
          >
            {loading ? 'Creating account...' : 'Sign up'}
          </button>
        </form>
        <div className="text-xs text-gray-600">
          Already have an account? <Link to="/login" className="underline">Login</Link>
        </div>
      </div>
    </div>
  );
}
