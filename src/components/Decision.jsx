import React from 'react'
import { ArrowRight, CircleAlert, CircleCheck } from 'lucide-react'
import { decisionSummary, yen } from '../lib/summary.js'
import {targetCheck} from '../lib/journey.js'
import { useApp } from '../store/AppContext.jsx'

export function Decision({report=false}){
  const app=useApp()
  const {cost,effectiveRequirements:req,comparison:c,investment,activeCase,market,pinned,setPage}=app
  const {headline,over,budget,detail,next}=decisionSummary(app)
  const warn=over||cost.partial||!req.budget||(c.ready&&c.full.net<0)
  const metrics=[
    [cost.partial?'已报价小计 / 月':'预计月费',cost.partial&&cost.lines.every(l=>l.missing)?'待询价':yen(cost.monthly)],
    ['月预算',req.budget?yen(req.budget):'未填写'],
    [c.ready&&c.full.net<0?'首年多支出':'首年净节省',c.ready?yen(Math.abs(c.full.net)):'待测算'],
    ['现金回收期',!c.ready?'待测算':!c.full.setup?(investment.migration==null || (c.hasAI&&investment.integration==null)?'未填实施费':'无前期投入'):c.full.payback==null?'无法回本':c.full.payback+' 个月']
  ]
  return <section className={'decision-box '+(over?'over':warn?'limited':'within')}>
    <div className="row-between">
      <div className="verdict">{warn?<CircleAlert size={21}/>:<CircleCheck size={21}/>}<strong>{headline}</strong></div>
      <span className="basis">{activeCase?'示例 · ':''}{cost.assumption.vendor} · {cost.assumption.mode}{!market?' · 旧版单价':pinned?' · 历史报价':''}</span>
    </div>
    <div className="figures">{metrics.map(([name,value])=><div key={name}><span>{name}</span><strong>{value}</strong></div>)}</div>
    <div className="decision-bottom"><div><b>{budget}。</b>{detail}
      {cost.lines.some(l=>l.quote?.example||l.quote?.reference)&&<div>本次含官方计费示例或参考价，预算和回报为情景估算，采购前请复核目标地域的实际报价。</div>}
      {req.budgetScope&&<div>测算口径 · {req.budgetScope}。本次按 {yen(req.budget)} / 月核对。</div>}
      {req.dataSecurity==='high' && <div>原始数据留在企业内网，私有部署需另行询价。</div>}
      {req.goal&&<div>{targetCheck(req.goal,c,investment)}</div>}
      {req.mau>0 && !cost.partial && <div>按 {req.mau.toLocaleString('zh-CN')} 月活分摊，云与 AI 费用{cost.monthly>0 && cost.monthly/req.mau<0.01?'不足 ¥0.01':'约 '+yen(cost.monthly/req.mau)} / 人每月。</div>}
      {activeCase && <div>现有支出与工时含示例假设，请按实际业务量校准。</div>}
      {!req.mau && <div>未填月活，暂按 1,000 人估算。</div>}
    </div>
    {next[0]!=='report' && (report || next[0]!=='investment') && <button className="btn btn-primary no-print" onClick={()=>setPage(next[0],next[2])}>{next[1]} <ArrowRight size={15}/></button>}
    </div>
  </section>
}
