import {amounts as extractAmounts} from './amounts.js'
import { route } from './journey.js'
import {volumes} from './volumes.js'
import { extraKeys } from './extras.js'
import { AI_CAPABILITY_LIBRARY, PRICE_BASIS, VENDOR_PRICES, VENDORS } from './catalog.js'

/* ------------------------------------------------------------------ *
 * 1. 需求解析 / 诊断（本地规则；AI 解析结果由 ai.js 覆盖合并）
 * ------------------------------------------------------------------ */

const INDUSTRY_KEYWORDS = [
  ['零售电商', ['电商', '零售', '商城', '下单', '商品', '大促', '秒杀']],
  ['制造业', ['制造', '工厂', '设备', '生产', 'mes', 'erp', '工艺']],
  ['教育科技', ['教育', '学习', '课程', '学生', '教学', '培训']],
  ['金融科技', ['金融', '支付', '银行', '保险', '借贷']],
  ['医疗健康', ['医疗', '医院', '患者', '健康', '问诊']],
  ['企业服务', ['saas', '企业内部', '办公', '协同', 'crm']],
  ['内容社区', ['内容', '社区', '论坛', '短视频', '直播']],
]

const AI_KEYWORDS = Object.entries(AI_CAPABILITY_LIBRARY).map(([label, meta]) => [label, meta.id])

const SIZE_KEYWORDS = [
  ['初创团队（< 50 人）', ['初创', '创业', '几个']],
  ['中小企业（50-500 人）', ['中小']],
  ['中型企业（500-2000 人）', ['集团', '中型']],
]

export function parseTextLocally(text = '') {
  const lower = String(text).toLowerCase()
  const result = {}

  const industry = INDUSTRY_KEYWORDS.find(([, words]) => words.some((w) => lower.includes(w)))
  if (industry) result.industry = industry[0]

  const needs = AI_KEYWORDS.filter(([, id]) => {
    const words = {
      chatbot: ['客服', '对话', '咨询'],
      sourcing:['选品','选款'],ads:['投流','广告投放','投放优化'],
      recommend: ['商品推荐', '个性化推荐', '推荐系统', '个性化商品', '商品个性化推荐'],
      knowledge: ['知识库', '文档问答', '内部知识'],
      analytics: ['设备数据', '设备分析', '设备故障预测', '预测性维护', '产线分析'],
      llm: ['大模型', 'llm', 'gpt', '答疑'],
      rag: ['知识库问答', 'rag', '检索增强'],
      asr: ['语音', '口语', 'asr', '录音转写'],
    }[id] || []
    return words.some((w) => lower.includes(w))
  }).map(([label]) => label)
  if (needs.length) result.aiNeeds = needs.filter(n => !(n === '企业内部 AI 知识库' && needs.includes('知识库问答')))
  if (/不需要\s*ai|暂不(上|用)\s*ai|只上云/.test(lower)) result.aiNeeds = []

  const size = SIZE_KEYWORDS.find(([, words]) => words.some((w) => lower.includes(w)))
  if (size) result.companySize = size[0]

  // 支持「10万月活」「月活用户 10 万」「100000 mau」等写法
  const mauMatch = lower.match(/(月活|mau)(?:跃)?(?:用户)?[数约为有是达近：: ]*([\d,.]+)\s*(万|千)?/)
    || lower.match(/([\d,.]+)\s*(万|千)?\s*(月活|mau)/)
    || lower.match(/([\d,.]+)\s*(万|千)?\s*(?:名|个)?用户/)
    || lower.match(/(用户)[数约为有是达近：: ]*([\d,.]+)\s*(万|千)?/)
  if (mauMatch) {
    const numGroup = mauMatch[1] && /\d/.test(mauMatch[1]) ? mauMatch[1] : mauMatch[2]
    const unitGroup = mauMatch[1] && /\d/.test(mauMatch[1]) ? mauMatch[2] : mauMatch[3]
    let n = parseFloat(String(numGroup).replace(/,/g, ''))
    if (unitGroup === '万') n *= 10000
    if (unitGroup === '千') n *= 1000
    if (Number.isFinite(n) && n > 0) result.mau = Math.round(n)
  }

  const employeeMatch = lower.match(/([\d,.]+)\s*(人|名员工|员工)/)
  if (employeeMatch && !/月活|用户/.test(lower.slice(Math.max(0, employeeMatch.index - 6), employeeMatch.index))) {
    const n = parseFloat(employeeMatch[1].replace(/,/g, ''))
    if (Number.isFinite(n) && n > 0 && n <= 100000) result.companySize = Math.round(n) + ' 人'
  }

  const {monthly,pending}=extractAmounts(text)
  if(monthly||pending)result.budget=monthly||pending

  const peakMatch = lower.match(/(\d+(?:\.\d+)?)\s*倍/)
  if (peakMatch && /峰值|流量|高峰/.test(text)) result.peakFactor = Math.min(10, Math.max(1, parseFloat(peakMatch[1])))

  if (/数据不出|私有化|内网|隐私|合规|等保|数据安全|安全要求高|本地部署/.test(lower)) result.dataSecurity = 'high'
  if (/从零|没有技术|没有运维|技术力量薄弱|非技术/.test(lower)) result.techBase = '从零开始，技术团队薄弱'
  const system = text.split(/[，。；]/).find(part=>/shopify|woocommerce|单体应用|ERP|MES|CRM|自研系统|自建站|excel/i.test(part))
  if (system) result.techBase = system.slice(0,300)
  if (/增长|扩展|未来|半年|明年/.test(lower)) result.growth = '存在明确的中期扩展计划'

  if (industry || needs.length || lower.includes('场景')) result.scenario = text.slice(0, 160)
  result.description = text
  return result
}

export function diagnose(req) {
  const constraints = []
  const missing = []

  if (req.peakFactor >= 3) constraints.push({ level: 'high', text: `流量峰值约为日常 ${req.peakFactor} 倍，需具备弹性伸缩与缓存能力` })
  if (req.dataSecurity === 'high') constraints.push({ level: 'high', text: '数据安全与隐私要求高，需网络隔离、访问控制与审计' })
  if (/薄弱|从零|非技术/.test(req.techBase || '')) constraints.push({ level: 'medium', text: '缺乏专业技术团队，方案需优先选择托管服务、降低运维复杂度' })
  if (req.aiNeeds?.length >= 2) constraints.push({ level: 'medium', text: `涉及 ${req.aiNeeds.length} 类 AI 能力，需分别核实数据权限、业务量与验收指标` })
  if (req.budget && req.budget < 8000 && req.mau > 50000) constraints.push({ level: 'medium', text: '预算相对业务规模偏紧，需优先采用经济型方案与按量付费' })

  if (req.mau >= 100000) constraints.push({ level: 'medium', text: '用户规模较大，需按实测并发、数据量与流量校准成本' })
  if (req.growth) constraints.push({ level: 'low', text: '存在中期增长计划，架构需保留水平扩展空间' })

  const checks = [
    ['industry', '所属行业'],
    ['scenario', '业务场景'],
    ['companySize', '企业规模'],
    ['mau', '用户规模'],
    ['techBase', '当前技术基础'],
    ['aiNeeds', 'AI 能力需求'],
    ['budget', '月度预算'],
    ['growth', '未来规划'],
  ]
  checks.forEach(([key, label]) => {
    const v = req[key]
    if (v === 0 || v === '' || v == null || (Array.isArray(v) && v.length === 0)) missing.push({ key, label })
  })

  const filled = checks.length - missing.length
  const completeness = Math.round((filled / checks.length) * 100)

  const summaryParts = []
  if (req.industry) summaryParts.push(req.industry)
  if (!req.scenario && req.description) summaryParts.push(req.description.slice(0,160))
  if (req.scenario) summaryParts.push(req.scenario)
  if (req.companySize) summaryParts.push(req.companySize)
  if (req.mau) summaryParts.push(`月活 ${req.mau.toLocaleString('zh-CN')} 人，峰值 ${req.peakFactor} 倍`)
  if (req.techBase) summaryParts.push(req.techBase)
  if (req.growth) summaryParts.push(req.growth)
  if (req.aiNeeds?.length) summaryParts.push(`需要 ${req.aiNeeds.join('、')}`)
  if (req.budget) summaryParts.push(`月预算约 ¥${req.budget.toLocaleString('zh-CN')}`)

  return {
    constraints,
    missing,
    completeness,
    summary: summaryParts.join('；') || '尚未填写业务需求，请描述您的业务场景。',
    complexity: req.mau >= 100000 || req.aiNeeds?.length >= 3 ? '较高' : req.mau >= 10000 || req.aiNeeds?.length >= 2 ? '中等' : '较低',
  }
}

/* ------------------------------------------------------------------ *
 * 2. 服务推荐
 * ------------------------------------------------------------------ */

const MODE_META = {
  economy: { label: '经济型', size: '2c4g', ha: false, dbFactor: 1, cache: false, waf: false, vector: false, desc: '优先控制成本，使用基础规格与按量付费' },
  balanced: { label: '均衡型', size: '4c8g', ha: true, dbFactor: 1.5, cache: true, waf: true, vector: true, desc: '成本与性能平衡，具备高可用与基础安全' },
  growth: { label: '成长型', size: '8c16g', ha: true, dbFactor: 2.2, cache: true, waf: true, vector: true, desc: '预留扩展空间，面向未来增长与更高可用' },
}

export function getModeMeta(mode) {
  return MODE_META[mode] || MODE_META.balanced
}

function vendorNames(vendor) {
  if (!['aliyun','tencent'].includes(vendor)) return {
    compute:'应用算力',db:'托管数据库',storage:'对象存储',cdn:'CDN',lb:'负载均衡',gw:'API 网关',
    redis:'缓存',vector:'向量检索',waf:'Web 应用防火墙',asr:'语音识别',llm:'模型 API',
  }
  return vendor === 'aliyun'
    ? { compute: '云服务器 ECS', db: '云数据库 RDS MySQL', storage: '对象存储 OSS', cdn: 'CDN', lb: '负载均衡 SLB', gw: 'API 网关', redis: '云数据库 Redis', vector: '向量检索服务', waf: 'Web 应用防火墙', asr: '语音识别', llm: '百炼大模型平台' }
    : { compute: '云服务器 CVM', db: '云数据库 MySQL', storage: '对象存储 COS', cdn: '内容分发网络 CDN', lb: '负载均衡 CLB', gw: 'API 网关', redis: '云数据库 Redis', vector: '向量数据库', waf: 'Web 应用防火墙', asr: '语音识别 ASR', llm: '混元大模型 / TI 平台' }
}

export function recommendServices(req, mode = 'balanced', vendor = 'aliyun') {
  const meta = getModeMeta(mode)
  const n = vendorNames(vendor)
  const aiNeeds = req.aiNeeds || []
  const hasAI = aiNeeds.length > 0
  const blueprint=route({...req,aiNeeds})
  const {design}=blueprint
  const needRag = aiNeeds.some((a) => /知识库|rag/i.test(a))
  const needAsr = aiNeeds.some((a) => /语音|asr/i.test(a))
  const needAnalytics = aiNeeds.some((a) => /分析|设备/i.test(a))
  const peak = req.peakFactor >= 3 || req.mau >= 100000
  const services = []

  const add = (s) => services.push(s)

  add({
    id: 'entry-web', layer: 'entry', name: req.industry === '制造业' ? '企业内部门户' : 'Web / 移动端入口',
    why: '用户与业务的统一访问入口，承载页面、登录与表单交互。',
    solves: '让客户或员工能够稳定访问服务，是业务上线的第一步。',
    alternative: '初期可使用静态站点 + 表单工具验证需求，成本几乎为零，但交互能力有限。',
    phase: 'now', mandatory: true, icon: 'AppWindow',
  })

  add({
    id: 'gateway', layer: 'entry', name: n.gw,
    why: '统一收敛 API 入口，做鉴权、限流与路由，避免每个服务单独暴露。',
    solves: '防止接口被滥用，降低多个系统调用的管理成本。',
    alternative: '早期可用 Nginx 反向代理替代，成本更低但缺少托管鉴权与监控。',
    phase: 'now', mandatory: true, icon: 'Network',
  })

  add({
    id: 'compute', layer: 'app', name: `${n.compute}（${meta.size}）`,
    why: `承载业务逻辑与接口服务，按 ${meta.size} 规格与估算并发配置实例，采购前需压测。`,
    solves: '保证下单、查询、问答等核心业务流程稳定运行。',
    alternative: '可改用 Serverless / 函数计算按调用付费，适合流量波动极大且容忍冷启动的场景。',
    phase: 'now', mandatory: true, icon: 'Server',
  })

  // These are steps implemented by the application, not separately priced cloud products.
  const step=(id,name,why,solves,alternative)=>add({
    id,name,why,solves,alternative,layer:'app',phase:'now',mandatory:true,icon:'Waypoints',
  })
  if(design.files)step('import-job','批量导入任务','在现有应用内校验文件字段、去重并记录快照时间。',
    '文件只能反映导出时的状态。导入失败保留上一批并通知负责人。','试点时手工上传脱敏样本并核对总数。')
  if(design.api)step('read-api','只读数据连接','按授权范围查询或增量同步，设置超时和重试上限。',
    '复用原系统数据，不授予模型修改源系统的权限。','时效允许时使用定期导出的文件。')
  if(design.review)step('approval','人工复核','把建议和依据交给授权人员，记录确认、驳回和操作结果。',
    '将生成建议与实际执行分开，未通过审批不写回。','沿用现有工单系统审批。')

  if (peak) {
    add({
      id: 'autoscale', layer: 'infra', name: '弹性伸缩组',
      why: `业务存在约 ${req.peakFactor || 3} 倍流量峰值，需要按 CPU / QPS 自动扩缩容。`,
      solves: '避免大促或活动期间宕机，同时低谷期自动缩容节省费用。',
      alternative: '人工定时扩容，成本可控但响应滞后、容易在突发流量下失败。',
      phase: 'now', mandatory: true, icon: 'Expand',
    })
  }

  add({
    id: 'lb', layer: 'infra', name: n.lb,
    why: meta.ha ? '将流量分发到多个实例，配合高可用架构消除单点故障。' : '将访问流量分发到应用实例，为后续横向扩展留出入口。',
    solves: '提升可用性，单台实例故障时业务不中断。',
    alternative: '单实例阶段可暂不接入，节省基础费用，但存在单点风险。',
    phase: meta.ha ? 'now' : 'later', mandatory: meta.ha, icon: 'Waypoints',
  })

  add({
    id: 'db', layer: 'data', name: n.db,
    why: `存储订单、用户、内容等核心结构化数据，按业务规模选择 ${meta.label}规格。`,
    solves: '保证数据可靠持久化与事务一致性，避免本地文件丢失。',
    alternative: '初期可用轻量数据库或 SQLite，成本更低但不适合并发写入和多实例部署。',
    phase: 'now', mandatory: true, icon: 'Database',
  })

  if (meta.cache && ((req.mau || 1000) >= 10000 || hasAI)) {
    add({
      id: 'redis', layer: 'data', name: n.redis,
      why: '缓存热点数据、会话与 AI 对话上下文，降低数据库压力。',
      solves: '显著提升高并发读取速度，减少数据库费用。',
      alternative: '应用内本地缓存，零额外费用，但多实例间不一致且重启丢失。',
      phase: 'now', mandatory: false, icon: 'Layers3',
    })
  }

  add({
    id: 'storage', layer: 'data', name: n.storage,
    why: '存放图片、文档、附件与备份等非结构化数据，按实际用量计费。',
    solves: '避免把大文件塞进数据库导致成本与性能恶化。',
    alternative: '自建文件服务器，初期更便宜但需自行维护容量、备份与防盗链。',
    phase: 'now', mandatory: true, icon: 'HardDrive',
  })

  if (needRag && meta.vector) {
    add({
      id: 'vector', layer: 'data', name: n.vector,
      why: '存储知识库文档的向量索引，支撑基于企业自有资料的检索增强问答。',
      solves: '让 AI 回答基于你的真实资料，减少幻觉并保护内部知识。',
      alternative: '使用数据库全文检索 + 简单切片，成本更低但语义理解与准确率明显下降。',
      phase: 'now', mandatory: true, icon: 'ScanSearch',
    })
  } else if (needRag) {
    add({
      id: 'vector', layer: 'data', name: '轻量向量检索（数据库内置）',
      why: '经济型阶段使用数据库内置向量能力承载小规模知识库。',
      solves: '以更低成本验证知识库问答效果。',
      alternative: '独立向量数据库，检索性能更好但费用更高。',
      phase: 'now', mandatory: true, icon: 'ScanSearch',
    })
  }

  if (req.dataSecurity === 'high' || (meta.waf && req.industry === '零售电商')) {
    add({
      id: 'waf', layer: 'security', name: n.waf,
      why: req.dataSecurity === 'high' ? '高安全要求下需防护 Web 攻击与数据泄露风险。' : '面向公网的服务需拦截常见 Web 攻击与恶意流量。',
      solves: '降低被攻击、数据被窃取的概率，满足基本合规要求。',
      alternative: '应用自行实现简单过滤，成本为零但防护能力有限。',
      phase: 'now', mandatory: true, icon: 'ShieldCheck',
    })
  }

  add({
    id: 'vpc', layer: 'security', name: '私有网络 VPC + 访问控制',
    why: req.dataSecurity === 'high' ? '通过私有网络隔离核心数据与设备，配合最小权限访问。' : '隔离不同环境与服务，避免资源直接暴露在公网。',
    solves: '建立基础安全边界，是高安全要求的必要前提。',
    alternative: '所有服务使用公网地址，配置简单但风险极高，不推荐。',
    phase: 'now', mandatory: true, icon: 'LockKeyhole',
  })

  if (req.dataSecurity === 'high' && mode !== 'economy') {
    add({
      id: 'audit', layer: 'security', name: '日志审计与备份策略',
      why: '满足内部合规与追溯要求，记录访问与变更行为。',
      solves: '出现问题时可追溯定位，并保障数据可恢复。',
      alternative: '仅保留应用本地日志，费用低但难以满足审计要求。',
      phase: 'later', mandatory: false, icon: 'ClipboardCheck',
    })
  }

  if (aiNeeds.some(n => n !== '语音交互')) {
    add({
      id: 'ai-model', layer: 'ai', name: n.llm,
      why: `承载 ${aiNeeds.join('、')}，使用托管模型服务按 Token 计费，无需自建 GPU 集群。`,
      solves: blueprint.validation,
      alternative: '自建开源模型 + GPU 服务器，长期可降本但初期投入与运维门槛很高。',
      phase: 'now', mandatory: true, icon: 'BrainCircuit',
    })
  }

  if (needAsr) {
    add({
      id: 'asr', layer: 'ai', name: n.asr,
      why: '将语音转为文字并驱动对话，适合口语练习与语音问答场景。',
      solves: '提供自然语言交互入口，提升学习体验。',
      alternative: '浏览器端语音识别，零费用但准确率与设备兼容性较差。',
      phase: 'now', mandatory: false, icon: 'Mic',
    })
  }

  if (needAnalytics) {
    add({
      id: 'analytics', layer: 'ai', name: '数据分析与可视化',
      why: '对设备时序数据做聚合、异常检测与趋势分析。',
      solves: '把原始数据变成可执行的运维与生产决策。',
      alternative: '人工导出报表分析，无额外费用但时效性差、难以发现异常。',
      phase: 'later', mandatory: false, icon: 'ChartNoAxesCombined',
    })
  }

  add({
    id: 'cdn', layer: 'infra', name: n.cdn, phase: 'now', mandatory: false, icon: 'Globe',
    why: '就近分发公开的图片和静态文件，按下行流量估算。',
    solves: '减少源站流量压力。仅限可公开分发的资源。',
    alternative: '内部系统可直接通过内网访问，并将 CDN 用量设为零。',
  })
  if (req.dataSecurity === 'high') {
    for (const service of services) {
      if (['ai-model','asr','storage','db','vector'].includes(service.id)) {
        service.why = '只使用已批准的脱敏数据试点，敏感原件留在内网。' + service.why
      }
    }
  }
  return services
}

/* ------------------------------------------------------------------ *
 * 3. 成本估算（确定性规则）
 * ------------------------------------------------------------------ */

export function calculateCost(req, mode = 'balanced', vendorKey = 'aliyun', overrides = {}, prices = VENDOR_PRICES) {
  const p = prices[vendorKey]
  const meta = getModeMeta(mode)
  const mau = Math.max(1, Number(overrides.mau || req.mau || 1000))
  const peak = Math.max(1, Number(req.peakFactor || 2))
  const trafficFactor = Number(overrides.trafficFactor ?? 1)
  const aiFactor = Number(overrides.aiFactor ?? 1)

  // 并发峰值估算：月活 × 1.5% 同时在线 × 峰值倍数
  const peakConcurrent = overrides.concurrent ?? mau * 0.015 * peak
  const capacity = { economy: 150, balanced: 400, growth: 900 }[mode]
  const instanceCount = Math.max(1, Math.ceil(peakConcurrent / capacity) * (meta.ha ? 2 : 1))

  const dbUnits = Math.max(1, Math.ceil(mau / 50000) * meta.dbFactor)
  const storageGB = overrides.storageGB ?? Math.max(20, Math.round(mau * 0.02 + (req.industry === '制造业' ? 120 : 40)))

  const lines = []
  const push = (id, name, layer, qty, unit, unitPrice, formula, icon) => {
    const amount = Math.round(qty * unitPrice * 100) / 100
    lines.push({ id, name, layer, qty, unit, unitPrice, amount, formula, icon })
    return amount
  }

  push('compute', `计算实例 × ${instanceCount}`, 'app', instanceCount, '台', p.computePerInstance[mode], `${overrides.concurrent != null ? '指定并发' : '月活 × 1.5% × 峰值倍数'}，⌈${Number(peakConcurrent.toFixed(3))} ÷ ${capacity}⌉ × ${meta.ha ? '2（高可用）' : '1'}`, 'Server')
  push('db', '托管数据库', 'data', dbUnits, '规格单位', p.dbBase[mode], `⌈${mau} / 50000⌉ × ${meta.dbFactor} 规格系数`, 'Database')
  push('storage', '对象存储', 'data', storageGB, 'GB', p.storagePerGB, overrides.storageGB != null ? '自定义容量' : `用户数据 ${Math.round(mau * 0.02)} GB + 基础资源`, 'HardDrive')
  push('cdn', 'CDN 流量', 'infra', Math.round((overrides.cdnGB ?? mau * 0.12) * trafficFactor), 'GB', p.cdnPerGB, `${overrides.cdnGB != null ? '指定 '+overrides.cdnGB + ' GB' : mau + ' 月活 × 0.12 GB/人'} × ${trafficFactor}`, 'Globe')
  if (meta.ha) push('lb', '负载均衡', 'infra', 1, '个', p.lbBase, '单实例基础费用', 'Waypoints')
  push('gw', 'API 网关', 'entry', 1, '个', p.gwBase, '单实例基础费用', 'Network')

  if (meta.cache && (mau >= 10000 || req.aiNeeds?.length)) push('redis', '缓存服务', 'data', 1, '套', p.redisBase, '均衡/成长型默认启用', 'Layers3')

  const aiNeeds = req.aiNeeds || []
  const jobs=volumes(req.workload)
  aiNeeds.forEach((label) => {
    const metaAI = AI_CAPABILITY_LIBRARY[label]
    if (!metaAI || metaAI.id === 'asr') return
    const baseUsers = req.industry === '制造业' && /知识库|分析/.test(label) ? Math.max(500, req.mau || 500) : mau
    const calls = Math.round((jobs[metaAI.id] ?? baseUsers * metaAI.perUserMonthly) * aiFactor)
    const measured = overrides.usage?.[metaAI.id]
    const kTokens = measured == null ? (calls * metaAI.tokensPerCall) / 1000 : measured * aiFactor
    push(`ai-${metaAI.id}`, measured != null ? metaAI.label : `${metaAI.label} · ${calls.toLocaleString('zh-CN')} ${metaAI.unit}`, 'ai', Number(kTokens.toFixed(3)), '千 Token', p.aiPer1kTokens, measured != null ? `指定 ${measured} 千 Token × ${aiFactor}` : jobs[metaAI.id]!=null ? `${jobs[metaAI.id]} ${metaAI.unit} × ${metaAI.tokensPerCall} Token × ${aiFactor} ÷ 1000` : `${baseUsers} 用户 × ${metaAI.perUserMonthly} 次/月 × ${metaAI.tokensPerCall} Token × ${aiFactor} ÷ 1000`, metaAI.icon)
  })

  if (aiNeeds.some((a) => /语音|asr/i.test(a))) {
    const minutes = Math.round((overrides.usage?.asr ?? jobs.asr ?? mau * 2) * aiFactor)
    push('asr', `语音识别 · ${minutes.toLocaleString('zh-CN')} 分钟`, 'ai', minutes, '分钟', p.asrPerMinute, overrides.usage?.asr != null ? `指定 ${overrides.usage.asr} 分钟 × ${aiFactor}` : jobs.asr!=null ? `指定 ${jobs.asr} 分钟 × ${aiFactor}` : `${mau} 用户 × 2 分钟/月 × ${aiFactor} 调整`, 'Mic')
  }

  if (req.dataSecurity === 'high' || (meta.waf && req.industry === '零售电商')) push('waf', 'Web 应用防火墙', 'security', 1, '套', p.wafBase, '高安全或电商增强配置', 'ShieldCheck')
  if (aiNeeds.some((a) => /知识库|rag/i.test(a)) && meta.vector) push('vector', '向量检索服务', 'data', 1, '套', p.vectorBase, '知识库问答默认启用', 'ScanSearch')

  const byLayer = {}
  lines.forEach((l) => { byLayer[l.layer] = (byLayer[l.layer] || 0) + l.amount })
  const monthly = Math.round(lines.reduce((s, l) => s + l.amount, 0) * 100) / 100
  const yearly = Math.round(monthly * 12 * 100) / 100

  // 优化建议（基于规则）
  const tips = []
  if (byLayer.ai > monthly * 0.3) tips.push({ text: 'AI 调用占比较高：可缓存高频问答、缩短上下文、对简单问题路由到轻量模型。' })
  if (byLayer.data > monthly * 0.3) tips.push({ text: '数据与存储占比较高：设置生命周期策略，将冷数据转储到低频存储。' })
  if (req.peakFactor >= 3) tips.push({ text: '流量峰值明显：开启弹性伸缩 + CDN 缓存，避免按峰值长期预留资源。' })
  if (mode === 'growth') tips.push({ text: '成长型规格有预留余量：业务未达预期时可先降一档规格，按需再升。' })
  if (req.dataSecurity === 'high') tips.push({ text: '高安全配置不可随意削减：可通过按量 WAF 与日志分级留存平衡成本。' })
  if (tips.length === 0) tips.push({ text: '当前方案成本结构较均衡，建议先用按量付费上线，再根据真实监控数据调整规格。' })

  return {
    monthly, yearly, lines, byLayer, tips,
    aiCost: Number((byLayer.ai || 0).toFixed(2)),
    currency: '¥',
    assumption: {
      mode: meta.label,
      vendor: p.name,
      mau, peak, aiFactor, trafficFactor,
      priceNote: PRICE_BASIS.note,
      updated: PRICE_BASIS.updated,
    },
  }
}

/* ------------------------------------------------------------------ *
 * 4. 架构图数据
 * ------------------------------------------------------------------ */

export function buildArchitecture(req, services, vendor = 'aliyun') {
  const ids = new Set(services.map((s) => s.id))
  const nodes = services.map((s, i) => ({
    id: s.id,
    label: s.name,
    layer: s.layer,
    icon: s.icon,
    phase: s.phase,
    col: i % 4,
    row: Math.floor(i / 4),
  }))

  const link = (from, to, label) => {
    if (ids.has(from) && ids.has(to)) return { from, to, label }
    return null
  }
  const edges = [
    link('entry-web', 'gateway', 'HTTPS'),
    link('gateway', 'compute', 'API'),
    ...extraKeys.map(id=>link('compute',id,'配套')),
    link('compute','import-job','校验与去重'),
    link('compute','read-api','授权查询'),
    link('compute','approval','提交建议'),
    link('compute', 'db', '读写'),
    link('compute', 'redis', '缓存'),
    link('compute', 'storage', ids.has('import-job')?'版本快照':'文件'),
    link('compute', 'ai-model', ids.has('approval')?'生成草稿':'调用'),
    link('ai-model', 'vector', '检索'),
    link('compute', 'asr', '语音'),
    link('compute', 'analytics', '分析'),
    link('lb', 'compute', '分发'),
    link('autoscale', 'compute', '扩缩容'),
    link('waf', 'gateway', '防护'),
    link('vpc', 'db', '隔离'),
    link('db', 'audit', '审计'),
    link('entry-web', 'cdn', '加速'),
    link('cdn', 'gateway', '回源'),
  ].filter(Boolean)

  return { nodes, edges }
}

/* ------------------------------------------------------------------ *
 * 5. 厂商对比
 * ------------------------------------------------------------------ */

export function compareVendors(req, mode, overrides, prices) {
  const available = VENDORS.filter((v) => v.status === 'available')
  return available.map((v) => {
    const cost = calculateCost(req, mode, v.key, overrides, prices)
    const isAli = v.key === 'aliyun'
    return {
      ...v,
      monthly: cost.monthly,
      yearly: cost.yearly,
      dimensions: {
        app: cost.byLayer.app || 0,
        network: Number(((cost.byLayer.infra || 0) + (cost.byLayer.entry || 0)).toFixed(2)),
        data: Number((cost.byLayer.data || 0).toFixed(2)),
        ai: cost.aiCost,
        security: cost.byLayer.security || 0,
      },
      strength: isAli ? 'AI 产品矩阵完整，电商与通用业务生态成熟' : '网络与音视频能力强，微信生态衔接顺畅',
      caution: isAli ? '产品种类繁多，新手选型需要一定学习成本' : 'AI 生态相对聚焦，复杂分析场景需组合更多产品',
      recommendation: req.budget ? (cost.monthly <= req.budget ? '预算内' : '超出预算') : '待确认预算',
    }
  })
}

export const DIMENSION_LABELS = {
  app: '计算实例', network: '网络与网关', data: '数据存储与检索', ai: 'AI 调用', security: '安全防护',
}

/* ------------------------------------------------------------------ *
 * 6. 决策报告
 * ------------------------------------------------------------------ */

export function buildReport(req, mode, vendorKey, cost, services, vendors, diagnosis) {
  const now = new Date()
  const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const nowServices = services.filter((s) => s.phase === 'now')
  const laterServices = services.filter((s) => s.phase === 'later')
  const chosen = vendors.find((v) => v.key === vendorKey) || vendors[0]
  const other = vendors.find((v) => v.key !== vendorKey)

  const risks = []
  if (req.peakFactor >= 3) risks.push({ level: '中', title: '峰值流量风险', desc: '活动期间流量可能远超日常，若未做压测与弹性伸缩，存在服务不可用风险。', mitigation: '上线前进行压测，配置弹性伸缩与限流降级策略。' })
  if (req.aiNeeds?.length) risks.push({ level: '中', title: 'AI 输出准确性风险', desc: '大模型可能生成不准确内容，影响用户体验或业务判断。', mitigation: '使用知识库检索增强、设置人工复核与兜底回答。' })
  if (req.dataSecurity === 'high') risks.push({ level: '高', title: '数据安全与合规风险', desc: '内部数据上云需满足合规与访问控制要求。', mitigation: '启用 VPC 隔离、最小权限、日志审计与定期备份。' })
  risks.push({ level: '低', title: '成本超预期风险', desc: 'AI 调用与流量增长可能使账单高于估算。', mitigation: '设置预算告警，按月复核成本明细并优化高成本项。' })
  risks.push({ level: '中', title: '厂商锁定风险', desc: '深度使用单厂商托管服务后迁移成本较高。', mitigation: '核心数据使用标准格式留存，关键接口保持可替换。' })

  const blueprint=route({...req,aiNeeds:req.aiNeeds||[]})
  const {flows,design}=blueprint
  const pilot=flows.some(f=>f.primary)?flows.filter(f=>f.primary):flows
  const later=flows.filter(f=>!pilot.includes(f))
  const roadmap=[
    {phase:'接入验证',title:blueprint.access,items:[
      ...flows.map(f=>f.name+' · '+(f.source||f.input)),
      design.conflict?'当前数据无法满足实时要求，补齐在线读取能力或确认可接受延迟后再上线。':'核对样本完整性与更新频率，约定异常回退方式。',
    ]},
    {phase:'业务试点',title:pilot.map(f=>f.name).join('、'),items:[
      ...pilot.map(f=>f.output+'。对照现状验证'+f.metric+'。'),
      req.goal?'与业务负责人核对目标 · '+req.goal:'先记录现状，和负责人约定通过标准。',
    ]},
    {phase:'验收后扩展',title:later.length?'接入'+later.map(f=>f.name).join('、'):'按实测负载扩容',items:[
      ...later.map(f=>f.name+' · '+f.source+'，验证'+f.metric),
      '核对实际用量和费用，设置预算告警并演练回退。'
    ]},
  ]
  if (design.privateData) roadmap.unshift({ phase:'前置条件',title:'确认数据边界',items:['原始数据留在内网，仅用批准的脱敏样本验证','如禁止外发，暂停公网模型接入，另询私有部署与专线报价'] })
  return {
    date,
    summary: diagnosis.summary,
    constraints: diagnosis.constraints,
    modeLabel: getModeMeta(mode).label,
    vendor: chosen,
    alternativeVendor: other,
    services: nowServices,
    laterServices,
    cost,
    risks,
    roadmap,
    nextSteps: [
      blueprint.guard,
      blueprint.validation,
      '用实测业务量更新账单，再决定是否扩大范围。',
    ],
    disclaimer: PRICE_BASIS.note,
  }
}
