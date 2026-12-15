import React from 'react'
import { useApp } from '../store/AppContext.jsx'
import { Icon } from '../components/Icons.jsx'
import { Card, Disclaimer } from '../components/UI.jsx'
import { CostDonut, CostBars, ModeCompareBar } from '../components/Charts.jsx'
import { AI_CAPABILITY_LIBRARY } from '../lib/catalog.js'
import { defaultOverrides } from '../lib/decision.js'
import { QuoteEditor,Source } from '../components/QuoteEditor.jsx'
import { Alternatives } from '../components/Selection.jsx'
import ExtraServices from '../components/ExtraServices.jsx'
import PriceEditor from '../components/PriceEditor.jsx'
import { getModeMeta } from '../lib/engine.js'

import { RangeField } from '../components/RangeField.jsx'
import { yen, decisionSummary } from '../lib/summary.js'

export default function CostSimulator({embedded=false}) {
  const app=useApp()
  const { effectiveRequirements: req, mode, setMode, overrides, setOverrides, cost, tiers, market, selectedModel, setPage } = app
  const {costTab:tab,setCostTab,hasPlan,confirmed}=app
  const {over,gap}=decisionSummary(app)
  const set=key=>n=>setOverrides(prev=>({...prev,[key]:n}))
  const MODES=tiers.map(t=>({...t,...getModeMeta(t.key)}))
  const meta=getModeMeta(mode)

  const compare = MODES.map((m) => ({
    name: m.label,
    value: m.monthly,
    active: m.key === mode,
  }))

  function actual(key,label,isAI = false) {
    const current = (isAI ? overrides.usage : overrides)?.[key]
    const min = key === 'concurrent' ? 1 : 0
    return <label key={key}>{label}
      <input type="number" min={min} step="any" placeholder="自动估算" value={current ?? ''} onChange={e => {
        const value = e.target.value === '' ? null : Math.min(key==='requests'?1e12:min ? 1e7 : 1e8, Math.max(min, Number(e.target.value)))
        setOverrides({ ...overrides, ...(isAI ? {usage:{...overrides.usage,[key]:value}} : {[key]:value}) })
      }} /></label>
  }
  const budget = overrides.budget ?? req.budget
  const budgetPct = budget > 0 ? Math.round((cost.monthly / budget) * 100) : 0

  return <div className="page cost-page">
    {!embedded && <div className="page-heading">
      <div><h1>成本模拟器</h1>
        <p>{hasPlan?'按当前方案调整参数，金额随用量更新。':'当前为默认用量试算，可直接调整参数。'}</p></div>
      <div className="heading-actions">
        <button className="btn btn-secondary" onClick={()=>setPage('vendors',0)}>{cost.assumption.vendor} <Icon name="GitCompareArrows" size={15}/></button>
        <button className="btn btn-primary" onClick={()=>setPage(confirmed?'investment':'assistant')}>{confirmed?'返回选型与测算':'前往需求诊断'} <Icon name="ArrowRight" size={15}/></button>
      </div>
    </div>}
    <section className="bill-summary card" aria-label="费用摘要">
      <div className="figures">
        <div><span>{cost.partial?'已报价小计 / 月':'预计月费'}</span><strong>{yen(cost.monthly)}</strong></div>
        <div><span>{cost.partial?'已报价小计 / 年':'预计年费'}</span><strong>{yen(cost.yearly)}</strong></div>
        <div><span>其中 AI 已报价 / 月</span><strong>{yen(cost.aiCost)}</strong></div>
        <div><span>{cost.partial?'已知预算':'预算'}{budget?'占用 '+budgetPct+'%':'情况'}</span><strong className={over?'loss':cost.partial?'quote-needed':''}>{gap}</strong></div>
      </div>
      {cost.partial && <button className="pending-row" onClick={()=>setCostTab('rates')}><Icon name="TriangleAlert" size={16}/>
        <span>小计未含{cost.missing.join('、')}。</span><b>查看替代报价 ›</b></button>}
    </section>
    <div className="page-tabs">{[['estimate','用量试算'],['rates','单价核对'],['lines','费用明细']].map(([k,name])=>
      <button key={k} aria-pressed={tab===k} onClick={()=>setCostTab(k)}>{name}{k==='rates' && cost.partial && <em>{cost.missing.length}</em>}</button>)}</div>
    {tab==='estimate' && <>
      <div className="mode-cards">
        {MODES.map(m=><button key={m.key} aria-pressed={mode===m.key} className={'mode-card '+(mode===m.key?'active':'')} onClick={()=>setMode(m.key)}>
          <div className="mode-radio"><span/></div><div><strong>{m.label}</strong><p>{m.size.replace('c',' 核 ').replace('g','G')} · {m.ha?'双实例起':'单实例起'}</p></div>
          <div className="tier-price">{yen(m.monthly)}<p>{m.partial?'缺 '+m.missing.length+' 项':'每月'}</p></div>
        </button>)}
      </div>
      <div className="sim-layout">
        <Card className="sim-controls">
          <div className="row-between"><h2>业务用量</h2><button className="plain" onClick={()=>setOverrides({...defaultOverrides,budget:overrides.budget})}><Icon name="RotateCcw" size={14}/>重置用量</button></div>
          <RangeField label="月活跃用户数" suffix="人" min={1} max={10000000} rangeMax={1000000} value={cost.assumption.mau}
            hint={req.mau?'可手输或拖动，影响算力、数据库和流量':'暂按 1,000 人估算，支持手动输入'} onChange={set('mau')}/>
          <label className="budget-input-row">
            <span>月度预算（¥）</span>
            <input type="number" min={0} max={1e8} step="any" placeholder="填写月预算" value={budget || ''}
              onChange={(e) => setOverrides((o) => ({ ...o, budget: Math.max(0,Math.min(1e8, Number(e.target.value))) }))} />
          </label>

          <label className="budget-input-row">
            <span>存储容量（GB）</span>
            <input type="number" disabled={!cost.lines.some(l=>l.id==='storage')} min={0} value={overrides.storageGB ?? ''} placeholder={String(cost.lines.find(l => l.id === 'storage')?.qty??'未选用')}
              onChange={e => setOverrides({ ...overrides,storageGB:e.target.value === '' ? null : Math.min(1e8,Math.max(0,Number(e.target.value))) })} />
          </label>

          <RangeField label="网络流量系数" suffix="倍" min={0} max={3} step={0.1} value={overrides.trafficFactor}
            hint="1 倍为原始 CDN 流量" onChange={set('trafficFactor')}/>
          {req.aiNeeds.length>0 && <RangeField label="AI 调用量系数" suffix="倍" min={0.2} max={4} step={0.1} value={overrides.aiFactor}
            hint="1 倍为原始 AI 用量" onChange={set('aiFactor')}/>}
        </Card>
        <Card className="sim-chart">
          <h2>月度成本构成</h2>
          <CostDonut partial={cost.partial} byLayer={cost.byLayer} total={cost.monthly} height={205}/>
          {market && <div className="model-link"><div><b>AI 模型</b><p>{selectedModel && cost.lines.some(l=>l.id.startsWith('ai-'))?
            selectedModel.provider+' · '+selectedModel.sku+' · 输入 '+market.inputPct+'%': '未计入文本模型用量'}</p></div>
            <button className="btn btn-ghost btn-sm" onClick={()=>setPage('vendors',1)}>选择模型</button></div>}
          <p className="report-note">{cost.tips[0]?.text}</p>
        </Card>
      </div>
      {market && <ExtraServices/>}
      <details className="card plan-panel">
        <summary>更多用量设置 · 并发、流量与 AI</summary>
        <p className="report-text">留空按月活推算。填写后，指定并发替代峰值推算，月流量和 AI 用量仍乘以上方系数，复现账单请设为 1×。模型用量请将输入、输出 Token 合计后除以 1,000。</p>
        <div className="plan-fields">
          {actual('concurrent','峰值同时在线人数')}
          {actual('cdnGB','月 CDN 流量（GB）')}
          {market && actual('requests','月 API 请求数（按请求计费的网关、防护与缓存，默认每人 100 次）')}
          {req.aiNeeds.map(name => {
            const { id,label } = AI_CAPABILITY_LIBRARY[name]
            return actual(id,label + (id === 'asr' ? '（分钟/月）' : '（千 Token/月）'),true)
          })}
        </div>
      </details>

    </>}
    {tab==='rates' && <><Alternatives/>{market?<details className="card plan-panel" open={!cost.partial}><summary>公开单价与合同折扣（可选）</summary><QuoteEditor/></details>:<PriceEditor/>}</>}
    {tab==='lines' && <>
      <div className="sim-layout-2">
        <Card className="sim-chart">
          <div className="mini-heading lg"><Icon name="ChartColumn" size={16} /> 三档方案已报价金额</div>
          <ModeCompareBar data={compare} height={220} />
          <div className="chart-caption">当前选择：{meta.label}。{tiers.some(t=>t.partial) && MODES.map((m,i)=>m.label+'缺 '+(tiers[i].missing?.length || 0)+' 项').join('，') + '。补齐前请勿按小计排名。'}</div>
        </Card>
        <Card className="sim-chart">
          <div className="mini-heading lg"><Icon name="ListOrdered" size={16} /> 成本项 Top 7</div>
          <CostBars lines={cost.lines.filter(l=>!l.missing)} height={220} />
        </Card>
      </div>

      <Card className="detail-table-card">
        <div className="mini-heading lg"><Icon name="ReceiptText" size={16} /> 逐项成本明细</div>
        <div className="table-scroll">
          <table className="data-table">
            <thead><tr><th>成本项</th><th>数量</th><th>测算单价</th><th>计算规则</th><th className="right">月度小计</th></tr></thead>
            <tbody>
              {cost.lines.map((l) => (
                <tr key={l.id}>
                  <td><strong>{l.name}</strong></td>
                  <td>{l.qty.toLocaleString('zh-CN')} {l.unit}</td>
                  <td>{l.unitPrice==null?'—':'¥'+l.unitPrice}<br/><Source quote={l.quote}/>{l.manual && '自填'}</td>
                  <td className="formula-cell">{l.formula}<small>{l.quote?.note}</small></td>
                  <td className="right"><strong>{l.missing?'待询价':'¥'+l.amount.toLocaleString('zh-CN')}</strong></td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr><td colSpan={4}>{cost.partial?'月度小计':'月度合计'}</td><td className="right">¥{cost.monthly.toLocaleString('zh-CN')}</td></tr>
              <tr><td colSpan={4}>{cost.partial?'年度小计':'年度合计'}（× 12）</td><td className="right">¥{cost.yearly.toLocaleString('zh-CN')}</td></tr>
            </tfoot>
          </table>
        </div>
      </Card>


      <div className="tips-grid">{cost.tips.map(t=><Card className="tip-card" key={t.text}><Icon name="Lightbulb"/><p>{t.text}</p></Card>)}</div>
    </>}
    <Disclaimer text={cost.assumption.priceNote}/>
  </div>
}
