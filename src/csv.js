import Papa from '../vendor/papaparse.js'
import {id,validTrade,sortTrades} from './model.js'
import {download} from './storage.js'
export const columns=['date','symbol','side','session','pnl','strategy','entry','exit','sl','tp','qty','notes','review','checklist','riskUsd','lesson']
const safe=v=>typeof v==='string'&&/^[=+@\t\r-]/.test(v)&&!Number.isFinite(Number(v))?"'"+v:v
export function csvText(rows){
  return Papa.unparse({fields:columns.map(k=>k==='riskUsd'?'risk_usd':k),data:sortTrades(rows).map(t=>columns.map(k=>k==='checklist'?(t.checklist?JSON.stringify(t.checklist):''):safe(t[k]??'')))})
}
export function exportCSV(rows){download('Tradeframe.csv',csvText(rows),'text/csv;charset=utf-8')}
export function parseCSV(text){
  const results=Papa.parse(text.trim(),{header:true,skipEmptyLines:'greedy',transformHeader:h=>h.trim().toLowerCase()})
  if(!results.data.length||results.errors.length||!['date','symbol','side','pnl'].every(k=>results.meta.fields.includes(k)))throw Error('Use a CSV with date, symbol, side and pnl columns. Check each row has the same number of fields.')
  const now=Date.now()
  return results.data.map((row,index)=>{
    const t=Object.fromEntries(columns.map(k=>[k,((k==='riskUsd'?row.risk_usd??row.riskusd:row[k])||'').replace(/^'(?=[=+@\t\r-])/,'')]))
    t.id=id();t.created=now-index;t.symbol=t.symbol.trim().toUpperCase()
    t.side=({long:'Long',short:'Short',buy:'Long',sell:'Short'})[t.side.toLowerCase().trim()]
    t.session=t.session.trim()||'Other'
    t.pnl=t.pnl.trim()===''?'':Number(t.pnl)
    try{t.checklist=t.checklist?JSON.parse(t.checklist):null}
    catch{throw Error('Invalid checklist in row '+(index+2)+'.')}
    if(!validTrade(t)||['entry','exit','sl','tp','qty'].some(k=>t[k]&&(!Number.isFinite(+t[k])||+t[k]<=0)))throw Error('Check the date, direction, prices, initial risk, checklist and P&L in row '+(index+2)+'.')
    return t
  })
}
