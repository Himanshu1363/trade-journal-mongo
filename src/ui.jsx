import {entryGroup,entryProgress,entryBias} from './entry.js'
import {EntryEMA} from './EntryEMA'
import {marketGroup,marketProgress,biasFor} from './market.js'
import {MarketContext,BiasBadge} from './MarketContext'
import React,{useEffect,useRef,useState} from 'react'
import {ChevronDown,ChevronUp,TrendingUp,TrendingDown,X,Clock3,Coins,Check,Globe2,Crosshair,ShieldCheck,Layers,ClipboardCheck} from 'lucide-react'
import {instruments,sessions,progress} from './model'

export function Modal({title,close,children,wide=false,className='',onPaste}){
  const el=useRef()
  useEffect(()=>{let node=el.current;node.showModal();return ()=>node.close()},[])
  return <dialog ref={el} onPaste={onPaste} className={(wide?'wide ':'')+className} onCancel={e=>{e.preventDefault();close()}} aria-label={title}>
    <header className="modalTop"><h2>{title}</h2><button type="button" className="icon" onClick={close} aria-label="Close"><X/></button></header>
    {children}
  </dialog>
}
export function Confirm({title,body,action,confirm,close,danger}){
  return <Modal title={title} close={close}><div className="modalBody"><p>{body}</p></div><footer><button onClick={close}>Cancel</button><button className={danger?'danger':'primary'} onClick={confirm}>{action}</button></footer></Modal>
}
export function Select({label,value,onChange,options,icon,className=''}){return <div className={'select '+(icon?'withIcon ':'')+className}>
  {icon}<select aria-label={label} value={value} onChange={e=>onChange(e.target.value)}>{options.map(o=><option key={o.value??o} value={o.value??o}>{o.label??o}</option>)}</select><ChevronDown className="end"/>
</div>}
function Gold(){return <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#E6AC39"/><circle cx="12" cy="12" r="8.6" fill="#FFC95B" stroke="#FFE7A1"/><path d="M9.5 11 11 7h3l1 4zm-4 5 1.5-4h4L10 16zm6 0 1.5-4h4l1.5 4z" fill="#905511"/></svg>}
export function SetupFields({data,patch,bias}){
  const mismatch=(bias==='Sell'&&data.side==='Long')||(bias==='Buy'&&data.side==='Short')
  const [other,setOther]=useState(!Object.hasOwn(instruments,data.symbol))
  return <>
    <div className="field"><span>Instrument</span><Select label="Instrument" value={other?'Custom':data.symbol} options={[...Object.entries(instruments).map(([value,name])=>({value,label:value+'  ·  '+name})),{value:'Custom',label:'Other instrument…'}]} onChange={s=>{setOther(s==='Custom');patch({symbol:s==='Custom'?'':s})}} icon={data.symbol==='XAUUSD'?<Gold/>:<Coins/>}/>
      {other&&<input required aria-label="Custom instrument" placeholder="Enter symbol" value={data.symbol} onChange={e=>patch({symbol:e.target.value.toUpperCase()})} maxLength={32}/>}
    </div>
    <div className="field"><span>Direction</span><div className="direction">{['Long','Short'].map((side,i)=><button key={side} type="button" className={side.toLowerCase()} aria-pressed={data.side===side} onClick={()=>patch({side})}>{i?<TrendingDown/>:<TrendingUp/>}{side}</button>)}</div>
      {mismatch&&<small className="amber" role="status">Your {data.side.toLowerCase()} direction differs from the {bias.toLowerCase()} market bias.</small>}
    </div>
    <div className="field"><span>Session</span><Select icon={<Clock3/>} label="Session" value={data.session} options={Array.from(new Set([...sessions,data.session]))} onChange={session=>patch({session})}/></div>
  </>
}
export function Notes({data,patch}){
  return <label className="field"><span>Notes <small>(optional)</small></span><textarea rows={3} placeholder="Add your trade idea or observations…" value={data.notes||''} onChange={e=>patch({notes:e.target.value})}/></label>
}
export function Group({g,index,t,toggle,changeMarket,changeEntry}) {
  const [open,setOpen]=useState(true)
  const market=marketGroup(t)===g?t.market:undefined
  const ema=entryGroup(t)===g?t.ema:undefined
  const extra=ema?entryProgress(ema,t.trigger):marketProgress(market)
  const badge=market?biasFor(market).label:ema?entryBias(ema,t.market&&biasFor(t.market).label,t.trigger).label:null
  const Icon=[Globe2,Crosshair,ShieldCheck,Layers][index%4], n=g.items.filter(i=>t.done.includes(i.id)).length+extra.count
  const total=g.items.length+extra.n
  return <section className={'panel group color'+index%4}>
    <button className="groupHead" type="button" onClick={()=>setOpen(!open)} aria-expanded={open}>
      <span className="tile"><Icon/></span><strong>{g.name}</strong>{badge&&!open&&<BiasBadge label={badge}/>}<span className={'count '+(n===total?'done':'')}>{n}/{total}</span>{open?<ChevronUp/>:<ChevronDown/>}
    </button>
    {open&&<div className="rows">
      {market&&<MarketContext market={market} change={changeMarket}/>}
      {ema&&<EntryEMA template={t} change={changeEntry}/>}
      {g.items.map(i=><label className="condition" key={i.id}>
      <input type="checkbox" aria-label={i.label} checked={t.done.includes(i.id)} onChange={()=>toggle(i.id)}/><span className="box"><Check strokeWidth={3}/></span>
      <span>{i.label}{i.required&&<span className="req" title="Required" aria-label="Required"> *</span>}</span>
    </label>)}</div>}
  </section>
}
export function Snapshot({template,change}){
  const {percent,count,n}=progress(template)
  return <details className="snapshot"><summary><ClipboardCheck/>{template.name} · {count}/{n} checked ({percent}%)<ChevronDown/></summary>
  {template.groups.map(g=><div key={g.id}><h4>{g.name}</h4>
    {template.ema&&entryGroup(template)===g&&<EntryEMA template={template} change={patch=>change({...template,...patch})}/>}
    {template.market&&marketGroup(template)===g&&<MarketContext market={template.market} change={market=>change({...template,market})}/>}
    {g.items.map(i=><label key={i.id} className="snapshotRow"><input type="checkbox" checked={template.done.includes(i.id)} onChange={()=>change(toggleItem(template,i.id))}/>{i.label}{i.required?' *':''}</label>)}</div>)}
  </details>
}
export function toggleItem(t,id){return {...t,done:t.done.includes(id)?t.done.filter(i=>i!==id):[...t.done,id]}}
