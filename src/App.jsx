import React from 'react'
import { Shell } from './components/Shell.jsx'
import { useApp } from './store/AppContext.jsx'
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
  return <Shell><Router /></Shell>
}
