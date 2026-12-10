import React, { useState } from 'react'
import { useApp } from '../store/AppContext.jsx'
import { Icon, BrandMark } from '../components/Icons.jsx'
import { Card, Badge, SectionTitle, Disclaimer } from '../components/UI.jsx'
import { VENDORS } from '../lib/catalog.js'
import { DIMENSION_LABELS } from '../lib/engine.js'

function VendorLogo({ v, size = 40 }) {
  const initials = { aliyun: '阿', tencent: '腾', huawei: '华', aws: 'AWS', azure: 'Az', gcp: 'G' }
  return (
    <div className="vendor-logo" style={{ background: `${v.color}18`, color: v.color, width: size, height: size, fontSize: v.key === 'aws' ? 13 : 19 }}>
      {initials[v.key]}
    </div>
  )
}

export default function Vendors() {
  const { vendors, vendor, setVendor, cost, setPage, effectiveRequirements: req } = useApp()
  const [dim, setDim] = useState('cost')

  const available = VENDORS.filter((v) => v.status === 'available')
  const planned = VENDORS.filter((v) => v.status === 'planned')

  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">VENDOR COMPARISON</div>
          <h1>多云厂商方案对比</h1>
          <p>第一版聚焦阿里云与腾讯云的真实可比方案；其余厂商标注为规划中，不提供不可用功能。</p>
        </div>
        <button className="btn btn-secondary" onClick={() => setPage('report')}><Icon name="FileText" size={16} /> 查看决策报告</button>
      </div>

      <div className="vendor-cards">
        {vendors.map((v) => (
          <button key={v.key} className={`vendor-card ${vendor === v.key ? 'active' : ''}`} onClick={() => setVendor(v.key)}>
            <div className="vendor-card-top">
              <VendorLogo v={v} />
              <div className="vendor-name">
                <strong>{v.name}</strong>
                <span>{v.short}</span>
              </div>
              <div className="vendor-check"><Icon name="Check" size={15} /></div>
            </div>
            <p>{v.summary}</p>
            <div className="vendor-price">
              <span>月度估算</span>
              <strong>¥{Math.round(v.monthly).toLocaleString('zh-CN')}</strong>
            </div>
            <div className="vendor-strenth"><Icon name="CircleCheck" size={14} /> {v.strength}</div>
            <div className="vendor-caution"><Icon name="Info" size={14} /> {v.caution}</div>
            <div className="vendor-card-foot">
              <Badge tone={vendor === v.key ? 'blue' : 'slate'}>{vendor === v.key ? '当前选择' : v.recommendation}</Badge>
              <span>年度 ¥{Math.round(v.yearly).toLocaleString('zh-CN')}</span>
            </div>
          </button>
        ))}
      </div>

      <SectionTitle eyebrow="DIMENSION SCORES" title="能力维度对比"
        desc="评分为基于需求特征的相对参考值（满分 100），用于辅助判断，不代表任何官方评测结果。" />

      <Card className="compare-card">
        <div className="compare-head">
          <div className="mini-heading lg"><Icon name="Radar" size={16} /> 关注维度</div>
          <select value={dim} onChange={(e) => setDim(e.target.value)} className="select-dim">
            {Object.entries(DIMENSION_LABELS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </select>
        </div>
        <div className="dimension-focus">
          <div className="dimension-focus-label">
            <span>{DIMENSION_LABELS[dim]}</span>
            <small>当前聚焦维度，切换上方下拉框查看其他维度</small>
          </div>
          {vendors.map((v) => (
            <div className="dimension-bar-row" key={v.key}>
              <span className="dim-vendor">{v.name}</span>
              <div className="dim-bar"><i style={{ width: `${v.dimensions[dim]}%`, background: v.color }} /></div>
              <strong style={{ color: v.color }}>{v.dimensions[dim]}</strong>
            </div>
          ))}
        </div>
        <div className="table-scroll">
          <table className="data-table compare-table">
            <thead>
              <tr><th>对比维度</th>{vendors.map((v) => <th key={v.key}>{v.name}</th>)}</tr>
            </thead>
            <tbody>
              {Object.entries(DIMENSION_LABELS).map(([key, label]) => (
                <tr key={key} className={dim === key ? 'selected' : ''} onClick={() => setDim(key)}>
                  <td><strong>{label}</strong></td>
                  {vendors.map((v) => (
                    <td key={v.key}>
                      <div className="score-cell">
                        <div className="score-track"><i style={{ width: `${v.dimensions[key]}%`, background: v.color }} /></div>
                        <span>{v.dimensions[key]}</span>
                      </div>
                    </td>
                  ))}
                </tr>
              ))}
              <tr>
                <td><strong>月度估算成本</strong></td>
                {vendors.map((v) => <td key={v.key}><strong>¥{Math.round(v.monthly).toLocaleString('zh-CN')}</strong></td>)}
              </tr>
              <tr>
                <td><strong>服务组合</strong></td>
                {vendors.map((v) => <td key={v.key} className="small-cell">{req.aiNeeds?.length ? `${req.aiNeeds.length} 类 AI 能力 + 基础设施托管组合` : '基础设施托管服务组合'}</td>)}
              </tr>
            </tbody>
          </table>
        </div>
      </Card>

      <SectionTitle eyebrow="ROADMAP" title="后续扩展方向" desc="以下厂商暂未接入真实报价与方案生成，因此仅标注为规划中，不提供可点击的虚假功能。" />
      <div className="planned-grid">
        {planned.map((v) => (
          <div className="planned-card" key={v.key}>
            <VendorLogo v={v} size={34} />
            <div><strong>{v.name}</strong><p>{v.summary}</p></div>
            <Badge tone="slate">规划中</Badge>
          </div>
        ))}
      </div>

      <Disclaimer text={`成本对比基于同一套确定性规则与示意单价（${cost.assumption.mode}、月活 ${cost.assumption.mau.toLocaleString('zh-CN')}），不代表厂商真实报价。维度评分为演示用相对参考值。`} />
    </div>
  )
}
