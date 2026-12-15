import { createFeed } from './pricing/feed.js'
import { readQuotes, clouds } from '../src/lib/market.js'
import { config } from './config.js'
import { createDBAdapter } from './adapters/db/index.js'
import { createAIAdapter } from './adapters/ai/index.js'
import { createAuthAdapter } from './adapters/auth/index.js'
import { validatePrices } from '../src/lib/decision.js'

async function verify(label, action) {
  try { console.log('✓', label, await action()) }
  catch (err) { console.error('✗', label, err.message); process.exitCode = 1 }
}

await verify('数据库', async () => {
  const db = createDBAdapter()
  try {
    const prices = await db.getPrices()
    if (prices) validatePrices(prices)
    await db.listProjects('__preflight__')
    return db.name
  } finally { db.close?.() }
})
await verify('报价目录', async () => {
  const feed=createFeed()
  const live=process.argv.includes('--quotes')
  const {data,failed}=live ? await feed.read(true) : {data:feed.loadVersion('bundled'),failed:[]}
  const {rows,models,fx}=readQuotes(data)
  const vendors=new Set(rows.filter(r=>r.field==='compute').map(r=>r.provider))
  if (!fx.cny || !models.length || Object.keys(clouds).some(c=>!vendors.has(c))) throw new Error('目录不完整')
  if (new Set(rows.map(r=>r.id)).size!==rows.length) throw new Error('报价 ID 重复')
  const status=live ? ' · 更新失败沿用原价 '+(failed.join(', ')||'无') : ' · 随包快照'
  return vendors.size+' 家云厂商，'+new Set(models.map(m=>m.provider)).size+' 家 AI 平台，'+models.length+' 个模型报价'+status
})
await verify('访问模式', async () => {
  const auth = createAuthAdapter()
  return auth.name === 'auth0' ? 'Auth0 配置通过，登录回调需单独联调' : '浏览器访客'
})
await verify('模型', async () => {
  const ai = createAIAdapter()
  if (ai.name !== config.ai.provider) throw new Error('模型配置异常')
  if (ai.name === 'mock') return '已禁用外部模型'
  if (!process.argv.includes('--live')) return ai.name + ' 已配置，--live 可验证真实调用'
  const timeout = new Promise((_,reject) => setTimeout(() => reject(new Error('模型连接超时')),45000).unref())
  const result = await Promise.race([ai.analyze('电商平台，月活 3000，预算 8000 元，需要 AI 客服'),timeout])
  if (Number(result.mau) !== 3000) throw new Error('需求解析结果不符合预期')
  return ai.name + ' 实际调用成功'
})
