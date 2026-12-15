import React from 'react'
import { extraKeys,extras } from '../lib/extras.js'
import { useApp } from '../store/AppContext.jsx'
import { yen } from '../lib/summary.js'
import { clouds } from '../lib/market.js'
import { Source } from './QuoteEditor.jsx'

export default function ExtraServices(){
  const {overrides,setOverrides,quotes,cost,vendor,setPage}=useApp()
  const selected=overrides.extras||{}
  function update(key,raw){
    setOverrides(prev=>{
      const amounts={...prev.extras}
      const n=Math.min(1e8,Math.max(0,Number(raw)))
      if(n>0)amounts[key]=['sms','zones'].includes(key)?Math.ceil(n):n
      else delete amounts[key]
      return {...prev,extras:amounts,...(key==='logs'&&!n&&{compressedGB:undefined})}
    })
  }
  return <details className="card plan-panel optional-services">
    <summary>附加云服务 · 云盘、备份、日志、消息与域名 <span>{Object.keys(selected).length} / {extraKeys.length}</span></summary>
    <p className="report-text">按月填写需要新增的用量，清空即可移除。切换云厂商会重新核价。按整包或域名计的项目向上取整。</p>
    <div className="plan-fields">
      {extraKeys.map(id=>{
        const [label,unit,,,hint]=extras[id]
        const line=cost.lines.find(l=>l.id===id)
        const available=quotes.rows.filter(r=>r.field===id)
        const row=available.find(r=>r.provider===vendor)
        return <div key={id}>
          <label>{label}（{unit}）
            <input type="number" min="0" max="100000000" step={['zones','sms'].includes(id)?1:'any'} placeholder="未启用"
              value={selected[id]??''} onChange={e=>update(id,e.target.value)}/></label>
          <small>{hint}</small>
          {id==='logs'&&selected.logs>0&&<label>压缩后写入量（GB / 月）
            <input type="number" min="0.000001" step="any" placeholder="用于 LTS、TLS 和 BLS" value={overrides.compressedGB??''}
              onChange={e=>{const n=Number(e.target.value);setOverrides(prev=>({...prev,compressedGB:n>0?Math.min(1e8,Math.max(n,0.000001)):undefined}))}}/>
          </label>}
          {line?.missing?<button className="plain quote-needed" onClick={()=>setPage('cost','rates')}>查看替代报价 ›</button>:
            line?<b>{yen(line.amount)} / 月{line.manual?' · 自填':''}</b>:
            <small>{row?row.sku:'可查价 '+available.map(r=>clouds[r.provider]).join('、')}</small>}
          {row&&!line?.manual && <Source quote={row}/>}
        </div>
      })}
    </div>
  </details>
}
