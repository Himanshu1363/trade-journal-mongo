import {validBackup} from '../src/model.js'
import {problem,uuidPattern} from './access.js'
import {bytes} from './parts.js'
import {gzipSync,gunzipSync} from 'node:zlib'

const MAX=12*1024*1024
const reasons=['Checklist','Journal','Settings','Backup import','Recovery','Trade deleted']
const summary={_id:0,revision:1,token:1,savedAt:1}
const historyFields={_id:0,revision:1,savedAt:1,trades:1,reason:1}
const shape=row=>({...row,savedAt:new Date(row.savedAt).getTime()})
const head=(revisions,owner)=>revisions.findOne({owner},{sort:{revision:-1},projection:summary})

export async function journal(request,{revisions,uploads},owner){
  const p=new URL(request.url).searchParams
  if(request.method==='GET'){
    if(p.has('history')){
      const rows=await revisions.find({owner},{projection:historyFields}).sort({revision:-1}).limit(21).toArray()
      return Response.json({history:rows.map(shape)})
    }
    const specific=p.has('revision')
    const current=await head(revisions,owner)
    const latest=current?.revision||0
    const revision=specific?Number(p.get('revision')):latest
    if(!Number.isSafeInteger(revision)||revision<0||revision>2147483647)return problem('Invalid save number.',400)
    if(!specific&&String(revision)===p.get('after'))return new Response(null,{status:204})
    if(!specific&&!revision)return Response.json({owner,revision:0,data:null,token:null})
    if(revision<latest-20)return problem('This save is no longer in recent history.',404)
    const item=await revisions.findOne({owner,revision,snapshot:{$exists:true}},{projection:{...summary,snapshot:1}})
    if(!item)return problem('This save is no longer in recent history.',404)
    const {snapshot,...meta}=item
    const json=JSON.stringify({...shape(meta),owner,data:JSON.parse(gunzipSync(snapshot,{maxOutputLength:MAX}).toString('utf8'))})
    return new Response(new Blob([json]).stream(),{headers:{'Content-Type':'application/json; charset=utf-8'}})
  }
  if(!request.headers.get('content-type')?.startsWith('application/json'))return problem('Expected journal data.',415)
  const raw=await bytes(request,uploads,owner,'journal',MAX)
  if(raw instanceof Response)return raw
  let update
  try{update=JSON.parse(raw.toString('utf8'))}catch{return problem('Invalid journal data.',400)}
  if(update?.owner!==owner)return problem('Your account changed. Reopen the journal.',403)
  const {base,token,reason,data}=update
  if(!Number.isSafeInteger(base)||base<0||base>=2147483647||typeof token!=='string'||!uuidPattern.test(token)||!reasons.includes(reason)||!validBackup(data,'cloud'))return problem('Check the journal data and keep a copy before retrying.',422)
  const conflict=()=>problem('A newer copy was saved on another device.',409)
  const current=await head(revisions,owner)
  if(current?.token===token&&current.revision===base+1)return Response.json(shape(current))
  if((current?.revision||0)!==base)return conflict()

  // Every revision retains its unique index entry. If two devices check the
  // same parent concurrently, only one insert can succeed. Even a delayed
  // insert cannot recreate a previous revision after its body is pruned.
  const item={owner,revision:base+1,token,savedAt:new Date(),trades:data.trades.length,reason,
    snapshot:gzipSync(JSON.stringify(data))}
  try{
    await revisions.insertOne(item)
  }catch(error){
    if(error?.code!==11000)throw error
    const now=await head(revisions,owner)
    if(now?.token===token&&now.revision===base+1)return Response.json(shape(now))
    return conflict()
  }
  // The body is compressed to use fewer Atlas storage bytes.
  // Keep the most recent 21 snapshots; remove only old bodies. If pruning
  // is interrupted, the next successful save can repeat it safely.
  try{
    await revisions.updateMany({owner,revision:{$lt:item.revision-20},snapshot:{$exists:true}},{$unset:{snapshot:''}})
  }catch(error){console.warn('History maintenance will retry on the next save',error?.name)}
  return Response.json(shape({revision:item.revision,token,savedAt:item.savedAt}))
}

