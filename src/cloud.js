import {validBackup,remotePhoto,today} from './model.js'
import {download} from './storage.js'


async function request(url,options={}){
  const r=await fetch(url,{cache:'no-store',credentials:'same-origin',redirect:'error',signal:AbortSignal.timeout(45000),...options})
  if(!r.ok){
    const problem=await r.json().catch(()=>({}))
    throw Object.assign(new Error(problem.error||'Could not reach your private journal.'),{status:r.status})
  }
  return r
}
// Netlify Functions apply a smaller payload limit to binary requests.
// The last request completes the authenticated upload and returns its result.
export async function postPayload(url,body,mime){
  const limit=3*1024*1024
  const file=body instanceof Blob?body:new Blob([body],{type:mime})
  const count=Math.max(1,Math.ceil(file.size/limit))
  const headers={'X-Tradeframe':'1','Content-Type':mime}
  if(count>1){
    headers['X-Upload']=crypto.randomUUID()
    headers['X-Count']=String(count)
  }
  for(let i=0;i<count;i++){
    if(count>1)headers['X-Index']=String(i)
    const response=await request(url,{method:'POST',headers,body:file.slice(i*limit,(i+1)*limit,mime)})
    if(i===count-1)return response
    if(response.status!==202)throw Error('Could not confirm an upload part.')
  }
}
export async function readCloud(query=''){
  const r=await request('/api/journal'+query)
  if(r.status===204)return null
  const state=await r.json()
  if(!state?.owner||!Number.isSafeInteger(state.revision)||(state.revision===0?state.data!==null:!validBackup(state.data,'cloud')))throw Error('Cannot read this journal.')
  return state
}
export const listSaves=async()=> (await (await request('/api/journal?history')).json()).history
export async function saveCloud({data,reason,base,token,owner}){
  const r=await postPayload('/api/journal',JSON.stringify({base,token,owner,reason,data}),'application/json')
  const saved=await r.json()
  if(saved.token!==token||saved.revision!==base+1)throw Error('The save could not be verified.')
  return saved
}
async function transformPhotos(data,convert,progress){
  const trades=data.trades.map(t=>({...t}))
  const queue=[]
  for(const t of trades)for(const field of ['before','after']){
    if(t[field])queue.push(async()=>{t[field]=await convert(t[field])})
  }
  let completed=0
  const step=async()=>{
    while(queue.length){
      await queue.shift()()
      progress?.(++completed)
    }
  }
  await Promise.all([step(),step(),step()])
  return {...data,trades}
}
async function uploadPhoto(value){
  const file=await (await fetch(value)).blob()
  const r=await postPayload('/api/photo',file,file.type)
  const {url}=await r.json()
  if(!remotePhoto(url))throw Error('Could not upload the screenshot.')
  return url
}
export function sendPhotos(data,uploads=new Map()){
  return transformPhotos(data,async value=>{
    if(remotePhoto(value))return value
    if(!uploads.has(value))uploads.set(value,uploadPhoto(value).catch(err=>{uploads.delete(value);throw err}))
    return uploads.get(value)
  })
}
async function embedPhoto(url){
  if(!remotePhoto(url))return url
  const blob=await (await request(url)).blob()
  if(!['image/jpeg','image/png','image/webp'].includes(blob.type))throw Error('Missing screenshot')
  return new Promise((resolve,reject)=>{
    const reader=new FileReader()
    reader.onload=()=>resolve(reader.result)
    reader.onerror=()=>reject(reader.error)
    reader.readAsDataURL(blob)
  })
}
export async function portable(data){
  const backup=await transformPhotos(data,embedPhoto)
  if(!validBackup(backup))throw Error('Incomplete backup')
  return backup
}
export async function backup(data){
  const copy=await portable(data)
  download('Tradeframe-'+today()+'.json',JSON.stringify(copy),'application/json')
}
