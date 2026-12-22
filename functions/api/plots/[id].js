import { verifyStaff } from '../../_auth.js'
import { clean, ensureTables, json } from '../_db.js'

const STATUSES = ['available', 'planted', 'growing', 'ready']

export async function onRequestPatch(context) {
  if (!(await verifyStaff(context))) {
    return json({ message: 'Staff login required.' }, 401)
  }
  await ensureTables(context.env.DB)
  const id = context.params.id
  const body = await context.request.json().catch(() => ({}))

  const plot = await context.env.DB.prepare('SELECT * FROM plots WHERE id = ?')
    .bind(id)
    .first()
  if (!plot) return json({ message: 'Plot not found.' }, 404)

  const gardener = body.gardener === undefined ? plot.gardener : clean(body.gardener)
  const crop = body.crop === undefined ? plot.crop : clean(body.crop)
  const status = STATUSES.includes(body.status) ? body.status : plot.status
  let waterEvery = plot.water_every_days || 2
  if (body.water_every_days !== undefined) {
    const days = Number(body.water_every_days)
    if (!Number.isFinite(days) || days < 1 || days > 30) {
      return json({ message: 'Watering interval must be between 1 and 30 days.' }, 400)
    }
    waterEvery = Math.round(days)
  }

  await context.env.DB.prepare(
    'UPDATE plots SET gardener = ?, crop = ?, status = ?, water_every_days = ? WHERE id = ?',
  )
    .bind(gardener, crop, status, waterEvery, id)
    .run()
  return json({ id, gardener, crop, status, water_every_days: waterEvery })
}

export async function onRequestDelete(context) {
  if (!(await verifyStaff(context))) {
    return json({ message: 'Staff login required.' }, 401)
  }
  await ensureTables(context.env.DB)
  const id = context.params.id
  const result = await context.env.DB.prepare('DELETE FROM plots WHERE id = ?')
    .bind(id)
    .run()
  if (!result.meta.changes) return json({ message: 'Plot not found.' }, 404)
  return json({ deleted: id })
}
