// 前端 API 客户端：与后端通信；后端不可用时自动回退到纯前端演示模式。
// 后端地址默认同源（部署在同一域名下），开发时可用 VITE_API_BASE 指定。
const API_BASE = (import.meta.env.VITE_API_BASE || '').replace(/\/$/, '')

let tokenGetter = () => null
export function setTokenGetter(fn) { tokenGetter = fn }

async function request(path, options = {}) {
  const token = await tokenGetter()
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) }
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(`${API_BASE}${path}`, { credentials: 'include', ...options, headers, signal: options.signal })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data.ok) {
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

export async function apiAnalyze(text, signal, followup=false, focus, asked) {
  const data = await request('/api/ai/analyze', {
    method: 'POST', body: JSON.stringify({ text, followup, focus, asked }), signal,
  })
  return { requirements: data.requirements, investment:data.investment, mode: data.mode }
}

export async function apiChat({ history, userText, requirementSummary, onToken, signal }) {
  const token = await tokenGetter()
  const headers = { 'Content-Type': 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(`${API_BASE}/api/ai/chat`, {
    method: 'POST', credentials: 'include',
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
  let completed = false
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
      if (evt.done) completed = true
      if (evt.mode) mode = evt.mode
      if (evt.error) throw new Error(evt.error)
    }
  }
  if (!completed) throw new Error('模型回复中断')
  return { answer, mode }
}

export const api = {
  design:(body,signal)=>request('/api/ai/design',{method:'POST',body:JSON.stringify(body),signal}),
  news: force=>request('/api/practices/news'+(force?'?refresh=1':'')),
  quotes: (force=false) => force ? request('/api/quotes/refresh',{method:'POST',body:'{}'}) : request('/api/quotes'),
  evaluate: plan => request('/api/evaluate', { method:'POST', body:JSON.stringify(plan) }),
  listProjects: () => request('/api/projects'),
  getProject: (id) => request(`/api/projects/${encodeURIComponent(id)}`),
  saveProject: (project) => request('/api/projects', { method: 'POST', body: JSON.stringify(project) }),
  deleteProject: (id) => request(`/api/projects/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  getPrices: () => request('/api/prices'),
  getMe: () => request('/api/me'),
}
