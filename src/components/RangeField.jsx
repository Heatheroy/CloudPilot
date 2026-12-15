import React, {useId, useState} from 'react'

// A transient draft lets users clear a field or enter a decimal without moving
// the slider to a spurious zero. Only valid input reaches the decision engine.
export function RangeField({label,value,min,max,step=1,suffix='',hint,onChange,rangeMax=max}){
  const id=useId()
  const [draft,setDraft]=useState(null)
  const [extent,setExtent]=useState(Math.max(rangeMax,value))
  const [notice,setNotice]=useState('')
  const upper=Math.max(extent,value)
  const precision=step===1 ? 1 : 'any'
  const valid=n=>n>=min && n<=max && (step!==1 || Number.isInteger(n))
  const limits='请输入 '+min+' 至 '+max.toLocaleString('zh-CN')+' 之间的'+(step===1?'整数':'数字')
  function edit(e){
    const raw=e.target.value
    const n=e.target.valueAsNumber
    setDraft(raw)
    setNotice(raw && !valid(n)?limits:'')
    if (valid(n)) {
      if(n>extent)setExtent(max)
      onChange(n)
    }
  }
  function finish(){
    if(draft!==null && (draft==='' || !valid(Number(draft)))) setNotice('已恢复上次有效值。'+limits)
    setDraft(null)
  }
  return <div className="slider-block">
    <div className="slider-head">
      <label htmlFor={id}>{label}</label>
      <div className="number-box">
        <input id={id} type="number" inputMode={step===1?'numeric':'decimal'} min={min} max={max} step={precision}
          value={draft??value} onFocus={e=>{setNotice('');e.target.select()}} onChange={edit} onBlur={finish}
          onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}} aria-describedby={id+'-hint'}/>
        <span>{suffix}</span>
      </div>
    </div>
    <input type="range" aria-label={label+'滑块'} min={min} max={upper} step={precision} value={value}
      onKeyDown={e=>{
        const direction={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1}[e.key]
        if(direction && step!==1){
          e.preventDefault()
          setNotice('')
          onChange(Math.max(min,Math.min(upper,Number((value+direction*step).toFixed(10)))))
        }
      }}
      style={{'--pct':(value-min)/(upper-min)*100+'%'}}
      onChange={e=>{setDraft(null);setNotice('');onChange(Number(e.target.valueAsNumber.toFixed(2)))}}/>
    <div id={id+'-hint'} className={'slider-hint '+(notice?'quote-needed':'')}>{notice||hint}</div>
  </div>
}
