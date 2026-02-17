import { useEffect, useMemo, useState } from 'react'
import { API_URL } from '../lib/config'
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, BarChart, Bar } from 'recharts'

export default function Recruiter(){
  const [students, setStudents] = useState([])
  const [filters, setFilters] = useState({ min:0, max:100, skill:'', consistency:'', shortlistedOnly:false })
  const [loading, setLoading] = useState(true)
  const [skillSearch, setSkillSearch] = useState({ name:'', minScore: 0 })
  const [skillResults, setSkillResults] = useState([])
  const [skillMeta, setSkillMeta] = useState(null)
  const [skillLoading, setSkillLoading] = useState(false)
  const [skillError, setSkillError] = useState(null)
  const [roleSearch, setRoleSearch] = useState({ roleKey:'backend', minScore: 0 })
  const [roleResults, setRoleResults] = useState([])
  const [roleMeta, setRoleMeta] = useState(null)
  const [roleLoading, setRoleLoading] = useState(false)
  const [roleError, setRoleError] = useState(null)
  const [roleFilters, setRoleFilters] = useState({ availability:'', gradMin:'', gradMax:'' })
  const [selectedStudent, setSelectedStudent] = useState(null)
  const [detail, setDetail] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState(null)

  useEffect(()=>{
    const load = async () => {
      setLoading(true)
      const s = await fetch(`${API_URL}/api/recruiter/students`).then(r=>r.json())
      setStudents(s)
      setLoading(false)
    }
    load()
  },[])

  const handleSkillSearch = async (e) => {
    e.preventDefault()
    if (!skillSearch.name.trim()) return
    try {
      setSkillLoading(true)
      setSkillError(null)
      const params = new URLSearchParams({
        skill: skillSearch.name,
        minScore: String(skillSearch.minScore || 0),
        limit: '50'
      })
      const res = await fetch(`${API_URL}/api/skills/search?${params.toString()}`)
      if (!res.ok) throw new Error('Search failed')
      const data = await res.json()
      setSkillMeta(data.skill)
      setSkillResults(data.candidates || [])
    } catch (err) {
      console.error(err)
      setSkillError('Skill search failed')
    } finally {
      setSkillLoading(false)
    }
  }

  const handleRoleSearch = async (e) => {
    e.preventDefault()
    try {
      setRoleLoading(true)
      setRoleError(null)
      const res = await fetch(`${API_URL}/api/recruiter/role-search`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roleKey: roleSearch.roleKey,
          minScore: roleSearch.minScore,
          limit: 50
        })
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Role search failed')
      setRoleMeta(data.role)
      setRoleResults(data.candidates || [])
    } catch (err) {
      console.error(err)
      setRoleError(err.message || 'Role search failed')
    } finally {
      setRoleLoading(false)
    }
  }

  const filtered = useMemo(()=>{
    return students.filter(s => {
      if (s.score < filters.min || s.score > filters.max) return false
      if (filters.shortlistedOnly && !s.shortlisted) return false
      return true
    })
  },[students, filters])

  const filteredRoleResults = useMemo(() => {
    return roleResults.filter(c => {
      if (!c) return false
      if (roleFilters.availability && c.availability !== roleFilters.availability) return false

      const year = c.graduationYear || null
      const min = roleFilters.gradMin ? Number(roleFilters.gradMin) : null
      const max = roleFilters.gradMax ? Number(roleFilters.gradMax) : null

      if ((min !== null || max !== null) && !year) {
        // If recruiter is filtering by year, hide candidates without a grad year
        return false
      }
      if (min !== null && year !== null && year < min) return false
      if (max !== null && year !== null && year > max) return false

      return true
    })
  }, [roleResults, roleFilters])

  const studentScoreById = useMemo(() => {
    const m = new Map()
    students.forEach(s => {
      m.set(String(s.id), s.score || 0)
    })
    return m
  }, [students])

  const combinedRoleScores = useMemo(() => {
    const map = new Map()
    filteredRoleResults.forEach(c => {
      const overall = studentScoreById.get(String(c.studentId)) || 0
      const roleReadiness = Number(c.roleReadiness) || 0
      const combinedScore = 0.6 * (roleReadiness * 10) + 0.4 * overall
      map.set(String(c.studentId), combinedScore)
    })
    return map
  }, [filteredRoleResults, studentScoreById])

  const topRoleIds = useMemo(() => {
    if (!combinedRoleScores.size) return new Set()
    const arr = Array.from(combinedRoleScores.entries()).map(([id, combinedScore]) => ({ id, combinedScore }))
    arr.sort((a,b) => b.combinedScore - a.combinedScore)
    const topCount = Math.max(1, Math.floor(0.1 * arr.length))
    return new Set(arr.slice(0, topCount).map(x => x.id))
  }, [combinedRoleScores])

  const openDetail = async (student) => {
    setSelectedStudent(student)
    setDetail(null)
    setDetailError(null)
    try {
      setDetailLoading(true)
      const res = await fetch(`${API_URL}/api/recruiter/students/${student.id}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load detail')
      setDetail(data)
    } catch (err) {
      console.error(err)
      setDetailError(err.message || 'Failed to load detail')
    } finally {
      setDetailLoading(false)
    }
  }

  const closeDetail = () => {
    setSelectedStudent(null)
    setDetail(null)
    setDetailError(null)
    setDetailLoading(false)
  }

  const updatePipeline = async (studentId, patch) => {
    try {
      const res = await fetch(`${API_URL}/api/recruiter/students/${studentId}/pipeline`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch)
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Update failed')
      setStudents(prev => prev.map(s => String(s.id) === String(studentId) ? {
        ...s,
        pipelineStage: json.pipelineStage,
        shortlisted: json.shortlisted
      } : s))
      if (detail && String(detail.id) === String(studentId)) {
        setDetail({
          ...detail,
          pipelineStage: json.pipelineStage,
          shortlisted: json.shortlisted
        })
      }
      if (selectedStudent && String(selectedStudent.id) === String(studentId)) {
        setSelectedStudent({
          ...selectedStudent,
          pipelineStage: json.pipelineStage,
          shortlisted: json.shortlisted
        })
      }
    } catch (err) {
      console.error(err)
    }
  }

  const downloadProfilePdf = async () => {
    if (!detail || !selectedStudent) return
    try {
      const w = window.open('', '_blank')
      if (!w) return

      let projects = []
      try {
        const res = await fetch(`${API_URL}/api/projects/student/${selectedStudent.id}`)
        const pj = await res.json()
        if (Array.isArray(pj)) projects = pj
      } catch (err) {
        console.error('Failed to load projects for PDF', err)
      }

      const roleLine = roleMeta ? `Role focus: ${roleMeta.label}` : ''
      const skillsRows = (detail.skills || []).map(s => `
        <tr>
          <td>${s.name || ''}</td>
          <td>${s.category || ''}</td>
          <td>${s.score ?? ''}</td>
          <td>${s.components?.platformPerformance ?? ''}</td>
          <td>${s.components?.projectQuality ?? ''}</td>
          <td>${s.components?.certifications ?? ''}</td>
          <td>${s.components?.consistencyGrowth ?? ''}</td>
        </tr>
      `).join('')
      const projectsRows = projects.map(p => `
        <tr>
          <td>${p.name || ''}</td>
          <td>${p.role || ''}</td>
          <td>${(p.stack || []).join(', ')}</td>
          <td>${p.complexity ?? ''}</td>
          <td>${p.authenticity ?? ''}</td>
          <td>${p.impact ?? ''}</td>
        </tr>
      `).join('')
      const html = `<!doctype html>
  <html>
    <head>
      <meta charset="utf-8" />
      <title>${detail.name || 'Candidate'} - Profile</title>
      <style>
        body { font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; padding: 24px; color: #111827; }
        h1 { font-size: 22px; margin-bottom: 4px; }
        h2 { font-size: 16px; margin-top: 20px; margin-bottom: 4px; }
        p { margin: 2px 0; font-size: 13px; }
        .muted { color: #6b7280; }
        table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 6px; }
        th, td { border: 1px solid #e5e7eb; padding: 4px 6px; text-align: left; }
        th { background: #f9fafb; font-weight: 600; }
        .pill { display: inline-block; padding: 2px 8px; border-radius: 9999px; border: 1px solid #e5e7eb; font-size: 11px; text-transform: capitalize; }
      </style>
    </head>
    <body>
      <h1>${detail.name || 'Candidate profile'}</h1>
      <p class="muted">${detail.email || ''}</p>
      ${roleLine ? `<p class="muted">${roleLine}</p>` : ''}
      <p><strong>Overall placement score:</strong> ${detail.score ?? 'N/A'}</p>

      <h2>Profile</h2>
      <p>${detail.profile?.institution || 'Institution not provided'}</p>
      <p class="muted">${[detail.profile?.degree, detail.profile?.graduationYear && `Class of ${detail.profile.graduationYear}`].filter(Boolean).join(' • ') || 'Education details not provided'}</p>
      <p class="muted">${detail.profile?.location || 'Location not provided'} ${detail.profile?.availability ? ` • <span class="pill">${String(detail.profile.availability).replace('_',' ')}</span>` : ''}</p>

      <h2>Skills</h2>
      ${detail.skills && detail.skills.length ? `
        <table>
          <thead>
            <tr>
              <th>Skill</th>
              <th>Category</th>
              <th>Score</th>
              <th>Platform</th>
              <th>Projects</th>
              <th>Certs</th>
              <th>Consistency</th>
            </tr>
          </thead>
          <tbody>
            ${skillsRows}
          </tbody>
        </table>
      ` : '<p class="muted">No skills recorded.</p>'}

      <h2>Certifications</h2>
      <p><strong>Portfolio score:</strong> ${detail.certSummary?.overall || 0}</p>
      <p class="muted">Winners: ${detail.certSummary?.counts?.Winner || 0} • Certifications: ${detail.certSummary?.counts?.Certification || 0}</p>

      <h2>Coding</h2>
      ${detail.coding ? `
        <p><strong>Overall score:</strong> ${detail.coding.overallScore}</p>
        <p class="muted">Streak: ${detail.coding.streakDays} days</p>
      ` : '<p class="muted">No coding stats recorded.</p>'}

      <h2>Projects</h2>
      ${projects && projects.length ? `
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Role</th>
              <th>Stack</th>
              <th>Complexity</th>
              <th>Authenticity</th>
              <th>Impact</th>
            </tr>
          </thead>
          <tbody>
            ${projectsRows}
          </tbody>
        </table>
      ` : '<p class="muted">No analyzed projects yet.</p>'}
    </body>
  </html>`

      w.document.write(html)
      w.document.close()
      w.focus()
      w.print()
    } catch (err) {
      console.error(err)
    }
  }

  return (
    <div className="space-y-6">
      <div className="card p-6">
        <div className="text-sm text-gray-600 mb-3">Filters</div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div>
            <label className="text-xs text-gray-600">Score Min</label>
            <input type="number" className="w-full border border-gray-300 rounded px-3 py-2" value={filters.min} onChange={e=>setFilters({...filters, min:Number(e.target.value)})} />
          </div>
          <div>
            <label className="text-xs text-gray-600">Score Max</label>
            <input type="number" className="w-full border border-gray-300 rounded px-3 py-2" value={filters.max} onChange={e=>setFilters({...filters, max:Number(e.target.value)})} />
          </div>
          <div>
            <label className="text-xs text-gray-600">Skill (contains)</label>
            <input className="w-full border border-gray-300 rounded px-3 py-2" value={filters.skill} onChange={e=>setFilters({...filters, skill:e.target.value})} placeholder="e.g., Web" />
          </div>
          <div>
            <label className="text-xs text-gray-600">Consistency</label>
            <select className="w-full border border-gray-300 rounded px-3 py-2" value={filters.consistency} onChange={e=>setFilters({...filters, consistency:e.target.value})}>
              <option value="">Any</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
          <div className="flex items-end">
            <label className="flex items-center gap-2 text-xs text-gray-600">
              <input
                type="checkbox"
                className="rounded border-gray-300"
                checked={filters.shortlistedOnly}
                onChange={e=>setFilters({...filters, shortlistedOnly:e.target.checked})}
              />
              Shortlisted only
            </label>
          </div>
        </div>
      </div>

      {loading ? <div>Loading...</div> : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filtered.map(s => (
            <div key={s.id} className="card p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className="text-lg"
                    onClick={()=>updatePipeline(s.id, { shortlisted: !s.shortlisted })}
                    aria-label={s.shortlisted ? 'Unshortlist' : 'Shortlist'}
                  >
                    {s.shortlisted ? '★' : '☆'}
                  </button>
                  <div className="font-semibold">{s.name}</div>
                </div>
                <div className="px-3 py-1 rounded-full bg-black text-white text-sm">{s.score}</div>
              </div>
              {s.profile && (
                <div className="text-xs text-gray-500">
                  {s.profile.institution} {s.profile.degree && `• ${s.profile.degree}`} {s.profile.graduationYear && `• ${s.profile.graduationYear}`}
                </div>
              )}
              <div className="text-sm text-gray-700">Strengths: {s.strengths?.join(', ')}</div>
              <div>
                <div className="text-xs text-gray-600 mb-1">Growth Trend</div>
                <div className="h-16">
                  <ResponsiveContainer>
                    <LineChart data={(s.growth||[]).map((v,i)=>({ i, v }))}>
                      <XAxis dataKey="i" hide />
                      <YAxis hide domain={[0,100]} />
                      <Tooltip contentStyle={{ border:'1px solid #e5e5e5', borderRadius:8 }} />
                      <Line type="monotone" dataKey="v" stroke="#000" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="border border-gray-200 rounded p-3 text-center">
                  <div className="text-xs text-gray-600">Cert. Portfolio</div>
                  <div className="text-lg font-semibold">{s.certSummary?.overall || 0}</div>
                </div>
                <div className="border border-gray-200 rounded p-3 text-center">
                  <div className="text-xs text-gray-600">Winners</div>
                  <div className="text-lg font-semibold">{s.certSummary?.counts?.Winner || 0}</div>
                </div>
                <div className="border border-gray-200 rounded p-3 text-center">
                  <div className="text-xs text-gray-600">Certs</div>
                  <div className="text-lg font-semibold">{s.certSummary?.counts?.Certification || 0}</div>
                </div>
              </div>
              <div>
                <div className="text-xs text-gray-600 mb-2">Subject Heatmap</div>
                <div className="grid grid-cols-3 gap-2">
                  {Object.entries(s.certSummary?.subjects || {}).map(([k,v])=> (
                    <div key={k} className="border border-gray-200 rounded p-2">
                      <div className="text-xs text-gray-700">{k}</div>
                      <div className="h-1.5 bg-gray-200 rounded mt-1"><div className="h-1.5 bg-black rounded" style={{ width: `${Math.min(100, v)}%` }} /></div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  className="text-xs text-gray-700 underline"
                  onClick={()=>openDetail(s)}
                >
                  View detail
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="card p-6 space-y-4">
        <div className="text-sm text-gray-600 mb-1">Role readiness search</div>
        <form onSubmit={handleRoleSearch} className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
          <div>
            <label className="text-xs text-gray-600">Role</label>
            <select
              className="w-full border border-gray-300 rounded px-3 py-2"
              value={roleSearch.roleKey}
              onChange={e=>setRoleSearch({...roleSearch, roleKey:e.target.value})}
            >
              <option value="backend">Backend Engineer</option>
              <option value="frontend">Frontend Engineer</option>
              <option value="dsa">DSA-focused</option>
            </select>
          </div>
          <div>
            <label className="text-xs text-gray-600">Min readiness (0-10)</label>
            <input
              type="number"
              min="0"
              max="10"
              step="0.1"
              className="w-full border border-gray-300 rounded px-3 py-2"
              value={roleSearch.minScore}
              onChange={e=>setRoleSearch({...roleSearch, minScore:Number(e.target.value)})}
            />
          </div>
          <div className="md:col-span-2 flex justify-end">
            <button
              type="submit"
              disabled={roleLoading}
              className="px-4 py-2 bg-black text-white rounded text-sm disabled:opacity-60"
            >
              {roleLoading ? 'Searching...' : 'Search'}
            </button>
          </div>
        </form>

        {roleError && <div className="text-sm text-red-600">{roleError}</div>}

        {roleMeta && (
          <div className="text-xs text-gray-600">
            Showing candidates for <span className="font-semibold">{roleMeta.label}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mt-3 text-xs">
          <div>
            <div className="text-[11px] text-gray-600 mb-1">Availability</div>
            <select
              className="w-full border border-gray-300 rounded px-3 py-1.5 text-sm"
              value={roleFilters.availability}
              onChange={e=>setRoleFilters({...roleFilters, availability:e.target.value})}
            >
              <option value="">Any</option>
              <option value="internship">Internship</option>
              <option value="full_time">Full-time</option>
              <option value="contract">Contract</option>
              <option value="not_looking">Not looking</option>
            </select>
          </div>
          <div>
            <div className="text-[11px] text-gray-600 mb-1">Grad year min</div>
            <input
              type="number"
              className="w-full border border-gray-300 rounded px-3 py-1.5 text-sm"
              value={roleFilters.gradMin}
              onChange={e=>setRoleFilters({...roleFilters, gradMin:e.target.value})}
              placeholder="e.g., 2025"
            />
          </div>
          <div>
            <div className="text-[11px] text-gray-600 mb-1">Grad year max</div>
            <input
              type="number"
              className="w-full border border-gray-300 rounded px-3 py-1.5 text-sm"
              value={roleFilters.gradMax}
              onChange={e=>setRoleFilters({...roleFilters, gradMax:e.target.value})}
              placeholder="e.g., 2027"
            />
          </div>
          <div className="flex items-end">
            <button
              type="button"
              className="ml-auto px-3 py-1.5 border border-gray-300 rounded text-xs text-gray-600"
              onClick={()=>setRoleFilters({ availability:'', gradMin:'', gradMax:'' })}
            >
              Clear filters
            </button>
          </div>
        </div>

        {filteredRoleResults.length > 0 && (
          <div className="overflow-x-auto mt-2">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-gray-500">
                  <th className="text-left py-2 pr-4">Candidate</th>
                  <th className="text-left py-2 pr-4">Education</th>
                  <th className="text-left py-2 pr-4">Location / Availability</th>
                  <th className="text-left py-2 pr-4">Role readiness</th>
                  <th className="text-left py-2 pr-4">Key skills</th>
                </tr>
              </thead>
              <tbody>
                {filteredRoleResults.map(c => (
                  <tr key={String(c.studentId) + String(c.roleReadiness)} className="border-b border-gray-100 align-top">
                    <td className="py-2 pr-4 text-gray-800">
                      <div className="font-semibold">{c.name || String(c.studentId).slice(-8)}</div>
                      {c.email && <div className="text-xs text-gray-500">{c.email}</div>}
                      {topRoleIds.has(String(c.studentId)) && (
                        <div className="mt-1 inline-flex px-2 py-0.5 rounded-full bg-black text-white text-[11px]">
                          Top 10% for {roleMeta?.label || 'role'}
                        </div>
                      )}
                    </td>
                    <td className="py-2 pr-4 text-gray-700">
                      <div>{c.institution || '—'}</div>
                      {(c.degree || c.graduationYear) && (
                        <div className="text-xs text-gray-500">
                          {[c.degree, c.graduationYear && `Class of ${c.graduationYear}`].filter(Boolean).join(' • ')}
                        </div>
                      )}
                    </td>
                    <td className="py-2 pr-4 text-gray-700">
                      <div>{c.location || '—'}</div>
                      <div className="mt-1 inline-flex px-2 py-0.5 rounded-full border border-gray-200 text-[11px] text-gray-600 capitalize">
                        {(c.availability || 'full_time').replace('_',' ')}
                      </div>
                    </td>
                    <td className="py-2 pr-4">
                      <div className="font-semibold">{c.roleReadiness?.toFixed?.(2) ?? c.roleReadiness}</div>
                      <div className="text-xs text-gray-500">
                        Combined: {Math.round(combinedRoleScores.get(String(c.studentId)) ?? 0)}
                      </div>
                    </td>
                    <td className="py-2 pr-4 text-gray-600">
                      {Object.entries(c.bySkill || {}).map(([name,score])=>`${name} ${score.toFixed ? score.toFixed(1) : score}`).join(', ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedStudent && (
        <div className="fixed inset-0 z-40 flex justify-end bg-black/30">
          <div className="w-full max-w-xl h-full bg-white shadow-xl flex flex-col">
            <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold">{detail?.name || selectedStudent.name}</div>
                <div className="text-xs text-gray-500">{detail?.email || selectedStudent.email}</div>
                {roleMeta && combinedRoleScores.has(String(selectedStudent.id)) && (
                  <div className="mt-1 flex items-center gap-2 text-[11px] text-gray-600">
                    <span className="inline-flex px-2 py-0.5 rounded-full bg-black text-white">
                      Top 10% for {roleMeta.label}
                    </span>
                    <span>
                      Combined score: {Math.round(combinedRoleScores.get(String(selectedStudent.id)) ?? 0)}
                    </span>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 text-xs text-gray-600">
                  <button
                    type="button"
                    className="text-lg"
                    onClick={()=>updatePipeline(selectedStudent.id, { shortlisted: !detail?.shortlisted && !selectedStudent.shortlisted ? true : !detail?.shortlisted })}
                    aria-label={detail?.shortlisted || selectedStudent.shortlisted ? 'Unshortlist' : 'Shortlist'}
                  >
                    {detail?.shortlisted || selectedStudent.shortlisted ? '★' : '☆'}
                  </button>
                  <select
                    className="border border-gray-300 rounded px-2 py-1 bg-white text-xs"
                    value={detail?.pipelineStage || selectedStudent.pipelineStage || 'new'}
                    onChange={e=>updatePipeline(selectedStudent.id, { pipelineStage: e.target.value })}
                  >
                    <option value="new">New</option>
                    <option value="contacted">Contacted</option>
                    <option value="interviewing">Interviewing</option>
                    <option value="offer">Offer</option>
                    <option value="hired">Hired</option>
                    <option value="rejected">Rejected</option>
                  </select>
                </div>
                <button
                  className="text-xs text-gray-600 border border-gray-300 rounded px-2 py-1 hover:bg-gray-50"
                  type="button"
                  onClick={downloadProfilePdf}
                  disabled={!detail}
                >
                  Download PDF
                </button>
                <button
                  className="text-xs text-gray-500 hover:text-gray-800"
                  type="button"
                  onClick={closeDetail}
                >
                  Close
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5 text-sm">
              {detailLoading && <div className="text-gray-600">Loading candidate...</div>}
              {detailError && <div className="text-red-600">{detailError}</div>}

              {detail && (
                <>
                  <div className="space-y-1">
                    <div className="text-xs text-gray-500">Profile</div>
                    <div className="border border-gray-200 rounded p-3 space-y-1">
                      <div>{detail.profile?.institution || 'Institution not provided'}</div>
                      <div className="text-xs text-gray-600">
                        {[detail.profile?.degree, detail.profile?.graduationYear && `Class of ${detail.profile.graduationYear}`].filter(Boolean).join(' • ') || 'Education details not provided'}
                      </div>
                      <div className="text-xs text-gray-600 flex gap-2 items-center">
                        <span>{detail.profile?.location || 'Location not provided'}</span>
                        {detail.profile?.availability && (
                          <span className="inline-flex px-2 py-0.5 rounded-full border border-gray-200 text-[11px] text-gray-600 capitalize">
                            {String(detail.profile.availability).replace('_',' ')}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="border border-gray-200 rounded p-3 space-y-1">
                    <div className="text-xs text-gray-500 mb-1">Explain this score</div>
                    <div className="text-xs text-gray-700">
                      Overall placement score <span className="font-semibold">{detail.score}</span> is a blend of:
                    </div>
                    <ul className="text-xs text-gray-700 list-disc list-inside space-y-0.5">
                      <li>Skills (40%): contribution <span className="font-semibold">{detail.components?.skills?.toFixed?.(1) ?? detail.components?.skills ?? '—'}</span></li>
                      <li>Certifications (20%): contribution <span className="font-semibold">{detail.components?.certs?.toFixed?.(1) ?? detail.components?.certs ?? '—'}</span></li>
                      <li>Coding (40%): contribution <span className="font-semibold">{detail.components?.coding?.toFixed?.(1) ?? detail.components?.coding ?? '—'}</span></li>
                    </ul>
                    {roleMeta && combinedRoleScores.has(String(selectedStudent.id)) && (
                      <div className="text-[11px] text-gray-600 mt-1">
                        For <span className="font-semibold">{roleMeta.label}</span>, combined role score is <span className="font-semibold">{Math.round(combinedRoleScores.get(String(selectedStudent.id)) ?? 0)}</span>.
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="text-xs text-gray-500 mb-1">Skills</div>
                    {detail.skills && detail.skills.length > 0 ? (
                      <div className="overflow-x-auto">
                        <table className="min-w-full text-xs">
                          <thead>
                            <tr className="border-b border-gray-200 text-gray-500">
                              <th className="text-left py-1 pr-3">Skill</th>
                              <th className="text-left py-1 pr-3">Category</th>
                              <th className="text-left py-1 pr-3">Score</th>
                              <th className="text-left py-1 pr-3">Platform</th>
                              <th className="text-left py-1 pr-3">Projects</th>
                              <th className="text-left py-1 pr-3">Certs</th>
                              <th className="text-left py-1 pr-3">Consistency</th>
                            </tr>
                          </thead>
                          <tbody>
                            {detail.skills.map(s => (
                              <tr key={s.id} className="border-b border-gray-100">
                                <td className="py-1 pr-3 text-gray-800">{s.name}</td>
                                <td className="py-1 pr-3 text-gray-600">{s.category}</td>
                                <td className="py-1 pr-3 font-semibold">{s.score?.toFixed?.(2) ?? s.score}</td>
                                <td className="py-1 pr-3">{s.components?.platformPerformance}</td>
                                <td className="py-1 pr-3">{s.components?.projectQuality}</td>
                                <td className="py-1 pr-3">{s.components?.certifications}</td>
                                <td className="py-1 pr-3">{s.components?.consistencyGrowth}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="text-xs text-gray-500">No skills recorded for this student.</div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-4">
                    <div className="border border-gray-200 rounded p-3 space-y-2">
                      <div className="text-xs text-gray-500">Certifications</div>
                      <div className="flex gap-4 text-xs">
                        <div>
                          <div className="text-gray-500">Portfolio score</div>
                          <div className="text-lg font-semibold">{detail.certSummary?.overall || 0}</div>
                        </div>
                        <div>
                          <div className="text-gray-500">Winners</div>
                          <div className="text-lg font-semibold">{detail.certSummary?.counts?.Winner || 0}</div>
                        </div>
                        <div>
                          <div className="text-gray-500">Certifications</div>
                          <div className="text-lg font-semibold">{detail.certSummary?.counts?.Certification || 0}</div>
                        </div>
                      </div>
                    </div>

                    <div className="border border-gray-200 rounded p-3 space-y-2">
                      <div className="text-xs text-gray-500">Coding</div>
                      {detail.coding ? (
                        <>
                          <div className="flex items-center justify-between text-xs">
                            <div>Overall score: <span className="font-semibold">{detail.coding.overallScore}</span></div>
                            <div>Streak: <span className="font-semibold">{detail.coding.streakDays}</span> days</div>
                          </div>
                          {detail.coding.history && detail.coding.history.length > 0 && (
                            <div className="h-32 mt-2">
                              <ResponsiveContainer>
                                <LineChart data={detail.coding.history}>
                                  <XAxis dataKey="label" tickLine={false} axisLine={{ stroke:'#e5e5e5' }} />
                                  <YAxis tickLine={false} axisLine={{ stroke:'#e5e5e5' }} domain={[0, 100]} />
                                  <Tooltip contentStyle={{ border:'1px solid #e5e5e5', borderRadius:8 }} />
                                  <Line type="monotone" dataKey="score" stroke="#000" strokeWidth={2} dot={false} />
                                </LineChart>
                              </ResponsiveContainer>
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="text-xs text-gray-500">No coding stats recorded for this student.</div>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="card p-6 space-y-4">
        <div className="text-sm text-gray-600 mb-1">Skill-based search (backend)</div>
        <form onSubmit={handleSkillSearch} className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
          <div className="md:col-span-2">
            <label className="text-xs text-gray-600">Skill name</label>
            <input
              className="w-full border border-gray-300 rounded px-3 py-2"
              value={skillSearch.name}
              onChange={e=>setSkillSearch({...skillSearch, name:e.target.value})}
              placeholder="e.g., Data Structures"
            />
          </div>
          <div>
            <label className="text-xs text-gray-600">Min score (0-10)</label>
            <input
              type="number"
              min="0"
              max="10"
              step="0.1"
              className="w-full border border-gray-300 rounded px-3 py-2"
              value={skillSearch.minScore}
              onChange={e=>setSkillSearch({...skillSearch, minScore:Number(e.target.value)})}
            />
          </div>
          <div>
            <button
              type="submit"
              disabled={skillLoading}
              className="w-full bg-black text-white rounded px-3 py-2 text-sm disabled:opacity-60"
            >
              {skillLoading ? 'Searching...' : 'Search'}
            </button>
          </div>
        </form>

        {skillError && <div className="text-sm text-red-600">{skillError}</div>}

        {skillMeta && (
          <div className="text-xs text-gray-600">
            Showing candidates for <span className="font-semibold">{skillMeta.name}</span> (category: {skillMeta.category})
          </div>
        )}

        {skillResults.length > 0 && (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm mt-2">
              <thead>
                <tr className="border-b border-gray-200 text-gray-500">
                  <th className="text-left py-2 pr-4">Student ID</th>
                  <th className="text-left py-2 pr-4">Skill score</th>
                  <th className="text-left py-2 pr-4">Platform</th>
                  <th className="text-left py-2 pr-4">Projects</th>
                  <th className="text-left py-2 pr-4">Certs</th>
                  <th className="text-left py-2 pr-4">Consistency</th>
                </tr>
              </thead>
              <tbody>
                {skillResults.map(c => (
                  <tr key={String(c.studentId) + String(c.skillScore)} className="border-b border-gray-100">
                    <td className="py-1 pr-4 text-gray-800">{String(c.studentId).slice(-8)}</td>
                    <td className="py-1 pr-4 font-semibold">{c.skillScore?.toFixed?.(2) ?? c.skillScore}</td>
                    <td className="py-1 pr-4">{c.components?.platformPerformance}</td>
                    <td className="py-1 pr-4">{c.components?.projectQuality}</td>
                    <td className="py-1 pr-4">{c.components?.certifications}</td>
                    <td className="py-1 pr-4">{c.components?.consistencyGrowth}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
