import React from 'react'
import { PAGES, useApp } from '../store/AppContext.jsx'
import { BrandMark, Icon } from './Icons.jsx'

const PAGE_ICONS = {
  home: 'LayoutDashboard', assistant: 'Bot', overview: 'Layers3', architecture: 'Workflow',
  cost: 'Calculator', vendors: 'GitCompareArrows', report: 'FileText',
}

function SidebarContent({ onNavigate }) {
  const { page, cost, aiStatus, mode } = useApp()
  const groups = ['概览', '决策流程', '输出']

  return (
    <>
      <div className="sidebar-brand" onClick={() => onNavigate('home')}>
        <BrandMark size={36} />
        <div>
          <strong>CloudPilot</strong>
          <span>云与 AI 决策助手</span>
        </div>
      </div>

      <div className="sidebar-nav">
        {groups.map((group) => (
          <div className="nav-group" key={group}>
            <div className="nav-group-label">{group}</div>
            {PAGES.filter((p) => p.group === group).map((p) => (
              <button
                key={p.key}
                className={`nav-item ${page === p.key ? 'active' : ''}`}
                onClick={() => onNavigate(p.key)}
              >
                <Icon name={PAGE_ICONS[p.key]} size={18} />
                <span>{p.label}</span>
                {page === p.key && <span className="nav-active-dot" />}
              </button>
            ))}
          </div>
        ))}
      </div>

      <div className="sidebar-bottom">
        <div className="sidebar-mini-card">
          <div className="mini-card-top">
            <span className={`live-dot ${aiStatus.enabled ? '' : 'demo'}`} />
            <span>{aiStatus.mode}</span>
          </div>
          <div className="mini-card-value">¥{Math.round(cost.monthly).toLocaleString('zh-CN')}<small> / 月估算</small></div>
          <div className="mini-card-sub">当前方案 · {mode === 'economy' ? '经济型' : mode === 'growth' ? '成长型' : '均衡型'}</div>
        </div>
        <div className="sidebar-foot">Demo 环境 · 示意价格</div>
      </div>
    </>
  )
}

export function Shell({ children }) {
  const { page, setPage, diagnosis, aiStatus } = useApp()
  const [mobileOpen, setMobileOpen] = React.useState(false)

  const navigate = (key) => {
    setPage(key)
    setMobileOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const current = PAGES.find((p) => p.key === page) || PAGES[0]

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <SidebarContent onNavigate={navigate} />
      </aside>

      {mobileOpen && (
        <div className="mobile-overlay" onClick={() => setMobileOpen(false)}>
          <aside className="sidebar mobile" onClick={(e) => e.stopPropagation()}>
            <SidebarContent onNavigate={navigate} />
          </aside>
        </div>
      )}

      <div className="main-wrap">
        <header className="topbar">
          <div className="topbar-left">
            <button className="mobile-menu" onClick={() => setMobileOpen(true)} aria-label="打开菜单">
              <Icon name="Menu" size={20} />
            </button>
            <div className="crumb">
              <span>CloudPilot</span>
              <Icon name="ChevronRight" size={14} />
              <strong>{current.label}</strong>
            </div>
          </div>
          <div className="topbar-right">
            <div className="completion-chip" title="需求信息完整度">
              <Icon name="CircleCheck" size={15} />
              <span>需求完整度</span>
              <div className="completion-bar"><i style={{ width: `${diagnosis.completeness}%` }} /></div>
              <strong>{diagnosis.completeness}%</strong>
            </div>
            <div className="ai-chip" title={aiStatus.detail}>
              <span className={`live-dot ${aiStatus.enabled ? '' : 'demo'}`} />
              {aiStatus.mode}
            </div>
          </div>
        </header>
        <main className="main-content" key={page}>{children}</main>
      </div>
    </div>
  )
}
