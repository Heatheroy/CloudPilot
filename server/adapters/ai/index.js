import { config } from '../../config.js'
import { createKimiAdapter } from './kimi.js'
import { createWorkBuddyAdapter } from './workbuddy.js'
import { createMockAdapter } from './mock.js'

export function createAIAdapter() {
  const provider = config.ai.provider
  try {
    if (provider === 'kimi') return createKimiAdapter(config.ai.kimi)
    if (provider === 'workbuddy') return createWorkBuddyAdapter(config.ai.workbuddy)
    return createMockAdapter()
  } catch (error) {
    console.warn(`[ai] ${provider} 适配器初始化失败，回退到演示模式:`, error.message)
    return createMockAdapter()
  }
}
