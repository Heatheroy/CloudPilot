import React, { createContext, useContext, useMemo, useState, useRef, useEffect } from 'react'
import { demoCases, emptyRequirements } from '../data/demoCases.js'
import { api, apiAnalyze, apiChat, checkBackend } from '../lib/apiClient.js'
import { parseTextLocally } from '../lib/engine.js'
import { defaultOverrides, evaluate, extractedFields, validatePlan } from '../lib/decision.js'
import { singleValue, localInvestment, investmentFields, applyIntake } from '../lib/intake.js'
import { planningContext,selectTurn,withTurn } from '../lib/interview.js'
import { discovery,refine,preferred,route,advisorReply,advisorTurn } from '../lib/journey.js'
import { VENDOR_PRICES, AI_CAPABILITY_LIBRARY } from '../lib/catalog.js'
import seed from '../data/quotes.json'

import { localDesign } from '../lib/continuity.js'
import { validateSolution } from '../lib/solution.js'
import { defaults } from '../lib/market.js'
import { caseInvestment } from '../lib/investment.js'

const standardRates=manual=>Object.fromEntries(Object.entries(manual||{}).filter(([key])=>!key.includes('/custom-')))
const AppContext = createContext(null)
export const PAGES = [
  { key:'home', label:'工作台', group:'工作空间' },
  { key:'projects', label:'我的方案', group:'工作空间' },
  { key:'assistant', label:'AI 需求诊断', group:'方案评估' },
  { key:'overview', label:'架构确认', group:'方案评估' },
  { key:'vendors', label:'厂商对比', group:'工具' },
  { key:'cost', label:'成本模拟器', group:'工具' },
  { key:'practices', label:'行业最佳实践', group:'工具' },
  { key:'investment', label:'选型与测算', group:'方案评估' },
  { key:'report', label:'决策报告', group:'方案评估' },
]

const initial = { confirmed:false,skipped:[], requirements:emptyRequirements, overrides:defaultOverrides, mode:'balanced', vendor:'aliyun',
  shortlist:[], citations:[], investment:{}, market:defaults, activeCase:null, prices:null, priceNote:'' }
const greeting = { role:'assistant', content:'你们现在怎样开展业务，希望改善什么？我会根据你的回答追问现有流程、投入和期望回报，再一起确认技术路线。' }
const builtin = { prices:VENDOR_PRICES, priceNote:'' }

export function AppProvider({ children }) {
  const [page,show] = useState('home')
  const [resumePage,setResume]=useState('overview')
  useEffect(()=>{if(PAGES.some(p=>p.key===page && p.group==='方案评估'))setResume(page)},[page])
  const [formFirst,setFormFirst]=useState(false)
  const [vendorTab,setVendorTab]=useState(0)
  function setShortlist(value){
    setState(s=>{
      const list=typeof value==='function'?value(s.shortlist||[]):value
      return {...s,shortlist:list,vendor:list.length&&!list.includes(s.vendor)?list[0]:s.vendor}
    })
  }
  function setVendor(vendor){
    setState(s=>({...s,vendor,shortlist:s.shortlist?.length&&!s.shortlist.includes(vendor)?[...s.shortlist,vendor]:s.shortlist||[]}))
  }
  const [costTab,setCostTab]=useState('estimate')
  const [saveOpen,setSaveOpen]=useState(false)
  const [baseline,setBaseline]=useState(initial)
  function setPage(key,tab) {
    if (key==='assistant') setFormFirst(tab==='form')
    if (key==='vendors' && tab!=null) setVendorTab(tab)
    if (key==='cost') setCostTab(tab || 'estimate')
    if (page!==key) window.history.pushState({page:key},'')
    show(key)
    window.scrollTo(0,0)
  }
  useEffect(()=>{
    window.history.replaceState({page:'home'},'')
    const onBack=e=>show(PAGES.some(p=>p.key===e.state?.page)?e.state.page:'home')
    window.addEventListener('popstate',onBack)
    return ()=>window.removeEventListener('popstate',onBack)
  },[])
  const [state,setState] = useState(initial)
  const shortlist=state.shortlist||[]
  const [project,setProject] = useState(null)
  const catalog = builtin
  const [backend,setBackend] = useState(null)
  const [warning,setWarning] = useState('')
  const [feed,setFeed] = useState({version:'bundled',data:seed,failed:[]})
  const [pinned,setPinned] = useState(null)
  const [refreshing,setRefreshing] = useState(false)
  const [feedError,setFeedError] = useState('')
  async function refreshQuotes() {
    setRefreshing(true)
    try {
      const latest=await api.quotes(true)
      setFeed(latest)
      setFeedError('')
    } catch { setFeedError('刷新失败，继续使用原有价格。') }
    finally { setRefreshing(false) }
  }
  function adoptQuotes() {
    setPinned(null)
    setState(s=>({...s,prices:null,market:{...(s.market||defaults),version:feed.version},priceNote:s.market?s.priceNote:''}))
  }
  const [messages,setMessages] = useState([greeting])
  const [busy,setBusy] = useState(false)
  const abortRef = useRef(null)
  const revision = useRef(0)
  const live = backend?.ai !== 'mock'
  const aiStatus = {
    enabled:live && !warning, mode:warning || !live ? 'AI 暂不可用' : 'AI 决策助手',
    detail:warning || (live ? '仅发送诊断描述、本轮问题及业务需求摘要、最近对话。' : '按关键词解析，可手动补全需求。'),
  }

  useEffect(() => {
    let active = true
    checkBackend().then(async health => {
      if (!active) return
      if (!health?.adapters) { setWarning('后端未连接，当前仅支持本地测算。'); return }
      setBackend(health.adapters)

    })
    return () => { active = false; abortRef.current?.abort() }
  }, [])
  useEffect(() => { window.scrollTo(0,0) }, [page])
  useEffect(()=>{
    if (!backend) return
    let active=true
    let timer
    async function poll() {
      try {
        const next=await api.quotes()
        if (!active) return
        setFeed(next)
        setFeedError('')
        timer=setTimeout(poll,next.refreshing?3000:3600000)
      } catch { if (active) {setFeedError('未连接价格服务，沿用最近快照。'); timer=setTimeout(poll,60000)} }
    }
    poll()
    return ()=>{active=false;clearTimeout(timer)}
  },[backend])
  const applied = pinned || feed
  const plan = useMemo(() => state.market ? {...state,market:{...state.market,version:applied.version}} : state, [state,applied.version])
  const result = useMemo(() => evaluate(plan,applied.data), [plan,applied.data])
  const interview=withTurn(discovery(result.effectiveRequirements,state.investment,state.skipped),messages.at(-1)?.topic)
  const ranked=preferred(result.vendors,result.effectiveRequirements)
  const blueprint=route(result.effectiveRequirements)
  const needsReview=['investment','report'].includes(page)&&!state.confirmed
  const visiblePage=(page==='overview'||needsReview)&&!interview.canReview?'assistant':needsReview?'overview':page
  const [designing,setDesigning]=useState(false)
  const [designError,setDesignError]=useState('')
  const [prior,setPrior]=useState(null)
  const [change,setChange]=useState('')
  async function generateDesign(instruction=''){
    if(busy||!state.market)return false
    const controller=new AbortController()
    abortRef.current=controller
    setBusy(true)
    setDesigning(true)
    setDesignError('')
    try {
      let design
      try{
        const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(97000)])
        const response=await api.design({requirements:result.effectiveRequirements,design:state.design,instruction,citations:state.citations},signal)
        design=validateSolution(response.design,result.effectiveRequirements)
      }catch(error){
        if(controller.signal.aborted||state.design||instruction)throw error
        design=localDesign(result.effectiveRequirements,state.citations)
      }
      if(controller.signal.aborted)return false
      if(latest.current.requirements!==state.requirements||latest.current.overrides!==state.overrides){
        setDesignError('需求或用量已变更，请重新生成。')
        return false
      }
      setPrior(state.design?{design:state.design,manual:state.market.manual}:null)
      setChange(instruction)
      setState(s=>({...s,design,confirmed:false,market:{...s.market,manual:standardRates(s.market.manual)}}))
      return true
    }catch(error){
      if(!controller.signal.aborted)setDesignError(error.message)
      return false
    }finally{
      if(abortRef.current===controller){
        abortRef.current=null
        setBusy(false)
        setDesigning(false)
      }
    }
  }
  function undoDesign(){
    if(!prior||busy)return
    setState(s=>({...s,confirmed:false,design:prior.design,market:{...s.market,manual:prior.manual}}))
    setPrior(null)
    setChange('')
    setDesignError('')
  }
  function useLocalDraft(){
    if(state.design||!state.market)return
    abortRef.current?.abort()
    setDesignError('')
    const design=localDesign(result.effectiveRequirements,state.citations)
    setState(s=>({...s,design,confirmed:false}))
  }
  function openDesign(){
    setPage('overview')
    if(!state.design&&state.market){if(backend?.ai==='kimi')generateDesign();else useLocalDraft()}
  }
  function confirmRoute(){
    if(busy||!interview.canReview)return
    setState(s=>({...s,confirmed:true,vendor:s.shortlist?.length||s.confirmed||s.activeCase||!s.market?s.vendor:ranked[0].key}))
    setPage('investment')
  }
  function skipQuestion(){
    const q=interview.next
    if(!q||q.key==='scenario'||busy)return
    const skipped=[...new Set([...state.skipped,q.key])]
    const next=discovery(result.effectiveRequirements,state.investment,skipped).next
    setField('skipped')(skipped)
    setMessages(m=>[...m,{role:'assistant',topic:next?.key,content:'已将「'+q.label+'」标为待确认。'+(next?.question||'现在可以查看技术路线。'),private:true}])
  }
  const dirty = useMemo(()=>state!==baseline && JSON.stringify(state)!==JSON.stringify(baseline),[state,baseline])
  const hasPlan = Boolean(project || state.activeCase || (dirty &&
    Object.keys(initial).some(key=>key!=='citations' && state[key]!==initial[key])))
  const canReplace=()=>!dirty || !hasPlan || window.confirm('当前方案尚未保存。继续将替换本次修改，确定继续吗？')
  useEffect(()=>{
    if (!dirty || !hasPlan) return
    const warn=e=>{e.preventDefault();e.returnValue=''}
    window.addEventListener('beforeunload',warn)
    return ()=>window.removeEventListener('beforeunload',warn)
  },[dirty,hasPlan])
  const setField = key => value => setState(s => ({ ...s, [key]:typeof value === 'function' ? value(s[key]) : value }))
  const patchRequirements = patch => {
    setPrior(null)
    setChange('')
    setDesignError('')
    setState(s => ({
      ...s,design:undefined,
      confirmed:false, requirements:{ ...s.requirements,...('budget' in patch&&{budgetScope:'',pendingBudget:''}),...patch },
      overrides:{ ...s.overrides, ...('mau' in patch && {mau:null}), ...('budget' in patch && {budget:null}) },
    }))
  }

  function replace(next, message, saved = null) {
    setDesigning(false)
    setPrior(null)
    setChange('')
    setDesignError('')
    revision.current++
    abortRef.current?.abort()
    abortRef.current = null
    setBusy(false)
    setIntake(null)
    setCollecting(false)
    setPinned(null)
    setBaseline(next)
    setCostTab('estimate')
    setVendorTab(0)
    setResume(next.activeCase && !saved ? 'assistant':'overview')
    setState(next)
    setProject(saved)
    setMessages([message ? { role:'assistant',content:message } : greeting])
  }
  function applyCase(id) {
    if (!canReplace()) return
    const item = demoCases.find(c => c.id === id)
    const {vendor,mode,model,overrides}=item.preset
    replace({ ...initial, vendor,mode,market:{...defaults,model},overrides:{...defaultOverrides,...overrides},
      requirements:{...item.requirements,workload:id==='aiedu'?'每月语音 2000 分钟':id==='manufacturing'?'200 台设备，日均 500 万条':'大促峰值 4 倍，按月活推算',priority:'',dataAccess:id==='manufacturing'?'内网接口':'业务接口',workflow:id==='manufacturing'?'设备数据按小时聚合':'实时交互',region:id==='manufacturing'?'中国大陆':'北美试点',
        boundary:id==='manufacturing'?'原件不出厂':'高风险操作由人工复核',goal:item.pilot[2]}, activeCase:id, investment:caseInvestment(id) })
    setMessages([
      {role:'user',content:item.requirements.description,private:true},
      {role:'assistant',content:'已整理「'+item.title+'」的业务需求。'+item.guide.overview+' 你可以直接修改需求，或点下一步一起确认技术路线。',private:true}
    ])
    setPage('assistant')
  }
  function resetAll(force=false) {
    if (force!==true && !canReplace()) return
    replace(initial)
    setPage('home')
  }
  async function loadProject(id) {
    if (!canReplace()) return
    const ticket = ++revision.current
    const { project:saved, quotes } = await api.getProject(id)
    if (ticket !== revision.current) return
    const next = validatePlan(saved.data, catalog.prices)
    if (next.market && !quotes) throw new Error('历史价格版本缺失，请恢复报价目录。')
    replace(next, '已恢复「' + saved.title + '」的需求与测算参数。', {id, title:saved.title})
    if (next.market) setPinned({data:quotes,version:next.market.version})
    setPage(next.confirmed?'report':discovery(next.requirements,next.investment,next.skipped).canReview?'overview':'assistant')
  }
  async function saveProject(title, copy) {
    const ticket = ++revision.current
    const { project:saved } = await api.saveProject({ ...plan, title, id:copy ? undefined : project?.id })
    if (ticket === revision.current) {
      setProject({id:saved.id,title:saved.title})
      setBaseline(state)
      if (plan.market) setPinned(applied)
    }
    return saved
  }

  const [intake,setIntake]=useState(null)
  const [collecting,setCollecting]=useState(false)
  const latest=useRef(state)
  latest.current=state
  function undoIntake(){
    if(intake?.after!==state.investment)return
    setField('investment')(intake.before)
    setIntake({...intake,after:null,changes:[],note:'已撤销上次投入修改。'})
  }
  async function converse(value, fresh, question=null) {
    const collect=Boolean(question)
    const text = value.trim().slice(0,3000)
    if (!text || busy) return false
    const current=fresh?{...initial,citations:hasPlan?[]:plan.citations}:plan
    if (fresh) replace(current)
    const base=current.requirements
    const history = fresh ? [] : messages.filter(m => m.content&&!m.private).slice(-8).map(m => ({role:m.role,content:m.content.slice(0,1200)}))
    const controller = new AbortController()
    const { signal } = controller
    abortRef.current = controller
    setBusy(true)
    setCollecting(collect)
    const reviewing=!fresh&&visiblePage==='overview'
    const lastTopic=messages.at(-1)?.topic
    const asked=collect||fresh||reviewing||!base.scenario?null:
      lastTopic&&lastTopic!==interview.next?.key?null:interview.next?.key
    const numeric=singleValue(text)
    const focused=['before','hours','residual','migration','integration','hourly','targetHours'].includes(asked)&&numeric&&(current.investment.basis!=='modules'||['migration','integration','hourly'].includes(asked))
    const focus=question?{key:question.key,field:question.field}:focused?{key:'total',field:asked}:undefined
    const id = Date.now()
    if(!collect)setMessages(prev => [...(fresh ? [] : prev), {role:'user',content:text}, {role:'assistant',id,content:''}])
    const reply = (content,append = false,topic) => setMessages(prev => prev.map(m => m.id === id ? { ...m,topic,content:append ? m.content + content : content } : m))
    try {
      let response
      const exact=!!focus && numeric
      if(live && !exact && !(numeric&&['budget','mau'].includes(asked))){
        try {
          response=await apiAnalyze(text, signal, !fresh, focus,asked)
          setWarning('')
        } catch {
          if(signal.aborted)throw signal.reason
          setWarning('模型连接失败，下一次发送会自动重试。')
        }
      }
      if(signal.aborted)return false
      const local=extractedFields(parseTextLocally(text))
      const normalized=numeric?Number(numeric[1])*(numeric[2]==='万'?1e4:numeric[2]==='千'?1e3:1):0
      const core=!!numeric&&!/工时|小时|h/i.test(numeric[3]||'')&&['mau','budget'].includes(asked)&&!(asked==='mau'&&numeric[3])&&normalized>0&&normalized<=(asked==='mau'?1e7:1e8)
      const parsed=localInvestment(text,focus)
      const values=core?{}:investmentFields({...response?.investment,...parsed,
        rows:{...response?.investment?.rows,...parsed.rows},total:{...response?.investment?.total,...parsed.total}},text,focus)
      if(!Object.keys(values).length&&!collect)setIntake(null)
      const financial=Object.keys(values).length>0
      const patch=collect||focused?{}:core?{[asked]:normalized,...(asked==='budget'?{pendingBudget:'',budgetScope:''}:{})}:extractedFields(response?.requirements||local)
      if(!collect&&!focused&&!core){
        if(local.dataSecurity==='high')patch.dataSecurity='high'
        if(local.mau)patch.mau=local.mau

        if(!base.industry&&local.industry)patch.industry=local.industry
        if(!base.scenario&&!patch.scenario&&local.scenario)patch.scenario=local.scenario
        if(base.techBase&&!/系统|平台|网站|ERP|后台|表格|Shopify|手工|独立站/i.test(text)&&asked!=='techBase')delete patch.techBase
        if(!fresh&&base.industry&&!/行业|转型/.test(text))delete patch.industry
        if(!fresh&&base.scenario&&!/业务场景改|转型/.test(text))delete patch.scenario
        if(!fresh&&asked!=='budget'&&!/预算|上限|不超过|控制在/.test(text))delete patch.budget
        if(!fresh&&!/月活|用户|MAU/i.test(text)&&asked!=='mau')delete patch.mau
        if(!fresh&&base.dataSecurity==='high'&&patch.dataSecurity==='standard')delete patch.dataSecurity
        if((financial||asked==='budget')&&!/想|需要|计划|打算|场景|新增/.test(text))delete patch.aiNeeds
        else if(patch.aiNeeds?.length||local.aiNeeds?.length){
          const needs=[...new Set([...base.aiNeeds,...(patch.aiNeeds||[]),...(local.aiNeeds||[])])]
          patch.aiNeeds=needs.filter(n=>!(n==='商品个性化推荐'&&/选品/.test(text)&&!/推荐/.test(text)&&!base.aiNeeds.includes(n)))
        }else delete patch.aiNeeds
        refine(text,base,patch,asked,financial)
        if(!financial&&!base.description)patch.description=text
      }
      if(!collect){
        if(!fresh)for(const k of Object.keys(patch)){
          if(base[k]!==latest.current.requirements[k]||current.overrides[k]!==latest.current.overrides[k])delete patch[k]
        }
        if(Object.keys(patch).length)patchRequirements(patch)
      }
      const req={...base,...patch}
      let updatedInvestment=current.investment
      if(collect||financial){
        const allowed=['compute','network','db','storage','security',...req.aiNeeds.map(n=>AI_CAPABILITY_LIBRARY[n].id)]
        const before=current.investment
        const {next,changes,ignored}=applyIntake(before,values,allowed)
        const conflict=!fresh && latest.current.investment!==before
        const appliedChanges=conflict?[]:changes
        if(appliedChanges.length){updatedInvestment=next;setField('investment')(next)}
        const note=[
          !response && !exact && 'AI 暂不可用，仅核对明确标注的数字。',
          conflict?'填写期间数据发生变化，请重新发送。':changes.length?'已自动填入，请核对。':'没有新增数值，请注明项目、金额或工时。',
          ignored.length?'当前方案未包含'+ignored.join('、')+'，请先在需求中选择对应 AI 能力。':'',
          values.total && values.rows && '总额和分项分开保留，当前只按总额计算。',
        ].filter(Boolean).join(' ')
        setIntake({before,question,after:appliedChanges.length?next:null,changes:appliedChanges,note,text})
        if(collect)return true
        // Do not include a spending message in the next model conversation.
        setMessages(prev=>prev.map((m,i)=>i>=prev.length-2?{...m,private:true}:m))
      }
      const overrides={...current.overrides}
      if ('mau' in patch) overrides.mau=null
      if ('budget' in patch) overrides.budget=null
      const facts={...req,mau:overrides.mau??req.mau,budget:overrides.budget??req.budget}
      const stateAfter=discovery(facts,updatedInvestment,current.skipped)
      const next=stateAfter.next
      const autonomous=!reviewing&&!financial&&!core&&next&&['scenario','workflow','boundary','dataAccess','techBase','region','goal','workload'].includes(next.key)
      const {context,lead,target,key}=advisorTurn(facts,next,reviewing,financial)
      let responseText=''
      if(response&&!financial&&!core&&(reviewing||autonomous)){
        try{
          const {answer}=await apiChat({history,userText:text,signal,requirementSummary:autonomous?planningContext(facts,stateAfter):context,onToken:()=>{}})
          responseText=answer
        }catch{if(signal.aborted)return false}
      }
      if(!signal.aborted){
        if(autonomous){
          const previous=fresh?[]:messages.map(m=>m.topic)
          const turn=selectTurn(stateAfter,responseText,previous.concat(asked))
          if(turn){
            const amount=patch.budget?'云及 AI 月预算 ¥'+patch.budget+(patch.budgetScope?' · '+patch.budgetScope:'')+'。\n\n':''
            setMessages(prev=>prev.map(m=>m.id===id?{...m,topic:turn.key,content:amount+turn.content}:m))
            return true
          }
        }
        const recorded=[patch.budget&&'云及 AI 月预算 ¥'+patch.budget,patch.budgetScope,
          values.migration!=null&&'一次性迁移 ¥'+values.migration,
          values.integration!=null&&'一次性接入 ¥'+values.integration].filter(Boolean)
        const receipt=recorded.length?'已核对金额 · '+recorded.join('，'):''
        reply([receipt,advisorReply(responseText,key,receipt?'':lead,target)].filter(Boolean).join('\n\n'),false,next?.key)
      }
    } catch (err) {
      if (signal.aborted) {
        if(!collect)reply('已停止生成。')
        return false
      }
      if(collect)setIntake({text,question,changes:[],note:'读取失败，请重试或直接修改。'})
      else reply('AI 回复中断，已保留输入，请核对信息。')
      setWarning('模型连接失败，下一次发送会自动重试。')
    } finally {
      if (abortRef.current === controller) { abortRef.current = null; setBusy(false); setCollecting(false) }
    }
    return !signal.aborted
  }

  const value = {
    generateDesign,openDesign,useLocalDraft,designing,designError,prior,change,undoDesign,
    ...plan, ...result, plan, page:visiblePage, interview,skipQuestion,confirmRoute,blueprint,ranked,resumePage, setPage, project, dirty, hasPlan, canReplace, saveOpen, setSaveOpen,
    formFirst,setFormFirst,vendorTab,setVendorTab,shortlist,setShortlist,costTab,setCostTab, saveProject, loadProject, backend, catalog,
    setPrices:(prices,priceNote) => setState(s => ({...s,prices,priceNote})),
    patchRequirements, setMode:mode=>setState(s=>({...s,mode,confirmed:visiblePage==='overview'&&mode!==s.mode?false:s.confirmed})), setVendor,
    setOverrides:setField('overrides'), setInvestment:setField('investment'),
    intake, undoIntake, collecting, collectInvestment:(text,question)=>converse(text,false,question),
    applyCase, resetAll, messages, busy, aiStatus, feed, pinned, refreshing, feedError, refreshQuotes, adoptQuotes,
    setCitations:setField('citations'), setMarket:setField('market'), setPriceNote:setField('priceNote'),
    stopGenerating:() => abortRef.current?.abort(),
    sendMessage:text => converse(text,false), analyzeText:text => converse(text,true),
  }
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() { return useContext(AppContext) }
