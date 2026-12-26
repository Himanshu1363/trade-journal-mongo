export const problem=(error,status)=>Response.json({error},{status})
export const uuidPattern=/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i

// Read the authenticated identity through Netlify's server SDK. Client-supplied
// email, owner IDs, roles, cookies or request headers never grant permission.
export function protect(handler,{getUser,ownerEmail,configured,services}){
  return async (request,context={})=>{
    let response
    try {
      response=await run(request,context)
    }catch(error){
      console.warn('Journal storage error',error?.name,error?.code)
      response=problem('Cannot access journal storage right now. Check the Netlify setup and retry.',503)
    }
    response.headers.set('Cache-Control','private, no-store')
    response.headers.set('Netlify-CDN-Cache-Control','no-store')
    response.headers.set('X-Content-Type-Options','nosniff')
    response.headers.set('Cross-Origin-Resource-Policy','same-origin')
    return response
  }

  async function run(request,context){
    if(!['GET','POST'].includes(request.method))return problem('Method not allowed.',405)
    if(context.deploy?.context && !['production','dev'].includes(context.deploy.context)){
      return problem('Open the production URL to access this journal.',403)
    }
    const site=new URL(request.url)
    const origin=request.headers.get('origin')
    const fetchSite=request.headers.get('sec-fetch-site')
    if((origin&&origin!==site.origin)||(fetchSite&&!['same-origin','none'].includes(fetchSite)))return problem('Use the journal on its own website.',403)
    if(request.method==='POST'&&request.headers.get('x-tradeframe')!=='1')return problem('A journal request is required.',403)
    const email=ownerEmail()?.trim().toLowerCase()
    if(!email)return problem('Set TRADEFRAME_OWNER_EMAIL in Netlify and redeploy before using this journal.',503)
    const user=await getUser()
    if(!user?.id)return problem('Sign in to open your private journal.',401)
    if(user.email?.trim().toLowerCase()!==email)return problem('Only the journal owner can sign in here.',403)
    if(configured&&!configured())return problem('Set MONGODB_URI in Netlify and redeploy before using this journal.',503)
    return handler(request,await services(),user.id)
  }
}
