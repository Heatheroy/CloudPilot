import { createClient } from '@supabase/supabase-js'

export function createSupabaseAdapter({ url, serviceRoleKey }) {
  if (!url || !serviceRoleKey) throw new Error('SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY 未配置')
  // 服务端使用 service role 以绕过 RLS；所有查询仍强制带 user_id 约束。
  const client = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  return {
    name: 'supabase',
    client,

    async getPrices() {
      const { data, error } = await client.from('price_catalog').select('*').order('updated_at', { ascending: false }).limit(1)
      if (error) throw error
      return data?.[0]?.data || null
    },

    async savePrices(prices) {
      const { error } = await client.from('price_catalog').insert({ data: prices, updated_at: new Date().toISOString() })
      if (error) throw error
      return { ok: true }
    },

    async listProjects(userId) {
      const { data, error } = await client.from('projects').select('id,title,updated_at').eq('user_id', userId).order('updated_at', { ascending: false })
      if (error) throw error
      return data || []
    },

    async getProject(userId, id) {
      const { data, error } = await client.from('projects').select('*').eq('user_id', userId).eq('id', id).maybeSingle()
      if (error) throw error
      return data
    },

    async saveProject(userId, project) {
      const record = {
        user_id: userId,
        title: project.title || '未命名方案',
        data: project,
        updated_at: new Date().toISOString(),
      }
      if (project.id) {
        const { data, error } = await client.from('projects').update(record).eq('user_id', userId).eq('id', project.id).select().maybeSingle()
        if (error) throw error
        return data
      }
      const { data, error } = await client.from('projects').insert(record).select().single()
      if (error) throw error
      return data
    },

    async deleteProject(userId, id) {
      const { data, error } = await client.from('projects').delete().eq('user_id', userId).eq('id', id).select('id')
      if (error) throw error
      return data.length > 0
    },
  }
}
