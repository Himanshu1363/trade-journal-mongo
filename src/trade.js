import {validRisk} from './risk.js'
// A trade has exactly one recorded net amount. Blank means open, zero means flat.
export function resultFor(pnl){
  if(pnl==null||pnl==='')return 'Open'
  return Number(pnl)<0?'Loss':Number(pnl)>0?'Win':'Break-even'
}

export const outcomes=['Open','Win','Loss','Break-even']

export function chooseResult(pnl,result){
  if(result==='Open')return {pnl:'',exit:''}
  if(result==='Break-even')return {pnl:'0'}
  const size=Math.abs(Number(pnl))
  return {pnl:size>0&&Number.isFinite(size)?String(result==='Loss'?-size:size):''}
}

export function editAmount(value,selection){
  // A loss can be entered as a positive magnitude after clicking Loss.
  const text=value.trim().replace(/^−/,'-')
  if(selection==='Loss'&&/^(?:\d|\.)/.test(text))return '-'+text
  return text
}

export function tradeError(t,selection){
  if(!validRisk(t.riskUsd))return 'Enter a positive initial risk in USD with up to two decimal places.'
  if(!t.symbol.trim())return 'Enter an instrument.'
  const empty=t.pnl===''||t.pnl==null
  if(empty&&['Win','Loss'].includes(selection))return 'Enter the net P&L for this '+selection.toLowerCase()+'.'
  if(empty&&t.exit)return 'Enter net P&L to finish this trade, or select Open to clear the exit.'
  if(!empty){
    const amount=Number(t.pnl)
    if(!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(String(t.pnl))||!Number.isFinite(amount))return 'Enter a valid P&L amount in USD.'
    if(typeof t.pnl==='string'&&/\.\d{3}/.test(t.pnl))return 'Use at most two decimal places for net P&L.'
    if(amount===0&&['Win','Loss'].includes(selection))return 'Enter a nonzero amount or select Break-even.'
  }
  return ''
}

export function savedTrade(t){
  return {...t,symbol:t.symbol.trim().toUpperCase(),strategy:t.strategy?.trim()||'',pnl:t.pnl===''||t.pnl==null?'':Number(t.pnl)}
}

