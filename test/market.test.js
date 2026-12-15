import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createFeed } from '../server/pricing/feed.js'
import { urls } from '../server/pricing/urls.js'
import { parse } from '../server/pricing/parse.js'
import { createKimiAdapter } from '../server/adapters/ai/kimi.js'
import { validatePlan, evaluate, modes } from '../src/lib/decision.js'
import { clouds, readQuotes, progressive, modelRate, manualKey } from '../src/lib/market.js'
import { caseInvestment, money } from '../src/lib/investment.js'
import { demoCases } from '../src/data/demoCases.js'
import seed from '../src/data/quotes.json' with { type:'json' }

const quotes=readQuotes(seed)
const tmp=()=>mkdtempSync(join(tmpdir(),'cloudpilot-quotes-'))

test('目录的厂商、产品 ID 和价格来源可追溯，跨平台同名模型互不覆盖',()=>{
  assert.deepEqual(Object.keys(seed).sort(),Object.keys(urls).sort())
  for(const [source,{url,at,rows}] of Object.entries(seed)){
    assert.equal(url,urls[source])
    assert.match(url,/^https:\/\//)
    assert.ok(Date.parse(at)>0 && rows.length>0)
  }
  assert.equal(new Set(quotes.rows.map(r=>r.id)).size,quotes.rows.length)
  assert.ok(new Set(quotes.models.map(r=>r.provider)).size>=22)
  assert.ok(quotes.models.length>=44)
  for(const key of Object.keys(clouds)) assert.ok(quotes.rows.some(r=>r.provider===key && r.field==='compute'))
  for(const m of quotes.models.filter(m=>m.sku==='gpt-5.4')){
    const r=evaluate(validatePlan({requirements:{aiNeeds:['大语言模型问答']},market:{model:m.id}}))
    assert.equal(r.selectedModel.provider,m.provider)
    assert.equal(r.cost.lines.find(l=>l.id==='ai-llm').quote.provider,m.provider)
  }
})

test('阶梯、免费额、外币换算及输入输出权重独立计算',()=>{
  assert.equal(progressive(16,{free:5,steps:[10,15],values:[3,2,1]}),26)
  assert.equal(progressive(1,{base:5,free:250,values:[1]}),5)
  assert.equal(modelRate({currency:'USD',values:[1,6]},80,7),14)
  const plan=validatePlan({vendor:'aws',requirements:{mau:1000,aiNeeds:['AI 智能客服']},
    overrides:{usage:{chatbot:1000},requests:400000000},market:{model:'kimi/kimi-k2.6',inputPct:0}})
  const {cost,tokens}=evaluate(plan)
  assert.equal(tokens,1e6)
  assert.equal(cost.aiCost,seed.kimi.rows[0].values[1])
  assert.equal(cost.lines.find(l=>l.id==='gw').amount,money((300+90)*quotes.fx.cny))
  assert.equal(cost.partial,false)
  assert.throws(()=>validatePlan({...plan,market:{inputPct:101}}))
})

test('各档位账单、服务、投资与报告一致，缺价不计算现金收益；补价按档位隔离',()=>{
  for(const vendor of Object.keys(clouds)) for(const mode of modes){
    const plan=validatePlan({requirements:demoCases[0].requirements,investment:caseInvestment('ecommerce'),mode,vendor,market:{}})
    const {cost,report,comparison,tiers}=evaluate(plan)
    assert.equal(cost.monthly,report.vendor.monthly)
    assert.equal(cost.monthly,tiers.find(t=>t.key===mode).monthly)
    assert.equal(cost.monthly,money(cost.lines.reduce((a,l)=>a+(l.amount??0),0)))
    assert.equal(cost.monthly,money(comparison.rows.reduce((a,r)=>a+r.targetBill,0)))
    assert.equal(comparison.ready,!cost.partial)
    if(cost.partial) {
      assert.equal(comparison.full.net,null)
      assert.equal(comparison.full.saving,null)
      assert.equal(comparison.full.payback,null)
      for(const line of cost.lines.filter(l=>l.missing)){
        assert.equal(line.amount,null)
        assert.equal(line.unitPrice,null)
        plan.market.manual[manualKey(vendor,mode,line.id)]=0
      }
      const fixed=evaluate(plan)
      assert.ok(fixed.comparison.ready)
      assert.equal(fixed.cost.monthly,cost.monthly)
      assert.deepEqual(fixed.tiers.filter(t=>t.key!==mode),tiers.filter(t=>t.key!==mode))
    }
  }
})

test('公开价格解析拒绝单位、地区与规格变化',()=>{
  const sample='资源价格 vCPU 单价（vCPU）：0.00001 元/秒 内存单价（GiB）： 0.000005 元/秒'
  assert.equal(parse('eci',sample)[0].values[0],105.12)
  assert.throws(()=>parse('eci',sample.replace('元/秒','元/时')))
  assert.throws(()=>parse('txlb','实例费（元/月） 中国香港 80'))
  assert.throws(()=>parse('azure2','{"Items":[]}'))
  assert.throws(()=>parse('fx','{"base":"EUR","amount":1,"date":"2026-12-01","rates":{"CNY":7}}'))
})

test('刷新合并并发请求、按源回退、限制频率并保留旧版快照',async()=>{
  const dir=tmp()
  let calls=0
  const feed=createFeed(dir,async url=>{
    calls++
    if(url===urls.fx) return JSON.stringify({date:'2026-12-01',amount:1,base:'USD',rates:{CNY:7.2}})
    throw new Error('offline')
  })
  const pin=feed.pinBundled()
  const [a,b]=await Promise.all([feed.read(true),feed.read(true)])
  assert.equal(a.version,b.version)
  assert.notEqual(pin,a.version)
  assert.equal(a.data.fx.rows[0].cny,7.2)
  assert.deepEqual(a.data.kimi,seed.kimi)
  assert.ok(a.failed.includes('kimi') && !a.failed.includes('fx') && !a.failed.includes('cos'))
  await feed.read(true)
  assert.equal(calls,Object.keys(urls).filter(k=>k!=='cos'&&!(k.startsWith('plus')&&seed[k].reviewed)).length)
  const reopened=createFeed(dir,async()=>assert.fail('不应联网'))
  assert.equal((await reopened.read()).version,a.version)
  assert.deepEqual(reopened.loadVersion(pin),seed)
  assert.equal(reopened.loadVersion('../current'),null)
})

test('Kimi 适配器正确发送鉴权并读取需求 JSON 和流式文字',async t=>{
  const client=createKimiAdapter({apiKey:'test',model:'kimi-k2.6',baseUrl:'https://example.invalid/v1/'})
  let call=0
  t.mock.method(globalThis,'fetch',async(url,init)=>{
    const payload=JSON.parse(init.body)
    assert.equal(url,'https://example.invalid/v1/chat/completions')
    assert.equal(init.headers.Authorization,'Bearer test')
    assert.equal(payload.thinking.type,'disabled')
    assert.equal(payload.temperature,undefined)
    assert.ok(payload.stream)
    const content=call++?'已核对':'{"mau":1200}'
    return new Response('data: '+JSON.stringify({choices:[{delta:{content}}]})+'\n\ndata: [DONE]\n\n')
  })
  assert.equal((await client.analyze('月活1200')).mau,1200)
  let received=''
  await client.chat({userText:'核对',history:[],onToken:t=>received+=t})
  assert.equal(received,'已核对')
})

test('顾问收到已计模型费用和具体缺项，不上传合同备注或投资基线',async()=>{
  const {advisorSummary}=await import('../src/lib/advisor.js')
  const result=evaluate(validatePlan({vendor:'tencent',priceNote:'保密合同编号',
    requirements:{industry:'零售电商',mau:3000,aiNeeds:['AI 智能客服']},market:{model:'kimi/kimi-k2.6'},
    investment:{rows:{compute:{current:'敏感内部信息'}}}}))
  const summary=advisorSummary(result)
  assert.ok(summary.includes('已计入 Kimi kimi-k2.6 模型调用费 '+result.cost.aiCost))
  assert.equal(result.cost.lines.find(l=>l.id==='redis').quote.provider,'tencent')
  assert.match(summary,/本方案所列项目均已计价/)
  assert.doesNotMatch(summary,/保密合同编号|敏感内部信息/)
})
test('新增官方价格覆盖语音、日志、DNS 与模型，按阶梯及免费额度计费',()=>{
 const row=field=>quotes.rows.find(r=>r.provider==='gcp'&&r.field===field)
 assert.equal(progressive(500100,row('asr')),8001)
 assert.equal(progressive(51,row('logs')),0.5)
 assert.equal(progressive(1100,row('dns')),420)
 assert.equal(modelRate(quotes.models.find(m=>m.id==='plusClaude/Claude Haiku 4.5'),75,1),2)
})
