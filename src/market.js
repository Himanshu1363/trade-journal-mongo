import {entryGroup} from './entry.js'
// These are journal rules applied only to observations entered by the trader.
export const gaps = {bull:'Bullish',bear:'Bearish',none:'No FVG'}
export const levels = {
  low:'Near a swing low', high:'Near a swing high',
  demand:'Major demand zone', supply:'Major supply zone',
  zone:'Major zone · unclear side', neither:'No key level nearby'
}
export const swings = {
  hh:'Higher high (HH)', hl:'Higher low (HL)', lh:'Lower high (LH)', ll:'Lower low (LL)',
  mixed:'Mixed / unclear'
}
export const middle = {yes:'Yes',no:'No'}
const choices = {h4:gaps,h1:gaps,level:levels,structure:swings,middle}
export function validMarket(m){
  return m===undefined || (!!m && typeof m==='object' && !Array.isArray(m) &&
    Object.entries(m).every(([key,value])=>Object.hasOwn(choices,key) &&
      typeof value==='string' && Object.hasOwn(choices[key],value)))
}
export function marketProgress(m){
  // The 4H and 1H choices describe a single observation. Either can be used alone.
  if(!m)return {count:0,n:0}
  return {count:[m.h4||m.h1,m.level,m.structure,m.middle].filter(Boolean).length,n:4}
}
export const marketGroup=t=>t.groups.find(g=>g.name.trim().toLowerCase()==='market context')
export function prepareTemplate(t){
  const {market,ema,trigger,...rest}=t
  if(marketGroup(t))rest.market=market||{}
  if(entryGroup(t)){
    rest.ema=ema||{}
    rest.trigger=trigger||{}
  }
  return rest
}
// Remove only the two previous built-in prompts from active templates.
// Never map a check on a retired prompt to a new entry observation.
const retiredPrompts=new Set(['CVD or volume confirms direction','CVD divergence present'])
function upgradeActiveTemplate(template){
  const retired=new Set()
  const groups=template.groups.map(group=>{
    const items=group.items.filter(i=>{
      if(!retiredPrompts.has(i.label.trim()))return true
      retired.add(i.id)
      return false
    })
    // Keep a custom category valid if it contained only an old default.
    if(!items.length)items.push({...group.items[0],label:'Price reacted at my entry level',required:false})
    return {...group,items}
  })
  return prepareTemplate({...template,groups,done:template.done.filter(id=>!retired.has(id))})
}
export function prepareJournal(data){
  return {...data,templates:data.templates.map(upgradeActiveTemplate)}
}
export function clearTemplate(t){
  return prepareTemplate({...t,done:[],market:{},ema:{},trigger:{}})
}
export function biasFor(m={}){
  const {h4,h1,level,structure,middle}=m
  const neutral=reason=>({label:'Neutral',reason})
  if(middle==='yes')return neutral('Price is in the middle of the range. This rule needs a range edge.')
  const signals=[h4,h1].filter(x=>x==='bull'||x==='bear')
  if(new Set(signals).size>1)return neutral('The 4H and 1H fair value gaps point in opposite directions.')
  if((h4||h1)&&!signals.length)return neutral('No directional FVG is selected on either timeframe.')
  if(level==='neither')return neutral('Price is away from a swing high, swing low or major zone.')
  if(level==='zone')return neutral('The zone is marked, but its supply or demand side is unclear.')
  if(structure==='mixed')return neutral('The lower timeframe has no clear swing direction.')
  const remaining=[!h4&&!h1&&'FVG origin',!level&&'price location',!structure&&'lower timeframe structure',!middle&&'range position'].filter(Boolean)
  if(remaining.length)return {label:'Pending',reason:remaining.length===4?'The bias updates as you record your observations.':'Complete the '+remaining.join(', ')+' to calculate the bias.'}
  const bull=signals[0]==='bull'
  const atLow=['low','demand'].includes(level)
  const rising=['hh','hl'].includes(structure)
  const tf=signals.length===2?'4H and 1H':h4===signals[0]?'4H':'1H'
  const origin=(bull?'Bullish ':'Bearish ')+tf+(signals.length===2?' FVGs':' FVG')
  const where={low:'a swing low',high:'a swing high',demand:'a demand zone',supply:'a supply zone'}[level]
  const swing=swings[structure].split(' (')[0].toLowerCase()
  const conflict=origin+(signals.length===2?' conflict with ':' conflicts with ')
  if(bull!==atLow&&bull!==rising)return neutral(conflict+'both the nearby level and the '+swing+'.')
  if(bull!==atLow)return neutral(conflict+'price near '+where+'.')
  if(bull!==rising)return neutral(conflict+'the '+swing+' on the lower timeframe.')
  return {label:bull?'Buy':'Sell',reason:origin+', price near '+where+' and a '+swing+' outside the middle of the range.'}
}
