import { verifyStaff } from '../../../_auth.js'
import { ensureTables, json } from '../../_db.js'

// Mark a plot as watered right now.
export async function onRequestPost(context) {
  if (!(await verifyStaff(context))) {
    return json({ message: 'Staff login required.' }, 401)
  }
  await ensureTables(context.env.DB)
  const id = context.params.id
  const plot = await context.env.DB.prepare('SELECT * FROM plots WHERE id = ?')
    .bind(id)
    .first()
  if (!plot) return json({ message: 'Plot not found.' }, 404)

  const now = new Date().toISOString()
  await context.env.DB.prepare('UPDATE plots SET last_watered_at = ? WHERE id = ?')
    .bind(now, id)
    .run()
  return json({ id, last_watered_at: now })
}
