// A manual continuation filter on the user's entry timeframe.
export const positions = { above:'Above', below:'Below', at:'At EMA' }
export const movements = { toward:'Toward', away:'Away', flat:'Unclear' }
const choices = {position:positions, movement:movements}
export const reactions = {support:'Support',resistance:'Resistance',none:'Neither'}
const triggers = {fvg:{bull:true,bear:true,none:true},ema8:reactions,ema21:reactions}

export const entryGroup = template => template.groups.find(g=>
  /^entry(?: confirmations?)?$/i.test(g.name.trim())
)

function validAnswers(value,fields){
  if(value===undefined)return true
  return !!value && typeof value==='object' && !Array.isArray(value) &&
    Object.entries(value).every(([key,v])=>Object.hasOwn(fields,key) &&
      typeof v==='string' && Object.hasOwn(fields[key],v))
}

export const validEMA = value=>validAnswers(value,choices)
export const validTrigger = value=>validAnswers(value,triggers)

export function entryProgress(ema,trigger){
  // FVG and both fast EMAs describe one trigger, so extra confirmations
  // do not award extra points or penalize a trader who uses just the FVG.
  const recorded=trigger && Object.keys(trigger).length>0
  return {
    n:(ema?2:0)+(trigger?1:0),
    count:[ema?.position,ema?.movement,recorded].filter(Boolean).length
  }
}

export function triggerBias(trigger={}){
  const {fvg,ema8,ema21}=trigger
  const levels=[['8 EMA',ema8],['21 EMA',ema21]]
  const support=levels.filter(([,v])=>v==='support').map(([label])=>label)
  const resistance=levels.filter(([,v])=>v==='resistance').map(([label])=>label)
  if(support.length&&resistance.length)
    return {label:'Neutral',reason:'The 8 EMA and 21 EMA show opposite reactions.'}
  if((fvg==='bull'&&resistance.length)||(fvg==='bear'&&support.length))
    return {label:'Neutral',reason:'The lower-timeframe FVG and the EMA reaction disagree.'}
  const bull=fvg==='bull'||support.length>0
  const bear=fvg==='bear'||resistance.length>0
  if(!bull&&!bear){
    if(!fvg&&!ema8&&!ema21)return {label:'Pending',reason:'Record the FVG or how price reacts at either EMA.'}
    return {label:'Neutral',reason:'No directional FVG or EMA reaction is marked.'}
  }
  const gap=fvg==='bull'||fvg==='bear'
  const reaction=bull?support:resistance
  const source=gap?(bull?'Bullish':'Bearish')+' lower-timeframe FVG':''
  const level=reaction.length?(bull?'support':'resistance')+' at the '+reaction.join(' and '):''
  const reason=source&&level?source+' with '+level:source||level
  return {label:bull?'Buy':'Sell',reason:reason[0].toUpperCase()+reason.slice(1)+'.'}
}

export function emaBias({position,movement}={}){
  if(position==='at')return {label:'Neutral',reason:'Price is touching the 65 EMA, so there is no clear separation.'}
  if(movement==='flat')return {label:'Neutral',reason:'The gap between price and the 65 EMA has no clear direction.'}
  if(!position||!movement)return {label:'Pending',reason:!position&&!movement?
    'Select price position and movement on your entry timeframe.':
    !position?'Choose where price is relative to the 65 EMA.':'Choose whether the gap to the 65 EMA is shrinking or widening.'}
  if(movement==='toward')return {label:'Neutral',reason:'Price is moving toward the 65 EMA from '+position+'. This could be a pullback.'}
  return {label:position==='above'?'Buy':'Sell',reason:'Price is '+position+' the 65 EMA and moving away from it.'}
}

// A checklist with no Market context category can use the EMA observation alone.
function baselineBias(ema,market){
  const signal=emaBias(ema)
  if(!market || signal.label==='Neutral'||signal.label==='Pending')return signal
  if(market==='Pending')return {label:'Pending',reason:signal.reason+' Complete Market context to check for agreement.'}
  if(market==='Neutral')return {label:'Neutral',reason:'The 65 EMA has a '+signal.label.toLowerCase()+' bias, but Market context is neutral.'}
  if(market!==signal.label)return {label:'Neutral',reason:'The 65 EMA and Market context point in opposite directions.'}
  return {label:signal.label,reason:signal.reason+' This agrees with Market context.'}
}

// Keep the previous assessment for older trades and setups without an observation.
export function entryBias(ema,market,trigger){
  const base=baselineBias(ema,market)
  const observed=triggerBias(trigger)
  if(observed.label==='Pending')return base
  if(observed.label==='Neutral')return observed
  if(base.label==='Neutral'||base.label==='Pending')return base
  if(base.label!==observed.label)
    return {label:'Neutral',reason:'The lower-timeframe trigger conflicts with the 65 EMA'+(market?' and Market context':'')+'.'}
  return {label:base.label,reason:observed.reason+' The trigger agrees with the 65 EMA'+(market?' and Market context':'')+'.'}
}
