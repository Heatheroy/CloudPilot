// Scope operational constraints to the process that supplied them. A read API
// for orders says nothing about access to the advertising account.
const fields={
  chatbot:/客服|工单|咨询|售后|退款|订单/,
  sourcing:/选品|采购|选款|成本表|供应商|商品库|库存|采购价/,
  ads:/投流|广告|投放|调价/,
  knowledge:/内部知识|制度|内网文档/,
  rag:/知识库问答|课程资料/,
  quality:/质检|质量检测|质量追溯|缺陷分析/,
  analytics:/设备|产线|传感器|工业网关|现场网关|OPC UA|Modbus|现场预警|断网预警|断网.{0,10}预警|其他厂区|其他工厂/i,
  recommend:/推荐|浏览记录/,
  llm:/答疑|大模型问答/,
  asr:/录音|转写|语音/,
}
export const accessPattern=/工业网关|现场网关|OPC UA|Modbus|接口|API|Webhook|手工整理|手工导|人工导|导出|导表|导入|CSV|Excel|表格|数据库直连|实时同步/i
export const timingPattern=/在线.{0,6}(?:采集|查询)|即时|实时|秒内|分钟内|次日|隔天|每天|每日|每周|按天|按周|日更|周更|批量|离线|定时|按小时|延迟|积压|反复查|手动整理|响应慢|手工核对|人工整理|人工查|手动查|重复录入|来不及|耗时|卡在|需要切换|复制粘贴/
export const boundaryPattern=/审批|转人工|需确认|人审|人工(?:确认|复核|审核|操作|处理|决定|发送)|先审核|只读|不出厂|不出企业|不出境|不外传|必须留厂|不得出厂|不能出厂|留在厂内|脱敏|只(?:给|出|做)建议|仅建议|(?:不|不要|不允许|允许|可以|可|禁止)自动|自动执行|自动回复|不得外发|内网部署|私有化/
const scopes=part=>Object.keys(fields).filter(id=>fields[id].test(part))
const shared=/全部|所有|统一|均可|全都/
// Keep the subject of short continuations like “客服查订单，要实时查”.
// Scope within one message only. Never inherit the previous turn's subject.
export function evidence(parts,pattern){
  const result=[]
  let last=''
  for(const part of parts){
    const named=scopes(part).length>0
    if(pattern.test(part)){
      if(last&&!named&&!shared.test(part)&&/^(?:要|需|必须|只能|可以|每天|每周|希望|要求|不允许|不能|无法|可用)/.test(part)){
        if(result.at(-1)===last)result.pop()
        result.push(last+' '+part)
      }else result.push(part)
    }
    last=named?part:''
  }
  return result
}
function relevant(value,id){
  const parts=(value||'').split(/[，,。；;\n]/)
  const specific=parts.filter(s=>fields[id]?.test(s))
  return parts.filter(s=>!id||shared.test(s)||fields[id]?.test(s)||
    !scopes(s).length&&(!/^(其他|其余|剩下)/.test(s)||!specific.length)).join('，')
}

export function taskDesign(r,id){
  const source=relevant(r.dataAccess,id)||relevant(r.techBase,id)
  const cadence=relevant(r.workflow,id)
  const policy=relevant(r.boundary,id)
  const unavailable=/(没有|暂无|不支持|无|不能用|未开通|没开|无法调用)\s*(数据|开放|读取)?(接口|API)|(?:API|接口)(?:未开放|不可用|没开|未开通)/i.test(source)
  const file=/导表|导入|导出|CSV|Excel|表格/i.test(source)&&!/无法导出|不能导出|不支持导出/.test(source)
  const api=!unavailable&&!/希望|计划|假如|如果|考虑|想要|拟接|打算|能否|是否/.test(source)&&/接口|API|Webhook|数据库直连|实时同步/i.test(source)&&!/只(?:能|支持)?(?:每天|每周)?导[表出]|仅支持导出|待确认|不确定|还需确认|没有权限|未授权/.test(source)
  const live=/实时|秒内|分钟内|即时/.test(cadence)&&!/(?:无需|不用|不要求|不需要|不必)实时/.test(cadence)
  const batch=/次日|隔天|每天|每日|每周|按天|按周|日更|周更|批量|离线|定时|按小时/.test(cadence)
  const edge=id==='analytics'&&/工业网关|现场网关|OPC UA|Modbus/i.test(source+' '+cadence)&&!/没有网关|没有工业网关|没有现场网关|未部署网关/.test(source)
  const mode=edge?'edge':api?(batch&&!live?'scheduled':'api'):file?'file':'unknown'
  const known=edge||file||api||unavailable||/手工整理|没有权限|未授权/.test(source)
  const sourceLabel={edge:'厂内网关采集，验证端到端延迟',file:'文件校验后分批导入',scheduled:'定时增量拉取',api:'只读接口按需查询',unknown:'先验证样本与读取权限'}[mode]
  const review=/审批|人审|需确认|不要自动|复核|人工|只读|建议|审核|禁止|不自动/.test(policy)
  const auto=!review&&api&&mode!=='scheduled'&&/(允许|可以|可|同意).{0,5}自动回复/.test(policy)&&!/不可|不允许|不可以|希望|计划|能否|是否/.test(policy)
  return {mode,known,source:sourceLabel,review,auto,live,conflict:live&&known&&!api&&!edge,policy,cadence}
}

export function designSummary(r,ids){
  const plans=(ids.length?ids:[null]).map(id=>taskDesign(r,id))
  const modes=new Set(plans.map(p=>p.mode))
  const files=modes.has('file')
  const api=modes.has('api')||modes.has('scheduled')
  const access=modes.has('edge')?'厂内采集与本地预警':files&&api?'接口与文件分流':files?'文件校验与批量导入':api?modes.has('api')?'只读接口与权限校验':'定时增量同步':'核对样本与数据权限'
  const privateData=r.dataSecurity==='high'||/不出厂|必须留厂|不得出厂|不能出厂|留在厂内|不外传|不出企业|不出境|私有化/.test(r.boundary)
  return {files,api,privateData,access:(privateData?'内网脱敏 · ':'')+access,
    review:plans.some(p=>p.review),unknown:modes.has('unknown'),conflict:plans.some(p=>p.conflict)}
}
