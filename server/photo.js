import {problem} from './access.js'
import {bytes} from './parts.js'
import {createHash} from 'node:crypto'

function typeOf(data){
  if(data.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return 'image/png'
  if(data.subarray(0,3).equals(Buffer.from([255,216,255])))return 'image/jpeg'
  if(data.toString('ascii',0,4)==='RIFF'&&data.toString('ascii',8,12)==='WEBP')return 'image/webp'
}
export async function photo(request,{uploads,store},owner){
  const key=id=>'charts/'+encodeURIComponent(owner)+'/'+id
  if(request.method==='GET'){
    const id=new URL(request.url).searchParams.get('id')
    if(!/^[0-9a-f]{64}$/.test(id||''))return problem('Invalid screenshot.',400)
    const item=await store.getWithMetadata(key(id),{type:'stream'})
    if(!item||!['image/png','image/jpeg','image/webp'].includes(item.metadata?.mime))return problem('Screenshot missing.',404)
    return new Response(item.data,{headers:{'Content-Type':item.metadata.mime,'Content-Security-Policy':"default-src 'none'"}})
  }
  const data=await bytes(request,uploads,owner,'image',5*1024*1024)
  if(data instanceof Response)return data
  const mime=typeOf(data)
  if(!mime||mime!==request.headers.get('content-type'))return problem('Choose a PNG, JPEG or WebP up to 5 MB.',422)
  const id=createHash('sha256').update(data).digest('hex')
  await store.set(key(id),new Blob([data],{type:mime}),{metadata:{mime}})
  return Response.json({url:'/api/photo?id='+id})
}
