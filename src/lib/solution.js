// Only structural data crosses the trust boundary. Prices come from the quote engine.
import { AI_CAPABILITY_LIBRARY as library } from './catalog.js'
export const zones={local:'企业内网',cloud:'云端',external:'第三方'}
export const kinds={reuse:'复用',logic:'业务逻辑',review:'人工审批',mask:'脱敏出口',alert:'本地预警',quote:'待询价'}
export const rates={compute:'云算力',storage:'对象存储',db:'托管数据库',gw:'API 网关',cdn:'CDN',lb:'负载均衡',redis:'缓存',waf:'防火墙',vector:'向量检索'}
export function resources(req){
  return {...rates,...Object.fromEntries(req.aiNeeds.map(label=>{
    const id=library[label].id
    return [id==='asr'?id:'ai-'+id,label]
  }))}
}
export function rules(req){
  const text=[req.boundary,req.workflow,req.scenario,req.description,req.dataAccess,req.goal].join('。')
  return {
    isolated:/完全离线|禁止上云|不允许上云|任何数据不得外发|全部本地部署|完全私有化|禁止外发/.test(text),
    private:/留厂|留在厂内|不出厂|不出企业|不能出厂|不得出厂|留在厂内|仅限内网|不得外发|不能外发|不外传|脱敏/.test(text),
    offline:/断网|外网中断|断外网|外网断开/.test(text)&&/预警|告警|报警/.test(text),
    approval:/人工(?:确认|审[批核]|复核)|人审|人工决定|人工批准/.test(text),
    noAI:/不用大模型|禁止使用大模型|不要大模型|不使用大模型|不接入大模型/.test(text),
  }
}
function requireThat(ok,msg){
  if(!ok)throw Object.assign(new Error(msg),{status:400})
}
function string(v,max=140){
  requireThat(typeof v==='string'&&v.trim()&&v.length<=max,'架构字段缺失或过长')
  return v.trim()
}
export function validateSolution(input,req){
  const notes=input?.notes??''
  requireThat(typeof notes==='string'&&notes.length<=2400,'修改意见过长，请整理需求后重新生成')
  const spec=resources(req), policy=rules({...req,boundary:[req.boundary,notes].join('。')})
  const {nodes,edges}=input||{}
  requireThat(Array.isArray(nodes)&&nodes.length>=2&&nodes.length<=18,'请提供 2 到 18 个组件')
  requireThat(Array.isArray(edges)&&edges.length>0&&edges.length<=32,'请提供 1 到 32 条数据流')
  const used=new Set()
  const clean=nodes.map((node,i)=>{
    const {zone,kind}=node||{}
    requireThat(typeof zone==='string'&&Object.hasOwn(zones,zone),'部署区域无效')
    requireThat(!policy.isolated||zone==='local','全本地要求下不可使用外部服务')
    requireThat(typeof kind==='string'&&(Object.hasOwn(kinds,kind)||Object.hasOwn(spec,kind)),'服务类型未匹配，请将目录外组件标为 quote')
    if(Object.hasOwn(spec,kind)){
      requireThat(zone==='cloud'&&!used.has(kind),'云资源应在云端并合并同类用量')
      requireThat(!policy.noAI||!kind.startsWith('ai-'),'需求禁止调用大模型')
      used.add(kind)
    }
    if(['alert','mask'].includes(kind))requireThat(zone==='local','告警及脱敏出口必须在本地')
    const name=string(node.name,36),why=string(node.why)
    const training=kind==='ai-analytics'&&/训练|时序预测|预测模型/.test(name+why)
    return {id:'n'+i,name,zone,kind:training?'quote':kind,why}
  })
  const pairs=new Set()
  const links=edges.map(edge=>{
    const {from,to}=edge||{}
    requireThat(Number.isInteger(from)&&Number.isInteger(to)&&clean[from]&&clean[to]&&from!==to,'连线必须引用两个不同的有效节点')
    const key=from+'-'+to
    requireThat(!pairs.has(key),'重复连接，请合并同向数据流')
    pairs.add(key)
    if(policy.private&&clean[from].zone==='local'&&clean[to].zone!=='local')
      requireThat(clean[from].kind==='mask','本地数据外发前必须通过脱敏出口')
    return {from,to,label:string(edge.label,60)}
  })
  // Independent workflows (e.g. local alarms and a document library) need no shared edge.
  requireThat(clean.every((_,i)=>links.some(e=>e.from===i||e.to===i)),'存在没有输入或输出的孤立组件')
  if(policy.private)requireThat(clean.some(n=>n.zone==='local'),'请保留本地数据处理边界')
  if(policy.approval)requireThat(clean.some((n,i)=>n.kind==='review'&&links.some(e=>e.to===i)),'缺少接收建议的人工审批环节')
  if(policy.offline){
    const reachable=new Set(clean.flatMap((n,i)=>n.zone==='local'&&n.kind!=='alert'&&!links.some(e=>e.to===i)?[i]:[]))
    for(let i=0;i<clean.length;i++)for(const e of links)
      if(reachable.has(e.from)&&clean[e.to].zone==='local')reachable.add(e.to)
    requireThat([...reachable].some(i=>clean[i].kind==='alert'),'断网告警需要从本地采集源到现场预警的完整本地路径')
  }
  requireThat(Array.isArray(input.checks)&&input.checks.length>0&&input.checks.length<=6,'请列出验收条件')
  // Keep one explicit unpriced host per deployment zone when processing
  // steps have no separately identified runtime. No surprise zero-cost edge.
  for(const zone of ['local','cloud']){
    const group=clean.filter(n=>n.zone===zone)
    const work=group.find(n=>n.kind==='logic')||group.find(n=>n.kind==='mask'||n.kind==='alert')
    if(work&&!group.some(n=>n.kind==='compute'||(['quote','reuse'].includes(n.kind)&&!/只读采集/.test(n.name)&&/网关|服务器|主机|算力|集群|边缘节点|云函数/.test(n.name)))){
      work.host=true
    }
  }
  return {version:1,...(input.origin==='local'?{origin:'local'}:{}),notes,title:string(input.title,60),summary:string(input.summary,360),checks:input.checks.map(v=>string(v)),nodes:clean,edges:links}
}
export const billId=node=>node.host||node.kind==='quote'?'custom-'+node.id:node.kind
export function designServices(design,cost){
  return design.nodes.map(node=>{
    const line=cost.lines.find(l=>l.id===billId(node))
    return {...node,layer:line?.layer||'app',icon:'Boxes',phase:'now',label:node.name,
      solves:[zones[node.zone],kinds[node.kind]||line?.name,line?.quote?.sku,node.why].filter(Boolean).join(' · ')}
  })
}
// Use the engine for quantities, the graph for membership. Never silently
// substitute a public cloud product for hardware, a SaaS contract or local AI.
export function designLines(design,lines,baseline=false){
  const result=[]
  for(const n of design.nodes){
    const id=billId(n)
    if(!n.host&&Object.hasOwn(kinds,n.kind)&&n.kind!=='quote')continue
    if(baseline&&(id.startsWith('ai-')||id==='asr'||id==='vector'))continue
    const matched=lines.find(l=>l.id===id)
    result.push(matched||{id,name:n.host?zones[n.zone]+'运行环境 · '+n.name:n.name,layer:id==='vector'?'data':'app',qty:1,unit:'套',formula:n.host?'需确认运行环境能否复用，未计入月费':n.kind==='quote'?'需单独询价，未计入月费':'架构指定，默认一套，需复核规格',icon:'Boxes'})
  }
  return result
}
