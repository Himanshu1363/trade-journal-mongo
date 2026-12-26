import {problem,uuidPattern} from './access.js'

// Keep each request under the binary function payload limit.
export const PART=3*1024*1024
export async function bytes(request,uploads,owner,kind,max){
  const upload=request.headers.get('x-upload')
  const length=Number(request.headers.get('content-length'))
  const tooBig=()=>problem('This upload is too large. Check your file size.',413)
  if(length>max||length>PART)return tooBig()
  const chunk=Buffer.from(await request.arrayBuffer())
  if(chunk.length>PART||chunk.length>max)return tooBig()
  if(!upload)return chunk
  const i=Number(request.headers.get('x-index'))
  const n=Number(request.headers.get('x-count'))
  if(!uuidPattern.test(upload)||!Number.isInteger(i)||!Number.isInteger(n)||n<2||n>Math.ceil(max/PART)||i<0||i>=n||!chunk.length||(i<n-1&&chunk.length!==PART)){
    return problem('Invalid upload part.',400)
  }
  const scope={owner,kind,upload}
  if(i<n-1){
    // The short-lived fragments are isolated by account, type and random
    // upload ID. The TTL index automatically removes abandoned fragments.
    try{
      await uploads.updateOne({...scope,part:i},{$setOnInsert:{...scope,part:i,payload:chunk,expiresAt:new Date(Date.now()+86400000)}},{upsert:true})
    }catch(error){if(error?.code!==11000)throw error}
    return Response.json({received:i},{status:202})
  }
  const rows=await uploads.find(scope,{projection:{_id:0,part:1,payload:1}}).sort({part:1}).toArray()
  if(rows.length!==n-1||rows.some((p,j)=>p.part!==j||p.payload.length!==PART))return problem('Upload interrupted. Try again.',400)
  const assembled=Buffer.concat([...rows.map(p=>p.payload),chunk])
  await uploads.deleteMany(scope)
  return assembled.length>max?tooBig():assembled
}

