import {cash,closed,flat} from './model.js'
import {riskReward,rText} from './risk.js'
import {biasFor} from './market.js'
import {entryBias,triggerBias} from './entry.js'

export function signals(c){
  const market=c?.market?biasFor(c.market):null
  const entry=c?.ema?entryBias(c.ema,market?.label,c.trigger):null
  const trigger=c?.trigger?triggerBias(c.trigger):null
  return {market,entry,trigger}
}

// Prompts use only facts the trader recorded, without inferring a price path.
export function reviewPoints(t){
  const points=[]
  const add=(heading,detail)=>points.push({heading,detail})
  const {planned,actual,priceR,netR,invalidStop,invalidTarget}=riskReward(t)
  const done=closed(t), c=t.checklist, long=t.side==='Long'
  if(invalidStop){
    add('Check the original stop','The stop on this '+t.side.toLowerCase()+' trade is at or '+(long?'above':'below')+' entry. Check the original stop before any adjustments.')
  }else if(done&&actual===null){
    add('Complete the risk record','Enter the amount originally at risk in USD to see net R, or add the entry, original stop and exit for a price-based result.')
  }else if(!done&&!t.sl){
    add('Record the initial stop','Save the original stop so you can compare the final move with the risk at entry.')
  }
  if(invalidTarget)add('Verify the target','The target is at or '+(long?'below':'above')+' entry on this '+t.side.toLowerCase()+' trade. Check the side, entry and take-profit price.')
  else if(!t.tp&&t.entry&&t.sl)add('Document the exit plan','No target price is saved. Add the planned target or describe your exit rule in the trade plan.')

  if(priceR!==null&&Number(t.pnl)!==0&&Math.sign(priceR)!==Math.sign(Number(t.pnl))){
    add('Reconcile price and P&L','The price move was '+rText(priceR)+' and net P&L was '+cash(Number(t.pnl))+'. Check direction, average fills, fees and partial exits against your statement.')
  }
  if(netR!==null&&netR < -1.000001){
    add('Review the risk overrun','The net loss exceeded your initial risk by '+cash(Math.abs(Number(t.pnl))-Number(t.riskUsd),false)+'. Compare your position size, planned stop, fills and fees.')
  }else if(priceR!==null&&priceR < -1.000001){
    add('Check the stop fill','The exit at '+t.exit+' was beyond your original stop at '+t.sl+' ('+rText(priceR)+'). Compare your order and fill for slippage or a change to the stop.')
  }else if(planned!==null&&priceR!==null&&priceR>=0&&priceR<planned-0.000001){
    add('Review your exit','You exited at '+t.exit+' ('+rText(priceR)+' by price) against a '+planned.toFixed(2)+'R target at '+t.tp+'. Which signal justified the exit? Compare it with the rule in your plan.')
  }else if(planned!==null&&priceR!==null&&priceR>=planned-0.000001){
    add('Identify what worked','Your exit was at or beyond the '+planned.toFixed(2)+'R price target. Record which part of the plan you followed so you can compare it with similar setups.')
  }else if(priceR!==null&&priceR<0&&priceR>-0.999999){
    add('Review the exit rule','You closed at '+rText(priceR)+' by price, inside the original stop. What invalidated the setup, and was that condition in your plan?')
  }
  if(c){
    const {market,entry,trigger}=signals(c)
    const opposed=long?'Sell':'Buy'
    const conflict=[['Market context',market],['Entry bias',entry],['Lower-timeframe trigger',trigger]].find(([,s])=>s?.label===opposed)
    if(conflict){
      add('Check trade direction',conflict[0]+' showed '+opposed+' for a '+t.side.toLowerCase()+' trade. '+conflict[1].reason+' Record what justified taking the other side.')
    }else if(market?.label==='Neutral'){
      add('Review the market context',market.reason+' Compare your entry chart with the saved location and structure.')
    }else if(entry?.label==='Neutral'){
      add('Review entry timing',entry.reason+' Mark the exact entry trigger on your before chart.')
    }else if(trigger?.label==='Pending'){
      add('Document the entry trigger','No lower-timeframe trigger was marked. Record the FVG or the reaction at the 8 or 21 EMA that you used.')
    }else if(market?.label==='Pending'||entry?.label==='Pending'){
      add('Complete your setup notes','The saved bias was incomplete. Check which FVG, level, swing or 65 EMA observation was available when you entered.')
    }
    const missing=flat(c).filter(x=>x.required&&!c.done.includes(x.id))
    if(missing.length){
      const names=missing.slice(0,2).map(x=>'“'+x.label+'”').join(' and ')
      add('Review required checks',(missing.length>2?missing.length+' required checks were unmarked, including '+names:names+(missing.length===1?' was':' were')+' unmarked')+'. Note which checks you performed and which you skipped.')
    }
  }else{
    add('Keep the setup with the trade','No checklist was attached. Save the observations you had at entry so you can compare the trade with your rules.')
  }
  if(done&&!t.review?.trim()&&points.length<3)add('Capture your reasoning','Write down the reason for closing and one thing you would repeat or change. Compare the before and after charts with your recollection.')
  if(!points.length){
    if(done)add('Compare similar setups','Review this alongside another '+t.symbol+' trade. Which entry or exit decision would you repeat regardless of the outcome?')
    else add('Record the exit','Once the trade closes, add the final fill, net P&L and screenshot to compare the result with your original plan.')
  }
  return points
}
