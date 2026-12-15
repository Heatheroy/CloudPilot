import React from 'react'
import { useApp } from '../store/AppContext.jsx'
import { manualKey, quoteLabel } from '../lib/market.js'

export function Source({ quote }) {
  if (!quote) return null
  return <a className="quote-link" onClick={e=>e.stopPropagation()} href={quote.url} target="_blank" rel="noreferrer">
    {quoteLabel(quote)} · {new Date(quote.at).toLocaleDateString('zh-CN')} ↗
  </a>
}

export function QuoteEditor() {
  const {cost, vendor, mode, market, setMarket, priceNote,setPriceNote,setPage}=useApp()
  const [all,setAll]=React.useState(false)
  const visible=cost.lines.filter(l=>!l.id.startsWith('ai-'))
  const short=visible.filter(l=>l.missing||l.manual)
  function change(id,value) {
    const manual={...market.manual}
    if (value==='') delete manual[id]
    else manual[id]=Math.max(0,Math.min(Number(value),1e8))
    setMarket({...market,manual})
  }
  return <div className="card plan-panel">
    <div className="compare-head"><strong>{cost.assumption.vendor} · {cost.assumption.mode}单价核对</strong>
      <button className="btn btn-secondary btn-sm" onClick={()=>setPage('vendors')}>更换厂商与模型</button></div>
    <p className="report-note">仅对当前厂商和档位生效。按人民币填写实际单价，清空恢复公开价。确认为免费或已含在其他服务中的项目可填 0。数据库按节点计费，存储需另行核对。</p>
    {!!short.length && <button className="plain" onClick={()=>setAll(!all)}>{all?'只看待询和自填项':'查看全部 '+visible.length+' 项单价'}</button>}
    {cost.lines.some(l=>l.missing && l.id.startsWith('ai-')) && <button className="plain" onClick={()=>setPage('vendors',1)}>模型价格缺失，请重选模型 ›</button>}
    <div className="plan-fields">
      {(all || !short.length ? visible:short).map(l=>{
        const id=manualKey(vendor,mode,l.id)
        return <label key={id} className={l.missing?'quote-needed':''}>{l.id.startsWith('custom-')?l.name:l.name.split(' · ')[0].split(' × ')[0]} / {l.unit}{l.quote?.compressed?'（自填按原始量折算）':''}
          <input type="number" min="0" step="any" value={market.manual[id]??''} placeholder={l.missing?'待询价':String(l.unitPrice??'无用量')} onChange={e=>change(id,e.target.value)} />
          {l.manual?'自填价格':<Source quote={l.quote}/>}
          {vendor==='tencent' && l.id==='redis' && <a className="quote-link" target="_blank" rel="noreferrer" href="https://buy.cloud.tencent.com/spu-price/redis/calculator">腾讯云定价计算器 ↗</a>}
        </label>
      })}
      <label>合同或询价说明<input maxLength={150} value={priceNote} placeholder="地域、日期与折扣" onChange={e=>setPriceNote(e.target.value)}/></label>
    </div>
  </div>
}
