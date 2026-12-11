import { apiAnalyze as backendAnalyze, apiChat as backendChat } from './apiClient.js'
import { createWorkBuddyCloud } from '@tencent-ai/workbuddy-cloud-sdk'
import { publicConfig } from '../cloudConfig.js'

// 优先级：后端代理（Kimi / WorkBuddy / 演示，由服务端配置决定）→ 前端直连 WorkBuddy。
// 后端不可达时自动降级，保证 GitHub Pages 等静态部署仍可用。

let backendAvailable = null
let directClient = null
let modelsCache = null

async function probeBackend() {
  if (backendAvailable !== null) return backendAvailable
  try {
    const { checkBackend } = await import('./apiClient.js')
    backendAvailable = Boolean(await checkBackend())
  } catch {
    backendAvailable = false
  }
  return backendAvailable
}

function getDirectClient() {
  if (!directClient) {
    directClient = createWorkBuddyCloud({
      endpoint: publicConfig.endpoint,
      publishableKey: publicConfig.publishableKey,
    })
  }
  return directClient
}

const SYSTEM_PARSE = `你是 CloudPilot 的企业需求结构化助手。你的唯一任务是把用户的中文业务描述抽取为 JSON，不要生成价格、成本或技术选型。
字段规则：
- industry: 行业，字符串
- scenario: 业务场景简述，字符串
- companySize: 企业规模，字符串
- userScale: 用户规模文字描述，字符串
- mau: 月活用户数，数字（无法判断填 0）
- peakFactor: 流量峰值倍数，数字（默认 1）
- techBase: 当前技术基础，字符串
- aiNeeds: AI 能力需求数组，只能从这些值里选：AI 智能客服、商品个性化推荐、企业内部 AI 知识库、设备数据智能分析、大语言模型问答、知识库问答、语音交互
- dataSecurity: "high" 或 "standard"
- budget: 月度预算（人民币元），数字（无法判断填 0）
- growth: 未来发展规划，字符串
只输出 JSON 对象，不要 Markdown，不要解释。`

const SYSTEM_CHAT = `你是 CloudPilot，一位资深且务实的云与 AI 技术决策顾问，服务对象是缺乏技术背景的企业管理者。
你的职责：
1. 用通俗语言理解并澄清企业的业务需求，识别关键技术约束。
2. 对缺失的重要信息进行追问，一次最多问 2 个问题。
3. 避免堆砌术语，用业务语言类比。
4. 绝不编造任何云厂商的具体价格、账单或折扣数字。
5. 保持简洁，每次回答控制在 200 字以内，用中文。`

async function getDirectModel() {
  if (modelsCache) return modelsCache
  const models = await getDirectClient().llm.models.list()
  const usable = Array.isArray(models) ? models.filter((m) => m.disabled !== true && m.enabled !== false) : []
  if (!usable.length) throw new Error('当前应用没有可用的模型')
  modelsCache = usable[0]
  return modelsCache
}

export async function analyzeWithAI(text, signal) {
  if (await probeBackend()) {
    const result = await backendAnalyze(text, signal)
    return { ...result.requirements, __mode: result.mode }
  }
  const model = await getDirectModel()
  let answer = ''
  for await (const chunk of getDirectClient().llm.chat.completions.create({
    model: model.id,
    messages: [{ role: 'system', content: SYSTEM_PARSE }, { role: 'user', content: String(text).slice(0, 3000) }],
    stream: true,
    response_format: { type: 'json_object' },
    temperature: 0.2,
  })) {
    const d = chunk.choices[0]?.delta?.content
    if (d) answer += d
  }
  return JSON.parse(answer.replace(/```json|```/g, '').trim())
}

export async function chatWithAI({ history, userText, requirementSummary, onToken, signal }) {
  if (await probeBackend()) {
    const { answer, mode } = await backendChat({ history, userText, requirementSummary, onToken, signal })
    return { answer, mode }
  }
  const model = await getDirectModel()
  const context = requirementSummary
    ? `当前已收集的需求（仅供参考，不要重复询问已知信息）：${requirementSummary}`
    : '当前尚未收集到明确需求。'
  const messages = [
    { role: 'system', content: SYSTEM_CHAT },
    { role: 'user', content: context },
    ...history.slice(-8).map((m) => ({ role: m.role, content: String(m.content).slice(0, 1200) })),
    { role: 'user', content: String(userText).slice(0, 2000) },
  ]
  let answer = ''
  for await (const chunk of getDirectClient().llm.chat.completions.create({ model: model.id, messages, stream: true, temperature: 0.6 })) {
    const d = chunk.choices[0]?.delta?.content
    if (d) { answer += d; onToken?.(d) }
  }
  return { answer, mode: 'live' }
}

export function describeAIError(error) {
  const code = error?.error?.code || error?.code || ''
  const map = {
    quota_rate_limited: '模型调用过于频繁，请稍后再试。',
    quota_exhausted: '模型额度已用完，请稍后重试。',
    capability_disabled: 'AI 能力当前未开启。',
    model_not_granted: '所选模型不可用，请刷新页面重试。',
    request_stream_required: '请求格式异常，请刷新页面重试。',
    login_required: '请先登录后再使用 AI 功能。',
    invalid_token: '登录凭据已过期，请重新登录。',
  }
  if (map[code]) return map[code]
  if (String(code).startsWith('auth_')) return '访问校验失败，请刷新页面后重试。'
  if (String(code).startsWith('gateway_') || String(code).startsWith('model_')) return 'AI 服务暂时不稳定，请稍后重试。'
  return error?.message || 'AI 服务暂时不可用，请稍后重试。'
}
