import React from 'react'
import { useApp } from '../store/AppContext.jsx'
import { Icon } from '../components/Icons.jsx'
import { Card, Badge, Stat, SectionTitle, Disclaimer } from '../components/UI.jsx'
import { CostDonut, CostBars, ModeCompareBar } from '../components/Charts.jsx'
import { calculateCost, getModeMeta } from '../lib/engine.js'

const MODES = [
  { key: 'economy', label: '经济型', desc: '优先控制成本' },
  { key: 'balanced', label: '均衡型', desc: '成本与性能平衡' },
  { key: 'growth', label: '成长型', desc: '优先考虑扩展' },
]

function Slider({ label, value, min, max, step, onChange, display, hint }) {
  const pct = ((value - min) / (max - min)) * 100
  return (
    <div className="slider-block">
      <div className="slider-head">
        <span>{label}</span>
        <strong>{display}</strong>
      </div>
      <input type="range" min={min} max={max} step={step} value={value}
        style={{ '--pct': `${pct}%` }} onChange={(e) => onChange(Number(e.target.value))} />
      {hint && <div className="slider-hint">{hint}</div>}
    </div>
  )
}

export default function CostSimulator() {
  const { effectiveRequirements: req, mode, setMode, vendor, overrides, setOverrides, cost } = useApp()
  const meta = getModeMeta(mode)

  const compare = MODES.map((m) => ({
    name: m.label,
    value: Math.round(calculateCost(req, m.key, vendor, {
      mau: overrides.mau ?? undefined,
      aiFactor: overrides.aiFactor,
      trafficFactor: overrides.trafficFactor,
    }).monthly),
    active: m.key === mode,
  }))

  const budget = overrides.budget ?? req.budget
  const budgetPct = budget > 0 ? Math.round((cost.monthly / budget) * 100) : 0

  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">COST SIMULATOR</div>
          <h1>智能成本模拟器</h1>
          <p>基于确定性规则估算成本。调整规模、调用量与方案档位，所有数字立即重新计算。</p>
        </div>
        <Badge tone="amber"><Icon name="Info" size={13} /> 示意价格 · 非官方报价</Badge>
      </div>

      <div className="mode-cards">
        {MODES.map((m) => (
          <button key={m.key} className={`mode-card ${mode === m.key ? 'active' : ''}`} onClick={() => setMode(m.key)}>
            <div className="mode-radio"><span /></div>
            <div><strong>{m.label}</strong><p>{m.desc}</p></div>
          </button>
        ))}
      </div>

      <div className="stat-grid">
        <Stat label="月度预估" value={`¥${Math.round(cost.monthly).toLocaleString('zh-CN')}`} sub={`${meta.label} · ${vendor === 'aliyun' ? '阿里云' : '腾讯云'}`} icon="CalendarDays" tone="blue" />
        <Stat label="年度预估" value={`¥${Math.round(cost.yearly).toLocaleString('zh-CN')}`} sub="按月成本 × 12 推算" icon="TrendingUp" tone="purple" />
        <Stat label="AI 调用成本" value={`¥${Math.round(cost.aiCost).toLocaleString('zh-CN')}`} sub="按 Token 与用量规则计算" icon="BrainCircuit" tone="amber" />
        <Stat label="预算占用" value={`${budgetPct}%`} sub={`你的月预算 ¥${Number(budget).toLocaleString('zh-CN')}`} icon="Wallet" tone={budgetPct > 100 ? 'rose' : 'green'} />
      </div>

      <div className="sim-layout">
        <Card className="sim-controls">
          <div className="mini-heading lg"><Icon name="SlidersHorizontal" size={16} /> 调整参数</div>

          <Slider label="月活跃用户数" value={overrides.mau ?? req.mau} min={100} max={1000000} step={100}
            display={`${(overrides.mau ?? req.mau).toLocaleString('zh-CN')} 人`}
            hint="影响计算实例、数据库、存储与 CDN 用量" onChange={(v) => setOverrides((o) => ({ ...o, mau: v }))} />

          <Slider label="AI 调用量系数" value={overrides.aiFactor} min={0.2} max={4} step={0.1}
            display={`${overrides.aiFactor.toFixed(1)}×`}
            hint="按实际调用频率调整 AI 相关成本" onChange={(v) => setOverrides((o) => ({ ...o, aiFactor: v }))} />

          <Slider label="网络流量系数" value={overrides.trafficFactor} min={0.3} max={3} step={0.1}
            display={`${overrides.trafficFactor.toFixed(1)}×`}
            hint="影响 CDN 流量费用" onChange={(v) => setOverrides((o) => ({ ...o, trafficFactor: v }))} />

          <div className="budget-input-row">
            <label>月度预算（¥）</label>
            <input type="number" min={0} step={100} value={budget}
              onChange={(e) => setOverrides((o) => ({ ...o, budget: Number(e.target.value) }))} />
          </div>

          {budgetPct > 100 && (
            <div className="budget-warning"><Icon name="TriangleAlert" size={16} /> 当前估算超出预算 {Math.round(((cost.monthly - budget) / budget) * 100)}%，建议切换经济型或降低 AI 调用量。</div>
          )}

          <button className="btn btn-ghost btn-block" onClick={() => setOverrides({ mau: null, aiFactor: 1, trafficFactor: 1, budget: null })}>
            <Icon name="RotateCcw" size={15} /> 恢复默认参数
          </button>
        </Card>

        <Card className="sim-chart">
          <div className="mini-heading lg"><Icon name="ChartPie" size={16} /> 成本构成</div>
          <CostDonut byLayer={cost.byLayer} total={cost.monthly} height={220} />
        </Card>
      </div>

      <SectionTitle eyebrow="TREND & DETAIL" title="方案对比与成本明细" desc="不同档位的月度成本对比，以及当前方案的逐项明细。" />
      <div className="sim-layout-2">
        <Card className="sim-chart">
          <div className="mini-heading lg"><Icon name="ChartColumn" size={16} /> 三档方案月度成本</div>
          <ModeCompareBar data={compare} height={220} />
          <div className="chart-caption">当前选择：{meta.label}。档位差异来自实例规格、高可用与增强服务的启用情况。</div>
        </Card>
        <Card className="sim-chart">
          <div className="mini-heading lg"><Icon name="ListOrdered" size={16} /> 成本项 Top 7</div>
          <CostBars lines={cost.lines} height={220} />
        </Card>
      </div>

      <Card className="detail-table-card">
        <div className="mini-heading lg"><Icon name="ReceiptText" size={16} /> 逐项成本明细</div>
        <div className="table-scroll">
          <table className="data-table">
            <thead><tr><th>成本项</th><th>数量</th><th>示意单价</th><th>计算规则</th><th className="right">月度小计</th></tr></thead>
            <tbody>
              {cost.lines.map((l) => (
                <tr key={l.id}>
                  <td><strong>{l.name}</strong></td>
                  <td>{l.qty.toLocaleString('zh-CN')} {l.unit}</td>
                  <td>¥{l.unitPrice.toFixed(l.unitPrice < 1 ? 3 : 0)}</td>
                  <td className="formula-cell">{l.formula}</td>
                  <td className="right"><strong>¥{Math.round(l.amount).toLocaleString('zh-CN')}</strong></td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr><td colSpan={4}>月度合计</td><td className="right">¥{Math.round(cost.monthly).toLocaleString('zh-CN')}</td></tr>
              <tr><td colSpan={4}>年度合计（× 12）</td><td className="right">¥{Math.round(cost.yearly).toLocaleString('zh-CN')}</td></tr>
            </tfoot>
          </table>
        </div>
      </Card>

      <SectionTitle eyebrow="OPTIMIZATION" title="成本优化建议" desc="基于当前方案结构与用量特征自动生成。" />
      <div className="tips-grid">
        {cost.tips.map((t, i) => (
          <Card className="tip-card" key={i}>
            <div className="tip-icon"><Icon name="Lightbulb" size={17} /></div>
            <div><p>{t.text}</p><Badge tone="green">潜在节省 {t.saving}</Badge></div>
          </Card>
        ))}
      </div>

      <Disclaimer text={`计算假设：${cost.assumption.vendor} · ${cost.assumption.mode} · 月活 ${cost.assumption.mau.toLocaleString('zh-CN')} · 峰值 ${cost.assumption.peak}× · AI 系数 ${cost.assumption.aiFactor}×。${cost.assumption.priceNote}`} />
    </div>
  )
}
