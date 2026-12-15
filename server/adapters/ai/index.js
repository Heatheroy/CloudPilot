import { config } from '../../config.js'
import { createKimiAdapter } from './kimi.js'

import { createMockAdapter } from './mock.js'

export function createAIAdapter() {
  const provider = config.ai.provider
  try {
    if (provider === 'kimi') return createKimiAdapter(config.ai.kimi)
    if (provider === 'workbuddy') {
      let pending
      const get=()=>pending??=Promise.all([import('./workbuddy.js'),import('../../../src/cloudConfig.js')]).then(([sdk,{publicConfig}])=>{
        const {endpoint,publishableKey,model}=config.ai.workbuddy
        return sdk.createWorkBuddyAdapter({model,endpoint:endpoint||publicConfig.endpoint,publishableKey:publishableKey||publicConfig.publishableKey})
      })
      return {name:'workbuddy',analyze:async(...args)=>(await get()).analyze(...args),chat:async(...args)=>(await get()).chat(...args)}
    }
    return createMockAdapter()
  } catch (error) {
    console.warn(`[ai] ${provider} 适配器初始化失败，回退到演示模式:`, error.message)
    return createMockAdapter()
  }
}
