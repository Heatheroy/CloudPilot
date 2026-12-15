import React from 'react'
import { useApp } from '../store/AppContext.jsx'

export function IntakeResult({inChat=false}){
  const {intake,investment,undoIntake,busy,setPage}=useApp()
  if(!intake || (intake.after && intake.after!==investment))return null
  return <div className="intake-result" role="status">
    {!inChat && <p className="intake-origin">{intake.text}</p>}
    <div>{intake.note}</div>
    {!!intake.changes.length && <>
      <ul>{intake.changes.map(name=><li key={name}>{name}</li>)}</ul>
      <div className="heading-actions">
        {inChat && <button className="plain" onClick={()=>setPage('assistant','form')}>核对现有投入 ›</button>}
        <button disabled={busy} className="plain" onClick={undoIntake}>撤销本次填入</button>
      </div>
    </>}
  </div>
}
