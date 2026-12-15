import { randomBytes, createHash } from 'node:crypto'

// 浏览器持有随机凭据，数据库只记录其摘要。
export function createNoneAdapter() {
  return {
    name: 'none',
    verify(req, res) {
      let key = req.headers.cookie?.match(/(?:^|;\s*)cp_guest=([a-f0-9]{64})(?:;|$)/)?.[1]
      if (!key) {
        key = randomBytes(32).toString('hex')
        res.cookie('cp_guest', key, {
          maxAge: 365 * 86400000, httpOnly: true, sameSite: 'lax',
          secure: req.secure || req.headers['x-forwarded-proto'] === 'https',
        })
      }
      return { id: 'guest:' + createHash('sha256').update(key).digest('hex'), name: '本浏览器访客' }
    },
  }
}
