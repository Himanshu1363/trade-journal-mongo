import React from 'react'
import {ChevronDown,TrendingUp,TrendingDown,Minus,Compass} from 'lucide-react'
import {biasFor,gaps,levels,middle,swings} from './market.js'

export function Options({label,options,value,change}){
  return <div className="marketOptions" role="group" aria-label={label}>
    {Object.entries(options).map(([key,name])=>
      <button key={key} type="button" className={'choice '+key} aria-pressed={key===value}
        onClick={()=>change(key===value?'':key)}>{name}</button>
    )}
  </div>
}
function Picker({label,options,value,change,placeholder}){
  return <label className="field marketPicker">{label}
    <span className="select">
      <select value={value||''} onChange={e=>change(e.target.value)} className={!value?'unset':''}>
        <option value="">{placeholder}</option>
        {Object.entries(options).map(([key,text])=><option value={key} key={key}>{text}</option>)}
      </select>
      <ChevronDown className="end"/>
    </span>
  </label>
}
const symbols={Buy:TrendingUp,Sell:TrendingDown,Neutral:Minus,Pending:Compass}
export function BiasBadge({label}){
  const Icon=symbols[label]
  return <span className={'biasBadge '+label}><Icon/>{label}{label==='Buy'||label==='Sell'?' bias':''}</span>
}
export function MarketContext({market,change}){
  const {label,reason}=biasFor(market)
  const control=key=>({
    value:market[key],
    change:value=>{
      const next={...market}
      if(value)next[key]=value
      else delete next[key]
      change(next)
    }
  })
  return <div className="market">
    <div className="originTitle">Which fair value gap did price move from?</div>
    <small>Choose one or both timeframes. Tap again to clear.</small>
    {['4H','1H'].map((tf,i)=><div className="gapRow" key={tf}>
      <span>{tf} FVG</span><Options label={tf+' FVG'} options={gaps} {...control(i?'h1':'h4')}/>
    </div>)}
    <div className="marketGrid">
      <Picker label="Price location" options={levels} placeholder="Select nearby level" {...control('level')}/>
      <Picker label="Lower timeframe structure" options={swings} placeholder="Select latest swing" {...control('structure')}/>
    </div>
    <div className="middleRow"><span>Is price in the middle of the range?</span>
      <Options label="Middle of the range" options={middle} {...control('middle')}/>
    </div>
    <div className={'biasResult '+label} aria-live="polite" aria-atomic="true">
      <div><b>Market bias</b><BiasBadge label={label}/></div>
      <p>{reason}</p>
    </div>
    <details className="biasRules"><summary>How the bias works<ChevronDown/></summary>
      <p><b className="gain">Buy</b> requires a bullish 4H or 1H FVG, a nearby low or demand zone, and a higher high or higher low.</p>
      <p><b className="loss">Sell</b> requires a bearish 4H or 1H FVG, a nearby high or supply zone, and a lower high or lower low.</p>
      <p>Both require price outside the middle of the range. Opposing FVGs, unclear structure or a conflicting level give a neutral result. A timeframe with no FVG contributes no direction.</p>
      <p>This checklist uses your observations. It has no live price feed and leaves the trade direction up to you.</p>
    </details>
  </div>
}
