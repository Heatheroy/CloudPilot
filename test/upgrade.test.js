import {test} from 'node:test'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {amounts} from '../src/lib/amounts.js'
import {localInvestment,investmentFields} from '../src/lib/intake.js'
import {discovery,refine,preferred} from '../src/lib/journey.js'
import {selectTurn} from '../src/lib/interview.js'
import {localDesign} from '../src/lib/continuity.js'
import {AI_CAPABILITY_LIBRARY} from '../src/lib/catalog.js'
import {designPatterns} from '../src/lib/patterns.js'
import {validatePlan,evaluate} from '../src/lib/decision.js'
import {splitBill,comparisonSet,product} from '../src/lib/products.js'
import {compareInvestment,money} from '../src/lib/investment.js'
import {generateDesign} from '../server/architect.js'
import {createApp} from '../server/app.js'
import {createSQLiteAdapter} from '../server/adapters/db/sqlite.js'
import {createNoneAdapter} from '../server/adapters/auth/none.js'

const text='按三厂区全量运行口径，每月可用于云和AI服务的经常性预算上限为 **150,000元（含税）**，内部按每月120,000元左右控制，年化预算约144万至180万元。首期佛山试点阶段，每月云和AI服务支出限额为60,000元。上述预算不包含广告费、一次性咨询实施费、系统迁移与定制开发费、厂内服务器及传感器采购费，也不包含内部人员工资。'
const req=validatePlan({requirements:{scenario:'三厂设备故障预警和内部知识库',industry:'制造业',techBase:'MES',dataAccess:'只读接口',boundary:'原始记录留厂，仅脱敏统计可外发，人工审批',workflow:'断网预警',goal:'降低误报率',region:'佛山',aiNeeds:['设备数据智能分析','企业内部 AI 知识库'],workload:'按月活推算',mau:3000,budget:60000,dataSecurity:'high'}}).requirements

test('佛山三阶段预算不会生成任何历史费用或一次性支出',()=>{
 const patch={budget:120000}
 refine(text,req,patch,'budget',false)
 assert.equal(patch.budget,60000)
 assert.match(patch.budgetScope,/全量预算 ¥150000，全量控制目标 ¥120000，试点预算 ¥60000/)
 assert.deepEqual(localInvestment(text),{})
 for(const n of [60000,120000,150000])assert.deepEqual(investmentFields({total:{before:n},migration:n,integration:n},text),{})
 assert.deepEqual(localInvestment('每月6万元'),{})
 assert.equal(amounts('月预算1.5万，广告投放预算60万元').monthly,15000)
})
test('同额也要独立举证，支出、保留费用和工时各有语义',()=>{
 const message='云和AI月预算6万，现有IT月支出60000元，上云后仍需每月支付8000元，现有月工时160小时，接入AI后工时50小时，停机时间20小时'
 assert.equal(amounts(message).monthly,60000)
 assert.deepEqual(localInvestment(message),{total:{before:60000,residual:8000,hours:160,targetHours:50}})
 assert.deepEqual(localInvestment('每月约3.5万元',{key:'total',field:'before'}),{total:{before:35000}})
 assert.deepEqual(localInvestment('没有',{key:'total',field:'migration'}),{migration:0})
 assert.deepEqual(localInvestment('月支出限额60000元',{key:'total',field:'before'}),{})
})
test('不允许模型提前结束，财务追问可逐项跳过',()=>{
 const state=discovery(req)
 assert.equal(state.next.key,'before')
 assert.equal(selectTurn(state,JSON.stringify({topic:'review',insight:'可以生成了。'})).key,'before')
 assert.deepEqual(state.list.filter(x=>!x.known).map(x=>x.key),['before','residual','migration','integration','hours','targetHours','hourly'])
 assert.equal(discovery(req,{total:{before:0}},['residual','migration','integration','hours']).ready,true)
})
test('未填一次性投入可比较月支出，禁止展示首年节省和回本月数',()=>{
 const bill={lines:[{id:'compute',amount:3000}]}
 const r=compareInvestment(req,bill,bill,{total:{before:4000,hours:120,residual:500}})
 assert.equal(r.full.saving,500)
 for(const key of ['net','payback','firstYear'])assert.equal(r.full[key],null)
})
test('最大组合和零 AI 组合均可在断网下生成可保存的本地草案',()=>{
 for(const aiNeeds of [[],Object.keys(AI_CAPABILITY_LIBRARY)]){
  const requirements={...req,aiNeeds,boundary:'禁止上云，人工审批'}
  const design=localDesign(requirements)
  assert.ok(design.nodes.every(n=>n.zone==='local'))
  for(const kind of ['alert','review'])assert.ok(design.nodes.some(n=>n.kind===kind))
  const result=evaluate(validatePlan({requirements,market:{},design}))
  assert.ok(result.cost.partial)
  assert.equal(result.comparison.full.net,null)
 }
})
test('知识库按业务匹配，模型超时自动重试并携带验收方法',async()=>{
 const patterns=designPatterns(req,['lumeris','honor'])
 assert.equal(patterns[0].id,'lumeris')
 assert.ok(!patterns.some(p=>p.id==='honor'))
 let count=0
 const result=await generateDesign({design:async data=>{
  if(++count===1)throw new DOMException('timeout','TimeoutError')
  const ctx=JSON.parse(data)
  assert.equal(ctx.rules.localInference,true)
  assert.equal(ctx.patterns[0].check,patterns[0].check)
  return JSON.stringify(localDesign(req))
 }},req,null,'',undefined,['lumeris'])
 assert.equal(count,2)
 assert.ok(result.nodes.length)
})
test('只读网关负责断网预警，其他工厂导出文件无法触发现场告警',()=>{
 const draft=localDesign({...req,dataAccess:'佛山设备通过现场网关只读接入，其他厂区人工导出',workflow:'佛山断网也要在10秒内预警，其他工厂只提供每日文件'})
 const alert=draft.nodes.findIndex(n=>n.kind==='alert')
 const inputs=draft.edges.filter(e=>e.to===alert)
 assert.equal(inputs.length,1)
 assert.match(draft.nodes[inputs[0].from].name,/现场网关/)
 assert.ok(draft.nodes.some(n=>/历史文件/.test(n.name)))
 assert.ok(!draft.edges.some(e=>e.to===inputs[0].from))
})
test('报价来源、阶梯、进制和压缩量分别校验，缺少压缩后用量不套用原始日志',()=>{
 const compute=(vendor,options={})=>evaluate(validatePlan({requirements:req,market:{},vendor,overrides:{storageGB:1000,cdnGB:10300,extras:{logs:3000},...options}})).cost
 const row=(key,id,overrides)=>compute(key,overrides).lines.find(l=>l.id===id)
 assert.equal(row('volc','storage').amount,money(1000e9/2**30*.099))
 assert.equal(row('baidu','storage').amount,119)
 assert.equal(row('baidu','cdn').amount,2051)
 assert.equal(row('huawei','cdn').amount,2058.8)
 assert.equal(row('huawei','logs').amount,null)
 assert.equal(row('huawei','logs',{compressedGB:600}).amount,107.91)
 assert.equal(row('huawei','logs').quote.example,true)
})
test('自选清单持久化后仍为四家，云费、独立报价和共用模型费能对账',()=>{
 const shortlist=['huawei','baidu','volc','tencent']
 const plan=validatePlan({requirements:req,market:{},shortlist,vendor:'tencent'})
 const restored=validatePlan(JSON.parse(JSON.stringify(plan)))
 const {vendors}=evaluate(restored)
 const set=comparisonSet(preferred(vendors,req),restored.shortlist,restored.vendor)
 assert.deepEqual(set.map(v=>v.key),shortlist)
 assert.throws(()=>validatePlan({...plan,shortlist:['tencent','tencent']}))
 for(const v of set){
  const b=splitBill(v)
  assert.equal(money(b.modelFee+b.cloudFee+b.other),v.monthly)
  assert.ok(b.cloud.some(l=>product(v,l,'balanced').feature))
 }
})
test('真实接口模拟上游故障，初次生成自动返回规则版，修改失败保留原图',async t=>{
 const db=createSQLiteAdapter(':memory:')
 let calls=0
 const ai={name:'kimi',design:async()=>{calls++;throw new Error('network')},analyze:async()=>({budget:120000,investment:{total:{before:60000}}})}
 const server=createApp({ai,db,auth:createNoneAdapter()}).listen(0,'127.0.0.1')
 t.after(()=>{server.close();db.close()})
 await once(server,'listening')
 const root='http://127.0.0.1:'+server.address().port+'/api'
 const cookie=(await fetch(root+'/me')).headers.get('set-cookie').split(';')[0]
 const post=(path,body)=>fetch(root+'/ai/'+path,{method:'POST',headers:{cookie,'Content-Type':'application/json'},body:JSON.stringify(body)})
 const result=await (await post('analyze',{text,asked:'budget'})).json()
 assert.equal(result.requirements.budget,60000)
 assert.deepEqual(result.investment,{})
 const {design}=await (await post('design',{requirements:req})).json()
 assert.equal(calls,2)
 assert.equal(design.origin,'local')
 assert.equal((await post('design',{requirements:req,design,instruction:'修改流程'})).ok,false)
})
test('可追溯地域和缺价，跨市场价格不直接推荐，预算调整不产生迁移费',()=>{
 const {vendors}=evaluate(validatePlan({requirements:{...req,region:'北美'},market:{}}))
 assert.match(vendors.find(v=>v.key==='tencent').marketWarning,/北美/)
 const a=amounts('迁移后每月预算60000元')
 assert.deepEqual(a.fees,{})
 assert.equal(a.monthly,60000)
})
