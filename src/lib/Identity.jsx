import React,{useContext,createContext,useLayoutEffect,useState} from 'react'
import {Auth0Provider,useAuth0} from '@auth0/auth0-react'
import {domain,clientId,audience,redirect_uri} from './authClient.js'
import {setTokenGetter} from './apiClient.js'
import {UserRound} from 'lucide-react'

const Context=createContext(null)
export const useIdentity=()=>useContext(Context)

export function Identity({children}){
  if(!domain||!clientId||!audience)return children
  return <Auth0Provider domain={domain} clientId={clientId}
    authorizationParams={{audience,redirect_uri,scope:'openid profile email'}}
    onRedirectCallback={()=>window.history.replaceState({},'',window.location.pathname)}>
    <Session>{children}</Session>
  </Auth0Provider>
}

function Session({children}){
  const auth=useAuth0()
  const {getAccessTokenSilently,isAuthenticated,isLoading,error}=auth
  const [notice,warn]=useState('')
  useLayoutEffect(()=>{
    setTokenGetter(async()=>{
      if(!isAuthenticated)return null
      try{return await getAccessTokenSilently()}
      catch(e){warn('登录已过期，请保存好输入内容后重新登录。');throw e}
    })
    return ()=>setTokenGetter(()=>null)
  },[isAuthenticated,getAccessTokenSilently])
  useLayoutEffect(()=>{
    if(error){
      window.history.replaceState({},'',window.location.pathname)
      warn('登录未完成，请检查网络或重试。')
    }
  },[error])
  if(isLoading)return <p role="status">正在确认登录状态…</p>
  return <Context.Provider value={{...auth,warn}}>
    {notice&&<div role="alert" className="identity-warning">{notice} <button className="plain" onClick={()=>warn('')}>关闭</button></div>}
    {children}
  </Context.Provider>
}

export function Account({busy}){
  const auth=useIdentity()
  if(!auth)return null
  const {user,isAuthenticated,loginWithRedirect,logout,warn}=auth
  async function go(action){
    if(window.location.origin!==new URL(redirect_uri).origin){
      warn('请在 '+new URL(redirect_uri).origin+' 打开网站后登录。')
      return
    }
    try{
      if(action==='logout')await logout({logoutParams:{returnTo:window.location.origin}})
      else await loginWithRedirect({authorizationParams:action==='signup'?{screen_hint:'signup'}:{prompt:'login'}})
    }catch{warn('无法打开身份验证页面，请重试。')}
  }
  return <details className="account-control">
    <summary><UserRound size={16}/>{isAuthenticated?'账号':'登录'}</summary>
    <div className="account-panel">
      {isAuthenticated?<><strong>{user?.email||user?.name||'个人账号'}</strong>
        <small>账号方案与访客方案分开保存。</small>
        <button className="btn btn-secondary btn-sm" disabled={busy} onClick={()=>go('logout')}>退出登录</button></>:
        <><strong>登录 CloudPilot</strong><small>登录后可跨设备查看账号方案。访客方案保留在原浏览器，请先保存当前修改。</small>
        <button disabled={busy} className="btn btn-primary btn-sm" onClick={()=>go('login')}>登录</button>
        <button disabled={busy} className="btn btn-secondary btn-sm" onClick={()=>go('signup')}>注册新账号</button></>}
    </div>
  </details>
}
