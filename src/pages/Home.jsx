import React,{ useState } from 'react'
import { Sparkles, ShieldCheck, ArrowRight, ChevronRight, Cloud, Cpu, Calculator, PenLine, BookOpen } from 'lucide-react'
import { useApp } from '../store/AppContext.jsx'
import { practices } from '../data/practices.js'
import { demoCases } from '../data/demoCases.js'
import { Icon } from '../components/Icons.jsx'
import { yen } from '../lib/summary.js'
import Steps from '../components/Steps.jsx'

export default function Home(){
  const {setPage,applyCase,analyzeText,busy,canReplace,hasPlan,confirmed,quotes,vendors,resetAll,resumePage,project,activeCase,cost,dirty}=useApp()
  const [text,setText]=useState('')
  function start(){
    if(!text.trim()||busy||!canReplace())return
    analyzeText(text)
    setPage('assistant')
  }
  const links=[
    [Cloud,'云服务比价',vendors.length+' 家云厂商','vendors',0],
    [Cpu,'AI 模型比价',(quotes?.models.length || '查看')+' 个模型报价','vendors',1],
    [Calculator,'成本模拟器','按业务量试算月费','cost'],
    [BookOpen,'行业最佳实践',practices.length+' 个案例与行业资讯','practices']
  ]
  return <div className="page home-page">
    {hasPlan && <div className="resume-plan card">
      <div><b>{project?.title||demoCases.find(c=>c.id===activeCase)?.title||'当前方案'}</b>
        <small>{confirmed?cost.assumption.vendor+' · '+(cost.partial?'已报价小计':'预计月费')+' '+yen(cost.monthly):'需求与架构草稿'}{dirty?' · 未保存':''}</small></div>
      <button className="btn btn-secondary btn-sm" onClick={()=>setPage(resumePage)}>继续当前方案 <ArrowRight size={15}/></button>
    </div>}
    <section className="hero">
      <img className="cloud-art" alt="" src="/cloud-stack.svg"/>
      <div className="hero-content">
        <div className="hero-kicker"><Sparkles size={16}/> AI 决策顾问</div>
        <h1>上云和用 AI，<span>值得投入吗？</span></h1>
        <p className="hero-sub">从你们的业务和想改善的流程说起。先一起确认技术路线，再比较厂商、成本与回报。</p>
        <div className="hero-input-wrap">
          <textarea aria-label="业务需求" value={text} maxLength={3000} rows={3}
            onChange={e=>setText(e.target.value)}
            onKeyDown={e=>{if(!e.nativeEvent.isComposing && e.key==='Enter'&&(e.metaKey||e.ctrlKey)) start()}}
            placeholder="例如，我们是一家电商公司，月活 3 万人，想用 AI 分担客服工作，每月预算 8,000 元。"/>
          <div className="hero-input-foot">
            <button className="plain" onClick={()=>{if(hasPlan){if(!canReplace())return;resetAll(true)}setPage('assistant','form')}}><PenLine size={15}/>手动填写需求</button>
            <button className="btn btn-primary" onClick={start} disabled={busy||!text.trim()}>{hasPlan?'开始新诊断':'开始诊断'} <ArrowRight size={16}/></button>
          </div>
        </div>
        <div className="hero-hint"><ShieldCheck size={15}/>业务描述会发送给 AI 分析，请隐去敏感信息。</div>
      </div>
    </section>
    <Steps/>
    <section>
      <div className="home-label"><h2>体验四步评估</h2><span>示例含模拟的经营与投入数据</span></div>
      <div className="case-grid">{demoCases.map(c=><button className={'case-card case-'+c.accent} key={c.id} onClick={()=>applyCase(c.id)}>
        <div className="case-top"><div className="case-icon"><Icon name={c.icon} size={21}/></div><h3>{c.title}</h3><ChevronRight size={17}/></div>
        <p>{c.subtitle.replaceAll(' + ',' · ')}</p>
        <div className="case-data"><span>月活 <b>{c.requirements.mau.toLocaleString('zh-CN')}</b></span><span>月预算 <b>{yen(c.requirements.budget)}</b></span></div>
      </button>)}</div>
    </section>
    <section>
      <div className="home-label"><h2>常用工具</h2></div>
      <div className="tool-links card">{links.map(([Symbol,title,detail,key,tab])=><button key={title} onClick={()=>setPage(key,tab)}>
        <Symbol size={22}/><span><strong>{title}</strong><small>{detail}</small></span><ChevronRight size={16}/>
      </button>)}</div>
    </section>
  </div>
}
