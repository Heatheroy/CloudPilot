import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import seed from '../../src/data/quotes.json' with { type:'json' }
import { urls } from './urls.js'
import { parse } from './parse.js'

const directory = fileURLToPath(new URL('../data/quotes/',import.meta.url))
const hash = data => createHash('sha256').update(JSON.stringify(data)).digest('hex')
const ttl = 6*3600_000
const cooldown = 60_000

async function download(url) {
  try { return await readSource(url) }
  catch (error) {
    if (!['ECONNRESET','UND_ERR_SOCKET','UND_ERR_CONNECT_TIMEOUT'].includes(error.cause?.code)) throw error
    // Retry a dropped connection once. Invalid prices and HTTP errors never retry.
    return readSource(url)
  }
}
async function readSource(url) {
  const res = await fetch(url,{signal:AbortSignal.timeout(12000)})
  if (!res.ok) throw new Error('HTTP '+res.status)
  const chunks = []
  let size = 0
  for await (const chunk of res.body) {
    if ((size += chunk.length) > 16*1024*1024) throw new Error('响应过大')
    chunks.push(chunk)
  }
  return Buffer.concat(chunks).toString('utf8')
}

export function createFeed(dir = directory, load = download) {
  let data = seed
  let attempted = 0
  let failed = []
  let pending
  function loadVersion(version) {
    if (version === 'bundled') return seed
    if (typeof version !== 'string' || !/^[a-f0-9]{64}$/.test(version)) return null
    try {
      const saved = JSON.parse(readFileSync(join(dir,version+'.json'),'utf8'))
      return hash(saved) === version ? saved : null
    } catch { return null }
  }
  let version = 'bundled'
  try {
    const last = JSON.parse(readFileSync(join(dir,'current.json'),'utf8'))
    const saved = loadVersion(last.version)
    if (saved && Object.keys(urls).every(k=>saved[k]?.url===urls[k] && seed[k].rows.every(row=>row.field==='ai'||saved[k].rows.some(r=>r.field===row.field&&r.provider===row.provider)))) {
      data = saved
      version = last.version
      attempted = last.attempted
      failed = last.failed
    }
  } catch { /* first run */ }

  function persist(snapshot) {
    const id=hash(snapshot)
    mkdirSync(dir,{recursive:true,mode:0o700})
    writeFileSync(join(dir,id+'.tmp'),JSON.stringify(snapshot))
    renameSync(join(dir,id+'.tmp'),join(dir,id+'.json'))
    return id
  }

  async function refresh() {
    const next = {...data}
    const errors = []
    const queue = Object.keys(urls).filter(k=>!(k.startsWith('plus') && seed[k]?.reviewed) && k!=='cos')
    async function worker() {
      while (queue.length) {
        const key = queue.shift()
        try {
          const rows = parse(key,await load(urls[key]))
          next[key] = {url:urls[key],at:new Date().toISOString(),rows}
        } catch { errors.push(key) }
      }
    }
    await Promise.all(Array.from({length:8},worker))
    const id = persist(next)
    const meta = {version:id,attempted:Date.now(),failed:errors}
    writeFileSync(join(dir,'current.tmp'),JSON.stringify(meta))
    renameSync(join(dir,'current.tmp'),join(dir,'current.json'))
    data = next
    version = id
    failed = errors
    attempted = meta.attempted
  }
  return {
    loadVersion,
    pinBundled:()=>persist(seed),
    async read(force=false) {
      if (!pending && Date.now()-attempted >= (force ? cooldown : ttl)) {
        pending = refresh().catch(error=>{
          console.error('价格目录更新失败',error.code)
          attempted=Date.now()
          failed=Object.keys(urls)
        }).finally(()=>{pending=null})
      }
      if (force) await pending
      return {version, data, attempted, failed, refreshing:Boolean(pending)}
    }
  }
}
