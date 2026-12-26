import {riskReward,validRisk} from './risk.js'
import {entryProgress,validEMA,validTrigger} from './entry.js'
import {marketProgress,validMarket} from './market.js'
export const id = () => crypto.randomUUID()
export const instruments = {XAUUSD:'Gold', NQ:'Nasdaq 100', MNQ:'Micro Nasdaq', GC:'Gold futures', MGC:'Micro Gold', BTCUSD:'Bitcoin', MBT:'Micro Bitcoin', ES:'S&P 500', MES:'Micro S&P 500', EURUSD:'Euro', GBPUSD:'British pound', XAGUSD:'Silver', ETHUSD:'Ethereum'}
export const sessions = ['London','New York','London / New York','Asia','Other']
const group = (name,rows)=>({id:id(),name,items:rows.map(label=>({id:id(),label:label.replace(/^\*/,''),required:label.startsWith('*')}))})
export const blankTemplate = ()=>({id:id(),name:'',groups:[group('General',[''])],done:[]})
export function initialState(){
  let templates=[
    {id:id(),name:'Intraday trading',groups:[
      group('Market context',['*Higher timeframe bias is clear','Key support and resistance levels marked','*High-impact news checked']),
      group('Entry confirmations',['*Price is at a key level','Liquidity sweep confirmed','*Entry trigger matches my strategy']),
      group('Risk management',['*Stop loss and position size are defined','Risk-to-reward meets my plan','*Daily loss limit checked'])
    ],done:[]},
    {id:id(),name:'VWAP pullback',groups:[
      group('Market context',['*Trend direction identified','Session VWAP marked','News calendar checked']),
      group('Entry confirmations',['*Price has pulled back to VWAP','Rejection candle confirmed','Volume supports the move']),
      group('Risk management',['*Invalidation level defined','*Position size within risk limit'])
    ],done:[]},
    {id:id(),name:'Liquidity reversal',groups:[
      group('Market context',['Previous session extremes marked','*Liquidity zone identified']),
      group('Entry confirmations',['*Sweep and reclaim confirmed','Structure shift confirmed']),
      group('Risk management',['*Stop and target defined','*Daily loss limit checked'])
    ],done:[]}
  ]
  return {version:1,name:'My journal',starting:0,templates,active:templates[0].id,setup:{symbol:'XAUUSD',side:'Long',session:'New York',notes:''},trades:[]}
}
export const flat=t=>t.groups.flatMap(g=>g.items)
export function progress(t){
  const market=marketProgress(t.market), entry=entryProgress(t.ema,t.trigger)
  const items=flat(t), n=items.length+market.n+entry.n, count=items.filter(x=>t.done.includes(x.id)).length+market.count+entry.count
  return {n,count,percent:n?Math.round(count*100/n):0,missing:items.filter(x=>x.required&&!t.done.includes(x.id)).length}
}
export const today=(date=new Date())=>[date.getFullYear(),date.getMonth()+1,date.getDate()].map((s,i)=>i?String(s).padStart(2,'0'):s).join('-')
export const dateString=(s,opts={day:'numeric',month:'short',year:'numeric'})=>new Date(s+'T12:00:00').toLocaleDateString('en-GB',opts)
export const cash=(n,sign=true)=>n==null?'—':(n<0?'−':n>0&&sign?'+':'')+Math.abs(n).toLocaleString('en-US',{style:'currency',currency:'USD'})
export const pct=n=>n==null?'—':Number(n.toFixed(1))+'%'
export const shade=n=>n>0?'gain':n<0?'loss':''
export const closed=t=>t.pnl!==''&&t.pnl!=null
export const sortTrades=arr=>arr.slice().sort((a,b)=>b.date.localeCompare(a.date)||b.created-a.created)
export const sum=arr=>Math.round(arr.reduce((a,t)=>a+(Number(t.pnl)||0),0)*100)/100
export const groupBy=(arr,fn)=>{let map=new Map();for(let t of arr){let k=fn(t);if(!map.has(k))map.set(k,[]);map.get(k).push(t)}return Array.from(map)}
export function period(date,by){
  if(by==='Monthly')return date.slice(0,7)
  if(by==='Weekly'){const d=new Date(date+'T12:00:00');d.setDate(d.getDate()-(d.getDay()+6)%7);return today(d)}
  return date
}
export function stats(arr) {
  const trades=sortTrades(arr.filter(closed)).reverse(),n=trades.length
  const profits=trades.filter(t=>t.pnl>0),losses=trades.filter(t=>t.pnl<0)
  const gain=sum(profits),loss=sum(losses),net=sum(trades)
  const days=groupBy(trades,t=>t.date).map(([date,ts])=>({date,pnl:sum(ts),n:ts.length}))
  const best=Math.max(0,...days.map(d=>d.pnl))
  let peak=0,equity=0,drawdown=0,w=0,l=0,bw=0,bl=0
  for(let t of trades){
    equity+=Number(t.pnl);peak=Math.max(equity,peak);drawdown=Math.max(drawdown,peak-equity)
    w=t.pnl>0?w+1:0;l=t.pnl<0?l+1:0;bw=Math.max(bw,w);bl=Math.max(bl,l)
  }
  const reviews=trades.filter(t=>t.checklist)
  const adherence=reviews.length?reviews.reduce((a,t)=>{let p=progress(t.checklist);return a+p.count/p.n},0)*100/reviews.length:null
  return {net,n,days,drawdown,bw,bl,adherence,win:n?profits.length/n*100:null,wins:profits.length,losses:losses.length,avgWin:profits.length?gain/profits.length:null,avgLoss:losses.length?loss/losses.length:null,factor:loss?(gain/-loss).toFixed(2):gain?'∞':'—',consistency:net>0?best*100/net:null}
}
export function ratio(t){
  const {planned}=riskReward(t)
  return planned===null?null:'1 : '+planned.toFixed(2)
}
export function validTemplate(t){
  if(!t||!validMarket(t.market)||!validEMA(t.ema)||!validTrigger(t.trigger)||typeof t.name!=='string'||!t.name.trim()||!Array.isArray(t.groups)||!t.groups.length||!Array.isArray(t.done)||typeof t.id!=='string')return false
  if(!t.groups.every(g=>g&&typeof g.name==='string'&&g.name.trim()&&typeof g.id==='string'&&Array.isArray(g.items)&&g.items.length&&g.items.every(i=>i&&typeof i.id==='string'&&typeof i.label==='string'&&i.label.trim()&&typeof i.required==='boolean')))return false
  let ids=flat(t).map(i=>i.id)
  return ids.length===new Set(ids).size&&t.done.every(id=>ids.includes(id))
}
export const remotePhoto=value=>typeof value==='string'&&/^\/api\/photo\?id=[0-9a-f]{64}$/.test(value)
export function validTrade(t,mode='local'){
  return t&&validRisk(t.riskUsd)&&(t.lesson==null||typeof t.lesson==='string')&&typeof t.symbol==='string'&&!!t.symbol.trim()&&['Long','Short'].includes(t.side)&&typeof t.session==='string'&&typeof t.date==='string'&&/^\d{4}-\d\d-\d\d$/.test(t.date)&&today(new Date(t.date+'T12:00:00'))===t.date&&(!closed(t)||Number.isFinite(Number(t.pnl)))&&(!t.checklist||validTemplate(t.checklist))&&(t.review==null||typeof t.review==='string')&&['notes','strategy','before','after','entry','exit','sl','tp','qty'].every(k=>t[k]==null||['number','string'].includes(typeof t[k]))&&['before','after'].every(k=>!t[k]||(mode==='cloud'?remotePhoto(t[k]):/^data:image\/(png|jpeg|webp);base64,/.test(t[k])))
}
export function validBackup(d,mode='local'){
  return d&&d.version===1&&typeof d.name==='string'&&Number.isFinite(d.starting)&&Array.isArray(d.templates)&&d.templates.every(validTemplate)&&d.templates.some(t=>t.id===d.active)&&d.setup&&typeof d.setup.symbol==='string'&&typeof d.setup.session==='string'&&typeof d.setup.notes==='string'&&['Long','Short'].includes(d.setup.side)&&Array.isArray(d.trades)&&d.trades.every(t=>validTrade(t,mode)&&typeof t.id==='string'&&Number.isFinite(t.created))
}
