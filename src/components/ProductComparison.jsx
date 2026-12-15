import React from 'react'
import {useApp} from '../store/AppContext.jsx'
import {Source} from './QuoteEditor.jsx'
import {product,splitBill,procurement} from '../lib/products.js'
import {money} from '../lib/investment.js'
import {modelRate} from '../lib/market.js'
import {yen} from '../lib/summary.js'

const fmt=n=>n.toLocaleString('zh-CN',{maximumFractionDigits:7})
const domestic=['ali/qwen-plus','txhy/Hy4 flash','plusCNdoubao/Doubao-Seed-2.1-lite','baiduai/ERNIE-5.5-Flash-Preview','kimi/kimi-k2.6','ds/deepseek-flash']

function ModelComparison({shared}){
  const {quotes,market,setMarket,selectedModel,tokens,setPage,effectiveRequirements:req}=useApp()
  if(!shared.length)return null
  const models=[...new Set([selectedModel,...domestic.map(id=>quotes.models.find(m=>m.id===id))].filter(Boolean))]
  return <section className="cp-compare">
    <div className="row-between"><h3>共用模型 · {fmt(tokens)} Token / 月</h3>
      <button className="plain" onClick={()=>setPage('vendors',1)}>全部模型与输入占比 ›</button></div>
    <p>所有云方案使用同一模型，输入占 {market.inputPct}%。切换仅影响企业方案测算。请用相同样本验证准确率、延迟和可用地域。</p>
    {req.dataSecurity==='high'&&<p className="loss">以下为公有 API 参考价。外发权限未核准时，需改用内网推理并单独询价。</p>}
    <div className="cp-scroll"><table><thead><tr><th>平台和模型</th><th>输入 / 输出<br/>每百万 Token</th><th>模型月费</th><th>计费条件</th><th>方案模型</th></tr></thead>
    <tbody>{models.map(m=>{
      const on=m.id===market.model
      const rate=modelRate(m,market.inputPct,quotes.fx.cny)/1000
      const monthly=money(shared.reduce((s,l)=>s+money(l.qty*rate),0))
      const sign=m.currency==='USD'?'$':'¥'
      return <tr key={m.id} className={on?'cp-on':''}><th>{m.provider}<small>{m.sku}</small><Source quote={m}/></th>
        <td>{sign}{m.values[0]} / {sign}{m.values[1]}</td><td><b>{yen(monthly)}</b></td>
        <td><small>{m.note}</small></td>
        <td><button aria-pressed={on} className="btn btn-secondary btn-sm" onClick={()=>setMarket({...market,model:m.id})}>{on?'已选':'选用'}</button></td></tr>
    })}</tbody></table></div>
  </section>
}

function Item({v,line,mode}){
  const info=product(v,line,mode)
  const q=line.quote
  return <td><strong>{info.name}</strong>
    {info.detail&&<small>{info.detail}</small>}
    <div className={line.missing?'loss':'cp-price'}>{line.missing&&q?.compressed?'待填压缩量 · ¥'+q.values[0]+'/'+(q.gib?'GiB':'GB'):line.missing?'待询价':yen(line.amount)+' / 月'}</div>
    {!line.missing&&line.unitPrice!=null&&<small>{fmt(line.qty)} {line.unit} × ¥{fmt(line.unitPrice)}</small>}
    <small>{info.feature}</small>
    {info.url&&<a className="quote-link" href={info.url} target="_blank" rel="noreferrer">候选产品资料 ↗</a>}
    {q&&<Source quote={q}/>}
    <details><summary>核对计费依据</summary><small>{line.formula}</small>
      {q&&q.note!==info.feature&&<small>{q.note}</small>}
      {q?.steps&&<small>阶梯上界 {q.steps.join(' / ')} {line.unit}，各档单价 {q.values.join(' / ')} {q.currency}</small>}
      {q?.gib&&<small>1 GB = 10⁹ 字节，1 GiB = 2³⁰ 字节。目录单价 ¥{q.values[0]} / GiB。</small>}
    </details></td>
}
export function ProductComparison({options}){
  const {vendor,mode,cost,selectedModel}=useApp()
  const {cloud,shared,custom}=splitBill(options.find(v=>v.key===vendor)||options[0])
  const guidance=procurement(options,vendor,mode)
  return <>
    {guidance&&<div className='cp-guidance'><strong>选型依据 · {cost.assumption.vendor}</strong><div>{guidance}</div></div>}
    {cloud.length>0?<section className="cp-compare">
      <h3>云产品逐项对比</h3>
      <p>同一组用量，逐项核对规格、计费条件和差异。月费按人民币估算，官方示例用于试算，缺价项需单独确认。</p>
      <div className="cp-scroll"><table className="cp-products"><thead><tr><th>架构资源</th>{options.map(v=><th key={v.key}>{v.name}{vendor===v.key?' · 主选':''}</th>)}</tr></thead>
      <tbody>{cloud.map(line=><tr key={line.id}><th>{line.name}</th>{options.map(v=><Item key={v.key} v={v} mode={mode} line={v.bill.lines.find(l=>l.id===line.id)}/>)}</tr>)}</tbody></table></div>
    </section>:<p className="report-note">本架构没有单列可跨云比较的资源。{shared.length?'各方案共用 '+(selectedModel?.sku||'同一模型')+'，可在下方切换模型试算。':'请先核实复用条件和需询价的服务。'}</p>}
    {!!custom.length&&<div className="cp-compare"><h3>独立询价 · {cost.assumption.vendor}</h3>
    <p>本地部署、硬件及目录外服务单列。未取得报价的项目不计入小计。</p>
    {custom.map(l=><div className="row-between" key={l.id}><span>{l.name}</span><strong>{l.missing?'待询价':yen(l.amount)+' / 月'}</strong></div>)}</div>}
    <ModelComparison shared={shared}/>
  </>
}
