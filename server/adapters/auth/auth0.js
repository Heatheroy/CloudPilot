import { createRemoteJWKSet, jwtVerify } from 'jose'

export function createAuth0Adapter({ domain, audience }) {
  if (!domain || !audience) throw new Error('AUTH0_DOMAIN / AUTH0_AUDIENCE 未配置')
  const base = `https://${domain}`
  const jwks = createRemoteJWKSet(new URL(`${base}/.well-known/jwks.json`))

  return {
    name: 'auth0',
    issuer: `${base}/`,
    audience,

    async verify(token) {
      const { payload } = await jwtVerify(token, jwks, {
        issuer: `${base}/`,
        requiredClaims: ['sub', 'exp'], algorithms: ['RS256'],
        audience,
      })
      return {
        id: payload.sub,
        email: payload.email || '',
        name: payload.name || payload.nickname || '',
      }
    },
  }
}
