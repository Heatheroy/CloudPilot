import {route} from './journey.js'
// The model proposes an open topic and its wording. Never let generated text
// set numeric fields, change the scope, or mark a missing fact as known.
const technical=['scenario','techBase','workflow','dataAccess','boundary','goal','region','workload']
const open=state=>state.list.filter(x=>!x.known&&!x.skipped)
export function planningContext(facts,state){
  const options=open(state).filter(x=>technical.includes(x.key))
  const review=state.ready
  const factsText=['客户现状',facts.industry,facts.scenario,facts.techBase,facts.workflow,facts.dataAccess,facts.boundary,
    facts.aiNeeds.join('、'),facts.priority,facts.goal,facts.region,facts.workload,facts.targetWorkload,
    facts.mau&&'月活'+facts.mau,facts.budget&&'月预算'+facts.budget].filter(Boolean).map(s=>s.slice(0,175)).join('。')
  return ['自主访谈',factsText,'方案草案（未验证）'+route(facts).flows.map(f=>[f.name,f.source,f.output].filter(Boolean).join('→')).join('、').slice(0,310),
    '可选主题 '+options.map(x=>x.key+'='+x.label).join('，')+(review?'，review=给出初步路线':'')].join('\n')
}
export function selectTurn(state,answer,previous=[]){
  const available=open(state)
  const options=available.filter(x=>technical.includes(x.key))
  let proposal
  try{proposal=JSON.parse(answer.replace(/^```(?:json)?|```$/gi,'').trim())}catch{}
  const seen=new Set(previous.filter(Boolean))
  const insight=proposal?.insight
  const safe=s=>typeof s==='string'&&s.length<=145&&!/优先选|选一个|最想先|最费时|先解决哪|哪一项|报价|[¥￥]|AWS|阿里云|腾讯云|预算多少|月活多少/i.test(s)
  if(safe(insight)&&insight.trim()&&!/[?？]/.test(insight)){
    if(proposal.topic==='review'&&state.ready)
      return {key:'review',content:insight+'\n\n可以预览技术路线，未确认的条件会保留在方案中。'}
    const item=options.find(x=>x.key===proposal.topic)
    const q=typeof proposal.question==='string'?proposal.question.trim().split(/(?<=[？?])\s*(?=例如|比如)/)[0]:''
    if(item&&!seen.has(item.key)&&safe(q)&&/^[^?？\n]{5,130}[?？]$/.test(q)&&!/月预算|迁移费|月活|回本月数/.test(q))
      return {key:item.key,content:insight+'\n\n'+q}
  }
  const item=available.find(x=>!seen.has(x.key))||available[0]
  if(!item&&state.ready)return {key:'review',content:'未确认的条件会保留在方案中。可以先查看技术路线。'}
  return item?{key:item.key,content:[item.reason,item.question].filter(Boolean).join('\n\n')}:{key:'pending',content:'已记录你的回复。仍有待确认的条件，可以在右侧补充，或注明哪些暂时无法提供。'}
}
export function withTurn(state,key){
  if(key==='review'&&state.ready)return {...state,next:null,ready:true}
  const next=open(state).find(x=>x.key===key)
  return next?{...state,next}:state
}
