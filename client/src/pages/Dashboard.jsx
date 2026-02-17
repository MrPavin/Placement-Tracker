import { useEffect, useState } from 'react'
import { LineChart, Line, ResponsiveContainer, XAxis, YAxis, Tooltip, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, Legend } from 'recharts'
import { API_URL } from '../lib/config'
import { useAuth } from '../lib/AuthContext.jsx'

const DEFAULT_GROWTH = [
  { m: 'Jan', score: 60 }, { m: 'Feb', score: 62 }, { m: 'Mar', score: 65 }, { m: 'Apr', score: 70 }, { m: 'May', score: 72 }, { m: 'Jun', score: 75 }, { m: 'Jul', score: 78 }
]

const skills = [
  { subject: 'DSA', A: 78 },
  { subject: 'Projects', A: 72 },
  { subject: 'Certifications', A: 65 },
  { subject: 'Consistency', A: 80 }
]
function ProgressCircle({ value=78 }){
  const r = 56; const c = 2 * Math.PI * r; const pct = value/100; const dash = c * pct;
  return (
    <svg width="140" height="140" className="-rotate-90">
      <circle cx="70" cy="70" r={r} stroke="#e5e5e5" strokeWidth="10" fill="none" />
      <circle cx="70" cy="70" r={r} stroke="#000" strokeWidth="10" fill="none" strokeDasharray={`${dash} ${c}`} strokeLinecap="round" />
      <text x="70" y="75" textAnchor="middle" className="rotate-90 fill-black text-2xl font-semibold">{value}</text>
    </svg>
  )
}

export default function Dashboard(){
  const { user, token } = useAuth()
  const studentId = user?.id
  const [matrixSkills, setMatrixSkills] = useState([])
  const [loadingSkills, setLoadingSkills] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const [readiness, setReadiness] = useState(78)
  const [growth, setGrowth] = useState(DEFAULT_GROWTH)
  const [readinessExplain, setReadinessExplain] = useState({ skills: 0, certs: 0, coding: 0 })
  const [coach, setCoach] = useState({ strengths: [], actions: [] })
  const [roleKey, setRoleKey] = useState('backend')
  const [roleReadiness, setRoleReadiness] = useState(null)
  const [roleInfo, setRoleInfo] = useState({ bySkill: {}, missingSkills: [] })
  const [roleLoading, setRoleLoading] = useState(false)
  const [profile, setProfile] = useState(null)
  const [profileLoading, setProfileLoading] = useState(false)
  const [profileSaving, setProfileSaving] = useState(false)
  const [profileError, setProfileError] = useState(null)
  const [skillForm, setSkillForm] = useState({
    skillName: '',
    category: 'programming',
    platformPerformance: '',
    projectQuality: '',
    certifications: '',
    consistencyGrowth: ''
  })

  async function loadProfile(){
    if (!token) return
    try {
      setProfileLoading(true)
      setProfileError(null)
      const res = await fetch(`${API_URL}/api/students/me`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })
      if (!res.ok) throw new Error('Failed to load profile')
      const data = await res.json()
      setProfile(data)
    } catch (err) {
      console.error(err)
      setProfileError('Could not load profile')
    } finally {
      setProfileLoading(false)
    }
  }

  async function loadRoleScore(){
    if (!studentId) return
    try {
      setRoleLoading(true)
      const params = new URLSearchParams({ roleKey })
      const res = await fetch(`${API_URL}/api/recruiter/role-score/${studentId}?${params.toString()}`)
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to load role score')
      setRoleReadiness(json.readiness ?? 0)
      setRoleInfo({ bySkill: json.bySkill || {}, missingSkills: json.missingSkills || [] })
    } catch (err) {
      console.error(err)
      setRoleReadiness(null)
      setRoleInfo({ bySkill: {}, missingSkills: [] })
    } finally {
      setRoleLoading(false)
    }
  }

  async function loadAll(){
    if (!studentId) return
    try {
      setLoadingSkills(true)
      setError(null)
      const [skillsRes, certRes, codingRes] = await Promise.all([
        fetch(`${API_URL}/api/skills/student/${studentId}`),
        fetch(`${API_URL}/api/certifications/student/${studentId}`),
        fetch(`${API_URL}/api/coding?studentId=${studentId}`)
      ])

      if (!skillsRes.ok) throw new Error('Failed to load skills')
      const skillsData = await skillsRes.json()
      setMatrixSkills(skillsData.skills || [])

      const certData = certRes.ok ? await certRes.json() : { summary: { overall: 0 } }
      const codingData = codingRes.ok ? await codingRes.json() : { score: 0, history: [] }

      const skillsList = skillsData.skills || []
      const avgSkill = skillsList.length
        ? skillsList.reduce((sum, s) => sum + (s.score || 0), 0) / skillsList.length
        : 0
      const skillsComponent = Math.min(100, avgSkill * 10)

      const certOverall = certData.summary?.overall || 0
      const certComponent = Math.min(100, certOverall)

      const codingComponent = Math.min(100, codingData.score || 0)

      const readinessValue =
        0.5 * skillsComponent +
        0.3 * certComponent +
        0.2 * codingComponent

      setReadiness(Math.round(readinessValue))
      setReadinessExplain({
        skills: Math.round(skillsComponent),
        certs: Math.round(certComponent),
        coding: Math.round(codingComponent)
      })

      const strengths = []
      if (skillsComponent >= 70 && skillsList.length >= 3) {
        strengths.push('Strong skill portfolio across multiple technologies.')
      }
      if (certOverall >= 60) {
        strengths.push('Good certification portfolio that supports your skills.')
      }
      if ((codingData.score || 0) >= 70) {
        strengths.push('Solid coding score; you are solving problems at a good level.')
      }
      if ((codingData.streakDays || 0) >= 21) {
        strengths.push('Good consistency streak; you are building long-term habits.')
      }
      if (!strengths.length) {
        strengths.push('Good foundation; you have started building skills, certifications, and coding consistency.')
      }

      const actions = []
      if (codingComponent < 70) {
        actions.push('Increase your coding score towards 70+ by solving problems regularly and attempting rated contests.')
      }
      if (skillsComponent < 80) {
        actions.push('Pick 2-3 target roles and raise the key skills for those areas to at least 8/10.')
      }
      if (certOverall < 60) {
        actions.push('Add or upgrade 1-2 high-quality certifications aligned to your target stack (cloud, backend, web, ML).')
      }
      if ((codingData.streakDays || 0) < 30) {
        actions.push('Build a 30-day streak of daily practice to signal reliability to recruiters.')
      }

      setCoach({
        strengths,
        actions: actions.slice(0, 3)
      })

      const history = Array.isArray(codingData.history) ? codingData.history : []
      if (history.length) {
        const mapped = history.map((h, idx) => ({
          m: h.label || `P${idx + 1}`,
          score: h.score ?? 0
        }))
        setGrowth(mapped)
      } else {
        setGrowth(DEFAULT_GROWTH)
      }
    } catch (err) {
      console.error(err)
      setError('Could not load skills')
    } finally {
      setLoadingSkills(false)
    }
  }

  useEffect(() => {
    loadAll()
    loadProfile()
    loadRoleScore()
  }, [studentId, token, roleKey])

  async function handleSubmit(e){
    e.preventDefault()
    if (!skillForm.skillName.trim()) {
      setError('Skill name is required')
      return
    }
    try {
      setSaving(true)
      setError(null)
      const pf = skillForm.platformPerformance === '' ? null : Number(skillForm.platformPerformance)
      const pq = skillForm.projectQuality === '' ? null : Number(skillForm.projectQuality)
      const cf = skillForm.certifications === '' ? null : Number(skillForm.certifications)
      const cg = skillForm.consistencyGrowth === '' ? null : Number(skillForm.consistencyGrowth)

      const nums = [pf, pq, cf, cg].filter(v => v !== null)
      if (nums.length && nums.some(v => Number.isNaN(v) || v < 0 || v > 10)) {
        setSaving(false)
        setError('All component scores must be between 0 and 10')
        return
      }

      const body = {
        studentId,
        skillName: skillForm.skillName,
        category: skillForm.category,
        platformPerformance: pf ?? 0,
        projectQuality: pq ?? 0,
        certifications: cf ?? 0,
        consistencyGrowth: cg ?? 0
      }
      const res = await fetch(`${API_URL}/api/skills`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      })
      if (!res.ok) throw new Error('Save failed')
      await res.json()
      setSkillForm({
        skillName: '',
        category: 'programming',
        platformPerformance: '',
        projectQuality: '',
        certifications: '',
        consistencyGrowth: ''
      })
      loadAll()
    } catch (err) {
      console.error(err)
      setError('Could not save skill')
    } finally {
      setSaving(false)
    }
  }

  async function handleProfileSave(e){
    e.preventDefault()
    if (!token || !profile) return
    try {
      setProfileSaving(true)
      setProfileError(null)
      const body = {
        institution: profile.institution,
        degree: profile.degree,
        graduationYear: profile.graduationYear,
        location: profile.location,
        availability: profile.availability
      }
      const res = await fetch(`${API_URL}/api/students/me`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(body)
      })
      if (!res.ok) throw new Error('Failed to save profile')
      const data = await res.json()
      setProfile(data)
    } catch (err) {
      console.error(err)
      setProfileError('Could not save profile')
    } finally {
      setProfileSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="card p-6">
        <div className="flex items-center justify-between mb-3">
          <div className="text-sm text-gray-600">Student Profile</div>
          {profileLoading && <div className="text-xs text-gray-500">Loading...</div>}
        </div>
        {profileError && <div className="text-sm text-red-600 mb-2">{profileError}</div>}
        <form onSubmit={handleProfileSave} className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
          <div>
            <label className="text-xs text-gray-600">Name</label>
            <input
              disabled
              className="w-full border border-gray-200 bg-gray-50 rounded px-3 py-2 text-gray-600"
              value={user?.name || ''}
              readOnly
            />
          </div>
          <div>
            <label className="text-xs text-gray-600">Institution</label>
            <input
              className="w-full border border-gray-300 rounded px-3 py-2"
              value={profile?.institution || ''}
              onChange={e=>setProfile(p=>({ ...(p||{}), institution:e.target.value }))}
            />
          </div>
          <div>
            <label className="text-xs text-gray-600">Degree</label>
            <input
              className="w-full border border-gray-300 rounded px-3 py-2"
              value={profile?.degree || ''}
              onChange={e=>setProfile(p=>({ ...(p||{}), degree:e.target.value }))}
            />
          </div>
          <div>
            <label className="text-xs text-gray-600">Graduation Year</label>
            <input
              type="number"
              className="w-full border border-gray-300 rounded px-3 py-2"
              value={profile?.graduationYear || ''}
              onChange={e=>setProfile(p=>({ ...(p||{}), graduationYear:e.target.value ? Number(e.target.value) : null }))}
            />
          </div>
          <div>
            <label className="text-xs text-gray-600">Availability</label>
            <select
              className="w-full border border-gray-300 rounded px-3 py-2"
              value={profile?.availability || 'full_time'}
              onChange={e=>setProfile(p=>({ ...(p||{}), availability:e.target.value }))}
            >
              <option value="internship">Internship</option>
              <option value="full_time">Full-time</option>
              <option value="contract">Contract</option>
              <option value="not_looking">Not looking</option>
            </select>
          </div>
          <div className="md:col-span-5 flex justify-end gap-3">
            <div className="flex-1 max-w-xs">
              <label className="text-xs text-gray-600">Location</label>
              <input
                className="w-full border border-gray-300 rounded px-3 py-2"
                value={profile?.location || ''}
                onChange={e=>setProfile(p=>({ ...(p||{}), location:e.target.value }))}
              />
            </div>
            <button
              type="submit"
              disabled={profileSaving}
              className="self-end px-4 py-2 bg-black text-white rounded text-sm disabled:opacity-60"
            >
              {profileSaving ? 'Saving...' : 'Save profile'}
            </button>
          </div>
        </form>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="card p-6 flex items-center gap-6">
          <ProgressCircle value={readiness} />
          <div>
            <div className="text-sm text-gray-600">Placement Readiness</div>
            <div className="text-3xl font-semibold">{readiness}</div>
          </div>
        </div>
        <div className="card p-6 space-y-2">
          <div className="text-sm text-gray-600">Explain my score</div>
          <div className="text-xs text-gray-600">Readiness is a weighted blend of your data:</div>
          <ul className="text-xs text-gray-700 space-y-1 mt-1 list-disc list-inside">
            <li>Skills (50%): contributes <span className="font-semibold">{readinessExplain.skills}</span> / 100</li>
            <li>Certifications (30%): contributes <span className="font-semibold">{readinessExplain.certs}</span> / 100</li>
            <li>Coding (20%): contributes <span className="font-semibold">{readinessExplain.coding}</span> / 100</li>
          </ul>
          <div className="mt-3 text-xs text-gray-600">Readiness coach</div>
          <div className="text-[11px] text-gray-500">Based on your current data, here is a quick summary:</div>
          {coach.strengths.length > 0 && (
            <div className="mt-1">
              <div className="text-[11px] text-gray-500 mb-0.5">Strengths</div>
              <ul className="text-xs text-gray-700 list-disc list-inside space-y-0.5">
                {coach.strengths.map((s, idx) => (
                  <li key={idx}>{s}</li>
                ))}
              </ul>
            </div>
          )}
          {coach.actions.length > 0 && (
            <div className="mt-2">
              <div className="text-[11px] text-gray-500 mb-0.5">Top next actions</div>
              <ul className="text-xs text-gray-700 list-disc list-inside space-y-0.5">
                {coach.actions.map((a, idx) => (
                  <li key={idx}>{a}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <div className="card p-6 space-y-2">
          <div className="flex items-center justify-between mb-1">
            <div className="text-sm text-gray-600">Role readiness</div>
            <select
              className="text-xs border border-gray-300 rounded px-2 py-1 bg-white"
              value={roleKey}
              onChange={e=>setRoleKey(e.target.value)}
            >
              <option value="backend">Backend</option>
              <option value="frontend">Frontend</option>
              <option value="dsa">DSA</option>
            </select>
          </div>
          <div className="text-xs text-gray-600">How ready you look for this role based on your skills.</div>
          <div className="flex items-baseline gap-2 mt-1">
            <div className="text-2xl font-semibold">{roleReadiness !== null ? roleReadiness.toFixed?.(2) ?? roleReadiness : '—'}</div>
            <div className="text-xs text-gray-500">/ 10</div>
            {roleLoading && <div className="text-[11px] text-gray-400">Loading...</div>}
          </div>
          <div className="mt-2 text-[11px] text-gray-500">Key skills for this role</div>
          <div className="flex flex-wrap gap-2 text-[11px] text-gray-700">
            {Object.entries(roleInfo.bySkill || {}).length === 0 ? (
              <span className="text-gray-500">No role-specific skills recorded yet.</span>
            ) : (
              Object.entries(roleInfo.bySkill).map(([name,score]) => (
                <span key={name} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-gray-200">
                  <span>{name}</span>
                  <span className="text-gray-500 text-[11px]">{score.toFixed ? score.toFixed(1) : score}/10</span>
                </span>
              ))
            )}
          </div>
          {roleInfo.missingSkills && roleInfo.missingSkills.length > 0 && (
            <div className="mt-2">
              <div className="text-[11px] text-gray-500 mb-0.5">To unlock higher scores, add skills for:</div>
              <div className="flex flex-wrap gap-1 text-[11px] text-gray-700">
                {roleInfo.missingSkills.map(slug => (
                  <span key={slug} className="px-2 py-0.5 rounded-full bg-gray-100 border border-gray-200">{slug.replace(/-/g,' ')}</span>
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="card p-6 col-span-1 md:col-span-2">
          <div className="text-sm text-gray-600 mb-3">Growth Timeline</div>
          <div className="h-48">
            <ResponsiveContainer>
              <LineChart data={growth}>
                <XAxis dataKey="m" tickLine={false} axisLine={{ stroke:'#e5e5e5' }} />
                <YAxis tickLine={false} axisLine={{ stroke:'#e5e5e5' }} domain={[0, 100]} />
                <Tooltip contentStyle={{ border:'1px solid #e5e5e5', borderRadius:8 }} />
                <Line type="monotone" dataKey="score" stroke="#000" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="card p-6">
          <div className="text-sm text-gray-600 mb-3">Skill Radar</div>
          <div className="h-64">
            <ResponsiveContainer>
              <RadarChart data={skills}>
                <PolarGrid stroke="#e5e5e5" />
                <PolarAngleAxis dataKey="subject" tick={{ fill:'#525252' }} />
                <PolarRadiusAxis angle={30} domain={[0,100]} tick={{ fill:'#a3a3a3' }} />
                <Radar name="Score" dataKey="A" stroke="#000" fill="#000" fillOpacity={0.15} />
                <Legend />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="card p-6">
          <div className="text-sm text-gray-600 mb-3">Achievement Badges</div>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {["100 Days Streak","Hackathon Winner","MongoDB Certified","Top 10 Contest"].map((t,i)=> (
              <div key={i} className="border border-gray-200 rounded-md px-3 py-6 text-center">
                <div className="text-2xl mb-2">🏅</div>
                <div className="text-sm text-gray-700">{t}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6">
        <div className="card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="text-sm text-gray-600">Skill Matrix (live demo)</div>
            <div className="text-xs text-gray-500">Student ID suffix: {studentId ? String(studentId).slice(-6) : '-----'}</div>
          </div>

          {error && <div className="text-sm text-red-600">{error}</div>}

          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-6 gap-3 items-end">
            <div className="md:col-span-2">
              <label className="text-xs text-gray-600">Skill name</label>
              <input
                className="w-full border border-gray-300 rounded px-3 py-2"
                value={skillForm.skillName}
                onChange={e=>setSkillForm({...skillForm, skillName:e.target.value})}
                placeholder="e.g., Data Structures"
              />
            </div>
            <div>
              <label className="text-xs text-gray-600">Category</label>
              <select
                className="w-full border border-gray-300 rounded px-3 py-2"
                value={skillForm.category}
                onChange={e=>setSkillForm({...skillForm, category:e.target.value})}
              >
                <option value="programming">Programming</option>
                <option value="ai_ml">AI/ML</option>
                <option value="web">Web</option>
                <option value="systems">Systems</option>
                <option value="design">Design</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-gray-600">Platform (0-10)</label>
              <input
                type="number"
                min="0"
                max="10"
                step="0.1"
                className="w-full border border-gray-300 rounded px-3 py-2"
                value={skillForm.platformPerformance}
                onChange={e=>setSkillForm({...skillForm, platformPerformance:e.target.value})}
              />
            </div>
            <div>
              <label className="text-xs text-gray-600">Projects (0-10)</label>
              <input
                type="number"
                min="0"
                max="10"
                step="0.1"
                className="w-full border border-gray-300 rounded px-3 py-2"
                value={skillForm.projectQuality}
                onChange={e=>setSkillForm({...skillForm, projectQuality:e.target.value})}
              />
            </div>
            <div>
              <label className="text-xs text-gray-600">Certs (0-10)</label>
              <input
                type="number"
                min="0"
                max="10"
                step="0.1"
                className="w-full border border-gray-300 rounded px-3 py-2"
                value={skillForm.certifications}
                onChange={e=>setSkillForm({...skillForm, certifications:e.target.value})}
              />
            </div>
            <div>
              <label className="text-xs text-gray-600">Consistency (0-10)</label>
              <input
                type="number"
                min="0"
                max="10"
                step="0.1"
                className="w-full border border-gray-300 rounded px-3 py-2"
                value={skillForm.consistencyGrowth}
                onChange={e=>setSkillForm({...skillForm, consistencyGrowth:e.target.value})}
              />
            </div>
            <div>
              <button
                type="submit"
                disabled={saving}
                className="w-full bg-black text-white rounded px-3 py-2 text-sm disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Add / Update'}
              </button>
            </div>
          </form>

          <div>
            <div className="text-xs text-gray-600 mb-2">Skills</div>
            {loadingSkills ? (
              <div className="text-sm text-gray-600">Loading skills...</div>
            ) : matrixSkills.length === 0 ? (
              <div className="text-sm text-gray-600">No skills yet. Add one above.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-200 text-gray-500">
                      <th className="text-left py-2 pr-4">Skill</th>
                      <th className="text-left py-2 pr-4">Category</th>
                      <th className="text-left py-2 pr-4">Score</th>
                      <th className="text-left py-2 pr-4">Platform</th>
                      <th className="text-left py-2 pr-4">Projects</th>
                      <th className="text-left py-2 pr-4">Certs</th>
                      <th className="text-left py-2 pr-4">Consistency</th>
                    </tr>
                  </thead>
                  <tbody>
                    {matrixSkills.map(s => (
                      <tr key={s.id} className="border-b border-gray-100">
                        <td className="py-1 pr-4 text-gray-800">{s.skillName || s.skillId?.name}</td>
                        <td className="py-1 pr-4 text-gray-600">{s.category || s.skillId?.category}</td>
                        <td className="py-1 pr-4 font-semibold">{s.score?.toFixed?.(2) ?? s.score}</td>
                        <td className="py-1 pr-4">{s.components?.platformPerformance}</td>
                        <td className="py-1 pr-4">{s.components?.projectQuality}</td>
                        <td className="py-1 pr-4">{s.components?.certifications}</td>
                        <td className="py-1 pr-4">{s.components?.consistencyGrowth}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
