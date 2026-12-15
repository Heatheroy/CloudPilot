import React, { useState } from 'react'
import { useApp } from '../store/AppContext.jsx'
import { Card, Stat, Badge, SectionTitle, Disclaimer } from '../components/UI.jsx'
import { Icon } from '../components/Icons.jsx'
import { Selection } from '../components/Selection.jsx'
import { rowOf, putRow } from '../lib/intake.js'
import { money } from '../lib/investment.js'

const format = n => n.toLocaleString('zh-CN',{ maximumFractionDigits:2 })
const yuan = n => (n < 0 ? '−¥' : '¥') + format(Math.abs(n))
const period = s => s.setup === 0 ? '未计前期投入' : s.payback == null ? '无法回本' : s.payback + ' 个月'

function Field({ label, value, update, placeholder = 0 }) {
  return <label>{label}<input type="number" min="0" step="any" max="100000000" placeholder={String(placeholder)}
    value={value ?? ''} onChange={e => update(e.target.value === '' ? undefined : Math.min(1e8, Math.max(0,Number(e.target.value))))} /></label>
}

function StageComparison({comparison:c}){
  const stages=[
    ['维持现状',c.baseline,c.hours],
    ['只上云',c.only.monthly,c.only.remaining],
    ...(c.hasAI?[['上云 + AI',c.full.monthly,c.full.remaining]]:[])
  ]
  return <div className="stage-chart">
    {['每月现金支出','每月投入工时'].map((label,index)=>{
      const high=Math.max(1,...stages.map(s=>s[index+1]))
      return <div key={label}>
        <h3>{label}</h3>
        {stages.map(s=><div key={s[0]} className="stage-value">
          <span>{s[0]}</span><i aria-hidden="true"><b style={{width:s[index+1]/high*100+'%'}}/></i>
          <strong>{index?format(s[2])+' 小时':yuan(s[1])}</strong>
        </div>)}
      </div>
    })}
  </div>
}

export function InvestmentSummary({ editable = false, editorRef }) {
  const { comparison:c, investment, setInvestment, activeCase,effectiveRequirements:req } = useApp()
  const [open,setOpen] = useState('')
  const [pending,setPending]=useState(false)
  const editor=React.useRef(null)
  const pendingRows=c.rows.filter(row=>!row.ready)
  const focusNext=React.useRef(false)
  function nextModule(skip){
    const next=pendingRows.find(row=>row.key!==skip)
    if (!next) return
    if (open===next.key) {
      editor.current?.scrollIntoView({block:'center'})
      return
    }
    focusNext.current=true
    setOpen(next.key)
  }
  React.useImperativeHandle(editorRef,()=>({nextModule}))
  React.useEffect(()=>{
    if(!open || !focusNext.current) return
    focusNext.current=false
    editor.current?.scrollIntoView({block:'center'})
    editor.current?.querySelector('input[type=number]')?.focus({preventScroll:true})
  },[open])
  function edit(key,field,value) {
    setInvestment(prev => putRow(prev,key,{...rowOf(prev,key),[field]:value}))
  }
  const incomplete=c.rows.some(r=>r.incomplete)
  const show = n => c.monthlyReady && n!=null ? yuan(n) : '待补齐'
  return <>
    {!editable && c.ready && <StageComparison comparison={c}/>}
    <p className="report-text">{activeCase && '含演示假设，请按实际情况核对。'}{c.aggregate?'按企业合计测算。':'按模块测算。'}同等业务量下比较月度现金支出和团队工时。{editable && '点击模块填写现状并调整预期。'}{!c.hasAI && '当前未选 AI 能力，仅比较上云前后。'}</p>
    {editable && !c.aggregate && <div className="row-between invest-tools">
      <label><input type="checkbox" disabled={!pendingRows.length&&!pending} checked={pending} onChange={e=>setPending(e.target.checked)}/> 仅看未填模块</label>
      <span>{c.rows.every(r=>r.ready)?'基线已填齐':'请填写现有月支出与工时，确实没有可填 0'}</span>
    </div>}
    <div className="table-scroll">
      <table className="data-table impact-table">
        <thead><tr><th>{c.aggregate?'测算范围':'业务模块'}</th><th>现有方式</th><th>只上云</th>{c.hasAI && <th>上云 + AI</th>}<th>每月节省</th></tr></thead>
        <tbody>{c.rows.filter(r=>!pending||!r.ready||open===r.key).map(row => {
          const input = rowOf(investment,row.key)
          const field = (key,label,placeholder) => <Field label={label} value={input[key]} update={v => edit(row.key,key,v)} placeholder={placeholder} />
          const expanded = open === row.key && editable
          return <React.Fragment key={row.key}>
            <tr className={expanded ? 'selected' : ''} onClick={editable ? () => setOpen(expanded ? '' : row.key) : undefined}>
              <td>{editable ? <button className="impact-expand" aria-expanded={expanded}><Icon name={expanded ? 'ChevronDown':'ChevronRight'} size={15} />{row.name}</button> : <strong>{row.name}</strong>}</td>
              <td><strong>{row.ready ? yuan(row.before) + ' · ' + format(row.hours) + 'h' : '待填写'}</strong><small>{row.current || (c.aggregate&&req.techBase) || '方式待确认'}</small></td>
              <td><strong>{row.incomplete?'待询价':c.aggregate&&!row.ready?'待补齐':yuan(row.cloud)}{row.ready && ' · ' + format(row.cloudHours) + 'h'}</strong><small>{row.implementation}</small></td>
              {c.hasAI && <td><strong>{row.incomplete?'待询价':c.aggregate&&!row.ready?'待补齐':yuan(row.after)}{row.ready && ' · ' + format(row.targetHours) + 'h'}</strong><small>{row.target}</small></td>}
              <td><strong className={row.saving < 0 ? 'loss':'gain'}>{row.ready && !row.incomplete ? yuan(row.saving) : '—'}</strong><small>{row.ready && format(row.freed) + ' 小时'}</small></td>
            </tr>
            {expanded && <tr className="impact-editor" ref={editor}><td colSpan={c.hasAI ? 5 : 4}>
              <div className="plan-fields">
                <label>现有存储与运行方式<input maxLength={150} placeholder={'例如 ' + row.example} value={row.current} onChange={e => edit(row.key,'current',e.target.value)} /></label>
                {field('before','现有支出（元/月）','必填，可为 0')}{field('hours','现有工时（小时/月）','必填，可为 0')}
                {field('residual','上云后保留支出（元/月）',row.residual)}{field('cloudHours','上云后工时（小时/月）',row.hours)}
                {c.hasAI && field('retained','接入 AI 后保留支出（元/月）',row.residual)}
                {c.hasAI && field('targetHours','接入 AI 后工时（小时/月）',row.cloudHours)}
              </div>
              <div className="row-between"><button className="btn btn-secondary btn-sm" onClick={()=>setOpen('')}>收起</button>
              {c.rows.some(r=>!r.ready&&r.key!==row.key) && <button className="btn btn-primary btn-sm" onClick={()=>nextModule(row.key)}>下一项待填模块</button>}</div>
              <p className="report-note">已报价部分自动计入，单独上云 {yuan(row.cloudBill)}{c.hasAI && '，接入 AI 后 ' + yuan(row.targetBill)}。保留支出只填仍需支付的非云费用，如旧系统授权、外包及机房费用。</p>
            </td></tr>}
          </React.Fragment>
        })}</tbody>
        <tfoot>
          <tr><td>合计月支出</td><td>{c.rows.every(r=>r.ready)?yuan(c.baseline):'待补齐'}</td><td>{show(c.only.monthly)}</td>{c.hasAI && <td>{show(c.full.monthly)}</td>}<td>{show(c.full.saving)}</td></tr>
          <tr><td>首年含实施费</td><td>{c.rows.every(r=>r.ready)?yuan(c.baseline*12):'待补齐'}</td><td>{show(c.only.firstYear)}</td>{c.hasAI && <td>{show(c.full.firstYear)}</td>}<td>{show(c.full.net)}</td></tr>
        </tfoot>
      </table>
    </div>
    <p className="report-note">{incomplete ? '请先在成本模拟器补齐未报价项目。未计入的费用会影响回本判断。' : !c.ready ? '可在「投入与收益」对话补充现状，暂不判断回本。' :
      <>{c.full.freed<0?'每月增加':'每月释放'} {format(Math.abs(c.full.freed))} 小时。{investment.hourly==null?'时薪待填，暂不折算工时价值。':<>按 ¥{format(investment.hourly)}/小时折算为 {yuan(c.full.timeValue)} 的产能价值，未计入现金收益。</>}迁移投入 {yuan(c.only.setup)}，只上云的现金回收情况为 {period(c.only)}。
        {c.hasAI && <>接入 AI 另投入 {yuan(investment.integration || 0)}，整体现金回收情况为 {period(c.full)}。相比只上云，每月支出变化 {yuan(money(c.full.monthly-c.only.monthly))}，额外释放 {format(money(c.full.freed-c.only.freed))} 小时。</>}</>}
    </p>
    <p className="report-note">支出 = 云账单 + 保留支出。现金回收期 = 一次性投入 ÷ 每月现金节省，向上取整。负节省表示增加。假定全年用量不变，未计税费、融资和收入变化。</p>
  </>
}

export default function Investment() {
  const { comparison:c, investment, setInvestment, cost, setPage, activeCase } = useApp()
  const editorRef=React.useRef(null)
  const setupMissing=investment.migration==null || (c.hasAI && investment.integration==null)
  const remaining=c.rows.filter(row=>!row.ready).length
  const field = (key,label) => <Field label={label} value={investment[key]} update={v => setInvestment(s => ({ ...s,[key]:v }))} />
  return <Selection><div className="page">
    <div className="page-heading">
      <div><h1>投入与收益</h1>
        <p>{cost.assumption.vendor} · {cost.assumption.mode} · {cost.partial?'已报价小计':'云账单'} {yuan(cost.monthly)} / 月。对比维持现状、迁移和自动化的成本。</p></div>
    </div>
    {c.ready && <>
    <div className="stat-grid">
      <Stat label={c.full.saving<0?'每月多支出':'每月现金节省'} value={yuan(Math.abs(c.full.saving))} sub="与现有月支出相比" icon="Wallet" tone={c.full.saving<0?'rose':'blue'} />
      <Stat label={c.full.freed<0?'每月增加工时':'每月释放工时'} value={format(Math.abs(c.full.freed))+' 小时'} sub="含人工复核和维护" icon="Clock" tone="purple" />
      <Stat label={c.full.net<0?'首年多支出':'首年净节省'} value={yuan(Math.abs(c.full.net))} sub={setupMissing?'待补实施费':'已计入一次性投入'} icon="TrendingUp" tone={c.full.net < 0 && c.ready ? 'rose':'green'} />
      <Stat label="现金回收期" value={setupMissing&&!c.full.setup?'待补实施费':period(c.full)} sub={setupMissing?'请核对一次性投入':'未计工时价值'} icon="CalendarDays" tone="amber" />
    </div>
    <Card className="plan-panel"><StageComparison comparison={c}/>
      <p className="report-note">{activeCase && '包含示例数据。'}按相同业务量比较。请随规模变化校准现有支出和工时，工时价值不计入现金节省。</p>
    </Card>
    </>}
    <div className="row-between">
      <span className="report-note">请在这里核对现有支出和工时，诊断时提供的数值会自动带入。</span>
      <div className="mode-switch">{['total','modules'].map((basis,i)=><button key={basis} className={c.aggregate===(i===0)?'active':''}
        onClick={()=>setInvestment(v=>({...v,basis}))}>{i?'按模块':'按总额'}</button>)}</div>
    </div>
    {c.monthlyReady&&c.setupMissing&&<p className="report-note">每月现金{c.full.saving<0?'多支出':'节省'} {yuan(Math.abs(c.full.saving))}。请补充一次性费用，再比较首年支出和回收期。</p>}
    {!c.ready && <Card className="plan-panel investment-progress">
      {!c.aggregate && <div className="row-between"><div>
        <b>现有支出与工时　{c.rows.length-remaining} / {c.rows.length} 个模块</b>
        <p>{remaining?'填写每个模块目前的月支出和工时，迁移后的工时可按实际调整。':
          '目前每月支出 '+yuan(c.baseline)+'，共 '+format(c.hours)+' 小时，预计每月'+(c.full.freed<0?'增加':'释放')+format(Math.abs(c.full.freed))+' 小时。'}</p>
      </div>{!!remaining && <button className="btn btn-secondary btn-sm" onClick={()=>editorRef.current?.nextModule()}>填写下一项</button>}</div>}
      <div className="row-between"><div><b>{cost.partial?'还有 '+cost.missing.length+' 项待询价':'所列费用已齐'}</b>
        <p>{cost.partial?'尚缺'+cost.missing.join('、')+'。补齐前暂不判断现金收益。':'月费估算 '+yuan(cost.monthly)+'，请另核对实施费和保留支出。'}</p></div>
        {cost.partial && <button className="btn btn-secondary btn-sm" onClick={()=>setPage('cost','rates')}>查看替代报价</button>}
      </div>
    </Card>}
    <Card className="plan-panel">
      <SectionTitle title={c.aggregate?'迁移前后对比':'模块对比'} action={<Badge tone={activeCase ? 'amber':'blue'}>{c.aggregate?'按总额':(c.rows.length-remaining)+' / '+c.rows.length+' 项已填写'}</Badge>} />
      <InvestmentSummary editable editorRef={editorRef}/>
    </Card>
    <details className="card plan-panel" open={setupMissing}>
      <summary>一次性投入与人工成本</summary><p className="report-note">迁移和接入费用包括开发、培训、双系统并行等。未填时不判断回本，无需投入请明确填 0。时薪仅用于评估释放的工时。</p>
      <div className="plan-fields">{field('migration','上云迁移（元）')}{c.hasAI && field('integration','AI 接入（元）')}{field('hourly','综合时薪（元）')}</div>
    </details>
    <Disclaimer text="空白目标工时沿用前一阶段。按模块时基础设施默认全量迁移，业务模块默认保留原支出。按总额时接入 AI 后的保留支出默认沿用只上云的值。请根据试点实测修正，避免重复计算共享成本。变更规模后也请同步核对基线。" />
  </div></Selection>
}
