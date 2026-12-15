import { money } from './investment.js'

export const yen = n => '¥'+n.toLocaleString('zh-CN',{maximumFractionDigits:2})

export function decisionSummary({cost,comparison,effectiveRequirements:req}) {
  const delta = money((req.budget||0)-cost.monthly)
  const over = req.budget>0 && delta<0
  const missing = cost.missing||[]
  const unfilled=comparison.rows.filter(r=>!r.ready).length
  const gap = over ? (missing.length?'至少超出 ':'超出 ')+yen(-delta) :
    !req.budget?'未填预算': missing.length?'待核价':'剩余 '+yen(delta)
  const budget = !req.budget?'尚未设置月预算': over?gap+' / 月':missing.length?'报价未齐，暂不能确认预算是否足够':'预计每月预算结余 '+yen(delta)
  const detail = missing.length ? '尚缺'+missing.join('、')+'的报价。替代产品仅作参考，未计入回报。' :
    comparison.aggregate && unfilled?'现状数据未齐，暂不预测回本。':
    unfilled?'还有 '+unfilled+' 个模块未填现有成本或工时。补齐后可对比迁移前后的投入。':
    comparison.setupMissing?'一次性费用待确认，暂不计算首年净节省及回收期。':
    comparison.full.net<0?'含实施费，首年预计多支出 '+yen(-comparison.full.net)+'。建议先小范围试点。':
    '含实施费，首年预计节省 '+yen(comparison.full.net)+'。建议用试点数据核对用量和工时。'
  const next=missing.length?['cost','查看替代报价','rates']:
    !req.budget?['cost','填写月预算']:over?['vendors','对比其他厂商',0]:
    unfilled||comparison.setupMissing?['assistant','补充投入与目标']:['report','查看决策报告']
  return {over,gap,budget,detail,next,unfilled,
    headline:over?'当前方案已超预算':missing.length?'报价待补齐':!req.budget?'请先设置月预算':
      comparison.ready && comparison.full.net<0?'预算内，首年支出增加':'预计在月预算内'}
}
