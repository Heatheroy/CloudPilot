import { createWorkBuddyCloud } from '@tencent-ai/workbuddy-cloud-sdk'
import { SYSTEM_PARSE, SYSTEM_CHAT, SYSTEM_INTERVIEW } from '../../prompts.js'

export function createWorkBuddyAdapter({ endpoint, publishableKey, model: preferred = 'auto' }) {
  if (!endpoint || !publishableKey) throw new Error('WorkBuddy endpoint / publishableKey 未配置')
  const cloud = createWorkBuddyCloud({ endpoint, publishableKey })
  let modelsCache = null

  async function getModel() {
    if (modelsCache) return modelsCache
    const models = await cloud.llm.models.list()
    const usable = Array.isArray(models) ? models.filter((m) => m.disabled !== true && m.enabled !== false) : []
    if (!usable.length) throw new Error('当前应用没有可用的模型')
    modelsCache = usable.find(m=>m.id===preferred) || (preferred==='auto'?usable[0]:null)
    if(!modelsCache)throw new Error('指定的 WorkBuddy 模型不可用')
    return modelsCache
  }

  return {
    name: 'workbuddy',

    async analyze(text, signal = AbortSignal.timeout(45000), context = '') {
      const model = await getModel()
      let answer = ''
      for await (const chunk of cloud.llm.chat.completions.create({
        model: model.id,
        messages: [{ role: 'system', content: SYSTEM_PARSE + '\n' + context }, { role: 'user', content: String(text).slice(0, 3000) }],
        stream: true,
        response_format: { type: 'json_object' },
        temperature: 0.2,
      })) {
        const d = chunk.choices[0]?.delta?.content
        if (d) answer += d
      }
      return JSON.parse(answer.replace(/```json|```/g, '').trim())
    },

    async chat({ history, userText, requirementSummary, onToken }) {
      const model = await getModel()
      const context = requirementSummary
        ? `当前已收集的需求（仅供参考，不要重复询问已知信息）：${requirementSummary}`
        : '当前尚未收集到明确需求。'
      const messages = [
        { role: 'system', content: requirementSummary?.startsWith('自主访谈')?SYSTEM_INTERVIEW:SYSTEM_CHAT },
        { role: 'user', content: context },
        ...history.slice(-8).map((m) => ({ role: m.role, content: String(m.content).slice(0, 1200) })),
        { role: 'user', content: String(userText).slice(0, 2000) },
      ]
      let answer = ''
      for await (const chunk of cloud.llm.chat.completions.create({ model: model.id, messages, stream: true, temperature: 0.6 })) {
        const d = chunk.choices[0]?.delta?.content
        if (d) { answer += d; onToken?.(d) }
      }
      return answer
    },
  }
}
