// 演示适配器：无凭据时保证全链路可跑，前端会明确标注「演示模式」。
// 复用前端已有的本地规则引擎逻辑（这里做服务端等价的轻量实现）。
import { parseTextLocally } from '../../../src/lib/engine.js'

const delay = (ms) => new Promise((r) => setTimeout(r, ms))

export function createMockAdapter() {
  return {
    name: 'mock',

    async analyze(text) {
      await delay(500)
      const local = parseTextLocally(text)
      return { ...local, mau: local.mau || 0, budget: local.budget || 0, peakFactor: local.peakFactor || 1 }
    },

    async chat({ userText, requirementSummary, onToken }) {
      await delay(400)
      const answer = requirementSummary
        ? `我已记录你的需求：${requirementSummary.slice(0, 90)}。\n\n目前处于演示模式，AI 对话未接入真实模型。你可以继续补充信息，或点击「生成推荐方案」查看基于规则的完整分析结果。`
        : '你好，我已收到你的描述。当前处于演示模式，AI 对话未接入真实模型；但需求解析、选型、架构、成本和报告都由本地规则真实计算。你可以点击「生成推荐方案」体验完整流程。'

      for (const ch of answer) {
        onToken?.(ch)
        await delay(8)
      }
      return answer
    },
  }
}
