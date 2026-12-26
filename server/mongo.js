import {MongoClient} from 'mongodb'

export const DATABASE='tradeframe'
export async function prepareCollections(db){
  const revisions=db.collection('revisions')
  const uploads=db.collection('uploads')
  // The unique revision index is the concurrency guard, even after the old
  // snapshot body has been pruned. Never delete old revision markers.
  await Promise.all([
    revisions.createIndex({owner:1,revision:-1},{unique:true,name:'owner_revision'}),
    revisions.createIndex({owner:1,token:1},{unique:true,name:'owner_token'}),
    uploads.createIndex({owner:1,kind:1,upload:1,part:1},{unique:true,name:'upload_part'}),
    uploads.createIndex({expiresAt:1},{expireAfterSeconds:0,name:'expire_uploads'})
  ])
  return {revisions,uploads}
}

let connection
export function mongoStorage(){
  const uri=process.env.MONGODB_URI?.trim()
  if(!uri)throw new Error('MONGODB_URI is missing')
  if(!connection){
    const client=new MongoClient(uri,{
      maxPoolSize:4,minPoolSize:0,maxIdleTimeMS:60000,
      serverSelectionTimeoutMS:8000,connectTimeoutMS:8000,
      readPreference:'primary',writeConcern:{w:'majority'},
      promoteBuffers:true
    })
    connection=(async()=>{
      await client.connect()
      return prepareCollections(client.db(DATABASE))
    })().catch(async error=>{
      connection=null
      await client.close().catch(()=>{})
      throw error
    })
  }
  return connection
}

