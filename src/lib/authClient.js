// Auth0 前端适配器（可选）。未配置环境变量时返回 null，应用以游客/演示模式运行。
// 更换登录供应商只需改本文件。

const DOMAIN = import.meta.env.VITE_AUTH0_DOMAIN || ''
const CLIENT_ID = import.meta.env.VITE_AUTH0_CLIENT_ID || ''
const AUDIENCE = import.meta.env.VITE_AUTH0_AUDIENCE || ''
const REDIRECT = import.meta.env.VITE_AUTH0_REDIRECT_URI || window.location.origin

export const authEnabled = Boolean(DOMAIN && CLIENT_ID)

export function buildLoginUrl() {
  if (!authEnabled) return ''
  const params = new URLSearchParams({
    client_id: CLIENT_ID,
    response_type: 'token id_token',
    redirect_uri: REDIRECT,
    scope: 'openid profile email',
    nonce: crypto.randomUUID(),
    state: crypto.randomUUID(),
  })
  if (AUDIENCE) {
    params.set('audience', AUDIENCE)
    params.set('scope', 'openid profile email')
  }
  return `https://${DOMAIN}/authorize?${params.toString()}`
}

export function readAuthFromHash() {
  if (!authEnabled || !window.location.hash.includes('access_token')) return null
  const hash = new URLSearchParams(window.location.hash.slice(1))
  const token = hash.get('access_token')
  if (!token) return null
  const expiresIn = Number(hash.get('expires_in') || 3600)
  window.history.replaceState(null, '', window.location.pathname + window.location.search)
  const session = { token, expiresAt: Date.now() + expiresIn * 1000 }
  localStorage.setItem('cloudpilot_auth', JSON.stringify(session))
  return session
}

export function getSession() {
  if (!authEnabled) return null
  try {
    const session = JSON.parse(localStorage.getItem('cloudpilot_auth') || 'null')
    if (!session || Date.now() > session.expiresAt) return null
    return session
  } catch { return null }
}

export function logout() {
  localStorage.removeItem('cloudpilot_auth')
  if (!authEnabled) return
  window.location.href = `https://${DOMAIN}/v2/logout?client_id=${CLIENT_ID}&returnTo=${encodeURIComponent(window.location.origin)}`
}
