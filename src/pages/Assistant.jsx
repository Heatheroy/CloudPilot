import React, { useEffect, useRef, useState } from 'react'
import { useApp } from '../store/AppContext.jsx'
import { Icon } from '../components/Icons.jsx'
import { Card, ProgressRing, Disclaimer } from '../components/UI.jsx'
import ModelChoice from '../components/ModelChoice.jsx'
import { AI_CAPABILITY_LIBRARY } from '../lib/catalog.js'
import { rowLabels, fees } from '../lib/intake.js'
import { IntakeResult } from '../components/IntakeResult.jsx'
import { numericBounds } from '../lib/decision.js'

const QUICK_PROMPTS = [
  '我们是一家 SaaS 公司，有 5000 月活，想做 AI 客服，预算 8000 元',
  '制造业企业，500 人，重视数据安全，想建内部知识库',
  '教育创业公司，1000 用户，需要大模型答疑和语音交互',
]

function RequirementPanel() {
  const { effectiveRequirements:requirements, patchRequirements, diagnosis, formFirst,interview,investment,setInvestment } = useApp()
  const {count,list,next}=interview
  const financial=['before','hours','targetHours','residual','migration','integration','hourly']
  const current=next?.key
  const ledger=useRef(null)
  useEffect(()=>{
    if(!ledger.current||!financial.includes(current))return
    ledger.current.open=true
    const field=ledger.current.querySelector('[data-entry="'+current+'"]')
    if(field&&!formFirst)field.scrollIntoView({block:'nearest'})
  },[current,formFirst])
  const fields = [
    { key: 'industry', label: '所属行业', type: 'text' },
    { key: 'scenario', label: '业务场景', type: 'text' },
    { key:'workflow',label:'当前流程与时效',type:'text' },
    { key:'techBase',label:'现有系统与数据',type:'text' },
    { key:'dataAccess',label:'数据接入方式',type:'text' },
    { key:'priority',label:'试点顺序（选填）',type:'text' },
    { key:'workload',label:'当前月业务量',type:'text' },
    { key:'targetWorkload',label:'目标月业务量',type:'text' },
    { key:'region',label:'市场与语言',type:'text' },
    { key:'boundary',label:'自动化与数据边界',type:'text' },
    { key:'goal',label:'验收目标',type:'text' },
    { key: 'companySize', label: '企业规模', type: 'text' },
    { key: 'mau', label: '月活用户', type: 'number' },
    { key: 'peakFactor', label:'峰值倍数', type:'number' },
    { key: 'growth', label:'未来规划', type:'text' },

    { key: 'budget', label: '云与 AI 月预算上限（元）', type: 'number' },
  ]

  return (
    <Card className="requirement-panel">
      <div className="panel-head" title="核心信息进度">
        <div>
          <h3>企业需求</h3><span className="muted small">{count} 项已记录 · {next?'接下来核对'+next.label:'可确认架构'}</span>
        </div>
        <ProgressRing value={Math.round(count/list.length*100)} size={58} stroke={5} label="%" />
      </div>

      <button className="cp-ledger-link" onClick={()=>{ledger.current.open=true;ledger.current.scrollIntoView({block:'nearest'})}}>
        <span>月预算 <b>{requirements.budget?'¥'+requirements.budget.toLocaleString():'待确认'}</b></span>
        <span>现有 IT 月支出 <b>{investment.basis==='modules'?'按模块':investment.total?.before!=null?'¥'+investment.total.before.toLocaleString():'待确认'} ›</b></span>
      </button>
      <div className="form-block">

        {fields.filter(f=>!['growth','companySize','peakFactor'].includes(f.key)).map((f) => (
          <label className={current===f.key?"field-row cp-active":"field-row"} key={f.key}>
            <span>{f.label}</span>
            {f.type==='text'&&requirements[f.key]?.length>32?<textarea rows={3} value={requirements[f.key]} maxLength={300} onChange={e=>patchRequirements({[f.key]:e.target.value})}/>:<input
              autoFocus={formFirst && f.key==='industry'} type={f.type}
              maxLength={300} min={f.type==='number'?0:undefined} max={numericBounds[f.key]?.[1]} step={f.key==='mau'?1:'any'} value={requirements[f.key] || ''}
              onChange={(e) => patchRequirements({ [f.key]: f.type === 'number' ? Math.min(numericBounds[f.key][1], Math.max(numericBounds[f.key][0], f.key==='mau'?Math.round(Number(e.target.value)):Number(e.target.value))) : e.target.value })}
              placeholder={f.key==='scenario'&&requirements.aiNeeds.length?requirements.aiNeeds.join('、'):`填写${f.label}`}
            />}
            {f.key==='budget'&&requirements.budgetScope&&<small>{requirements.budgetScope}。请按当前测算阶段核对上限。</small>}
          </label>
        ))}
        <label className="field-row">
          <span>数据安全</span>
          <select value={requirements.dataSecurity} onChange={(e) => patchRequirements({ dataSecurity: e.target.value })}>
            <option value="standard">标准要求</option>
            <option value="high">高要求 / 数据不出企业</option>
          </select>
        </label>
        <div className="field-row ai-needs-row">
          <span>AI 能力</span>
          <div className="ai-need-tags">
            {Object.keys(AI_CAPABILITY_LIBRARY).map((n) => {
              const on = (requirements.aiNeeds || []).includes(n)
              return (
                <button key={n} aria-pressed={on} className={`select-tag ${on ? 'on' : ''}`}
                  onClick={() => patchRequirements({
                    aiNeeds: on ? requirements.aiNeeds.filter((x) => x !== n) : [...(requirements.aiNeeds || []), n],
                  })}>
                  {n}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      <details className="more-fields cp-ledger" ref={ledger} open={formFirst||financial.includes(current)}>
        <summary>现有投入与实施费用 · {financial.filter(k=>!list.some(x=>x.key===k&&!x.known)&&list.some(x=>x.key===k)).length} / {list.filter(x=>financial.includes(x.key)).length}</summary>
        <p className="report-note">和月预算分开核对。只统计本次业务范围，未确定的金额留空，确实没有填 0。</p>
        {[
          ['每月实际付款',['before','residual']],
          ['一次性投入',['migration','integration']],
          ['团队工时与产能',['hours','targetHours','hourly']]
        ].map(([title,keys])=><div key={title}>
          <h4>{title}</h4>
          {keys.filter(k=>requirements.aiNeeds.length||!['integration','targetHours'].includes(k)).map(key=>{
            const fee=Object.hasOwn(fees,key)
            const value=fee?investment[key]:investment.total?.[key]
            const item=list.find(x=>x.key===key)
            const label=({before:'现有 IT、软件与外包月支出',residual:'上线后每月保留的原支出'})[key]||rowLabels[key]||fees[key]
            if(!fee&&investment.basis==='modules')return <p key={key} className="report-note">{label} · 按模块记录，可在「投入与收益」核对</p>
            return <label className={current===key?'field-row cp-active':'field-row'} key={key} data-entry={key}>
              <span>{label}（{/hours/i.test(key)?'小时':key==='hourly'?'元/小时':'元'}）</span>
              <input type="number" min={0} max={1e8} step="any" value={value??''} placeholder={item?.skipped?'已跳过，待确认':'待填写'} onChange={e=>{
                const n=e.target.value===''?undefined:Math.min(1e8,Math.max(0,Number(e.target.value)))
                setInvestment(v=>fee?{...v,[key]:n}:{...v,basis:'total',total:{...v.total,[key]:n}})
              }}/>
            </label>
          })}
        </div>)}
        <small>工时折算只衡量产能，不计入现金节省。</small>
      </details>
      <details className="more-fields">
        <summary>企业规模、峰值与规划</summary>
        {fields.filter(f=>['growth','companySize','peakFactor'].includes(f.key)).map(f=>
          <label className="field-row" key={f.key}><span>{f.label}</span>
            <input type={f.type} maxLength={300} min={1} max={100} step="any" value={requirements[f.key]||''}
              onChange={e=>patchRequirements({[f.key]:f.type==='number'?Math.max(1,Math.min(100,Number(e.target.value))):e.target.value})}/>
          </label>)}
      </details>
      {diagnosis.constraints.length>0 && <details className="more-fields"><summary>需要关注的问题 · {diagnosis.constraints.length}</summary>
        {diagnosis.constraints.map((c,i)=><p className="report-note" key={i}>{c.text}</p>)}</details>}
      <Disclaimer text="架构确认后再匹配厂商。未提供的现有支出不会被当成零。" compact />
    </Card>
  )
}

export default function Assistant() {
  const { interview,skipQuestion,formFirst,setFormFirst,messages, sendMessage, busy, aiStatus, stopGenerating, effectiveRequirements:requirements, intake } = useApp()
  const [input, setInput] = useState('')
  const endRef = useRef(null)

  useEffect(() => {
    const body=endRef.current?.parentElement
    if(body) body.scrollTop=messages.length===1?0:body.scrollHeight
  }, [messages,intake])

  const send = (text) => {
    const value = (text ?? input).trim()
    if (!value || busy) return
    setInput('')
    sendMessage(value)
  }

  const {count,list,next}=interview
  const ready = !next

  return (
    <div className="page assistant-page">
      <div className="page-heading">
        <div>

          <h1>AI 需求诊断</h1>
          <p>可以一次说多项。回答过的投入会自动带入测算，不确定的数据可以暂留空白。</p>
        </div>
      </div>

      <div className="page-tabs mobile-views"><button aria-pressed={!formFirst} onClick={()=>setFormFirst(false)}>AI 对话</button><button aria-pressed={formFirst} onClick={()=>setFormFirst(true)}>填写需求</button></div>
      <div className={'assistant-layout '+(formFirst?'form-first':'chat-first')}>
        <Card className="chat-card">
          <div className="chat-head">
            <div className="chat-avatar"><Icon name="Bot" size={19} /></div>
            <div>
              <strong>CloudPilot 顾问</strong>
              <span>理解业务 · 识别约束 · 逐步追问</span>
            </div>
            <span className="chat-head-status"><span className={`live-dot ${busy ? 'thinking' : ''}`} />{busy ? '思考中' : aiStatus.mode}</span>
          </div>

          <div className="chat-body" role="log" aria-label="顾问对话">
            {messages.map((m, i) => (
              <div key={m.id || i} className={`chat-msg ${m.role}`}>
                {m.role === 'assistant' && <div className="msg-avatar"><Icon name="Sparkles" size={14} /></div>}
                <div className="msg-bubble">{m.content ? m.content.split(/(\*\*[^*]+\*\*)/g).map((s,i)=>s.startsWith('**') && s.endsWith('**')?<strong key={i}>{s.slice(2,-2)}</strong>:s) : <span className="typing"><i /><i /><i /></span>}</div>
              </div>
            ))}
            <IntakeResult inChat/>
            <div ref={endRef} />
          </div>

          {!requirements.description && messages.length <= 1 && (
            <div className="quick-prompts">
              <span>试用示例</span>
              {QUICK_PROMPTS.map((q,i) => <button key={q} title={q} onClick={() => setInput(q)}>{['SaaS 客服','工厂知识库','教育答疑'][i]}</button>)}
            </div>
          )}

          <ModelChoice />
          <div className="chat-input">
            <textarea aria-label="与顾问对话"
              value={input} maxLength={3000}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (!e.nativeEvent.isComposing && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }}
              placeholder={next?'请输入'+next.label+'，也可以一次提供多项信息…':'还想补充或调整哪些信息？'}
              rows={2}
            />
            <div className="chat-input-foot">
              <span>{ready?'已完成本轮核对':next.label} {next&&next.key!=='scenario'&&<button className="plain" disabled={busy} onClick={skipQuestion}>暂不确定，跳过</button>}</span>
              <div>
                {busy && <button className="btn btn-ghost btn-sm" onClick={stopGenerating}>停止</button>}
                <button className="btn btn-primary btn-sm" onClick={() => send()} disabled={!input.trim() || busy}>
                  <Icon name="Send" size={15} /> 发送
                </button>
              </div>
            </div>
          </div>
        </Card>

        <RequirementPanel />
      </div>
    </div>
  )
}
