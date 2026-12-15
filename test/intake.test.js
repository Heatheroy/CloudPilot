import test from 'node:test'
import assert from 'node:assert/strict'
import { progress } from '../src/lib/workflow.js'
import { investmentFields, localInvestment, applyIntake, nextQuestion } from '../src/lib/intake.js'
import { parseTextLocally } from '../src/lib/engine.js'
import { validatePlan, evaluate } from '../src/lib/decision.js'
import { caseInvestment, money } from '../src/lib/investment.js'
import { createApp } from '../server/app.js'
import { createSQLiteAdapter } from '../server/adapters/db/sqlite.js'
import { createNoneAdapter } from '../server/adapters/auth/none.js'
import { once } from 'node:events'

test('三个核心信息不依赖选填的 AI 能力或企业规模，估算人数不计进度',()=>{
  assert.equal(progress(evaluate(validatePlan({requirements:{}})).effectiveRequirements).count,0)
  assert.equal(progress({scenario:'内部系统',mau:120,budget:2000}).count,3)
  assert.equal(progress({aiNeeds:['AI 智能客服'],budget:500}).missing[0][0],'mau')
})
const example='目前每月支出 1.2 万元，工时 160 小时，上云后保留 2,000 元，迁移费 8,000 元。'
test('总额模式识别万、千位与多轮零值，月支出不作为预算',()=>{
  assert.equal(parseTextLocally(example).budget,undefined)
  const patch=investmentFields(localInvestment(example),example)
  assert.deepEqual(patch,{total:{before:12000,hours:160,residual:2000},migration:8000})
  assert.deepEqual(localInvestment('0 元',{key:'total',field:'residual'}),{total:{residual:0}})
  assert.deepEqual(localInvestment('50 小时',{key:'total',field:'before'}),{})
  const text='月预算8000元，月活2500人，想接入AI客服，目前每月支出6000元，工时150小时，上云后保留800元'
  assert.deepEqual(localInvestment(text),{total:{before:6000,hours:150,residual:800}})
})
test('多模块输入只修改已说出的字段，保留旧数值，不静默添加 AI 能力',()=>{
  const text='服务器每月支出 1500 元，每月 30 小时，上云后保留 200 元。数据库每月支出300元，工时10小时。客服每月支出600元'
  const input={rows:{compute:{hours:40,cloudHours:15},db:{current:'本地'}}}
  const {next,ignored}=applyIntake(input,investmentFields(localInvestment(text),text),['compute','db'])
  assert.deepEqual(next.rows.compute,{hours:30,cloudHours:15,before:1500,residual:200})
  assert.deepEqual(next.rows.db,{current:'本地',before:300,hours:10})
  assert.deepEqual(ignored,['客户服务'])
  assert.equal(input.rows.compute.hours,40)
})
test('不接受虚构的费用、业务规模、估算问题、未知字段和超限、负数',()=>{
  const raw={total:{before:5000,hours:32,residual:0,current:'不存在'},rows:{bad:{before:2}},hourly:100,monthly:30}
  assert.deepEqual(investmentFields(raw,'月活5000人，预算32元'),{})
  assert.deepEqual(investmentFields(raw,'每月支出5000元'),{total:{before:5000}})
  for(const text of ['如果5000元能省吗？','成本-5000元','每年支出5000元','每月5000美元']){
    assert.deepEqual(investmentFields(raw,text),{})
  }
  assert.deepEqual(investmentFields({migration:1e9},'迁移费用1000000000元'),{})
  assert.throws(()=>validatePlan({requirements:{},investment:{total:{residual:-20}}}))
})
test('总额和分项不重复累计，保留支出必须提供，报价缺失不计算回本',()=>{
  const req={mau:1000,aiNeeds:['AI 智能客服']}
  const investment={...caseInvestment('ecommerce'),basis:'total',total:{before:12000,hours:100,targetHours:30}}
  const assess=(override={})=>evaluate(validatePlan({requirements:req,investment,...override}))
  let c=assess().comparison
  assert.equal(c.ready,false)
  assert.equal(nextQuestion(investment,c).field,'residual')
  investment.total.residual=0
  investment.total.retained=120
  const {comparison,cost}=assess()
  assert.equal(comparison.baseline,12000)
  assert.equal(comparison.full.freed,70)
  assert.equal(comparison.full.monthly,money(cost.monthly+120))
  assert.equal(comparison.full.net,money((12000-comparison.full.monthly)*12-investment.migration-investment.integration))
  assert.equal(assess({market:{},vendor:'azure'}).comparison.full.net,null)
  investment.basis='modules'
  assert.equal(assess().comparison.baseline,assess({investment:caseInvestment('ecommerce')}).comparison.baseline)
})
test('AI 提取接口隔离需求与投入，向模型仅提供追问字段，SQLite 载入后复算同一结果',async t=>{
  let hint
  const ai={name:'test',analyze:async (text,signal,context)=>{
    hint=context
    return {budget:12000,mau:100,investment:{...localInvestment(example),hourly:999}}
  }}
  const db=createSQLiteAdapter(':memory:')
  const server=createApp({ai,db,auth:createNoneAdapter()}).listen(0,'127.0.0.1')
  t.after(()=>{server.close();db.close()})
  await once(server,'listening')
  const root='http://127.0.0.1:'+server.address().port+'/api'
  const cookie=(await fetch(root+'/me')).headers.get('set-cookie').split(';')[0]
  const post=(path,body)=>fetch(root+path,{method:'POST',headers:{cookie,'Content-Type':'application/json'},body:JSON.stringify(body)})
  const focus={key:'total',field:'before',before:987654}
  const {requirements,investment}=await (await post('/ai/analyze',{text:example,focus})).json()
  assert.deepEqual(requirements,{})
  assert.equal(investment.total.before,12000)
  assert.equal(investment.hourly,undefined)
  assert.match(hint,/total.*before/)
  assert.doesNotMatch(hint,/987654/)
  assert.equal((await post('/ai/analyze',{text:example,focus:{key:'x',field:'before'}})).status,400)
  const combined=await (await post('/ai/analyze',{text:example})).json()
  assert.deepEqual(combined.requirements,{mau:100})
  const {project}=await (await post('/projects',{title:'总额测算',requirements:{mau:500},investment,vendor:'aws',market:{}})).json()
  const loaded=(await (await fetch(root+'/projects/'+project.id,{headers:{cookie}})).json()).project.data
  assert.equal(loaded.investment.total.hours,160)
  assert.equal(loaded.snapshot.comparison.baseline,12000)
  assert.deepEqual((await (await post('/evaluate',loaded)).json()).result.comparison,loaded.snapshot.comparison)
})

test('仅在明确追问后将单个数字识别为缺少的核心字段',async()=>{
  const {coreAnswer}=await import('../src/lib/workflow.js')
  assert.deepEqual(coreAnswer({},'每月预算是多少？','1.5万'),{budget:15000})
  assert.deepEqual(coreAnswer({},'你们有多少月活用户？','1500人'),{mau:1500})
  assert.equal(coreAnswer({},'月活和月预算？','1000'),null)
  assert.equal(coreAnswer({budget:800},'月预算？','300'),null)
  assert.equal(coreAnswer({},'月活用户数？','300元'),null)
})

test('修改纯数字回答仍使用原追问，不覆盖下一项工时',()=>{
  const original={key:'total',field:'before'}
  const first=applyIntake({},localInvestment('1200元',original),[]).next
  const second=nextQuestion(first,evaluate(validatePlan({requirements:{},investment:first})).comparison)
  assert.equal(second.field,'hours')
  const revised=applyIntake(first,localInvestment('1300。',original),[]).next
  assert.deepEqual(revised.total,{before:1300})
  assert.deepEqual(localInvestment('900元',second),{})
})

test('单列广告支出不填入企业总额，即使模型重复返回',()=>{
 const text='现有广告月支出60万元，云及AI月预算1.5万元'
 const detected=localInvestment(text)
 assert.equal(detected.rows.ads.before,600000)
 const values=investmentFields({...detected,total:{before:600000}},text)
 assert.equal(values.total,undefined)
 assert.equal(values.rows.ads.before,600000)
})
