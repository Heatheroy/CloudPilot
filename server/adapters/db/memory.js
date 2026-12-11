import fs from 'node:fs/promises'
import path from 'node:path'

export async function createMemoryAdapter(dataFile) {
  let state = { projects: [], prices: null }

  async function load() {
    try {
      const raw = await fs.readFile(dataFile, 'utf8')
      state = { ...state, ...JSON.parse(raw) }
    } catch { /* 文件不存在则用空状态 */ }
  }
  async function persist() {
    await fs.mkdir(path.dirname(dataFile), { recursive: true })
    await fs.writeFile(dataFile, JSON.stringify(state, null, 2), 'utf8')
  }

  await load()

  return {
    name: 'memory',

    async getPrices() { return state.prices },
    async savePrices(prices) { state.prices = prices; await persist(); return { ok: true } },

    async listProjects(userId) {
      return state.projects.filter((p) => p.user_id === userId).sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    },
    async getProject(userId, id) {
      return state.projects.find((p) => p.user_id === userId && p.id === id) || null
    },
    async saveProject(userId, project) {
      const now = new Date().toISOString()
      if (project.id) {
        const idx = state.projects.findIndex((p) => p.user_id === userId && p.id === project.id)
        if (idx >= 0) {
          state.projects[idx] = { ...state.projects[idx], data: project, updated_at: now }
          await persist()
          return state.projects[idx]
        }
      }
      const record = {
        id: `p_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        user_id: userId,
        title: project.title || '未命名方案',
        data: project,
        updated_at: now,
      }
      state.projects.push(record)
      await persist()
      return record
    },
    async deleteProject(userId, id) {
      state.projects = state.projects.filter((p) => !(p.user_id === userId && p.id === id))
      await persist()
      return { ok: true }
    },
  }
}
