import React, { useEffect } from 'react'
import { Shell } from './components/Shell.jsx'
import { useApp } from './store/AppContext.jsx'
import { setTokenGetter } from './lib/apiClient.js'
import { authEnabled, getSession, logout, readAuthFromHash, buildLoginUrl } from './lib/authClient.js'
import Home from './pages/Home.jsx'
import Assistant from './pages/Assistant.jsx'
import Overview from './pages/Overview.jsx'
import Architecture from './pages/Architecture.jsx'
import CostSimulator from './pages/CostSimulator.jsx'
import Vendors from './pages/Vendors.jsx'
import Report from './pages/Report.jsx'

const PAGES = {
  home: Home,
  assistant: Assistant,
  overview: Overview,
  architecture: Architecture,
  cost: CostSimulator,
  vendors: Vendors,
  report: Report,
}

function Router() {
  const { page } = useApp()
  const Component = PAGES[page] || Home
  return <Component />
}

export default function App() {
  const { setAiStatus } = useApp()

  useEffect(() => {
    // 读取 Auth0 回调中的 token，并让 API 客户端携带它
    const fromHash = readAuthFromHash()
    const session = fromHash || getSession()
    setTokenGetter(() => session?.token || null)

    if (!authEnabled) return
    if (!session) {
      setAiStatus({ enabled: false, mode: '游客模式', detail: '登录可将方案保存到云端。当前配置未启用登录或尚未登录。' })
    } else {
      setAiStatus({ enabled: true, mode: '实时 AI', detail: '已登录，方案可保存到你的云端账户' })
    }
  }, [setAiStatus])

  return (
    <>
      {authEnabled && (
        <div className="auth-bar">
          <span className="auth-bar-dot" />
          {getSession() ? (
            <button onClick={logout}>退出登录</button>
          ) : (
            <a href={buildLoginUrl()}>使用 Auth0 登录以保存方案</a>
          )}
        </div>
      )}
      <Shell><Router /></Shell>
    </>
  )
}
