import { SYSTEM_PARSE, SYSTEM_CHAT } from '../../prompts.js'

// Kimi (Moonshot AI) 使用 OpenAI 兼容接口，无需额外 SDK，直接 fetch SSE。
export function createKimiAdapter({ apiKey, baseUrl, model }) {
  if (!apiKey) throw new Error('KIMI_API_KEY 未配置')

  async function stream(messages, { temperature = 0.6, responseFormat, signal } = {}) {
    const body = { model, messages, stream: true, temperature }
    if (responseFormat) body.response_format = responseFormat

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
      const text = await res.text().catch(() => '')
      const err = new Error(`Kimi 请求失败 (${res.status}): ${text.slice(0, 200)}`)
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

    async analyze(text) {
      let answer = ''
      for await (const delta of await stream(
        [{ role: 'system', content: SYSTEM_PARSE }, { role: 'user', content: String(text).slice(0, 3000) }],
        { temperature: 0.2, responseFormat: { type: 'json_object' } },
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
        { role: 'system', content: SYSTEM_CHAT },
        { role: 'user', content: context },
        ...history.slice(-8).map((m) => ({ role: m.role, content: String(m.content).slice(0, 1200) })),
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
