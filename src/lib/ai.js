import { createWorkBuddyCloud } from '@tencent-ai/workbuddy-cloud-sdk'
import { publicConfig } from '../cloudConfig.js'

const cloud = createWorkBuddyCloud({
  endpoint: publicConfig.endpoint,
  publishableKey: publicConfig.publishableKey,
})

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
2. 对缺失的重要信息（行业、场景、规模、AI 需求、预算、数据安全要求、技术基础、未来规划）进行追问，一次最多问 2 个问题。
3. 解释技术概念时避免堆砌术语，用业务语言类比。
4. 绝不编造任何云厂商的具体价格、账单或折扣数字；成本由系统内确定性规则计算，你只描述影响因素。
5. 不要假装已经生成架构或成本报表，引导用户点击界面上的按钮完成后续步骤。
6. 保持简洁，每次回答控制在 200 字以内，用中文。`

let modelsCache = null

export async function getModel() {
  if (modelsCache) return modelsCache
  const models = await cloud.llm.models.list()
  const usable = Array.isArray(models) ? models.filter((m) => m.disabled !== true && m.enabled !== false) : []
  if (usable.length === 0) {
    const err = new Error('当前应用没有可用的模型')
    err.code = 'no_model'
    throw err
  }
  modelsCache = usable[0]
  return modelsCache
}

function friendlyError(error) {
  const code = error?.error?.code || error?.code || ''
  const map = {
    quota_rate_limited: '模型调用过于频繁，请稍后再试。',
    quota_exhausted: '当前应用的模型额度已用完，请稍后再试或联系管理员。',
    capability_disabled: 'AI 能力当前未开启。',
    model_not_granted: '所选模型不可用，请刷新页面重试。',
    request_stream_required: '请求格式异常，请刷新页面重试。',
    gateway_stream_interrupted: '连接中断，已生成的内容已保留，请重新发送。',
  }
  if (map[code]) return map[code]
  if (String(code).startsWith('auth_')) return '访问校验失败，请刷新页面后重试。'
  if (String(code).startsWith('gateway_') || String(code).startsWith('model_')) return 'AI 服务暂时不稳定，请稍后重试。'
  if (String(code).startsWith('request_')) return '请求参数有误，请刷新页面重试。'
  return error?.message || 'AI 服务暂时不可用，请稍后重试。'
}

export async function analyzeWithAI(text, signal) {
  const model = await getModel()
  let answer = ''
  for await (const chunk of cloud.llm.chat.completions.create({
    model: model.id,
    messages: [
      { role: 'system', content: SYSTEM_PARSE },
      { role: 'user', content: String(text).slice(0, 3000) },
    ],
    stream: true,
    response_format: { type: 'json_object' },
    temperature: 0.2,
    signal,
  })) {
    const delta = chunk.choices[0]?.delta?.content
    if (delta) answer += delta
  }
  const cleaned = answer.replace(/```json|```/g, '').trim()
  const parsed = JSON.parse(cleaned)
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('解析结果格式异常')
  return parsed
}

export async function chatWithAI({ history, userText, requirementSummary, onToken, signal }) {
  const model = await getModel()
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
  for await (const chunk of cloud.llm.chat.completions.create({
    model: model.id,
    messages,
    stream: true,
    temperature: 0.6,
    signal,
  })) {
    const delta = chunk.choices[0]?.delta?.content
    if (delta) {
      answer += delta
      onToken?.(delta)
    }
  }
  return answer
}

export function describeAIError(error) {
  return friendlyError(error)
}
