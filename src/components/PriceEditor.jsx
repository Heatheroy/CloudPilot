import React from 'react'
import { useApp } from '../store/AppContext.jsx'
import { getModeMeta } from '../lib/engine.js'
import { modes } from '../lib/decision.js'

const labels = {
  computePerInstance:'主机 / 台', dbBase:'数据库 / 规格单位', storagePerGB:'存储 / GB', cdnPerGB:'CDN / GB',
  aiPer1kTokens:'模型 / 千 Token', wafBase:'Web 防火墙', gwBase:'API 网关', lbBase:'负载均衡',
  redisBase:'缓存', vectorBase:'向量检索', asrPerMinute:'语音 / 分钟',
}

export default function PriceEditor() {
  const { vendor, setVendor, prices, setPrices, priceNote } = useApp()
  function field(key,label,mode) {
    const price = prices[vendor][key]
    const value = mode ? price[mode] : price
    return <label key={key + (mode || '')}>{label} {mode && getModeMeta(mode).label}
      <input type="number" min={0} step="any" value={value} onChange={e => {
        const next = Math.min(mode ? 1e6 : 10000, Math.max(0, Number(e.target.value)))
        setPrices({ ...prices, [vendor]:{ ...prices[vendor],[key]:mode ? {...price,[mode]:next} : next } }, priceNote.startsWith('方案自填') ? priceNote : '方案自填 · 其余沿用目录')
      }} /></label>
  }
  return <details className="card plan-panel">
    <summary>核对与修改单价 · {prices[vendor].name}</summary>
    <p className="report-text">按人民币填写月单价或用量单价，仅影响本方案。请核对地域、规格、计费周期和折扣。模型使用输入输出混合均价。</p>
    <div className="heading-actions">
      {Object.keys(prices).map(v => <button key={v} className={'btn btn-sm ' + (vendor === v ? 'btn-primary':'btn-secondary')} onClick={() => setVendor(v)}>{prices[v].name}</button>)}
      <button className="btn btn-ghost btn-sm" onClick={() => setPrices(null,'')}>两家恢复当前目录</button>
    </div>
    <div className="plan-fields">
      {Object.entries(labels).map(([k,l]) => typeof prices[vendor][k] === 'number' ? field(k,l) : modes.map(m => field(k,l,m)))}
      <label>报价来源 / 地域 / 日期<input maxLength={130} value={priceNote.replace(/^方案自填 · /,'')} placeholder="例如 华东报价单 12 月" onChange={e => setPrices(prices,'方案自填 · ' + e.target.value)} /></label>
    </div>
  </details>
}
