// Capture monthly business quantities separately from the estimate of tokens
// per job. A simulation override always has precedence over these observations.
const keys={chatbot:'客服|工单|咨询|客服咨询',sourcing:'选品|候选商品|选款',ads:'投流|广告分析|投放分析|广告投放',asr:'语音|录音|转写',
  analytics:'设备分析|设备数据分析',knowledge:'内部知识库|知识库查询|制度查询',rag:'知识库问答|资料问答',
  llm:'智能答疑|大模型问答|答疑',recommend:'商品推荐|推荐请求'}
export function volumes(text=''){
  const result={}
  const normalized=text.normalize('NFKC').replace(/(\d),(?=\d{3}(?!\d))/g,'$1')
  for(const clause of normalized.split(/[,、;。\n]/)){
    if(/[-−]\s*\d|预算|支出|成本|假如|每天|每日|每周|日均|周均|每小时|每分钟|每秒|每季度|预计节省|减少|每年|[?？]/.test(clause))continue
    for(const [id,terms] of Object.entries(keys)){
      const unit=id==='asr'?'分钟':id==='ads'?'次|份':'次|单|款|件|条|个|份'
      const number='([0-9]+)\\s*([万千]?)\\s*(?:'+unit+')'
      const tag='(?:'+terms+')'
      const m=clause.match(new RegExp(tag+'[^0-9]{0,10}'+number))||clause.match(new RegExp(number+'(?:商品|产品)?'+tag))
      if(m&&!(id==='rag'&&/内部知识库问答/.test(m.input))){
        const n=Number(m[1])*(m[2]==='万'?1e4:m[2]==='千'?1e3:1)
        if(n<=1e8)result[id]=n
      }
    }
  }
  return result
}
