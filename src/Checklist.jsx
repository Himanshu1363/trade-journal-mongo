import {entryGroup} from './entry.js'
import {biasFor,clearTemplate,prepareTemplate,marketGroup} from './market.js'
import React,{useState} from 'react'
import {RotateCcw,Pencil,Plus,ChevronUp,ChevronDown,Trash2,Layers,SlidersHorizontal,Copy,Check,BookOpen,SquarePen,ClipboardList} from 'lucide-react'
import {progress,blankTemplate,id,validTemplate,flat,closed,dateString,sortTrades} from './model'
import {Modal,Confirm,Group,toggleItem,SetupFields,Select} from './ui'

function Move({list,index,update,what}){
  function move(n){const a=[...list];a.splice(index+n,0,...a.splice(index,1));update(a)}
  return <div className="move">
    <button type="button" className="icon" title={'Move '+what+' up'} disabled={!index} onClick={()=>move(-1)}><ChevronUp/></button>
    <button type="button" className="icon" title={'Move '+what+' down'} disabled={index===list.length-1} onClick={()=>move(1)}><ChevronDown/></button>
    <button type="button" className="icon remove" title={'Remove '+what} disabled={list.length===1} onClick={()=>update(list.filter((_,i)=>index!==i))}><Trash2/></button>
  </div>
}
export function TemplateEditor({source,templates,save,remove,close}){
  const [t,set]=useState(()=>source||blankTemplate()),[error,err]=useState(''),[del,ask]=useState(false)
  const patch=p=>set({...t,...p})
  function submit(e){
    e.preventDefault()
    let next={...t,name:t.name.trim(),groups:t.groups.map(g=>({...g,name:g.name.trim(),items:g.items.map(x=>({...x,label:x.label.trim()}))}))}
    next.done=t.done.filter(item=>flat(next).some(i=>i.id===item&&flat(t).find(x=>x.id===item)?.label===i.label))
    if(!validTemplate(next))return err('Add a name to every category and condition.')
    if(templates.some(x=>x.id!==t.id&&x.name.toLowerCase()===next.name.toLowerCase()))return err('Choose a different checklist name.')
    save(next)
  }
  if(del)return <Confirm title="Delete this checklist?" body="This deletes the template and its current progress. Saved trades will keep their original checklists." action="Delete checklist" danger confirm={()=>remove(t.id)} close={()=>ask(false)}/>
  return <Modal title={source?'Edit checklist':'New checklist'} close={close} wide>
    <form onSubmit={submit}>
    <div className="modalBody stack">
      <label className="field">Checklist name<input required placeholder="My checklist" value={t.name} onChange={e=>patch({name:e.target.value})} maxLength={64}/></label>
      <small>{marketGroup(t)?'The Market context category includes four automatic checks for FVG origin, location, structure and range position.':'Name a category “Market context” to include the four market bias checks.'}</small>
      <small>{entryGroup(t)?'Entry confirmations tracks the lower-timeframe FVG, 8 and 21 EMA reactions, and the 65 EMA.':'Name a category “Entry confirmations” to add FVG and EMA checks.'}</small>
      {t.groups.map((g,k)=>{
        function edit(group){patch({groups:t.groups.map(x=>x.id===g.id?{...x,...group}:x)})}
        function editItem(item,props){edit({items:g.items.map(x=>x.id===item.id?{...x,...props}:x)})}
        return <section className="editGroup" key={g.id}>
          <div className="editRow"><input className="category" aria-label="Category name" placeholder="Category name" required value={g.name} onChange={e=>edit({name:e.target.value})} maxLength={80}/><Move what="category" index={k} list={t.groups} update={groups=>patch({groups})}/></div>
          {g.items.map((i,j)=><div key={i.id} className="editRow itemRow">
            <input aria-label={'Condition '+(j+1)} placeholder="Trading condition" required value={i.label} maxLength={220} onChange={e=>{editItem(i,{label:e.target.value});set(curr=>({...curr,done:curr.done.filter(key=>key!==i.id)}))}}/>
            <label><input type="checkbox" checked={i.required} onChange={e=>editItem(i,{required:e.target.checked})}/>Required</label>
            <Move what="condition" index={j} list={g.items} update={items=>edit({items})}/>
          </div>)}
          <button type="button" className="textBtn" onClick={()=>edit({items:[...g.items,{id:id(),label:'',required:false}]})}><Plus/>Add condition</button>
        </section>
      })}
      <button type="button" onClick={()=>patch({groups:[...t.groups,{...blankTemplate().groups[0],name:''}]})}><Plus/>Add category</button>
      {error&&<p className="loss" role="alert">{error}</p>}
    </div>
    <footer>{source&&templates.length>1&&<button type="button" className="icon remove left" aria-label="Delete checklist" title="Delete checklist" onClick={()=>ask(true)}><Trash2/></button>}
    <button type="button" onClick={close}>Cancel</button><button className="primary">{source?'Save changes':'Create checklist'}</button></footer>
    </form>
  </Modal>
}
export default function Checklist({data,update,log,editTrade,toast,transfer}){
  const openTrades=sortTrades(data.trades.filter(t=>!closed(t)))
  const {templates,setup,active}=data,t=templates.find(t=>t.id===active),{n,count,percent,missing}=progress(t)
  const [modal,set]=useState(null),close=()=>set(null)
  const replace=next=>update({templates:templates.map(x=>x.id===t.id?next:x)})
  const patch=p=>update({setup:{...setup,...p}})
  function save(next){
    next=prepareTemplate(next)
    update({templates:templates.some(x=>x.id===next.id)?templates.map(x=>x.id===next.id?next:x):[...templates,next],active:next.id})
    close();toast('Checklist saved')
  }
  function remove(key){const list=templates.filter(x=>x.id!==key);update({templates:list,active:list[0].id});close();toast('Checklist deleted')}
  return <>
    <div className="pageHead checklistHead">
      <h1>My Trade Checklist</h1>
      <div className="actions"><button onClick={()=>count||setup.notes?set('reset'):toast('Your checklist is already clear')}><RotateCcw/>Reset</button>
      <button onClick={()=>set('edit')}><Pencil/>Edit checklist</button>
      <button className="primary" onClick={log}><Plus/>Log trade</button></div>
    </div>
    <section className="hero">
      <div className={'progress '+(count===n?'complete':'')} role="progressbar" aria-label="Checklist progress" aria-valuenow={percent} aria-valuemin="0" aria-valuemax="100">
        <svg viewBox="0 0 108 108"><circle cx="54" cy="54" r="48"/><circle className="fill" cx="54" cy="54" r="48" pathLength="100" strokeDasharray="100" strokeDashoffset={100-count*100/n}/></svg><b>{percent}%</b>
      </div>
      <div><h2>{count===n?'Checklist complete':'Checklist progress'}</h2><p aria-live="polite"><b>{count} of {n}</b> checks complete</p>
      <span className="requiredSummary">{missing?<><span className="req">✳</span>{missing} required remaining</>:<><Check/>All required checks complete</>}</span></div>
    </section>
    {transfer}
    <div className="checkLayout">
      <div className="groups">{t.groups.map((g,index)=><Group key={g.id} g={g} t={t} index={index} changeMarket={market=>replace({...t,market})} changeEntry={patch=>replace({...t,...patch})} toggle={i=>replace(toggleItem(t,i))}/>)}</div>
      <div className="setupColumn">
        {openTrades.length>0&&<section className="panel openPanel">
          <div className="panelHead"><BookOpen/><h2>Open trades</h2><span className="count">{openTrades.length}</span></div>
          <div className="openList">
            {openTrades.map(row=><div className="openRow" key={row.id}>
              <div><b>{row.symbol} <span className={row.side==='Long'?'gain':'loss'}>{row.side}</span></b>
              <small>{dateString(row.date,{day:'numeric',month:'short'})}{row.entry?' · '+row.entry:''}</small></div>
              <button type="button" onClick={()=>editTrade(row)} aria-label={'Finish '+row.symbol+' trade'}>Finish trade</button>
            </div>)}
          </div>
        </section>}
        <aside className="setup panel">
        <div className="panelHead"><SlidersHorizontal/><h2>Trade setup</h2></div>
        <form className="setupForm" onSubmit={e=>{e.preventDefault();if(!setup.symbol.trim())return toast('Enter an instrument');log()}}>
          <div className="field tpl"><span>Checklist template</span><Select label="Checklist template" value={active} options={[...templates.map(x=>({value:x.id,label:x.name})),{value:'new',label:'+ Create checklist…'}]} icon={<Layers/>} onChange={v=>v==='new'?set('new'):update({active:v})}/></div>
          <SetupFields data={setup} patch={patch} bias={t.market&&biasFor(t.market).label}/>
          <label className="field"><span>Trade plan <small>(optional)</small></span>
            <textarea value={setup.notes||''} placeholder="What is your reason for entering?" rows={3} onChange={e=>patch({notes:e.target.value})}/>
          </label>
          <button className="primary log"><BookOpen/>Add trade details</button>
        </form>
      </aside>
      </div>
    </div>
    {modal==='reset'&&<Confirm close={close} title="Reset checklist?" action="Reset" body="Clear the market and entry observations, checks and notes for this setup? Your template, saved trades and other checklists will stay as they are." confirm={()=>{update({templates:templates.map(x=>x.id===active?clearTemplate(x):x),setup:{...setup,notes:''}});close();toast('Checklist reset')}}/>}
    {(modal==='new'||modal==='edit')&&<TemplateEditor source={modal==='edit'?t:null} templates={templates} save={save} close={close} remove={remove}/>}
  </>
}
