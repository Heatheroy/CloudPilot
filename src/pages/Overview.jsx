import React from 'react'
import { useApp } from '../store/AppContext.jsx'
import { Icon } from '../components/Icons.jsx'
import { Card, Badge, Stat, SectionTitle, LayerPill, Disclaimer, EmptyState } from '../components/UI.jsx'
import { LAYERS } from '../lib/catalog.js'
import { getModeMeta } from '../lib/engine.js'

export default function Overview() {
  const { effectiveRequirements: req, services, cost, mode, setMode, setPage, diagnosis, vendor } = useApp()
  const meta = getModeMeta(mode)
  const nowServices = services.filter((s) => s.phase === 'now')
  const laterServices = services.filter((s) => s.phase === 'later')
  const aiCount = req.aiNeeds?.length || 0

  if (!req.description && !req.industry) {
    return (
      <div className="page">
        <EmptyState title="还没有方案可展示" desc="先在 AI 决策助手里描述你的业务，或载入一个演示案例。"
          action={<button className="btn btn-primary" onClick={() => setPage('assistant')}>去描述需求</button>} />
      </div>
    )
  }

  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">SOLUTION OVERVIEW</div>
          <h1>云与 AI 选型方案</h1>
          <p>基于你的业务需求生成的服务组合。每项推荐都说明「为什么需要」和「更低成本的替代方案」。</p>
        </div>
        <div className="heading-actions">
          <button className="btn btn-secondary" onClick={() => setPage('architecture')}><Icon name="Workflow" size={16} /> 查看架构</button>
          <button className="btn btn-primary" onClick={() => setPage('report')}><Icon name="FileText" size={16} /> 生成报告</button>
        </div>
      </div>

      <div className="stat-grid">
        <Stat label="月度估算成本" value={`¥${Math.round(cost.monthly).toLocaleString('zh-CN')}`} sub="示意价格 · 非官方报价" icon="Wallet" tone="blue" />
        <Stat label="推荐服务数" value={services.length} sub={`${nowServices.length} 项现阶段必需`} icon="Boxes" tone="purple" />
        <Stat label="AI 能力需求" value={aiCount} sub={req.aiNeeds?.join('、') || '暂未选择'} icon="BrainCircuit" tone="amber" />
        <Stat label="决策复杂度" value={diagnosis.complexity} sub={`需求完整度 ${diagnosis.completeness}%`} icon="Gauge" tone="cyan" />
      </div>

      <Card className="decision-banner">
        <div className="decision-banner-icon"><Icon name="Lightbulb" size={22} /></div>
        <div>
          <div className="eyebrow">KEY DECISION</div>
          <h3>建议采用「{meta.label}」方案，以 {vendor === 'aliyun' ? '阿里云' : '腾讯云'} 为主云</h3>
          <p>{meta.desc}。核心业务先上云跑通，AI 能力分阶段接入；保留水平扩展空间以匹配你的中期增长计划。</p>
        </div>
        <div className="mode-switch" role="tablist">
          {['economy', 'balanced', 'growth'].map((m) => (
            <button key={m} role="tab" aria-selected={mode === m} className={mode === m ? 'active' : ''}
              onClick={() => setMode(m)}>
              {m === 'economy' ? '经济型' : m === 'balanced' ? '均衡型' : '成长型'}
            </button>
          ))}
        </div>
      </Card>

      <SectionTitle eyebrow="SERVICE RECOMMENDATIONS" title="推荐服务组合"
        desc="按技术层级组织，点击每张卡片可查看推荐理由、业务价值与低成本替代方案。" />

      {LAYERS.map((layer) => {
        const items = services.filter((s) => s.layer === layer.key)
        if (!items.length) return null
        return (
          <div className="layer-section" key={layer.key}>
            <div className="layer-header">
              <span className="layer-color" style={{ background: layer.color }} />
              <strong>{layer.label}</strong>
              <span className="layer-desc">{layer.desc}</span>
              <span className="layer-count">{items.length} 项</span>
            </div>
            <div className="service-grid">
              {items.map((s) => (
                <Card key={s.id} className="service-card">
                  <div className="service-top">
                    <div className="service-icon" style={{ color: layer.color, background: layer.tint }}>
                      <Icon name={s.icon} size={18} />
                    </div>
                    <Badge tone={s.phase === 'now' ? 'blue' : 'slate'}>
                      {s.phase === 'now' ? '现阶段必需' : '后续增加'}
                    </Badge>
                  </div>
                  <h3>{s.name}</h3>
                  <LayerPill layer={s.layer} layers={LAYERS} />
                  <div className="service-detail"><span>为什么需要</span><p>{s.why}</p></div>
                  <div className="service-detail"><span>解决什么业务问题</span><p>{s.solves}</p></div>
                  <div className="service-alt"><Icon name="Lightbulb" size={15} /><div><strong>更低成本的替代</strong><p>{s.alternative}</p></div></div>
                </Card>
              ))}
            </div>
          </div>
        )
      })}

      <Disclaimer text={cost.assumption.priceNote} />
    </div>
  )
}
