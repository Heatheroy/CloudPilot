import { ArrowDown } from 'lucide-react'
import React, {useState} from 'react'
import { useApp } from '../store/AppContext.jsx'
import { Icon } from '../components/Icons.jsx'
import { Card, Badge } from '../components/UI.jsx'
import { LAYERS } from '../lib/catalog.js'
import { topology, connector, nodeNames as baseNames, width, height } from '../lib/topology.js'
import { yen } from '../lib/summary.js'

const namesByIndustry={
  零售电商:{'entry-web':'商城入口',compute:'交易应用',db:'订单数据库',storage:'商品图片',queue:'订单队列','ai-model':'客服与推荐'},
  制造业:{'entry-web':'工厂内网',compute:'脱敏应用',storage:'脱敏文档',analytics:'设备分析',vector:'手册检索'},
  教育科技:{'entry-web':'学习终端',compute:'教学服务',storage:'课程音频',asr:'口语转写',email:'学习通知'},
}
function Diagram({architecture,selected,select,nodeNames}){
  const layout=topology(architecture)
  const active=edge=>edge.from===selected||edge.to===selected
  const edges=[...architecture.edges].sort((a,b)=>Number(active(a))-Number(active(b)))
  return <div className="diagram-scroll">
    <svg viewBox={`0 0 ${layout.width} ${layout.height}`} className="arch-svg" aria-label="服务调用关系">
      <defs>
        {['#abb9da','#5266ed'].map((fill,i)=><marker id={'link-'+i} key={fill} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto">
          <path d="M 0 0 L 10 5 L 0 10 z" fill={fill}/></marker>)}
      </defs>
      {edges.map(edge=>{
        const on=active(edge)
        return <path key={edge.from+edge.to} d={connector(layout.positions[edge.from],layout.positions[edge.to])} fill="none"
          stroke={on?'#5266ed':'#abb9da'} strokeWidth={on?2.4:1.6} markerEnd={'url(#link-'+Number(on)+')'}/>
      })}
      {architecture.nodes.map(node=>{
        const p=layout.positions[node.id]
        const layer=LAYERS.find(l=>l.key===node.layer)
        const on=selected===node.id
        return <g key={node.id} className="arch-node" transform={`translate(${p.x},${p.y})`}
          role="button" aria-label={nodeNames[node.id]} aria-pressed={on} tabIndex={0}
          onClick={()=>select(node.id)}
          onKeyDown={e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();select(node.id)}}}>
          <title>{node.label}</title>
          <rect width={width} height={height} rx={11} stroke={on?layer.color:'#dbe2f1'} strokeWidth={on?2.5:1.3} fill={on?layer.tint:'#fff'}/>
          <circle cx="18" cy="22" r="5" fill={layer.color}/>
          <text x="31" y="27" fontSize="14" fontWeight="650" fill="#1a2544">{nodeNames[node.id]}</text>
          <text x="31" y="46" fontSize="11" fill="#62728c">{node.phase==='now'?'现阶段':'后续考虑'}</text>
        </g>
      })}
    </svg>
  </div>
}

export default function Architecture({neutral=false}){
  const {architecture:deployment,services,cost,setPage,effectiveRequirements,blueprint}=useApp()
  const nodeNames={...baseNames,...namesByIndustry[effectiveRequirements.industry], 'entry-web':blueprint.entry.slice(0,8),'ai-model':blueprint.flows.length>1?'多任务模型':blueprint.flows[0].name.slice(0,7)}
  const architecture=neutral?{...deployment,nodes:deployment.nodes.map(n=>({...n,label:nodeNames[n.id]}))}:deployment
  const [focus,select]=useState('compute')
  const s=services.find(item=>item.id===focus)||services[0]
  const lines=cost.lines.filter(l=>l.id===s.id||(s.id==='gateway'&&l.id==='gw')||(s.id==='ai-model'&&l.id.startsWith('ai-')))
  const edges=architecture.edges.filter(edge=>[edge.from,edge.to].includes(s.id))
  return <>
    <Card className="topology">
      <div className="diagram-head"><h2>{neutral?'技术模块与连接':'厂商部署架构'}</h2><span>{neutral?'点击节点查看依赖与替代方式':'点击模块查看关联服务与费用'}</span></div>
      <div className="legend-bar">
        {LAYERS.filter(l=>services.some(v=>v.layer===l.key)).map(l=><div className="legend-item" key={l.key}><span style={{background:l.color}}/>{l.label}</div>)}
      </div>
      <Diagram nodeNames={nodeNames} architecture={architecture} selected={s.id} select={select}/>
      <div className="compact-nodes">
        {topology(architecture).groups.map((group,i)=><React.Fragment key={group[0]}>
          {i>0 && (group.some(k=>['vpc','audit','vector'].includes(k))?<span className="support-layer">配套服务</span>:<ArrowDown size={17}/>)}
          <div className="node-level">{group.map(id=>{
            const layer=services.find(v=>v.id===id).layer
            return <button key={id} aria-pressed={id===s.id} onClick={()=>select(id)}>
              <i style={{background:LAYERS.find(l=>l.key===layer).color}}/>{nodeNames[id]}
            </button>
          })}</div>
        </React.Fragment>)}
      </div>
      <div className="relations">
        <b>{nodeNames[s.id]}的关联服务</b>{edges.map(edge=>{
          const outgoing=edge.from===s.id
          const other=outgoing?edge.to:edge.from
          return <button key={other} onClick={()=>select(other)}>
            <Icon name={outgoing?'ArrowRight':'ArrowLeft'} size={14}/>{edge.label} · {nodeNames[other]}
          </button>
        })}
        {!edges.length && <span>独立配置</span>}
      </div>
    <div className="plan-panel module-info" aria-live="polite">
      <div className="row-between"><h2>{neutral?nodeNames[s.id]:s.name}</h2><Badge tone={s.phase==='now'?'blue':'slate'}>{s.phase==='now'?'现阶段':'后续考虑'}</Badge></div>
      <div className="explanations">{[['服务用途',s.why],['推荐理由',s.solves],['低成本替代',s.alternative]].map(([label,value])=>
        <div key={label}><b>{label}</b><p>{value}</p></div>)}</div>
      {!neutral&&<div className="detail-cost">
        {lines.length ? lines.map(l=><div className="detail-cost-row" key={l.id}><span>{l.name}</span>
          <button className="plain" onClick={()=>setPage('cost',l.missing?'rates':'lines')}>{l.missing?'查看替代报价':yen(l.amount)+' / 月'} ›</button></div>):
          <span className="muted small">未单独计费，请另行核实配套费用。</span>}
      </div>}
    </div>
    <p className="report-note">示意图只表示模块关系，部署前需核实地域、网络互通及服务兼容性。</p>
    </Card>
  </>
}
