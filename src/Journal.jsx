import React,{useState} from 'react'
import {BookOpen,Plus,Download,Upload,Search,Pencil,Paperclip,Eye} from 'lucide-react'
import {biasFor} from './market.js'
import {BiasBadge} from './MarketContext'
import {Select,Modal} from './ui'
import {sortTrades,progress,ratio,closed,cash,shade,dateString} from './model'
import {riskReward,rText} from './risk.js'
import {resultFor} from './trade.js'
import {parseCSV,exportCSV} from './csv'

export function Trades({rows,log,review,empty,compact=false}){
  if(!rows.length)return <div className="empty"><BookOpen/><h3>{empty||'No trades yet'}</h3>{!empty&&<p>Log a trade to see it here.</p>}</div>
  return <div className="tableWrap reviewTable"><table className={compact?'compactTrades':'tradeTable'}>
    <thead><tr>
      <th>Instrument</th><th>Direction</th>
      {!compact&&<th>Entry / Exit</th>}
      <th>Result</th><th className="right">Net P&L</th>
      <th>Actual R</th>
      {!compact&&<><th>Planned R:R</th><th>Strategy</th></>}
      <th>Checklist</th><th aria-label="Actions"/>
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
export default function Journal({data,update,log,review,toast}){
  const [q,search]=useState(''),[filter,select]=useState('All trades'),[modal,set]=useState(false)
  const rows=data.trades.filter(t=>(filter==='All trades'||(filter==='Open'?!closed(t):filter==='Closed'?closed(t):filter==='Wins'?t.pnl>0:filter==='Losses'?t.pnl<0:resultFor(t.pnl)==='Break-even'))&&[t.date,t.symbol,t.strategy,t.session,t.notes,t.review,t.lesson,t.side,t.entry,t.exit,resultFor(t.pnl)].join(' ').toLowerCase().includes(q.trim().toLowerCase()))
  return <>
    <div className="pageHead"><h1>Trade Journal</h1><div className="actions"><button onClick={()=>set(true)}><Upload/>Import</button><button onClick={()=>exportCSV(rows)} disabled={!rows.length} title="Export filtered trades"><Download/>Export</button><button className="primary" onClick={()=>log()}><Plus/>Log trade</button></div></div>
    <section className="panel">
      <div className="toolbar"><label className="search"><Search/><input type="search" aria-label="Search trades" placeholder="Search trades…" value={q} onChange={e=>search(e.target.value)}/></label>
        <Select label="Filter trades" options={['All trades','Open','Closed','Wins','Losses','Break-even']} value={filter} onChange={select}/></div>
      {data.trades.length?<Trades rows={rows} log={log} review={review} empty="No matching trades"/>:<div className="empty journalEmpty">
        <BookOpen/><h3>Record your first trade</h3>
        <p>Save your entry, plan and chart now. Add the exit, net P&L and review when you finish.</p>
        <button className="primary" onClick={()=>log()}><Plus/>Add trade details</button>
      </div>}
    </section>
    {modal&&<ImportDialog close={()=>set(false)} save={rows=>{update({trades:[...rows,...data.trades]});set(false);toast(rows.length+' trades imported')}}/>}
  </>
}
