import React from 'react'
import { Check, ChevronRight } from 'lucide-react'
import { useApp } from '../store/AppContext.jsx'
export default function Steps(){
  const {page,resumePage,setPage,hasPlan,confirmed,interview,busy}=useApp()
  const steps=[
    ['assistant','需求诊断',hasPlan?interview.count+' 项已记录':'业务、投入与目标',true],
    ['overview','架构确认',confirmed?'路线已确认':'讨论流程与边界',interview.canReview],
    ['investment','选型与测算','比较厂商与收益',confirmed],
    ['report','决策报告','核对结论与导出',confirmed]
  ]
  const current=page==='home'?(hasPlan?resumePage:'assistant'):page
  const idx=steps.findIndex(s=>s[0]===current)
  return <nav className="steps no-print" aria-label="方案评估流程">
    {steps.map(([key,label,detail,enabled],i)=><React.Fragment key={key}>
      {i>0 && <ChevronRight className="step-arrow" size={16}/>}
      <button className={i<idx?'done':''} aria-current={current===key?'step':undefined}
        disabled={!enabled||busy} onClick={()=>setPage(key)}>
        <span className="step-index">{i<idx?<Check size={15}/>:i+1}</span>
        <span><b>{label}</b><small>{detail}</small><em>{['了解现状','讨论路线','比较成本','导出报告'][i]}</em></span>
      </button>
    </React.Fragment>)}
  </nav>
}
