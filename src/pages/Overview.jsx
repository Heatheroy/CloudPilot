import React,{useState} from 'react'
import { ArrowRight,Send,Waypoints,Database,ClipboardCheck,ShieldCheck } from 'lucide-react'
import {useApp} from '../store/AppContext.jsx'
import { DesignPanel,DesignEditor } from '../components/DesignPanel.jsx'
import Architecture from './Architecture.jsx'
import {Card} from '../components/UI.jsx'
import {AI_CAPABILITY_LIBRARY as library} from '../lib/catalog.js'
import {taskName} from '../lib/journey.js'
import {extras} from '../lib/extras.js'

export function BusinessRoute(){
  const {blueprint:b,effectiveRequirements:r,overrides}=useApp()
  return <div className="business-route">
    <div className="logic-entry">
      <strong>{b.entry}</strong><ArrowRight size={16}/><span>{b.access}</span>
      <ArrowRight size={16}/><span>{r.aiNeeds.length?'任务编排与分流':'应用服务'}</span>
    </div>
    <div className="logic-head"><span>业务模块</span><span><Database size={15}/> 数据输入</span><span><Waypoints size={15}/> 处理逻辑</span><span><ClipboardCheck size={15}/> 输出与验收</span></div>
    {b.flows.map(f=><div className={'logic-line '+(f.primary?'priority':'')} key={f.name}>
      <strong>{f.name}{f.primary&&<small>优先试点</small>}</strong>
      <span>{f.input}<small>{f.source}</small></span><span>{f.process}<small>{f.quantity}</small></span><span>{f.output}<small>{f.metric}</small></span>
    </div>)}
    <div className="report-text">{r.workflow&&<div>流程与时效 · {r.workflow}</div>}
      {r.dataAccess&&<div>接入条件 · {r.dataAccess}</div>}
      <div>验证计划 · {b.validation}</div>
      {r.goal&&<div>业务目标 · {r.goal}</div>}
    </div>
    <div className="logic-foot"><ShieldCheck size={18}/><div>{b.guard}{r.boundary&&<div>业务约束 · {r.boundary}</div>}</div></div>
    {!!Object.keys(overrides.extras||{}).length&&<small>配套服务 · {Object.keys(overrides.extras).map(k=>extras[k][0]).join('、')}</small>}
  </div>
}

export default function Overview(){
  const {design,designing,market,interview,confirmed,effectiveRequirements:r,sendMessage,busy,messages,patchRequirements,setPage,mode,setMode}=useApp()
  const [draft,write]=useState('')
  const [start]=useState(messages.length)
  const unanswered=interview.list.filter(x=>!x.known)
  function send(){
    if(!draft.trim()||busy)return
    sendMessage(draft)
    write('')
  }
  return <div className="page">
    <div className="page-heading"><div><h1>确认技术路线</h1>
      <p>先核对数据从哪里来、交给谁处理、怎样验收。确认后再匹配厂商和报价。</p></div>
      <button className="btn btn-secondary" onClick={()=>setPage('assistant','form')}>调整需求</button>
    </div>
    {market&&<DesignEditor/>}
    {design?<DesignPanel/>:!designing&&<>
    <Card className="plan-panel">
      <div className="row-between"><h2>基础路线 · 规则估算</h2><span className="muted small">{confirmed?'已确认':'讨论稿'} · {r.region||'服务市场待确认'}</span></div>
      <p className="report-text">现有系统　{r.techBase||'待确认'}　 ·　月业务量　{r.workload||'按月活推算'}</p>
      <BusinessRoute/>
      <div className="route-options">
        <b>本期范围</b>
        <div className="ai-need-tags">{Object.keys(library).map(n=>{
          const on=r.aiNeeds.includes(n)
          return <button disabled={busy} className={'select-tag '+(on?'on':'')} key={n} aria-pressed={on}
            onClick={()=>patchRequirements({aiNeeds:on?r.aiNeeds.filter(s=>s!==n):[...r.aiNeeds,n]})}>{on?'✓ ':'＋ '}{taskName(n)}</button>
        })}</div>
        <b>运行方式</b>
        <div className="mode-switch">{['economy','balanced','growth'].map((m,i)=><button key={m} aria-pressed={mode===m} className={mode===m?'active':''}
          onClick={()=>setMode(m)}>{['轻量试点','双实例容灾','弹性扩展'][i]}</button>)}</div>
      </div>
      <p className="report-note">{mode==='economy'?'单实例起步，先验证效果，需接受单点风险。':'多实例与负载均衡，搭配托管数据库、对象存储和访问控制。'}{r.aiNeeds.some(n=>/知识库/.test(n))&&(mode==='economy'?' 先用现有数据库做小规模检索。':' 单独部署向量检索。')}</p>
    </Card>
    <Card className="plan-panel">
      <h2>和 AI 讨论架构</h2>
      <p className="report-text">可以补充数据来源、时效要求或审批规则，查看路线如何调整。</p>
      {messages.slice(start).map((m,i)=><p className="route-dialogue" key={i}><b>{m.role==='user'?'你':'顾问'}　</b>{m.content||'正在分析调整…'}</p>)}
      <div className="intake-composer"><textarea aria-label="讨论技术架构" value={draft} maxLength={3000} onChange={e=>write(e.target.value)}
        onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();send()}}}
        placeholder="例如，先去掉投流，增加知识库，退款由人工审批。"/>
        <div className="row-between"><small>仅发送脱敏内容，修改后请核对上方路线。</small>
          <button disabled={!draft.trim()||busy} className="btn btn-secondary btn-sm" onClick={send}><Send size={14}/>发送</button></div>
      </div>
      {unanswered.length>0&&<p className="report-note">尚未确认 · {unanswered.map(x=>x.label).join('、')}。可返回诊断补充，缺少投入时仅估算服务费用。</p>}
    </Card>
    <Architecture neutral/></>}
  </div>
}
