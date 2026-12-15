import React from 'react'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts'
import { LAYERS } from '../lib/catalog.js'

const LAYER_COLORS = Object.fromEntries(LAYERS.map((l) => [l.key, l.color]))
const LAYER_LABELS = Object.fromEntries(LAYERS.map((l) => [l.key, l.label]))

export function CostDonut({ partial, byLayer, total, height = 240 }) {
  const data = Object.entries(byLayer || {})
    .filter(([, v]) => v > 0)
    .map(([key, value]) => ({ name: LAYER_LABELS[key] || key, value, color: LAYER_COLORS[key] || '#94a3b8' }))

  if (!data.length) return <div className="chart-empty">暂无成本数据</div>

  return (
    <div className="donut-wrap">
      <div className="donut-chart" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie isAnimationActive={false} data={data} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="88%"
              paddingAngle={3} stroke="none" cornerRadius={4}>
              {data.map((d) => <Cell key={d.name} fill={d.color} />)}
            </Pie>
            <Tooltip formatter={(v) => `¥${Number(v).toLocaleString('zh-CN')}`} contentStyle={tooltipStyle} />
          </PieChart>
        </ResponsiveContainer>
        <div className="donut-center">
          <span>{partial?'月度小计':'月度合计'}</span>
          <strong>¥{(total||0).toLocaleString('zh-CN')}</strong>
        </div>
      </div>
      <div className="donut-legend">
        {data.map((d) => (
          <div key={d.name} className="legend-row">
            <span className="legend-dot" style={{ background: d.color }} />
            <span className="legend-name">{d.name}</span>
            <span className="legend-value">¥{d.value.toLocaleString('zh-CN')}</span>
            <span className="legend-pct">{Math.round((d.value / total) * 100)}%</span>
          </div>
        ))}
      </div>
    </div>
  )
}

const tooltipStyle = {
  borderRadius: 10, border: '1px solid #e5e9f2', boxShadow: '0 8px 24px rgba(16,24,40,.08)',
  fontSize: 12, padding: '8px 10px',
}

export function ModeCompareBar({ data, height = 230 }) {
  return (
    <div className="bar-chart" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 12, right: 8, left: -14, bottom: 4 }}>
          <CartesianGrid stroke="#eef1f7" vertical={false} />
          <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#7a8699', fontSize: 12 }} />
          <YAxis axisLine={false} tickLine={false} tick={{ fill: '#7a8699', fontSize: 11 }}
            tickFormatter={(v) => `¥${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`} />
          <Tooltip formatter={(v) => `¥${Number(v).toLocaleString('zh-CN')}`} contentStyle={tooltipStyle} cursor={{ fill: '#f5f7fb' }} />
          <Bar dataKey="value" radius={[7, 7, 0, 0]} maxBarSize={64}>
            {data.map((d, i) => <Cell key={d.name} fill={d.active ? '#5b5bf6' : ['#c7d2fe', '#a5b4fc', '#dbeafe'][i % 3]} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function CostBars({ lines, height = 260 }) {
  const data = [...lines].sort((a, b) => b.amount - a.amount).slice(0, 7).map((l) => ({
    name: l.name.length > 12 ? `${l.name.slice(0, 11)}…` : l.name,
    value: l.amount,
  }))
  return (
    <div className="bar-chart" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 14, left: 8, bottom: 4 }}>
          <CartesianGrid stroke="#eef1f7" horizontal={false} />
          <XAxis type="number" axisLine={false} tickLine={false} tick={{ fill: '#7a8699', fontSize: 11 }}
            tickFormatter={(v) => `¥${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`} />
          <YAxis type="category" dataKey="name" axisLine={false} tickLine={false} width={112}
            tick={{ fill: '#48546a', fontSize: 11 }} />
          <Tooltip formatter={(v) => `¥${Number(v).toLocaleString('zh-CN')}`} contentStyle={tooltipStyle} cursor={{ fill: '#f5f7fb' }} />
          <Bar dataKey="value" fill="url(#barGrad)" radius={[0, 6, 6, 0]} maxBarSize={16}>
            <defs>
              <linearGradient id="barGrad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#6d8bff" />
                <stop offset="100%" stopColor="#8b5cf6" />
              </linearGradient>
            </defs>
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
