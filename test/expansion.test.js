import test from 'node:test'
import assert from 'node:assert/strict'
import { demoCases } from '../src/data/demoCases.js'
import { practices } from '../src/data/practices.js'
import { validatePlan,evaluate } from '../src/lib/decision.js'
import { caseInvestment,money } from '../src/lib/investment.js'
import { extraKeys } from '../src/lib/extras.js'
import { topology } from '../src/lib/topology.js'
import { channels,articles,newsReader } from '../server/news.js'

const run=input=>evaluate(validatePlan({requirements:{mau:2000},vendor:'aws',market:{},...input}))
test('三个示例均包含四步引导，架构、现金流结果及参考案例按业务区分',()=>{
  for(const item of demoCases){
    assert.deepEqual(Object.keys(item.guide),['assistant','overview','investment','report'])
    assert.equal(item.pilot.length,3)
    const {vendor,model,mode,overrides}=item.preset
    const r=run({requirements:item.requirements,vendor,market:{model},mode,overrides,investment:caseInvestment(item.id)})
    const ids=r.architecture.nodes.map(n=>n.id)
    assert.ok(r.references.some(c=>c.industry===item.requirements.industry))
    assert.equal(r.selectedModel.id,model)
    assert.ok(ids.includes({ecommerce:'queue',manufacturing:'audit',aiedu:'asr'}[item.id]))
    if(item.id==='manufacturing'){
      assert.ok(!ids.includes('cdn'))
      assert.ok(r.comparison.ready)
      assert.equal(r.cost.lines.find(l=>l.id==='redis').amount,76)
    }else if(item.id==='aiedu'){
      assert.equal(r.cost.lines.find(l=>l.id==='asr').qty,2000)
      assert.ok(r.comparison.full.net>0)
    }else assert.ok(r.comparison.full.net<0)
  }
})

test('附加服务可移除，最低盘容量与阶梯计价生效，缺价阻止收益计算',()=>{
  const investment=caseInvestment('aiedu')
  const extras=Object.fromEntries(extraKeys.map(k=>[k,1]))
  extras.zones=26
  const input={investment,overrides:{extras}}
  const r=run(input)
  const line=k=>r.cost.lines.find(l=>l.id===k)
  const layout=topology(r.architecture)
  for(const id of extraKeys){
    assert.ok(Number.isFinite(layout.positions[id].y))
    assert.ok(r.architecture.edges.some(e=>e.to===id))
    assert.equal(r.cost.lines.filter(l=>l.id===id).length,1)
  }
  assert.equal(line('disk').qty,8)
  assert.equal(line('zones').amount,money((25*0.5+0.1)*r.quotes.fx.cny))
  assert.ok(line('sms').missing)
  assert.equal(r.comparison.full.net,null)
  const fixed=run({...input,market:{manual:{'aws/balanced/sms':180}}})
  assert.equal(fixed.cost.monthly,money(r.cost.monthly+180))
  assert.equal(fixed.comparison.full.monthly,fixed.cost.monthly)
  assert.ok(fixed.comparison.ready)
  assert.ok(!run({overrides:{extras:{disk:0}}}).services.some(s=>s.id==='disk'))
  for(const bad of [{sms:1.5},{queue:-2},{other:1}]) assert.throws(()=>run({overrides:{extras:bad}}))
})

test('手动引用覆盖自动匹配，校验白名单、数量与去重',()=>{
  const r=run({citations:['goodme','ksn','goodme']})
  assert.deepEqual(r.references.map(p=>p.id),['goodme','ksn'])
  for(const citations of [['bogus'],practices.slice(0,4).map(p=>p.id)]) assert.throws(()=>run({citations}))
  assert.equal(new Set(practices.map(p=>p.url)).size,practices.length)
  assert.ok(practices.every(p=>p.url.startsWith('https://')&&p.summary&&p.metric&&p.pilot))
})
test('资讯限制文章域名、去重、合并并发查询，单源故障沿用缓存',async()=>{
  const item=url=>'<item><title><![CDATA[Cloud &amp; AI]]></title><link>'+url+'</link><pubDate>Wed, 01 Apr 2026 00:00:00 GMT</pubDate></item>'
  const raw=item('https://example.com/')+item(channels.cf[1]+'story').repeat(2)
  const result=articles('cf',raw)
  assert.equal(result.length,1)
  assert.equal(result[0].title,'Cloud & AI')
  let calls=0
  const read=newsReader({cf:{items:result}},async url=>{
    calls++
    if(url===channels.cf[1])throw Error('offline')
    return item(url+'post')
  })
  const [a,b]=await Promise.all([read(),read(true)])
  assert.equal(a.last,b.last)
  assert.deepEqual(a.failed,[channels.cf[0]])
  assert.equal(a.data.cf.items,result)
  await read(true)
  assert.equal(calls,Object.keys(channels).length)
})
