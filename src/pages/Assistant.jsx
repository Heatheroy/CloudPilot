import React, { useEffect, useRef, useState } from 'react'
import { useApp } from '../store/AppContext.jsx'
import { Icon } from '../components/Icons.jsx'
import { Card, Badge, ProgressRing, Disclaimer } from '../components/UI.jsx'
import { LAYERS } from '../lib/catalog.js'

const QUICK_PROMPTS = [
  '我们是一家 SaaS 公司，有 5000 月活，想做 AI 客服，预算 8000 元',
  '制造业企业，500 人，重视数据安全，想建内部知识库',
  '教育创业公司，1000 用户，需要大模型答疑和语音交互',
]

function RequirementPanel() {
  const { requirements, patchRequirements, diagnosis, aiStatus } = useApp()
  const fields = [
    { key: 'industry', label: '所属行业', type: 'text' },
    { key: 'scenario', label: '业务场景', type: 'text' },
    { key: 'companySize', label: '企业规模', type: 'text' },
    { key: 'mau', label: '月活用户', type: 'number' },
    { key: 'techBase', label: '技术基础', type: 'text' },
    { key: 'budget', label: '月预算（¥）', type: 'number' },
  ]

  return (
    <Card className="requirement-panel">
      <div className="panel-head">
        <div>
          <div className="eyebrow">LIVE ANALYSIS</div>
          <h3>需求分析</h3>
        </div>
        <ProgressRing value={diagnosis.completeness} size={58} stroke={5} label="%" />
      </div>

      <div className="ai-status-row">
        <span className={`live-dot ${aiStatus.enabled ? '' : 'demo'}`} />
        <span>{aiStatus.mode}</span>
        <span className="ai-status-detail">{aiStatus.detail}</span>
      </div>

      <div className="constraint-block">
        <div className="mini-heading"><Icon name="ShieldAlert" size={15} /> 已识别的关键约束</div>
        {diagnosis.constraints.length ? diagnosis.constraints.map((c, i) => (
          <div key={i} className={`constraint level-${c.level}`}>
            <span className="constraint-dot" />
            <span>{c.text}</span>
          </div>
        )) : <div className="muted small">继续描述业务，我会自动识别技术约束。</div>}
      </div>

      {diagnosis.missing.length > 0 && (
        <div className="constraint-block">
          <div className="mini-heading"><Icon name="CircleHelp" size={15} /> 待补充信息</div>
          <div className="missing-tags">
            {diagnosis.missing.map((m) => <span key={m.key}>{m.label}</span>)}
          </div>
        </div>
      )}

      <div className="form-block">
        <div className="mini-heading"><Icon name="SlidersHorizontal" size={15} /> 结构化补充</div>
        {fields.map((f) => (
          <label className="field-row" key={f.key}>
            <span>{f.label}</span>
            <input
              type={f.type}
              value={requirements[f.key] ?? ''}
              onChange={(e) => patchRequirements({ [f.key]: f.type === 'number' ? Number(e.target.value) || 0 : e.target.value })}
              placeholder={`填写${f.label}`}
            />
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
            {['AI 智能客服', '商品个性化推荐', '企业内部 AI 知识库', '设备数据智能分析', '大语言模型问答', '知识库问答', '语音交互'].map((n) => {
              const on = (requirements.aiNeeds || []).includes(n)
              return (
                <button key={n} className={`select-tag ${on ? 'on' : ''}`}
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

      <Disclaimer text="AI 用于理解业务语言；价格与选型由确定性规则计算，模型不生成金额。" compact />
    </Card>
  )
}

export default function Assistant() {
  const { messages, sendMessage, busy, stopGenerating, setPage, diagnosis, requirements } = useApp()
  const [input, setInput] = useState('')
  const endRef = useRef(null)

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [messages])

  const send = (text) => {
    const value = (text ?? input).trim()
    if (!value || busy) return
    setInput('')
    sendMessage(value)
  }

  const ready = diagnosis.completeness >= 60

  return (
    <div className="page assistant-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">AI DECISION WORKSPACE</div>
          <h1>AI 决策工作台</h1>
          <p>用对话梳理业务，右侧实时沉淀为结构化需求。信息越完整，方案越贴近你的实际。</p>
        </div>
        <button className="btn btn-primary" onClick={() => setPage('overview')}>
          生成推荐方案 <Icon name="ArrowRight" size={16} />
        </button>
      </div>

      <div className="assistant-layout">
        <Card className="chat-card">
          <div className="chat-head">
            <div className="chat-avatar"><Icon name="Bot" size={19} /></div>
            <div>
              <strong>CloudPilot 顾问</strong>
              <span>理解业务 · 识别约束 · 逐步追问</span>
            </div>
            <span className="chat-head-status"><span className={`live-dot ${busy ? 'thinking' : ''}`} />{busy ? '思考中' : '在线'}</span>
          </div>

          <div className="chat-body">
            {messages.map((m, i) => (
              <div key={m.id || i} className={`chat-msg ${m.role}`}>
                {m.role === 'assistant' && <div className="msg-avatar"><Icon name="Sparkles" size={14} /></div>}
                <div className="msg-bubble">{m.content || <span className="typing"><i /><i /><i /></span>}</div>
              </div>
            ))}
            <div ref={endRef} />
          </div>

          {!requirements.description && messages.length <= 1 && (
            <div className="quick-prompts">
              <span>试试这样说：</span>
              {QUICK_PROMPTS.map((q) => <button key={q} onClick={() => send(q)}>{q}</button>)}
            </div>
          )}

          <div className="chat-input">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }}
              placeholder="补充你的业务信息，或回答我的问题…"
              rows={2}
            />
            <div className="chat-input-foot">
              <span>{ready ? '信息已较完整，可以生成方案了' : 'Enter 发送 · Shift+Enter 换行'}</span>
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
