import { Outlet, NavLink } from 'react-router-dom'
import Sidebar from './components/Sidebar.jsx'
import Topbar from './components/Topbar.jsx'

export default function App(){
  return (
    <div className="min-h-screen grid grid-cols-[260px_1fr] bg-white text-black">
      <aside className="border-r border-gray-200"><Sidebar /></aside>
      <main className="flex flex-col">
        <Topbar />
        <div className="p-6 bg-gray-50 min-h-[calc(100vh-64px)]">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
