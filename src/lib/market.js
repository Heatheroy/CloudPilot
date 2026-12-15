import {designLines,designServices} from './solution.js'
import { extras,extraKeys,extraLines } from './extras.js'
import { calculateCost, diagnose, recommendServices, buildArchitecture, buildReport, getModeMeta } from './engine.js'
import { money, compareInvestment, bucket } from './investment.js'

export const clouds = {
  aliyun:'阿里云', tencent:'腾讯云', huawei:'华为云', volc:'火山引擎', baidu:'百度智能云',
  aws:'AWS', azure:'Microsoft Azure', gcp:'Google Cloud', oci:'Oracle Cloud', digitalocean:'DigitalOcean',
  linode:'Akamai Cloud (Linode)', vultr:'Vultr',
}
export const defaults = {model:'ali/qwen-plus',inputPct:80,manual:{}}
export const sizes = ['2 核 4G','4 核 8G','8 核 16G']
const modes = ['economy','balanced','growth']
export const fields = ['compute','db','storage','cdn','lb','gw','redis','waf','vector','asr',...extraKeys]
export const manualKey = (key,mode,id) => key + '/' + mode + '/' + id

export function readQuotes(data) {
  const rows = Object.entries(data).flatMap(([source,{url,at,rows,reviewed}]) =>
    source==='fx' ? [] : rows.map(r=>({...r,source,url,at,reviewed,id:source+'/'+(r.index?r.provider+'/':'')+r.sku})))
  return {rows, models:rows.filter(r=>r.field==='ai'),fx:{...data.fx.rows[0],url:data.fx.url}}
}
export function progressive(qty, {values,steps=[],free=0,base=0}) {
  let charge=base
  let start=free
  for (const [i,price] of values.entries()) {
    const end=steps[i] ?? Infinity
    charge+=Math.max(0,Math.min(qty,end)-start)*price
    start=end
  }
  return charge
}
export function modelRate(model,pct,fx) {
  return ((model.values[0]*pct + model.values[1]*(100-pct))/100)*(model.currency==='USD'?fx:1)
}
export function quoteLabel(row) {
  return row.example?'官方示例':row.index ? '第三方目录' : row.reviewed ? '核验快照' : row.reference ? '文章参考' : '官方来源'
}
function priceBill(base, key, mode, market, quotes, overrides) {
  const requestCount=overrides.requests ?? base.assumption.mau*100
  const idx=modes.indexOf(mode)
  const model=quotes.models.find(m=>m.id===market.model)
  const rows=quotes.rows.filter(r=>r.provider===key)
  const lines=[...base.lines,...extraLines(overrides.extras)].map(item=>{
    const {id}=item
    const llm=id.startsWith('ai-')
    const includedDns=id==='dns'&&key==='aliyun'&&overrides.extras?.zones>0&&market.manual[manualKey(key,mode,'zones')]==null
    const row=llm ? model : includedDns?rows.find(r=>r.field==='zones'):
      (id==='waf'&&rows.find(r=>r.field===id&&r.secu))||rows.find(r=>r.field===id)
    const manual=market.manual[manualKey(key,mode,id)]
    const fx=row?.currency==='USD'?quotes.fx.cny:1
    let {qty,unit,formula}=item
    if (id==='db') {
      qty=Math.max(1,Math.ceil(base.assumption.mau/50000))
      unit='节点'
      formula='每 5 万月活 1 个估算节点，至少 1 个，另核对容量和容灾'
    }
    if (row?.nodes) {
      qty=row.nodes
      unit='节点'
      formula='按 '+qty+' 个节点估算，公网流量另计'
    }
    if (row?.requests) {
      qty=requestCount/1e6
      unit='百万次'
      formula=(overrides.requests==null?'月活 × 每人 100 次':'指定请求量')+'，共 '+requestCount+' 次'+(manual==null?'，阶梯折算':'')
    }
    let unitPrice,amount
    if (id==='disk' && key==='aws' && qty<8 && row && manual==null){
      qty=8
      formula='Lightsail 附加盘最小 8 GB，按单盘最低容量计'
    }
    if(row?.compressed&&manual==null&&overrides.compressedGB!=null){
      qty=overrides.compressedGB
      formula='按自填压缩后写入量，原始日志 '+item.qty+' GB。请核对压缩率和免费额度。'
    }
    if (manual!=null) {
      unitPrice=manual
      amount=money(qty*unitPrice)
    } else if (row?.compressed&&overrides.compressedGB==null) {
      formula='在成本模拟的附加云服务中填写压缩后写入量，或按原始 GB 自填合同折算价。'
    } else if (row) {
      if (llm) {
        unitPrice=modelRate(row,market.inputPct,quotes.fx.cny)/1000
        formula+=' · 输入占 '+market.inputPct+'%'
      } else if (includedDns) {
        unitPrice=0
        formula='公网权威解析已按域名包年计费，标准查询不重复计费，不含流量分析'
      } else if (row.secu) {
        const hours=Math.min(730,Math.ceil(requestCount))
        const blocks=hours?hours*Math.ceil(requestCount/hours/row.batch):0
        unitPrice=(row.values[0]+blocks*row.secu)*fx
        formula='1 个域名，实例和默认防护 730 小时 + '+requestCount+' 次请求按小时均摊，流量费 '+blocks+' SeCU × ¥'+row.secu+'，峰值 ≤1000 QPS'
      } else if (row.cacheIO) {
        const daily=requestCount/30e6
        unitPrice=(row.values[0]+30*(Math.ceil(daily*0.8)*row.cacheIO[0]+Math.ceil(daily*0.2)*row.cacheIO[1]))*fx
        formula='20 GB + '+requestCount+' 次请求，按每日读写 8:2 预算'
      } else if (row.million) {
        unitPrice=(row.values[0]+requestCount/1e6*row.million)*fx
        formula='1 个区域 ACL + 5 条规则 + '+requestCount+' 次请求，需核对关联资源'
      } else if (id==='cdn'||id==='storage'||row.compressed||row.requests||row.steps||row.base) {
        amount=money(progressive(row.gib?qty*1e9/2**30:qty,row)*fx)
        unitPrice=qty ? (row.steps||row.base||row.free?amount/qty:row.values[0]*fx*(row.gib?1e9/2**30:1)) : 0
        if (row.steps || row.base || row.free) formula+=' · 折算均价'
      } else {
        const value=row.values[id==='compute'||id==='db'?idx:0]
        if (value!=null) unitPrice=value*fx
      }
      if (unitPrice!=null && amount==null) amount=money(qty*unitPrice)
    }
    const missing=amount==null && qty>0
    return {...item,qty,unit,formula,unitPrice:unitPrice==null?null:Number(unitPrice.toPrecision(9)),
      amount:missing?null:amount??0,missing,manual:manual!=null,quote:manual==null && (!missing||row?.compressed) ? row : undefined}
  })
  const byLayer={}
  for(const l of lines) byLayer[l.layer]=money((byLayer[l.layer]||0)+(l.amount??0))
  const monthly=money(Object.values(byLayer).reduce((s,v)=>s+v,0))
  const missing=lines.filter(l=>l.missing).map(l=>l.name)
  const priceNote=(missing.length ? '仅计已报价项目，待询价项未纳入合计。' : '按所列服务和用量测算。')+
    '不同产品的性能、地域、免费额度和套餐不同。磁盘、额外带宽、请求、税费等未单列费用另计。请先确认各产品的网络互通和可用区。'
  return {lines,monthly,yearly:money(monthly*12),byLayer,aiCost:byLayer.ai||0,missing,
    partial:missing.length>0, currency:'¥',assumption:{...base.assumption,vendor:clouds[key],priceNote,updated:quotes.fx.date},
    tips:[{text:missing.length ? '可查看替代报价或切换到报价齐全的方案。' : '用同地域合同价及实际用量核对估算。'}]}
}
export function evaluateMarket(plan,data) {
  const {requirements,mode,vendor,overrides,investment,market}=plan
  const req={...requirements,mau:overrides.mau??requirements.mau,budget:overrides.budget??requirements.budget}
  const quotes=readQuotes(data)
  const selectedModel=quotes.models.find(m=>m.id===market.model)
  // Reuse only the workload quantities. No sample amounts enter the new bill.
  const {design}=plan
  const usage=(tier,workload=req,baseline=false)=>{
    const result=calculateCost(workload,tier,'aliyun',overrides)
    if(design)result.lines=designLines(design,result.lines,baseline)
    return result
  }
  const base=usage(mode)
  const domestic=['aliyun','tencent','huawei','volc','baidu']
  const abroad=/美国|北美|海外|欧洲|欧美|日本|东南亚|新加坡|英国|境外|中国香港|中国台湾/.test(req.region||'')
  const vendors=Object.entries(clouds).map(([key,name])=>{
    const bill=priceBill(base,key,mode,market,quotes,overrides)
    const compute=bill.lines.find(l=>l.id==='compute')
    const marketWarning=req.region&&domestic.includes(key)===abroad&&bill.lines.some(l=>l.quote?.provider===key)
      ?'服务市场为'+req.region+'，当前云产品采用'+(domestic.includes(key)?'国内':'海外')+'参考价，需核对部署区域。':''
    return {key,name,bill,marketWarning,monthly:bill.monthly,yearly:bill.yearly,partial:bill.partial,
      strength:!compute?'未新增云主机':compute.quote?.sku || (compute.manual?'自填算力价':'该档算力待询价'),
      caution:bill.partial?'未计入 '+bill.missing.join('、'):'请核对地域和规格'}
  })
  // Missing products never inherit a competitor's price. Show a separate
  // alternative bill for planning, excluded from rankings and cash returns.
  for(const v of vendors){
    const bill=v.bill
    if(!bill.partial)continue
    const domestic=['aliyun','tencent','huawei','volc','baidu']
    const peers=vendors.filter(p=>p!==v).sort((a,b)=>
      Number(domestic.includes(b.key)===domestic.includes(v.key))-Number(domestic.includes(a.key)===domestic.includes(v.key)))
    const substitutes=bill.lines.filter(l=>l.missing).map(line=>{
      for(const p of peers){
        const alt=p.bill.lines.find(l=>l.id===line.id&&l.quote?.field===line.id&&l.amount!=null)
        if(alt)return {id:line.id,name:line.name,source:p.name,amount:alt.amount,quote:alt.quote,qty:alt.qty,unit:alt.unit}
      }
      return null
    }).filter(Boolean)
    bill.substitutes=substitutes
    if(substitutes.length===bill.missing.length)bill.referenceMonthly=money(bill.monthly+substitutes.reduce((s,l)=>s+l.amount,0))
  }
  const cost=vendors.find(v=>v.key===vendor).bill
  const tiers=modes.map(key=>{
    const bill=priceBill(usage(key),vendor,key,market,quotes,overrides)
    return {key,monthly:bill.monthly,partial:bill.partial,missing:bill.missing}
  })
  const diagnosis=diagnose(req)
  const services=design?designServices(design,cost):recommendServices(req,mode,vendor)
    .filter(s=>s.id!=='cdn'||cost.lines.some(l=>l.id==='cdn'&&l.qty>0))
    .map(s=>{
      if(s.id==='ai-model') return {...s,name:selectedModel?selectedModel.provider+' · '+selectedModel.sku:'待选择模型'}
      const row=cost.lines.find(l=>l.id===(s.id==='gateway'?'gw':s.id))?.quote
      if(row) return {...s,name:row.sku+(s.id==='compute'?' · '+getModeMeta(mode).size:'')}
      return s
    })
  for(const line of cost.lines.filter(l=>extraKeys.includes(l.id))){
    services.push({id:line.id,name:line.name+(line.quote?' · '+line.quote.sku:''),layer:line.layer,phase:'now',
      icon:'Boxes',mandatory:false,why:extras[line.id][4],solves:'已加入本方案，每月 '+line.qty+' '+line.unit+'。',
      alternative:'已有套餐包含时，可在成本模拟器清空此项。'})
  }
  const architecture=design?{nodes:services,edges:design.edges.map(e=>({...e,from:'n'+e.from,to:'n'+e.to}))}:buildArchitecture(req,services,vendor)
  const cloud=priceBill(usage(mode,{...req,aiNeeds:[]},true),vendor,mode,market,quotes,overrides)
  const targetCost=req.targetWorkload?priceBill(usage(mode,{...req,workload:[req.workload,req.targetWorkload].join('，')}),vendor,mode,market,quotes,overrides):null
  const comparison=compareInvestment(req,cloud,cost,investment)
  if(design&&!comparison.aggregate){
    const describe=(bill,key)=>bill.lines.filter(l=>bucket(l.id)===key).map(l=>l.name).join('、')||'无单列新增资源'
    for(const row of comparison.rows){
      row.implementation=describe(cloud,row.key)
      row.target=describe(cost,row.key)
    }
  }
  const short=cost.lines.filter(l=>l.missing)
  const complete=vendors.filter(v=>!v.marketWarning&&domestic.includes(v.key)===domestic.includes(vendor)&&(!plan.shortlist?.length||plan.shortlist.includes(v.key))&&!v.bill.lines.some(l=>l.quote?.example||l.quote?.reference||l.quote?.compressed)&&!v.partial && (!req.budget || v.monthly<=req.budget))
  const best=complete.length>1 && new Set(complete.map(v=>v.monthly)).size>1 ? complete.sort((a,b)=>a.monthly-b.monthly)[0] : null
  const advice=[
    best && '在同一市场分组、排除示例价、文章参考及缺价方案后，符合预算的 '+complete.length+' 家中，'+best.name+' 估算月费最低。需核对地域、容量与互通。',
    !req.mau && '月活暂按 1,000 人。',
    req.dataSecurity==='high' && '敏感原件留在内网，只使用已批准的脱敏样本。私有部署另行询价。',
    cost.partial && '尚缺 '+short.map(l=>l.name).join('、')+'。已检索替代来源，缺项不计入回本判断。',
    req.budget && cost.monthly>req.budget ? '已计费用超预算 ¥'+money(cost.monthly-req.budget)+'。' :
      !cost.partial && req.budget>0 && '预算余量 ¥'+money(req.budget-cost.monthly)+'，另核对迁移与保留费用。',
    comparison.ready && (comparison.full.net<0?'首年现金支出增加，建议先验证工时收益。':'按当前输入，首年现金支出未超过维持现状。'),
  ].filter(Boolean).join('')
  const report=buildReport(req,mode,vendor,cost,services,vendors.map(({bill,...v})=>v),diagnosis)
  if(design){
    report.summary=[req.scenario,req.workflow].filter(Boolean).join('。')||design.title
    report.roadmap=[
      {phase:'接入验证',title:'核实已有资源与访问权限',items:design.nodes.filter(n=>n.kind==='reuse').map(n=>n.name+' · '+n.why).concat('确认接口范围、可用性和数据责任人。')},
      {phase:'业务试点',title:'按确认的数据流联调',items:design.edges.map(e=>design.nodes[e.from].name+' → '+design.nodes[e.to].name+' · '+e.label)},
      {phase:'验收',title:'核对试点结果',items:design.checks}
    ]
    report.nextSteps=[...design.checks]
    report.constraints=[req.boundary,req.dataAccess,req.priority].filter(Boolean).map(text=>({text}))
    report.risks=report.risks.filter(r=>!r.title.includes('AI 输出')||cost.lines.some(l=>l.id.startsWith('ai-')))
  }
  report.disclaimer=cost.assumption.priceNote
  if (cost.partial || req.dataSecurity==='high') report.nextSteps.unshift(advice)
  const tokens=cost.lines.filter(l=>l.id.startsWith('ai-')).reduce((s,l)=>s+l.qty*1000,0)
  return {targetCost,suggested:best?{vendor:best.key,mode}:undefined,quotes,selectedModel,tokens,tiers,effectiveRequirements:req,diagnosis,services,architecture,cost,vendors,report,comparison,advice}
}
