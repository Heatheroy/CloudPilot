// 部署前自检：验证环境变量完整性与各适配器的连通性。
// 用法：node server/preflight.js
import { config } from './config.js'
import { createKimiAdapter } from './adapters/ai/kimi.js'
import { createSupabaseAdapter } from './adapters/db/supabase.js'
import { createAuth0Adapter } from './adapters/auth/auth0.js'

let failures = 0
function ok(label, detail = '') { console.log(`  ✓ ${label}${detail ? ' — ' + detail : ''}`) }
function fail(label, detail) { failures++; console.log(`  ✗ ${label} — ${detail}`) }
function section(name) { console.log(`\n[${name}]`) }

section('配置来源')
ok('环境变量已加载（.env 若存在）')

section(`AI 适配器: ${config.ai.provider}`)
if (config.ai.provider === 'kimi') {
  if (!config.ai.kimi.apiKey) fail('KIMI_API_KEY', '未配置')
  else {
    try {
      const ai = createKimiAdapter(config.ai.kimi)
      const parsed = await ai.analyze('请输出一个电商平台的需求，月活一万，预算五千')
      ok('Kimi 连通', `返回字段: ${Object.keys(parsed).join(', ') || '(空)'}`)
    } catch (e) { fail('Kimi 连通', e.message) }
  }
} else if (config.ai.provider === 'workbuddy') {
  if (!config.ai.workbuddy.endpoint || !config.ai.workbuddy.publishableKey) fail('WorkBuddy 配置', 'endpoint 或 publishableKey 未配置')
  else ok('WorkBuddy 配置', '已填写，实际调用需在运行时验证')
} else {
  ok('使用 mock', '无需外部凭据')
}

section(`数据库适配器: ${config.db.provider}`)
if (config.db.provider === 'supabase') {
  const { url, anonKey, serviceRoleKey } = config.db.supabase
  if (!url || !anonKey) fail('Supabase 配置', 'URL 或 anon key 未配置')
  else {
    if (!serviceRoleKey) console.log('  ! 未配置 service role key，将使用 anon key（受 RLS 限制）')
    try {
      const db = await createSupabaseAdapter(config.db.supabase)
      const prices = await db.getPrices()
      ok('Supabase 连通', prices ? '已读到价格快照' : 'price_catalog 为空（正常，尚未写入）')
      await db.listProjects('__preflight__')
      ok('projects 表', '可查询')
    } catch (e) { fail('Supabase 连通', e.message) }
  }
} else {
  ok('使用 memory', '本地 JSON 持久化，无需外部凭据')
}

section(`登录适配器: ${config.auth.provider}`)
if (config.auth.provider === 'auth0') {
  const { domain, audience } = config.auth.auth0
  if (!domain || !audience) fail('Auth0 配置', 'Domain 或 Audience 未配置')
  else {
    try {
      createAuth0Adapter(config.auth.auth0)
      ok('Auth0 配置', `${domain}（ JWKS 在首次校验时拉取 ）`)
    } catch (e) { fail('Auth0 配置', e.message) }
  }
} else {
  ok('使用 none', '游客模式，无需登录')
}

section('结果')
if (failures) {
  console.log(`  ${failures} 项未通过，请修复后再部署。`)
  process.exit(1)
} else {
  console.log('  全部通过，可以部署。')
}
