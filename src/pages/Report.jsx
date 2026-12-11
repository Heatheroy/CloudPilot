import React, { useState } from 'react'
import { useApp } from '../store/AppContext.jsx'
import { Icon } from '../components/Icons.jsx'
import { Card, Badge, Disclaimer, EmptyState } from '../components/UI.jsx'
import { LAYERS } from '../lib/catalog.js'
import { api } from '../lib/apiClient.js'

export default function Report() {
  const { report, requirements, effectiveRequirements: req, diagnosis, services, architecture, cost, setPage, vendor, mode, activeCase } = useApp()
  const [saveState, setSaveState] = useState('idle')

  const saveProject = async () => {
    setSaveState('saving')
    try {
      await api.saveProject({
        title: report.vendor?.name ? `${report.vendor.name} · ${report.modeLabel}方案` : 'CloudPilot 方案',
        requirements,
        mode,
        vendor,
        activeCase,
        savedAt: new Date().toISOString(),
      })
      setSaveState('saved')
      setTimeout(() => setSaveState('idle'), 2500)
    } catch {
      setSaveState('error')
      setTimeout(() => setSaveState('idle'), 3000)
    }
  }

  if (!req.description && !req.industry) {
    return (
      <div className="page">
        <EmptyState title="暂无可生成的报告" desc="先完成需求诊断，系统会自动汇总成企业技术决策报告。"
          action={<button className="btn btn-primary" onClick={() => setPage('assistant')}>去描述需求</button>} />
      </div>
    )
  }

  const riskTone = { 高: 'rose', 中: 'amber', 低: 'green' }

  return (
    <div className="page report-page">
      <div className="report-toolbar no-print">
        <div>
          <div className="eyebrow">DECISION REPORT</div>
          <h1>企业技术决策报告</h1>
          <p>生成日期 {report.date} · 基于当前需求与方案实时汇总</p>
        </div>
        <div className="heading-actions">
          <button className="btn btn-secondary" onClick={() => setPage('overview')}><Icon name="ArrowLeft" size={16} /> 返回方案</button>
          <button className="btn btn-secondary" onClick={saveProject} disabled={saveState === 'saving'}>
            <Icon name={saveState === 'saved' ? 'CircleCheck' : 'CloudUpload'} size={16} />
            {saveState === 'saving' ? '保存中…' : saveState === 'saved' ? '已保存到云端' : saveState === 'error' ? '保存失败' : '保存到云端'}
          </button>
          <button className="btn btn-primary" onClick={() => window.print()}><Icon name="Printer" size={16} /> 打印 / 导出 PDF</button>
        </div>
      </div>

      <div className="report-paper">
        <div className="report-cover">
          <div className="report-cover-top">
            <div className="report-logo"><Icon name="FileText" size={20} /></div>
            <span>CloudPilot · 决策报告</span>
          </div>
          <h2>企业云与 AI 技术决策报告</h2>
          <p>从业务需求出发，到可落地的技术与商业决策</p>
          <div className="report-meta">
            <div><span>生成日期</span><strong>{report.date}</strong></div>
            <div><span>方案档位</span><strong>{report.modeLabel}</strong></div>
            <div><span>主选厂商</span><strong>{report.vendor.name}</strong></div>
            <div><span>月度估算</span><strong>¥{Math.round(cost.monthly).toLocaleString('zh-CN')}</strong></div>
          </div>
        </div>

        <section className="report-section">
          <div className="report-section-head"><span>01</span><h3>业务需求摘要</h3></div>
          <p className="report-text">{report.summary}</p>
          <div className="report-callout">
            <Icon name="ShieldAlert" size={17} />
            <div>
              <strong>关键技术约束</strong>
              <ul>{report.constraints.map((c, i) => <li key={i}>{c.text}</li>)}</ul>
            </div>
          </div>
        </section>

        <section className="report-section">
          <div className="report-section-head"><span>02</span><h3>推荐技术路线</h3></div>
          <p className="report-text">建议采用 <strong>{report.modeLabel}</strong> 方案，以 <strong>{report.vendor.name}</strong> 为主云厂商。先把核心业务稳定上云，再分阶段接入 AI 能力，并保留水平扩展空间以匹配中期增长。</p>
          <div className="report-route">
            <div><Icon name="AppWindow" size={17} /><span>业务入口</span><Icon name="ArrowRight" size={14} /></div>
            <div><Icon name="Server" size={17} /><span>应用与基础设施</span><Icon name="ArrowRight" size={14} /></div>
            <div><Icon name="Database" size={17} /><span>数据与管理</span><Icon name="ArrowRight" size={14} /></div>
            <div><Icon name="BrainCircuit" size={17} /><span>AI 能力</span></div>
          </div>
        </section>

        <section className="report-section">
          <div className="report-section-head"><span>03</span><h3>云与 AI 服务选型</h3></div>
          <div className="table-scroll">
            <table className="data-table report-table">
              <thead><tr><th>服务</th><th>层级</th><th>阶段</th><th>推荐理由</th></tr></thead>
              <tbody>
                {services.map((s) => {
                  const l = LAYERS.find((x) => x.key === s.layer)
                  return (
                    <tr key={s.id}>
                      <td><strong>{s.name}</strong></td>
                      <td>{l?.label}</td>
                      <td>{s.phase === 'now' ? '现阶段' : '后续'}</td>
                      <td className="small-cell">{s.solves}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {report.laterServices.length > 0 && (
            <p className="report-note">后续阶段可增加：{report.laterServices.map((s) => s.name).join('、')}。</p>
          )}
        </section>

        <section className="report-section">
          <div className="report-section-head"><span>04</span><h3>技术架构图</h3></div>
          <div className="report-arch">
            {LAYERS.filter((l) => architecture.nodes.some((n) => n.layer === l.key)).map((l) => (
              <div className="report-arch-col" key={l.key}>
                <div className="report-arch-head" style={{ color: l.color, background: l.tint }}>{l.label}</div>
                {architecture.nodes.filter((n) => n.layer === l.key).map((n) => (
                  <div className="report-arch-node" key={n.id}><Icon name={n.icon} size={13} />{n.label}</div>
                ))}
              </div>
            ))}
          </div>
          <p className="report-note">模块间的调用关系与交互式架构图可在「架构设计」页面查看。</p>
        </section>

        <section className="report-section">
          <div className="report-section-head"><span>05</span><h3>厂商方案对比</h3></div>
          <div className="report-vendor-compare">
            {[report.vendor, report.alternativeVendor].filter(Boolean).map((v) => (
              <div className="report-vendor" key={v.key}>
                <div className="report-vendor-head"><strong>{v.name}</strong><Badge tone={v.key === report.vendor.key ? 'blue' : 'slate'}>{v.key === report.vendor.key ? '主选' : '备选'}</Badge></div>
                <div className="report-vendor-price">¥{Math.round(v.monthly).toLocaleString('zh-CN')}<small> / 月估算</small></div>
                <p><strong>优势：</strong>{v.strength}</p>
                <p><strong>注意：</strong>{v.caution}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="report-section">
          <div className="report-section-head"><span>06</span><h3>成本预算</h3></div>
          <div className="report-budget">
            <div><span>月度预估成本</span><strong>¥{Math.round(cost.monthly).toLocaleString('zh-CN')}</strong></div>
            <div><span>年度预估成本</span><strong>¥{Math.round(cost.yearly).toLocaleString('zh-CN')}</strong></div>
            <div><span>AI 调用成本</span><strong>¥{Math.round(cost.aiCost).toLocaleString('zh-CN')}</strong></div>
            <div><span>你的月预算</span><strong>¥{Number(req.budget || 0).toLocaleString('zh-CN')}</strong></div>
          </div>
          <div className="table-scroll">
            <table className="data-table report-table">
              <thead><tr><th>成本项</th><th>数量</th><th>月度小计</th></tr></thead>
              <tbody>{cost.lines.map((l) => (
                <tr key={l.id}><td>{l.name}</td><td>{l.qty.toLocaleString('zh-CN')} {l.unit}</td><td>¥{Math.round(l.amount).toLocaleString('zh-CN')}</td></tr>
              ))}</tbody>
            </table>
          </div>
          <p className="report-note">{cost.tips[0]?.text}</p>
        </section>

        <section className="report-section">
          <div className="report-section-head"><span>07</span><h3>风险分析</h3></div>
          <div className="report-risks">
            {report.risks.map((r, i) => (
              <div className="report-risk" key={i}>
                <div className="risk-head"><Badge tone={riskTone[r.level]}>{r.level}风险</Badge><strong>{r.title}</strong></div>
                <p>{r.desc}</p>
                <p className="risk-mitigation"><Icon name="ShieldCheck" size={14} /> 应对：{r.mitigation}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="report-section">
          <div className="report-section-head"><span>08</span><h3>分阶段实施路线图</h3></div>
          <div className="report-roadmap">
            {report.roadmap.map((r, i) => (
              <div className="roadmap-item" key={i}>
                <div className="roadmap-dot">{i + 1}</div>
                <div>
                  <div className="roadmap-phase">{r.phase}</div>
                  <strong>{r.title}</strong>
                  <ul>{r.items.map((it, j) => <li key={j}>{it}</li>)}</ul>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="report-section">
          <div className="report-section-head"><span>09</span><h3>下一步行动建议</h3></div>
          <ol className="report-next">
            {report.nextSteps.map((s, i) => <li key={i}>{s}</li>)}
          </ol>
        </section>

        <div className="report-footer">
          <Disclaimer text={report.disclaimer} />
          <div className="report-footer-line">CloudPilot · 云与 AI 决策助手 · 本报告由演示系统生成，仅供决策参考</div>
        </div>
      </div>
    </div>
  )
}
