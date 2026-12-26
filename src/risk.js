const positive=v=>Number.isFinite(Number(v))&&Number(v)>0
const fraction=(gain,risk)=>Number.isFinite(gain/risk)?gain/risk:null

// Signed movement for a long or short, measured against the original stop.
// Cash risk is explicit. Quantity alone cannot establish a contract's value.
export function riskReward(t){
  const sign=t.side==='Short'?-1:1
  const risk=positive(t.entry)&&positive(t.sl)?sign*(t.entry-t.sl):null
  const target=positive(t.entry)&&positive(t.tp)?sign*(t.tp-t.entry):null
  const planned=risk>0&&target>0?fraction(target,risk):null
  const closed=t.pnl!=null&&String(t.pnl).trim()!==''&&Number.isFinite(Number(t.pnl))
  const priceR=closed&&risk>0&&positive(t.exit)?fraction(sign*(t.exit-t.entry),risk):null
  const netR=closed&&positive(t.riskUsd)?fraction(Number(t.pnl),Number(t.riskUsd)):null
  return {planned,priceR,netR,actual:netR??priceR,invalidStop:risk!==null&&risk<=0,invalidTarget:target!==null&&target<=0}
}
export function rText(r){
  if(!Number.isFinite(r))return '—'
  const n=Number(r.toFixed(2))
  return (n>0?'+':n<0?'−':'')+Math.abs(n).toFixed(2)+'R'
}
export const validRisk=v=>v==null||v===''||(['number','string'].includes(typeof v)&&positive(v)&&Number(v)>=0.01&&/^\d*\.?\d{0,2}$/.test(String(v)))

