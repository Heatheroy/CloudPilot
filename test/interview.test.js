import test from 'node:test'
import assert from 'node:assert/strict'
import {selectTurn,withTurn} from '../src/lib/interview.js'
import {discovery} from '../src/lib/journey.js'
import {createKimiAdapter} from '../server/adapters/ai/kimi.js'
const state=discovery({scenario:'工厂设备分析',techBase:'MES',aiNeeds:['设备数据智能分析']})
const proposal=JSON.stringify({topic:'workflow',insight:'预警延迟决定是否需要厂内计算。',question:'现场允许多长延迟？'})
test('模型可以变更访谈顺序，已回答或跳过的主题不会被反复追问',()=>{
 assert.match(selectTurn(state,proposal.replace('现场允许多长延迟？','现场通过哪些渠道接收预警？例如是否有车间大屏？')).content,/渠道接收预警？$/)
 assert.equal(selectTurn(state,proposal).key,'workflow')
 assert.equal(withTurn(state,'workflow').next.key,'workflow')
 assert.notEqual(selectTurn(state,proposal,['workflow']).key,'workflow')
 assert.notEqual(selectTurn(state,proposal.replace('workflow','techBase')).key,'techBase')
 assert.notEqual(selectTurn(state,proposal.replace('workflow','review')).key,'review')
})
test('Kimi K3 直连提取和自主访谈不发送旧模型参数',async t=>{
 const ai=createKimiAdapter({apiKey:'test',baseUrl:'https://api.moonshot.cn/v1',model:'kimi-k3.1-pro'})
 let calls=0
 t.mock.method(globalThis,'fetch',async(url,init)=>{
   const body=JSON.parse(init.body)
   assert.equal(url,'https://api.moonshot.cn/v1/chat/completions')
   assert.equal(body.thinking,undefined)
   assert.equal(body.temperature,undefined)
   assert.equal(body.reasoning_effort,'low')
   if(calls)assert.match(body.messages[0].content,/自主判断/)
   const content=calls++?proposal:'{"mau":450}'
   return new Response('data: '+JSON.stringify({choices:[{delta:{content}}]})+'\n\ndata: [DONE]\n\n')
 })
 assert.equal((await ai.analyze('月活450')).mau,450)
 assert.equal(await ai.chat({history:[],requirementSummary:'自主访谈',userText:'工厂',onToken:()=>{}}),proposal)
})
