import {practices} from '../data/practices.js'

// A case is eligible only if its workload matches. The trial and adaptation
// are our design proposals, never a promise of another company's results.
const patterns=[
 ['jung',/设备|工厂|产线|工业网关/,'不同厂区先统一设备编号、时间戳和单位。文件导入走批处理，不参与实时预警。','回放重复、乱序和断网补传，按工厂核对漏报与重复派单。'],
 ['arneg',/预测性|检修|停机|故障/,'隔离历史回测与在线预警，按设备类型分别校准阈值。','按时间留出测试集，和现行规则对比漏报、误报及提前量。'],
 ['lumeris',/知识库|内部资料|文档检索/,'先校验文档权限再检索，答案带版本和原文链接。无权限或无证据时拒答。','使用两种角色查询同一批资料，检查越权、失效版本和引用正确率。'],
 ['honor',/投流|投放|广告分析/,'用订单和活动标识对齐渠道数据，保留归因窗口与刷新时间。数据未齐只提示，不调价。','对照结算订单和退款重算增量毛利，复查异常消耗误报。'],
 ['wayfair',/选品|供应商|商品目录/,'先去重商品并校验供应商字段，缺进价或库存时转采购复核。','抽检品类属性和到岸毛利，用缺字段商品验证拦截。'],
 ['doordash',/工单|客服|售后/,'按意图分流工单，重复咨询使用已审核答案，争议单和退款转人工。','回放真实脱敏工单，分别统计错误自动回复率和一次解决率。'],
 ['goodme',/大促|秒杀|抢购/,'订单主链路与异步任务分开，以业务单号防止重试导致重复处理。','用峰值流量回放重试和积压，核对成功订单数及重复扣减。'],
 ['central',/推荐|同款|识图/,'把商品检索与可售状态校验分开，返回前过滤下架和缺货商品。','抽样检查前五项命中率和不可售商品比例。'],
 ['ksn',/口语|语音|听说/,'分开记录转写、生成和播报延迟，弱网降级为文字。','按噪声环境抽查转写错误和首句响应时间。'],
 ['jzx',/教学|教育|课程|答疑/,'先定位知识点，再分步提示，低置信内容交教研复核。','用教研审定题集盲测答复，记录错误引导和独立解题率。'],
 ['morgan',/金融|合规|审计/,'按业务风险分别建立验证集，高风险摘要保留原文与审核记录。','抽查事实与关键事项遗漏，记录审核人修正。'],
 ['siemens',/多厂|三厂|厂区|生产线/,'现场接入与跨厂汇总分层，只汇总已批准字段。','对照原始台账核对分厂数据完整性与同步时差。']
]
export function designPatterns(req,selected=[]){
  const text=[req.industry,req.scenario,...req.aiNeeds,req.workflow,req.dataAccess,req.goal,req.boundary].join(' ')
  return patterns.filter(([,match])=>match.test(text))
    .sort(([a],[b])=>Number(selected.includes(b))-Number(selected.includes(a)))
    .slice(0,3).map(([id,,method,check])=>{
      const {company,url,summary}=practices.find(x=>x.id===id)
      return {id,company,url,summary,method,check}
    })
}
