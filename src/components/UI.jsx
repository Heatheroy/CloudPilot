import React from 'react'
import { Icon } from './Icons.jsx'

export function Card({ children, className = '', ...props }) {
  return <div className={`card ${className}`} {...props}>{children}</div>
}

export function Badge({ children, tone = 'blue', className = '' }) {
  return <span className={`badge badge-${tone} ${className}`}>{children}</span>
}

export function SectionTitle({ eyebrow, title, desc, action }) {
  return (
    <div className="section-title">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h2>{title}</h2>
        {desc && <p>{desc}</p>}
      </div>
      {action && <div className="section-action">{action}</div>}
    </div>
  )
}

export function Stat({ label, value, sub, icon, tone = 'blue' }) {
  return (
    <Card className="stat-card">
      <div className={`stat-icon tone-${tone}`}>{icon && <Icon name={icon} size={19} />}</div>
      <div className="stat-body">
        <div className="stat-label">{label}</div>
        <div className="stat-value">{value}</div>
        {sub && <div className="stat-sub">{sub}</div>}
      </div>
    </Card>
  )
}

export function ProgressRing({ value, size = 64, stroke = 6, color = '#5b5bf6', label }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const offset = c * (1 - Math.min(100, Math.max(0, value)) / 100)
  return (
    <div className="progress-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e9ecf5" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke}
          strokeLinecap="round" strokeDasharray={c} strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </svg>
      <div className="progress-ring-label">
        <strong>{typeof value === 'number' ? Math.round(value) : value}</strong>
        {label && <span>{label}</span>}
      </div>
    </div>
  )
}

export function Disclaimer({ text, compact = false }) {
  return (
    <div className={`disclaimer ${compact ? 'compact' : ''}`}>
      <Icon name="Info" size={compact ? 14 : 16} />
      <span>{text}</span>
    </div>
  )
}

export function LayerPill({ layer, layers }) {
  const info = layers?.find((l) => l.key === layer)
  if (!info) return null
  return <span className="layer-pill" style={{ color: info.color, background: info.tint }}>{info.label}</span>
}

export function EmptyState({ title, desc, action }) {
  return (
    <div className="empty-state">
      <div className="empty-icon"><Icon name="Sparkles" size={26} /></div>
      <h3>{title}</h3>
      <p>{desc}</p>
      {action}
    </div>
  )
}
