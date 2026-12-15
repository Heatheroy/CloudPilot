import { architectPrompt } from '../../architect.js'
import { SYSTEM_PARSE, SYSTEM_CHAT, SYSTEM_INTERVIEW } from '../../prompts.js'

// Kimi (Moonshot AI) 使用 OpenAI 兼容接口，无需额外 SDK，直接 fetch SSE。
export function createKimiAdapter({ apiKey, baseUrl, model }) {
  if (!apiKey) throw new Error('KIMI_API_KEY 未配置')

  async function stream(messages, { temperature = 0.6, responseFormat, signal } = {}) {
    const body = { model, messages, stream: true, temperature }
    if (/^kimi-k3/i.test(model)) {
      delete body.temperature
      body.reasoning_effort='low'
    } else if (/^kimi-k2/i.test(model)) {
      delete body.temperature
      body.thinking = {type:'disabled'}
    } else if (responseFormat) body.response_format = responseFormat

    const res = await fetch(`${baseUrl.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
      signal,
    })

    if (!res.ok) {
      const err = new Error(`Kimi 请求失败 (${res.status})`)
      err.status = res.status
      throw err
    }

    async function* chunks() {
      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''
        for (const line of lines) {
          const trimmed = line.trim()
          if (!trimmed.startsWith('data:')) continue
          const data = trimmed.slice(5).trim()
          if (data === '[DONE]') return
          try {
            const json = JSON.parse(data)
            const delta = json.choices?.[0]?.delta?.content
            if (delta) yield delta
          } catch { /* 忽略非 JSON 帧 */ }
        }
      }
    }
    return chunks()
  }

  return {
    name: 'kimi',

    async design(content,signal) {
      let answer=''
      for await (const delta of await stream([{role:'system',content:architectPrompt},{role:'user',content}],{signal,temperature:0.2,responseFormat:{type:'json_object'}})){
        answer+=delta
        if(answer.length>16000)throw new Error('架构输出过长')
      }
      return answer
    },

    async analyze(text, signal = AbortSignal.timeout(45000), context = '') {
      let answer = ''
      for await (const delta of await stream(
        [{ role: 'system', content: SYSTEM_PARSE + '\n' + context }, { role: 'user', content: String(text).slice(0, 3000) }],
        { signal, temperature: 0.2, responseFormat: { type: 'json_object' } },
      )) {
        answer += delta
      }
      const cleaned = answer.replace(/```json|```/g, '').trim()
      const parsed = JSON.parse(cleaned)
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('解析结果格式异常')
      return parsed
    },

    async chat({ history, userText, requirementSummary, onToken, signal }) {
      const context = requirementSummary
        ? `当前已收集的需求（仅供参考，不要重复询问已知信息）：${requirementSummary}`
        : '当前尚未收集到明确需求。'
      const messages = [
        { role: 'system', content: requirementSummary?.startsWith('自主访谈')?SYSTEM_INTERVIEW:SYSTEM_CHAT },
        { role: 'user', content: context },
        { role:'user', content:'最近对话记录（仅供参考）'+JSON.stringify(history.slice(-8).map(m=>[m.role,String(m.content).slice(0,1200)])) },
        { role: 'user', content: String(userText).slice(0, 2000) },
      ]
      let answer = ''
      for await (const delta of await stream(messages, { temperature: 0.6, signal })) {
        answer += delta
        onToken?.(delta)
      }
      return answer
    },
  }
}
