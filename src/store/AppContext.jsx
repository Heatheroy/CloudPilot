import React, { createContext, useContext, useMemo, useState, useCallback, useRef, useEffect } from 'react'
import { demoCases, emptyRequirements } from '../data/demoCases.js'
import { analyzeWithAI, chatWithAI, describeAIError } from '../lib/ai.js'
import {
  parseTextLocally, diagnose, recommendServices, buildArchitecture,
  calculateCost, compareVendors, buildReport,
} from '../lib/engine.js'

const AppContext = createContext(null)

export const PAGES = [
  { key: 'home', label: '工作台', group: '概览' },
  { key: 'assistant', label: 'AI 决策助手', group: '决策流程' },
  { key: 'overview', label: '云与 AI 选型', group: '决策流程' },
  { key: 'architecture', label: '架构设计', group: '决策流程' },
  { key: 'cost', label: '成本模拟器', group: '决策流程' },
  { key: 'vendors', label: '厂商对比', group: '决策流程' },
  { key: 'report', label: '决策报告', group: '输出' },
]

export function AppProvider({ children }) {
  const [page, setPage] = useState('home')
  const [requirements, setRequirements] = useState(emptyRequirements)
  const [mode, setMode] = useState('balanced')
  const [vendor, setVendor] = useState('aliyun')
  const [overrides, setOverrides] = useState({ mau: null, aiFactor: 1, trafficFactor: 1 })
  const [activeCase, setActiveCase] = useState(null)
  const [aiStatus, setAiStatus] = useState({ enabled: true, mode: '实时 AI', detail: '已连接平台内置模型' })
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: '你好，我是 CloudPilot 👋\n请用一句话描述你的业务和想解决的问题，例如「我们是一家电商初创公司，月活 10 万，想做 AI 客服，预算 1 万」。我会帮你梳理需求，并给出可落地的技术方向。',
    },
  ])
  const [busy, setBusy] = useState(false)
  const abortRef = useRef(null)

  const effectiveRequirements = useMemo(() => ({
    ...requirements,
    mau: overrides.mau ?? requirements.mau,
  }), [requirements, overrides.mau])

  const diagnosis = useMemo(() => diagnose(effectiveRequirements), [effectiveRequirements])
  const services = useMemo(() => recommendServices(effectiveRequirements, mode, vendor), [effectiveRequirements, mode, vendor])
  const architecture = useMemo(() => buildArchitecture(effectiveRequirements, services, vendor), [effectiveRequirements, services, vendor])
  const cost = useMemo(() => calculateCost(effectiveRequirements, mode, vendor, {
    mau: overrides.mau ?? undefined,
    aiFactor: overrides.aiFactor,
    trafficFactor: overrides.trafficFactor,
  }), [effectiveRequirements, mode, vendor, overrides])
  const vendors = useMemo(() => compareVendors(effectiveRequirements, mode), [effectiveRequirements, mode])
  const report = useMemo(() => buildReport(effectiveRequirements, mode, vendor, cost, services, vendors, diagnosis), [effectiveRequirements, mode, vendor, cost, services, vendors, diagnosis])

  const patchRequirements = useCallback((patch) => {
    setRequirements((prev) => ({ ...prev, ...patch }))
  }, [])

  const applyCase = useCallback((caseId) => {
    const found = demoCases.find((c) => c.id === caseId)
    if (!found) return
    setActiveCase(caseId)
    setRequirements({ ...emptyRequirements, ...found.requirements })
    setOverrides({ mau: null, aiFactor: 1, trafficFactor: 1 })
    setMode('balanced')
    setVendor('aliyun')
    setMessages([
      { role: 'assistant', content: `已载入「${found.title}」案例。\n我识别出这是一个${found.requirements.industry}场景，${found.summary}\n你可以继续补充信息，或直接进入下一步查看推荐方案。` },
    ])
    setPage('assistant')
  }, [])

  const resetAll = useCallback(() => {
    setRequirements(emptyRequirements)
    setActiveCase(null)
    setOverrides({ mau: null, aiFactor: 1, trafficFactor: 1 })
    setMode('balanced')
    setVendor('aliyun')
    setMessages([{ role: 'assistant', content: '已清空需求。请描述你的业务场景，我们重新开始。' }])
    setPage('home')
  }, [])

  const analyzeText = useCallback(async (text) => {
    const local = parseTextLocally(text)
    patchRequirements(local)
    setBusy(true)
    const controller = new AbortController()
    abortRef.current = controller
    try {
      const parsed = await analyzeWithAI(text, controller.signal)
      const aiMode = parsed.__mode || 'live'
      const clean = {}
      Object.keys(parsed).forEach((k) => {
        if (k === '__mode') return
        const v = parsed[k]
        if (v === null || v === undefined || v === '') return
        if (k === 'mau' || k === 'budget' || k === 'peakFactor') {
          const n = Number(v)
          if (Number.isFinite(n) && n > 0) clean[k] = Math.round(n)
        } else if (k === 'dataSecurity') {
          clean[k] = v === 'high' ? 'high' : 'standard'
        } else if (k === 'aiNeeds') {
          if (Array.isArray(v)) clean[k] = v.filter((x) => typeof x === 'string').slice(0, 6)
        } else if (typeof v === 'string') {
          clean[k] = v.slice(0, 300)
        }
      })
      patchRequirements({ ...clean, description: text })
      setAiStatus(aiMode === 'demo'
        ? { enabled: false, mode: '演示模式', detail: '后端使用演示 AI 适配器，需求解析仍由规则真实完成。' }
        : { enabled: true, mode: '实时 AI', detail: '已用模型理解你的业务描述' })
      return { ok: true, parsed: clean, local }
    } catch (error) {
      if (error?.name === 'AbortError') return { ok: false, aborted: true }
      setAiStatus({ enabled: false, mode: '演示模式', detail: `${describeAIError(error)} 已使用本地规则完成解析。` })
      return { ok: false, error, local }
    } finally {
      setBusy(false)
      abortRef.current = null
    }
  }, [patchRequirements])

  const sendMessage = useCallback(async (text) => {
    const userText = String(text || '').trim()
    if (!userText || busy) return

    const local = parseTextLocally(userText)
    if (Object.keys(local).length > 1) patchRequirements(local)

    setMessages((prev) => [...prev, { role: 'user', content: userText }])
    setBusy(true)
    const controller = new AbortController()
    abortRef.current = controller

    const summary = [
      diagnosis.summary,
      diagnosis.missing.length ? `仍需了解：${diagnosis.missing.map((m) => m.label).join('、')}` : '',
    ].filter(Boolean).join('。')

    const placeholderId = `a-${Date.now()}`
    setMessages((prev) => [...prev, { id: placeholderId, role: 'assistant', content: '' }])

    const append = (token) => {
      setMessages((prev) => prev.map((m) => (m.id === placeholderId ? { ...m, content: m.content + token } : m)))
    }

    try {
      const history = messages.filter((m) => m.content).slice(-8)
      const result = await chatWithAI({ history, userText, requirementSummary: summary, onToken: append, signal: controller.signal })
      const answer = typeof result === 'string' ? result : result?.answer
      if (!answer) throw new Error('empty reply')
      const mode = typeof result === 'string' ? 'live' : result?.mode
      setAiStatus(mode === 'demo'
        ? { enabled: false, mode: '演示模式', detail: '后端当前为演示 AI 适配器，回答由本地规则生成。' }
        : { enabled: true, mode: '实时 AI', detail: '已连接真实模型服务' })
    } catch (error) {
      if (error?.name === 'AbortError') return
      setMessages((prev) => prev.map((m) => {
        if (m.id !== placeholderId) return m
        return {
          ...m,
          content: m.content || `${describeAIError(error)}\n\n同时，我已用本地规则理解你的输入。你可以继续描述，或点击下方「生成方案」。`,
        }
      }))
      setAiStatus({ enabled: false, mode: '演示模式', detail: `${describeAIError(error)} 对话已切换到本地规则辅助模式。` })
    } finally {
      setBusy(false)
      abortRef.current = null
    }
  }, [busy, diagnosis, messages, patchRequirements])

  const stopGenerating = useCallback(() => {
    abortRef.current?.abort()
  }, [])

  useEffect(() => () => abortRef.current?.abort(), [])

  const value = {
    page, setPage,
    requirements, setRequirements, patchRequirements,
    effectiveRequirements,
    mode, setMode,
    vendor, setVendor,
    overrides, setOverrides,
    activeCase, applyCase, resetAll,
    diagnosis, services, architecture, cost, vendors, report,
    messages, setMessages, busy, sendMessage, stopGenerating,
    analyzeText, aiStatus, setAiStatus,
  }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside AppProvider')
  return ctx
}
