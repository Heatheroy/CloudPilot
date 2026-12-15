// The three inputs used in the preview are independent of optional discovery
// questions. Never count a pricing fallback as information the owner supplied.
export function progress(req){
  const facts=[
    ['scenario','业务场景',!!req.scenario?.trim() || !!req.aiNeeds?.length],
    ['mau','月活人数',req.mau>0],
    ['budget','月预算',req.budget>0],
  ]
  const missing=facts.filter(([, ,known])=>!known)
  return {facts,missing,count:facts.length-missing.length}
}

// Resolve a short numeric answer only when the assistant just asked about a
// single known field. Don't promote unrelated amounts to the monthly budget.
export function coreAnswer(req,lastMessage,reply){
  const match=reply.normalize('NFKC').trim().match(/^(\d+(?:\.\d+)?)\s*([万千]?)\s*(人|元)?[。!]?$/)
  if(!match)return null
  const question=lastMessage?.trim().split(/[。！!？?\n]/).filter(Boolean).at(-1)||''
  const users=/月活|活跃用户|用户规模|MAU/i.test(question)
  const budget=/预算/.test(question)
  if(users===budget)return null
  const key=users?'mau':'budget'
  if(req[key] || (users?match[3]==='元':match[3]==='人'))return null
  const value=Number(match[1])*(match[2]==='万'?10000:match[2]==='千'?1000:1)
  if(value<=0 || value>(users?1e7:1e8))return null
  return {[key]:Math.round(value)}
}
