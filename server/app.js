import {localDesign} from '../src/lib/continuity.js'
import { generateDesign } from './architect.js'
import { amounts } from '../src/lib/amounts.js'
import { topics, fees, requiredFor, investmentFields } from '../src/lib/intake.js'
import { labels } from '../src/lib/journey.js'
import { newsReader } from './news.js'
import news from '../src/data/news.json' with {type:'json'}
import { createFeed } from './pricing/feed.js'
import express from 'express'
import cors from 'cors'
import { config } from './config.js'
import { createAIAdapter } from './adapters/ai/index.js'
import { createDBAdapter } from './adapters/db/index.js'
import { createNoneAdapter } from './adapters/auth/none.js'
import { createAuthAdapter } from './adapters/auth/index.js'
import { VENDOR_PRICES } from '../src/lib/catalog.js'
import { check, validatePlan, validatePrices, extractedFields, evaluate } from '../src/lib/decision.js'

export function createApp({ readNews=newsReader(news), feed = createFeed(), db = createDBAdapter(), ai = createAIAdapter(), auth = createAuthAdapter(), allowGuests = process.env.ALLOW_GUESTS==='true', adminKey = config.adminApiKey } = {}) {
  const app = express()
  const api = express.Router()
  app.disable('x-powered-by')
  app.use('/api', api)
  const allowed = new Set(config.frontendUrl.split(',').map(s => s.trim()))
  api.use((req,res,next) => {
    res.set('Cache-Control', 'no-store')
    const origin = req.headers.origin
    if (origin && !allowed.has(origin) && !['http','https'].some(p => origin === p + '://' + req.get('host'))) {
      return res.status(403).json({ message: '来源未授权' })
    }
    next()
  })
  api.use(cors({ origin: true, credentials: true }), express.json({ limit: '256kb' }))
  api.get('/health', (_req,res) => {
    res.json({ ok:true, adapters:{ ai: ai.name, db: db.name, auth: auth.name } })
  })
  const visitor=createNoneAdapter()
  api.use(async (req,res,next) => {
    if (auth.name === 'none') req.user = auth.verify(req,res)
    else if(allowGuests && req.headers.authorization===undefined && !(req.method==='PUT' && req.path==='/prices')){
      req.user=visitor.verify(req,res)
      req.visitor=true
    } else {
      const token = req.get('authorization')?.match(/^Bearer (.+)$/)?.[1]
      if (!token) return res.status(401).json({ error:'login_required', message:'请先登录' })
      try { req.user = await auth.verify(token) }
      catch { return res.status(401).json({ error:'invalid_token', message:'登录已过期，请重新登录' }) }
    }
    next()
  })
  api.get('/me', (req,res) => res.json({ ok:true, user:req.user, mode:req.visitor?'none':auth.name }))
  const usage = new Map()
  api.use('/ai', (req,res,next) => {
    const key = auth.name === 'none'||req.visitor ? req.ip : req.user.id
    const now = Date.now()
    for (const [id, value] of usage) if (value.until < now) usage.delete(id)
    const calls = usage.get(key) || { count:0, until:now + 60000 }
    usage.set(key, calls)
    if (++calls.count > 30) return res.status(429).json({ message:'调用次数过多，请稍后重试' })
    next()
  })
  const mode = ai.name === 'mock' ? 'demo' : 'live'
  const validText = t => typeof t === 'string' && t.trim() && t.length <= 3000
  function deadline(res) {
    const controller = new AbortController()
    res.on('close', () => controller.abort())
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(45000)])
    return { signal, timeout: new Promise((_,reject) => signal.addEventListener('abort', () => reject(signal.reason), { once:true })) }
  }
  api.post('/ai/design', async (req,res) => {
    const {requirements,design,instruction='',citations}=req.body||{}
    check(typeof instruction==='string'&&instruction.length<=800,'修改意见最多 800 字')
    const plan=validatePlan({requirements,design,citations,market:{}})
    check(plan.requirements.scenario||plan.requirements.description,'请先填写业务场景')
    const controller=new AbortController()
    res.on('close',()=>controller.abort())
    const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(95000)])
    try{
      if(!ai.design)throw new Error('未启用 AI 设计')
      const result=await generateDesign(ai,plan.requirements,plan.design,instruction,signal,plan.citations)
      res.json({ok:true,design:result})
    }catch(e){
      if(controller.signal.aborted)return
      if(!plan.design&&!instruction)return res.json({ok:true,design:localDesign(plan.requirements,plan.citations)})
      if(e.status===400&&!e.name?.includes('Syntax')&&e.message&&!e.message.includes('Kimi'))return res.status(422).json({message:e.message})
      res.status(502).json({message:signal.aborted?'设计超时，请重试。':'生成失败，请重新生成或使用基础路线。'})
    }
  })
  api.post('/ai/analyze', async (req,res) => {
    check(validText(req.body?.text), '需求应为 1 至 3000 字')
    const { focus, text }=req.body
    let context=Object.hasOwn(labels,req.body.asked)?'上一轮追问的是'+labels[req.body.asked]+'，结合上下文解析本轮简短回答。':''
    if(focus){
      check(topics.includes(focus.key) && ['',...requiredFor(focus.key),'targetHours',...Object.keys(fees)].includes(focus.field))
      context='本轮仅提取 investment，忽略业务需求变更。若仅回答一个数，本轮追问的是 '+focus.key+' 的 '+(focus.field||'未指定字段，此时不要猜测')+'。明确指定的模块优先。'
    }
    const { signal, timeout } = deadline(res)
    try {
      const result = await Promise.race([ai.analyze(text, signal, context), timeout])
      const investment=investmentFields(result?.investment,text,focus)
      const requirements = focus ? {} : extractedFields(result)
      delete requirements.budget
      delete requirements.budgetScope
      const {monthly,pending,scope}=amounts(text,req.body.asked)
      if(!focus&&monthly){requirements.budget=monthly;requirements.budgetScope=scope||''}
      else if(!focus&&pending)requirements.pendingBudget=String(pending)
      if (!Object.keys(requirements).length && !Object.keys(investment).length && !req.body.followup) throw new Error('empty')
      res.json({ ok:true, requirements, investment, mode })
    } catch {
      res.status(502).json({ message:'模型解析失败，请稍后再试' })
    }
  })
  api.post('/ai/chat', async (req,res) => {
    const { history = [], userText, requirementSummary = '' } = req.body || {}
    check(validText(userText) && Array.isArray(history) && history.length <= 8 &&
      history.every(m => ['assistant','user'].includes(m?.role) && validText(m.content)) &&
      typeof requirementSummary === 'string' && requirementSummary.length <= 3000, '对话参数有误')
    res.set({ 'Content-Type':'text/event-stream; charset=utf-8', 'X-Accel-Buffering':'no' })
    res.flushHeaders()
    const { signal, timeout } = deadline(res)
    const send = data => { if (!res.writableEnded && !res.destroyed) res.write('data: ' + JSON.stringify(data) + '\n\n') }
    try {
      const answer = await Promise.race([ai.chat({ history, userText, requirementSummary, signal, onToken: token => send({ token }) }), timeout])
      if (!answer) throw new Error('empty')
      send({ done:true, mode })
    } catch {
      send({ error:'模型回复中断，请重试', done:true })
    } finally { res.end() }
  })

  api.get('/practices/news',async (req,res)=>res.json(await readNews(req.query.refresh==='1')))
  api.get('/quotes',async (_req,res)=>res.json({ok:true,...await feed.read()}))
  api.post('/quotes/refresh',async (_req,res)=>res.json({ok:true,...await feed.read(true)}))

  const catalog = async () => {
    const stored = await db.getPrices()
    return { prices: stored ? validatePrices(stored) : VENDOR_PRICES, source: stored ? 'database' : 'builtin' }
  }
  api.get('/prices', async (_req,res) => res.json({ ok:true, ...await catalog() }))
  api.put('/prices', async (req,res) => {
    if (!adminKey || req.get('x-api-key') !== adminKey) return res.status(403).json({ message:'价格目录仅限管理员更新' })
    await db.savePrices(validatePrices(req.body))
    res.json({ ok:true })
  })
  async function decision(raw) {
    const legacy = raw?.market || raw?.prices ? null : await db.getPrices()
    if (!raw?.prices && !raw?.market && !legacy) raw={...raw,market:{version:(await feed.read()).version}}
    if (raw?.market && typeof raw.market==='object' && !Array.isArray(raw.market) && raw.market.version==null) {
      raw={...raw,market:{...raw.market,version:(await feed.read()).version}}
    }
    const plan = validatePlan(raw,legacy || VENDOR_PRICES)
    if (plan.market) {
      const data = feed.loadVersion(plan.market.version)
      check(data,'报价版本不可用，请更新目录')
      const result=evaluate(plan,data)
      check(result.selectedModel,'当前目录不含所选模型，请在厂商对比重新选择')
      return {plan,result}
    }
    if (JSON.stringify(plan.prices) !== JSON.stringify(VENDOR_PRICES) && !plan.priceNote) plan.priceNote = '方案自定义单价'
    return { plan, result:evaluate(plan) }
  }
  api.post('/evaluate', async (req,res) => res.json({ ok:true, ...await decision(req.body) }))

  const missing = res => res.status(404).json({ message:'方案不存在或已删除' })
  api.get('/projects', async (req,res) => res.json({ ok:true, projects:await db.listProjects(req.user.id) }))
  api.get('/projects/:id', async (req,res) => {
    const project = await db.getProject(req.user.id, req.params.id)
    if (!project) return missing(res)
    const version=project.data.market?.version
    res.json({ ok:true, project, quotes:version ? feed.loadVersion(version) : null })
  })
  api.post('/projects', async (req,res) => {
    const { id, title } = req.body || {}
    check(!id || (typeof id === 'string' && /^[a-f0-9-]{36}$/.test(id)), '无效方案 ID')
    check(typeof title === 'string' && title.trim() && title.length <= 80, '请填写 1 至 80 字的方案名称')
    const { plan, result } = await decision(req.body)
    if (plan.market?.version==='bundled') plan.market.version=feed.pinBundled()
    const project = await db.saveProject(req.user.id, {
      id: id || undefined, title:title.trim(), ...plan,
      snapshot: { version:plan.market?2:1, report:result.report, references:result.references, comparison:result.comparison, advice:result.advice },
    })
    if (!project) return missing(res)
    res.json({ ok:true, project })
  })
  api.delete('/projects/:id', async (req,res) => {
    if (!await db.deleteProject(req.user.id, req.params.id)) return missing(res)
    res.json({ ok:true })
  })
  api.use((_req,res) => res.status(404).json({ message:'未知接口' }))
  api.use((error,_req,res,_next) => {
    const status = error.status === 400 ? 400 : error.status === 413 ? 413 : 500
    if (status === 500) console.error('API error',error.code || error.name)
    const message = status === 400 && !error.type ? error.message : status === 500 ? '服务异常，请检查数据库连接' : '请求体格式或大小有误'
    res.status(status).json({ error:'request_failed', message })
  })
  return app
}
