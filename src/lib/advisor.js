// Keep the model's pricing context in sync with the displayed bill. Never send
// contract notes, project IDs, staff costs, credentials or the raw quote catalog.
import { progress } from './workflow.js'
import { money } from './investment.js'

export function advisorSummary({ diagnosis, cost, tokens, selectedModel, vendors, effectiveRequirements }) {
  const modelLines = cost.lines.filter(line => line.id.startsWith('ai-'))
  const pricing = cost.missing ? [
    '本轮平台测算摘要（人民币/月，按估算用量，不含税费及未列项目）',
    cost.assumption.vendor+' '+cost.assumption.mode+(cost.partial?' 已报价小计 ':' 月度估算 ')+cost.monthly,
    effectiveRequirements.budget>0 && '月预算 '+effectiveRequirements.budget,
    cost.partial ? '本方案仅以下所列项待询价，可在「成本模拟器」查看替代报价 '+cost.missing.join('、') : '本方案所列项目均已计价',
    tokens>0 && selectedModel && '已计入 '+selectedModel.provider+' '+selectedModel.sku+' 模型调用费 '+
      money(modelLines.reduce((total,line)=>total+line.amount,0))+' 元，月用量 '+tokens+' Token，勿重复计费',
    '已计入的分项 '+cost.lines.filter(l=>!l.missing).map(l=>l.name+' '+l.amount+(l.manual?'（用户自填）':'')).join('，'),
    '其他厂商同档位参考（缺项小计不可排名）'+vendors.filter(v=>v.name!==cost.assumption.vendor)
      .map(v=>v.name+' '+v.monthly+(v.partial?'(缺'+v.bill.missing.length+'项)':'(所列项已齐)')).join('，'),
  ].filter(Boolean).join('。') : '旧版演示价格，请先切换到公开报价'
  return [pricing,diagnosis.summary,...diagnosis.constraints.map(c=>c.text),
    '核心信息待确认 '+(progress(effectiveRequirements).missing.map(m=>m[1]).join('、')||'无，已齐全')].join('。').slice(0,3000)
}
