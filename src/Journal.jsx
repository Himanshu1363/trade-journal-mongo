import React,{useState} from 'react'
import {BookOpen,Plus,Download,Upload,Search,Pencil,Paperclip,Eye,Trash2,CalendarDays} from 'lucide-react'
import {biasFor} from './market.js'
import {BiasBadge} from './MarketContext'
import {Select,Modal} from './ui'
import {sortTrades,progress,ratio,closed,cash,shade,dateString} from './model'
import {riskReward,rText} from './risk.js'
import {resultFor} from './trade.js'
import {parseCSV,exportCSV} from './csv'
import {backup} from './cloud.js'
import {tradeMonths,monthLabel,monthlyPlan} from './monthly.js'

export function Trades({rows,log,review,remove,deleteDisabled=false,empty,compact=false}){
  if(!rows.length)return <div className="empty"><BookOpen/><h3>{empty||'No trades yet'}</h3>{!empty&&<p>Log a trade to see it here.</p>}</div>
  return <div className="tableWrap reviewTable"><table className={compact?'compactTrades':'tradeTable'}>
    <thead><tr>
      <th>Instrument</th><th>Direction</th>
      {!compact&&<th>Entry / Exit</th>}
      <th>Result</th><th className="right">Net P&L</th>
      <th>Actual R</th>
      {!compact&&<><th>Planned R:R</th><th>Strategy</th></>}
      <th>Checklist</th><th aria-label="Actions">Actions</th>
    </tr></thead>
    <tbody>{sortTrades(rows).map(t=>{
      const result=resultFor(t.pnl),{actual,netR}=riskReward(t)
      const action=closed(t)?'Edit':'Finish'
      return <tr key={t.id} onClick={()=>review(t)}>
        <td className="trSymbol"><strong>{t.symbol}</strong>{(t.before||t.after)&&<Paperclip size={14}/>}<small>{dateString(t.date)}</small></td>
        <td className="trSide"><span className={t.side==='Long'?'gain':'loss'}>{t.side}</span>{!compact&&<small>{t.session}</small>}</td>
        {!compact&&<td className="trPrices">{t.entry||'—'}<small>{t.exit||'—'}</small></td>}
        <td className="trResult"><span className="resultFlag" data-result={result}>{result}</span></td>
        <td className={'right trNet '+shade(t.pnl)}>{closed(t)?cash(t.pnl):'—'}</td>
        <td className={'trActual '+shade(actual)}>{rText(actual)}{actual!==null&&<small>{netR===null?'Price':'Net'}</small>}</td>
        {!compact&&<><td className="trPlan">{ratio(t)||'—'}</td><td className="trStrategy" title={t.strategy||''}>{t.strategy||'—'}</td></>}
        <td className="trCheck">{t.checklist?progress(t.checklist).percent+'%':'—'}{t.checklist?.market&&biasFor(t.checklist.market).label!=='Pending'&&<BiasBadge label={biasFor(t.checklist.market).label}/>}</td>
        <td className="trActions"><div>
          <button className="textBtn" aria-label={'Review '+t.symbol+' trade'} onClick={e=>{e.stopPropagation();review(t)}}><Eye/>Review</button>
          <button className={closed(t)?'icon':'finishBtn'} onClick={e=>{e.stopPropagation();log(t)}} aria-label={action+' '+t.symbol+' trade'} title={action+' trade'}>{closed(t)?<Pencil/>:'Finish'}</button>
          {remove&&<button className="deleteTradeBtn" disabled={deleteDisabled} onClick={e=>{e.stopPropagation();remove(t)}} aria-label={'Delete '+t.symbol+' trade on '+t.date} title="Delete trade"><Trash2/>Delete</button>}
        </div></td>
      </tr>
    })}</tbody>
  </table></div>
}

function ImportDialog({close,save}){
  const [rows,set]=useState([]),[error,err]=useState('')
  async function load(e){
    const file=e.target.files[0]
    if(!file)return
    try{set(parseCSV(await file.text()));err('')}catch(ex){err(ex.message);set([])}
  }
  return <Modal title="Import trades" close={close}>
    <div className="modalBody stack">
      <p>Use the columns <b>date</b> (YYYY-MM-DD), <b>symbol</b>, <b>side</b> (Long or Short) and <b>pnl</b> (signed USD amount, blank for open trades).</p>
      <button className="textBtn" onClick={()=>exportCSV([])}><Download/>Download CSV template</button>
      <input type="file" accept=".csv,text/csv" onChange={load} aria-label="Choose CSV"/>
      {error&&<p className="loss">{error}</p>}
      {!!rows.length&&<p>{rows.length} trades will be added. Importing a file twice creates duplicate entries.</p>}
      <small>CSV exports include trade plans, reviews and checklists. Use the backup in journal settings to keep screenshots too.</small>
    </div>
    <footer><button onClick={close}>Cancel</button><button className="primary" disabled={!rows.length} onClick={()=>save(rows)}>Import trades</button></footer>
  </Modal>
}
function DeleteMonthDialog({data,sync,removeMonth,close,toast}){
  const [month,choose]=useState(''),[includeOpen,include]=useState(false)
  const [busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[error,setError]=useState('')
  const months=tradeMonths(data.trades)
  const plan=monthlyPlan(data.trades,month,includeOpen)
  const blocked=sync.status!=='ready'||sync.dirty||busy
  async function downloadBackup(){
    setBusy(true);setError('');setNotice('')
    try{
      await backup(data)
      setNotice('Backup download requested. Check your Downloads folder before deleting.')
    }catch{
      setError('Could not prepare the full backup. Reconnect and try again before deleting.')
    }finally{setBusy(false)}
  }
  function remove(){
    if(blocked||!plan.selected.length)return
    const count=removeMonth(data,month,includeOpen)
    if(!count){setError('The journal changed or is still syncing. Close this dialog, wait for Saved to cloud and try again.');return}
    close()
    toast(count+' trade'+(count===1?'':'s')+' removed from '+monthLabel(month)+'. Saving…')
  }
  return <Modal title="Delete trades by month" close={close}>
    <div className="modalBody stack">
      <label className="field"><span>Choose month</span>
        <Select label="Month to delete" icon={<CalendarDays/>} options={[{value:'',label:'Select a month…'},...months.map(value=>({value,label:monthLabel(value)}))]} value={month} onChange={v=>{choose(v);include(false);setError('')}}/>
      </label>
      {month&&<>
        {plan.open>0&&<label className="snapshotRow"><input type="checkbox" checked={includeOpen} onChange={e=>include(e.target.checked)}/>Include {plan.open} open trade{plan.open===1?'':'s'} in this month</label>}
        <div className="stack tight" role="status">
          <b>{plan.selected.length} of {plan.count} trades will be removed from {monthLabel(month)}.</b>
          <p>Net P&amp;L of selected closed trades: <strong className={shade(plan.pnl)}>{cash(plan.pnl)}</strong></p>
          {!!plan.open&&!includeOpen&&<small>{plan.open} open trade{plan.open===1?' will':'s will'} remain in your journal.</small>}
        </div>
      </>}
      <p className="amber">Deleting removes the selected trades from your journal and analytics on every device. Earlier saves and their screenshots may remain in storage.</p>
      <div className="stack tight">
        <button onClick={downloadBackup} disabled={busy||sync.status!=='ready'||sync.dirty}><Download/>{busy?'Preparing backup…':'Download full JSON backup first'}</button>
        <small>The backup includes your screenshots, review notes and checklists.</small>
        {notice&&<p className="gain" role="status">{notice}</p>}
        {error&&<p className="loss" role="alert">{error}</p>}
        {sync.status!=='ready'&&<p role="status">Wait for the cloud save before deleting.</p>}
      </div>
    </div>
    <footer><button onClick={close}>Cancel</button><button className="danger" onClick={remove} disabled={blocked||!plan.selected.length}><Trash2/>Delete {plan.selected.length||''} trade{plan.selected.length===1?'':'s'}</button></footer>
  </Modal>
}

export default function Journal({data,update,log,review,toast,sync,removeMonth,remove}){
  const [q,search]=useState(''),[filter,select]=useState('All trades'),[modal,set]=useState(false),[deleting,setDeleting]=useState(false)
  const rows=data.trades.filter(t=>(filter==='All trades'||(filter==='Open'?!closed(t):filter==='Closed'?closed(t):filter==='Wins'?t.pnl>0:filter==='Losses'?t.pnl<0:resultFor(t.pnl)==='Break-even'))&&[t.date,t.symbol,t.strategy,t.session,t.notes,t.review,t.lesson,t.side,t.entry,t.exit,resultFor(t.pnl)].join(' ').toLowerCase().includes(q.trim().toLowerCase()))
  return <>
    <div className="pageHead"><h1>Trade Journal</h1><div className="actions"><button onClick={()=>set(true)}><Upload/>Import</button><button onClick={()=>exportCSV(rows)} disabled={!rows.length} title="Export filtered trades"><Download/>Export</button><button className="primary" onClick={()=>log()}><Plus/>Log trade</button></div></div>
    <section className="panel">
      <div className="journalDeleteBar"><button className="deleteMonthBtn" onClick={()=>setDeleting(true)} disabled={!data.trades.length||sync.status!=='ready'||sync.dirty}><CalendarDays/><Trash2/>Delete trades by month</button>
        {data.trades.length>0&&<small>Use Delete beside a trade to remove it individually.</small>}
      </div>
      <div className="toolbar"><label className="search"><Search/><input type="search" aria-label="Search trades" placeholder="Search trades…" value={q} onChange={e=>search(e.target.value)}/></label>
        <Select label="Filter trades" options={['All trades','Open','Closed','Wins','Losses','Break-even']} value={filter} onChange={select}/></div>
      {data.trades.length?<Trades rows={rows} log={log} review={review} remove={remove} deleteDisabled={sync.status!=='ready'||sync.dirty} empty="No matching trades"/>:<div className="empty journalEmpty">
        <BookOpen/><h3>Record your first trade</h3>
        <p>Save your entry, plan and chart now. Add the exit, net P&L and review when you finish.</p>
        <button className="primary" onClick={()=>log()}><Plus/>Add trade details</button>
      </div>}
    </section>
    {deleting&&<DeleteMonthDialog data={data} sync={sync} removeMonth={removeMonth} close={()=>setDeleting(false)} toast={toast}/>}
    {modal&&<ImportDialog close={()=>set(false)} save={rows=>{update({trades:[...rows,...data.trades]});set(false);toast(rows.length+' trades imported')}}/>}
  </>
}
