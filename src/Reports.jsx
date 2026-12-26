import React,{useState} from 'react'
import {ChartNoAxesCombined,CalendarDays,TrendingUp,ChevronLeft,ChevronRight,Plus,Wallet,SlidersHorizontal,ChartColumn,Percent,Target,Scale} from 'lucide-react'
import {stats,sum,cash,closed,pct,shade,groupBy,period,today,dateString,progress} from './model'
import {Trades} from './Journal'
import {Select,Modal} from './ui'
function Metrics({items}){
  return <div className="metrics">{items.map(([name,v,c,Icon])=><div key={name} className="panel metric"><span>{name}{Icon&&<Icon/>}</span><strong className={c}>{v}</strong></div>)}</div>
}
function Curve({days,start}){
  const [hover,set]=useState(null)
  let amount=start
  const series=[{date:null,y:start},...days.map(d=>({date:d.date,y:amount+=d.pnl}))]
  const min=Math.min(...series.map(p=>p.y)),max=Math.max(...series.map(p=>p.y))
  const path=series.map((p,i)=>({x:1000*i/(days.length||1),y:max===min?105:188-(p.y-min)*164/(max-min)}))
  let line=path.map((p,i)=>(i?'L':'M')+p.x+' '+p.y).join(' ')
  const h=hover==null?days.length:Math.min(days.length,hover)
  return <section className="panel curve">
    <div className="panelHead"><TrendingUp/><h2>Equity curve</h2></div>
    {!days.length?<div className="empty"><ChartNoAxesCombined/><h3>No closed trades yet</h3><p>Enter a trade’s net P&L to plot your equity.</p></div>:<div className="curveBody">
      <small>{series[h].date?dateString(series[h].date):'Starting balance'}</small><h2>{cash(series[h].y,false)}</h2>
      <div className="plot" onPointerLeave={()=>set(null)} onPointerMove={e=>{let r=e.currentTarget.getBoundingClientRect();set(Math.max(0,Math.round((e.clientX-r.left)/r.width*days.length)))}}>
        <svg viewBox="0 0 1000 210" preserveAspectRatio="none" role="img" aria-label="Cumulative daily equity in US dollars">
          <defs><linearGradient id="glow" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#a686ff" stopOpacity=".34"/><stop offset="100%" stopColor="#9a7cff" stopOpacity=".01"/></linearGradient></defs>
          {[24,65,106,147,188].map(y=><path key={y} d={'M0 '+y+'H1000'} stroke="#33323e" strokeDasharray="6 8"/>)}
          <path d={line+' L1000 210 H0 Z'} fill="url(#glow)"/><path d={line} stroke="#ac8aff" strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" fill="none"/>
        </svg>
        <span className="point" style={{left:path[h].x/10+'%',top:path[h].y/2.1+'%'}}/>
      </div>
      <div className="plotFoot"><small>Start</small><small>{dateString(days.at(-1).date)}</small></div>
    </div>}
  </section>
}
function Calendar({data,log,review}){
  const [month,set]=useState(()=>{const d=new Date();return new Date(d.getFullYear(),d.getMonth(),1)}),[selected,pick]=useState('')
  const m=month.getMonth(),y=month.getFullYear(),length=new Date(y,m+1,0).getDate(),pad=(month.getDay()+6)%7
  const map=new Map(groupBy(data.trades,t=>t.date))
  const move=offset=>set(new Date(y,m+offset,1))
  return <section className="panel calendar">
    <div className="panelHead"><CalendarDays/><h2>Daily P&L</h2></div>
    <div className="month"><button className="icon" aria-label="Previous month" onClick={()=>move(-1)}><ChevronLeft/></button><b>{month.toLocaleDateString('en-US',{month:'long',year:'numeric'})}</b><button className="icon" aria-label="Next month" onClick={()=>move(1)}><ChevronRight/></button></div>
    <div className="days">{['Mo','Tu','We','Th','Fr','Sa','Su'].map(s=><small key={s}>{s}</small>)}{Array.from({length:pad},(_,i)=><div key={i}/>)}{Array.from({length},(_,i)=>{
      const date=today(new Date(y,m,i+1)),entries=(map.get(date)||[]).filter(closed),n=sum(entries)
      return <button key={date} title={dateString(date)+(entries.length?' · '+cash(n):'')} onClick={()=>pick(date)} className={shade(n)+(date===today()?' today':'')}>{i+1}{entries.length>0&&<small>{n.toLocaleString('en-US',{notation:'compact',maximumFractionDigits:1,signDisplay:'exceptZero'})}</small>}</button>
    })}</div>
    {selected&&<Modal wide close={()=>pick('')} title={dateString(selected)}><Trades compact review={t=>{pick('');review(t)}} rows={map.get(selected)||[]} log={t=>{pick('');log(t)}}/><footer><button className="primary" onClick={()=>{pick('');log(null,false,selected)}}><Plus/>Log trade</button></footer></Modal>}
  </section>
}
export function Dashboard({data,log,settings,review}){
  const s=stats(data.trades)
  return <>
    <div className="pageHead"><h1>Dashboard</h1><div className="actions"><button onClick={settings}><Wallet/>Starting balance</button><button className="primary" onClick={()=>log()}><Plus/>Log trade</button></div></div>
    <Metrics items={[[ 'Net P&L',cash(s.net),shade(s.net),TrendingUp],['Account balance',cash(s.net+data.starting,false),'',Wallet],['Win rate',pct(s.win),'',Target],['Profit factor',s.factor,'',Scale]]}/>
    <div className="reports"><Curve days={s.days} start={data.starting}/><Calendar data={data} log={log} review={review}/></div>
    <Metrics items={[['Total trades',data.trades.length],['Closed trades',s.n],['Best day / net P&L',pct(s.consistency)],['Checklist adherence',pct(s.adherence)]]}/>
    <div className="panel"><div className="panelHead"><h2>Recent trades</h2><a className="textBtn" href="#journal">View all</a></div>
    <Trades review={review} log={log} rows={data.trades.slice().sort((a,b)=>b.date.localeCompare(a.date)||b.created-a.created).slice(0,5)} compact/></div>
  </>
}
function Breakdown({title,rows,by,periodControl,ordered}){
  let groups=groupBy(rows,by).map(([key,arr])=>({key,n:arr.length,total:sum(arr),rate:100*arr.filter(t=>t.pnl>0).length/arr.length}))
  groups.sort((a,b)=>ordered?b.key.localeCompare(a.key):b.total-a.total)
  const max=Math.max(1,...groups.map(g=>Math.abs(g.total)))
  return <section className="panel breakdown">
    <div className="panelHead"><h2>{title}</h2>{periodControl}</div>
    {!groups.length?<div className="empty"><ChartColumn/><p>{title==='Checklist adherence'?'Attach a checklist to a closed trade to compare results.':'No closed trades in this period.'}</p></div>:
    <div className="bars">{groups.map(g=><div className="bar" key={g.key}><div><b>{g.key}</b><strong className={shade(g.total)}>{cash(g.total)}</strong></div>
      <span><i className={shade(g.total)} style={{width:(Math.abs(g.total)/max*100)+'%'}}/></span>
      <small>{g.n} {g.n===1?'trade':'trades'} · {pct(g.rate)} win rate</small></div>)}</div>}
  </section>
}
export function Analytics({data}){
  const [range,change]=useState('All time'),[interval,choose]=useState('Daily')
  const start=new Date();start.setDate(start.getDate()-(range==='Last 30 days'?29:6))
  const rows=data.trades.filter(t=>closed(t)&&(range==='All time'||(t.date>=today(start)&&t.date<=today())))
  const s=stats(rows)
  return <>
    <div className="pageHead"><h1>Analytics</h1><Select label="Analytics range" value={range} onChange={change} icon={<CalendarDays/>} options={['All time','Last 7 days','Last 30 days']}/></div>
    <Metrics items={[[ 'Net P&L',cash(s.net),shade(s.net)],['Win rate',pct(s.win)],['Profit factor',s.factor],['Max drawdown',cash(s.drawdown,false)],[ 'Average win',cash(s.avgWin),'gain'],['Average loss',cash(s.avgLoss),'loss'],['Longest win streak',s.bw],['Longest loss streak',s.bl]]}/>
    <p className="muted">Based on {s.n} closed {s.n===1?'trade':'trades'}. Weekly results start on Monday.</p>
    <div className="reports even">
      <Breakdown title="Performance" ordered rows={rows} by={t=>period(t.date,interval)} periodControl={<Select label="Group performance" value={interval} onChange={choose} options={['Daily','Weekly','Monthly']}/>}/>
      <Breakdown title="Checklist adherence" rows={rows.filter(t=>t.checklist)} by={t=>{const p=progress(t.checklist);return p.count===p.n?'All conditions met':p.missing?'Required checks missed':'All required checks met, optional skipped'}}/>
      <Breakdown title="Instrument" rows={rows} by={t=>t.symbol}/>
      <Breakdown title="Direction" rows={rows} by={t=>t.side}/>
      <Breakdown title="Strategy" rows={rows} by={t=>t.strategy||'Unspecified'}/>
      <Breakdown title="Session" rows={rows} by={t=>t.session}/>
    </div>
  </>
}
