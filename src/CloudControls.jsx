import React,{useEffect,useState,useRef} from 'react'
import {Cloud,CloudCheck,CloudOff,CloudUpload,CloudDownload,RotateCcw,Download,Upload,History,Trash2,X,FileJson,RefreshCw} from 'lucide-react'
import {validBackup} from './model.js'
import {prepareJournal} from './market.js'
import {readCloud,listSaves,backup} from './cloud.js'
import {Modal,Confirm} from './ui'

const when=time=>new Date(time).toLocaleString(undefined,{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit'})
const summary=d=>d.trades.length+' trade'+(d.trades.length===1?'':'s')+' and '+d.templates.length+' checklist'+(d.templates.length===1?'':'s')
const transferText=<>Open your previous Tradeframe journal. Choose <b>Journal settings</b>, then <b>Back up</b>. Import the JSON file here to copy trades, checklists and screenshots.</>
export function CloudStatus({sync,open}){
  const {status,revision}=sync
  const [Icon,label]=({ready:revision?[CloudCheck,'Saved to cloud']:[Cloud,'Cloud connected'],saving:[CloudUpload,'Saving…'],offline:[CloudOff,'Reconnecting'],error:[CloudOff,'Save pending'],conflict:[CloudOff,'Review changes']})[status]
  return <button onClick={open} type="button" className={'cloudStatus '+status} title={label} aria-label={label+' · Cloud settings'}><Icon/><span aria-live="polite">{label}</span></button>
}
export function Transfer({open}){
  const [visible,set]=useState(true)
  if(!visible)return null
  return <section className="transfer"><FileJson/><div><b>Already using Tradeframe?</b><span>Import trades and charts from a Tradeframe JSON backup.</span></div><button className="secondary" onClick={open}><Upload/>Import backup</button><button className="icon" aria-label="Dismiss import reminder" onClick={()=>set(false)}><X/></button></section>
}
function BackupButton({data,label='Back up'}){
  const [busy,set]=useState(false),[error,err]=useState('')
  async function save(){
    set(true);err('')
    try{await backup(data)}catch{err('Could not download a complete backup. Reconnect and try again.')}finally{set(false)}
  }
  return <><button type="button" disabled={busy} onClick={save}><Download/>{busy?'Preparing…':label}</button>{error&&<p className="loss" role="alert">{error}</p>}</>
}
export function SyncAlert({sync,session,settings}){
  const [error,err]=useState('')
  if(sync.status==='conflict')return <div className="syncAlert" role="alert">
    <b>Another device saved a newer version.</b>
    <p>Your changes are paused. Download a copy or load the cloud journal and keep this draft in this browser.</p>
    <div className="actions"><BackupButton data={sync.data} label="Download my copy"/><button onClick={()=>session.useLatest().catch(()=>err('Unable to keep the draft. Download a copy before reloading.'))}><CloudDownload/>Load cloud journal</button></div>
    {error&&<p>{error}</p>}
  </div>
  if(sync.error)return <div className="syncAlert" role="alert"><p>{sync.error}</p><div className="actions"><button onClick={session.retry}><RefreshCw/>Retry</button><BackupButton data={sync.data}/></div></div>
  if(sync.drafts.length)return <div className="syncAlert"><b>Unsent changes found in this browser</b><button className="textBtn" onClick={()=>settings('history')}>Review drafts</button></div>
  return null
}

export function Preferences({sync,session,tab,close,toast}){
  const {data}=sync
  const [view,show]=useState(tab),[pending,ask]=useState(null),[error,err]=useState(''),[history,rows]=useState(null),[busy,wait]=useState(false)
  const file=useRef()
  const blocked=sync.status!=='ready'||busy
  useEffect(()=>{
    if(view!=='history')return
    let active=true
    listSaves().then(list=>{if(active)rows(list)}).catch(()=>{if(active)err('Could not load recent saves. Reopen this tab to retry.')})
    return ()=>{active=false}
  },[view,sync.revision])
  async function load(e){
    const f=e.target.files[0];e.target.value=''
    if(!f)return
    err('');wait(true)
    try{
      const copy=JSON.parse(await f.text())
      if(!validBackup(copy))throw Error()
      ask({data:copy,source:'import'})
    }catch{err('Choose the JSON file from Back up in Tradeframe settings.')}
    finally{wait(false)}
  }
  async function review(revision){
    wait(true);err('')
    try{
      const item=await readCloud('?revision='+revision)
      if(item.owner!==session.owner)throw Error()
      ask({data:item.data,source:'history'})
    }catch{err('Could not load this save. Check your connection and try again.')}
    finally{wait(false)}
  }
  function apply(){
    if(blocked)return
    session.edit(prepareJournal(pending.data),pending.source==='import'?'Backup import':'Recovery',pending.id)
    close()
    toast(pending.source==='import'?'Importing your backup…':'Restoring your journal…')
  }
  if(pending?.source==='delete')return <Confirm title="Discard this draft?" body="Remove these unsent changes from this browser? Your cloud journal will stay as it is." action="Discard draft" danger close={()=>ask(null)} confirm={()=>session.discard(pending.id).then(()=>ask(null)).catch(()=>{ask(null);err('Could not remove the draft.')})}/>
  if(pending)return <Modal close={()=>ask(null)} title={pending.source==='import'?'Import backup?':'Restore this save?'}>
    <div className="modalBody stack">
      <p>This copy has <b>{summary(pending.data)}</b>. It includes {pending.data.trades.reduce((n,t)=>n+Number(!!t.before)+Number(!!t.after),0)} screenshots.</p>
      {sync.revision>0&&<p className="amber">This will replace {summary(data)} in the cloud on all devices. The current version will be in Recent saves.</p>}
      <p>The journal you exported stays separate and unchanged.</p>
      {sync.revision>0&&<div className="actions"><BackupButton data={data} label="Back up current journal"/></div>}
    </div>
    <footer><button onClick={()=>ask(null)}>Cancel</button><button className={sync.revision?'danger':'primary'} disabled={blocked} onClick={apply}>{sync.revision?'Replace cloud journal':'Import journal'}</button></footer>
  </Modal>
  return <Modal close={close} title="Journal settings">
    <div className="cloudTabs">{[['account','Profile'],['backup','Backups'],['history','Recent saves']].map(([key,title])=><button key={key} type="button" aria-pressed={view===key} onClick={()=>{show(key);err('')}}>{title}</button>)}</div>
    {view==='account'?<form onSubmit={e=>{e.preventDefault();const f=new FormData(e.target);session.edit({...data,name:String(f.get('name')).trim()||'My journal',starting:Number(f.get('balance'))},'Settings');close()}}>
      <div className="modalBody stack">
        <label className="field">Display name<input name="name" defaultValue={data.name} maxLength={60} required/></label>
        <label className="field">Starting balance (USD)<input type="number" min="0" step=".01" name="balance" required defaultValue={data.starting}/></label>
        <p>Open this cloud link with your invited email and password on your phone or computer to see saved changes.</p>
      </div>
      <footer><button type="button" onClick={close}>Cancel</button><button className="primary" disabled={blocked}>Save changes</button></footer>
    </form>:<div className="modalBody stack cloudBody">
      {view==='backup'?<>
        <h3>Private cloud journal</h3>
        <p>{sync.status==='ready'?(sync.savedAt?'Last saved '+when(sync.savedAt)+'.':'Connected. Your first edit will save automatically.'):'Wait for sync to finish before importing.'} Use this link with your invited email and password on each device.</p>
        <div className="actions"><BackupButton data={data}/><button className="primary" type="button" disabled={blocked} onClick={()=>file.current.click()}><Upload/>Import backup</button></div>
        <input type="file" ref={file} hidden accept=".json,application/json" onChange={load} aria-label="Choose Tradeframe JSON backup"/>
        <div className="transferHelp"><h3>Moving from Tradeframe</h3><p>{transferText}</p><p>The two versions stay independent. Keep a separate backup somewhere safe.</p></div>
      </>:<>
        {sync.drafts.length>0&&<><h3>Unsent drafts on this device</h3>{sync.drafts.map(d=><div className="saveRow draftRow" key={d.id}>
          <div><b>{when(d.time)}</b><small>{summary(d.data)}</small></div>
          <div className="actions"><BackupButton data={d.data}/><button disabled={blocked} onClick={()=>ask({source:'draft',data:d.data,id:d.id})}>Restore</button>
          <button className="icon remove" aria-label="Discard draft" onClick={()=>ask({source:'delete',id:d.id})}><Trash2/></button></div>
        </div>)}</>}
        <h3>Cloud history</h3>
        <p>Recover up to 20 previous saves. Each checklist change can create a save. Download a backup to keep a copy long term.</p>
        {!history&&!error&&<p>Loading saves…</p>}
        {history?.length===0&&<p>No cloud saves yet.</p>}
        {history?.map(item=><div className="saveRow" key={item.revision}><div><b>{when(item.savedAt)}</b><small>{item.reason} · {item.trades} {item.trades===1?'trade':'trades'}</small></div>
          {item.revision===sync.revision?<small className="gain">Current</small>:<button className="textBtn" disabled={blocked||item.revision>sync.revision} onClick={()=>review(item.revision)}><RotateCcw/>Restore</button>}
        </div>)}
      </>}
      {error&&<p role="alert" className="loss">{error}</p>}
    </div>}
  </Modal>
}
