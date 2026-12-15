import React, { useState, useEffect } from 'react'
import { useApp } from '../store/AppContext.jsx'
import { Icon } from '../components/Icons.jsx'
import { Badge, Disclaimer, EmptyState } from '../components/UI.jsx'
import { LAYERS } from '../lib/catalog.js'
import { Source } from '../components/QuoteEditor.jsx'
import { InvestmentSummary } from './Investment.jsx'
import {demoCases} from '../data/demoCases.js'
import { DesignGraph } from '../components/DesignPanel.jsx'
import { BusinessRoute } from './Overview.jsx'
import { Alternatives } from '../components/Selection.jsx'
import {comparisonSet,product,splitBill,procurement} from '../lib/products.js'
import {designPatterns} from '../lib/patterns.js'
import {yen} from '../lib/summary.js'
import { Decision } from '../components/Decision.jsx'
import { api } from '../lib/apiClient.js'

export default function Report() {
  const { design,targetCost,report, effectiveRequirements: req, services, architecture, cost, setPage, advice,
    plan, interview, hasPlan, project, backend, activeCase, market, selectedModel, quotes, priceNote, ranked, references } = useApp()
  const title=project?.title || [req.industry||'企业',report.vendor.name,report.modeLabel].join(' · ')
  const [view,setView]=useState('摘要')
  const [status,setStatus] = useState('')
  useEffect(() => {
    let active = true
    if (!backend || !hasPlan) return
    setStatus('')
    api.evaluate(plan).then(({result}) => {
      if (active) setStatus(result.cost.monthly === cost.monthly && JSON.stringify(result.cost.lines.map(l=>[l.id,l.qty,l.amount]))===JSON.stringify(cost.lines.map(l=>[l.id,l.qty,l.amount])) ? '服务端已复核月度估算' : '测算版本不一致，请刷新页面')
    }).catch(err => { if (active) setStatus('仅本地预览，复核失败。' + err.message) })
    return () => { active = false }
  }, [plan,backend,hasPlan])
  if (!hasPlan) {
    return (
      <div className="page">
        <EmptyState title="暂无可生成的报告" desc="先完成需求诊断，系统会自动汇总成企业技术决策报告。"
          action={<button className="btn btn-primary" onClick={() => setPage('assistant')}>去描述需求</button>} />
      </div>
    )
  }

  const patterns=designPatterns(req,plan.citations)
  const picked=comparisonSet(ranked,plan.shortlist,plan.vendor)
  const riskTone = { 高: 'rose', 中: 'amber', 低: 'green' }

  return (
    <div className="page report-page">
      <div className="report-toolbar no-print">
        <div>
          <h1>决策报告</h1>
          <p role="status">{report.date} · {status || (backend?'正在复核…':'后端未连接，仅本地预览')}</p>
        </div>
      </div>

      <div className="page-tabs no-print">
        {['摘要','选型与架构','成本与收益','实施计划','完整报告'].map(k=><button key={k} aria-pressed={view===k} onClick={()=>setView(k)}>{k}</button>)}
      </div>
      <div className="report-paper">
        <div className="report-cover">
          <h2>{title}</h2>
          <p>CloudPilot · 云与 AI 决策报告　{report.date}{activeCase && ' · 含示例假设'}</p>
          <Decision report/>
        </div>

        <section className={view==='完整报告'||view==='摘要'?'report-section':'report-section print-only'}>
          <div className="report-section-head"><span>01</span><h3>业务需求摘要</h3></div>
          <p className="report-text">{report.summary}</p>
          <p className="report-text">服务市场 · {req.region||'待定'}　现状 · {req.techBase||'待确认'}　月业务量 · {req.workload||'按月活推算'}</p>
          {targetCost&&<p className="report-text">目标月业务量 · {req.targetWorkload}。同配置下{cost.partial?'已报价小计':'月费估算'}从 ¥{cost.monthly} 变为 ¥{targetCost.monthly}。仅调整已识别的任务量，手动指定用量优先，回报仍按当前量计算。</p>}
          <p className="report-text">预期回报 · {req.goal||'待定'}。目标不计入现金收益，需用试点数据验证。</p>
          {interview.list.some(f=>!f.known)&&<p className="report-note">待验证假设 · {interview.list.filter(f=>!f.known).map(f=>f.label).join('、')}</p>}
          {activeCase && !design && <div className="trial-plan">
            <h4>试点与验收 · 示例建议</h4>
            <ol>{demoCases.find(d=>d.id===activeCase).pilot.map(line=><li key={line}>{line}</li>)}</ol>
          </div>}

          {report.constraints.length>0 && <div className="report-callout">
            <Icon name="ShieldAlert" size={17} />
            <div>
              <strong>关键技术约束</strong>
              <ul>{report.constraints.map((c, i) => <li key={i}>{c.text}</li>)}</ul>
            </div>
          </div>}
        </section>

        <section className={view==='完整报告'||view==='摘要'?'report-section':'report-section print-only'}>
          <div className="report-section-head"><span>02</span><h3>推荐技术路线</h3></div>
          <p className="report-text">当前选择 <strong>{report.modeLabel}</strong> 方案，以 <strong>{report.vendor.name}</strong> 为主云厂商。{advice}</p>
          {design?<><p className="report-text"><strong>{design.title}　</strong>{design.origin==='local'&&<b>规则草案，待复核。 </b>}{design.summary}</p>{design.notes&&<p>{design.notes}</p>}</>:<BusinessRoute/>}
        </section>

        <section className={view==='完整报告'||view==='选型与架构'?'report-section':'report-section print-only'}>
          <div className="report-section-head"><span>03</span><h3>云与 AI 服务选型</h3></div>
          <div className="table-scroll">
            <table className="data-table report-table">
              <thead><tr><th>服务</th><th>层级</th><th>阶段</th><th>推荐理由</th></tr></thead>
              <tbody>
                {services.map((s) => {
                  const l = LAYERS.find((x) => x.key === s.layer)
                  return (
                    <tr key={s.id}>
                      <td><strong>{s.name}</strong></td>
                      <td>{l?.label}</td>
                      <td>{s.phase === 'now' ? '现阶段' : '后续'}</td>
                      <td className="small-cell">{s.solves}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {report.laterServices.length > 0 && (
            <p className="report-note">后续阶段可增加：{report.laterServices.map((s) => s.name).join('、')}。</p>
          )}
        </section>

        <section className={view==='完整报告'||view==='选型与架构'?'report-section':'report-section print-only'}>
          <div className="report-section-head"><span>04</span><h3>技术架构图</h3></div>
          {design?<DesignGraph design={design} compact/>:<div className="report-arch">
            {LAYERS.filter((l) => architecture.nodes.some((n) => n.layer === l.key)).map((l) => (
              <div className="report-arch-col" key={l.key}>
                <div className="report-arch-head" style={{ color: l.color, background: l.tint }}>{l.label}</div>
                {architecture.nodes.filter((n) => n.layer === l.key).map((n) => (
                  <div className="report-arch-node" key={n.id}><Icon name={n.icon} size={13} />{n.label}</div>
                ))}
              </div>
            ))}
          </div>}
          <p className="report-note">可在选型与测算中点选模块，核对服务关系和费用。</p>
        </section>

        <section className={view==='完整报告'||view==='选型与架构'?'report-section':'report-section print-only'}>
          <div className="report-section-head"><span>05</span><h3>厂商方案对比</h3></div>
          {market&&<p className="report-text">{procurement(picked,plan.vendor,plan.mode)}</p>}
          {market ? <div className="table-scroll"><table className="data-table report-table">
            <thead><tr><th>厂商</th><th>产品与适配条件</th><th>已报价 / 月</th><th>待核对</th></tr></thead>
            <tbody>{picked.map(v=>{
              const b=splitBill(v)
              const products=b.cloud.map(l=>product(v,l,plan.mode))
              return <tr key={v.key}><td>{v.name}{v.key===plan.vendor?'（主选）':''}</td>
              <td>{products.map(p=>p.name).join('、')||'无单列云产品'}<small>{products[0]?.feature}</small></td>
              <td>{v.partial&&!b.covered?'待询价':yen(v.monthly)}{b.shared.length>0&&<small>含共用模型 {yen(b.modelFee)}</small>}</td>
              <td>{v.marketWarning}{v.caution}{b.cloud.some(l=>l.quote?.example)&&'。含官方示例价'}</td></tr>
            })}</tbody>
          </table><p className="report-note">各厂商的已报价范围不同，不能直接以小计排序。</p></div> : <div className="report-vendor-compare">
            {[report.vendor, report.alternativeVendor].filter(Boolean).map((v) => (
              <div className="report-vendor" key={v.key}>
                <div className="report-vendor-head"><strong>{v.name}</strong><Badge tone={v.key === report.vendor.key ? 'blue' : 'slate'}>{v.key === report.vendor.key ? '主选' : '备选'}</Badge></div>
                <div className="report-vendor-price">¥{v.monthly.toLocaleString('zh-CN')}<small> / 月估算</small></div>
                <p><strong>优势：</strong>{v.strength}</p>
                <p><strong>注意：</strong>{v.caution}</p>
              </div>
            ))}
          </div>}
        </section>

        <section className={view==='完整报告'||view==='成本与收益'?'report-section':'report-section print-only'}>
          <Alternatives report/>
          <div className="report-section-head"><span>06</span><h3>成本预算</h3></div>
          <div className="report-budget">
            <div><span>{cost.partial?'月度已报价':'月度预估成本'}</span><strong>¥{cost.monthly.toLocaleString('zh-CN')}</strong></div>
            <div><span>{cost.partial?'年度已报价':'年度预估成本'}</span><strong>¥{cost.yearly.toLocaleString('zh-CN')}</strong></div>
            <div><span>AI 已计费用</span><strong>¥{cost.aiCost.toLocaleString('zh-CN')}</strong></div>
            <div><span>你的月预算</span><strong>{req.budget ? '¥' + req.budget.toLocaleString('zh-CN') : '未填写'}</strong></div>
          </div>
          <div className="table-scroll">
            <table className="data-table report-table">
              <thead><tr><th>成本项</th><th>数量</th><th>单价</th><th>月度小计</th></tr></thead>
              <tbody>{cost.lines.map((l) => (
                <tr key={l.id}><td>{l.name}<small>{l.quote?.sku} {l.quote?.note}</small></td><td>{l.qty.toLocaleString('zh-CN')} {l.unit}</td><td>{l.unitPrice==null?'—':'¥'+l.unitPrice}<br/><Source quote={l.quote}/>{l.manual && '自填'}</td><td>{l.missing?'待询价':'¥'+l.amount.toLocaleString('zh-CN')}</td></tr>
              ))}</tbody>
            </table>
          </div>
          {market && <p className="report-note">汇率日 {quotes.fx.date} · 1 USD = ¥{quotes.fx.cny}。{selectedModel && cost.lines.some(l=>l.id.startsWith('ai-')) && <>模型 {selectedModel.provider} · {selectedModel.sku}，每百万输入 / 输出 {selectedModel.currency} {selectedModel.values.join(' / ')}，输入占 {market.inputPct}%。{selectedModel.note}。请核对模型接入地区、数据传输权限和跨云网络费用。</>}{priceNote}</p>}
          <p className="report-note">按月活 {cost.assumption.mau}、峰值 {cost.assumption.peak} 倍、流量 {cost.assumption.trafficFactor} 倍、AI 用量 {cost.assumption.aiFactor} 倍测算。{report.disclaimer}</p>
          <h3>模块投入与收益</h3>
          <InvestmentSummary />
          <button className="btn btn-secondary no-print" onClick={() => setPage('investment')}>调整成本与工时</button>
          <p className="report-note">{cost.tips[0]?.text}</p>
        </section>

        <section className={view==='完整报告'||view==='实施计划'?'report-section':'report-section print-only'}>
          <div className="report-section-head"><span>07</span><h3>风险分析</h3></div>
          <div className="report-risks">
            {report.risks.map((r, i) => (
              <div className="report-risk" key={i}>
                <div className="risk-head"><Badge tone={riskTone[r.level]}>{r.level}风险</Badge><strong>{r.title}</strong></div>
                <p>{r.desc}</p>
                <p className="risk-mitigation"><Icon name="ShieldCheck" size={14} /> 应对：{r.mitigation}</p>
              </div>
            ))}
          </div>
        </section>

        <section className={view==='完整报告'||view==='实施计划'?'report-section':'report-section print-only'}>
          <div className="report-section-head"><span>08</span><h3>分阶段实施路线图</h3></div>
          {patterns.map(p=><p key={p.id} className="report-text">{p.method}试点时，{p.check} <a className="quote-link" href={p.url} target="_blank" rel="noreferrer">参考 {p.company} 的实践 ↗</a></p>)}
          {plan.citations?.length>0&&<p className="report-note">指定参考资料　{references.map(p=><a key={p.id} className="quote-link" target="_blank" rel="noreferrer" href={p.url}>{p.company} ↗　</a>)}</p>}
          <div className="report-roadmap">
            {report.roadmap.map((r, i) => (
              <div className="roadmap-item" key={i}>
                <div className="roadmap-dot">{i + 1}</div>
                <div>
                  <div className="roadmap-phase">{r.phase}</div>
                  <strong>{r.title}</strong>
                  <ul>{r.items.map((it, j) => <li key={j}>{it}</li>)}</ul>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className={view==='完整报告'||view==='实施计划'?'report-section':'report-section print-only'}>
          <div className="report-section-head"><span>09</span><h3>下一步行动建议</h3></div>
          <ol className="report-next">
            {report.nextSteps.map((s, i) => <li key={i}>{s}</li>)}
          </ol>
        </section>

        {view==='摘要' && <div className="row-between no-print report-links"><button className="plain" onClick={()=>setView('选型与架构')}>查看选型与架构 ›</button><button className="plain" onClick={()=>setView('成本与收益')}>核对成本与收益 ›</button><button className="plain" onClick={()=>setView('实施计划')}>查看风险和实施步骤 ›</button></div>}
        <div className="report-footer">
          <Disclaimer text={report.disclaimer} />
          <div className="report-footer-line">CloudPilot · 云与 AI 决策助手 · 估算结果仅供决策参考</div>
        </div>
      </div>
    </div>
  )
}
