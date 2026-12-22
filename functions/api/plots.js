import { verifyStaff } from '../_auth.js'
import { clean, ensureTables, json } from './_db.js'

const STATUSES = ['available', 'planted', 'growing', 'ready']

export async function onRequestGet(context) {
  if (!(await verifyStaff(context))) {
    return json({ message: 'Staff login required.' }, 401)
  }
  await ensureTables(context.env.DB)
  const { results } = await context.env.DB.prepare(
    'SELECT * FROM plots ORDER BY created_at DESC',
  ).all()
  return json({ plots: results })
}

export async function onRequestPost(context) {
  if (!(await verifyStaff(context))) {
    return json({ message: 'Staff login required.' }, 401)
  }
  await ensureTables(context.env.DB)
  const body = await context.request.json().catch(() => ({}))
  const code = clean(body.code, 40)
  const gardener = clean(body.gardener)
  const crop = clean(body.crop)
  const size = Number(body.size_sqft)
  const status = STATUSES.includes(body.status) ? body.status : 'available'

  if (!code) return json({ message: 'Plot code is required.' }, 400)
  if (!Number.isFinite(size) || size <= 0) {
    return json({ message: 'Plot size must be a positive number.' }, 400)
  }

  const existing = await context.env.DB.prepare(
    'SELECT id FROM plots WHERE lower(code) = lower(?)',
  )
    .bind(code)
    .first()
  if (existing) return json({ message: 'A plot with this code already exists.' }, 409)

  const id = `PLOT-${Math.random().toString(36).slice(2, 8).toUpperCase()}`
  await context.env.DB.prepare(
    'INSERT INTO plots (id, code, gardener, crop, size_sqft, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
  )
    .bind(id, code, gardener, crop, Math.round(size), status, new Date().toISOString())
    .run()
  return json({ id, code, gardener, crop, size_sqft: Math.round(size), status }, 201)
}
