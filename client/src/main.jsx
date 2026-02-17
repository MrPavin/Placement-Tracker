import React from 'react'
import ReactDOM from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import './index.css'
import App from './App.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Coding from './pages/Coding.jsx'
import Projects from './pages/Projects.jsx'
import Certifications from './pages/Certifications.jsx'
import Recruiter from './pages/Recruiter.jsx'
import Interviews from './pages/Interviews.jsx'
import Login from './pages/Login.jsx'
import Signup from './pages/Signup.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import { AuthProvider } from './lib/AuthContext.jsx'

const router = createBrowserRouter([
  {
    path: '/',
    element: <App />,
    children: [
      { index: true, element: <ProtectedRoute role="student"><Dashboard /></ProtectedRoute> },
      { path: 'coding', element: <ProtectedRoute role="student"><Coding /></ProtectedRoute> },
      { path: 'projects', element: <ProtectedRoute role="student"><Projects /></ProtectedRoute> },
      { path: 'certifications', element: <ProtectedRoute role="student"><Certifications /></ProtectedRoute> },
      { path: 'interviews', element: <ProtectedRoute role="student"><Interviews /></ProtectedRoute> },
      { path: 'recruiter', element: <ProtectedRoute role="recruiter"><Recruiter /></ProtectedRoute> }
    ]
  },
  {
    path: '/login',
    element: <Login />
  },
  {
    path: '/signup',
    element: <Signup />
  }
])

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  </React.StrictMode>
)
