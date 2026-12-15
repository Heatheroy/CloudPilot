import React,{useEffect,useState,useRef} from 'react'
import {ArrowUpRight,Bookmark,Check,RotateCcw} from 'lucide-react'
import {practices,reviewedOn} from '../data/practices.js'
import seed from '../data/news.json'
import {api} from '../lib/apiClient.js'
import {useApp} from '../store/AppContext.jsx'
import {Card} from '../components/UI.jsx'
import {Icon} from '../components/Icons.jsx'

const symbols={'制造业':'Factory','零售电商':'ShoppingBag','教育科技':'GraduationCap','金融科技':'Wallet','企业服务':'Boxes'}
function Original({item}){
  return <a className="practice-source" href={item.url} target="_blank" rel="noreferrer">{item.provider} 原文 <ArrowUpRight size={14}/></a>
}
export function PracticeLinks({report=false}){
  const {references,citations,setPage}=useApp()
  if(!references.length)return report?null:<button className="plain" onClick={()=>setPage('practices')}>从行业最佳实践中选择参考案例 ›</button>
  return <section className="practice-links">
    <div className="row-between">
      <h3>{citations.length?'已选参考案例':'相关行业实践'}</h3>
      <button className="plain no-print" onClick={()=>setPage('practices')}>选择引用 ›</button>
    </div>
    {references.map(item=><div key={item.id} className="citation">
      <b>{item.company} · {item.title}</b> <Original item={item}/>
      <p>{item.summary}</p><p>建议试点　{item.pilot}跟踪{item.metric}。</p>
    </div>)}
    <small>根据厂商原文整理，案例成效不参与本方案的收益计算。</small>
  </section>
}

function News(){
  const [state,setState]=useState({data:seed})
  const [loading,setLoading]=useState(false)
  const [source,choose]=useState('')
  const [query,search]=useState('')
  const serial=useRef(0)
  async function load(force=false){
    const id=++serial.current
    setLoading(true)
    try{
      const next=await api.news(force)
      if(id===serial.current)setState(next)
    }catch{
      if(id===serial.current)setState(old=>({...old,error:true}))
    }finally{if(id===serial.current)setLoading(false)}
  }
  useEffect(()=>{load();return ()=>{serial.current++}},[])
  const items=Object.values(state.data).flatMap(v=>v.items).sort((a,b)=>b.date.localeCompare(a.date))
  const visible=items.filter(i=>(!source||i.provider===source)&&i.title.toLowerCase().includes(query.toLowerCase().trim()))
  return <Card className="plan-panel">
    <div className="library-tools">
      <input aria-label="搜索资讯" type="search" placeholder="搜索资讯标题" value={query} onChange={e=>search(e.target.value)}/>
      <select aria-label="资讯来源" value={source} onChange={e=>choose(e.target.value)}>
        <option value="">全部来源</option>{[...new Set(items.map(i=>i.provider))].map(p=><option key={p}>{p}</option>)}
      </select>
      <button className="btn btn-secondary btn-sm" onClick={()=>load(true)} disabled={loading}><RotateCcw size={14}/>{loading?'更新中…':'刷新资讯'}</button>
    </div>
    <p className="report-note" role="status">{state.error?'服务不可用，显示最近快照。':state.last?'最近查询 '+new Date(state.last).toLocaleString('zh-CN'):'内置资讯快照'}　{visible.length} 条 · 6 小时按需更新，手动刷新间隔 60 秒</p>
    {!!state.failed?.length && <p className="quote-needed small">{state.failed.join('、')} 更新失败，保留上次内容。</p>}
    {visible.map(item=><a key={item.url} className="news-item" href={item.url} target="_blank" rel="noreferrer">
      <span><small>{item.provider}　{new Date(item.date).toLocaleDateString('zh-CN')}</small><b>{item.title}</b></span><ArrowUpRight size={16}/>
    </a>)}
    {!visible.length && <p>未找到资讯，请更换关键词或来源。</p>}
  </Card>
}

export default function Practices(){
  const {citations,setCitations,hasPlan,confirmed,setPage}=useApp()
  const [view,show]=useState('案例库')
  const [query,search]=useState('')
  const [industry,select]=useState('')
  const [vendor,pick]=useState('')
  const selected=practices.filter(p=>citations.includes(p.id))
  const items=practices.filter(p=>(!industry||p.industry===industry)&&(!vendor||p.provider===vendor)&&
    [p.industry,p.provider,p.company,p.title,p.summary,...p.tags].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  const matches=view==='已选对比'?selected:items
  function toggle(id){
    setCitations(old=>old.includes(id)?old.filter(k=>k!==id):old.length<3?[...old,id]:old)
  }
  return <div className="page practices">
    <div className="page-heading"><div><h1>行业最佳实践</h1>
      <p>从同行的实施路径中选出值得验证的做法。厂商案例与模拟方案分别展示。</p></div>
      {!hasPlan && !!selected.length && <button className="btn btn-primary" onClick={()=>setPage('assistant')}>带着案例开始诊断 ›</button>}
      {hasPlan && <button className="btn btn-secondary" onClick={()=>setPage(confirmed?'report':'assistant')}>{confirmed?'查看报告引用':'继续诊断'} ›</button>}
    </div>
    <div className="page-tabs">{['案例库','已选对比','行业资讯'].map((v,i)=>
      <button key={v} aria-pressed={view===v} onClick={()=>show(v)}>{v}{i===1?' ('+selected.length+')':''}</button>)}</div>
    {view==='行业资讯'?<News/>:<>
      {view==='案例库' && <div className="library-tools">
        <input type="search" aria-label="搜索案例" placeholder="搜索企业、业务或技术，如客服" value={query} onChange={e=>search(e.target.value)}/>
        {[[industry,select,'行业','industry'],[vendor,pick,'厂商','provider']].map(([v,set,label,key])=><select key={key} value={v} aria-label={label} onChange={e=>set(e.target.value)}>
          <option value="">全部{label}</option>{[...new Set(practices.map(p=>p[key]))].map(s=><option key={s}>{s}</option>)}
        </select>)}
        <button className="plain" onClick={()=>{search('');select('');pick('')}}>重置筛选</button>
      </div>}
      <div className="row-between library-note"><span>{matches.length} 个案例 · {reviewedOn} 整理</span>
        <span role="status">{selected.length?'已选 '+selected.length+' / 3，报告将引用所选案例':'最多选 3 个案例对比并引用，未选时按需求匹配'}</span></div>
      <div className={'library-grid '+(view==='已选对比'?'compared':'')}>
        {matches.map(p=>{
          const on=citations.includes(p.id)
          return <Card className={'library-card '+(on?'chosen':'')} key={p.id}>
            <div className="library-meta"><Icon name={symbols[p.industry]}/>{p.industry}<span>{p.provider}</span></div>
            <h2>{p.company}</h2><b>{p.title}</b>
            <p>{p.summary}</p>
            <div className="pilot"><strong>建议试点</strong><p>{p.pilot}</p><strong>观察指标</strong><p>{p.metric}</p></div>
            <div className="row-between"><Original item={p}/>
              <button aria-pressed={on} disabled={!on&&selected.length>=3} className="plain" onClick={()=>toggle(p.id)}>
                {on?<Check size={15}/>:<Bookmark size={15}/>}{on?'取消引用':'选入报告'}
              </button>
            </div>
          </Card>
        })}
      </div>
      {!matches.length && <Card className="plan-panel">{view==='已选对比'?'先从案例库选择要对比的企业。':'没有找到匹配的案例。'}
        <button className="plain" onClick={()=>{show('案例库');search('');select('');pick('')}}>查看全部案例 ›</button></Card>}

    </>}
  </div>
}
