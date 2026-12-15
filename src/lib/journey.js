import {amounts as extractAmounts} from './amounts.js'
import { AI_CAPABILITY_LIBRARY as library } from './catalog.js'
import { evidence,taskDesign,designSummary,accessPattern,timingPattern,boundaryPattern } from './design.js'
import { volumes } from './volumes.js'
import { requiredFor } from './intake.js'

export const topics=['scenario','techBase','dataAccess','workflow','boundary','goal','workload','region','mau','budget','before','residual','migration','integration','hours','targetHours','hourly']
export const labels={scenario:'业务场景',dataAccess:'数据接入方式',workflow:'当前流程与时效',techBase:'现有系统',workload:'月业务量',region:'服务市场',boundary:'自动化边界',mau:'服务人数',budget:'月预算',before:'现有 IT 月支出',targetHours:'上线后月工时',hourly:'综合时薪',hours:'每月工时',residual:'保留支出',migration:'迁移费',integration:'AI 接入费',goal:'验收目标'}
const tasks={
  sourcing:['选品','商品目录、库存与采购价','计算到岸毛利，筛选候选款','采购复核后小批量试卖','候选款毛利与售罄率'],
  ads:['投流','渠道花费与订单归因','关联广告组和净成交额','投手审批调价与停投建议','扣退货后的广告回报'],
  chatbot:['客服','订单状态、售后规则与工单','检索政策，生成有依据的答复','低风险问题试答，退款转人工','首次响应时间与转人工率'],
  recommend:['商品推荐','商品目录与匿名浏览事件','召回并排序可售商品','小流量对照实验','加购转化率'],
  analytics:['设备分析','产线传感器与历史故障','边缘聚合，检测异常趋势','维修人员核实后派单','误报率与停机时间'],
  knowledge:['内部知识库','内网制度与版本权限','分级索引，按权限检索','附出处答复并记录访问','越权次数和查找时间'],
  rag:['知识库问答','审核后的资料与章节','分段检索并引用原文','低置信问题转人工核对','引用准确率'],
  llm:['智能答疑','问题与已授权上下文','模型生成与内容检查','专家抽检，沉淀常见问题','有效答复成本'],
  asr:['语音交互','已授权的录音流','实时转写与时间戳对齐','人工校订并定期清理录音','单分钟成本与转写错误率'],
}
export const taskName=n=>tasks[library[n]?.id]?.[0]||n
export function discovery(r,investment={},skipped=[]){
  const biz=[r.industry,r.scenario].join(' ')
  const overseas=/跨境|独立站|出海/.test(biz)
  const industrial=/制造|工厂|生产线/.test(biz)
  const education=/教育|教学|培训/.test(biz)
  const ids=r.aiNeeds.map(n=>library[n].id)
  const design=designSummary(r,ids)
  const blocked=ids.filter(id=>taskDesign(r,id).conflict).map(id=>tasks[id][0])
  const resolve=blocked.length>0&&!/接受延迟|补充在线采集能力，实际延迟待验证/.test(r.workflow)
  const measured=volumes(r.workload)
  const missing=ids.filter(id=>measured[id]==null)
  const units={chatbot:'客服工单数',ads:'投流分析次数',sourcing:'选品款数',asr:'语音分钟数',rag:'知识库问答次数',llm:'智能答疑次数',knowledge:'内部知识库查询次数',analytics:'设备分析任务数',recommend:'商品推荐次数'}
  const inputs={chatbot:'工单和订单',ads:'广告报表',sourcing:'库存和采购价',asr:'录音',rag:'资料',knowledge:'内部文档',analytics:'设备数据',recommend:'浏览记录',llm:'问答记录'}
  const absent=ids.filter(id=>!taskDesign(r,id).known)
  const sources=(absent.length?absent:ids).map(id=>inputs[id]).join('、')||'业务数据'
  const sensitive=design.privateData||/医疗|金融|患者|银行/.test(biz)
  const techKnown=!!r.techBase&&!/^(?:跨境电商)?独立站$|^已有基础系统$/.test(r.techBase)
  const examples=ids.map(id=>({chatbot:'客服答复',ads:'广告调价',sourcing:'采购下单',analytics:'维修派单',asr:'录音留存'}[id])).filter(Boolean)
  const q={
    scenario:'你们在做什么业务，希望改善怎样的工作流程？',
    techBase:industrial?'现在用哪些系统或台账管理生产和设备数据？':
      overseas?'目前用哪些后台或表格处理'+sources+'？':'目前靠哪些系统或人工步骤完成这项工作？',
    dataAccess:(absent.length<ids.length?'还有一部分数据要核实。':'目前')+sources+'能通过接口读取，还是需要导出文件或手工整理？',
    workflow:resolve?blocked.join('、')+'现有数据来源无法保证实时结果，能接受延迟处理还是需要补充在线查询能力？':
      /减少人工|节省|降本|提效|降低成本/.test(r.goal)?'现在有哪些步骤需要员工反复查数据、核对或录入？':
      design.files&&!design.api?'从导出文件到使用结果，业务能接受多长的延迟？':
      ids.includes('chatbot')&&ids.length>1?'哪些环节需要在客户等待时给出结果，哪些可以按天或按周处理？':
      ids.includes('chatbot')?'从客户提问到客服答复，现在哪一步容易卡住？':
      industrial?'出现异常后，现场人员需要多快收到处理建议？':
      education?'在教学过程中，反馈需要当场给出还是可以课后汇总？':'从收到数据到有人根据结果采取行动，通常有多长时间？',
    workload:missing.length?'为了估算调用量，每月的'+missing.map(id=>units[id]).join('、')+'大约是多少？':'每月大约有多少笔业务请求？',
    region:overseas?'客户主要分布在哪些国家或地区？':'服务用户主要在哪个地区？',
    boundary:sensitive?'哪些数据必须留在内部，哪些内容获准脱敏后用于分析？':
      examples.length?'在'+examples.join('、')+'这些操作中，哪些必须由人确认后才能执行？':'哪些数据或操作需要额外授权或人工复核？',
    mau:industrial?'每月实际使用系统的员工约有多少人？':'每月有多少用户会使用这项服务？',
    budget:r.pendingBudget?'之前提到的 '+r.pendingBudget+' 元是每个月可用于云和 AI 的预算吗？如果含投放或实施费，请告诉我单独的月预算。':'每个月可以用于云和 AI 服务的预算是多少元？请排除广告费和一次性实施费。',
    before:'同一业务范围内，目前每月实际支付的 IT、软件和外包费用合计多少元？排除广告本金、内部工资和未来预算。没有请填 0，未知可跳过。',
    hourly:'每小时综合人工成本约多少元？只用于估算产能价值，不计为现金节省。',
    targetHours:'接入 AI 后，预计每月还需多少小时做复核、异常处理和维护？未做试点可以跳过。',
    hours:'团队现在每月在这些工作上合计投入多少小时？',
    residual:'上线后仍需支付的原系统和外包费用，每月合计多少元？没有可填 0。',
    migration:'一次性的系统迁移和培训预计投入多少元？没有可填 0。',
    integration:'一次性接入 AI 的开发和测试预算是多少元？没有可填 0。',
    goal:ids.length?'试点后，你们会用什么结果判断有改善，比如'+ids.slice(0,2).map(id=>tasks[id][4]).join('、')+'？':'切换后要达到什么效果才算成功，例如可接受的停机时间或每月成本？'
  }
  const reasons={
    before:'预算决定能否负担，实际支出才是比较节省的起点。',
    residual:'迁移后可能还要保留本地设备和软件许可，需避免高估节省。',
    hours:'现金投入和团队工时分开比较。',
    techBase:ids.length>1?'先看已有系统能支持哪些流程，避免重复建设。':'了解现有做法后，才能判断哪些部分可以复用。',
    dataAccess:'数据的读取方式决定能否在线查询，还是要按批次处理。',
    workflow:design.files?'导出的文件只代表当时的状态，更新间隔会直接影响结果。':'时效决定哪些请求要在线处理，哪些适合后台任务。',
    boundary:sensitive?'需要先划清可用数据范围，才能评估模型放在哪里运行。':'生成建议和执行操作需要不同的权限。',
    goal:'我会用业务结果来设计试点的验收方法。',
    workload:r.workload?'已有的用量会保留，剩余模块单独估算。':'实际处理次数比访问人数更适合估算模型费用。',
  }
  const moduleMode=investment.basis==='modules'||(!investment.basis&&Object.keys(investment.rows||{}).length>0)
  const keys=['compute','network','db','storage','security',...r.aiNeeds.map(n=>library[n].id)]
  // Resolve risk and feasibility before asking for quantities or financials.
  const early=[]
  if(sensitive)early.push('boundary')
  if(!techKnown)early.push('techBase')
  if(!ids.length)early.push('goal')
  if(resolve||/减少人工|节省|降本|提效|降低成本/.test(r.goal))early.push('workflow')
  const order=[...new Set(['scenario',...early,...topics])]
  const list=order.filter(k=>!(k==='dataAccess'&&/从零开始|全新开发/.test(r.techBase)&&!r.dataAccess))
    .filter(k=>!(['integration','targetHours'].includes(k)&&!ids.length)&&!(['residual','targetHours'].includes(k)&&moduleMode)&&!(['hourly','targetHours'].includes(k)&&skipped.includes('hours')&&investment.total?.hours==null)).map(k=>{
    const baseline=requiredFor('total').includes(k)||k==='targetHours'
    const known=k==='techBase'?techKnown:
      k==='dataAccess'?(ids.length?!absent.length:!!r.dataAccess||accessPattern.test(r.techBase)):
      k==='workflow'?!!r.workflow&&!resolve:
      k==='workload'&&ids.length?(!missing.length||/按月活推算/.test(r.workload)):
      baseline?(moduleMode?keys.every(id=>investment.rows?.[id]?.[k]!=null):investment.total?.[k]!=null):
      ['migration','integration','hourly'].includes(k)?investment[k]!=null:!!r[k]
    if(moduleMode&&baseline)q[k]='请按模块说明尚未提供的'+labels[k]+'，也可以先保留空项。'
    return {key:k,label:labels[k],known,skipped:!known&&skipped.includes(k),question:q[k],reason:reasons[k]}
  })
  const next=list.find(x=>!x.known&&!x.skipped)
  return {list,next,count:list.filter(x=>x.known).length,ready:!next,
    canReview:['scenario','techBase'].every(key=>list.some(x=>x.key===key&&(x.known||x.skipped&&key!=='scenario')))}
}

export function refine(text,base,patch,asked,financial){
  // A project envelope or advertising budget cannot be compared to a monthly cloud bill.
  delete patch.pendingBudget
  delete patch.budgetScope
  const {monthly,pending,scope}=extractAmounts(text,asked)
  delete patch.budget
  if(monthly){patch.budget=monthly;patch.budgetScope=scope||''}
  else if(pending&&!base.budget){
    patch.pendingBudget=String(pending)
  }else if(asked==='budget'&&/^(?:是|对|是的|没错|对的|是月预算|按月|每个月)[。！!]*$/.test(text)&&/^\d{1,8}$/.test(base.pendingBudget)){
    patch.budget=Number(base.pendingBudget)
  }
  if(patch.budget)patch.pendingBudget=''
  const parts=text.replaceAll('**','').replace(/(\d),(?=\d{3}(?!\d))/g,'$1').replaceAll('|',' ').replace(/ +/g,' ').split(/[，,。；;\n]/).map(x=>x.trim()).filter(Boolean)
  const fields={
    region:/北美|美国|欧洲|东南亚|日本|中国大陆|国内市场|欧美|中东|华东|新加坡|澳洲|英国|佛山|苏州|上海|广州|深圳|北京|华南|华北|广东|浙江|江苏/,
    techBase:/Shopify|WooCommerce|独立站用|自建站|用表格|Excel|ERP|MES|CRM|从零开始|手工处理|人工台账|自研系统|没有系统/i,
    goal:/收回投资|收回投入|回本|回收期|投产比|ROI|目标是|误报率.{0,5}(?:低于|小于|不超过|降至|降低|<)|查找.{0,6}时间(?:降至|缩短到)|希望.{0,12}(?:减少|提升|降低|缩短|节省)|降本|提效|节省.{0,6}工时|减少人工|降低成本|提高效率/i,
    dataAccess:accessPattern, workflow:timingPattern, boundary:boundaryPattern,
  }
  const unknown=/不清楚|没想好|不知道|不确定|还没定|说不准|[?？]/
  const correction=/改成|改为|更正|现在只|不再|换成/
  for(const [key,pattern] of Object.entries(fields)){
    // Preserve actual source phrases rather than model-inferred permissions.
    const quote=patch[key]
    delete patch[key]
    const supplied=parts.filter(part=>!unknown.test(part)&&!(key==='dataAccess'&&/预算|调用费|等费用|模型\s*API/i.test(part)))
    let matches=['dataAccess','workflow','boundary'].includes(key)?evidence(supplied,pattern):supplied.filter(part=>pattern.test(part))
    if(key==='workflow')matches=matches.filter(part=>!/预算|开支|月活/.test(part))
    if(!matches.length&&quote&&text.includes(quote)&&!unknown.test(quote)&&!['dataAccess','boundary'].includes(key))matches=[quote]
    if(!matches.length&&asked===key&&!financial&&!unknown.test(text)&&!/预算|月活|优先|不分先后|都要|都重要|^\d+$/.test(text)
      &&!Object.values(fields).some(re=>re.test(text))&&!Object.keys(volumes(text)).length)matches=[text]
    if(!matches.length)continue
    if(key==='techBase'&&base.techBase&&asked!==key&&!correction.test(text)&&!matches.some(m=>/Shopify|WooCommerce|ERP|MES|CRM|自研/i.test(m)))continue
    const keep=['boundary','dataAccess','workflow','goal'].includes(key)&&!correction.test(text)
    patch[key]=[...new Set([...(keep&&base[key]?base[key].split('，'):[]),...matches])].join('，').slice(-300)
  }
  if(asked==='workflow'&&/补充.{0,8}在线|增加接口|增设网关/.test(text)&&!/不能补充|不愿意|不考虑|不接受|无法补充|不补充|不增加|是否|[?？]/.test(text)){
    patch.workflow=[patch.workflow||base.workflow,'补充在线采集能力，实际延迟待验证'].filter(Boolean).join('，').slice(-300)
  }
  if(asked==='workflow'&&/可以延迟|接受延迟|不用实时|不需要实时|可以按天|可以隔天|改成每天|改成每日|次日即可/.test(text)){
    patch.workflow=text.slice(0,300)
  }
  delete patch.workload
  const current=[],targets=[]
  let subject=''
  for(const part of parts){
    const context=/投流|广告投放|广告分析|投放分析/.test(part)?'投流':/选品|选款/.test(part)?'选品':/客服|咨询|工单/.test(part)?'客服':''
    if(context)subject=context
    const item=!context&&subject&&/每月|月均|提高到|增加到/.test(part)&&/分析|次|款/.test(part)?subject+part:part
    if(!Object.keys(volumes(item)).length)continue
    if(/计划|预计|目标|希望|接入后|提高到|增加到|未来|提升到/.test(part))targets.push(item)
    else current.push(item)
  }
  if(targets.length)patch.targetWorkload=[base.targetWorkload,...targets].filter(Boolean).join('，').slice(-300)
  const needs=patch.aiNeeds||base.aiNeeds||[]
  if(!current.length&&!targets.length&&asked==='workload'&&!financial&&!unknown.test(text)){
    const missing=needs.filter(n=>volumes(base.workload)[library[n].id]==null)
    if(missing.length===1&&/^(?:每月|月均|约)?\s*\d+\s*[万千]?\s*(次|单|件|条|款|分钟|个|份)?[。]?$/.test(text)){
      const name=taskName(missing[0])
      const unit=/\d[万千]?$/.test(text)?(name==='语音交互'?'分钟':'次'):''
      current.push(name+text+unit)
    }else if(!needs.length&&/\d/.test(text)&&!/预算|月活/.test(text))current.push(text)
  }
  if(current.length)patch.workload=[base.workload,...current].filter(Boolean).join('，').slice(-300)
  if(!base.scenario&&!patch.scenario&&!financial&&!/[?？]/.test(text)&&text.length>5)patch.scenario=text.slice(0,200)

  // A priority changes rollout, not scope. Only explicit exclusions shrink the bill.
  const remove=/(?:不需要|关闭|取消|不要|去掉|不做|暂缓|暂不(?:做|考虑|上)?|不考虑|删掉|移除)\s*(?:AI\s*)?(?:智能)?$/i
  const names=n=>[n,taskName(n),...({ads:['广告投放','投放'],knowledge:['知识库'],analytics:['设备数据分析'],llm:['答疑']}[library[n].id]||[])]
  function excluded(n){
    return parts.some(part=>names(n).some(name=>{
      const index=part.indexOf(name)
      if(index<0)return false
      const tail=part.slice(index+name.length).trim()
      return /^(?:先|本期)?(?:不做|暂缓|取消|暂不上|先不做|先不考虑|下期再做)$/.test(tail)||
        remove.test(part.slice(0,index))&&/^(?:了|功能|模块|需求|优化|[、和].*)?$/.test(tail)
    }))
  }
  const active=needs.filter(n=>!excluded(n))
  if(active.length!==needs.length)patch.aiNeeds=active
  if(/只上云|取消所有\s*AI|^不需要\s*AI[。!！]?$/i.test(text))patch.aiNeeds=[]
  delete patch.priority
  const explicit=parts.flatMap(part=>part.split(/但(?:是)?|不过|同时|然后|之后|再做/)).find(part=>/(?:优先|先做|先解决|先上线|先试点|首期做|第一期做)/.test(part)&&!/不优先|不分优先|没有优先|[?？]/.test(part))
  if(!active.length||patch.aiNeeds?.length===0||/没有先后|不分先后|不(?:区)?分优先|没有优先|取消优先|同等重要|一样重要|都重要|同时上线|全部并行/.test(text))patch.priority=''
  else if(explicit){
    const focus=active.filter(n=>names(n).some(name=>explicit.includes(name)))
    if(focus.length)patch.priority=focus.map(taskName).join('、')
  }else if(base.priority&&needs.some(n=>excluded(n)&&base.priority.includes(taskName(n))))patch.priority=''
  if(/数据不出|内网|脱敏|不外传|必须留厂|不得出厂|不能出厂|留在厂内|不出厂|不出境|私有化/.test(text))patch.dataSecurity='high'
  return patch
}

export function route(r){
  const source=[r.industry,r.scenario,r.techBase].join(' ')
  const cross=/跨境|独立站|出海/.test(source)
  const factory=/制造|工厂|产线/.test(source)
  const edu=/教育|课程|学习/.test(source)
  const design=designSummary(r,r.aiNeeds.map(n=>library[n].id))
  const {privateData,access}=design
  const entry=factory?'工厂内网':cross?'独立站与渠道':edu?'学员与教师端':/电商|零售/.test(source)?'商城与支付入口':(r.industry||'企业')+'业务入口'
  const measured=volumes(r.workload)
  const flows=r.aiNeeds.map(n=>{
    const id=library[n].id
    const [name,input,step,standard,quality]=tasks[id]
    const metric=/减少人工|节省|降本|提效|降低成本|工时/.test(r.goal)?'单次人工用时、'+quality:quality
    const plan=taskDesign(r,id)
    const priority=(r.priority||'').split(/然后|再做|之后|其次|再上|最后|[→>]/)[0]
    const primary=priority.includes(name)||priority.includes(n)||id==='ads'&&/广告投放/.test(priority)
    const offline=['file','scheduled'].includes(plan.mode)
    let process=step,output=standard
    if(id==='chatbot'){
      if(offline)process='按快照匹配政策与历史工单，标注数据时间'
      output=plan.auto&&!privateData?'仅低风险常见问题自动回复，退款转人工':
        offline?'生成答复草稿，最新订单由客服核实':'客服核对草稿后发送，退款转人工'
    }
    if(id==='analytics'&&plan.mode==='edge'){
      process='厂内实时预警，历史数据分批分析'
      output='现场人员确认告警，断网演练并实测延迟'
    }
    if(id==='asr'&&offline)process='分批转写录音，保留时间戳'
    if(id==='recommend'&&offline)process='离线生成候选商品，上线前复查库存'
    if(plan.review&&!/复核|审批|人工|核对|校订|客服核实/.test(output))output='人工复核后'+output
    if(plan.conflict)output+='。实时性待验证，需补充在线数据源'
    const quantity=measured[id]==null?'用量待验证':measured[id]+' '+library[n].unit+'/月'
    return {name,input,process,output,metric,primary,capability:n,...plan,quantity}
  }).sort((a,b)=>Number(b.primary)-Number(a.primary))
  if(!flows.length)flows.push({name:'业务上云',input:r.techBase||entry,process:r.peakFactor>=3?'弹性应用与订单队列':'应用服务与事务处理',output:'分批切流与备份恢复',metric:'故障恢复时间与月成本'})
  const first=flows.filter(f=>f.primary),later=flows.filter(f=>!f.primary)
  const validation=first.length?'先用历史样本验证'+first.map(f=>f.name+'的'+f.metric).join('、')+'。'+
    (later.length?'达标后再接入'+later.map(f=>f.name).join('、')+'。费用按全部所选模块估算。':''):
    flows.length>1?(cross&&flows.some(f=>f.name==='投流')&&flows.some(f=>f.name==='选品')?
      '先按商品编码对齐成本、库存和订单归因，核对退款后的毛利，再分别验证选品与投流建议。':
      '先核对各来源的数据口径和权限，再按各模块的验收指标决定是否上线。'):'用历史样本与现有流程对照，验证'+flows[0].metric+'。'
  const guard=privateData?'原件留在内网，未经许可不调用外部模型。云端模型费用仅作获批后的参考。':
    cross?'按市场隔离用户资料。广告花费与平台订阅另计。':'按角色授权，保留操作记录和人工回退流程。'
  return {entry,access,flows,cross,privateData,validation,guard,design}
}
export function preferred(vendors,r){
  const abroad=/美国|北美|海外|欧洲|欧美|日本|东南亚|新加坡|英国|境外|中国香港|中国台湾/.test(r.region||'')
  const local=['aliyun','tencent','huawei','volc','baidu']
  const score=v=>[v.partial?1:0,v.bill?.missing?.length||0,Number(local.includes(v.key)===abroad),Number(!!v.bill?.lines?.some(l=>l.quote?.example||l.quote?.reference)),Number(!v.partial&&r.budget>0&&v.monthly>r.budget),v.partial?0:v.monthly]
  return [...vendors].sort((a,b)=>{
    const x=score(a),y=score(b)
    for(let i=0;i<x.length;i++)if(x[i]!==y[i])return x[i]-y[i]
    return 0
  })
}

// Only a stated recovery period is comparable to a cash payback period.
// Advertising ROAS and sales goals require attribution data outside a cloud bill.
export function targetCheck(goal,c,investment){
  const months=goal?.match(/(\d+)\s*个?月(?:内|左右|之内)?(?:收回|回本|回收)|回(?:收期|本)[^\d]{0,6}(\d+)\s*个?月/)
  const term=Number(months?.[1]||months?.[2])
  if(!term)return /投产比|ROI|ROAS/i.test(goal)?'评估投产比还需试点的增量毛利和实际投入，暂不判断是否达标。':''
  if(!c.ready||investment.migration==null||(c.hasAI&&investment.integration==null))return '回本目标待验证，现状、实施费或报价尚不完整。'
  if(!c.full.setup)return '没有前期投入，请比较每月净现金变化。'
  if(c.full.payback&&c.full.payback<=term)return '按当前现金流，预计 '+c.full.payback+' 个月收回投入，符合 '+term+' 个月的目标。'
  const gap=Math.ceil(c.full.setup/term-c.full.saving)
  return '尚未达到 '+term+' 个月回本目标。每月还需增加约 ¥'+gap.toLocaleString('zh-CN')+' 净现金流，需通过业务试点验证。'
}

export function advisorTurn(facts,next,reviewing=false,financial=false){
  const blueprint=route(facts)
  const target=reviewing?'请确认以上模块是否符合实际流程，或者指出要新增、去掉或调整的环节。':
    next?.question||'可以查看技术路线了。请核对数据来源、人工分工和验收目标。'
  const flexible=!reviewing&&!blueprint.design.conflict&&['techBase','dataAccess','workflow','region','boundary','goal'].includes(next?.key)
  const context=[reviewing?'正在讨论架构，未确认。':'正在访谈。',facts.industry,facts.scenario,
    '以下是待验证的设计建议，不能当作客户现状或已授权动作。'+blueprint.flows.map(f=>f.name+'→'+(f.source||'')+'→'+f.output).join('、'),
    reviewing?'验证计划 '+blueprint.validation:'','客户说明的接入条件 '+facts.dataAccess,'流程和时效 '+facts.workflow,
    '系统 '+facts.techBase,'业务量 '+facts.workload,'地区 '+facts.region,'自动化边界 '+facts.boundary,
    '验收目标 '+facts.goal].join('。').slice(0,2600)+'。下一个问题 '+target.slice(0,300)+(flexible?'。允许改写追问':'。只写承接语')
  const lead=reviewing?blueprint.access+'。'+blueprint.validation:financial?'已记录这次提供的投入信息。':next?.reason||''
  return {context,lead,target,key:flexible?next.key:null}
}

// Keep the next missing fact deterministic, while letting the advisor ask
// about the customer's channel, workflow and operational constraints.
const prompts={
  dataAccess:accessPattern,
  workflow:/流程|步骤|反复|手工|时效|时间|多久|卡住|延迟|实时|当天|环节|等待|更新|频率|批量|周期/,
  techBase:/系统|平台|软件|工具|后台|表格|数据来源|导出|接口/,
  workload:/每月|月均|一个月|月度/,
  region:/国家|地区|语言|区域|市场|所在地/,
  boundary:/人工|审批|复核|限制|权限|自动|脱敏|外传|留在/,
  goal:/收回投资|收回投入|回本|回收|目标|达标|投产|指标|ROI|效果/i,
}
export function advisorReply(answer,key,lead,target){
  const fallback=[lead,target].filter(Boolean).join('\n\n')
  const text=answer.trim()
  if(/优先|最想|先解决|先选|最费时|最影响|最需要|先做哪|先从哪|先处理哪|哪一项|选一个|先落地|首要/.test(text))return fallback
  if(!text||text.length>260||/阿里云|腾讯云|华为云|火山引擎|AWS|Azure|Google Cloud|询价|报价|月费|¥|￥|方案概览|信息已齐|诊断完成|补齐|生成推荐方案|步骤[二三四]/i.test(text))return fallback
  const parts=text.replaceAll('**','').replace(/(\d),(?=\d{3}(?!\d))/g,'$1').replaceAll('|',' ').replace(/ +/g,' ').split(/(?:\n\s*|^)追问[：:]\s*/)
  if(parts.length>2||/[?？]/.test(parts[0]))return fallback
  const q=parts[1]?.trim()
  const useQuestion=!!(prompts[key]&&q&&/^[^?？]{5,120}[?？]$/.test(q)&&prompts[key].test(q)&&!/预算|月活|支出|费用|厂商/.test(q))
  const insight=parts[0].trim().replace(/\s+/g,' ')
  const speculative=/数据可共用|数据已打通|已开通接口|已获得授权|直接写回/.test(insight)
  return [speculative||insight.length>90?lead:insight||lead,useQuestion?q:target].filter(Boolean).join('\n\n')
}
