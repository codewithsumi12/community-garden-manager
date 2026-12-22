import { useCallback, useEffect, useMemo, useState } from 'react'
import { auth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from './firebase.js'

const API_BASE = window.location.hostname.endsWith('vercel.app')
  ? 'https://community-garden-manager.pages.dev'
  : ''

const STATUSES = [
  { value: 'available', label: 'Available' },
  { value: 'planted', label: 'Planted' },
  { value: 'growing', label: 'Growing' },
  { value: 'ready', label: 'Ready to Harvest' },
]

function cleanText(value) {
  return String(value || '').replace(/[<>"'`]/g, '').trim()
}

function statusLabel(value) {
  const found = STATUSES.find((s) => s.value === value)
  return found ? found.label : value
}

export default function App() {
  const [user, setUser] = useState(null)
  const [authReady, setAuthReady] = useState(false)
  const [plots, setPlots] = useState([])
  const [harvests, setHarvests] = useState([])
  const [statusFilter, setStatusFilter] = useState('all')
  const [harvestForm, setHarvestForm] = useState({ plot_id: '', quantity_kg: '' })
  const [editing, setEditing] = useState(null)
  const [editForm, setEditForm] = useState({ gardener: '', crop: '', water_every_days: '2' })
  const [loading, setLoading] = useState(false)
  const [health, setHealth] = useState(null)
  const [search, setSearch] = useState('')
  const [toast, setToast] = useState('')
  const [errors, setErrors] = useState({})
  const [form, setForm] = useState({
    code: '',
    gardener: '',
    crop: '',
    size_sqft: '',
    status: 'available',
  })

  useEffect(() => onAuthStateChanged(auth, (u) => {
    setUser(u)
    setAuthReady(true)
  }), [])

  const api = useCallback(async (path, options = {}) => {
    const token = await auth.currentUser.getIdToken()
    const res = await fetch(API_BASE + path, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...(options.headers || {}),
      },
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.message || 'Request failed. Please try again.')
    return data
  }, [])

  const loadPlots = useCallback(async () => {
    setLoading(true)
    try {
      const [data, harvestData] = await Promise.all([
        api('/api/plots'),
        api('/api/harvests').catch(() => ({ harvests: [] })),
      ])
      setPlots(data.plots || [])
      setHarvests(harvestData.harvests || [])
    } catch (err) {
      setToast(err.message)
    } finally {
      setLoading(false)
    }
  }, [api])

  useEffect(() => {
    fetch(API_BASE + '/api/health')
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => setHealth({ status: 'offline' }))
  }, [])

  useEffect(() => {
    if (user) loadPlots()
  }, [user, loadPlots])

  useEffect(() => {
    if (!toast) return undefined
    const t = setTimeout(() => setToast(''), 4000)
    return () => clearTimeout(t)
  }, [toast])

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    return plots.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false
      if (!q) return true
      return [p.code, p.gardener, p.crop, statusLabel(p.status)]
        .join(' ')
        .toLowerCase()
        .includes(q)
    })
  }, [plots, search, statusFilter])

  const wateringDue = useMemo(() => plots.filter((p) => {
    if (p.status === 'available') return false
    if (!p.last_watered_at) return true
    const due = new Date(p.last_watered_at).getTime()
      + (p.water_every_days || 2) * 86400000
    return due <= Date.now()
  }), [plots])

  const topCrops = useMemo(() => {
    const byCrop = {}
    harvests.forEach((h) => {
      const key = h.crop || 'Crop'
      byCrop[key] = (byCrop[key] || 0) + Number(h.quantity_kg || 0)
    })
    return Object.entries(byCrop)
      .map(([crop, kg]) => ({ crop, kg }))
      .sort((a, b) => b.kg - a.kg)
      .slice(0, 5)
  }, [harvests])

  const totalHarvestKg = useMemo(
    () => harvests.reduce((sum, h) => sum + Number(h.quantity_kg || 0), 0),
    [harvests],
  )

  const counts = useMemo(() => ({
    total: plots.length,
    available: plots.filter((p) => p.status === 'available').length,
    growing: plots.filter((p) => p.status === 'growing' || p.status === 'planted').length,
    ready: plots.filter((p) => p.status === 'ready').length,
  }), [plots])

  async function handleAdd(event) {
    event.preventDefault()
    const next = {}
    if (!cleanText(form.code)) next.code = true
    if (!form.size_sqft || Number(form.size_sqft) <= 0) next.size_sqft = true
    setErrors(next)
    if (Object.keys(next).length) return

    setLoading(true)
    try {
      await api('/api/plots', {
        method: 'POST',
        body: JSON.stringify({
          code: cleanText(form.code),
          gardener: cleanText(form.gardener),
          crop: cleanText(form.crop),
          size_sqft: Number(form.size_sqft),
          status: form.status,
        }),
      })
      console.log('[Analytics] User interacted with Walking Skeleton')
      setForm({ code: '', gardener: '', crop: '', size_sqft: '', status: 'available' })
      setToast('Plot added.')
      await loadPlots()
    } catch (err) {
      setToast(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function changeStatus(plot, status) {
    try {
      await api(`/api/plots/${plot.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      })
      console.log('[Analytics] User interacted with Walking Skeleton')
      setToast(`Plot ${plot.code} marked ${statusLabel(status)}.`)
      await loadPlots()
    } catch (err) {
      setToast(err.message)
    }
  }

  async function removePlot(plot) {
    try {
      await api(`/api/plots/${plot.id}`, { method: 'DELETE' })
      console.log('[Analytics] User interacted with Walking Skeleton')
      setToast(`Plot ${plot.code} removed.`)
      await loadPlots()
    } catch (err) {
      setToast(err.message)
    }
  }

  async function waterPlot(plot) {
    try {
      await api(`/api/plots/${plot.id}/water`, { method: 'POST' })
      console.log('[Analytics] User interacted with Walking Skeleton')
      setToast(`Plot ${plot.code} watered.`)
      await loadPlots()
    } catch (err) {
      setToast(err.message)
    }
  }

  function startEdit(plot) {
    setEditing(plot.id)
    setEditForm({
      gardener: plot.gardener || '',
      crop: plot.crop || '',
      water_every_days: String(plot.water_every_days || 2),
    })
  }

  async function saveEdit(plot) {
    try {
      await api(`/api/plots/${plot.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          gardener: cleanText(editForm.gardener),
          crop: cleanText(editForm.crop),
          water_every_days: Number(editForm.water_every_days) || 2,
        }),
      })
      console.log('[Analytics] User interacted with Walking Skeleton')
      setEditing(null)
      setToast(`Plot ${plot.code} updated.`)
      await loadPlots()
    } catch (err) {
      setToast(err.message)
    }
  }

  function exportCsv() {
    const rows = [
      ['Plot', 'Gardener', 'Crop', 'Size (sq ft)', 'Status', 'Last Watered'],
      ...plots.map((p) => [
        p.code, p.gardener || '', p.crop || '', p.size_sqft,
        statusLabel(p.status), p.last_watered_at || '',
      ]),
      [],
      ['Harvest Plot', 'Crop', 'Quantity (kg)', 'Date'],
      ...harvests.map((h) => {
        const plot = plots.find((p) => p.id === h.plot_id)
        return [plot ? plot.code : '', h.crop || '', h.quantity_kg, h.harvested_at]
      }),
    ]
    const csv = rows
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'community-garden-report.csv'
    a.click()
    URL.revokeObjectURL(url)
    console.log('[Analytics] User interacted with Walking Skeleton')
    setToast('Report downloaded.')
  }

  async function handleHarvest(event) {
    event.preventDefault()
    const next = {}
    if (!harvestForm.plot_id) next.harvestPlot = true
    if (!harvestForm.quantity_kg || Number(harvestForm.quantity_kg) <= 0) next.harvestQty = true
    setErrors(next)
    if (Object.keys(next).length) return
    try {
      await api('/api/harvests', {
        method: 'POST',
        body: JSON.stringify({
          plot_id: harvestForm.plot_id,
          quantity_kg: Number(harvestForm.quantity_kg),
        }),
      })
      console.log('[Analytics] User interacted with Walking Skeleton')
      setHarvestForm({ plot_id: '', quantity_kg: '' })
      setToast('Harvest recorded.')
      await loadPlots()
    } catch (err) {
      setToast(err.message)
    }
  }

  if (!authReady) {
    return (
      <div className="center-page">
        <div className="spinner" role="status" aria-label="Loading" />
        <p>Loading...</p>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="center-page">
        <div className="login-card">
          <div className="login-mark" aria-hidden="true">CG</div>
          <h1>Community Garden Manager</h1>
          <p className="muted">Staff sign-in to manage garden plots.</p>
          <p className="health-line" role="status">
            Backend status:{' '}
            <strong>{health && health.status === 'ok' ? 'Connected' : 'Checking...'}</strong>
          </p>
          <button
            type="button"
            className="primary"
            onClick={() => signInWithPopup(auth, new GoogleAuthProvider()).catch(() => setToast('Sign-in failed. Please try again.'))}
          >
            Sign in with Google
          </button>
          {toast && <p className="form-error" role="alert">{toast}</p>}
        </div>
      </div>
    )
  }

  return (
    <div className="page">
      <nav className="navbar" aria-label="Main">
        <div className="nav-inner">
          <div className="nav-brand">
            <span className="nav-mark" aria-hidden="true">CG</span>
            <div>
              <strong>Community Garden Manager</strong>
              <span>Walking Skeleton · Frontend ↔ Backend</span>
            </div>
          </div>
          <div className="nav-user">
            <span className={health && health.status === 'ok' ? 'dot ok' : 'dot'} aria-hidden="true" />
            <span className="nav-email">{user.email}</span>
            <button type="button" className="ghost" onClick={() => signOut(auth)}>
              Logout
            </button>
          </div>
        </div>
      </nav>

      <header className="hero">
        <div className="hero-inner">
          <h1>Garden Plots</h1>
          <p>
            Every plot, gardener and planting status in one place — served live
            from the backend API{health && health.database ? ` (database ${health.database})` : ''}.
          </p>
          <div className="hero-stats" aria-label="Summary">
            <div><strong>{counts.total}</strong><span>Total Plots</span></div>
            <div><strong>{counts.available}</strong><span>Available</span></div>
            <div><strong>{counts.growing}</strong><span>Planted / Growing</span></div>
            <div><strong>{counts.ready}</strong><span>Ready to Harvest</span></div>
            <div><strong>{wateringDue.length}</strong><span>Need Watering</span></div>
            <div><strong>{totalHarvestKg.toFixed(1)} kg</strong><span>Total Harvest</span></div>
          </div>
        </div>
      </header>

      <main className="content">
        <section className="panel" aria-labelledby="add-heading">
          <h2 id="add-heading">Add a Plot</h2>
          <form className="plot-form" onSubmit={handleAdd} noValidate>
            <label>
              Plot Code *
              <input
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="e.g. A-01"
                aria-label="Plot code"
                aria-invalid={errors.code || undefined}
                className={errors.code ? 'invalid' : ''}
              />
            </label>
            <label>
              Gardener
              <input
                value={form.gardener}
                onChange={(e) => setForm({ ...form, gardener: e.target.value })}
                placeholder="Assigned gardener"
                aria-label="Gardener name"
              />
            </label>
            <label>
              Crop
              <input
                value={form.crop}
                onChange={(e) => setForm({ ...form, crop: e.target.value })}
                placeholder="e.g. Tomatoes"
                aria-label="Crop"
              />
            </label>
            <label>
              Size (sq ft) *
              <input
                type="number"
                min="1"
                value={form.size_sqft}
                onChange={(e) => setForm({ ...form, size_sqft: e.target.value })}
                placeholder="100"
                aria-label="Plot size in square feet"
                aria-invalid={errors.size_sqft || undefined}
                className={errors.size_sqft ? 'invalid' : ''}
              />
            </label>
            <label>
              Status
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                aria-label="Plot status"
              >
                {STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
            </label>
            <button type="submit" className="primary" disabled={loading}>
              {loading ? 'Please wait...' : 'Add Plot'}
            </button>
          </form>
        </section>

        <section className="panel" aria-labelledby="plots-heading">
          <div className="panel-head">
            <h2 id="plots-heading">All Plots</h2>
            <input
              className="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search code, gardener or crop"
              aria-label="Search plots"
            />
          </div>
          <div className="filter-chips" role="group" aria-label="Filter by status">
            <button type="button" className={statusFilter === 'all' ? 'chip active' : 'chip'} onClick={() => setStatusFilter('all')}>All</button>
            {STATUSES.map((s) => (
              <button
                key={s.value}
                type="button"
                className={statusFilter === s.value ? 'chip active' : 'chip'}
                onClick={() => setStatusFilter(s.value)}
              >
                {s.label}
              </button>
            ))}
          </div>

          {loading && plots.length === 0 ? (
            <div className="loading-box">
              <div className="spinner" role="status" aria-label="Loading plots" />
              <p>Loading plots from the backend...</p>
            </div>
          ) : visible.length === 0 ? (
            <p className="empty">No data found</p>
          ) : (
            <ul className="plot-grid">
              {visible.map((plot) => (
                <li key={plot.id} className="plot-card">
                  <div className="plot-top">
                    <strong className="plot-code">{plot.code}</strong>
                    <span className={`pill pill-${plot.status}`}>{statusLabel(plot.status)}</span>
                  </div>
                  <dl>
                    <div><dt>Gardener</dt><dd>{plot.gardener || 'Not assigned'}</dd></div>
                    <div><dt>Crop</dt><dd>{plot.crop || '—'}</dd></div>
                    <div><dt>Size</dt><dd>{plot.size_sqft} sq ft</dd></div>
                    <div>
                      <dt>Last Watered</dt>
                      <dd>
                        {plot.last_watered_at
                          ? new Date(plot.last_watered_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
                          : 'Never'}
                        {wateringDue.some((p) => p.id === plot.id) ? ' · Due now' : ''}
                      </dd>
                    </div>
                  </dl>
                  <div className="plot-actions">
                    <label className="sr-only" htmlFor={`status-${plot.id}`}>
                      Change status for plot {plot.code}
                    </label>
                    <select
                      id={`status-${plot.id}`}
                      value={plot.status}
                      onChange={(e) => changeStatus(plot, e.target.value)}
                    >
                      {STATUSES.map((s) => (
                        <option key={s.value} value={s.value}>{s.label}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="edit-btn"
                      aria-label={`Edit plot ${plot.code}`}
                      onClick={() => startEdit(plot)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="water-btn"
                      aria-label={`Mark plot ${plot.code} as watered`}
                      onClick={() => waterPlot(plot)}
                    >
                      Water
                    </button>
                    <button
                      type="button"
                      className="danger"
                      aria-label={`Remove plot ${plot.code}`}
                      onClick={() => removePlot(plot)}
                    >
                      Remove
                    </button>
                  </div>
                  {editing === plot.id && (
                    <div className="edit-box">
                      <label>
                        Gardener
                        <input
                          value={editForm.gardener}
                          onChange={(e) => setEditForm({ ...editForm, gardener: e.target.value })}
                          aria-label="Edit gardener"
                        />
                      </label>
                      <label>
                        Crop
                        <input
                          value={editForm.crop}
                          onChange={(e) => setEditForm({ ...editForm, crop: e.target.value })}
                          aria-label="Edit crop"
                        />
                      </label>
                      <label>
                        Water every (days)
                        <input
                          type="number"
                          min="1"
                          max="30"
                          value={editForm.water_every_days}
                          onChange={(e) => setEditForm({ ...editForm, water_every_days: e.target.value })}
                          aria-label="Watering interval in days"
                        />
                      </label>
                      <div className="edit-actions">
                        <button type="button" className="primary small-primary" onClick={() => saveEdit(plot)}>
                          Save
                        </button>
                        <button type="button" className="ghost" onClick={() => setEditing(null)}>
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel" aria-labelledby="map-heading">
          <div className="panel-head">
            <h2 id="map-heading">Garden Map</h2>
            <button type="button" className="ghost" onClick={exportCsv}>
              Download Report (CSV)
            </button>
          </div>
          {plots.length === 0 ? (
            <p className="empty">No data found</p>
          ) : (
            <>
              <ul className="garden-map">
                {plots.map((p) => (
                  <li key={p.id} className={`map-cell map-${p.status}`}>
                    <strong>{p.code}</strong>
                    <span>{p.crop || statusLabel(p.status)}</span>
                  </li>
                ))}
              </ul>
              <div className="map-legend" aria-label="Map legend">
                {STATUSES.map((s) => (
                  <span key={s.value}>
                    <i className={`map-dot map-${s.value}`} aria-hidden="true" />
                    {s.label}
                  </span>
                ))}
              </div>
            </>
          )}
          {topCrops.length > 0 && (
            <div className="top-crops">
              <h3>Top Harvested Crops</h3>
              {topCrops.map(({ crop, kg }) => (
                <div className="crop-row" key={crop}>
                  <span>{crop}</span>
                  <div className="crop-bar">
                    <div style={{ width: `${Math.max(6, (kg / topCrops[0].kg) * 100)}%` }} />
                  </div>
                  <strong>{kg.toFixed(1)} kg</strong>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="panel" aria-labelledby="harvest-heading">
          <div className="panel-head">
            <h2 id="harvest-heading">Harvest Log</h2>
            <span className="muted">Total recorded: {totalHarvestKg.toFixed(1)} kg</span>
          </div>
          <form className="plot-form harvest-form" onSubmit={handleHarvest} noValidate>
            <label>
              Plot *
              <select
                value={harvestForm.plot_id}
                onChange={(e) => setHarvestForm({ ...harvestForm, plot_id: e.target.value })}
                aria-label="Select plot for harvest"
                aria-invalid={errors.harvestPlot || undefined}
                className={errors.harvestPlot ? 'invalid' : ''}
              >
                <option value="">Select a plot</option>
                {plots.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code}{p.crop ? ` — ${p.crop}` : ''}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Quantity (kg) *
              <input
                type="number"
                min="0.1"
                step="0.1"
                value={harvestForm.quantity_kg}
                onChange={(e) => setHarvestForm({ ...harvestForm, quantity_kg: e.target.value })}
                placeholder="2.5"
                aria-label="Harvest quantity in kilograms"
                aria-invalid={errors.harvestQty || undefined}
                className={errors.harvestQty ? 'invalid' : ''}
              />
            </label>
            <button type="submit" className="primary" disabled={loading}>
              Record Harvest
            </button>
          </form>
          {harvests.length === 0 ? (
            <p className="empty">No data found</p>
          ) : (
            <ul className="harvest-list">
              {harvests.slice(0, 10).map((h) => {
                const plot = plots.find((p) => p.id === h.plot_id)
                return (
                  <li key={h.id}>
                    <strong>{plot ? plot.code : 'Plot'}</strong>
                    <span>{h.crop || 'Crop'} · {Number(h.quantity_kg).toFixed(1)} kg</span>
                    <span className="muted">
                      {new Date(h.harvested_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </main>

      <footer className="footer">
        <p>Community Garden Manager · Walking Skeleton</p>
        <p>Built by <strong>Suman Kumar Paswan</strong> · Software Trainee @ Prodesk IT</p>
      </footer>

      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  )
}
