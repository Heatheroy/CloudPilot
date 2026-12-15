import test from 'node:test'
import assert from 'node:assert/strict'
import { validatePlan, evaluate, modes, extractedFields } from '../src/lib/decision.js'
import { parseTextLocally } from '../src/lib/engine.js'
import { caseInvestment, money } from '../src/lib/investment.js'
import { demoCases } from '../src/data/demoCases.js'
import { VENDOR_PRICES, AI_CAPABILITY_LIBRARY } from '../src/lib/catalog.js'

test('数字抽取不将业务量当预算，保留小数峰值，过滤未知模型字段', () => {
  const fields = extractedFields(parseTextLocally('我们是100人电商，月活用户1.5万，峰值2.5倍，月预算8千，做知识库问答'))
  assert.equal(fields.mau,15000)
  assert.equal(fields.peakFactor,2.5)
  assert.equal(fields.budget,8000)
  assert.deepEqual(fields.aiNeeds,['知识库问答'])
  assert.equal(parseTextLocally('每月 5000 次咨询').budget,undefined)
  assert.deepEqual(extractedFields({industry:'未提及',aiNeeds:['未知','语音交互'],monthly:1}),{aiNeeds:['语音交互']})
})

for (const item of demoCases) test(item.title + ' 三档双厂商的账单、架构与报告一致', () => {
  for (const vendor of Object.keys(VENDOR_PRICES)) for (const mode of modes) {
    const plan = validatePlan({ requirements:item.requirements, vendor, mode,
      investment:caseInvestment(item.id), overrides:{ mau:4800,budget:100,aiFactor:1.6,trafficFactor:2.2,storageGB:950 } })
    const { cost, vendors, tiers, report, comparison, services, advice } = evaluate(plan)
    assert.equal(cost.monthly,report.vendor.monthly)
    assert.equal(cost.monthly,tiers.find(t => t.key === mode).monthly)
    assert.equal(cost.monthly,vendors.find(v => v.key === vendor).monthly)
    assert.equal(cost.monthly,money(cost.lines.reduce((s,l) => s+l.amount,0)))
    assert.equal(cost.monthly,money(comparison.rows.reduce((s,r) => s+r.targetBill,0)))
    assert.equal(cost.aiCost,money(cost.lines.filter(l => l.layer === 'ai').reduce((s,l) => s+l.amount,0)))
    for (const l of cost.lines) {
      const id = l.id.startsWith('ai-') ? 'ai-model' : l.id === 'gw' ? 'gateway' : l.id
      assert.ok(services.some(s => s.id === id && s.phase === 'now'), id)
    }
    assert.equal(cost.lines.find(l => l.id === 'storage').qty,950)
    assert.match(advice,/超出月预算/)
    assert.ok(comparison.ready)
    assert.equal(comparison.full.net,money(comparison.baseline * 12 - comparison.full.firstYear))
  }
})
test('未录入基线时不作投资结论，纯上云排除 AI 投入', () => {
  const plan = validatePlan({ requirements:{},investment:{integration:900} })
  const r = evaluate(plan)
  assert.equal(r.comparison.ready,false)
  assert.deepEqual(r.comparison.only,r.comparison.full)
  assert.match(r.advice,/未填月活/)
  assert.doesNotMatch(r.advice,/首年/)
  assert.equal(r.diagnosis.completeness,0)
})
test('语音计费，工时价值不当作现金，保留服务开支只计一次', () => {
  const requirements = { mau:1000,aiNeeds:['语音交互'] }
  const plan = validatePlan({requirements, investment:caseInvestment('aiedu')})
  plan.investment.rows.asr = { before:10, hours:100, targetHours:40, residual:8, retained:5 }
  const {comparison:c,cost} = evaluate(plan)
  assert.equal(cost.aiCost,40)
  assert.equal(c.full.monthly,money(cost.monthly+5))
  assert.equal(c.full.saving,money(c.baseline - c.full.monthly))
  assert.equal(c.full.payback,Math.ceil(c.full.setup/c.full.saving))
  plan.investment.hourly *= 2
  assert.equal(evaluate(plan).comparison.full.net,c.full.net)
  plan.investment.rows.compute.retained = 100000
  assert.equal(evaluate(plan).comparison.full.payback,null)
})
test('每个 AI 用量和公共基础设施只归入一个模块', () => {
  const { cost,comparison } = evaluate(validatePlan({ requirements:{aiNeeds:Object.keys(AI_CAPABILITY_LIBRARY)} }))
  assert.equal(cost.monthly,comparison.full.monthly)
  assert.ok(comparison.only.monthly < cost.monthly)
})
test('实际用量覆盖默认推算，系数生效，预算只筛选可用的档位',() => {
  const plan = validatePlan({requirements:{mau:200000,peakFactor:3,aiNeeds:['AI 智能客服','语音交互']},
    overrides:{ concurrent:300, cdnGB:800, trafficFactor:0.5, usage:{chatbot:1200,asr:250},aiFactor:2 }})
  const r = evaluate(plan)
  const qty = id => r.cost.lines.find(l => l.id === id).qty
  assert.equal(qty('compute'),2)
  assert.equal(qty('cdn'),400)
  assert.equal(qty('ai-chatbot'),2400)
  assert.equal(qty('asr'),500)
  assert.notEqual(r.suggested.mode,'economy')
  plan.overrides.budget = 1
  assert.equal(evaluate(plan).suggested,undefined)
})
