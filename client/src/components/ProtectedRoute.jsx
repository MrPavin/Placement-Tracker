import { Navigate } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext.jsx';

export default function ProtectedRoute({ children, role }) {
  const { user, loading } = useAuth();

  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) {
    const target = user.role === 'recruiter' ? '/recruiter' : '/';
    return <Navigate to={target} replace />;
  }
  return children;
}
