import {initialState,id} from './model.js'
import {prepareJournal} from './market.js'
import {clearDraft,saveDraft,localDrafts} from './storage.js'
import {readCloud,sendPhotos,saveCloud} from './cloud.js'

// A single writer drains this tab's pending edits. Every write names its
// parent revision. A stale tab can never replace a newer revision.
export class JournalSession {
  constructor(initial){
    this.owner=initial.owner
    this.saved=initial
    this.data=prepareJournal(initial.data||initialState())
    this.draftId=id()
    this.uploads=new Map()
    this.listeners=new Set()
    this.drafts=[]
    this.snapshot={data:this.data,revision:initial.revision,savedAt:initial.savedAt,status:'ready',drafts:[]}
  }
  subscribe=fn=>{this.listeners.add(fn);return ()=>this.listeners.delete(fn)}
  state=()=>this.snapshot
  report(status,error=''){
    this.snapshot={data:this.data,status,error,revision:this.saved.revision,savedAt:this.saved.savedAt,drafts:this.drafts,dirty:!!this.pending}
    for(const listener of this.listeners)listener()
  }
  async recoverable(){
    this.drafts=(await localDrafts(this.owner).catch(()=>[])).filter(d=>{
      if(d.token===this.saved.token){clearDraft(d.id).catch(()=>{});return false}
      return d.id!==this.draftId
    })
    this.report(this.snapshot.status,this.snapshot.error)
  }
  discard=async key=>{
    await clearDraft(key)
    this.drafts=this.drafts.filter(d=>d.id!==key)
    this.report(this.snapshot.status,this.snapshot.error)
  }
  edit=(data,reason='Checklist',replaces=null)=>{
    this.data=data
    this.pending={data,reason,id:this.draftId,time:Date.now(),owner:this.owner,token:id(),base:this.saved.revision,replaces:replaces||this.pending?.replaces}
    saveDraft(this.pending).catch(()=>{})
    clearTimeout(this.timer)
    if(this.snapshot.status==='conflict'){this.report('conflict');return}
    this.report('saving')
    this.timer=setTimeout(this.flush,reason==='Checklist'?260:0)
  }
  flush=async()=>{
    if(this.writing||!this.pending||this.snapshot.status==='conflict')return
    clearTimeout(this.timer)
    const change=this.pending
    this.writing=true
    this.report('saving')
    try{
      const data=await sendPhotos(change.data,this.uploads)
      const result=await saveCloud({...change,data,base:this.saved.revision})
      this.saved={...result,owner:this.owner,data}
      if(this.pending===change){
        this.pending=null
        this.data=data
        this.uploads.clear()
        clearDraft(this.draftId).catch(()=>{})
        if(change.replaces)this.discard(change.replaces).catch(()=>{})
        this.report('ready')
      }else{
        this.pending.base=result.revision
        saveDraft(this.pending).catch(()=>{})
        this.timer=setTimeout(this.flush,0)
      }
    }catch(e){
      this.report(e.status===409?'conflict':'error',e.status?e.message:'Changes are waiting to sync. Check your internet connection.')
    }finally{this.writing=false}
  }
  pull=async()=>{
    if(this.reading||this.writing||this.pending)return
    const base=this.saved.revision
    this.reading=true
    try{
      const result=await readCloud('?after='+base)
      if(this.pending||this.saved.revision!==base)return
      if(result&&result.owner!==this.owner)throw Error('Account changed')
      if(result&&result.revision>base){
        if(document.querySelector('dialog[open]')||document.activeElement?.matches('input,textarea,select'))return
        this.data=prepareJournal(result.data)
        this.saved=result
      }
      this.report('ready')
    }catch(e){
      if(!this.pending&&[401,403].includes(e.status))return this.report('offline','Session expired. Reload and sign in again.')
      if(!this.pending)this.report('offline','Could not check for updates. Reconnecting…')
    }finally{this.reading=false}
  }
  retry=()=>this.pending?this.flush():this.pull()
  useLatest=async()=>{
    // Keep the displaced local draft available until explicitly discarded.
    const latest=await readCloud()
    if(latest.owner!==this.owner)throw Error('Account changed')
    if(this.pending)await saveDraft(this.pending)
    this.pending=null
    this.draftId=id()
    this.uploads.clear()
    this.saved=latest
    this.data=prepareJournal(latest.data||initialState())
    this.report('ready')
    await this.recoverable()
  }
  watch=()=>{
    const refresh=()=>{if(!document.hidden)this.retry();else if(this.pending)this.flush()}
    const warn=e=>{if(this.pending){e.preventDefault();e.returnValue=''}}
    const timer=setInterval(()=>{if(!document.hidden)this.retry()},30000)
    window.addEventListener('focus',refresh)
    window.addEventListener('online',refresh)
    window.addEventListener('beforeunload',warn)
    document.addEventListener('visibilitychange',refresh)
    this.recoverable()
    return ()=>{
      clearInterval(timer)
      window.removeEventListener('focus',refresh)
      window.removeEventListener('online',refresh)
      window.removeEventListener('beforeunload',warn)
      document.removeEventListener('visibilitychange',refresh)
    }
  }
}
