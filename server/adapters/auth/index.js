import { config } from '../../config.js'
import { createAuth0Adapter } from './auth0.js'
import { createNoneAdapter } from './none.js'

export function createAuthAdapter() {
  try {
    if (config.auth.provider === 'auth0') return createAuth0Adapter(config.auth.auth0)
    return createNoneAdapter()
  } catch (error) {
    console.warn('[auth] Auth0 适配器初始化失败，回退到无登录模式:', error.message)
    return createNoneAdapter()
  }
}
