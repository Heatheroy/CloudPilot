import { Account } from '../lib/Identity.jsx'
import React, {useEffect,useRef,useState} from 'react'
import { House, Plus, Save, X, Menu, ChevronRight, CircleCheck } from 'lucide-react'
import { PAGES, useApp } from '../store/AppContext.jsx'
import { BrandMark, Icon } from './Icons.jsx'
import {StepActions} from './StepActions.jsx'
import {demoCases} from '../data/demoCases.js'
import Steps from './Steps.jsx'
import { yen } from '../lib/summary.js'

const icons = {home:'LayoutDashboard',projects:'FolderOpen',assistant:'Bot',overview:'Layers3',
  practices:'BookOpen',vendors:'GitCompareArrows',cost:'Calculator',investment:'TrendingUp',report:'FileText'}

function Sidebar({navigate}) {
  const {page,cost,hasPlan,aiStatus,busy,activeCase,confirmed,interview}=useApp()
  return <>
    <button className="sidebar-brand" onClick={()=>navigate('home')}>
      <BrandMark size={35}/><div><strong>CloudPilot</strong><span>云与 AI 决策助手</span></div>
    </button>
    <nav className="sidebar-nav" aria-label="主导航">
      {['工作空间','方案评估','工具'].map(group=><div className="nav-group" key={group}>
        <div className="nav-group-label">{group}</div>
        {PAGES.filter(p=>p.group===group).map(p=>{
          const active=page===p.key
          return <button key={p.key} disabled={((p.key==='investment'||p.key==='report')&&!confirmed)||(p.key==='overview'&&!interview.canReview)} className={'nav-item '+(active?'active':'')} aria-current={active?'page':undefined} onClick={()=>navigate(p.key)}>
            <Icon name={icons[p.key]} size={18}/>{p.label}
            {busy && p.key==='assistant' && <span className="live-dot thinking"/>}
          </button>
        })}
      </div>)}
    </nav>
    <div className="sidebar-bottom">
      {hasPlan && confirmed && <button className="sidebar-mini-card" onClick={()=>navigate('cost')}>
        <span className="mini-card-top">{activeCase?'示例 · ':''}{cost.assumption.vendor} · {cost.assumption.mode}</span>
        <div className="mini-card-value">{yen(cost.monthly)}</div>
        <div className="mini-card-sub">{cost.partial?'月度小计 · '+cost.missing.length+' 项待询价':'预估月费'}</div>
      </button>}
      <button className="advisor-link" onClick={()=>navigate('assistant')}><span className={'live-dot '+(aiStatus.enabled?'':'demo')}/>{aiStatus.enabled?'咨询 AI 顾问':aiStatus.mode}<ChevronRight size={14}/></button>
    </div>
  </>
}

function SaveDialog(){
  const {project,saveProject,setSaveOpen,activeCase,cost,confirmed,effectiveRequirements:req}=useApp()
  const [name,rename]=useState(project?.title||[req.industry||'企业',...(confirmed?[cost.assumption.vendor,cost.assumption.mode]:['需求草稿'])].join(' · ').slice(0,80))
  const [error,setError]=useState('')
  const [waiting,setWaiting]=useState(false)
  const ref=useRef(null)
  useEffect(()=>{const d=ref.current; d.showModal();return ()=>d.close()},[])
  async function save(copy){
    if(waiting || !name.trim())return
    setWaiting(true)
    try {await saveProject(name.trim(),copy);setSaveOpen(false)}
    catch(e){setError(e.message);setWaiting(false)}
  }
  return <dialog className="save-dialog" ref={ref} aria-labelledby="save-heading" onCancel={e=>{e.preventDefault();if(!waiting)setSaveOpen(false)}}>
    <form onSubmit={e=>{e.preventDefault();save(false)}}>
      <div className="row-between"><h2 id="save-heading">{project?'更新方案':'保存方案'}</h2><button type="button" className="plain" disabled={waiting} aria-label="关闭" onClick={()=>setSaveOpen(false)}><X size={19}/></button></div>
      <p>{activeCase?'包含示例数据。':''}保存当前需求、报价和测算结果，之后可在「我的方案」中继续编辑。</p>
      <label>方案名称<input className="project-title" maxLength={80} value={name} autoFocus onChange={e=>rename(e.target.value)}/></label>
      {error && <p role="alert">{error}</p>}
      <div className="heading-actions">{project && <button type="button" className="btn btn-secondary" disabled={waiting||!name.trim()} onClick={()=>save(true)}>另存为新方案</button>}
        <button className="btn btn-primary" disabled={waiting||!name.trim()}>{waiting?'保存中…':project?'更新方案':'确认保存'}</button></div>
    </form>
  </dialog>
}

export function Shell({children}){
  const {page,setPage,hasPlan,cost,activeCase,dirty,confirmed,project,setSaveOpen,saveOpen,resetAll,busy}=useApp()
  const menu=useRef(null)
  const demo=demoCases.find(d=>d.id===activeCase)
  const current=PAGES.find(p=>p.key===page)
  const navigate=key=>{menu.current?.close();setPage(key)}
  useEffect(()=>{document.title=current.label+' · CloudPilot'},[current])
  return <div className="app-shell">
    <aside className="sidebar"><Sidebar navigate={navigate}/></aside>
    <dialog ref={menu} className="nav-dialog" aria-label="导航" onClick={e=>{if(e.target===menu.current)menu.current.close()}}>
      <aside className="sidebar mobile"><button className="plain dismiss" aria-label="关闭菜单" onClick={()=>menu.current.close()}><X size={19}/></button><Sidebar navigate={navigate}/></aside>
    </dialog>
    <div className="main-wrap">
      <header className="topbar">
        <div className="topbar-left">
          <button className="mobile-menu" onClick={()=>menu.current.showModal()} aria-label="打开菜单"><Menu size={21}/></button>
          {page!=='home' && <button className="plain go-home" aria-label="回到首页" title="回到首页，保留当前方案" onClick={()=>navigate('home')}><House size={17}/><span>首页</span></button>}
          <div className="crumb"><span>{current.group}</span><ChevronRight size={14}/><strong>{current.label}</strong>
            {page==='cost' && <small className="mobile-total">{cost.partial?'小计':'月费'} {yen(cost.monthly)}</small>}</div>
        </div>
        <div className="topbar-right">
          {hasPlan && <>
            <span className="plan-name">{project?.title || (activeCase?'示例方案':confirmed?'当前方案':'评估草稿')}</span>
            <span className="save-state" role="status">{dirty?'未保存':project?<><CircleCheck size={14}/>已保存</>:null}</span>
            <button className="btn btn-sm btn-primary" disabled={busy} onClick={()=>setSaveOpen(true)}><Save size={15}/>{project?'更新方案':'保存方案'}</button>
            <button className="plain new-plan" title="新建方案" aria-label="新建方案" onClick={()=>resetAll()}><Plus size={18}/></button>
          </>}
          <Account busy={busy}/>
        </div>
      </header>
      <main className={'main-content '+(current.group==='方案评估'?'assessment':'')} key={page}>
        {current.group==='方案评估' && <><Steps/>
          {demo && <div className="example-guide no-print">
            <b>示例 · {demo.title}</b>
            <span>{demo.guide[page]}</span>
          </div>}
        </>}
        {children}
        {current.group==='方案评估' && <StepActions/>}
      </main>
    </div>
    {saveOpen && <SaveDialog/>}
  </div>
}
