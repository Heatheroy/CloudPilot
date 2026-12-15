import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import { createApp } from '../server/app.js'
import { createSQLiteAdapter } from '../server/adapters/db/sqlite.js'
import { createNoneAdapter } from '../server/adapters/auth/none.js'
import { VENDOR_PRICES } from '../src/lib/catalog.js'

const ai = { name:'test', analyze:async () => ({ mau:6500, monthly:0, industry:'电商' }),
  chat:async ({onToken}) => { onToken('订'); onToken('单'); return '订单' } }

test('SQLite 重新打开后仍按所有者隔离', () => {
  const file = join(mkdtempSync(join(tmpdir(),'cloudpilot-')),'test.sqlite')
  let db = createSQLiteAdapter(file)
  const row = db.saveProject('A',{ title:'测试',overrides:{budget:3200} })
  db.close()
  db = createSQLiteAdapter(file)
  assert.equal(db.getProject('A',row.id).data.overrides.budget,3200)
  assert.equal(db.getProject('B',row.id),undefined)
  db.close()
})

test('API 鉴权、价格快照、服务端重算、更新删除与模型流', async t => {
  const db = createSQLiteAdapter(':memory:')
  const app = createApp({ db, ai, auth:createNoneAdapter(), adminKey:'test-only' })
  const server = app.listen(0,'127.0.0.1')
  t.after(() => { server.close();db.close() })
  await once(server,'listening')
  const base = 'http://127.0.0.1:' + server.address().port + '/api'
  function request(path,method='GET',body,cookie='',headers={}) {
    return fetch(base + path,{method, headers:{ 'Content-Type':'application/json', cookie,...headers }, body:JSON.stringify(body)})
  }
  const me = await request('/me')
  const cookie = me.headers.get('set-cookie').split(';')[0]
  assert.match(me.headers.get('set-cookie'),/HttpOnly/)
  const admin = {'x-api-key':'test-only'}
  assert.equal((await request('/prices','PUT',VENDOR_PRICES,cookie)).status,403)
  assert.equal((await request('/prices','PUT',{},cookie,admin)).status,400)
  const prices = structuredClone(VENDOR_PRICES)
  prices.aliyun.cdnPerGB = 2
  assert.equal((await request('/prices','PUT',prices,cookie,admin)).status,200)
  const plan = { title:'演示',requirements:{mau:2000},overrides:{trafficFactor:2}, snapshot:{ monthly:1 } }
  const save = async data => (await request('/projects','POST',data,cookie)).json()
  const { project } = await save(plan)
  assert.ok(project.id)
  const report = project.data.snapshot.report
  assert.equal(report.cost.lines.find(l => l.id === 'cdn').amount,960)
  assert.ok(report.cost.monthly > 960)
  await request('/prices','PUT',VENDOR_PRICES,cookie,admin)
  const path = '/projects/'+project.id
  assert.equal((await request(path)).status,404)
  assert.equal((await request(path,'DELETE')).status,404)
  assert.equal((await request('/projects','POST',{ ...plan,id:project.id })).status,404)
  const restored = (await (await request(path,'GET',undefined,cookie)).json()).project.data
  assert.equal(restored.prices.aliyun.cdnPerGB,2)
  const updated = await save({ ...restored,id:project.id,title:'修改' })
  assert.equal(updated.project.title,'修改')
  assert.equal(updated.project.data.snapshot.report.cost.monthly,report.cost.monthly)
  assert.equal((await (await request('/projects','GET',undefined,cookie)).json()).projects.length,1)
  assert.equal((await request(path,'DELETE',undefined,cookie)).status,200)
  assert.equal((await request(path,'GET',undefined,cookie)).status,404)
  for (const bad of [{vendor:'fake'},{mode:'toString'},{overrides:{aiFactor:-1}},{requirements:{aiNeeds:['x']}},{investment:{rows:{compute:{before:-2}}}}]) {
    assert.equal((await request('/evaluate','POST',{...plan,...bad})).status,400)
  }
  assert.equal((await request('/ai/chat','POST',{history:[{role:'system',content:'x'}],userText:'hi'})).status,400)
  assert.equal((await request('/ai/analyze','POST',{text:'hi'},cookie,{origin:'https://untrusted.invalid'})).status,403)
  const analyzed = await (await request('/ai/analyze','POST',{text:'hi'})).json()
  assert.deepEqual(analyzed.requirements,{mau:6500,industry:'电商'})
  const stream = await (await request('/ai/chat','POST',{userText:'hello'})).text()
  assert.match(stream,/订[\s\S]*单[\s\S]*"done":true/)
})

test('公开目录接口、版本校验与保存载入按同一报价复算',async t=>{
  const {createFeed}=await import('../server/pricing/feed.js')
  const feed=createFeed(mkdtempSync(join(tmpdir(),'cloudpilot-')),async()=>{throw new Error('offline')})
  const db=createSQLiteAdapter(':memory:')
  const server=createApp({feed,db,ai,auth:createNoneAdapter()}).listen(0,'127.0.0.1')
  t.after(()=>{server.close();db.close()})
  await once(server,'listening')
  const base='http://127.0.0.1:'+server.address().port+'/api'
  const initial=await fetch(base+'/quotes')
  const cookie=initial.headers.get('set-cookie').split(';')[0]
  const post=(path,body)=>fetch(base+path,{method:'POST',headers:{cookie,'Content-Type':'application/json'},body:JSON.stringify(body)})
  const {version}=await (await post('/quotes/refresh',{})).json()
  const plan={title:'测试公开价',citations:['goodme'],vendor:'aws',requirements:{mau:3500,aiNeeds:['AI 智能客服']},market:{model:'kimi/kimi-k2.6'}}
  const {result}=await (await post('/evaluate',plan)).json()
  assert.equal(result.selectedModel.provider,'Kimi')
  const {project}=await (await post('/projects',{...plan,snapshot:{monthly:1}})).json()
  assert.equal(project.data.market.version,version)
  const loaded=await (await fetch(base+'/projects/'+project.id,{headers:{cookie}})).json()
  assert.equal(loaded.project.data.snapshot.report.cost.monthly,result.cost.monthly)
  assert.deepEqual(loaded.project.data.citations,['goodme'])
  assert.equal(loaded.project.data.snapshot.references[0].company,'古茗')
  assert.equal(loaded.quotes.kimi.rows[0].sku,'kimi-k2.6')
  for (const market of [{version:'bad'},{model:'unlisted'},{manual:{'aws/balanced/db':-1}}]){
    assert.equal((await post('/evaluate',{...plan,market})).status,400)
  }
})

test('本地混合登录分离访客与账号，无效令牌不能降级为访客',async t=>{
  const db=createSQLiteAdapter(':memory:')
  const auth={name:'auth0',verify:async token=>{
    if(token!=='known')throw Error('invalid')
    return {id:'account-a'}
  }}
  const server=createApp({db,ai,auth,allowGuests:true}).listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>{server.close();db.close()})
  const url='http://127.0.0.1:'+server.address().port+'/api/'
  const guest=await fetch(url+'me')
  const cookie=guest.headers.get('set-cookie').split(';')[0]
  const owner=(await guest.json()).user.id
  db.saveProject(owner,{title:'guest'})
  db.saveProject('account-a',{title:'account'})
  const list=async headers=>(await (await fetch(url+'projects',{headers})).json()).projects.map(p=>p.title)
  assert.deepEqual(await list({cookie}),['guest'])
  assert.deepEqual(await list({cookie,authorization:'Bearer known'}),['account'])
  assert.equal((await fetch(url+'me',{headers:{cookie,authorization:'Bearer invalid'}})).status,401)
})
