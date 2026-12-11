import express from 'express'
import cors from 'cors'
import { config } from './config.js'
import { createAIAdapter } from './adapters/ai/index.js'
import { createDBAdapter } from './adapters/db/index.js'
import { createAuthAdapter } from './adapters/auth/index.js'
import { VENDOR_PRICES } from '../src/lib/catalog.js'

const ai = createAIAdapter()
const db = await createDBAdapter()
const auth = createAuthAdapter()

const app = express()
const allowedOrigins = [
  ...config.frontendUrl.split(',').map((s) => s.trim()),
  'http://localhost:5173', 'http://127.0.0.1:5173',
  'http://localhost:3000', 'http://127.0.0.1:3000',
]
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true)
    callback(new Error('CORS: origin not allowed'))
  },
  credentials: true,
}))
app.use(express.json({ limit: '1mb' }))

// ---------- 鉴权中间件 ----------
async function optionalAuth(req, res, next) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) {
    if (auth.name === 'none') {
      req.user = await auth.verify(token)
      return next()
    }
    return res.status(401).json({ error: 'login_required', message: '请先登录' })
  }
  try {
    req.user = await auth.verify(token)
    next()
  } catch {
    res.status(401).json({ error: 'invalid_token', message: '登录凭据无效或已过期' })
  }
}

function requireAdmin(req, res, next) {
  if (!config.adminApiKey) return res.status(403).json({ error: 'admin_disabled', message: '管理接口未启用' })
  if (req.headers['x-api-key'] !== config.adminApiKey) return res.status(403).json({ error: 'forbidden' })
  next()
}

// ---------- 健康检查 ----------
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, adapters: { ai: ai.name, db: db.name, auth: auth.name }, time: new Date().toISOString() })
})

// ---------- AI 需求解析 ----------
app.post('/api/ai/analyze', optionalAuth, async (req, res) => {
  try {
    const text = String(req.body?.text || '').slice(0, 3000)
    if (!text) return res.status(400).json({ error: 'empty_text' })
    const requirements = await ai.analyze(text)
    res.json({ ok: true, requirements, mode: ai.name === 'mock' ? 'demo' : 'live' })
  } catch (error) {
    console.error('[ai/analyze]', error)
    res.status(502).json({ error: 'ai_error', message: error.message, mode: 'demo' })
  }
})

// ---------- AI 对话（SSE 流式）----------
app.post('/api/ai/chat', optionalAuth, async (req, res) => {
  const { history = [], userText = '', requirementSummary = '' } = req.body || {}
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
  res.setHeader('Cache-Control', 'no-cache, no-transform')
  res.setHeader('Connection', 'keep-alive')
  res.flushHeaders?.()

  const send = (obj) => res.write(`data: ${JSON.stringify(obj)}\n\n`)
  try {
    const answer = await ai.chat({
      history,
      userText,
      requirementSummary,
      onToken: (token) => send({ token }),
    })
    send({ done: true, answer, mode: ai.name === 'mock' ? 'demo' : 'live' })
  } catch (error) {
    console.error('[ai/chat]', error)
    send({ error: error.message, done: true, mode: 'demo' })
  } finally {
    res.end()
  }
})

// ---------- 价格目录 ----------
app.get('/api/prices', optionalAuth, async (_req, res) => {
  try {
    const stored = await db.getPrices()
    res.json({ ok: true, prices: stored || VENDOR_PRICES, source: stored ? 'database' : 'builtin' })
  } catch (error) {
    res.status(502).json({ error: 'db_error', message: error.message })
  }
})

app.put('/api/prices', optionalAuth, requireAdmin, async (req, res) => {
  try {
    await db.savePrices(req.body)
    res.json({ ok: true })
  } catch (error) {
    res.status(502).json({ error: 'db_error', message: error.message })
  }
})

// ---------- 方案存取 ----------
app.get('/api/projects', optionalAuth, async (req, res) => {
  try {
    res.json({ ok: true, projects: await db.listProjects(req.user.id) })
  } catch (error) {
    res.status(502).json({ error: 'db_error', message: error.message })
  }
})

app.get('/api/projects/:id', optionalAuth, async (req, res) => {
  try {
    const project = await db.getProject(req.user.id, req.params.id)
    if (!project) return res.status(404).json({ error: 'not_found' })
    res.json({ ok: true, project })
  } catch (error) {
    res.status(502).json({ error: 'db_error', message: error.message })
  }
})

app.post('/api/projects', optionalAuth, async (req, res) => {
  try {
    const saved = await db.saveProject(req.user.id, req.body || {})
    res.json({ ok: true, project: saved })
  } catch (error) {
    res.status(502).json({ error: 'db_error', message: error.message })
  }
})

app.delete('/api/projects/:id', optionalAuth, async (req, res) => {
  try {
    await db.deleteProject(req.user.id, req.params.id)
    res.json({ ok: true })
  } catch (error) {
    res.status(502).json({ error: 'db_error', message: error.message })
  }
})

// ---------- 当前用户 ----------
app.get('/api/me', optionalAuth, (req, res) => {
  res.json({ ok: true, user: req.user, mode: auth.name })
})

app.listen(config.port, '0.0.0.0', () => {
  console.log(`CloudPilot API 运行于 http://0.0.0.0:${config.port}`)
  console.log(`适配器: AI=${ai.name} DB=${db.name} AUTH=${auth.name}`)
})
