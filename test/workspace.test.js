import test from 'node:test'
import assert from 'node:assert/strict'
import { decisionSummary } from '../src/lib/summary.js'
import { topology, connector, nodeNames, width, height } from '../src/lib/topology.js'
import { modes, validatePlan, evaluate } from '../src/lib/decision.js'
import { demoCases } from '../src/data/demoCases.js'
import { AI_CAPABILITY_LIBRARY } from '../src/lib/catalog.js'
import { caseInvestment } from '../src/lib/investment.js'

function summary(budget,missing=[],ready=false,net=0){
  return decisionSummary({cost:{monthly:510.02,missing},effectiveRequirements:{budget},
    comparison:{rows:[{ready}],ready,full:{net}}})
}
test('缺价时不承诺预算余量，已超预算时只显示下限',()=>{
  assert.equal(summary(580,['托管数据库']).gap,'待核价')
  assert.deepEqual(summary(580,['托管数据库']).next,['cost','查看替代报价','rates'])
  assert.equal(summary(500,['托管数据库']).gap,'至少超出 ¥10.02')
  assert.equal(summary(500).next[0],'vendors')
})
test('按预算、基线及首年现金流给出行动入口',()=>{
  assert.equal(summary(0).next[0],'cost')
  assert.equal(summary(510.02).next[0],'assistant')
  assert.equal(summary(510.02,[],true,10).next[0],'report')
  assert.match(summary(600,[],true,-90).detail,/多支出 ¥90/)
})
test('真实报价案例缺项不展示回本，完整后按服务端结果显示',()=>{
  const base={market:{},mode:'balanced',requirements:demoCases[0].requirements,investment:caseInvestment('ecommerce')}
  const a=evaluate(validatePlan({...base,vendor:'azure'}))
  const b=evaluate(validatePlan({...base,vendor:'aws'}))
  assert.equal(decisionSummary(a).next[2],'rates')
  assert.equal(a.comparison.full.net,null)
  assert.ok(b.comparison.ready)
  assert.equal(decisionSummary(b).over,b.cost.monthly>b.effectiveRequirements.budget)
})
test('各档位及全能力方案架构节点可达、互不重叠且不超出画布',()=>{
  const cases=[{},...demoCases.map(c=>c.requirements),{dataSecurity:'high',aiNeeds:Object.keys(AI_CAPABILITY_LIBRARY)}]
  for(const requirements of cases) for(const mode of modes){
    const {architecture}=evaluate(validatePlan({market:{},requirements,mode}))
    const layout=topology(architecture)
    const placed=[]
    for(const {id} of architecture.nodes){
      assert.ok(nodeNames[id],id)
      const p=layout.positions[id]
      assert.ok(p.x>=0 && p.y>=0 && p.x+width<=layout.width && p.y+height<=layout.height,id)
      for(const q of placed) assert.ok(Math.abs(p.x-q.x)>=width || Math.abs(p.y-q.y)>=height,id)
      placed.push(p)
    }
    for(const {from,to} of architecture.edges){
      const path=connector(layout.positions[from],layout.positions[to])
      assert.doesNotMatch(path,/undefined|NaN/)
    }
  }
})
