import {test} from 'node:test'
import assert from 'node:assert/strict'
import {evaluate,validatePlan} from '../src/lib/decision.js'
import {discovery,refine,route,preferred,targetCheck,advisorReply,advisorTurn} from '../src/lib/journey.js'
import {parseTextLocally} from '../src/lib/engine.js'
import {parse} from '../server/pricing/parse.js'
const requirements=parseTextLocally('我们是一家跨境电商公司，想用ai自动化选品、客服以及投流等工作，我们的独立站月活3000人，预算是10000')
const sample=validatePlan({requirements,market:{}})
test('跨境电商不能仅凭三项基础信息结束访谈，按已知字段跳过重复问题',()=>{
  const r=sample.requirements
  assert.equal(discovery(r).canReview,false)
  assert.equal(discovery(r).next.key,'techBase')
  const answers={...r,...refine('使用Shopify',r,{priority:'客服'},'techBase',false)}
  assert.ok(!answers.priority)
  assert.equal(discovery(answers).canReview,true)
  assert.equal(discovery(answers).next.key,'dataAccess')
  Object.assign(answers,{dataAccess:'允许读取接口',workflow:'每天处理',region:'北美',boundary:'先审批',workload:'每月客服 600 次'})
  const investment={total:{before:5000,hours:90,residual:300},migration:0,integration:500}
  assert.equal(discovery(answers,investment).next.key,'goal')
  const remaining=discovery(answers,investment,['goal']).next
  assert.equal(remaining.key,'workload')
  assert.doesNotMatch(remaining.question,/客服/)
  assert.match(remaining.question,/投流/)
  assert.ok(discovery(answers,investment,['goal','workload','targetHours','hourly']).ready)
  assert.deepEqual(validatePlan({...sample,skipped:['priority']}).skipped,[])
  assert.throws(()=>validatePlan({...sample,skipped:['scenario']}))
  assert.equal(validatePlan({...sample,requirements:answers,confirmed:true,skipped:['goal']}).confirmed,true)
})
test('选品、投流、客服各自生成业务路径和账单，删去投流同步减费',()=>{
  const r={...sample.requirements,priority:'投流',region:'美国'}
  const graph=route(r)
  assert.equal(graph.flows[0].name,'投流')
  assert.equal(graph.flows.length,3)
  assert.doesNotMatch(JSON.stringify(graph),/阿里云|腾讯云|AWS/)
  const a=evaluate({...sample,requirements:r})
  assert.equal(preferred(a.vendors,r)[0].key,'aws')
  const patch=refine('去掉投流',r,{},null,false)
  assert.equal(route({...r,...patch}).flows.length,2)
  assert.ok(evaluate({...sample,requirements:{...r,...patch}}).cost.monthly<a.cost.monthly)
  assert.notDeepEqual(route({...r,aiNeeds:['语音交互']}).flows,graph.flows)
})
test('示例五项有官方依据，未覆盖厂商有可追溯的参考预算且不虚算回收期',()=>{
  const a=evaluate(sample)
  for(const id of ['db','gw','lb','waf','redis']){
    const l=a.cost.lines.find(l=>l.id===id)
    assert.ok(l.amount>0)
    assert.match(l.quote.url,/^https:\/\/help.aliyun.com/)
  }
  assert.equal(a.cost.partial,false)
  const b=evaluate({...sample,vendor:'azure',investment:{total:{before:10000,hours:120,residual:100}}})
  assert.ok(b.cost.partial&&b.cost.referenceMonthly>b.cost.monthly)
  assert.equal(b.cost.substitutes.length,b.cost.missing.length)
  assert.equal(b.comparison.full.payback,null)
  assert.ok(b.cost.substitutes.every(l=>l.quote.provider!=='azure'&&l.quote.url))
})
test('按小时折算的网关固定费在请求为零时保留，单位变化拒绝刷新',()=>{
  const zero=evaluate(validatePlan({...sample,overrides:{requests:0}}))
  assert.equal(zero.cost.lines.find(l=>l.id==='gw').amount,107.31)
  assert.throws(()=>parse('plusdb','RCU 华东 1（杭州） 0.333 元/RCU/天 存储 0.0017 元/GB/小时'))
})
test('未说明周期的预算先确认，实施预算不覆盖月预算',()=>{
  const r=refine('独立站月活3000人，预算是10000',{}, {budget:10000},null,false)
  assert.equal(r.budget,undefined)
  assert.equal(r.pendingBudget,'10000')
  assert.equal(refine('是的',r,{},'budget',false).budget,10000)
  assert.equal(refine('AI 接入预算5000',r,{budget:5000},null,false).budget,undefined)
})
test('工单、选品和分析次数分别进入账单，用户可以覆盖实测用量',()=>{
  const r=sample.requirements
  const patch=refine('每月客服500次，选品80款，投流分析20次',r,{},'workload',false)
  const plan=validatePlan({...sample,requirements:{...r,...patch}})
  const byId=(p,id)=>evaluate(p).cost.lines.find(l=>l.id==='ai-'+id)
  assert.equal(byId(plan,'chatbot').qty,800)
  assert.match(byId(plan,'sourcing').formula,/^80 /)
  assert.match(byId(plan,'ads').formula,/^20 /)
  assert.equal(byId({...plan,overrides:{...plan.overrides,usage:{chatbot:12}}},'chatbot').qty,12)
  assert.equal(refine('每天客服100次',r,{},null,false).workload,undefined)
})
test('跨境知识检索使用 AWS 自有报价，回本期只按完整投入校验',()=>{
  const r={...sample.requirements,aiNeeds:[...requirements.aiNeeds,'企业内部 AI 知识库'],region:'美国'}
  const a=preferred(evaluate({...sample,requirements:r}).vendors,r)[0]
  assert.equal(a.key,'aws')
  assert.equal(a.partial,false)
  assert.equal(a.bill.lines.find(l=>l.id==='vector').quote.source,'s3')
  const c={ready:true,hasAI:true,full:{payback:6,setup:1200,saving:200}}
  assert.match(targetCheck('12个月内回本',c,{}),/待验证/)
  assert.match(targetCheck('12个月内回本',c,{migration:0,integration:1200}),/符合/)
  assert.match(targetCheck('3个月回本',c,{migration:0,integration:1200}),/¥200/)
})
test('按小时核算基础防护，标准域名解析不重复收费',()=>{
  const bill=(requests,zones)=>evaluate(validatePlan({...sample,overrides:{requests,extras:{zones,dns:1}}})).cost
  const line=(b,id)=>b.lines.find(l=>l.id===id)
  const small=bill(300000,1)
  assert.equal(line(small,'waf').amount,419.75)
  assert.equal(line(small,'waf').quote.source,'pluswaf')
  assert.equal(line(bill(0,1),'waf').amount,383.25)
  assert.equal(line(bill(730*5000+1,1),'waf').amount,456.25)
  assert.equal(line(small,'dns').amount,0)
  assert.equal(line(bill(300000,0),'dns').missing,true)
})
test('允许按企业情境改写关键追问，拒绝越步选型和重复提问',()=>{
  const question='你们目前用哪个后台导出订单？'
  assert.match(advisorReply('先核对数据来源。\n追问：'+question,'techBase','','系统？'),/导出订单/)
  assert.equal(advisorReply('追问：月活和预算是多少？','techBase','','当前系统？'),'当前系统？')
  assert.equal(advisorReply('信息已齐，推荐 AWS','techBase','','当前系统？'),'当前系统？')
})

test('同一电商按已知目标、系统与数据条件选择问题，模型不得强制排序',()=>{
  const r={...sample.requirements,techBase:'Shopify',goal:'减少人工成本'}
  const next=discovery(r).next
  assert.equal(next.key,'workflow')
  const {context,key,lead,target}=advisorTurn(r,next)
  assert.match(context,/减少人工成本/)
  const bad='在客服、选品、投流中，最想先解决哪一项？目前最费时或最影响利润的环节是什么？'
  assert.equal(advisorReply('追问：'+bad,key,lead,target),lead+'\n\n'+target)
  assert.doesNotMatch(target,/哪一项|优先/)
  assert.equal(discovery({...r,workflow:'需人工核对订单'}).next.key,'dataAccess')
  assert.equal(discovery({...r,industry:'制造业',dataSecurity:'high'}).next.key,'boundary')
  assert.equal(discovery({scenario:'教学平台',techBase:'从零开始',aiNeeds:['语音交互']}).next.key,'workflow')
})
test('订单接口、投放文件与审批约束落实到各自路径、技术节点和报告',()=>{
  const r={...sample.requirements,techBase:'Shopify'}
  Object.assign(r,refine('订单可用接口查询，选品和投流只能每天导出CSV。',r,{},'dataAccess',false))
  Object.assign(r,refine('客服需要实时查询，投流只给建议，采购由人工审批。',r,{},'workflow',false))
  const plan=validatePlan({...sample,requirements:r})
  const result=evaluate(plan)
  const byName=Object.fromEntries(route(plan.requirements).flows.map(f=>[f.name,f]))
  assert.equal(byName.客服.mode,'api')
  assert.equal(byName.选品.mode,'file')
  assert.equal(byName.投流.mode,'file')
  assert.ok(byName.投流.review)
  assert.match(byName.投流.output,/审批/)
  for(const id of ['import-job','read-api','approval']){
    assert.ok(result.architecture.edges.some(e=>e.from==='compute'&&e.to===id))
  }
  assert.match(result.report.roadmap[0].title,/分流/)
  assert.equal(result.cost.monthly,evaluate(sample).cost.monthly)
})
test('明确试点顺序时保留全量费用与后续模块，无顺序时不代选',()=>{
  const r={...sample.requirements}
  Object.assign(r,refine('客服优先，选品和投流也要',r,{},null,false))
  const res=evaluate({...sample,requirements:r})
  assert.equal(res.report.roadmap[1].title,'客服')
  assert.match(res.report.roadmap[2].title,/选品/)
  assert.match(res.report.roadmap[2].title,/投流/)
  assert.equal(res.cost.monthly,evaluate(sample).cost.monthly)
  Object.assign(r,refine('三项同等重要，不分先后',r,{priority:'客服'},null,false))
  assert.ok(route(r).flows.every(f=>!f.primary))
  Object.assign(r,refine('不需要客服自动回复，投流不要自动调价',r,{},null,false))
  assert.equal(route(r).flows.length,3)
  assert.match(route(r).flows.find(f=>f.name==='客服').output,/核对/)
  Object.assign(r,refine('投流暂缓',r,{},null,false))
  assert.equal(route(r).flows.length,2)
})
test('实时诉求与文件相冲突时标注缺口，不能凭系统名称推断接口',()=>{
  const r={...sample.requirements,aiNeeds:['AI 智能客服'],techBase:'Shopify'}
  assert.equal(route(r).flows[0].mode,'unknown')
  Object.assign(r,refine('没有API，只能导出CSV，客服要求实时查单',r,{},null,false))
  assert.equal(route(r).flows[0].mode,'file')
  assert.match(route(r).flows[0].output,/实时性待验证/)
  assert.equal(discovery(r).next.key,'workflow')
  Object.assign(r,refine('可以延迟，次日即可',r,{},'workflow',false))
  assert.equal(route(r).design.conflict,false)
  assert.equal(discovery(r).next.key,'boundary')
})
test('已提供用量不重复追问，最后一项可单独回复数字',()=>{
  const r={...sample.requirements,techBase:'Shopify',workflow:'每天汇总',goal:'节省工时',boundary:'人工复核'}
  Object.assign(r,refine('客服有接口',r,{},'dataAccess',false))
  assert.doesNotMatch(discovery(r).next.question,/工单/)
  Object.assign(r,refine('选品和投流导表，每月客服500次，选品80款',r,{},'dataAccess',false))
  assert.match(discovery(r).next.question,/投流分析次数/)
  Object.assign(r,refine('30',r,{},'workload',false))
  const lines=evaluate({...sample,requirements:r}).cost.lines
  assert.match(lines.find(l=>l.id==='ai-ads').formula,/^30 /)
  assert.match(lines.find(l=>l.id==='ai-sourcing').formula,/^80 /)
  assert.notEqual(discovery(r).next.key,'workload')
})
test('多轮省略主语时实时查单不影响每天汇总的选品和投流',()=>{
  const r={...sample.requirements,techBase:'Shopify',goal:'减少人工成本'}
  Object.assign(r,refine('客服反复查订单，要实时查，选品和投流每天由运营汇总一次。',r,{},'workflow',false))
  Object.assign(r,refine('订单可用接口查询，选品和投流只能每天导出CSV。',r,{},'dataAccess',false))
  const b=route(r)
  assert.deepEqual(b.flows.filter(f=>f.live).map(f=>f.name),['客服'])
  assert.equal(b.design.conflict,false)
  assert.equal(discovery(r).next.key,'boundary')
  assert.doesNotMatch(discovery(r).next.question,/延迟/)
})
test('普通访谈也主动核实现有 IT 月支出',()=>{
  const r={...sample.requirements,dataAccess:'全部接口',techBase:'Shopify',region:'美国',workflow:'每天处理',
    boundary:'人工审批',goal:'降低成本',workload:'每月客服20次，投流10次，选品5款'}
  assert.equal(discovery(r).next.key,'before')
  assert.equal(discovery({...r,goal:'12个月回本'}).next.key,'before')
  Object.assign(r,refine('客服优先但投流和选品也要',r,{},null,false))
  assert.deepEqual(route(r).flows.filter(f=>f.primary).map(f=>f.name),['客服'])
})
test('制造业内网资料和教育录音场景的限制进入不同路线',()=>{
  const factory={industry:'制造业',scenario:'员工查阅制度',techBase:'MES',aiNeeds:['企业内部 AI 知识库'],dataSecurity:'high'}
  assert.match(discovery(factory).next.question,/脱敏/)
  assert.match(route(factory).guard,/未经许可/)
  const edu={industry:'教育科技',scenario:'口语练习',techBase:'自建站',aiNeeds:['语音交互'],dataAccess:'导出录音文件',workflow:'课后批量转写',boundary:'人工复核',goal:'提升反馈质量'}
  assert.match(discovery(edu).next.question,/语音分钟数/)
  assert.match(route(edu).flows[0].process,/分批转写/)
  assert.doesNotMatch(route(edu).flows[0].process,/实时/)
  assert.equal(route({...edu,dataAccess:'计划通过API接入录音'}).flows[0].mode,'unknown')
})

import {investmentFields,localInvestment} from '../src/lib/intake.js'
import {volumes} from '../src/lib/volumes.js'
test('金额在预算之前，排除广告本金，一次性费用独立记录',()=>{
 const t='是的，15000元是每个月单独用于云基础设施和AI服务的预算，包括计算、存储、数据库、网络、安全防护以及大模型API调用等费用。不包含每月60万元的广告投放费用。另外，我们可以接受一次性投入8万元，其中系统迁移费用预算2万元，AI开发与接入费用预算6万元。希望整体项目能够在12个月以内收回投资。'
 const patch=refine(t,sample.requirements,{budget:20000},'budget',true)
 assert.equal(patch.budget,15000)
 assert.equal(patch.dataAccess,undefined)
 assert.equal(parseTextLocally(t).budget,15000)
 assert.match(patch.goal,/收回投资/)
 assert.deepEqual(investmentFields({...localInvestment(t),rows:{ads:{before:600000}},total:{before:15000}},t),{migration:20000,integration:60000})
 for(const msg of ['每个月可以接受的云服务和AI预算大约是1.5万元','15,000 元是每月预算','云和AI月预算1万5千元']){
   assert.equal(refine(msg,{}, {},null,false).budget,15000)
 }
 for(const msg of ['迁移费用预算2万元','广告投放预算60万','一次性预算8万元','每年预算10万元']){
   assert.equal(refine(msg,{budget:15000},{budget:20000},'budget',false).budget,undefined)
 }
})
test('业务量区分现状与计划，200个广告组不当作调用量',()=>{
 const patch=refine('每月客服12000次，选品500款，广告投放方面，目前有200个广告组，每月约60次。计划接入AI后每月进行120次投流分析。',sample.requirements,{},'workload',false)
 assert.deepEqual(volumes(patch.workload),{chatbot:12000,sourcing:500,ads:60})
 assert.deepEqual(volumes(patch.targetWorkload),{ads:120})
 const {cost,targetCost}=evaluate(validatePlan({...sample,requirements:{...sample.requirements,...patch}}))
 assert.match(cost.lines.find(l=>l.id==='ai-ads').formula,/^60 /)
 assert.match(targetCost.lines.find(l=>l.id==='ai-ads').formula,/^120 /)
})
test('厂内实时预警与质检导表分开，确认补采后不循环',()=>{
 const r={scenario:'制造业',techBase:'MES',aiNeeds:['设备数据智能分析'],dataAccess:'设备只有CSV文件',workflow:'实时预警'}
 assert.equal(discovery(r).next.key,'workflow')
 const t='我们愿意补充必要的在线数据采集和查询能力'
 assert.notEqual(discovery({...r,...refine(t,r,{},'workflow',false)}).next.key,'workflow')
 Object.assign(r,refine('设备通过工业网关、OPC UA和Modbus采集，设备异常10秒内预警，质量检测每天导出CSV。'+t,r,{},'workflow',false))
 assert.equal(route(r).flows[0].mode,'edge')
 assert.notEqual(discovery(r).next.key,'workflow')
})

test('制造业同轮记录知识库和设备用量、厂内限制及两个验收目标',()=>{
 const r={aiNeeds:['企业内部 AI 知识库','设备数据智能分析']}
 const patch=refine('原始生产数据必须留厂。每月知识库查询3000次，设备分析12000次。目标是查找时间降到2分钟，预警误报率低于5%。',r,{})
 assert.match(patch.boundary,/必须留厂/)
 assert.equal(patch.dataSecurity,'high')
 assert.match(patch.goal,/2分钟.*5%/)
 assert.equal(discovery({...r,...patch}).list.find(x=>x.key==='workload').known,true)
})
