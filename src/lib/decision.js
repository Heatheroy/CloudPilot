import {validateSolution} from './solution.js'
import { topics as journeyTopics } from './journey.js'
import { practices,references } from '../data/practices.js'
import { extraKeys } from './extras.js'
import { clouds, fields, defaults, evaluateMarket, manualKey } from './market.js'
import seed from '../data/quotes.json' with { type:'json' }
import { emptyRequirements } from '../data/demoCases.js'
import { VENDOR_PRICES, PRICE_BASIS, AI_CAPABILITY_LIBRARY } from './catalog.js'
import { getModeMeta, diagnose, calculateCost, compareVendors, recommendServices, buildArchitecture, buildReport } from './engine.js'
import { compareInvestment, moduleKeys, money } from './investment.js'

export const defaultOverrides = { mau: null, budget: null, trafficFactor: 1, aiFactor: 1, storageGB: null, concurrent:null, requests:null, cdnGB:null, usage:{} }
export const modes = ['economy','balanced','growth']
export const numericBounds = { mau: [0,10000000], budget: [0,100000000], peakFactor: [1,100] }
export function check(condition, message = '请检查输入参数') {
  if (!condition) throw Object.assign(new Error(message), { status: 400 })
}
const object = v => v && typeof v === 'object' && !Array.isArray(v)
function number(v, min = 0, max = 1e8) {
  check(Number.isFinite(v) && v >= min && v <= max, `请输入 ${min} 到 ${max} 之间的数字`)
  return v
}
function string(v, limit = 300) {
  check(typeof v === 'string' && v.length <= limit, `文本最多 ${limit} 字`)
  return v.trim()
}

export function validatePrices(raw) {
  check(object(raw), '价格目录格式错误')
  const prices = structuredClone(VENDOR_PRICES)
  for (const [vendor, fields] of Object.entries(prices)) {
    const source = raw[vendor]
    check(object(source), '价格目录缺少厂商')
    for (const [key, value] of Object.entries(fields)) {
      if (typeof value === 'number') fields[key] = number(source[key], 0, 10000)
      if (object(value)) for (const m of modes) value[m] = number(source[key]?.[m], 0, 1e6)
    }
  }
  return prices
}

export function extractedFields(input) {
  const fields = {}
  for (const [key, value] of Object.entries(input || {})) {
    if (!Object.hasOwn(emptyRequirements, key) || key === 'description') continue
    if (key === 'aiNeeds') {
      if (Array.isArray(value)) fields[key] = [...new Set(value.filter(n => typeof n === 'string' && Object.hasOwn(AI_CAPABILITY_LIBRARY, n)))]
    } else if (key === 'dataSecurity') {
      if (value === 'high' || value === 'standard') fields[key] = value
    } else if (numericBounds[key]) {
      const n = Number(value)
      if (Number.isFinite(n) && n > 0 && n <= numericBounds[key][1]) fields[key] = key === 'peakFactor' ? Math.max(1,n) : Math.round(n)
    } else if (typeof value === 'string' && !/^(未知|未提及|未提供|不详|无|未说明|暂无)$/.test(value.trim())) {
      fields[key] = value.trim().slice(0,300)
    }
  }
  return fields
}

export function validatePlan(raw, catalog = VENDOR_PRICES) {
  check(object(raw) && object(raw.requirements), '请提供企业需求')
  // Older saved interviews could skip the retired priority question.
  const skipped=Array.isArray(raw.skipped)?raw.skipped.filter(k=>k!=='priority'):raw.skipped??[]
  check(Array.isArray(skipped)&&skipped.length<=journeyTopics.length&&skipped.every(k=>journeyTopics.includes(k)&&k!=='scenario'))
  const ids=raw.citations??[]
  check(Array.isArray(ids)&&ids.length<=3&&ids.every(id=>practices.some(item=>item.id===id)),'案例引用无效')
  const shortlist=raw.shortlist??[]
  check(Array.isArray(shortlist)&&shortlist.length<=Object.keys(clouds).length&&shortlist.every(k=>typeof k==='string'&&Object.hasOwn(clouds,k))&&new Set(shortlist).size===shortlist.length&&(!shortlist.length||shortlist.includes(raw.vendor??'aliyun')),'请在对比清单中选择主厂商')
  const { mode = 'balanced', vendor = 'aliyun', overrides = {}, investment = {} } = raw
  check(modes.includes(mode) && typeof vendor === 'string' && Object.hasOwn(raw.market ? clouds : VENDOR_PRICES, vendor), '未知方案或厂商')
  check(raw.design==null||raw.market,'动态方案需要报价目录')
  const requirements = { ...emptyRequirements }
  for (const [k, v] of Object.entries(raw.requirements)) {
    if (!Object.hasOwn(requirements, k)) continue
    if (k === 'aiNeeds') {
      check(Array.isArray(v) && v.length <= Object.keys(AI_CAPABILITY_LIBRARY).length && v.every(n => typeof n === 'string' && Object.hasOwn(AI_CAPABILITY_LIBRARY, n)), 'AI 能力无效')
      requirements[k] = [...new Set(v)]
    } else if (numericBounds[k]) requirements[k] = number(v, ...numericBounds[k])
    else requirements[k] = string(v, k === 'description' ? 3000 : 300)
  }
  check(['standard','high'].includes(requirements.dataSecurity))
  check(object(overrides) && object(investment))
  const params = { ...defaultOverrides }
  for (const [k, bounds] of Object.entries({ ...numericBounds, storageGB:[0,1e8], concurrent:[1,1e7], requests:[0,1e12], cdnGB:[0,1e8], aiFactor:[0.2,4], trafficFactor:[0,3] })) {
    if (Object.hasOwn(params,k) && overrides[k] != null) params[k] = number(overrides[k], ...bounds)
  }
  params.usage = {}
  if(overrides.compressedGB!=null)params.compressedGB=number(overrides.compressedGB,0.000001,1e8)
  if(overrides.extras!=null){
    check(object(overrides.extras))
    params.extras={}
    for(const k of Object.keys(overrides.extras)){
      check(extraKeys.includes(k),'未知附加服务')
      const qty=number(overrides.extras[k])
      if(['zones','sms'].includes(k))check(Number.isInteger(qty),'域名与短信包数量必须为整数')
      if(qty>0)params.extras[k]=qty
    }
  }
  for (const {id} of Object.values(AI_CAPABILITY_LIBRARY)) {
    const actual = overrides.usage?.[id]
    if (actual != null) params.usage[id] = number(actual)
  }
  const inputs = { rows: {} }
  for (const key of ['migration','integration','hourly']) if (investment[key] != null) inputs[key] = number(investment[key])
  if (investment.basis!=null) {
    check(['modules','total'].includes(investment.basis))
    inputs.basis=investment.basis
  }
  for (const key of ['total',...moduleKeys]) {
    const row = key==='total'?investment.total:investment.rows?.[key]
    if (!row) continue
    check(object(row))
    const record = { current: string(row.current ?? '', 150) }
    for (const field of ['before','hours','cloudHours','targetHours','residual','retained']) {
      if (row[field] != null) record[field] = number(row[field])
    }
    if (key==='total') inputs.total=record
    else inputs.rows[key] = record
  }
  const design=raw.design==null?null:validateSolution(raw.design,requirements)
  let market
  if (raw.market) {
    check(object(raw.market))
    const {version='bundled',model=defaults.model,inputPct=80,manual={}}=raw.market
    check(object(manual))
    market={version:string(version,80),model:string(model,120),inputPct:number(inputPct,0,100),manual:{}}
    const validFields=fields.concat(design?.nodes.filter(n=>n.host||n.kind==='quote').map(n=>'custom-'+n.id)||[])
    for (const key of Object.keys(clouds)) for (const tier of modes) for (const field of validFields) {
      const id=manualKey(key,tier,field)
      if (manual[id]!=null) market.manual[id]=number(manual[id])
    }
  }
  return {
    ...(design?{design}:{}),
    shortlist:[...shortlist],confirmed:raw.confirmed===true,skipped:[...new Set(skipped)],citations:[...new Set(ids)], mode, vendor, requirements, overrides: params, investment: inputs,
    ...(market ? {market} : {prices:validatePrices(raw.prices ?? catalog)}),
    priceNote: string(raw.priceNote ?? '',150),
    activeCase: ['ecommerce','manufacturing','aiedu'].includes(raw.activeCase) ? raw.activeCase : null,
  }
}

export function evaluate(plan,data=seed) {
  const result=calculate(plan,data)
  return {...result,references:references(result.effectiveRequirements,plan.citations)}
}

function calculate(plan,data) {
  if (plan.market) return evaluateMarket(plan,data)
  const { requirements, mode, vendor, overrides, investment, prices, priceNote }=plan
  const req = { ...requirements, mau: overrides.mau ?? requirements.mau, budget: overrides.budget ?? requirements.budget }
  const diagnosis = diagnose(req)
  const services = recommendServices(req, mode, vendor)
  const architecture = buildArchitecture(req, services, vendor)
  const cost = calculateCost(req, mode, vendor, overrides, prices)
  if (priceNote) cost.assumption.priceNote = priceNote + '。单价仅供测算，采购前请向厂商核价。'
  const vendors = compareVendors(req, mode, overrides, prices)
  const byMode = modes.map(key => ({ key, options:key === mode ? vendors : compareVendors(req,key,overrides,prices) }))
  const tiers = byMode.map(({key,options}) => ({key,monthly:options.find(v => v.key === vendor).monthly}))
  const report = buildReport(req, mode, vendor, cost, services, vendors, diagnosis)
  report.disclaimer = cost.assumption.priceNote || PRICE_BASIS.note
  const cloud = calculateCost({ ...req, aiNeeds: [] }, mode, vendor, overrides, prices)
  const comparison = compareInvestment(req, cloud, cost, investment)
  const cheapest = [...tiers].sort((a,b) => a.monthly - b.monthly)[0]
  const gap = money(cost.monthly - req.budget)
  const preferred = req.dataSecurity === 'high' || req.peakFactor >= 3 || req.mau >= 10000 ? 'balanced' : 'economy'
  const candidates = byMode.flatMap(({key,options}) => options.map(v => ({...v,mode:key})))
  const fits = candidates.filter(v => (!req.budget || v.monthly <= req.budget) && (preferred === 'economy' || v.mode !== 'economy'))
  const best = fits.sort((a,b) => a.monthly - b.monthly)[0]
  const proposal = !best ? '预算内没有符合当前可用性目标的方案，先缩小范围再压测。'
    : `${preferred === 'balanced' ? '考虑峰值、规模或数据要求，优先比较高可用配置' : '小规模试点可接受单实例时'}，六种组合中满足筛选条件的最低月费为 ${best.name} · ${getModeMeta(best.mode).label} ¥${best.monthly.toLocaleString('zh-CN')}。采购前需验证容量与服务适配。`

  const advice = [
    !req.mau && '未填月活，暂按 1,000 人估算。',
    req.dataSecurity === 'high' && '仅可用获批的脱敏数据试点。敏感数据保留在内网，专线和私有模型需另行报价。',
    !req.budget ? '请填写月预算，以判断可行性。' : gap > 0
      ? `云账单超出月预算 ¥${gap.toLocaleString('zh-CN')}。` + (cheapest.monthly > req.budget ? '当前厂商三档均超预算，建议缩小试点范围。' : '可对比其他档位，先确认可用性要求。')
      : `云账单在预算内，每月余量 ¥${(-gap).toLocaleString('zh-CN')}。请另核对迁移费和保留支出。`,
    proposal,
    comparison.ready && (comparison.full.net < 0 ? '按当前假设，首年现金投入高于维持现状，建议先验证工时收益。' : '按当前假设，首年现金支出不超过维持现状。'),
  ].filter(Boolean).join('')
  if (req.dataSecurity === 'high' || (req.budget && gap > 0)) report.nextSteps.unshift(advice)
  return { effectiveRequirements: req, diagnosis, services, architecture, cost, vendors, tiers, report, comparison, advice, suggested:best && { mode:best.mode, vendor:best.key } }
}
