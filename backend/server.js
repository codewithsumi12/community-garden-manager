// Express backend for the Community Garden Manager walking skeleton.
// Proves end-to-end connectivity: the React frontend talks to this API.
// The deployed site serves the same routes through Cloudflare Pages
// Functions backed by a D1 database; this server is for local development.

const express = require('express')
const cors = require('cors')

const app = express()
app.use(cors())
app.use(express.json())

const STATUSES = ['available', 'planted', 'growing', 'ready']
let plots = [
  { id: 'PLOT-A01', code: 'A-01', gardener: 'Priya Sharma', crop: 'Tomatoes', size_sqft: 100, status: 'growing' },
  { id: 'PLOT-A02', code: 'A-02', gardener: '', crop: '', size_sqft: 80, status: 'available' },
]

function clean(value, max = 120) {
  return String(value || '').replace(/[<>"'`]/g, '').trim().slice(0, max)
}

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'Community Garden Manager API', time: new Date().toISOString() })
})

app.get('/api/plots', (req, res) => {
  res.json({ plots })
})

app.post('/api/plots', (req, res) => {
  const code = clean(req.body.code, 40)
  const size = Number(req.body.size_sqft)
  if (!code) return res.status(400).json({ message: 'Plot code is required.' })
  if (!Number.isFinite(size) || size <= 0) {
    return res.status(400).json({ message: 'Plot size must be a positive number.' })
  }
  if (plots.some((p) => p.code.toLowerCase() === code.toLowerCase())) {
    return res.status(409).json({ message: 'A plot with this code already exists.' })
  }
  const plot = {
    id: `PLOT-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
    code,
    gardener: clean(req.body.gardener),
    crop: clean(req.body.crop),
    size_sqft: Math.round(size),
    status: STATUSES.includes(req.body.status) ? req.body.status : 'available',
  }
  plots = [plot, ...plots]
  res.status(201).json(plot)
})

app.patch('/api/plots/:id', (req, res) => {
  const plot = plots.find((p) => p.id === req.params.id)
  if (!plot) return res.status(404).json({ message: 'Plot not found.' })
  if (req.body.gardener !== undefined) plot.gardener = clean(req.body.gardener)
  if (req.body.crop !== undefined) plot.crop = clean(req.body.crop)
  if (STATUSES.includes(req.body.status)) plot.status = req.body.status
  res.json(plot)
})

app.delete('/api/plots/:id', (req, res) => {
  const before = plots.length
  plots = plots.filter((p) => p.id !== req.params.id)
  if (plots.length === before) return res.status(404).json({ message: 'Plot not found.' })
  res.json({ deleted: req.params.id })
})

const PORT = process.env.PORT || 4000
app.listen(PORT, () => {
  console.log(`Garden API running on http://localhost:${PORT}`)
})
