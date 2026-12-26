import React,{useState,useEffect} from 'react'
import {Eye,EyeOff,LockKeyhole,ShieldCheck} from 'lucide-react'
import {login,logout,getUser,handleAuthCallback,acceptInvite,requestPasswordRecovery,updateUser,onAuthChange} from '@netlify/identity'

const copy={
  login:['Welcome back','Sign in to your private trading journal.','Sign in'],
  invite:['Set up your journal','Choose a password for your invited account.','Accept invitation'],
  forgot:['Reset your password','Enter the email you use for this journal.','Send reset link'],
  recovery:['Choose a new password','Use at least 12 characters.','Save password']
}
export default function AuthGate({children}){
  const [step,go]=useState('checking'),[token,setToken]=useState('')
  const [busy,wait]=useState(false),[error,err]=useState(''),[note,notify]=useState(''),[visible,reveal]=useState(false)
  function navigate(next){err('');notify('');reveal(false);go(next)}
  useEffect(()=>{
    let active=true
    const off=onAuthChange(event=>{
      if(active&&event==='logout'){setToken('');navigate('login')}
    })
    async function boot(){
      try{
        const result=await handleAuthCallback()
        if(!active)return
        if(result?.type==='invite'&&result.token){setToken(result.token);go('invite');return}
        if(result?.type==='recovery'){go('recovery');return}
        const user=result?.user||await getUser()
        if(active)go(user?'ready':'login')
      }catch{
        if(!active)return
        history.replaceState(null,'',location.pathname)
        go('login')
        err('Could not verify this link. Sign in or request a fresh invitation or reset link.')
      }
    }
    boot()
    return ()=>{active=false;off()}
  },[])
  async function signOut(){
    try{await logout()}finally{location.replace('/')}
  }
  async function submit(event){
    event.preventDefault()
    if(busy)return
    const form=new FormData(event.currentTarget)
    const email=String(form.get('email')||'').trim()
    const password=String(form.get('password')||'')
    if((step==='invite'||step==='recovery')&&form.get('confirm')!==password)return err('Both passwords need to match.')
    wait(true);err('');notify('')
    try{
      if(step==='forgot'){
        await requestPasswordRecovery(email)
        notify('If the address is registered, check your inbox for the password reset link.')
        return
      }
      if(step==='invite'){await acceptInvite(token,password);setToken('')}
      else if(step==='recovery')await updateUser({password})
      else await login(email,password)
      navigate('ready')
    }catch{
      err(({login:'Could not sign in. Check your invited email and password. Complete the invitation first if this is a new account.',invite:'The invitation may have expired. Check the password or request a fresh invitation.',recovery:'Could not change your password. Try a different password or request a new link.',forgot:'Could not send a reset link. Check your email and try again.'})[step])
    }finally{wait(false)}
  }
  if(step==='checking')return <div className="connectScreen" role="status">Opening Tradeframe…</div>
  if(step==='ready')return children(signOut)
  const [title,sub,action]=copy[step]
  const newPassword=step==='invite'||step==='recovery'
  return <div className="accessPage">
    <div className="accessShell">
      <div className="accessArt"><div className="brand"><img src="/mark.svg" width="36" height="36" alt=""/>Tradeframe</div></div>
      <section className="accessPanel" aria-label="Account access">
        <h1>{title}</h1><p>{sub}</p>
        <form key={step} onSubmit={submit}>
          {!newPassword&&<label className="field">Email address<input name="email" type="email" autoCapitalize="off" autoComplete="username" placeholder="you@example.com" required/></label>}
          {step!=='forgot'&&<label className="field">{newPassword?'New password':'Password'}
            <span className="passwordBox"><input type={visible?'text':'password'} name="password" autoComplete={newPassword?'new-password':'current-password'} placeholder={newPassword?'At least 12 characters':'Enter your password'} minLength={newPassword?12:1} required/>
              <button type="button" className="icon" aria-label={visible?'Hide password':'Show password'} onClick={()=>reveal(!visible)}>{visible?<EyeOff/>:<Eye/>}</button>
            </span></label>}
          {newPassword&&<label className="field">Confirm password<input name="confirm" type={visible?'text':'password'} autoComplete="new-password" minLength={12} required/></label>}
          {error&&<div className="loginMessage loss" role="alert">{error}</div>}
          {note&&<div className="loginMessage gain" role="status">{note}</div>}
          <button className="primary" disabled={busy}><LockKeyhole/>{busy?'Please wait…':action}</button>
          <button className="textBtn" type="button" disabled={busy} onClick={()=>step==='recovery'?signOut():navigate(step==='login'?'forgot':'login')}>{step==='login'?'Forgot password?':'Back to sign in'}</button>
        </form>
        <div className="accessPrivate"><ShieldCheck/>Private access by invitation</div>
      </section>
    </div>
  </div>
}
