import {test} from 'node:test'
import assert from 'node:assert/strict'
import {validatePlan,evaluate} from '../src/lib/decision.js'
import {graphLayout} from '../src/lib/graph.js'
import {validateSolution} from '../src/lib/solution.js'
import {generateDesign} from '../server/architect.js'
import {demoCases} from '../src/data/demoCases.js'

const requirements={...demoCases[0].requirements,boundary:'退款需人工审批'}
const n=(name,kind,zone='cloud')=>({name,kind,zone,why:'流程验证'})
const e=(from,to)=>({from,to,label:'订单'})
const draft={
  title:'客服服务',summary:'读取后人工审批',checks:['以工单验证'],
  nodes:[n('ERP','reuse'),n('订单查询','compute'),n('退款确认','review'),n('客服','ai-chatbot')],
  edges:[e(0,1),e(1,3),e(3,2),e(2,1)]
}
const plan=(design=draft)=>validatePlan({requirements,design,market:{},confirmed:true})
test('确认架构后仅按所选资源生成12家厂商账单，组件删除、复用与历史方案重载',()=>{
 const p=plan(), r=evaluate(p)
 assert.equal(r.vendors.length,12)
 for(const v of r.vendors)assert.deepEqual(v.bill.lines.map(l=>l.id),['compute','ai-chatbot'])
 assert.deepEqual(r.report.services.map(n=>n.name),draft.nodes.map(n=>n.name))
 assert.equal(r.architecture.edges.length,4)
 assert.deepEqual(evaluate(validatePlan(JSON.parse(JSON.stringify(p)))).cost,r.cost)
 const q=structuredClone(draft)
 q.nodes[1]=n('现有服务器','reuse')
 assert.ok(evaluate(plan(q)).cost.monthly<r.cost.monthly)
 assert.equal(evaluate(plan(q)).cost.lines.length,1)
 assert.ok(evaluate(validatePlan({market:{},requirements})).cost.lines.some(l=>l.id==='db'))
})
test('企业本地硬件不匹配云价，未报价时阻止回本承诺，合同单价能复算',()=>{
 const p=plan({...draft,nodes:[n('网关','quote','local'),...draft.nodes.slice(1)]})
 const r=evaluate(p)
 assert.deepEqual(r.cost.missing,['网关'])
 assert.equal(r.comparison.ready,false)
 assert.equal(r.comparison.full.net,null)
 p.market.manual['aliyun/balanced/custom-n0']=520
 const updated=evaluate(validatePlan(p))
 assert.equal(updated.cost.lines[0].amount,520)
 assert.equal(updated.cost.monthly,Math.round((r.cost.monthly+520)*100)/100)
})
test('拒绝悬空边、未知资源、重复计费、未授权外传、缺审批及不合规云模型',()=>{
 for(const bad of [
   {...draft,edges:[e(0,11)]},
   {...draft,nodes:[...draft.nodes,n('无连接','logic')]},
   {...draft,nodes:[n('数据库','magic'),...draft.nodes.slice(1)]},
   {...draft,nodes:[n('第二组','compute'),...draft.nodes.slice(1)]},
   {...draft,notes:'禁止上云'},
   {...draft,notes:'禁止使用大模型'},
   {...draft,notes:'原始数据必须留厂',nodes:[n('ERP','reuse','local'),...draft.nodes.slice(1)]},
   {...draft,nodes:draft.nodes.map(x=>x.kind==='review'?n('自动退款','logic'):x)},
 ])assert.throws(()=>plan(bad))
})
test('断网告警必须具备完整厂内路径，允许文档与预警分离，运行环境缺失要补价',()=>{
 const r={...demoCases[1].requirements,workflow:'断网预警',boundary:'必须留厂'}
 const a={...draft,nodes:[n('设备','reuse','local'),n('异常分析','logic','local'),n('本地预警','alert','local'),n('文档','reuse','local'),n('问答','quote','local')],edges:[e(0,1),e(1,2),e(3,4)]}
 assert.equal(validateSolution(a,r).nodes[1].host,true)
 assert.throws(()=>validateSolution({...a,edges:[e(0,1),e(2,1),e(3,4)]},r),/本地路径/)
})
test('布局处理回路与分支，节点不重叠，所有连接可绘制',()=>{
 const graph=graphLayout(draft)
 assert.equal(graph.paths.length,draft.edges.length)
 for(const path of graph.paths)assert.doesNotMatch(path,/NaN|undefined/)
 for(const a of graph.points)for(const b of graph.points)if(a!==b)assert.ok(Math.abs(a.x-b.x)>=160||Math.abs(a.y-b.y)>=68)
})
test('架构建议携带前版与修改请求，格式不合格时只重试一次',async()=>{
 let count=0
 const ai={design:async text=>{
  const input=JSON.parse(text)
  assert.equal(input.previous.title,draft.title)
  assert.equal(input.instruction,'复用 ERP')
  return count++?JSON.stringify(draft):'invalid'
 }}
 const updated=await generateDesign(ai,requirements,draft,'复用 ERP')
 assert.equal(updated.notes,'复用 ERP')
 assert.equal(count,2)
})
test('定向移除缓存时，不允许模型一并删掉未涉及的对象存储',async()=>{
 const prev={...draft,nodes:[...draft.nodes,n('对象存储','storage')],edges:[...draft.edges,e(1,4)]}
 const ai={design:async()=>JSON.stringify(draft)}
 await assert.rejects(generateDesign(ai,requirements,prev,'去掉缓存'),/storage/)
})
test('本地承载与模型训练的缺价项重载后保持一致，不作为文本 Token 计费',()=>{
 const r={...demoCases[1].requirements}
 const a={...draft,nodes:[n('本地业务','logic','local'),n('脱敏','mask','local'),n('模型训练','ai-analytics')],edges:[e(0,1),e(1,2)]}
 const p=validatePlan({requirements:r,design:a,market:{}})
 const cost=evaluate(p).cost
 assert.equal(cost.missing.length,2)
 assert.equal(cost.aiCost,0)
 assert.deepEqual(validatePlan(p).design,p.design)
})
