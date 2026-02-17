import { useEffect, useState } from 'react'
import { API_URL } from '../lib/config'
import { useAuth } from '../lib/AuthContext.jsx'

export default function Projects(){
  const { user } = useAuth()
  const studentId = user?.id
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const [form, setForm] = useState({
    name: '',
    role: '',
    stack: '',
    repo: '',
    description: ''
  })

  useEffect(() => {
    if (!studentId) return
    const load = async () => {
      try {
        setLoading(true)
        setError(null)
        const res = await fetch(`${API_URL}/api/projects/student/${studentId}`)
        const json = await res.json()
        setProjects(Array.isArray(json) ? json : [])
      } catch (err) {
        console.error(err)
        setError('Failed to load projects')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [studentId])

  async function handleSubmit(e){
    e.preventDefault()
    if (!studentId) return
    try {
      setSaving(true)
      setError(null)
      if (!form.name.trim()) {
        setError('Project name is required')
        setSaving(false)
        return
      }
      if (!form.description.trim() || form.description.trim().split(/\s+/).length < 10) {
        setError('Please add at least a few words describing the project (10+ words).')
        setSaving(false)
        return
      }
      const body = {
        studentId,
        name: form.name,
        role: form.role,
        stack: form.stack,
        repo: form.repo,
        description: form.description
      }
      const res = await fetch(`${API_URL}/api/projects/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Analysis failed')
      setProjects(prev => [json, ...prev])
      setForm({ name:'', role:'', stack:'', repo:'', description:'' })
    } catch (err) {
      console.error(err)
      setError('Failed to analyze project')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="card p-6 space-y-3">
        <div className="text-sm text-gray-600 mb-1">Add a project for analysis</div>
        {error && <div className="text-xs text-red-600">{error}</div>}
        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
          <div>
            <label className="text-xs text-gray-600">Project name</label>
            <input
              className="w-full border border-gray-300 rounded px-3 py-2"
              value={form.name}
              onChange={e=>setForm({...form, name:e.target.value})}
              placeholder="e.g., Placement Tracker"
            />
          </div>
          <div>
            <label className="text-xs text-gray-600">Role focus</label>
            <input
              className="w-full border border-gray-300 rounded px-3 py-2"
              value={form.role}
              onChange={e=>setForm({...form, role:e.target.value})}
              placeholder="e.g., Fullstack, Backend, ML"
            />
          </div>
          <div className="md:col-span-2">
            <label className="text-xs text-gray-600">Tech stack</label>
            <input
              className="w-full border border-gray-300 rounded px-3 py-2"
              value={form.stack}
              onChange={e=>setForm({...form, stack:e.target.value})}
              placeholder="React, Node, MongoDB"
            />
          </div>
          <div className="md:col-span-2">
            <label className="text-xs text-gray-600">Repo URL (optional)</label>
            <input
              className="w-full border border-gray-300 rounded px-3 py-2"
              value={form.repo}
              onChange={e=>setForm({...form, repo:e.target.value})}
              placeholder="https://github.com/..."
            />
          </div>
          <div className="md:col-span-2">
            <label className="text-xs text-gray-600">Short description</label>
            <textarea
              rows={3}
              className="w-full border border-gray-300 rounded px-3 py-2"
              value={form.description}
              onChange={e=>setForm({...form, description:e.target.value})}
              placeholder="What problem does it solve? How is it built? Any real users or deployments?"
            />
          </div>
          <div className="md:col-span-2 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 bg-black text-white rounded text-sm disabled:opacity-60"
            >
              {saving ? 'Analyzing...' : 'Analyze project'}
            </button>
          </div>
        </form>
        <div className="text-[11px] text-gray-500">
          We score complexity, authenticity, and impact from your description and stack, and suggest improvements.
        </div>
      </div>

      {loading ? (
        <div className="text-sm text-gray-600">Loading projects...</div>
      ) : projects.length === 0 ? (
        <div className="text-sm text-gray-600">No projects analyzed yet. Add one above.</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {projects.map(p => (
            <div key={p._id} className="card p-6 space-y-3">
              <div className="flex items-center justify-between">
                <div className="font-semibold">{p.name}</div>
                {p.repo && (
                  <a className="text-sm underline text-black" href={p.repo} target="_blank" rel="noreferrer">Repo</a>
                )}
              </div>
              <div className="text-sm text-gray-600">{p.role} {p.stack?.length ? `• ${p.stack.join(', ')}` : ''}</div>
              <div className="space-y-2">
                <Metric label="Complexity" value={p.complexity} />
                <Metric label="Authenticity" value={p.authenticity} />
                <Metric label="Impact" value={p.impact} />
              </div>
              <div>
                <div className="text-sm text-gray-600 mb-2">Evolution</div>
                <div className="flex items-center gap-2">
                  {['Basic','Advanced','Complex'].map((s,i)=> (
                    <div key={i} className={`px-3 py-1 rounded-full border ${i < Math.round((p.complexity || 0)/40) ? 'bg-black text-white border-black':'bg-white text-black border-gray-200'}`}>{s}</div>
                  ))}
                </div>
              </div>
              {p.suggestions && p.suggestions.length > 0 && (
                <div>
                  <div className="text-xs text-gray-500 mb-1">Suggestions</div>
                  <ul className="text-xs text-gray-700 list-disc list-inside space-y-0.5">
                    {p.suggestions.map((s,idx)=>(
                      <li key={idx}>{s.text}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function Metric({ label, value }){
  return (
    <div>
      <div className="flex items-center justify-between text-sm"><span className="text-gray-700">{label}</span><span className="font-medium">{value}</span></div>
      <div className="h-2 bg-gray-200 rounded"><div className="h-2 bg-black rounded" style={{ width: `${value}%` }} /></div>
    </div>
  )
}
