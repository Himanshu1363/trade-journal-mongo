// This origin stores only unsent changes. Remote records are loaded after sign-in.
let connection
function db(){
  if(!connection)connection=new Promise((resolve,reject)=>{
    const r=indexedDB.open('tradeframe-cloud-pending',1)
    r.onupgradeneeded=()=>r.result.createObjectStore('drafts')
    r.onerror=()=>reject(r.error)
    r.onsuccess=()=>resolve(r.result)
  })
  return connection
}
async function transact(type,fn){
  const database=await db()
  return new Promise((resolve,reject)=>{
    const t=database.transaction('drafts',type)
    const r=fn(t.objectStore('drafts'))
    t.oncomplete=()=>resolve(r.result)
    t.onabort=()=>reject(t.error)
  })
}
export const saveDraft=d=>transact('readwrite',s=>s.put(d,d.id))
export const clearDraft=id=>transact('readwrite',s=>s.delete(id))
export async function localDrafts(owner){
  const all=await transact('readonly',s=>s.getAll())
  return all.filter(d=>d.owner===owner).sort((a,b)=>b.time-a.time)
}
export function download(file,body,mime){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([body],{type:mime}))
  a.download=file
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
