import {amounts as extractAmounts, normalizeMoney, envelope} from './amounts.js'
import { moduleKeys, modules, money } from './investment.js'

export const rowLabels={
  before:'现有月支出', hours:'现有月工时', residual:'上云后每月保留支出',
  cloudHours:'上云后月工时', retained:'接入 AI 后每月保留支出', targetHours:'接入 AI 后月工时',
  current:'当前方式',
}
export const fees={migration:'一次性迁移费',integration:'一次性 AI 接入费',hourly:'综合时薪'}
export const topics=['total',...moduleKeys]
export const topicName=key=>key==='total'?'企业合计':modules[key]?.[0]
export const requiredFor=key=>key==='total'?['before','hours','residual']:['before','hours']
export const rowOf=(investment,key)=>(key==='total'?investment.total:investment.rows?.[key])||{}
export const putRow=(investment,key,row)=>key==='total'?{...investment,total:row}:
  {...investment,rows:{...investment.rows,[key]:row}}

export function nextQuestion(investment,comparison){
  const keys=comparison.rows.map(r=>r.key)
  for (const key of keys){
    const input=rowOf(investment,key)
    const field=requiredFor(key).find(f=>input[f]==null)
    if(field) return {key,field,question:topicName(key)+'的'+rowLabels[field]+'是多少？'+(field==='residual'?'不含新云账单，没有请说 0 元。':'')}
  }
  for (const field of ['migration',...(comparison.hasAI?['integration']:[])]){
    if(investment[field]==null)return {key:keys[0],field,question:fees[field]+'是多少？没有可说 0 元。'}
  }
  return {key:keys[0],field:'',question:'基础信息已齐。还可以补充预计工时，或直接查看报告。'}
}

const normalize=normalizeMoney
const amount=m=>money(Number(m[1])*(m[2]==='万'?10000:m[2]==='千'?1000:1))
const numberPattern=/(\d+(?:\.\d+)?)\s*([万千]?)/g
const uncertain=/假如|如果|假设|比如|举例|例如|能否|是否|[?？]|多少钱|怎么算|为什么|大概多少|需要多少|不知道|不确定/
const topical=[
  ['compute',/服务器|主机|应用运行|算力/],['network',/网络|带宽|访问与分发/],['db',/数据库/],
  ['storage',/存储|文件与备份/],['security',/安全防护|防火墙/],['chatbot',/客服|客户服务/],
  ['ads',/投流|投放|广告/],['sourcing',/选品/],['recommend',/商品推荐/],['analytics',/设备分析/],['rag',/知识库问答/],
  ['knowledge',/企业知识管理/],['llm',/问答服务/],['asr',/语音处理/]
]

export const singleValue=text=>normalize(text).trim().replace(/^(?:目前|现在)?(?:每月|月均|一个月)?(?:大约|约|大概|差不多|为)?\s*[¥￥]?\s*/,'').replace(/^(没有|无|暂无费用|不收费|零)[。!]?$/,'0').match(/^(\d+(?:\.\d+)?)\s*([万千]?)\s*(元|小时|工时|h)?[。!]?$/i)

// Interpreting a number in isolation is safe only in response to one specific
// question. A budget is never evidence for a current expense.
export function localInvestment(text,focus={}){
  let patch={}
  const clean=normalize(text)
  const short=singleValue(text)
  if(short && focus.field && topics.includes(focus.key)){
    const hours=/小时|工时|h/i.test(short[3])
    if(short[3] && hours!==/hours/i.test(focus.field))return {}
    if(Object.hasOwn(fees,focus.field))return {[focus.field]:amount(short)}
    if(Object.hasOwn(rowLabels,focus.field)&&focus.field!=='current')return putRow({},focus.key,{[focus.field]:amount(short)})
  }
  let key=focus.key||'total'
  for(const part of clean.split(/[,、;。\n]/)){
    if(uncertain.test(part)||envelope.test(part)||/不含|不包括|不包含|年度|预计投入|支出计划|拟投入|预算|每年|年费|每周|每天|每日|美元|美金|负|[-−]|预计节省|减少|节约/.test(part))continue
    const specific=topical.find(([,pattern])=>pattern.test(part))
    if(/总共|整体|合计|总支出|公司总|IT\s*(?:月|支出|费用)/.test(part))key='total'
    else if(specific && /\d|现有|目前|现在|当前/.test(part))key=specific[0]
    let last=0
    for(const m of part.matchAll(numberPattern)){
      const prefix=part.slice(last,m.index)
      last=m.index+m[0].length
      const unit=part.slice(last)
      const n=amount(m)
      if(n>1e8)continue
      if(/^(人|次|台|分钟|个|张|单|%|GB|天|个月)/i.test(unit))continue
      if(/停机|响应时间|时延|延迟|在线时长|持续运行|可用性|宕机|运行时间/.test(prefix)&&!/工时/.test(prefix))continue
      const hours=/^(小时|工时|h\b)/i.test(unit) || /工时\D*$/.test(prefix)
      if(!hours && !/^(元|块|人民币)/.test(unit) && !/开支|支出|花费|成本|费用|保留|时薪|迁移费|接入费|每月实付/.test(prefix)) continue
      const ai=/AI后|AI接入后|接入AI后|上AI后|引入AI后|使用AI后|AI上线后/i.test(prefix.replaceAll(' ',''))
      const cloud=/上云后|迁移后|上线后/.test(prefix)
      const fee=/时薪|每小时/.test(prefix)?'hourly':/接入费|集成费|AI接入/.test(prefix)&&!ai?'integration':
        /迁移费|搬迁费|一次性迁移|迁移成本/.test(prefix)&&!cloud?'migration':''
      if(fee&&!hours){if(fee==='hourly'||!/每月|月度|月费/.test(part))patch[fee]=n;continue}
      if(!hours&&/尚未|尚无|待定|没核实|不清楚|不确定|计划支出|预计费用|不代表/.test(part))continue
      const field=hours?(ai?'targetHours':cloud?'cloudHours':'hours'):
        /保留|仍需|仍要|留存|继续支付/.test(prefix)?(ai?'retained':'residual'):
        !ai&&!cloud&&!/预计|未来|计划|目标|一次性|报价|拟支付/.test(part)&&/当前|现在|目前|现有|每月|月支出|月费|月成本|月花|月开支|月均|实际|实付/.test(prefix)&&/支出|开支|花费|成本|费用|月费|月花|实付|账单|每月付|每月花|每月支付|每月投入|IT\s*每月约?\s*$/.test(prefix)?'before':''
      if(field)patch=putRow(patch,key,{...rowOf(patch,key),[field]:n})
    }
  }
  return patch
}

// Accept only named fields and numbers present in the latest message. Never
// persist generated vendor prices, estimates, or arbitrary model properties.
export function investmentFields(raw,text,focus={}){
  // A matching number alone proves neither the purpose nor the accounting scope.
  const evidence=localInvestment(text,focus)
  const {fees:explicit}=extractAmounts(text)
  const patch={...explicit}
  if(!raw||typeof raw!=='object')return patch
  for(const fee of Object.keys(fees)){
    if(raw[fee]!=null&&raw[fee]===evidence[fee])patch[fee]=raw[fee]
  }
  for(const key of topics){
    const row=rowOf(raw,key),out={},proof=rowOf(evidence,key)
    for(const name of Object.keys(rowLabels)){
      const v=row[name]
      if(name==='current'){
        if(typeof v==='string'&&v.trim()&&text.includes(v)&&!envelope.test(v))out.current=v.trim().slice(0,150)
      }else if(typeof v==='number'&&v>=0&&v<=1e8&&v===proof[name])out[name]=v
    }
    if(Object.keys(out).length)Object.assign(patch,putRow(patch,key,out))
  }
  return patch
}

export function applyIntake(prev,patch,allowed){
  const changes=[]
  let next={...prev}
  const ignored=[]
  for(const key of topics){
    const values=rowOf(patch,key)
    if(!Object.keys(values).length)continue
    if(key!=='total'&&!allowed.includes(key)){ignored.push(topicName(key));continue}
    const before=rowOf(prev,key)
    for(const [field,v] of Object.entries(values)){
      if(before[field]!==v)changes.push(topicName(key)+' · '+rowLabels[field]+' '+v+(field==='current'?'':/hours/i.test(field)?' 小时':' 元'))
    }
    next=putRow(next,key,{...before,...values})
  }
  if(patch.total)next.basis='total'
  else if(allowed.some(key=>patch.rows?.[key]))next.basis='modules'
  for(const [field,name] of Object.entries(fees)){
    if(patch[field]!=null && prev[field]!==patch[field]){
      changes.push(name+' '+patch[field]+' 元')
      next[field]=patch[field]
    }
  }
  return {next,changes,ignored}
}
