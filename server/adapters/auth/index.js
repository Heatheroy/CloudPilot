import { config } from '../../config.js'
import { createAuth0Adapter } from './auth0.js'
import { createNoneAdapter } from './none.js'

export function createAuthAdapter() {
  if (config.auth.provider === 'auth0') return createAuth0Adapter(config.auth.auth0)
  if (config.auth.provider === 'none') return createNoneAdapter()
  throw new Error('AUTH_PROVIDER 配置无效')
}
