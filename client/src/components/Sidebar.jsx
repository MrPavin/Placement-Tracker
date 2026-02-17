import { NavLink } from 'react-router-dom'

const linkClass = ({ isActive }) => `block px-4 py-2 rounded-md border ${isActive ? 'bg-black text-white border-black' : 'bg-white text-black border-gray-200 hover:bg-gray-100'}`

export default function Sidebar(){
  return (
    <div className="sidebar p-4 space-y-3">
      <div className="text-xl font-semibold mb-4">Placement Tracker</div>
      <nav className="space-y-2">
        <NavLink to="/" end className={linkClass}>Dashboard</NavLink>
        <NavLink to="/coding" className={linkClass}>Coding Analysis</NavLink>
        <NavLink to="/projects" className={linkClass}>Project Analysis</NavLink>
        <NavLink to="/certifications" className={linkClass}>Certification Analysis</NavLink>
        <NavLink to="/interviews" className={linkClass}>Interview Tracking</NavLink>
        <NavLink to="/recruiter" className={linkClass}>Recruiter Portal</NavLink>
      </nav>
    </div>
  )
}
