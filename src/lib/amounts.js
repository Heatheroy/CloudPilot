// Parse each monetary clause independently. Keep rollout caps separate from the pilot.
export const normalizeMoney=text=>text.normalize('NFKC').replace(/[*_`]/g,'').replace(/(\d+)万(\d)千/g,(_,w,k)=>String(Number(w)*10000+Number(k)*1000)).replace(/(\d),(?=\d{3}(?!\d))/g,'$1')
export const envelope=/预算|限额|额度|上限|封顶|不超过|控制|可用(?:于)?|最多(?:花|投入|支付)|计划投入|投放本金|支出限|最高支出|预算目标|年化/
export function amounts(text,asked){
  const clean=normalizeMoney(text)
  const result={fees:{},excluded:new Set(),caps:[]}
  let phase=''
  for(const part of clean.split(/[,;。\n]|以及(?=目前|当前)|(?=但目前|而目前)/)){
    if(/试点|首期|一期/.test(part))phase='试点'
    else if(/全量|全部上线|全面推广|三厂|扩展阶段/.test(part))phase='全量'
    if(/假设|如果|比如|是否|能否|[?？]|美元|美金|不确定/.test(part))continue
    const nums=[...part.matchAll(/(\d+(?:\.\d+)?)\s*([万千]?)\s*(元|块)?/g)]
      .filter(m=>! /^(?:人|名|次|单|个月|小时|倍|GB|%|家|厂|期|年|个厂)/i.test(part.slice(m.index+m[0].length)))
    if(nums.length!==1)continue
    const [,value,scale,unit]=nums[0]
    const n=Math.round(Number(value)*(scale==='万'?10000:scale==='千'?1000:1))
    if(n>1e8||/[-−]\s*\d/.test(part))continue
    const fee=/迁移后|搬迁后|迁移完成/.test(part)?'':/迁移|搬迁/.test(part)?'migration':/接入费|集成费|开发与接入|AI\s*接入预算/i.test(part)?'integration':''
    const other=/不含|不包含|不包括|广告投放.*月支出|广告(?:投放)?(?:预算|费|支出|本金|花费)|投流(?:费|预算|本金)|投放预算|一次性|实施费|年预算|年化|年度预算|每年|\/年|项目总预算/.test(part)
    if(fee||other||envelope.test(part))result.excluded.add(n)
    if(/不含|不包含|不包括|每年|年预算|年度预算|年化|预算不包括/.test(part))continue
    if(fee&&!/每月|月度|月预算|每个月/.test(part)&&/费用|迁移费|预算|接入费|集成费|一次性/.test(part)&&! /迁移后|接入后/.test(part)){
      result.fees[fee]=n
      continue
    }
    if(other||fee||!n||/并非|不是|原先|原来|之前的/.test(part))continue
    if(/实际支出|已付|实付|现有支出/.test(part)&&!envelope.test(part))continue
    const explicit=/预算|月上限|支出限额|月度上限|每月上限/.test(part)
    if(!explicit&&!((asked==='budget'||/云|AI/i.test(part))&&(/上限|封顶|限额|控制|不超过|可用于/.test(part)||asked==='budget'&&/^\s*(约|每月|月均|大约)?\s*[¥\d.万千元 ]+$/.test(part))))continue
    if(!unit&&!scale&&/月活|用户|订单|工时|请求|峰值|时延|次数/.test(part)&&! /预算\D{0,6}\d/.test(part))continue
    if(/每个?月|月度|月预算|一个月|\/月|按月|月上限|每月的/.test(part)||asked==='budget'){
      result.caps.push({phase,n,soft:/左右控制|内部按|控制目标|尽量|力争/.test(part)})
    }else if(/预算/.test(part)) result.pending=n
  }
  const hard=result.caps.filter(x=>!x.soft)
  const active=hard.findLast(x=>x.phase==='试点')||hard.at(-1)||result.caps.at(-1)
  if(active){
    result.monthly=active.n
    result.scope=result.caps.filter(x=>x.phase||result.caps.length>1).map(x=>(x.phase||'月度')+(x.soft?'控制目标':'预算')+' ¥'+x.n).join('，').slice(0,300)
  }
  return result
}
