import React from 'react'
import {ChevronDown} from 'lucide-react'
import {positions,movements,emaBias,entryBias,triggerBias,reactions} from './entry.js'
import {biasFor,gaps} from './market.js'
import {Options,BiasBadge} from './MarketContext'

function Observation({label,title,options,field,answers,onChange}){
  function select(value){
    const next={...answers}
    if(value)next[field]=value
    else delete next[field]
    onChange(next)
  }
  return <div className="gapRow">
    <span>{title}</span>
    <Options label={label} options={options} value={answers[field]} change={select}/>
  </div>
}

export function EntryEMA({template,change}){
  const {ema,market,trigger}=template
  const context=market&&biasFor(market).label
  const signal=emaBias(ema)
  const observed=triggerBias(trigger)
  const result=entryBias(ema,context,trigger)
  const changeTrigger=trigger=>change({trigger})
  const changeEMA=ema=>change({ema})
  return <div className="market emaEntry">
    {trigger&&<>
      <div className="triggerHeading">
        <div className="originTitle">Lower-timeframe trigger</div>
        <BiasBadge label={observed.label}/>
      </div>
      <small>Use the FVG alone or include price reactions at either EMA. Tap again to clear.</small>
      <Observation label="Lower-timeframe FVG" title="FVG" options={gaps}
        field="fvg" answers={trigger} onChange={changeTrigger}/>
      <Observation label="8 EMA price reaction" title="8 EMA" options={reactions}
        field="ema8" answers={trigger} onChange={changeTrigger}/>
      <Observation label="21 EMA price reaction" title="21 EMA" options={reactions}
        field="ema21" answers={trigger} onChange={changeTrigger}/>
      <div className="triggerDivider"/>
    </>}
    <div className="originTitle">65 EMA on the entry timeframe</div>
    <small>Compare price with the 65-period exponential moving average.</small>
    <Observation label="Price relative to the 65 EMA" title="Price position" options={positions}
      field="position" answers={ema} onChange={changeEMA}/>
    <Observation label="Movement relative to the 65 EMA" title="Movement" options={movements}
      field="movement" answers={ema} onChange={changeEMA}/>
    <div className={'biasResult '+result.label} aria-live="polite" aria-atomic="true">
      <div><b>Entry bias</b><BiasBadge label={result.label}/></div>
      <p>{result.reason}</p>
      {market&&<div className="emaCompare">
        <span>Market context <BiasBadge label={context}/></span>
        <span>65 EMA <BiasBadge label={signal.label}/></span>
      </div>}
    </div>
    <details className="biasRules"><summary>How entry bias works<ChevronDown/></summary>
      {trigger&&<>
        <p>A bullish lower-timeframe FVG or support at the 8 or 21 EMA gives a <b className="gain">Buy</b> trigger. A bearish FVG or resistance gives a <b className="loss">Sell</b> trigger.</p>
        <p>The three choices count as one check. Leave unused rows blank. If you leave all three blank, the 65 EMA and any Market context checks determine the bias. Conflicting signals or a recorded absence of a trigger give a neutral result.</p>
      </>}
      <p><b>Away</b> means the gap between price and the 65 EMA is growing. Above and moving away gives a <b className="gain">Buy</b> bias. Below and moving away gives a <b className="loss">Sell</b> bias.</p>
      <p><b>Toward</b> means the gap is shrinking. A possible pullback, a touch of the 65 EMA or unclear movement gives a neutral reading.</p>
      {market&&<p>Market context and the 65 EMA must agree. Your Long or Short selection stays manual.</p>}
    </details>
  </div>
}
