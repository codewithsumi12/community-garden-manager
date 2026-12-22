import { verifyStaff } from '../_auth.js'
import { clean, ensureTables, json } from './_db.js'

export async function onRequestGet(context) {
  if (!(await verifyStaff(context))) {
    return json({ message: 'Staff login required.' }, 401)
  }
  await ensureTables(context.env.DB)
  const { results } = await context.env.DB.prepare(
    'SELECT * FROM harvests ORDER BY harvested_at DESC LIMIT 100',
  ).all()
  return json({ harvests: results })
}

export async function onRequestPost(context) {
  if (!(await verifyStaff(context))) {
    return json({ message: 'Staff login required.' }, 401)
  }
  await ensureTables(context.env.DB)
  const db = context.env.DB
  const body = await context.request.json().catch(() => ({}))
  const plotId = String(body.plot_id || '')
  const crop = clean(body.crop)
  const qty = Number(body.quantity_kg)

  if (!plotId) return json({ message: 'Plot is required.' }, 400)
  if (!Number.isFinite(qty) || qty <= 0) {
    return json({ message: 'Harvest quantity must be more than 0 kg.' }, 400)
  }

  const plot = await db.prepare('SELECT * FROM plots WHERE id = ?').bind(plotId).first()
  if (!plot) return json({ message: 'Plot not found.' }, 404)

  const id = `HAR-${Math.random().toString(36).slice(2, 8).toUpperCase()}`
  const now = new Date().toISOString()
  await db
    .prepare(
      'INSERT INTO harvests (id, plot_id, crop, quantity_kg, harvested_at) VALUES (?, ?, ?, ?, ?)',
    )
    .bind(id, plotId, crop || plot.crop, qty, now)
    .run()
  return json({ id, plot_id: plotId, crop: crop || plot.crop, quantity_kg: qty, harvested_at: now }, 201)
}
