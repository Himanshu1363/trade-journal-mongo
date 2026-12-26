import {closed,dateString,sum} from './model.js'

const validMonth=month=>typeof month==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(month)
const tradeMonth=trade=>String(trade.date||'').slice(0,7)
export const monthLabel=month=>validMonth(month)?dateString(month+'-01',{month:'long',year:'numeric'}):''
export function tradeMonths(trades){
  return [...new Set(trades.map(tradeMonth).filter(validMonth))].sort().reverse()
}
export function monthlyPlan(trades,month,includeOpen=false){
  const inMonth=trade=>validMonth(month)&&tradeMonth(trade)===month
  const matches=trades.filter(inMonth)
  const remove=trade=>inMonth(trade)&&(includeOpen||closed(trade))
  const selected=matches.filter(remove)
  return {
    selected,
    remaining:trades.filter(trade=>!remove(trade)),
    open:matches.filter(trade=>!closed(trade)).length,
    count:matches.length,
    pnl:sum(selected.filter(closed))
  }
}

// A dialog reviews a specific snapshot. Refuse stale or unsynced data;
// the server's revision check independently catches another device's save.
export function applyMonthlyDeletion(session,reviewedData,month,includeOpen=false){
  const current=session.state()
  if(current.status!=='ready'||current.dirty||current.data!==reviewedData||session.data!==reviewedData)return 0
  const plan=monthlyPlan(reviewedData.trades,month,includeOpen)
  if(!plan.selected.length)return 0
  session.edit({...reviewedData,trades:plan.remaining},'Trade deleted')
  return plan.selected.length
}

// Delete precisely the reviewed entry, not every entry with a matching ID.
export function applyTradeDeletion(session,reviewedData,trade){
  const current=session.state()
  if(current.status!=='ready'||current.dirty||current.data!==reviewedData||session.data!==reviewedData)return 0
  const index=reviewedData.trades.indexOf(trade)
  if(index<0)return 0
  const trades=reviewedData.trades.slice()
  trades.splice(index,1)
  session.edit({...reviewedData,trades},'Trade deleted')
  return 1
}
