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

  await context.env.DB.prepare(
    'UPDATE plots SET gardener = ?, crop = ?, status = ? WHERE id = ?',
  )
    .bind(gardener, crop, status, id)
    .run()
  return json({ id, gardener, crop, status })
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
