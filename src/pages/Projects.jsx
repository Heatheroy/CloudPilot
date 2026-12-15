import { useIdentity } from '../lib/Identity.jsx'
import React, { useEffect, useState } from 'react'
import { useApp } from '../store/AppContext.jsx'
import { api } from '../lib/apiClient.js'
import { Card, EmptyState } from '../components/UI.jsx'
import { Icon } from '../components/Icons.jsx'

export default function Projects() {
  const account=useIdentity()
  const { project, loadProject, resetAll, setPage, backend, dirty } = useApp()
  const [query,search]=useState('')
  const [items,setItems] = useState(null)
  const [error,setError] = useState('')
  const [busy,setBusy] = useState(false)
  async function run(action) {
    setError('')
    setBusy(true)
    try { await action() }
    catch (err) { setError('操作失败，请检查后端连接和登录状态。' + err.message) }
    finally { setBusy(false) }
  }
  const [reload,refresh]=React.useReducer(n=>n+1,0)
  useEffect(() => {
    let active=true
    setError('')
    setBusy(true)
    api.listProjects()
      .then(data=>{if(active)setItems(data.projects)})
      .catch(err=>{if(active)setError('无法读取方案。'+err.message)})
      .finally(()=>{if(active)setBusy(false)})
    return ()=>{active=false}
  }, [project,reload])
  async function remove(item) {
    if (!window.confirm('确认永久删除「' + item.title + '」？'+(dirty && project?.id===item.id?'未保存的修改也将丢失。':''))) return
    await run(async () => {
      await api.deleteProject(item.id)
      setItems(old => old.filter(p => p.id !== item.id))
      if (project?.id === item.id) resetAll(true)
    })
  }
  const visible=items?.filter(i=>i.title.toLowerCase().includes(query.trim().toLowerCase()))
  return <div className="page">
    <div className="page-heading">
      <div><h1>我的方案</h1>
        <p>{account?.isAuthenticated ? '仅当前账号可见。' : '访客方案仅此浏览器可访问，登录后单独保存。退出账号即可返回访客空间，清除 Cookie 后无法找回。'}</p>
      </div>
      <div className="heading-actions">

        <button className="btn btn-primary" onClick={resetAll}><Icon name="Plus" /> 新建方案</button>
      </div>
    </div>
    {error && <div role="alert">{error} <button className="btn btn-secondary" onClick={refresh}>重试</button></div>}
    {!error && items == null && <p>正在读取方案…</p>}
    {items?.length === 0 && <EmptyState title="尚未保存方案" desc="在任意评估页面点击顶部的「保存方案」，以后就能继续编辑。" action={<button className="btn btn-primary" onClick={() => setPage('assistant')}>去诊断</button>} />}
    {!!items?.length && <div className="row-between"><input type="search" className="project-title" aria-label="搜索方案" placeholder="按名称查找方案" value={query} onChange={e=>search(e.target.value)}/><span className="muted small">共 {visible.length} 个方案</span></div>}
    {!!items?.length && !visible.length && <p>没有找到匹配的方案。</p>}
    {visible?.map(item => <Card className="project-row" key={item.id}>
      <div><strong><Icon name="FileText" size={16}/> {item.title}</strong><p className="muted small">{new Date(item.updated_at).toLocaleString('zh-CN')} {project?.id === item.id && ' · 当前方案'}</p></div>
      <div className="heading-actions">
        <button className="btn btn-secondary" disabled={busy} onClick={() => run(() => loadProject(item.id))}>载入方案</button>
        <button className="btn btn-ghost" disabled={busy} onClick={() => remove(item)}>删除</button>
      </div>
    </Card>)}
  </div>
}
