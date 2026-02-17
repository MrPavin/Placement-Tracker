import { useEffect, useState } from 'react'
import { API_URL } from '../lib/config'
import { useAuth } from '../lib/AuthContext.jsx'

const STATUS_LABELS = {
  applied: 'Applied',
  online_assessment: 'Online assessment',
  interviewing: 'Interviewing',
  offer: 'Offer',
  rejected: 'Rejected'
}

const STATUS_OPTIONS = [
  'applied',
  'online_assessment',
  'interviewing',
  'offer',
  'rejected'
]

export default function Interviews(){
  const { user } = useAuth()
  const studentId = user?.id
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const [form, setForm] = useState({
    company: '',
    roleTitle: '',
    location: '',
    source: '',
    status: 'applied',
    applicationDate: '',
    notes: ''
  })

  async function load(){
    if (!studentId) return
    try {
      setLoading(true)
      setError(null)
      const res = await fetch(`${API_URL}/api/interviews/student/${studentId}`)
      const json = await res.json()
      setItems(Array.isArray(json) ? json : [])
    } catch (err) {
      console.error(err)
      setError('Failed to load interviews')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [studentId])

  async function handleCreate(e){
    e.preventDefault()
    if (!studentId) return
    try {
      setSaving(true)
      setError(null)
      if (!form.company.trim()) {
        setSaving(false)
        setError('Company is required')
        return
      }
      const body = {
        studentId,
        ...form,
        applicationDate: form.applicationDate || undefined
      }
      const res = await fetch(`${API_URL}/api/interviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Save failed')
      setItems(prev => [json, ...prev])
      setForm({ company:'', roleTitle:'', location:'', source:'', status:'applied', applicationDate:'', notes:'' })
    } catch (err) {
      console.error(err)
      setError('Failed to add interview')
    } finally {
      setSaving(false)
    }
  }

  async function updateStatus(id, status){
    try {
      const res = await fetch(`${API_URL}/api/interviews/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Update failed')
      setItems(prev => prev.map(it => it._id === id ? json : it))
    } catch (err) {
      console.error(err)
    }
  }

  const activeCount = items.filter(i => i.status !== 'rejected').length
  const offerCount = items.filter(i => i.status === 'offer').length

  return (
    <div className="space-y-6">
      <div className="card p-6 space-y-3">
        <div className="text-sm text-gray-600 mb-1">Track your applications & interviews</div>
        {error && <div className="text-xs text-red-600">{error}</div>}
        <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
          <div>
            <label className="text-xs text-gray-600">Company</label>
            <input
              className="w-full border border-gray-300 rounded px-3 py-2"
              value={form.company}
              onChange={e=>setForm({...form, company:e.target.value})}
              placeholder="e.g., Google"
            />
          </div>
          <div>
            <label className="text-xs text-gray-600">Role</label>
            <input
              className="w-full border border-gray-300 rounded px-3 py-2"
              value={form.roleTitle}
              onChange={e=>setForm({...form, roleTitle:e.target.value})}
              placeholder="e.g., SDE Intern"
            />
          </div>
          <div>
            <label className="text-xs text-gray-600">Location</label>
            <input
              className="w-full border border-gray-300 rounded px-3 py-2"
              value={form.location}
              onChange={e=>setForm({...form, location:e.target.value})}
              placeholder="e.g., Bangalore / Remote"
            />
          </div>
          <div>
            <label className="text-xs text-gray-600">Source</label>
            <input
              className="w-full border border-gray-300 rounded px-3 py-2"
              value={form.source}
              onChange={e=>setForm({...form, source:e.target.value})}
              placeholder="e.g., Campus, Referral, LinkedIn"
            />
          </div>
          <div>
            <label className="text-xs text-gray-600">Status</label>
            <select
              className="w-full border border-gray-300 rounded px-3 py-2 bg-white"
              value={form.status}
              onChange={e=>setForm({...form, status:e.target.value})}
            >
              {STATUS_OPTIONS.map(s => (
                <option key={s} value={s}>{STATUS_LABELS[s]}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs text-gray-600">Applied on</label>
            <input
              type="date"
              className="w-full border border-gray-300 rounded px-3 py-2"
              value={form.applicationDate}
              onChange={e=>setForm({...form, applicationDate:e.target.value})}
            />
          </div>
          <div className="md:col-span-3">
            <label className="text-xs text-gray-600">Notes (optional)</label>
            <textarea
              rows={2}
              className="w-full border border-gray-300 rounded px-3 py-2"
              value={form.notes}
              onChange={e=>setForm({...form, notes:e.target.value})}
              placeholder="e.g., referral name, OA deadline, recruiter contact, etc."
            />
          </div>
          <div className="md:col-span-3 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 bg-black text-white rounded text-sm disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Add application'}
            </button>
          </div>
        </form>
        <div className="text-[11px] text-gray-500">
          Use this to keep a light-weight pipeline of your applications and interview progress.
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="card p-4 space-y-1">
          <div className="text-xs text-gray-600">Active processes</div>
          <div className="text-2xl font-semibold">{activeCount}</div>
        </div>
        <div className="card p-4 space-y-1">
          <div className="text-xs text-gray-600">Offers</div>
          <div className="text-2xl font-semibold">{offerCount}</div>
        </div>
        <div className="card p-4 space-y-1">
          <div className="text-xs text-gray-600">Total applications</div>
          <div className="text-2xl font-semibold">{items.length}</div>
        </div>
      </div>

      {loading ? (
        <div className="text-sm text-gray-600">Loading interviews...</div>
      ) : items.length === 0 ? (
        <div className="text-sm text-gray-600">No interviews tracked yet. Add your first application above.</div>
      ) : (
        <div className="card p-6">
          <div className="text-sm text-gray-600 mb-3">Your interview pipeline</div>
          <div className="overflow-x-auto text-sm">
            <table className="min-w-full text-xs">
              <thead>
                <tr className="border-b border-gray-200 text-gray-500">
                  <th className="text-left py-1 pr-3">Company</th>
                  <th className="text-left py-1 pr-3">Role</th>
                  <th className="text-left py-1 pr-3">Status</th>
                  <th className="text-left py-1 pr-3">Applied</th>
                  <th className="text-left py-1 pr-3">Days since</th>
                  <th className="text-left py-1 pr-3">Progress</th>
                  <th className="text-left py-1 pr-3"></th>
                </tr>
              </thead>
              <tbody>
                {items.map(it => (
                  <tr key={it._id} className="border-b border-gray-100">
                    <td className="py-1 pr-3">
                      <div className="font-medium text-gray-800">{it.company}</div>
                      {it.location && (
                        <div className="text-[11px] text-gray-500">{it.location}</div>
                      )}
                    </td>
                    <td className="py-1 pr-3">
                      <div className="text-xs text-gray-700">{it.roleTitle || '-'}</div>
                      {it.source && (
                        <div className="text-[11px] text-gray-500">{it.source}</div>
                      )}
                    </td>
                    <td className="py-1 pr-3">
                      <select
                        className="border border-gray-300 rounded px-2 py-1 bg-white text-[11px]"
                        value={it.status}
                        onChange={e=>updateStatus(it._id, e.target.value)}
                      >
                        {STATUS_OPTIONS.map(s => (
                          <option key={s} value={s}>{STATUS_LABELS[s]}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-1 pr-3 text-xs text-gray-700">
                      {it.applicationDate ? new Date(it.applicationDate).toLocaleDateString() : '-'}
                    </td>
                    <td className="py-1 pr-3 text-xs text-gray-700">
                      {typeof it.daysSinceApplied === 'number' ? `${it.daysSinceApplied}d` : '-'}
                    </td>
                    <td className="py-1 pr-3">
                      <div className="h-2 bg-gray-200 rounded-full w-24">
                        <div
                          className={`h-2 rounded-full ${it.status === 'offer' ? 'bg-emerald-500' : it.status === 'rejected' ? 'bg-red-400' : 'bg-black'}`}
                          style={{ width: `${(it.progressScore || 0) * 25}%` }}
                        />
                      </div>
                    </td>
                    <td className="py-1 pr-3 text-right text-[11px] text-gray-500">
                      {it.status === 'offer' && <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700">Offer</span>}
                      {it.status === 'rejected' && <span className="px-2 py-0.5 rounded-full bg-red-50 border border-red-200 text-red-600">Closed</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
