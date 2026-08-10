import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Shell from './components/Shell.jsx';
import { LoadingBlock } from './components/ui.jsx';
import { useAuth } from './lib/auth.jsx';

import Landing from './pages/Landing.jsx';
import Login from './pages/Login.jsx';
import Signup from './pages/Signup.jsx';
import NotFound from './pages/NotFound.jsx';

import StudentDashboard from './pages/student/Dashboard.jsx';
import StudentSkills from './pages/student/Skills.jsx';
import StudentCertificates from './pages/student/Certificates.jsx';
import StudentCoding from './pages/student/Coding.jsx';
import StudentProjects from './pages/student/Projects.jsx';
import StudentOffers from './pages/student/Offers.jsx';
import StudentProfile from './pages/student/Profile.jsx';

import RecruiterDashboard from './pages/recruiter/Dashboard.jsx';
import RecruiterSearch from './pages/recruiter/Search.jsx';
import RecruiterCandidate from './pages/recruiter/Candidate.jsx';
import RecruiterPipeline from './pages/recruiter/Pipeline.jsx';
import RecruiterOffers from './pages/recruiter/Offers.jsx';

/** Sends a signed-in user to their own portal. */
const homeFor = (user) => (user?.role === 'recruiter' ? '/recruiter' : '/student');

function RequireRole({ role, children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <LoadingBlock label="Restoring your session" />;
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  if (user.role !== role) return <Navigate to={homeFor(user)} replace />;
  return children;
}

function PublicOnly({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingBlock label="Loading" />;
  if (user) return <Navigate to={homeFor(user)} replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<PublicOnly><Login /></PublicOnly>} />
      <Route path="/signup" element={<PublicOnly><Signup /></PublicOnly>} />

      <Route element={<RequireRole role="student"><Shell /></RequireRole>}>
        <Route path="/student" element={<StudentDashboard />} />
        <Route path="/student/skills" element={<StudentSkills />} />
        <Route path="/student/certificates" element={<StudentCertificates />} />
        <Route path="/student/coding" element={<StudentCoding />} />
        <Route path="/student/projects" element={<StudentProjects />} />
        <Route path="/student/offers" element={<StudentOffers />} />
        <Route path="/student/profile" element={<StudentProfile />} />
      </Route>

      <Route element={<RequireRole role="recruiter"><Shell /></RequireRole>}>
        <Route path="/recruiter" element={<RecruiterDashboard />} />
        <Route path="/recruiter/search" element={<RecruiterSearch />} />
        <Route path="/recruiter/candidates/:id" element={<RecruiterCandidate />} />
        <Route path="/recruiter/pipeline" element={<RecruiterPipeline />} />
        <Route path="/recruiter/offers" element={<RecruiterOffers />} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
