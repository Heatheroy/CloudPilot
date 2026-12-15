import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { randomUUID } from 'node:crypto'

export function createSQLiteAdapter(filename) {
  mkdirSync(dirname(filename), { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(filename)
  db.exec(`
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL, title TEXT NOT NULL,
      data TEXT NOT NULL CHECK(json_valid(data)), updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS projects_owner ON projects(user_id, updated_at DESC);
    CREATE TABLE IF NOT EXISTS price_catalog (
      id INTEGER PRIMARY KEY, data TEXT NOT NULL CHECK(json_valid(data)),
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `)
  const decode = row => row && { ...row, data: JSON.parse(row.data) }
  return {
    name: 'sqlite',
    close: () => db.close(),
    getPrices() {
      return decode(db.prepare('SELECT data FROM price_catalog ORDER BY id DESC LIMIT 1').get())?.data
    },
    savePrices(prices) {
      db.prepare('INSERT INTO price_catalog(data) VALUES (?)').run(JSON.stringify(prices))
    },
    listProjects(owner) {
      return db.prepare('SELECT id,title,updated_at FROM projects WHERE user_id=? ORDER BY updated_at DESC').all(owner)
    },
    getProject(owner, id) {
      return decode(db.prepare('SELECT id,title,data,updated_at FROM projects WHERE user_id=? AND id=?').get(owner, id))
    },
    saveProject(owner, project) {
      const { id, title } = project
      const args = [title, JSON.stringify(project), new Date().toISOString(), owner, id || randomUUID()]
      const sql = id
        ? 'UPDATE projects SET title=?,data=?,updated_at=? WHERE user_id=? AND id=?'
        : 'INSERT INTO projects(title,data,updated_at,user_id,id) VALUES (?,?,?,?,?)'
      return decode(db.prepare(sql + ' RETURNING id,title,data,updated_at').get(...args))
    },
    deleteProject(owner, id) {
      return db.prepare('DELETE FROM projects WHERE user_id=? AND id=?').run(owner, id).changes > 0
    },
  }
}
