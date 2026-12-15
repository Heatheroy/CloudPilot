// 示意价格目录 —— 所有单价均为 Demo 假设值，非任何云厂商实时官方报价。
// 每一条都可追溯到 engine.js 中的确定性计算规则。

export const PRICE_BASIS = {
  currency: 'CNY',
  note: '以下单价为 CloudPilot Demo 内置的估算假设（示意价格），用于演示计算逻辑，不代表阿里云、腾讯云或任何厂商的实时官方报价、折扣或账单。实际费用请以厂商官网报价与账单为准。',
  updated: '2026-12',
}

// 各云厂商的示意单价（元 / 月 或 元 / 单位）
export const VENDOR_PRICES = {
  aliyun: {
    key: 'aliyun',
    name: '阿里云',
    short: 'Aliyun',
    color: '#ff6a00',
    computePerInstance: { economy: 96, balanced: 168, growth: 258 }, // 2c4g / 4c8g / 8c16g 示意月价
    dbBase: { economy: 180, balanced: 320, growth: 560 },
    storagePerGB: 0.12,
    cdnPerGB: 0.21,
    aiPer1kTokens: 0.008,
    wafBase: 120,
    gwBase: 60,
    lbBase: 75,
    redisBase: 90,
    vectorBase: 150,
    asrPerMinute: 0.02,
  },
  tencent: {
    key: 'tencent',
    name: '腾讯云',
    short: 'Tencent Cloud',
    color: '#0052d9',
    computePerInstance: { economy: 92, balanced: 162, growth: 248 },
    dbBase: { economy: 175, balanced: 310, growth: 545 },
    storagePerGB: 0.115,
    cdnPerGB: 0.2,
    aiPer1kTokens: 0.0075,
    wafBase: 115,
    gwBase: 58,
    lbBase: 72,
    redisBase: 88,
    vectorBase: 145,
    asrPerMinute: 0.019,
  },
}

export const VENDORS = [
  {
    key: 'aliyun',
    name: '阿里云',
    short: 'Aliyun',
    logo: 'aliyun',
    color: '#ff6a00',
    status: 'available',
    summary: '生态完整、AI 产品矩阵丰富，适合电商与通用业务快速起步。',
  },
  {
    key: 'tencent',
    name: '腾讯云',
    short: 'Tencent Cloud',
    logo: 'tencent',
    color: '#0052d9',
    status: 'available',
    summary: '网络与音视频能力突出，社交/内容场景及微信生态衔接顺畅。',
  },
  {
    key: 'huawei',
    name: '华为云',
    short: 'Huawei Cloud',
    logo: 'huawei',
    color: '#c7000b',
    status: 'planned',
    summary: '政企与合规场景优势明显，后续版本计划支持。',
  },
  {
    key: 'aws',
    name: 'AWS',
    short: 'Amazon Web Services',
    logo: 'aws',
    color: '#ff9900',
    status: 'planned',
    summary: '全球化能力成熟，后续版本计划支持。',
  },
  {
    key: 'azure',
    name: 'Microsoft Azure',
    short: 'Azure',
    logo: 'azure',
    color: '#0078d4',
    status: 'planned',
    summary: '企业 Microsoft 生态整合度高，后续版本计划支持。',
  },
  {
    key: 'gcp',
    name: 'Google Cloud',
    short: 'Google Cloud',
    logo: 'gcp',
    color: '#4285f4',
    status: 'planned',
    summary: '数据与 AI 平台能力强，后续版本计划支持。',
  },
]

export const AI_CAPABILITY_LIBRARY = {
  'AI 智能客服': { id: 'chatbot', label: 'AI 智能客服', unit: '对话', perUserMonthly: 0.6, tokensPerCall: 1600, icon: 'Bot' },
  'AI 选品': {id:'sourcing',label:'AI 选品',unit:'候选商品分析',perUserMonthly:0.1,tokensPerCall:3200,icon:'ShoppingBag'},
  '广告投放优化': {id:'ads',label:'广告投放优化',unit:'投放分析',perUserMonthly:0.04,tokensPerCall:2500,icon:'ChartColumn'},
  '商品个性化推荐': { id: 'recommend', label: '商品推荐', unit: '推荐请求', perUserMonthly: 2.2, tokensPerCall: 320, icon: 'Sparkles' },
  '企业内部 AI 知识库': { id: 'knowledge', label: '企业知识库', unit: '问答', perUserMonthly: 4, tokensPerCall: 2200, icon: 'BookOpen' },
  '设备数据智能分析': { id: 'analytics', label: '设备智能分析', unit: '分析任务', perUserMonthly: 0.8, tokensPerCall: 2600, icon: 'ChartNoAxesCombined' },
  '大语言模型问答': { id: 'llm', label: '大模型问答', unit: '问答', perUserMonthly: 5, tokensPerCall: 2000, icon: 'MessageSquareText' },
  '知识库问答': { id: 'rag', label: '知识库问答', unit: '问答', perUserMonthly: 3, tokensPerCall: 1800, icon: 'Database' },
  '语音交互': { id: 'asr', label: '语音交互', unit: '分钟', perUserMonthly: 2, tokensPerCall: 0, icon: 'Mic' },
}

export const LAYERS = [
  { key: 'entry', label: '用户与业务入口', color: '#6366f1', tint: '#eef2ff', desc: '用户访问与业务入口' },
  { key: 'app', label: '应用服务', color: '#0ea5e9', tint: '#e8f7ff', desc: '承载业务逻辑与接口' },
  { key: 'infra', label: '云计算基础设施', color: '#8b5cf6', tint: '#f3edff', desc: '计算、网络与弹性' },
  { key: 'data', label: '数据库及存储', color: '#14b8a6', tint: '#e8fbf7', desc: '结构化数据、缓存与文件' },
  { key: 'ai', label: 'AI 模型服务', color: '#f59e0b', tint: '#fff6e6', desc: '大模型、知识库与语音' },
  { key: 'security', label: '安全与网络服务', color: '#ef4444', tint: '#ffeded', desc: '隔离、防护与审计' },
]
