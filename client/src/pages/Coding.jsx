import { useEffect, useState } from 'react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts'
import { API_URL } from '../lib/config'
import { useAuth } from '../lib/AuthContext.jsx'

export default function Coding(){
  const { user } = useAuth()
  const studentId = user?.id
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const [form, setForm] = useState({
    leetCodeProblems: '',
    leetCodeRating: '',
    codeforcesRating: '',
    contestsAttended: ''
  })
  const [history, setHistory] = useState([])

  async function loadData(){
    if (!studentId) return
    try {
      setLoading(true)
      setError(null)
      const res = await fetch(`${API_URL}/api/coding?studentId=${studentId}`)
      const json = await res.json()
      setData(json)
      setHistory(Array.isArray(json.history) ? json.history : [])
    } catch (err) {
      console.error(err)
      setError('Failed to load coding stats')
      setData(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(()=>{
    loadData()
  },[studentId])

  async function handleSave(e){
    e.preventDefault()
    if (!studentId) return
    try {
      setSaving(true)
      setError(null)
      const hasAnyInput = (
        form.leetCodeProblems.trim?.() ||
        form.leetCodeRating.trim?.() ||
        form.codeforcesRating.trim?.() ||
        form.contestsAttended.trim?.()
      )
      if (!hasAnyInput) {
        setSaving(false)
        setError('Enter at least one platform stat before updating.')
        return
      }
      const body = {
        studentId,
        leetCodeProblems: Number(form.leetCodeProblems) || 0,
        leetCodeRating: Number(form.leetCodeRating) || 0,
        codeforcesRating: Number(form.codeforcesRating) || 0,
        contestsAttended: Number(form.contestsAttended) || 0,
        history: history.map(h => ({
          label: h.label,
          score: Number(h.score) || 0
        }))
      }
      const res = await fetch(`${API_URL}/api/coding`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Save failed')
      setData(json)
      setHistory(Array.isArray(json.history) ? json.history : [])
    } catch (err) {
      console.error(err)
      setError('Failed to save platform stats')
    } finally {
      setSaving(false)
    }
  }

  if(loading && !data) return <div>Loading...</div>
  if(!data) return <div className="text-sm text-gray-600">No coding data yet.</div>
  const topics = Object.entries(data.topics).map(([k,v])=>({ topic:k, score:v }))
  const contests = [
    { date:'2025-06-01', name:'Weekly 401', rank: 1200, delta:+45 },
    { date:'2025-06-15', name:'Weekly 403', rank: 980, delta:+220 },
    { date:'2025-07-01', name:'Weekly 405', rank: 1105, delta:-125 }
  ]
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="card p-6"><div className="text-sm text-gray-600">Overall Coding Score</div><div className="text-3xl font-semibold">{data.score}</div></div>
        <div className="card p-6 md:col-span-2">
          <div className="text-sm text-gray-600 mb-3">DSA Topic Mastery</div>
          <div className="h-56">
            <ResponsiveContainer>
              <BarChart data={topics}>
                <XAxis dataKey="topic" axisLine={{ stroke:'#e5e5e5' }} tickLine={false} />
                <YAxis domain={[0,100]} axisLine={{ stroke:'#e5e5e5' }} tickLine={false} />
                <Tooltip contentStyle={{ border:'1px solid #e5e5e5', borderRadius:8 }} />
                <Bar dataKey="score" fill="#000" radius={[4,4,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="card p-6">
          <div className="text-sm text-gray-600 mb-3">Consistency (Streak)</div>
          <div className="grid grid-cols-14 gap-1">
            {Array.from({ length: 14*5 }).map((_,i)=>{
              const active = i < (data.streakDays || 0)
              return <div key={i} className={`h-3 w-3 ${active? 'bg-black':'bg-gray-200'}`} />
            })}
          </div>
        </div>
        <div className="card p-6 space-y-3">
          <div className="text-sm text-gray-600 mb-1">Platform integrations (manual)</div>
          {error && <div className="text-xs text-red-600">{error}</div>}
          <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
            <div>
              <label className="text-xs text-gray-600">LeetCode problems solved</label>
              <input
                type="number"
                min="0"
                className="w-full border border-gray-300 rounded px-3 py-2"
                value={form.leetCodeProblems}
                onChange={e=>setForm({...form, leetCodeProblems:e.target.value})}
              />
            </div>
            <div>
              <label className="text-xs text-gray-600">LeetCode rating</label>
              <input
                type="number"
                min="0"
                className="w-full border border-gray-300 rounded px-3 py-2"
                value={form.leetCodeRating}
                onChange={e=>setForm({...form, leetCodeRating:e.target.value})}
              />
            </div>
            <div>
              <label className="text-xs text-gray-600">Codeforces rating</label>
              <input
                type="number"
                min="0"
                className="w-full border border-gray-300 rounded px-3 py-2"
                value={form.codeforcesRating}
                onChange={e=>setForm({...form, codeforcesRating:e.target.value})}
              />
            </div>
            <div>
              <label className="text-xs text-gray-600">Rated contests attended</label>
              <input
                type="number"
                min="0"
                className="w-full border border-gray-300 rounded px-3 py-2"
                value={form.contestsAttended}
                onChange={e=>setForm({...form, contestsAttended:e.target.value})}
              />
            </div>
            <div className="md:col-span-2 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 bg-black text-white rounded text-sm disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Update coding stats'}
              </button>
            </div>
          </form>
          <div className="text-[11px] text-gray-500">
            These inputs are used to compute a 0-100 coding score that powers your dashboard growth and recruiter view.
          </div>
        </div>
      </div>

      <div className="card p-6 space-y-3">
        <div className="text-sm text-gray-600 mb-1">Coding progress history</div>
        <div className="overflow-x-auto text-sm">
          <table className="min-w-full text-xs">
            <thead>
              <tr className="border-b border-gray-200 text-gray-500">
                <th className="text-left py-1 pr-3">Label</th>
                <th className="text-left py-1 pr-3">Score (0-100)</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {history.map((h, idx) => (
                <tr key={idx} className="border-b border-gray-100">
                  <td className="py-1 pr-3">
                    <input
                      className="w-full border border-gray-300 rounded px-2 py-1"
                      value={h.label}
                      onChange={e=>setHistory(history.map((row,i)=> i===idx ? { ...row, label:e.target.value } : row))}
                    />
                  </td>
                  <td className="py-1 pr-3">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      className="w-full border border-gray-300 rounded px-2 py-1"
                      value={h.score}
                      onChange={e=>setHistory(history.map((row,i)=> i===idx ? { ...row, score:e.target.value } : row))}
                    />
                  </td>
                  <td className="py-1 pr-3 text-right">
                    <button
                      type="button"
                      className="text-[11px] text-gray-500 hover:text-gray-800"
                      onClick={()=>setHistory(history.filter((_,i)=>i!==idx))}
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
              <tr>
                <td colSpan={3} className="py-2">
                  <button
                    type="button"
                    className="text-[11px] text-gray-700 underline"
                    onClick={()=>setHistory([...history, { label:`P${history.length+1}`, score: data.score || 0 }])}
                  >
                    Add point
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className="text-[11px] text-gray-500">
          History points are used for your dashboard growth timeline and recruiter coding trend.
        </div>
      </div>
    </div>
  )
}
