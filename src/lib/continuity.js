import {route} from './journey.js'
import {rules,validateSolution} from './solution.js'
import {designPatterns} from './patterns.js'
import {AI_CAPABILITY_LIBRARY as library} from './catalog.js'

// Independent of the model and network. Build a priced, editable graph with
// the same validation as AI output, never replace an existing edit on error.
export function localDesign(req,selected=[]){
  const policy=rules(req),b=route(req),patterns=designPatterns(req,selected)
  const internal=policy.isolated||policy.private||policy.offline||req.dataSecurity==='high'
  const zone=internal?'local':'cloud'
  const nodes=[],edges=[]
  const add=(name,kind,why,area=zone)=>nodes.push({name:name.trim().slice(0,36)||'业务入口',zone:area,kind,why:why.trim().slice(0,140)||'需核对已有条件'})-1
  const link=(from,to,label)=>edges.push({from,to,label:label.trim().slice(0,60)||'待核对'})
  const start=add(req.techBase||b.entry,req.techBase&&!/从零|全新|没有系统/.test(req.techBase)?'reuse':'logic',req.dataAccess||'先核实已有数据和只读访问条件')
  const access=add(internal?'内网采集与校验':'接入与任务编排',internal?'logic':'compute',b.access||'校验数据并隔离不同任务')
  link(start,access,req.dataAccess||'业务输入，权限待核')
  const review=add('人工核对与留痕','review','核对建议及依据，未经审批不自动执行')
  const files=policy.offline&&/导出|文件|日报|CSV|Excel/i.test([req.workflow,req.dataAccess].join('。'))
  if(policy.offline){
    const existing=/工业网关|现场网关|边缘节点/.test(req.dataAccess)&&!/没有|拟|未部署|计划/.test(req.dataAccess)
    const sensor=add(existing?'现场网关只读采集':'现场实时采集 · 待核实',existing?'reuse':'quote','只接受现场信号。核实网关接口、缓存容量、时钟同步和掉线可用性。')
    const alarm=add('现场断网预警','alert','本地规则常驻，缓存事件，恢复后按事件编号补传')
    link(sensor,alarm,'现场信号，不依赖文件与云端响应')
    link(alarm,review,'异常及触发原因')
  }
  if(!internal&&req.aiNeeds.some(n=>/知识库/.test(n))){
    const store=add('授权文档库','storage','保存审核版本与访问范围，撤销权限时同步索引')
    link(start,store,'授权文档')
    link(store,access,'按权限检索的原文片段')
  }
  for(const flow of b.flows){
    const id=library[flow.capability]?.id
    const manual=id==='analytics'||policy.noAI
    const kind=!id?(internal?'quote':'db'):manual?'logic':internal?'quote':id==='asr'?'asr':'ai-'+id
    const why=!id?(internal?'核对本地容量和备份恢复费用':'存放业务状态，核实备份与恢复窗口'):
      id==='analytics'?'按设备和时间分组回放，先以规则验证误报，预测训练另评估':
      policy.noAI?'仅按既有规则生成候选，复杂请求人工处理':flow.process
    const task=add(!id?(internal?'本地运行与备份':'业务数据库'):flow.name+(kind==='quote'?' · 内网部署':'处理'),kind,why)
    if(files&&id==='analytics'){
      const batch=add('历史文件分批导入','logic','先按厂区、设备、采集时间去重，识别缺报。历史快照不触发现场预警。')
      link(access,batch,'文件与数据截止时间')
      link(batch,task,'历史样本，仅用于趋势回放')
    }else link(access,task,[flow.input,flow.source].filter(Boolean).join(' · ')||'已校验的数据')
    link(task,review,manual?'规则结果，待人工确认':flow.output)
  }
  return validateSolution({origin:'local',title:(req.industry||'企业').slice(0,16)+' · '+b.flows.map(f=>f.name).join('、').slice(0,32),
    summary:(internal?'按保守边界在企业内部处理，需核实现有算力和私有服务费用。':'按业务任务分别处理，先用只读数据验证，再决定是否接入写操作。')+b.validation.slice(0,230),
    nodes,edges,checks:[req.goal?.trim().slice(0,125),policy.offline&&'断开外网复测现场告警。文件快照不能替代实时信号。',...patterns.map(p=>p.check),
      '用真实峰值复核容量与账单，先演练人工回退。'].filter(Boolean).slice(0,6)},req)
}
