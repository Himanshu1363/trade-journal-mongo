// Test double for the small MongoDB collection API this app uses. It runs
// BSON round trips using the real driver, with atomic in-memory mutations and
// unique-index checks. No network access, TTL scheduling or server emulation.
// Run the same suite with MONGODB_TEST_URI for real-server verification.
import {BSON,ObjectId} from 'mongodb'
const clone=value=>BSON.deserialize(BSON.serialize(value),{promoteBuffers:true})
const equal=(a,b)=>a instanceof ObjectId&&b instanceof ObjectId?a.equals(b):a===b
const matches=(row,query)=>Object.entries(query).every(([key,want])=>{
  const actual=row[key]
  if(want&&typeof want==='object'&&!(want instanceof Date)&&!(want instanceof ObjectId)){
    return Object.entries(want).every(([op,value])=>{
      if(op==='$exists')return Object.hasOwn(row,key)===value
      if(op==='$lt')return actual<value
      throw Error('Unsupported test query operator '+op)
    })
  }
  return equal(actual,want)
})
function project(row,projection){
  if(!projection)return clone(row)
  const filtered={}
  for(const [key,value] of Object.entries(projection)){
    if(value&&Object.hasOwn(row,key))filtered[key]=row[key]
  }
  if(projection._id!==0&&row._id)filtered._id=row._id
  return clone(filtered)
}
class Cursor{
  constructor(rows,projection){this.rows=rows;this.projection=projection}
  sort(order){
    this.rows.sort((a,b)=>{
      for(const [key,direction] of Object.entries(order)){
        if(a[key]<b[key])return -direction
        if(a[key]>b[key])return direction
      }
      return 0
    })
    return this
  }
  limit(n){this.rows=this.rows.slice(0,n);return this}
  async toArray(){return this.rows.map(row=>project(row,this.projection))}
}
class Collection{
  constructor(){this.rows=[];this.indexInfo=[{name:'_id_',key:{_id:1},unique:true}]}
  async createIndex(key,{name,...options}){
    if(!this.indexInfo.some(i=>i.name===name))this.indexInfo.push({name,key,...options})
    return name
  }
  async indexes(){return this.indexInfo.map(clone)}
  async countDocuments(query={}){return this.rows.filter(r=>matches(r,query)).length}
  find(query,{projection}={}){return new Cursor(this.rows.filter(r=>matches(r,query)),projection)}
  async findOne(query,opts={}){
    const cursor=this.find(query,opts)
    if(opts.sort)cursor.sort(opts.sort)
    return (await cursor.limit(1).toArray())[0]||null
  }
  async insertOne(row){
    row._id??=new ObjectId()
    for(const i of this.indexInfo.filter(i=>i.unique)){
      if(this.rows.some(r=>Object.keys(i.key).every(key=>equal(r[key],row[key])))){
        throw Object.assign(Error('duplicate key'),{code:11000})
      }
    }
    this.rows.push(clone(row))
    return {insertedId:row._id,acknowledged:true}
  }
  async updateMany(query,update){
    let modifiedCount=0
    for(const row of this.rows.filter(r=>matches(r,query))){
      for(const key of Object.keys(update.$unset||{}))delete row[key]
      modifiedCount++
    }
    return {modifiedCount}
  }
  async updateOne(query,update,{upsert}={}){
    const row=this.rows.find(r=>matches(r,query))
    if(row)return {matchedCount:1}
    if(upsert)return this.insertOne({...query,...update.$setOnInsert})
    return {matchedCount:0}
  }
  async deleteMany(query){
    const old=this.rows.length
    this.rows=this.rows.filter(r=>!matches(r,query))
    return {deletedCount:old-this.rows.length}
  }
}
export class MemoryMongo{
  constructor(){this.collections=new Map()}
  collection(name){
    if(!this.collections.has(name))this.collections.set(name,new Collection())
    return this.collections.get(name)
  }
  async dropDatabase(){this.collections.clear()}
}

