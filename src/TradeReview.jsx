import React,{useState} from 'react'
import {Pencil,Maximize2,ClipboardCheck,ChevronDown,Check,Minus,Lightbulb,ImagePlus,CalendarDays,Clock3,NotebookPen,ZoomIn,ZoomOut,Trash2} from 'lucide-react'
import {dateString,progress,ratio,closed,cash,shade} from './model.js'
import {riskReward,rText} from './risk.js'
import {resultFor} from './trade.js'
import {signals,reviewPoints} from './review.js'
import {gaps,levels,swings,middle} from './market.js'
import {positions,movements,reactions} from './entry.js'
import {BiasBadge} from './MarketContext'
import {Modal} from './ui'

function Details({items}){
  return <dl className="reviewFacts">{items.map(([key,value])=><div key={key}><dt>{key}</dt><dd>{value||'—'}</dd></div>)}</dl>
}

function Performance({t}){
  const {actual,netR,priceR,planned}=riskReward(t)
  const done=closed(t)
  const reason=!done?'Available at close':netR!==null?'Net P&L ÷ initial risk':priceR!==null?'From prices, before costs':'Add risk or prices'
  const metric=(name,value,label,color)=><div><dt>{name}</dt><dd className={color}>{value}</dd><small>{label}</small></div>
  return <section className="outcomeReview" aria-label="Trade performance">
    <dl className="reviewNumbers">
      {metric('Net P&L',done?cash(t.pnl):'—',done?'USD after fees':'Trade open',shade(t.pnl))}
      {metric('Planned R:R',ratio(t)||'—',planned!==null?'Risk to target':'Needs entry, stop & target','plannedValue')}
      {metric('Actual R',rText(actual),reason,shade(actual))}
    </dl>
    <Details items={[[ 'Entry',t.entry],['Original stop',t.sl],['Target',t.tp],['Exit',t.exit],['Qty / lots',t.qty],['Initial risk',t.riskUsd?cash(Number(t.riskUsd),false):'']]}/>
    <details className="riskHelp">
      <summary>How R is calculated<ChevronDown/></summary>
      <p>1R is your initial risk. Planned reward uses the distance from entry to target divided by the distance from entry to the original stop.</p>
      {netR!==null?<p><b>Net result</b> · {cash(t.pnl)} ÷ {cash(Number(t.riskUsd),false)} = {rText(netR)}. This includes any fees in your net P&L.</p>:<p>Add the amount at risk when you entered in <b>Initial risk (USD)</b> to calculate the result from net P&L.</p>}
      {priceR!==null?<p><b>Price result</b> · ({t.side==='Long'?t.exit+' − '+t.entry:t.entry+' − '+t.exit}) ÷ |{t.entry} − {t.sl}| = {rText(priceR)}. This uses the recorded prices only. Fees and partial exits can change the net result.</p>:<p>For a price-based result, record entry, original stop and exit, then close the trade with its P&L.</p>}
    </details>
  </section>
}

function SavedChecklist({c}){
  const {count,n,percent}=progress(c)
  const {market,entry,trigger}=signals(c)
  const m=c.market||{},e=c.ema||{},z=c.trigger||{}
  return <details className="savedChecks">
    <summary><ClipboardCheck/><span>{c.name} · {count}/{n} checks ({percent}%)</span><ChevronDown/></summary>
    <div className="checkHistory">
      {market&&<><div className="reviewBias">Market <BiasBadge label={market.label}/></div>
        <Details items={[[ '4H FVG',gaps[m.h4]],['1H FVG',gaps[m.h1]],['Price location',levels[m.level]],['Structure',swings[m.structure]],['Mid-range',middle[m.middle]]]}/></>}
      {(entry||trigger)&&<><div className="reviewBias">{entry&&<>Entry <BiasBadge label={entry.label}/></>}{trigger&&<>Trigger <BiasBadge label={trigger.label}/></>}</div>
        <Details items={[[ '65 EMA',positions[e.position]],['Movement',movements[e.movement]],['Lower TF FVG',gaps[z.fvg]],['8 EMA',reactions[z.ema8]],['21 EMA',reactions[z.ema21]]]}/></>}
      {c.groups.map(group=><div key={group.id} className="checkRecord"><h4>{group.name}</h4>
        {group.items.map(item=><div key={item.id}>{c.done.includes(item.id)?<Check className="gain" aria-label="Checked"/>:<Minus aria-label="Unmarked"/>}<span>{item.label}{item.required&&<small> · Required</small>}</span></div>)}
      </div>)}
    </div>
  </details>
}

function TradeImage({src,title,edit}){
  const [large,open]=useState(false),[zoom,scale]=useState(false),[broken,fail]=useState(false)
  return <>
    {src&&!broken?<button type="button" className="savedChart" aria-label={'Enlarge '+title.toLowerCase()+' screenshot'} onClick={()=>{scale(false);open(true)}}>
      <img src={src} alt={title+' screenshot'} onError={()=>fail(true)}/><span><Maximize2/></span>
    </button>:broken?<button className="chartMissing" onClick={()=>fail(false)}>Screenshot unavailable · Retry</button>:<button type="button" className="chartMissing" onClick={edit}><ImagePlus/>Add screenshot</button>}
    {large&&<Modal title={title+' screenshot'} className="imageReview" close={()=>open(false)}>
      <div className="chartViewport"><button className={zoom?'zoomed':''} aria-label={zoom?'Fit screenshot to window':'Magnify screenshot'} onClick={()=>scale(!zoom)}><img src={src} alt={title+' chart'}/></button></div>
      <footer><button onClick={()=>scale(!zoom)}>{zoom?<><ZoomOut/>Fit chart</>:<><ZoomIn/>Zoom in</>}</button><button onClick={()=>open(false)}>Done</button></footer>
    </Modal>}
  </>
}

export default function TradeReview({trade:t,close,edit,remove,deleteDisabled}){
  const points=reviewPoints(t)
  const result=resultFor(t.pnl)
  const charts=(phase,title,note)=><section className="reviewPhase">
    <h3>{title}</h3>
    <TradeImage src={t[phase]} title={title} edit={edit}/>
    <p className="savedText">{note||<small>{phase==='before'?'No plan recorded.':'No review recorded.'}</small>}</p>
  </section>
  return <Modal className="tradeReview" title={t.symbol+' · Trade review'} close={close}>
    <div className="modalBody reviewBody">
      <div className="tradeMeta">
        <strong className={t.side==='Long'?'gain':'loss'}>{t.side}</strong>
        <span className="resultFlag" data-result={result}>{result}</span>
        <span><CalendarDays/>{dateString(t.date)}</span><span><Clock3/>{t.session}</span>
        {t.strategy&&<span className="reviewStrategy">{t.strategy}</span>}
      </div>
      <Performance t={t}/>
      <div className="reviewCharts">{charts('before','Before trade',t.notes)}{charts('after','After trade',t.review)}</div>
      <section className="improvements">
        <h3><Lightbulb/>What could improve?</h3>
        <small>Based on your journal entries and checklist. Screenshots are for your own review.</small>
        {points.map(({heading,detail})=><div className="reviewPoint" key={heading}><h4>{heading}</h4><p>{detail}</p></div>)}
      </section>
      <section className="nextLesson"><h3><NotebookPen/>Lesson for next time</h3>
        {t.lesson?<p className="savedText">{t.lesson}</p>:<button onClick={edit} className="textBtn"><Pencil/>Add your lesson</button>}
      </section>
      {t.checklist&&<SavedChecklist c={t.checklist}/>}
    </div>
    <footer>{remove&&<button className="deleteTradeBtn" title="Delete trade" aria-label="Delete trade" disabled={deleteDisabled} onClick={remove}><Trash2/>Delete trade</button>}<button onClick={close}>Close review</button><button className="primary" onClick={edit}><Pencil/>{closed(t)?'Edit trade':'Finish trade'}</button></footer>
  </Modal>
}
