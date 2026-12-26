import {getUser} from '@netlify/identity'
import {getStore} from '@netlify/blobs'
import {mongoStorage} from './mongo.js'
import {protect} from './access.js'

export function privateEndpoint(handler,images=false){
  return protect(handler,{
    getUser,
    ownerEmail:()=>process.env.TRADEFRAME_OWNER_EMAIL,
    configured:()=>!!process.env.MONGODB_URI?.trim(),
    services:async()=>({
      ...(await mongoStorage()),
      store:images?getStore({name:'tradeframe-screenshots',consistency:'strong'}):undefined
    })
  })
}

