import React, { useState } from 'react'
import { demoCases } from '../data/demoCases.js'
import { useApp } from '../store/AppContext.jsx'
import { BrandMark, Icon } from '../components/Icons.jsx'
import { Card, Badge, Disclaimer } from '../components/UI.jsx'

const FEATURES = [
  { icon: 'BrainCircuit', title: 'AI 需求诊断', desc: '用业务语言描述问题，自动识别约束，逐步补全关键信息。', tone: 'blue' },
  { icon: 'Layers3', title: '云与 AI 智能选型', desc: 'IaaS / PaaS / SaaS / MaaS 组合推荐，每项都说清为什么。', tone: 'purple' },
  { icon: 'Workflow', title: '可视化架构', desc: '交互式技术架构图，点开节点即可看服务说明与示意成本。', tone: 'cyan' },
  { icon: 'Calculator', title: '成本估算', desc: '确定性计算规则，三档方案，随业务规模与调用量实时重算。', tone: 'amber' },
  { icon: 'GitCompareArrows', title: '厂商对比', desc: '阿里云与腾讯云真实可比，多维度看清差异与锁定风险。', tone: 'green' },
  { icon: 'FileText', title: '决策报告', desc: '汇总选型、成本、风险与路线图，支持在线查看与打印。', tone: 'rose' },
]

export default function Home() {
  const { setPage, applyCase, analyzeText, busy } = useApp()
  const [text, setText] = useState('')

  const start = async () => {
    if (!text.trim() || busy) return
    await analyzeText(text)
    setPage('assistant')
  }

  return (
    <div className="page home-page">
      <section className="hero">
        <div className="hero-glow glow-1" />
        <div className="hero-glow glow-2" />
        <div className="hero-grid" />
        <div className="hero-content">
          <Badge tone="light" className="hero-badge"><Icon name="Sparkles" size={14} /> AI 驱动的云与 AI 决策助手</Badge>
          <h1>From Business Needs to<br /><span>Cloud & AI Decisions.</span></h1>
          <p className="hero-sub">从业务需求出发，让技术决策更简单。<br />不需要懂技术，也能看清该用什么、花多少钱、怎么落地。</p>

          <div className="hero-input-wrap">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) start() }}
              placeholder="例如：我们是一家电商初创公司，月活 10 万，大促流量是平时的 4 倍，想做 AI 客服和商品推荐，月预算 1 万元……"
              rows={3}
            />
            <div className="hero-input-foot">
              <span><Icon name="Command" size={13} /> + Enter 快速开始 · 支持自然语言描述</span>
              <button className="btn btn-primary" onClick={start} disabled={busy || !text.trim()}>
                {busy ? '解析中…' : '开始诊断'} <Icon name="ArrowRight" size={16} />
              </button>
            </div>
          </div>
          <div className="hero-hint"><Icon name="Info" size={14} /> 不想输入？直接点击下方案例一键体验完整流程</div>
        </div>
      </section>

      <section className="section">
        <div className="section-title">
          <div>
            <div className="eyebrow">QUICK START</div>
            <h2>内置演示案例</h2>
            <p>一键载入真实业务场景，体验从需求分析、架构生成到成本估算和决策报告的完整流程。</p>
          </div>
        </div>
        <div className="case-grid">
          {demoCases.map((c) => (
            <button key={c.id} className={`case-card case-${c.accent}`} onClick={() => applyCase(c.id)}>
              <div className="case-top">
                <div className="case-icon"><Icon name={c.icon} size={22} /></div>
                <Badge tone={c.accent === 'blue' ? 'blue' : c.accent === 'purple' ? 'purple' : 'cyan'}>{c.tag}</Badge>
              </div>
              <h3>{c.title}</h3>
              <div className="case-subtitle">{c.subtitle}</div>
              <p>{c.summary}</p>
              <div className="case-cta">一键体验 <Icon name="ArrowUpRight" size={16} /></div>
            </button>
          ))}
        </div>
      </section>

      <section className="section">
        <div className="section-title">
          <div>
            <div className="eyebrow">WHAT YOU GET</div>
            <h2>六步完成一次技术决策</h2>
            <p>所有页面共享同一份业务需求与方案数据，不是一个一个孤立的静态页面。</p>
          </div>
        </div>
        <div className="feature-grid">
          {FEATURES.map((f) => (
            <Card key={f.title} className="feature-card">
              <div className={`feature-icon tone-${f.tone}`}><Icon name={f.icon} size={20} /></div>
              <h3>{f.title}</h3>
              <p>{f.desc}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="value-band">
        <div className="value-band-inner">
          <div>
            <div className="eyebrow light">WHY CLOUDPILOT</div>
            <h2>传统报价工具问你「要买什么」<br />CloudPilot 先问你「要解决什么」</h2>
          </div>
          <div className="value-points">
            <div><Icon name="Check" size={17} /> 面向没有技术背景的业务决策者</div>
            <div><Icon name="Check" size={17} /> 每个推荐都解释「为什么」和「更便宜的替代」</div>
            <div><Icon name="Check" size={17} /> 成本由程序规则计算，并明确标注估算假设</div>
          </div>
        </div>
      </section>

      <Disclaimer text="CloudPilot 为演示产品：所有价格均为内置示意假设，非实时官方报价；AI 能力由平台内置模型提供，解析失败时会明确切换到演示模式。" />
    </div>
  )
}
