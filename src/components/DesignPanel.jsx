import {localDesign} from '../lib/continuity.js'
import {designPatterns} from '../lib/patterns.js'
import React,{useState,useRef,useId} from 'react'
import {Sparkles,Undo2,Download,ZoomIn,ZoomOut,ArrowRight,LoaderCircle} from 'lucide-react'
import {useApp} from '../store/AppContext.jsx'
import {graphLayout} from '../lib/graph.js'
import {zones,kinds,billId} from '../lib/solution.js'
import {yen} from '../lib/summary.js'
import './design.css'

const palette={local:'#087965',cloud:'#3554d4',external:'#855027'}
const color=n=>n.kind.startsWith('ai-')?'#7743c6':palette[n.zone]
const tag=n=>n.host?'环境待核':kinds[n.kind]||'新增'
const number=i=>String(i+1).padStart(2,'0')
export function DesignGraph({design,compact=false,focus,select,zoom=1,svgRef}){
  const {points,paths,width,height}=graphLayout(design)
  const marker='tip'+useId().replace(/:/g,'')
  return <div className={compact?'dg-print':'dg-view'}>
    <svg ref={svgRef} xmlns="http://www.w3.org/2000/svg" viewBox={'0 0 '+width+' '+height} width={width} height={height}
      style={compact?{width:'100%',height:'auto',maxHeight:590}:{width:width*zoom,height:height*zoom}} aria-label={design.title}>
      <defs>{['#94a4c4','#465ae8'].map((c,i)=><marker id={marker+i} key={i} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill={c}/></marker>)}</defs>
      {design.edges.map((e,i)=>{
        const active=e.from===focus||e.to===focus
        return <path key={i} d={paths[i]} stroke={active?'#465ae8':'#94a4c4'} fill="none" strokeWidth={active?2.5:1.6} strokeLinejoin="round" markerEnd={'url(#'+marker+Number(active)+')'}><title>{e.label}</title></path>
      })}
      {design.nodes.map((n,i)=>{
        const {x,y}=points[i], c=color(n), selected=focus===i
        return <g key={n.id} transform={'translate('+x+','+y+')'} fontFamily="system-ui,sans-serif" role={select?'button':undefined}
          aria-label={n.name} tabIndex={select?0:undefined} style={{cursor:select?'pointer':'default'}}
          onClick={()=>select?.(i)} onKeyDown={e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();select?.(i)}}}>
          <title>{n.name+' · '+n.why}</title>
          <rect width="160" height="68" rx="12" fill={selected?'#eef2ff':'white'} stroke={selected?c:'#c9d5ec'} strokeWidth={selected?2:1}/>
          <circle cx="16" cy="19" r="4" fill={c}/>
          <text x="26" y="23" fontSize="11" fill={c}>{zones[n.zone]} · {tag(n)}</text>
          <text x="145" y="23" textAnchor="end" fill="#7182a3" fontSize="11">{number(i)}</text>
          <text x="13" y="49" fontWeight="600" fontSize="13" fill="#182c50">{n.name.length>10?n.name.slice(0,9)+'…':n.name}</text>
        </g>
      })}
    </svg>
  </div>
}

export function DesignEditor(){
  const {effectiveRequirements,citations,design,useLocalDraft,generateDesign,busy,designing,stopGenerating,designError,prior,undoDesign,change}=useApp()
  const preview=designing&&!design?localDesign(effectiveRequirements,citations):null
  const [input,type]=useState('')
  const names=d=>d.nodes.map(n=>n.name)
  const diff=(a,b)=>names(a).filter(n=>!names(b).includes(n))
  async function submit(){if(await generateDesign(input.trim()))type('')}
  return <section className="card plan-panel dg-editor">
    <div className="row-between"><h2><Sparkles size={18}/> {design?'调整架构':'AI 架构设计'}</h2>
      {prior&&<button disabled={busy} className="plain" onClick={undoDesign}><Undo2 size={15}/> 撤销上次调整</button>}</div>
    {designing?<div className="row-between"><p role="status"><LoaderCircle size={16} className="dg-spin"/> 正在设计数据流并校验业务约束，通常需要几十秒…</p>{!design&&<button className="plain" onClick={useLocalDraft}>立即使用规则草案</button>}<button className="plain" onClick={stopGenerating}>取消生成</button></div>:<>
      <div className="dg-input"><textarea aria-label="架构修改意见" maxLength={800} rows={2} value={input} onChange={e=>type(e.target.value)} placeholder="例如，复用现有数据库，断网时仍要能在厂内预警。"/>
        <button className="btn btn-primary" disabled={busy} onClick={submit}>{design?input.trim()?'按意见修改':'重新设计':'生成 AI 架构'} <ArrowRight size={16}/></button></div>
      <small>将向 AI 发送需求、当前架构及意见，请先脱敏。变更预算或服务范围请返回需求诊断。{!design&&'也可以直接确认下方基础路线。'}</small>
    </>}
    {preview&&<div><p className="report-note">规则草案预览 · {preview.summary} AI 返回后将更新此预览，立即采用会停止等待。</p><DesignGraph design={preview} compact/></div>}
    {designError&&<p role="alert" className="loss">{designError} 未替换原方案。</p>}
    {prior&&design&&<div className="dg-diff">{change&&<div>本次意见　{change}</div>}新增　{diff(design,prior.design).join('、')||'无'}　／　移除　{diff(prior.design,design).join('、')||'无'}。请核对数据流及待询价项。</div>}
  </section>
}

export function DesignPanel(){
  const {design,confirmed,cost,effectiveRequirements:req,citations}=useApp()
  const [idx,select]=useState(0)
  const [zoom,size]=useState(1)
  const svg=useRef()
  const nodes=design.nodes
  const focus=nodes[idx]?idx:0
  const node=nodes[focus]
  function amount(n){
    const line=cost.lines.find(l=>l.id===billId(n))
    return line?line.missing?'待询价':yen(line.amount)+' / 月':n.kind==='reuse'?'复用 · 核对余量':'随系统实施'
  }
  function download(){
    const link=document.createElement('a')
    link.download='CloudPilot-架构.svg'
    link.href=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg.current)],{type:'image/svg+xml'}))
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),5000)
  }
  return <section className="card plan-panel dg-panel">
    <div className="row-between"><h2>{design.title}</h2><span className="dg-state">{confirmed?'已确认':'待确认'} · {nodes.length} 个组件</span></div>
    {design.origin==='local'&&<p role="status" className="report-note">规则草案 · 尚未经 AI 复核。按当前需求和行业实践生成，可直接确认并测算，也可返回架构确认点「重新设计」。</p>}
    <p className="report-text">{design.summary}</p>
    {design.notes&&<p className="report-note">已提交的调整意见　{design.notes}</p>}
    <div className="dg-main">
      <div className="dg-map">
        <div className="dg-tool">{Object.entries(zones).map(([id,name])=><span key={id} style={{color:palette[id]}}>● {name}</span>)}<span style={{color:'#7743c6'}}>● AI</span>
          <button aria-label="缩小" onClick={()=>size(Math.max(.5,zoom-.15))}><ZoomOut size={16}/></button>
          <button aria-label="放大" onClick={()=>size(Math.min(1.9,zoom+.15))}><ZoomIn size={16}/></button>
          <button onClick={download}><Download size={15}/> SVG</button></div>
        <DesignGraph {...{design,focus,select,zoom}} svgRef={svg}/>
      </div>
      <aside className="dg-side">
        <small style={{color:color(node)}}>{number(focus)}　{zones[node.zone]} · {tag(node)}</small>
        <h3>{node.name}</h3>
        <p>{node.why}</p>
        <strong>{amount(node)}</strong>
        {['from','to'].map(dir=>{
          const links=design.edges.filter(e=>e[dir]===focus)
          return links.length>0&&<div key={dir}><h4>{dir==='from'?'流向':'来自'}</h4>{links.map((e,i)=>{
            const j=dir==='from'?e.to:e.from
            return <button key={i} onClick={()=>select(j)}>{number(j)}　{nodes[j].name}<small>{e.label}</small></button>
          })}</div>
        })}
      </aside>
    </div>
    <div className="row-between"><h3>资源清单</h3><b>已报价 {yen(cost.monthly)} / 月{cost.partial?' · 另有 '+cost.missing.length+' 项待询价':''}</b></div>
    {cost.lines.some(l=>!nodes.some(n=>billId(n)===l.id))&&
      <p className="report-note">另计配套服务　{cost.lines.filter(l=>!nodes.some(n=>billId(n)===l.id)).map(l=>l.name+' '+(l.missing?'待询价':yen(l.amount))).join('、')}</p>}
    <div className="dg-list">{nodes.map((n,i)=>{
      const line=cost.lines.find(l=>l.id===billId(n))
      return <button key={n.id} aria-pressed={i===focus} onClick={()=>select(i)}>
        <b>{number(i)}　{n.name}</b><span>{zones[n.zone]} · {tag(n)}</span>
        <span>{line?[line.quote?.sku||line.name,line.qty+' '+line.unit].join(' · '):n.why}</span><strong>{amount(n)}</strong>
      </button>
    })}</div>
    <small>复用和流程节点不单列新增云费。硬件采购、开发和维护需另核。附加服务按成本模拟器设置另计，报价不代表地域及性能已验证。</small>
    <h3>试点前需验证</h3>
    <ul>{design.checks.map((v,i)=><li key={i}>{v}</li>)}</ul>
    {designPatterns(req,citations).map(p=><p className="report-note" key={p.id}>{p.method} <a className="quote-link" target="_blank" rel="noreferrer" href={p.url}>参考 {p.company} ↗</a></p>)}
    {req.boundary&&<p className="report-note">业务约束　{req.boundary}</p>}
  </section>
}
