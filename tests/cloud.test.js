import test,{after,before} from 'node:test'
import assert from 'node:assert/strict'
import {MongoClient} from 'mongodb'
import {prepareCollections} from '../server/mongo.js'
import {MemoryMongo} from './memory-mongo.js'
import {journal} from '../server/journal.js'
import {photo} from '../server/photo.js'
import {protect} from '../server/access.js'
import {initialState,id,validBackup} from '../src/model.js'
import {prepareJournal} from '../src/market.js'
import {sendPhotos,portable,postPayload,saveCloud} from '../src/cloud.js'
import {JournalSession} from '../src/session.js'

const uri=process.env.MONGODB_TEST_URI
let client,db,collections
const cloudTest=(name,fn)=>test(name+(uri?' [MongoDB server]':' [BSON test double]'),fn)
before(async()=>{
  if(uri){
    // Always use a brand-new test-only database. Never use the app's database.
    client=new MongoClient(uri,{promoteBuffers:true,serverSelectionTimeoutMS:8000})
    await client.connect()
    db=client.db('tradeframe_test_'+id().replaceAll('-',''))
  }else db=new MemoryMongo()
  collections=await prepareCollections(db)
})
after(async()=>{
  if(db)await db.dropDatabase()
  if(client)await client.close()
})
function harness(){
  const files=new Map()
  const store={
    async getWithMetadata(key){return files.has(key)?{data:files.get(key).data.stream(),metadata:files.get(key).metadata}:null},
    async set(key,data,meta){files.set(key,{data,...meta})}
  }
  const who=id()
  const call=(url,opts={},owner='alice')=>{
    const user={id:who+'-'+owner,email:owner+'@example.com'}
    const endpoint=protect(url.startsWith('/api/photo')?photo:journal,{
      getUser:async()=>user,ownerEmail:()=>user.email,services:()=>({...collections,store})
    })
    return endpoint(new Request('https://journal.example'+url,{...opts,headers:{'X-Tradeframe':'1',...opts.headers}}))
  }
  const read=(query='',owner)=>call('/api/journal'+query,{},owner).then(r=>r.json())
  const save=(data,base,token=id(),owner='alice')=>call('/api/journal',{method:'POST',body:JSON.stringify({owner:who+'-'+owner,token,base,data,reason:'Journal'}),headers:{'Content-Type':'application/json'}},owner)
  return {call,read,save,...collections,account:owner=>who+'-'+owner}
}
const old=()=>prepareJournal(initialState())
cloudTest('two devices racing can only commit one version, with safe retries and account isolation',async()=>{
  const {read,save,call}=harness()
  const first=old(),second=old()
  const token=id(),secondToken=id()
  first.setup.notes='London';second.setup.notes='Tokyo'
  const replies=await Promise.all([save(first,0,token),save(second,0,secondToken)])
  assert.deepEqual(replies.map(r=>r.status).sort(),[200,409])
  const winner=replies[0].status===200
  assert.equal((await save(winner?first:second,0,winner?token:secondToken)).status,200)
  assert.equal((await read()).data.setup.notes,winner?'London':'Tokyo')
  assert.equal((await call('/api/journal?after=1')).status,204)
  assert.equal((await read('','bob')).revision,0)
  assert.equal((await call('/api/journal?revision=1',{},'bob')).status,404)
  assert.equal((await save({...first,templates:[]},1)).status,422)
  assert.equal((await read()).revision,1)
})
cloudTest('cloud history keeps the latest revision and twenty prior saves, including multi-part Unicode entries',async()=>{
  const {read,save,revisions,account,call}=harness(),d=old()
  for(let i=0;i<23;i++){
    d.setup.notes=String(i)
    assert.equal((await save(d,i)).status,200)
  }
  d.setup.notes='💡₹'.repeat(172000)
  await save(d,23)
  const current=await read()
  assert.equal(current.data.setup.notes,d.setup.notes)
  assert.equal((await read('?revision=4')).data.setup.notes,'3')
  assert.equal((await read('?history')).history.length,21)
  assert.equal((await read('?history')).history.at(-1).revision,4)
  assert.equal((await call('/api/journal?revision=3')).status,404)
  const scope={owner:account('alice')}
  assert.equal(await revisions.countDocuments(scope),24)
  assert.equal(await revisions.countDocuments({...scope,snapshot:{$exists:true}}),21)
  // Old revision numbers remain unique after pruning the snapshot.
  await assert.rejects(revisions.insertOne({...scope,revision:3,token:id()}),{code:11000})
  const stored=await revisions.findOne({...scope,revision:24})
  assert.ok(stored.snapshot.length<Buffer.byteLength(JSON.stringify(d))/10)

})
cloudTest('original backup with two charts round trips through protected cloud storage',async t=>{
  const {call,read,save}=harness(),d=old()
  const image='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
  d.trades=[{id:id(),created:1,date:'2026-12-25',symbol:'XAUUSD',session:'London',side:'Long',pnl:42.1,notes:'start',review:'done',checklist:d.templates[0],before:image,after:image}]
  const real=globalThis.fetch
  t.mock.method(globalThis,'fetch',(url,opts)=>url.startsWith('data:')?real(url,opts):call(url,opts))
  globalThis.FileReader=class {async readAsDataURL(blob){this.result='data:'+blob.type+';base64,'+Buffer.from(await blob.arrayBuffer()).toString('base64');this.onload()}}
  t.after(()=>delete globalThis.FileReader)
  assert.ok(validBackup(d))
  const cloud=await sendPhotos(d)
  assert.equal((await save(cloud,0)).status,200)
  assert.equal((await call(cloud.trades[0].before,{},'bob')).status,404)
  assert.equal((await call('/api/photo',{method:'POST',headers:{'content-type':'image/png'},body:'wrong'})).status,422)
  assert.deepEqual(await portable((await read()).data),d)
})
cloudTest('a stale client keeps unsent changes instead of overwriting another device',async t=>{
  const {call,read,save}=harness()
  t.mock.method(globalThis,'fetch',call)
  const client=new JournalSession(await read())
  const other=old()
  await save(other,0)
  client.edit({...client.data,name:'Device B'})
  await client.flush()
  assert.equal(client.state().status,'conflict')
  assert.equal(client.state().data.name,'Device B')
  assert.deepEqual((await read()).data,other)
})
test('the API denies unauthenticated, unconfigured, other-owner, preview and cross-origin requests before touching storage',async()=>{
  const owner={id:'owner',email:'owner@example.com'}
  const endpoint=(user,email=owner.email)=>protect(async()=>Response.json({ok:true}),{
    getUser:async()=>user,ownerEmail:()=>email,services:()=>({})
  })
  const req=opts=>new Request('https://journal.example/api/journal',opts)
  assert.equal((await endpoint(null)(req())).status,401)
  assert.equal((await endpoint({...owner,email:'other@example.com'})(req())).status,403)
  assert.equal((await endpoint(owner,'')(req())).status,503)
  const unconfigured=protect(async()=>{throw Error('Unexpected handler')},{
    getUser:async()=>owner,ownerEmail:()=>owner.email,configured:()=>false,
    services:()=>{throw Error('Unexpected connection')}
  })
  assert.equal((await unconfigured(req())).status,503)

  assert.equal((await endpoint(owner)(req(),{deploy:{context:'deploy-preview'}})).status,403)
  assert.equal((await endpoint(owner)(req({method:'POST'}))).status,403)
  assert.equal((await endpoint(owner)(req({method:'POST',headers:{origin:'https://elsewhere.example','x-tradeframe':'1'}}))).status,403)
  const response=await endpoint(owner)(req(),{deploy:{context:'production'}})
  assert.equal(response.status,200)
  assert.match(response.headers.get('Cache-Control'),/no-store/)
})
cloudTest('the 5 MiB chart upload and large Unicode snapshots cross the request boundary in parts',async t=>{
  const {call,read}=harness()
  t.mock.method(globalThis,'fetch',call)
  const chart=new Uint8Array(5*1024*1024)
  chart.set([137,80,78,71,13,10,26,10])
  const response=await postPayload('/api/photo',new Blob([chart]),'image/png')
  assert.equal(response.status,200)
  const {url}=await response.json()
  const saved=await call(url)
  assert.deepEqual(new Uint8Array(await saved.arrayBuffer()),chart)
  const data=old(),initial=await read()
  data.setup.notes='₹📈'.repeat(485000)
  const res=await saveCloud({data,token:id(),owner:initial.owner,base:0,reason:'Backup import'})
  assert.equal(res.revision,1)
  assert.equal((await read()).data.setup.notes,data.setup.notes)
  assert.equal(await collections.uploads.countDocuments({}),0)
})

cloudTest('partial uploads remain private and the TTL index expires abandoned fragments',async()=>{
  const {call,uploads,account}=harness()
  const name=id(),chunk=new Uint8Array(3*1024*1024)
  chunk.set([137,80,78,71,13,10,26,10])
  const send=(owner,index,body)=>call('/api/photo',{
    method:'POST',headers:{'Content-Type':'image/png','X-Upload':name,'X-Index':String(index),'X-Count':'2'},body
  },owner)
  assert.equal((await send('alice',0,chunk)).status,202)
  assert.equal((await send('alice',0,chunk)).status,202)
  assert.equal((await uploads.countDocuments({owner:account('alice')})),1)
  const row=await uploads.findOne({owner:account('alice')})
  assert.ok(row.expiresAt instanceof Date && row.expiresAt>Date.now())
  assert.equal((await send('bob',1,new Uint8Array(1))).status,400)
  assert.equal((await send('alice',1,new Uint8Array(1))).status,200)
  assert.equal((await uploads.countDocuments({owner:account('alice')})),0)
  const ttl=(await uploads.indexes()).find(i=>i.name==='expire_uploads')
  assert.equal(ttl.expireAfterSeconds,0)
})
