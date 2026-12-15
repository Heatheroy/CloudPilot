import React, { useState } from 'react'
import { useApp } from '../store/AppContext.jsx'
import { Icon } from '../components/Icons.jsx'
import { Card, Badge, Disclaimer } from '../components/UI.jsx'
import { RangeField } from '../components/RangeField.jsx'
import { Source } from '../components/QuoteEditor.jsx'
import { extras } from '../lib/extras.js'
import { modelRate, sizes, clouds } from '../lib/market.js'

const money=n=>n==null?'待询价':'¥'+n.toLocaleString('zh-CN',{maximumFractionDigits:2})
const stamp=t=>new Date(t).toLocaleString('zh-CN',{hour12:false})
const groups=['云服务','AI 模型','价格来源']

function CloudList() {
  const {vendors,vendor,setVendor,mode,setMode,setPage,cost,confirmed}=useApp()
  const [region,setRegion]=useState('全部')
  const [detail,setDetail]=useState(false)
  const [sort,setSort]=useState(false)
  const {shortlist:picked,setShortlist:setPicked}=useApp()
  const [compare,setCompare]=useState(false)
  const rows=vendors.filter((v,i)=>compare?picked.includes(v.key):region==='全部'||(region==='国内'?i<5:i>=5))
  function toggle(key){
    if(picked.length===1&&picked[0]===key)setCompare(false)
    setPicked(list=>list.includes(key)?list.filter(v=>v!==key):[...list,key])
  }
  const item=(v,k)=>v.bill.lines.find(l=>l.id===k)||{absent:true}
  if(sort) rows.sort((a,b)=>(item(a,'compute').unitPrice??Infinity)-(item(b,'compute').unitPrice??Infinity))
  return <>
    <div className="quote-tools">
      <div className="mode-switch">
        {['economy','balanced','growth'].map((k,i)=><button key={k} aria-pressed={mode===k} className={mode===k?'active':''} onClick={()=>setMode(k)}>{sizes[i]}</button>)}
      </div>
      <button className="btn btn-ghost btn-sm" aria-pressed={detail} onClick={()=>setDetail(!detail)}>{detail?'收起分项':'展开全部分项'}</button>
      <select disabled={compare} className="select-dim" aria-label="厂商范围" value={region} onChange={e=>setRegion(e.target.value)}>{['全部','国内','海外'].map(k=><option key={k}>{k}</option>)}</select>
      <button className="btn btn-ghost btn-sm" onClick={()=>setSort(!sort)}>{sort?'默认顺序':'按算力单价升序'}</button>
    </div>
    <div className="cp-picks">
      <div><strong>{picked.length?'已同步至方案推荐 · '+picked.map(k=>clouds[k]).join('、'):'勾选下方厂商，自定义对比范围'}</strong>
      <small>首次勾选设为主选，移除主选时顺延。选用的厂商用于测算与报告。</small></div>
      {!!picked.length&&<button className="plain" onClick={()=>{setCompare(false);setPicked([])}}>恢复默认对比</button>}
      {confirmed&&<button className="btn btn-primary btn-sm" onClick={()=>setPage('investment')}>返回方案推荐 ›</button>}
    </div>
    <div className="compare-strip"><span>当前 <b>{cost.assumption.vendor} · {cost.assumption.mode}</b>　{cost.partial?'小计':'预计'} {money(cost.monthly)} / 月</span>
      <button className="plain" onClick={()=>setPage('cost','rates')}>{cost.partial?'查看替代报价':'核对单价'} ›</button>
      <button className="btn btn-secondary btn-sm" disabled={!compare&&picked.length<2} onClick={()=>setCompare(!compare)}>{compare?'退出勾选对比':'仅对比勾选厂商 ('+picked.length+')'}</button>
    </div>
    <p className="report-note">{cost.lines.some(l=>l.id==='compute')?'按 '+cost.lines.find(l=>l.id==='compute').qty+' 台估算。':'未选云算力。'}切换规格会同步切换档位。各家覆盖范围不同，请勿用缺价小计排名。</p>
    <div className="table-scroll choice-table">
      <table className="data-table quote-table"><thead><tr><th>厂商与算力规格</th><th>单台 / 月</th><th>存储 / 月</th><th>CDN / 月</th>{detail && cost.lines.filter(l=>!['compute','storage','cdn'].includes(l.id)).map(l=><th key={l.id}>{l.name.split(' · ')[0]} / 月</th>)}<th>已报价小计 / 月</th><th>选择</th></tr></thead>
        <tbody>{rows.map(v=>{
          const vm=item(v,'compute')
          return <tr key={v.key} className={vendor===v.key?'selected':''}>
            <td><label className="vendor-pick" onClick={e=>e.stopPropagation()}><input type="checkbox" checked={picked.includes(v.key)} onChange={()=>toggle(v.key)} aria-label={'对比'+v.name}/><strong>{v.name}</strong></label><small>{v.strength}</small><Source quote={vm.quote}/></td>
            <td data-label="单台 / 月"><strong>{vm.absent?'—':money(vm.unitPrice)}</strong></td><td data-label="存储 / 月">{item(v,'storage').absent?'—':money(item(v,'storage').amount)}</td><td data-label="CDN / 月">{item(v,'cdn').absent?'—':money(item(v,'cdn').amount)}</td>
            {detail && v.bill.lines.filter(l=>!['compute','storage','cdn'].includes(l.id)).map(l=><td key={l.id} data-label={l.name.split(' · ')[0]+' / 月'}>{money(l.amount)}<small>{l.manual?'自填':l.quote?.sku}</small><Source quote={l.quote}/></td>)}
            <td title={v.caution} data-label={v.partial?'月度小计':'预计月费'}><strong>{vm.missing?'算力待询价':money(v.monthly)}</strong><small className={v.partial?'quote-needed':'gain'}>{v.partial?v.bill.missing.length+' 项缺价':'本表已齐'}</small>{v.partial && v.bill.referenceMonthly!=null && <small>替代组合 {money(v.bill.referenceMonthly)}</small>}</td>
            <td><button aria-pressed={vendor===v.key} className={'btn btn-sm '+(vendor===v.key?'btn-primary':'btn-secondary')} onClick={()=>setVendor(v.key)} aria-label={'选择'+v.name}>{vendor===v.key?'已选':'选用'}</button></td>
          </tr>
        })}</tbody>
      </table>
    </div>
    <p className="report-note">小计含已选模型，实际性能、地域和套餐各异。缺价时可查看采用其他厂商同类产品的参考预算。</p>
  </>
}

function ModelList() {
  const {market,setMarket,quotes,tokens,setPage,selectedModel,requirements,patchRequirements}=useApp()
  const [query,setQuery]=useState('')
  const [sample,setSample]=useState(1000000)
  const [direct,setDirect]=useState(false)
  const [sort,setSort]=useState(false)
  const [limit,setLimit]=useState(10)
  const qty=tokens || sample
  const price=m=>modelRate(m,market.inputPct,quotes.fx.cny)*qty/1e6
  const choices=quotes.models.filter(m=>(!direct||!m.index)&&(m.provider+' '+m.sku+(m.provider==='火山方舟'?' 豆包':'')).toLowerCase().includes(query.trim().toLowerCase()))
  if(sort) choices.sort((a,b)=>price(a)-price(b))
  return <>
    <p className="report-note">企业拟采购的模型会应用于所有云方案。按普通文本未缓存基础价试算，长上下文、推理及多模态另核价。</p>
    <div className="plan-fields">
      <label>搜索厂商或模型<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Kimi / GPT / 豆包…"/></label>
      <label>{tokens?'方案月 Token 总量':'试算 Token 数（不写入账单）'}<input type="number" disabled={!!tokens} min={0} value={qty} onChange={e=>setSample(Math.min(1e12,Math.max(0,Number(e.target.value))))}/></label>
      <RangeField label="输入占比" min={0} max={100} suffix="%" value={market.inputPct} hint={'输出占比 '+(100-market.inputPct)+'%'} onChange={inputPct=>setMarket({...market,inputPct})}/>
    </div>
    <div className="quote-tools">
      <span>已选 {selectedModel?.provider} {selectedModel?.sku || '模型失效，请重选'} · {selectedModel?money(price(selectedModel)):'—'}</span>
      <button className="btn btn-secondary btn-sm" onClick={()=>setPage('cost')}>调整用量</button>
      {!tokens && !requirements.aiNeeds.includes('大语言模型问答') && <button className="btn btn-primary btn-sm" onClick={()=>patchRequirements({aiNeeds:[...requirements.aiNeeds,'大语言模型问答']})}>加入模型问答需求</button>}
    </div>
    <div className="quote-tools">
      <label><input type="checkbox" checked={direct} onChange={e=>setDirect(e.target.checked)}/> 仅看厂商直接来源</label>
      <span>{new Set(choices.map(m=>m.provider)).size} 家 · {choices.length} 款</span>
      <button className="btn btn-ghost btn-sm" onClick={()=>setSort(!sort)}>{sort?'默认顺序':'按费用升序'}</button>
    </div>
    <div className="table-scroll choice-table models-table">
      <table className="data-table quote-table"><thead><tr><th>厂商与模型</th><th>输入 / 百万</th><th>输出 / 百万</th><th>{tokens?'月度估算':'用量试算'}</th><th>定价来源</th><th>选择</th></tr></thead>
        <tbody>{choices.slice(0,limit).map(m=>{
          const sign=m.currency==='USD'?'$':'¥'
          const on=market.model===m.id
          return <tr className={on?'selected':''} key={m.id} onClick={()=>setMarket({...market,model:m.id})}>
            <td><strong>{m.provider}</strong><small>{m.sku}</small></td>
            <td data-label="输入 / 百万">{sign}{m.values[0]}</td><td data-label="输出 / 百万">{sign}{m.values[1]}</td><td data-label={tokens?'月度估算':'试算金额'}><strong>{money(price(m))}</strong></td>
            <td><Source quote={m}/><small>{m.note}</small></td>
            <td><button aria-pressed={on} aria-label={'选择'+m.provider+' '+m.sku} className={'btn btn-sm '+(on?'btn-primary':'btn-secondary')}>{on?'已选':'选用'}</button></td>
          </tr>
        })}</tbody>
      </table>
    </div>
    {limit<choices.length && <button className="btn btn-ghost btn-block" onClick={()=>setLimit(limit+10)}>查看更多模型 · 剩余 {choices.length-limit} 款</button>}
    {!choices.length && <p>没有匹配的模型，请调整搜索条件。</p>}
  </>
}

function Sources() {
  const {quotes,feed,pinned}=useApp()
  const [query,search]=useState('')
  const [failed,onlyFailed]=useState(false)
  const [group,filter]=useState('')
  const [limit,setLimit]=useState(24)
  const names={compute:'算力',db:'数据库',storage:'对象存储',redis:'缓存',vector:'向量检索',gw:'网关',waf:'防火墙',lb:'负载均衡',cdn:'CDN',asr:'语音识别',ai:'文本模型',...Object.fromEntries(Object.entries(extras).map(([k,v])=>[k,v[0]]))}

  const visible=quotes.rows.filter(r=>(!group||r.field===group)&&(!failed || feed.failed.includes(r.source)) &&
    [clouds[r.provider],r.provider,r.sku,r.note,names[r.field]].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  return <>
    <div className="quote-tools">
      <select className="select-dim" aria-label="服务类型" value={group} onChange={e=>{filter(e.target.value);setLimit(24)}}>
        <option value="">全部服务</option>{Object.entries(names).map(([k,name])=><option key={k} value={k}>{name}</option>)}
      </select>
      <input type="search" className="project-title" value={query} onChange={e=>search(e.target.value)} aria-label="搜索来源" placeholder="搜索厂商、产品或地域"/>
      {!pinned && <label><input type="checkbox" checked={failed} onChange={e=>onlyFailed(e.target.checked)}/> 仅看更新失败项</label>}
      <span>{visible.length} 条</span>
    </div>
    <div className="table-scroll source-table">
    <table className="data-table quote-table"><thead><tr><th>厂商 / 产品</th><th>原币价格</th><th>采集或核验时间</th><th>来源</th></tr></thead>
      <tbody>{visible.slice(0,limit).map(r=><tr key={r.id}>
        <td><strong>{clouds[r.provider]||r.provider} · {r.sku}</strong><small>{r.note}</small></td>
        <td>{r.currency} {r.values.map(n=>Number(n.toFixed(7))).join(' / ')}<small>
          {extras[r.field]?'每'+extras[r.field][1]+(r.field==='zones'?'每月':''):r.field==='asr'?'每分钟':r.field==='ai'?'输入 / 输出，每百万 Token':r.field==='compute'||r.field==='db'?'按档位，月单价':r.field==='gw'?(r.requests?'每百万次':'每节点每月'):['lb','waf','redis','vector'].includes(r.field)?'每月':r.field==='storage'?'每 GB 或 GiB 每月':'每 GB'}
          {r.steps && ' · 分界 '+r.steps.join(' / ')+(extras[r.field]?.[1]||(r.requests?' 百万次':' GB'))}{r.free && ' · 含 '+r.free+(r.requests?' 百万次':' GB')}{r.base && ' · 固定费 '+r.base}
        </small></td>
        <td>{stamp(r.at)}{!pinned && feed.failed.includes(r.source) && <small className="quote-needed">更新失败，沿用上次</small>}</td>
        <td><Source quote={r}/></td>
      </tr>)}</tbody>
    </table>
  </div>
    {limit<visible.length && <button className="btn btn-ghost btn-block" onClick={()=>setLimit(limit+24)}>继续查看 · 余 {visible.length-limit} 条</button>}
    {!visible.length && <p>未找到匹配报价，请切换服务类型或关键词。</p>}
  </>
}

export default function Vendors() {
  const {confirmed,market,quotes,feed,refreshing,pinned,feedError,refreshQuotes,adoptQuotes,setPage}=useApp()
  const {vendorTab:tab,setVendorTab:setTab}=useApp()
  const updating=refreshing || feed.refreshing
  return <div className="page vendors-page">
    <div className="page-heading">
      <div><h1>云与 AI 厂商对比</h1>
        <p>用同一份业务需求核对单价、月度费用与报价范围。</p></div>
      <button className="btn btn-primary" onClick={()=>setPage(confirmed?'investment':'cost')}>{confirmed?'返回选型与测算':'前往成本模拟器'} <Icon name="ArrowRight" size={16}/></button>
    </div>
    <Card className="plan-panel">
      <div className="compare-head">
        <div className="page-tabs">{groups.map((g,i)=><button key={g} aria-pressed={tab===i} className={tab===i?'active':''} onClick={()=>setTab(i)}>{g}</button>)}</div>
        <button className="btn btn-secondary btn-sm" disabled={updating} onClick={refreshQuotes}><Icon name="RotateCcw" size={14}/>{updating?'更新中…':'刷新报价'}</button>
      </div>
      <div className="quote-meta">
        <Badge tone={feed.failed.length?'amber':'blue'}>{feed.attempted?'目录查询 '+stamp(feed.attempted):'内置核验快照'}</Badge>
        {feed.failed.includes('fx') && <span className="quote-needed">汇率更新失败</span>}
        {quotes && <a href={quotes.fx.url} rel="noreferrer" target="_blank">USD 1 = ¥{quotes.fx.cny} · {quotes.fx.date} ↗</a>}
                {tab===2 && <span>每 6 小时按需更新，手动刷新间隔 60 秒</span>}
        {feedError?<span role="status">{feedError}</span>:feed.failed.length>0 && <button className="plain quote-needed" onClick={()=>setTab(2)}>{feed.failed.length} 个来源沿用上次价格 ›</button>}
      </div>
      {(pinned||!market) && <div className="quote-tools"><span>{pinned?'当前方案已锁定历史报价。':'旧版方案使用历史单价，切换后需重新核对。'}</span><button className="btn btn-secondary btn-sm" onClick={adoptQuotes}>应用当前目录</button></div>}
      {market && (tab===0?<CloudList/>:tab===1?<ModelList/>:<Sources/>)}
    </Card>
    <Disclaimer text="厂商公开价、第三方模型目录和人工核验快照分别标明来源。汇率采用 Frankfurter 参考值。不同区域和合同可能适用不同单价，计价以实际购买页为准。"/>
  </div>
}
