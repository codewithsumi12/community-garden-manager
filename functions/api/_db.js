// Shared helpers for the garden API.

export async function ensureTables(db) {
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS plots (
        id TEXT PRIMARY KEY,
        code TEXT NOT NULL,
        gardener TEXT NOT NULL DEFAULT '',
        crop TEXT NOT NULL DEFAULT '',
        size_sqft INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'available',
        created_at TEXT NOT NULL,
        last_watered_at TEXT,
        water_every_days INTEGER NOT NULL DEFAULT 2
      )`,
    )
    .run()
  // Columns added after first release: ignore "duplicate column" errors.
  for (const sql of [
    'ALTER TABLE plots ADD COLUMN last_watered_at TEXT',
    'ALTER TABLE plots ADD COLUMN water_every_days INTEGER NOT NULL DEFAULT 2',
  ]) {
    try {
      await db.prepare(sql).run()
    } catch {
      // Column already exists.
    }
  }
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS harvests (
        id TEXT PRIMARY KEY,
        plot_id TEXT NOT NULL,
        crop TEXT NOT NULL DEFAULT '',
        quantity_kg REAL NOT NULL DEFAULT 0,
        harvested_at TEXT NOT NULL
      )`,
    )
    .run()
}

export function clean(value, max = 120) {
  return String(value || '')
    .replace(/[<>"'`]/g, '')
    .trim()
    .slice(0, max)
}

export function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    },
  })
}
