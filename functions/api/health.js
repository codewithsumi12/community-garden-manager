import { json } from './_db.js'

// Public health check: proves the React frontend can talk to the backend.
export async function onRequestGet(context) {
  let database = 'not connected'
  try {
    await context.env.DB.prepare('SELECT 1').first()
    database = 'connected'
  } catch {
    database = 'not connected'
  }
  return json({
    status: 'ok',
    service: 'Community Garden Manager API',
    database,
    time: new Date().toISOString(),
  })
}
