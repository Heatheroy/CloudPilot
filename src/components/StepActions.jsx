import React from 'react'
import { ArrowLeft, ArrowRight, Printer } from 'lucide-react'
import { useApp, PAGES } from '../store/AppContext.jsx'

export function StepActions(){
  const {page,setPage,hasPlan,interview,confirmRoute,busy,openDesign,backend,market,design}=useApp()
  const steps=PAGES.filter(p=>p.group==='方案评估')
  const idx=steps.findIndex(p=>p.key===page)
  if(idx<0 || (!hasPlan && idx>0))return null
  const last=idx===steps.length-1
  return <div className="step-actions no-print" aria-label="步骤操作">
    <button className="plain" onClick={()=>setPage(steps[idx-1]?.key||'home')}><ArrowLeft size={16}/>{idx?'上一步':'回首页'}</button>
    <span>第 {idx+1} / {steps.length} 步</span>
    {idx===0 && !interview.canReview && <small className="skip">先描述业务，现有系统可暂时跳过</small>}
    {idx===0&&interview.canReview&&interview.list.some(x=>x.key==='before'&&!x.known)&&<small className="skip">现有 IT 支出待填，可先看架构，回报待测算</small>}
    <button className="btn btn-primary" disabled={busy||!hasPlan||idx===0&&!interview.canReview}
      onClick={()=>last?window.print():idx===1?confirmRoute():idx===0?openDesign():setPage(steps[idx+1].key)}>
      {last?<><Printer size={16}/>打印完整报告 / PDF</>:<>{idx===1?(design?'确认架构，去选型':'使用基础路线，去选型'):idx===0&&!design&&market&&backend?.ai==='kimi'?'生成 AI 架构':idx===0&&!interview.ready?'预览技术路线':'下一步 · '+steps[idx+1].label}<ArrowRight size={16}/></>}
    </button>
  </div>
}
