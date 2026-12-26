'use client'
import {clearTemplate,prepareJournal} from './market.js'
import React,{useEffect,useState,useRef,useSyncExternalStore} from 'react'
import {JournalSession} from './session.js'
import {CloudStatus,Transfer,Preferences,SyncAlert} from './CloudControls'
import {readCloud} from './cloud.js'
import {LogOut,SquareCheckBig,LayoutDashboard,BookOpen,ChartNoAxesCombined,PanelLeftClose,PanelLeftOpen,Settings2,Settings,Menu,X,Database,Download,Upload,CheckCircle2,HardDrive,CalendarDays} from 'lucide-react'
import {initialState,validBackup,today,dateString,closed} from './model'

import {Modal,Confirm} from './ui'
import Checklist from './Checklist'
import Journal from './Journal'
import TradeForm from './TradeForm'
import TradeReview from './TradeReview'
import {Dashboard,Analytics} from './Reports'


const routes=[
  ['checklist','My Checklist',SquareCheckBig],
  ['dashboard','Dashboard',LayoutDashboard],
  ['journal','Trade Journal',BookOpen],
  ['analytics','Analytics',ChartNoAxesCombined]
]
const route=()=>routes.find(([key])=>location.hash==='#'+key)?.[0]||'checklist'
function App({session,signOut}) {
  const sync=useSyncExternalStore(session.subscribe,session.state,session.state)
  const {data}=sync
  const [page,go]=useState(route),[menu,show]=useState(false),[slim,collapse]=useState(false),[modal,set]=useState(null)
  const [msg,say]=useState(''),timer=useRef()
  function toast(message){say(message);clearTimeout(timer.current);timer.current=setTimeout(()=>say(''),3200)}
  useEffect(session.watch,[session])
  useEffect(()=>{
    function change(){go(route());show(false);set(null);window.scrollTo(0,0)}
    function escape(e){if(e.key==='Escape')show(false)}
    window.addEventListener('hashchange',change);window.addEventListener('keydown',escape)
    return ()=>{window.removeEventListener('hashchange',change);window.removeEventListener('keydown',escape)}
  },[])
  useEffect(()=>{document.title=(page==='checklist'?'My Trade Checklist':routes.find(x=>x[0]===page)[1])+' | Tradeframe Cloud'},[page])
  const update=(p,reason)=>session.edit({...session.data,...p},reason||(p.trades?'Journal':'Checklist'))
  const log=(trade=null,fromChecklist=false,date=today())=>set({type:'trade',trade,fromChecklist,date})
  const settings=(tab='backup')=>{show(false);set({type:'settings',tab:typeof tab==='string'?tab:'backup'})}
  const status=<CloudStatus sync={sync} open={()=>settings()}/>
  const close=()=>set(null)
  function saveTrade(t){
    const added=!modal.trade
    let changes={trades:added?[t,...data.trades]:data.trades.map(x=>x.id===t.id?t:x)}
    if(modal.fromChecklist){
      changes.templates=data.templates.map(x=>x.id===data.active?clearTemplate(x):x)
      changes.setup={...data.setup,notes:''}
    }
    update(changes);if(modal.returnToReview)review(t);else close();toast(added?(closed(t)?'Trade added to your journal':'Open trade added'):(closed(t)&&!closed(modal.trade)?'Trade closed in your journal':'Trade updated'))
  }
  const review=trade=>set({type:'review',id:trade.id})
  const selected=modal?.type==='review'&&data.trades.find(t=>t.id===modal.id)
  const props={data,update,toast,log,review,settings}
  const initials=data.name.trim().split(/\s+/).slice(0,2).map(s=>s[0]).join('').toUpperCase()
  const brand=<a className="brand" href="#checklist" aria-label="Tradeframe checklist" onClick={()=>show(false)}><img src="/mark.svg" width="36" height="36" alt=""/><span>Tradeframe</span></a>
  return <div className={'app'+(slim?' slim':'')+(menu?' showMenu':'')}>
    <div className="mobileBar">{brand}{status}<button className="icon" aria-label="Open navigation" onClick={()=>show(true)}><Menu/></button></div>
    {menu&&<button className="scrim" aria-label="Close navigation" onClick={()=>show(false)}/>}
    <aside className="sidebar">
      <div className="sideBrand">{brand}<button className="icon mobileOnly" onClick={()=>show(false)} aria-label="Close menu"><X/></button></div>
      <nav aria-label="Main navigation">
        {routes.map(([key,name,Icon])=><a key={key} href={'#'+key} title={name} aria-label={name} aria-current={key===page?'page':undefined} onClick={()=>show(false)}><Icon/><span>{name}</span></a>)}
      </nav>
      <div className="sideEnd">{status}
        <button className="collapse" onClick={()=>collapse(!slim)} title={slim?'Expand sidebar':'Collapse sidebar'}>{slim?<PanelLeftOpen/>:<PanelLeftClose/>}<span>Collapse sidebar</span></button>
        <button className="collapse signOut" disabled={!!sync.dirty} title={sync.dirty?'Wait for pending saves before signing out':'Sign out'} aria-label="Sign out" onClick={signOut}><LogOut/><span>Sign out</span></button>
        <button className="account" title="Journal settings" aria-label="Journal settings" onClick={()=>settings('account')}>
          <span className="avatar">{initials}</span><span className="profile"><b>{data.name}</b><small>Private cloud journal</small></span><Settings/>
        </button>
      </div>
    </aside>
    <main><div className="page">
      <SyncAlert sync={sync} session={session} settings={settings}/>
      {page==='checklist'?<Checklist {...props} transfer={!sync.revision&&!sync.dirty&&<Transfer open={()=>settings()}/>} log={()=>log(null,true)} editTrade={t=>log(t)}/>:page==='journal'?<Journal {...props}/>:page==='dashboard'?<Dashboard {...props}/>:<Analytics {...props}/>}
    </div></main>
    {modal?.type==='settings'&&<Preferences sync={sync} session={session} toast={toast} tab={modal.tab} close={close}/>}
    {selected&&<TradeReview trade={selected} close={close} edit={()=>set({type:'trade',trade:selected,returnToReview:true})}/>}
    {modal?.type==='trade'&&<TradeForm {...modal} data={data} close={modal.returnToReview?()=>review(modal.trade):close} save={saveTrade} remove={()=>set({...modal,type:'delete'})}/>}
    {modal?.type==='delete'&&<Confirm close={close} title="Delete trade?" body={'Remove this '+modal.trade.symbol+' trade from your journal? Recent saves may still include the trade and its screenshots.'} action="Delete trade" danger confirm={()=>{update({trades:data.trades.filter(t=>t.id!==modal.trade.id)},'Trade deleted');close();toast('Trade deleted')}}/>}
    {msg&&<div className="toast" role="status"><CheckCircle2/>{msg}</div>}
  </div>
}
export default function JournalClient({signOut}){
  const [session,connect]=useState(null),[error,err]=useState(null),[attempt,retry]=useState(0)
  useEffect(()=>{
    let active=true
    readCloud().then(initial=>{if(active)connect(new JournalSession(initial))}).catch(e=>{if(active)err(e)})
    return ()=>{active=false}
  },[attempt])
  if(session)return <App session={session} signOut={signOut}/>
  return <div className="connectScreen"><img width="46" height="46" src="/mark.svg" alt=""/>
    <h1>Tradeframe Cloud</h1>
    {error?<><p role="alert">{error.status?error.message:'Could not open your private journal. Check your connection and Netlify configuration.'}</p>
    <div className="actions"><button className="primary" onClick={()=>{err(null);retry(n=>n+1)}}>Retry</button><button onClick={signOut}>Sign out</button></div></>:<p role="status">Opening your private journal…</p>}
  </div>
}
