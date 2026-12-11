import { config } from '../../config.js'
import { createSupabaseAdapter } from './supabase.js'
import { createMemoryAdapter } from './memory.js'

export async function createDBAdapter() {
  try {
    if (config.db.provider === 'supabase') return createSupabaseAdapter(config.db.supabase)
    return await createMemoryAdapter(config.db.dataFile)
  } catch (error) {
    console.warn('[db] Supabase 适配器初始化失败，回退到本地存储:', error.message)
    return await createMemoryAdapter(config.db.dataFile)
  }
}
