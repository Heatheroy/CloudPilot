import React from 'react'
import { Shell } from './components/Shell.jsx'
import { useApp } from './store/AppContext.jsx'
import Investment from './pages/Investment.jsx'
import Practices from './pages/Practices.jsx'
import Projects from './pages/Projects.jsx'
import Home from './pages/Home.jsx'
import Assistant from './pages/Assistant.jsx'
import Overview from './pages/Overview.jsx'
const CostSimulator = React.lazy(() => import('./pages/CostSimulator.jsx'))
import Vendors from './pages/Vendors.jsx'
import Report from './pages/Report.jsx'

const PAGES = {
  home: Home, practices:Practices, investment: Investment, projects: Projects,
  assistant: Assistant,
  overview: Overview,
  cost: CostSimulator,
  vendors: Vendors,
  report: Report,
}

function Router() {
  const { page } = useApp()
  const Component = PAGES[page] || Home
  return <React.Suspense fallback={<p>正在载入…</p>}><Component /></React.Suspense>
}

export default function App() {
  return <Shell><Router /></Shell>
}
