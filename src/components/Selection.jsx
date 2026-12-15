import React,{Suspense,lazy,useState} from 'react'
import {useApp} from '../store/AppContext.jsx'
import {yen} from '../lib/summary.js'
import {Source} from './QuoteEditor.jsx'
import {Decision} from './Decision.jsx'
import { DesignPanel } from './DesignPanel.jsx'
import Architecture from '../pages/Architecture.jsx'
import {ProductComparison} from './ProductComparison.jsx'
import {comparisonSet,splitBill,product} from '../lib/products.js'
const Simulator=lazy(()=>import('../pages/CostSimulator.jsx'))

export function Alternatives({report=false}){
  const {cost,ranked,setVendor,shortlist}=useApp()
  if(!cost.partial)return null
  const full=ranked.find(v=>!v.partial&&(!shortlist.length||shortlist.includes(v.key)))
  return <section className="alternative-box">
    <div className="row-between"><b>其他厂商的同类产品{cost.referenceMonthly!=null?' · 组合参考 '+yen(cost.referenceMonthly)+' / 月':''}</b>
      {full&&!report&&<button className="btn btn-sm btn-secondary" onClick={()=>setVendor(full.key)}>改用报价齐全的{full.name}</button>}</div>
    <p>以下金额来自其他厂商，仅用于预算参考，未计入所选厂商账单和回报。部署前需确认地域、网络和服务兼容性。</p>
    {cost.substitutes?.map(l=><div className="sub-line" key={l.id}>
      <span>{l.name} · {l.source} / {l.quote.sku} · {l.qty} {l.unit}</span>
      <strong>{yen(l.amount)}</strong><Source quote={l.quote}/></div>)}
    {cost.missing.length>(cost.substitutes?.length||0)&&<p>仍有项目没有可比单价，未按零元计算。</p>}
  </section>
}
export function Selection({children}){
  const {design,ranked,vendor,setVendor,setPage,market,effectiveRequirements:r,shortlist,setShortlist,mode,setCostTab}=useApp()
  const [tab,show]=useState('方案推荐')
  const top=comparisonSet(ranked,shortlist,vendor)
  return <div className="page">
    <div className="page-heading"><div><h1>选型与测算</h1>
      <p>按同一业务范围比较报价。调整规格、模型与用量后，账单和收益同步更新。</p></div>
      <button className="btn btn-secondary" onClick={()=>setPage('vendors',0)}>全部厂商 ›</button></div>
    <div className="page-tabs">{['方案推荐','成本模拟','投入与收益'].map(t=><button key={t} aria-pressed={t===tab} onClick={()=>{if(t==='成本模拟')setCostTab('estimate');show(t)}}>{t}</button>)}</div>
    {tab==='方案推荐'?<>
      <div className="cp-picks">
        <div><strong>{shortlist.length?'自选对比 · '+shortlist.length+' 家':'推荐对比'}</strong>
          <small>{shortlist.length?'按勾选顺序展示。点击卡片切换报告主选。':'优先展示报价覆盖较全、符合服务市场的方案。点击卡片切换主选。'}</small></div>
        {!!shortlist.length&&<button className="plain" onClick={()=>setShortlist([])}>恢复默认对比</button>}
        {market&&<button className="plain" onClick={()=>setPage('vendors',0)}>调整对比厂商 ›</button>}
      </div>
      <div className="selection-cards">{top.map(v=>{
        const b=splitBill(v)
        const priced=b.cloud.filter(l=>!l.missing)
        const examples=priced.some(l=>l.quote?.example||l.quote?.reference)
        return <button key={v.key} aria-pressed={v.key===vendor} onClick={()=>setVendor(v.key)}>
          <span>{v.name}<small>{v.key===vendor?'✓ 主选':'选用'}</small></span>
          <strong>{v.partial&&!b.covered?'待询价':<>{yen(v.monthly)} <small>/ 月{v.partial?' · 小计':''}</small></>}</strong>
          {v.marketWarning&&<small className="loss">{v.marketWarning}</small>}
          {!!b.cloud.length&&<small>云产品　{priced.length?yen(b.cloudFee):'待询价'}{examples?' · 含参考价':''}<br/>{b.cloud.slice(0,3).map(l=>product(v,l,mode).name.split(' · ')[0]).join('、')}{b.cloud.length>3?'等':''}</small>}
          {!!b.shared.length&&<small>共用模型　{b.shared.some(l=>l.missing)?'待核价':yen(b.modelFee)}</small>}
          {!!b.other&&<small>独立报价　{yen(b.other)}</small>}
          {!market&&<small>{v.strength}</small>}
          <small className={v.partial?'loss':''}>{v.partial?'待询价 '+v.bill.missing.length+' 项 · '+v.bill.missing.join('、'):!r.budget?'预算待定':v.monthly<=r.budget?'已计项目在预算内':'超出预算 '+yen(v.monthly-r.budget)}</small>
        </button>
      })}</div>
      {market&&<ProductComparison options={top}/>}
      <Alternatives/>
      <Decision/>
      <div className="row-between"><button className="plain" onClick={()=>{show('成本模拟');setCostTab('estimate')}}>调整规格与用量 ›</button>
        <button className="plain" onClick={()=>show('投入与收益')}>查看投入与收益 ›</button></div>
      {design?<DesignPanel/>:<Architecture/>}

    </>:tab==='成本模拟'?<Suspense fallback={<p>载入模拟器…</p>}><Simulator embedded/></Suspense>:children}
  </div>
}
