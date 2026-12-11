// 前端 API 客户端：与后端通信；后端不可用时自动回退到纯前端演示模式。
// 后端地址默认同源（部署在同一域名下），开发时可用 VITE_API_BASE 指定。
const API_BASE = (import.meta.env.VITE_API_BASE || '').replace(/\/$/, '')

let tokenGetter = () => null
export function setTokenGetter(fn) { tokenGetter = fn }

async function request(path, options = {}) {
  const token = tokenGetter()
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) }
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers, signal: options.signal })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const err = new Error(data.message || `请求失败 (${res.status})`)
    err.code = data.error
    err.status = res.status
    throw err
  }
  return data
}

export async function checkBackend() {
  try {
    const res = await fetch(`${API_BASE}/api/health`, { signal: AbortSignal.timeout(3000) })
    if (!res.ok) return null
    return await res.json()
  } catch {
    return null
  }
}

export async function apiAnalyze(text, signal) {
  const data = await request('/api/ai/analyze', {
    method: 'POST', body: JSON.stringify({ text }), signal,
  })
  return { requirements: data.requirements, mode: data.mode }
}

export async function apiChat({ history, userText, requirementSummary, onToken, signal }) {
  const token = tokenGetter()
  const headers = { 'Content-Type': 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(`${API_BASE}/api/ai/chat`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ history, userText, requirementSummary }),
    signal,
  })
  if (!res.ok || !res.body) throw new Error('AI 服务不可用')
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let answer = ''
  let mode = 'live'
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() || ''
    for (const line of lines) {
      const t = line.trim()
      if (!t.startsWith('data:')) continue
      let evt
      try {
        evt = JSON.parse(t.slice(5).trim())
      } catch {
        continue // 忽略非 JSON 心跳帧
      }
      if (evt.token) { answer += evt.token; onToken?.(evt.token) }
      if (evt.mode) mode = evt.mode
      if (evt.error) throw new Error(evt.error)
    }
  }
  return { answer, mode }
}

export const api = {
  listProjects: () => request('/api/projects'),
  getProject: (id) => request(`/api/projects/${encodeURIComponent(id)}`),
  saveProject: (project) => request('/api/projects', { method: 'POST', body: JSON.stringify(project) }),
  deleteProject: (id) => request(`/api/projects/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  getPrices: () => request('/api/prices'),
  getMe: () => request('/api/me'),
}
