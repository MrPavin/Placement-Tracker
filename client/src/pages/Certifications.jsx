import { useEffect, useMemo, useState } from 'react'
import { API_URL } from '../lib/config'
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, BarChart, Bar, CartesianGrid } from 'recharts'
import { useAuth } from '../lib/AuthContext.jsx'

export default function Certifications(){
  const { user } = useAuth()
  const studentId = user?.id
  const [list, setList] = useState([])
  const [summary, setSummary] = useState({ overall:0, subjects:{}, counts:{}, timeline:[] })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [form, setForm] = useState({ name:'', organization:'', date:'', category:'', subject:'', extractedText:'' })
  const [file, setFile] = useState(null)
  const [analyzing, setAnalyzing] = useState(false)

  const load = async () => {
    if (!studentId) return
    try {
      const res = await fetch(`${API_URL}/api/certifications/student/${studentId}`)
      const data = await res.json()
      setList(data.certificates || [])
      setSummary(data.summary || { overall:0, subjects:{}, counts:{}, timeline:[] })
    } catch (err) {
      console.error(err)
      setError('Failed to load certifications')
    }
  }
  useEffect(()=>{ load() },[studentId])

  const onAnalyze = async () => {
    try {
      setAnalyzing(true)
      const res = await fetch(`${API_URL}/api/certifications/analyze`,{ method:'POST', headers:{ 'Content-Type':'application/json' }, body: JSON.stringify({ text: form.extractedText || `${form.name} ${form.organization}` }) })
      const data = await res.json()
      setForm(f => ({ ...f, category: data.category, subject: data.subject }))
    } finally { setAnalyzing(false) }
  }

  const onUpload = async (e) => {
    e.preventDefault()
    if (!studentId) {
      setError('Missing student identity; please re-login')
      return
    }
    if(!file) {
      setError('Select a certificate file to upload')
      return
    }
    if (!form.name.trim() || !form.organization.trim() || !form.date) {
      setError('Name, organization, and date are required')
      return
    }
    setLoading(true)
    try {
      setError(null)
      const fd = new FormData()
      fd.append('file', file)
      fd.append('studentId', studentId)
      Object.entries(form).forEach(([k,v])=> v!=null && fd.append(k, v))
      const res = await fetch(`${API_URL}/api/certifications/upload`,{ method:'POST', body: fd })
      const data = await res.json()
      if(data.error) throw new Error(data.error)
      setForm({ name:'', organization:'', date:'', category:'', subject:'', extractedText:'' })
      setFile(null)
      await load()
    } catch(err){
      console.error(err)
      setError(err.message || 'Upload failed')
    } finally { setLoading(false) }
  }

  const onScore = async (id, category) => {
    const body = category==='Winner' ? { certificateId:id, placement:2 } : { certificateId:id, tier:2 }
    const res = await fetch(`${API_URL}/api/certifications/score`,{ method:'POST', headers:{ 'Content-Type':'application/json' }, body: JSON.stringify(body) })
    await res.json()
    await load()
  }

  const subjectsChart = useMemo(()=> Object.entries(summary.subjects||{}).map(([k,v])=>({ subject:k, score:v })), [summary])
  const timelineData = useMemo(()=> (summary.timeline||[]).map(t=>({ date: new Date(t.date).toLocaleDateString(), score: t.score })), [summary])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card p-6">
          <div className="text-sm text-gray-600 mb-3">Upload Certification</div>
          {error && <div className="text-xs text-red-600 mb-2">{error}</div>}
          <form onSubmit={onUpload} className="space-y-3">
            <input className="w-full border border-gray-300 rounded px-3 py-2" placeholder="Certificate Name" value={form.name} onChange={e=>setForm({...form, name:e.target.value})} required />
            <input className="w-full border border-gray-300 rounded px-3 py-2" placeholder="Issuing Organization" value={form.organization} onChange={e=>setForm({...form, organization:e.target.value})} required />
            <input type="date" className="w-full border border-gray-300 rounded px-3 py-2" value={form.date} onChange={e=>setForm({...form, date:e.target.value})} required />
            <div className="grid grid-cols-2 gap-3">
              <input className="border border-gray-300 rounded px-3 py-2" placeholder="Category (optional)" value={form.category} onChange={e=>setForm({...form, category:e.target.value})} />
              <input className="border border-gray-300 rounded px-3 py-2" placeholder="Subject (optional)" value={form.subject} onChange={e=>setForm({...form, subject:e.target.value})} />
            </div>
            <textarea className="w-full border border-gray-300 rounded px-3 py-2" placeholder="Extracted text for AI (optional)" value={form.extractedText} onChange={e=>setForm({...form, extractedText:e.target.value})} rows={3}></textarea>
            <div className="flex items-center gap-2">
              <input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={e=>setFile(e.target.files?.[0]||null)} />
              <button type="button" onClick={onAnalyze} className="px-3 py-2 border rounded bg-white hover:bg-gray-100" disabled={analyzing}>{analyzing? 'Analyzing...':'AI Detect'}</button>
            </div>
            <button type="submit" className="w-full px-4 py-2 bg-black text-white rounded" disabled={loading}>{loading? 'Uploading...':'Upload'}</button>
          </form>
        </div>

        <div className="card p-6 col-span-1 lg:col-span-2">
          <div className="flex items-center justify-between mb-3">
            <div className="text-sm text-gray-600">Overall Certification Score</div>
            <div className="text-3xl font-semibold">{summary.overall || 0}</div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <div className="text-sm text-gray-600 mb-2">Subject-wise Scores</div>
              <div className="h-56">
                <ResponsiveContainer>
                  <BarChart data={subjectsChart}>
                    <CartesianGrid stroke="#f0f0f0" />
                    <XAxis dataKey="subject" tickLine={false} axisLine={{ stroke:'#e5e5e5' }} />
                    <YAxis tickLine={false} axisLine={{ stroke:'#e5e5e5' }} />
                    <Tooltip contentStyle={{ border:'1px solid #e5e5e5', borderRadius:8 }} />
                    <Bar dataKey="score" fill="#000" radius={[4,4,0,0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div>
              <div className="text-sm text-gray-600 mb-2">Impact Timeline</div>
              <div className="h-56">
                <ResponsiveContainer>
                  <LineChart data={timelineData}>
                    <XAxis dataKey="date" tickLine={false} axisLine={{ stroke:'#e5e5e5' }} />
                    <YAxis tickLine={false} axisLine={{ stroke:'#e5e5e5' }} />
                    <Tooltip contentStyle={{ border:'1px solid #e5e5e5', borderRadius:8 }} />
                    <Line type="monotone" dataKey="score" stroke="#000" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="mt-6">
            <div className="text-sm text-gray-600 mb-2">Certificates</div>
            <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-600 border-b border-gray-200">
                  <th className="py-2">Name</th>
                  <th>Organization</th>
                  <th>Category</th>
                  <th>Subject</th>
                  <th>Date</th>
                  <th>Scores</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {list.map((c)=> (
                  <tr key={c._id} className="border-b border-gray-100">
                    <td className="py-2">{c.name}</td>
                    <td>{c.organization}</td>
                    <td>
                      <span className={`px-2 py-1 rounded text-xs border ${badgeClass(c.category)}`}>{c.category}</span>
                    </td>
                    <td>{c.subject}</td>
                    <td>{new Date(c.date).toLocaleDateString()}</td>
                    <td>{(c.scores?.overall||0)} / {(c.scores?.subjectScore||0)}</td>
                    <td className="text-right">
                      <button onClick={()=>onScore(c._id, c.category)} className="px-3 py-1 border rounded hover:bg-gray-100">Score</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </div>
        </div>
      </div>

      <div className="card p-6">
        <div className="text-sm text-gray-600 mb-2">Quality vs Quantity</div>
        <p className="text-gray-700 text-sm">Balanced portfolio with emphasis on credible certifications in strong subjects yields better readiness impact than many low-tier participations.</p>
      </div>
    </div>
  )
}

function badgeClass(cat){
  if(cat==='Winner') return 'bg-black text-white border-black'
  if(cat==='Certification') return 'bg-gray-800 text-white border-gray-800'
  return 'bg-gray-100 text-black border-gray-200'
}
