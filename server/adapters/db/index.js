import { config } from '../../config.js'
import { createSupabaseAdapter } from './supabase.js'
import { createSQLiteAdapter } from './sqlite.js'

export function createDBAdapter() {
  if (config.db.provider === 'supabase') return createSupabaseAdapter(config.db.supabase)
  if (config.db.provider === 'sqlite') return createSQLiteAdapter(config.db.filename)
  throw new Error('DB_PROVIDER 请使用 sqlite 或 supabase。旧 JSON 不会自动导入共享账户。')
}
