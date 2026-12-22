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
      const data = await api('/api/plots')
      setPlots(data.plots || [])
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
    if (!q) return plots
    return plots.filter((p) =>
      [p.code, p.gardener, p.crop, statusLabel(p.status)]
        .join(' ')
        .toLowerCase()
        .includes(q),
    )
  }, [plots, search])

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
                      className="danger"
                      aria-label={`Remove plot ${plot.code}`}
                      onClick={() => removePlot(plot)}
                    >
                      Remove
                    </button>
                  </div>
                </li>
              ))}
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
