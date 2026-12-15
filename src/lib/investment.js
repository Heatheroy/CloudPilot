import { extras } from './extras.js'
import { AI_CAPABILITY_LIBRARY } from './catalog.js'

export const modules = {
  compute: ['应用运行', '单机部署、人工发布', '云主机运行应用，统一发布'],
  network: ['访问与分发', '本地网关、固定带宽', 'API 网关与静态资源分发'],
  db: ['业务数据库', '自建数据库、人工备份', '托管数据库与备份'],
  storage: ['文件与备份', '共享盘与本地硬盘', '对象存储与生命周期管理'],
  security: ['安全防护', '人工巡检与访问控制', '网络隔离与访问控制'],
  chatbot: ['客户服务', '人工接单与查表', '在线工单与人工回复', '自动初答，复杂工单转人工'],
  sourcing: ['选品分析','人工整理市场和毛利数据','统一商品与库存数据','按毛利、需求和库存筛选候选，采购复核'],
  ads: ['广告投放','人工汇总渠道报表','汇总渠道花费与转化','分析回报并给出调价建议，投手审批'],
  recommend: ['商品推荐', '人工整理商品清单', '云端商品库与规则排序', '按用户行为生成推荐并抽检'],
  knowledge: ['企业知识管理', '共享盘人工查阅', '云端文档目录与权限管理', '按权限检索资料并生成摘要'],
  analytics: ['设备分析', '本地日志与人工统计', '汇总设备指标与报表', '辅助识别异常，人工复核'],
  llm: ['问答服务', '人工整理答案', '在线问题池与人工答疑', '模型生成草稿，人工校对'],
  rag: ['知识库问答', '人工检索原始资料', '文档集中管理与搜索', '检索原文并生成带依据的答案'],
  asr: ['语音处理', '人工听录', '录音集中存储与人工转写', '自动转写与人工校订'],
}

export const moduleKeys = Object.keys(modules)
export const money = n => Math.round(n * 100) / 100
const sum = (rows, field) => money(rows.reduce((v, row) => v + row[field], 0))

export function bucket(id) {
  if(id.startsWith('custom-'))return 'compute'
  if(Object.hasOwn(extras,id))return extras[id][2]
  if (id.startsWith('ai-')) return id.slice(3)
  if (['gw','lb','cdn'].includes(id)) return 'network'
  if (['redis','vector'].includes(id)) return 'db'
  if (id === 'waf') return 'security'
  return id
}

// 每条账单只归入一个模块。只上云方案独立计算，以包含缓存等依赖变化。
export function compareInvestment(req, cloud, target, inputs = {}) {
  const aggregate = inputs.basis==='total' || (!inputs.basis && !Object.keys(inputs.rows||{}).length)
  const keys = aggregate ? ['total'] : ['compute','network','db','storage','security', ...req.aiNeeds.map(n => AI_CAPABILITY_LIBRARY[n].id)]
  const hasAI = req.aiNeeds.length > 0
  const rows = keys.map(key => {
    const [name, example, cloudLabel, aiLabel] = aggregate
      ? ['企业合计','自建机房与外包维护','云服务与保留开支','云与 AI 服务及保留开支'] : modules[key]
    const input = (aggregate ? inputs.total : inputs.rows?.[key]) || {}
    const items = bill => aggregate ? bill.lines : bill.lines.filter(l => bucket(l.id) === key)
    const cloudBill = sum(items(cloud), 'amount')
    const targetBill = sum(items(target), 'amount')
    const before = input.before ?? 0
    const hours = input.hours ?? 0
    const cloudHours = input.cloudHours ?? hours
    const targetHours = hasAI ? input.targetHours ?? cloudHours : cloudHours
    const residual = input.residual ?? (!aggregate && aiLabel ? before : 0)
    const retained = hasAI ? input.retained ?? residual : residual
    const after = money(targetBill + retained)
    const implementation = cloudLabel + (key === 'network' && items(cloud).some(l => l.id === 'lb') ? '、负载均衡' : '')
      + (key === 'security' && cloudBill ? '、Web 防火墙' : '')
    const enhancements = items(target).filter(l => !items(cloud).some(c => c.id === l.id)).map(l => l.name)
    const incomplete = [...items(cloud),...items(target)].some(l=>l.missing)
    return {
      key, name, example, current: input.current || '', before, hours, cloudHours, targetHours,
      implementation, target: aiLabel || [implementation, ...enhancements].join('、'),
      cloudBill, targetBill, residual, retained, cloud: money(cloudBill + residual), after,
      saving: incomplete || input.before == null ? null : money(before - after), freed: money(hours - targetHours),
      incomplete,
      ready: input.before != null && input.hours != null && (!aggregate || input.residual != null),
    }
  })
  const setupMissing=inputs.migration==null||(hasAI&&inputs.integration==null)
  const monthlyReady=rows.every(r=>r.ready&&!r.incomplete)
  const ready=monthlyReady&&!setupMissing
  const baseline = sum(rows, 'before')
  const hours = sum(rows, 'hours')
  function stage(monthly, remaining, setup) {
    const saving = monthlyReady ? money(baseline - monthly) : null
    const freed = money(hours - remaining)
    return {
      monthly, remaining, setup, saving, freed,
      timeValue: money(freed * (inputs.hourly || 0)),
      firstYear: !ready ? null : money(monthly * 12 + setup),
      net: ready ? money(saving * 12 - setup) : null,
      payback: ready && saving > 0 ? Math.ceil(setup / saving) : null,
    }
  }
  const only = stage(sum(rows,'cloud'), sum(rows,'cloudHours'), inputs.migration || 0)
  const full = stage(sum(rows,'after'), sum(rows,'targetHours'), money(only.setup + (hasAI ? inputs.integration || 0 : 0)))
  return { rows, ready, monthlyReady, setupMissing, aggregate, hasAI, baseline, hours, only, full }
}

// 仅在主动载入演示案例时填充。自定义项目从空白基线开始。
export function caseInvestment(id) {
  const factor = { ecommerce: 4, manufacturing: 2, aiedu: 1 }[id]
  const rows = {}
  for (const [key, values] of Object.entries({
    compute: [970, 14, 6], network: [490, 6, 3], db: [420, 9, 4], storage: [180, 6, 2],
    security: [120, 5, 4], chatbot: [300, 130, 110, 62], ads:[0,20,16,8],sourcing:[0,20,16,8],recommend: [150, 30, 25, 16],
    knowledge: [200, 90, 70, 35], analytics: [500, 84, 65, 44], llm: [120, 72, 65, 42],
    rag: [80, 38, 32, 18], asr: [150, 28, 24, 8],
  })) {
    const [cash, hours, cloudHours, targetHours = cloudHours] = values
    rows[key] = { current: modules[key][1], before: cash * factor, hours: hours * factor,
      cloudHours: cloudHours * factor, targetHours: targetHours * factor }
  }
  if (id === 'ecommerce') {
    Object.assign(rows.compute,{current:'商城单机部署，大促前临时扩容',before:3800})
    Object.assign(rows.chatbot,{current:'外包客服与自有坐席轮班',before:6200,retained:3600})
    Object.assign(rows.recommend,{current:'运营按周更新热销榜',before:0})
    return {rows,hourly:55,migration:12000,integration:8000}
  }
  if (id === 'manufacturing') {
    Object.assign(rows.compute,{current:'厂内 ERP 和 MES 服务器',before:5400,residual:4200})
    Object.assign(rows.knowledge,{current:'工艺手册由班组长按版本分发',hours:200})
    Object.assign(rows.analytics,{current:'工程师逐线导出设备报表',before:1800,retained:900})
    return {rows,hourly:95,migration:26000,integration:16000}
  }
  Object.assign(rows.asr,{current:'试课录音委托外包听录',before:1000,retained:200})
  Object.assign(rows.rag,{current:'教研人员按课程检索讲义',before:0})
  Object.assign(rows.compute,{current:'试课平台按月租用',before:820})
  return {rows,hourly:75,migration:3000,integration:4500}
}
