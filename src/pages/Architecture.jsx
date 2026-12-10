import React, { useState, useMemo } from 'react'
import { useApp } from '../store/AppContext.jsx'
import { Icon } from '../components/Icons.jsx'
import { Card, Badge, SectionTitle, Disclaimer, EmptyState } from '../components/UI.jsx'
import { LAYERS } from '../lib/catalog.js'

const COL_W = 190
const NODE_W = 150
const NODE_H = 52
const GAP_Y = 16
const TOP = 76
const LEFT = 26

export default function Architecture() {
  const { architecture, services, cost, effectiveRequirements: req, setPage } = useApp()
  const [selected, setSelected] = useState(null)

  const layout = useMemo(() => {
    const positions = {}
    LAYERS.forEach((layer, colIdx) => {
      const nodes = architecture.nodes.filter((n) => n.layer === layer.key)
      nodes.forEach((n, rowIdx) => {
        positions[n.id] = {
          x: LEFT + colIdx * COL_W + (COL_W - NODE_W) / 2,
          y: TOP + rowIdx * (NODE_H + GAP_Y),
          layer,
        }
      })
    })
    const maxRows = Math.max(1, ...LAYERS.map((l) => architecture.nodes.filter((n) => n.layer === l.key).length))
    return {
      positions,
      width: LEFT * 2 + LAYERS.length * COL_W - (COL_W - NODE_W),
      height: TOP + maxRows * (NODE_H + GAP_Y) + 20,
    }
  }, [architecture])

  const selectedService = selected ? services.find((s) => s.id === selected) : null
  const selectedCost = selected ? cost.lines.filter((l) => l.id === selected || l.id.startsWith(`${selected}-`)) : []

  if (!architecture.nodes.length) {
    return (
      <div className="page">
        <EmptyState title="暂无架构图" desc="请先描述业务需求或载入演示案例。" action={<button className="btn btn-primary" onClick={() => setPage('assistant')}>去描述需求</button>} />
      </div>
    )
  }

  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">ARCHITECTURE DESIGN</div>
          <h1>可视化技术架构</h1>
          <p>点击任意节点查看服务功能、推荐理由与示意成本。颜色区分不同技术层级。</p>
        </div>
        <button className="btn btn-secondary" onClick={() => setPage('overview')}><Icon name="Layers3" size={16} /> 查看选型说明</button>
      </div>

      <div className="legend-bar">
        {LAYERS.map((l) => (
          <div className="legend-item" key={l.key}>
            <span style={{ background: l.color }} />{l.label}
          </div>
        ))}
        <div className="legend-note"><Icon name="MousePointerClick" size={14} /> 点击节点查看详情</div>
      </div>

      <div className="architecture-layout">
        <Card className="diagram-card">
          <div className="diagram-scroll">
            <svg width={layout.width} height={layout.height} viewBox={`0 0 ${layout.width} ${layout.height}`} className="arch-svg">
              <defs>
                <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="#b9c2d4" />
                </marker>
                <filter id="nodeShadow" x="-20%" y="-20%" width="140%" height="140%">
                  <feDropShadow dx="0" dy="3" stdDeviation="5" floodColor="#1b2559" floodOpacity="0.08" />
                </filter>
              </defs>

              {LAYERS.map((layer, i) => (
                <g key={layer.key}>
                  <rect x={LEFT + i * COL_W - 8} y={14} width={COL_W - 10} height={layout.height - 30} rx={14}
                    fill={layer.tint} opacity="0.42" />
                  <text x={LEFT + i * COL_W + (COL_W - NODE_W) / 2} y={40} fontSize="12" fontWeight="700" fill={layer.color}>
                    {layer.label}
                  </text>
                </g>
              ))}

              {architecture.edges.map((e, i) => {
                const a = layout.positions[e.from]
                const b = layout.positions[e.to]
                if (!a || !b) return null
                const x1 = a.x + NODE_W
                const y1 = a.y + NODE_H / 2
                const x2 = b.x
                const y2 = b.y + NODE_H / 2
                const dx = Math.max(26, Math.abs(x2 - x1) * 0.5)
                const active = selected && (e.from === selected || e.to === selected)
                return (
                  <g key={i}>
                    <path d={`M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`}
                      fill="none" stroke={active ? '#5b5bf6' : '#b9c2d4'} strokeWidth={active ? 2.4 : 1.6}
                      markerEnd="url(#arrow)" opacity={active ? 1 : 0.75}
                      strokeDasharray={active ? '0' : '5 4'} className="arch-edge" />
                    {e.label && (active || i % 3 === 0) && (
                      <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 7} fontSize="9" fill="#8a94a8" textAnchor="middle">{e.label}</text>
                    )}
                  </g>
                )
              })}

              {architecture.nodes.map((n) => {
                const p = layout.positions[n.id]
                if (!p) return null
                const isSelected = selected === n.id
                return (
                  <g key={n.id} className="arch-node" onClick={() => setSelected(n.id)} tabIndex={0}
                    onKeyDown={(e) => { if (e.key === 'Enter') setSelected(n.id) }}>
                    <rect x={p.x} y={p.y} width={NODE_W} height={NODE_H} rx={11}
                      fill="white" stroke={isSelected ? p.layer.color : '#dfe5ef'} strokeWidth={isSelected ? 2.4 : 1.4}
                      filter="url(#nodeShadow)" />
                    <rect x={p.x} y={p.y} width={5} height={NODE_H} rx={2.5} fill={p.layer.color} />
                    <text x={p.x + 16} y={p.y + 22} fontSize="11.5" fontWeight="700" fill="#222c42">
                      {n.label.length > 15 ? `${n.label.slice(0, 14)}…` : n.label}
                    </text>
                    <text x={p.x + 16} y={p.y + 39} fontSize="9.5" fill="#8893a8">
                      {n.phase === 'now' ? '现阶段必需' : '后续增加'}
                    </text>
                  </g>
                )
              })}
            </svg>
          </div>
          <div className="diagram-foot">
            <Icon name="Info" size={14} /> 架构图为示意图，用于说明模块关系；实际部署拓扑需结合具体厂商产品与网络环境设计。
          </div>
        </Card>

        <Card className="node-detail-card">
          {selectedService ? (
            <>
              <div className="node-detail-head">
                <div className="service-icon" style={{ color: LAYERS.find((l) => l.key === selectedService.layer)?.color, background: LAYERS.find((l) => l.key === selectedService.layer)?.tint }}>
                  <Icon name={selectedService.icon} size={19} />
                </div>
                <Badge tone={selectedService.phase === 'now' ? 'blue' : 'slate'}>
                  {selectedService.phase === 'now' ? '现阶段必需' : '后续增加'}
                </Badge>
              </div>
              <h3>{selectedService.name}</h3>
              <div className="detail-section"><span>功能</span><p>{selectedService.why}</p></div>
              <div className="detail-section"><span>推荐理由</span><p>{selectedService.solves}</p></div>
              <div className="detail-section"><span>更低成本替代</span><p>{selectedService.alternative}</p></div>
              <div className="detail-cost">
                <div className="mini-heading">示意成本</div>
                {selectedCost.length ? selectedCost.map((l) => (
                  <div className="detail-cost-row" key={l.id}>
                    <span>{l.name}</span>
                    <strong>¥{Math.round(l.amount).toLocaleString('zh-CN')}/月</strong>
                  </div>
                )) : <div className="muted small">此项为基础配置，成本已包含在总体估算中。</div>}
              </div>
            </>
          ) : (
            <div className="node-detail-empty">
              <div className="empty-icon"><Icon name="MousePointerClick" size={24} /></div>
              <h3>选择一个节点</h3>
              <p>点击架构图中的服务节点，查看功能说明、推荐理由和示意成本。</p>
            </div>
          )}
        </Card>
      </div>

      <SectionTitle eyebrow="MODULE SUMMARY" title="模块清单"
        desc={`共 ${services.length} 个模块，其中 ${services.filter((s) => s.phase === 'now').length} 项建议现阶段实施。`} />
      <div className="module-table-wrap">
        <table className="data-table">
          <thead><tr><th>模块</th><th>技术层级</th><th>阶段</th><th>状态</th></tr></thead>
          <tbody>
            {services.map((s) => {
              const l = LAYERS.find((x) => x.key === s.layer)
              return (
                <tr key={s.id} onClick={() => setSelected(s.id)} className={selected === s.id ? 'selected' : ''}>
                  <td><strong>{s.name}</strong></td>
                  <td><span className="table-dot" style={{ background: l?.color }} />{l?.label}</td>
                  <td>{s.phase === 'now' ? '现阶段' : '后续'}</td>
                  <td>{s.mandatory ? '必需' : '可选'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <Disclaimer text={cost.assumption.priceNote} />
    </div>
  )
}
