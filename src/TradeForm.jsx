import {riskReward,rText} from './risk.js'
import React,{useRef,useState} from 'react'
import {Check,Trash2,ClipboardPen,Flag,ImagePlus,ClipboardPaste,X} from 'lucide-react'
import {entryBias,triggerBias} from './entry.js'
import {biasFor} from './market.js'
import {BiasBadge} from './MarketContext'
import {SetupFields,Select,Modal,Snapshot} from './ui'
import {id,progress,ratio,closed,cash,shade} from './model.js'
import {chooseResult,editAmount,outcomes,resultFor,savedTrade,tradeError} from './trade.js'

import {pastedFile,pasteTarget,readClipboardImage,readScreenshot} from './screenshots.js'

function Photo({phase,value,change,attach,reading,error}){
  const [large,zoom]=useState(false)
  const el=useRef()
  const label=phase+' screenshot'
  const shortcut=/Mac|iPhone|iPad/.test(navigator.platform)?'⌘ V':'Ctrl V'
  function pick(e){
    const file=e.target.files[0]
    e.target.value=''
    if(file)attach(phase,file)
  }
  return <div className="field tradePhoto" aria-busy={reading}>
    <input ref={el} type="file" hidden aria-label={label} accept="image/png,image/jpeg,image/webp" onChange={pick}/>
    {value&&<div className="photo">
      <button type="button" aria-label={'View '+label} onClick={()=>zoom(true)}><img alt={label} src={value}/></button>
      <button type="button" className="icon remove" disabled={reading} aria-label={'Remove '+label} onClick={()=>change('')}><X/></button>
    </div>}
    <div className="photoActions">
      <button type="button" className="upload" aria-label={(value?'Replace ':'Add ')+label} disabled={reading} onClick={()=>el.current.click()}><ImagePlus/>{value?'Replace image':'Add screenshot'}</button>
      <button type="button" className="pastePhoto" aria-label={'Paste '+label} title={'Paste '+label+' from clipboard'} disabled={reading} onClick={()=>attach(phase)}><ClipboardPaste/>Paste <kbd>{shortcut}</kbd></button>
    </div>
    {reading&&<small role="status">Reading screenshot…</small>}
    {error&&<small className="loss" role="alert">{error}</small>}
    {large&&<Modal title={label} close={()=>zoom(false)} wide><img className="fullPhoto" alt={label} src={value}/></Modal>}
  </div>
}

function Attachment({t,patch,data,fromChecklist}){
  const checklist=t.checklist
  if(!checklist)return <div className="field"><span>Attach checklist</span>
    <Select label="Attach checklist" value="" options={[{value:'',label:'No checklist'},...data.templates.map(x=>({value:x.id,label:x.name}))]} onChange={v=>{
      const next=data.templates.find(x=>x.id===v)
      patch({checklist:next,strategy:t.strategy||next?.name||''})
    }}/></div>
  const {missing}=progress(checklist)
  const market=checklist.market&&biasFor(checklist.market).label
  return <div className="stack tight tradeAttachment">
    <div className="biasPair">
      {market&&<div className="attachedBias"><span>Market bias</span><BiasBadge label={market}/></div>}
      {checklist.ema&&<div className="attachedBias"><span>Entry bias</span><BiasBadge label={entryBias(checklist.ema,market,checklist.trigger).label}/></div>}
    </div>
    {checklist.trigger&&Object.keys(checklist.trigger).length>0&&<small>{triggerBias(checklist.trigger).reason}</small>}
    <Snapshot template={checklist} change={next=>patch({checklist:next})}/>
    {missing>0&&<small className="amber">{missing} required {missing===1?'condition is':'conditions are'} unchecked. Your journal will record this.</small>}
    {fromChecklist&&<small>Saving attaches this checklist and clears it for the next trade.</small>}
  </div>
}

export default function TradeForm({trade,fromChecklist,date,data,save,close,remove}){
  const [t,set]=useState(()=>{
    if(trade)return trade
    const checklist=fromChecklist?data.templates.find(x=>x.id===data.active):null
    return {...data.setup,id:id(),created:Date.now(),date,entry:'',exit:'',sl:'',tp:'',qty:'',pnl:'',notes:fromChecklist?data.setup.notes:'',review:'',checklist,strategy:checklist?.name||''}
  })
  const [error,err]=useState(''),[reading,setReading]=useState(''),[selection,select]=useState('')
  const [imageError,setImageError]=useState(null),[replacement,confirmImage]=useState(null)
  const pending=useRef(false)
  const patch=p=>{err('');set(prev=>({...prev,...p}))}
  function putImage(phase,src){
    setImageError(null)
    confirmImage(null)
    patch({[phase]:src})
  }
  async function attach(phase,file){
    if(pending.current||replacement)return
    pending.current=true
    setReading(phase||'both')
    setImageError(null)
    try{
      const src=await readScreenshot(file||await readClipboardImage(navigator.clipboard))
      if(!phase||t[phase])confirmImage({phase,src})
      else putImage(phase,src)
    }catch(e){
      if(phase)setImageError({phase,message:e.message})
      else err(e.message)
    }finally{
      pending.current=false
      setReading('')
    }
  }
  function paste(e){
    if(e.target.closest('dialog')!==e.currentTarget)return
    const file=pastedFile(e.clipboardData)
    if(!file)return
    e.preventDefault()
    const phase=e.target.closest('[data-phase]')?.dataset.phase
    attach(pasteTarget(t,phase),file)
  }
  const photo=phase=><Photo phase={phase} value={t[phase]} change={src=>putImage(phase,src)}
    attach={attach} reading={reading===phase||reading==='both'} error={imageError?.phase===phase?imageError.message:''}/>
  const input=(key,label,type='number',attributes={})=><label className="field"><span>{label}</span><input value={t[key]??''} type={type} {...(type==='number'?{step:'any',min:'0.00000001',placeholder:'—',inputMode:'decimal'}:{})} {...attributes} onChange={e=>patch({[key]:e.target.value})}/></label>
  const {actual,netR}=riskReward(t)
  const originalOpen=trade&&!closed(trade)
  const amount=Number(t.pnl),validAmount=closed(t)&&Number.isFinite(amount)
  const result=selection||(!validAmount&&t.exit?'':validAmount?resultFor(t.pnl):'Open')
  const finishing=!!t.exit||closed(t)||!!selection
  function choose(value){
    select(value==='Win'||value==='Loss'?value:'')
    patch(chooseResult(t.pnl,value))
  }
  function changeAmount(e){
    const value=editAmount(e.target.value,selection)
    if(value&&Number.isFinite(Number(value))&&Number(value)!==0)select('')
    patch({pnl:value})
  }
  function saveForm(e){
    e.preventDefault()
    const message=tradeError(t,selection)
    if(message)return err(message)
    if(!pending.current&&!replacement)save(savedTrade(t))
  }
  return <Modal wide className="tradeDialog" onPaste={paste} close={close} title={trade?(originalOpen?'Update open trade':'Edit trade'):'Trade details'}>
    <form onSubmit={saveForm}>
      <div className="modalBody stack">
        <div className="tradeBasics">
          {input('date','Trade date','date',{required:true,max:'9999-12-31'})}
          <SetupFields data={t} patch={patch} bias={t.checklist?.market&&biasFor(t.checklist.market).label}/>
          {input('strategy','Strategy','text',{placeholder:'e.g. Liquidity sweep',maxLength:100})}
          {input('qty','Quantity / lots')}
        </div>
        <div className="tradePhases">
          <section className="phase beforeTrade" data-phase="before" tabIndex={-1} aria-label="Before trade">
            <h3><ClipboardPen/>Before trade</h3>
            <div className="pricePair">
              {input('entry','Entry price')}
              <div className="field"><span>Planned R:R</span><div className="derived">{ratio(t)||'—'}</div></div>
            </div>
            <div className="pricePair">{input('sl','Original stop')}{input('tp','Take profit')}</div>
            {input('riskUsd','Initial risk (USD, optional)','number',{step:'.01',min:'.01',placeholder:'Amount at risk when you entered'})}
            <label className="field"><span>Trade plan</span><textarea rows={3} placeholder="What is the setup? What would invalidate it?" value={t.notes||''} onChange={e=>patch({notes:e.target.value})}/></label>
            {photo('before')}
          </section>
          <section className="phase afterTrade" data-phase="after" tabIndex={-1} aria-label="After trade">
            <h3><Flag/>After trade</h3>
            <div className="pricePair">
              {input('exit','Exit price')}
              <label className="field"><span>Net P&L (USD)</span><input className={validAmount?shade(amount):''} inputMode="decimal" value={t.pnl??''} placeholder="e.g. 50 or -25" onChange={changeAmount}/></label>
            </div>
            <div className="field">
              <span>Result</span>
              <div role="group" aria-label="Trade result" className="resultPick">
                {outcomes.map(value=><button type="button" key={value} data-result={value} aria-pressed={result===value} onClick={()=>choose(value)}>{value}</button>)}
              </div>
            </div>
            <div className="field"><span>Actual R {actual!==null&&(netR!==null?'· Net P&L ÷ initial risk':'· Based on prices')}</span><div className={'derived '+shade(actual)} aria-live="polite">{rText(actual)}</div></div>
            <label className="field"><span>Trade review</span><textarea rows={3} placeholder="Why did you exit? What would you repeat or change?" value={t.review||''} onChange={e=>patch({review:e.target.value})}/></label>
            {photo('after')}
          </section>
        </div>
        <label className="field">Lesson for next time<input type="text" placeholder="One thing to repeat or change" value={t.lesson??''} onChange={e=>patch({lesson:e.target.value})}/></label>
        <small className="tradeTip">Leave exit price and P&L blank for an open trade. To finish, enter net P&L after fees. Its sign sets the result automatically.</small>
        <Attachment t={t} patch={patch} data={data} fromChecklist={fromChecklist}/>
      </div>
      <footer className="tradeFooter">
        {error&&<div className="loss" role="alert">{error}</div>}
        {trade&&<button type="button" className="icon remove" aria-label="Delete trade" title="Delete trade" onClick={remove}><Trash2/></button>}
        <span className="saveTotal" aria-live="polite">{validAmount?<strong className={shade(amount)}>{cash(amount)}</strong>:finishing?'Enter net P&L':'Open trade'}</span>
        <button type="button" onClick={close}>Cancel</button>
        <button className="primary" disabled={!!reading||!!replacement}><Check/>{trade?(originalOpen&&finishing?'Finish trade':'Save changes'):finishing?'Save trade':'Save open trade'}</button>
      </footer>
    </form>
    {replacement&&<Modal title={replacement.phase?'Replace '+replacement.phase+' screenshot?':'Which screenshot should this replace?'} close={()=>confirmImage(null)} className="replacePhoto">
      <div className="modalBody"><img src={replacement.src} alt="New screenshot preview"/></div>
      <footer><button type="button" onClick={()=>confirmImage(null)}>Cancel</button>
        {(replacement.phase?[replacement.phase]:['before','after']).map(phase=><button type="button" className="primary" key={phase} onClick={()=>putImage(phase,replacement.src)}>{replacement.phase?'Replace':'Replace '+phase}</button>)}
      </footer>
    </Modal>}
  </Modal>
}
