import {test} from 'node:test'
import assert from 'node:assert/strict'
import {riskReward,rText} from '../src/risk.js'
import {reviewPoints} from '../src/review.js'
import {tradeError} from '../src/trade.js'
import {ratio,initialState,validBackup} from '../src/model.js'
import {prepareJournal} from '../src/market.js'
import {csvText,parseCSV} from '../src/csv.js'

const trade={id:'1',created:1,date:'2026-12-26',session:'London',symbol:'XAUUSD',side:'Long',entry:'2400',sl:'2395',exit:'2407.5',tp:'2410',pnl:72}
const points=t=>reviewPoints(t).map(p=>p.heading+' '+p.detail).join(' ')
test('a long trade measures price movement independently of net earnings',()=>{
  assert.equal(ratio(trade),'1 : 2.00')
  const result=riskReward(trade)
  assert.equal(result.actual,1.5)
  assert.equal(result.netR,null)
  assert.equal(rText(result.actual),'+1.50R')
  assert.match(points(trade),/Review your exit/)
  const net=riskReward({...trade,riskUsd:'50'})
  assert.equal(net.actual,1.44)
  assert.equal(net.priceR,1.5)
})
test('short trades reverse the sign of the price change and use the upper stop',()=>{
  const short={...trade,side:'Short',tp:'2390',sl:'2405',exit:'2392.5'}
  assert.equal(ratio(short),'1 : 2.00')
  assert.equal(riskReward(short).priceR,1.5)
  const stopped={...short,exit:2406,pnl:-60}
  assert.equal(rText(riskReward(stopped).priceR),'−1.20R')
  assert.match(points(stopped),/Check the stop fill/)
  assert.match(points({...stopped,riskUsd:50}),/exceeded your initial risk by \$10.00/)
})
test('zero P&L is a closed trade, blank is open and a missing or invalid stop never invents R',()=>{
  assert.equal(rText(riskReward({...trade,pnl:0,exit:2400}).actual),'0.00R')
  assert.equal(riskReward({...trade,pnl:'',riskUsd:50}).actual,null)
  for(const sl of [null,undefined,0,'',2400,2410]){
    const data={...trade,sl}
    assert.equal(riskReward(data).actual,null)
    assert.equal(ratio(data),null)
    assert.equal(riskReward({...data,riskUsd:50}).actual,1.44)
  }
  assert.equal(riskReward({...trade,exit:''}).priceR,null)
  assert.equal(riskReward({...trade,tp:''}).priceR,1.5)
  assert.equal(ratio({...trade,tp:2300}),null)
  assert.equal(rText(null),'—')
})
test('review flags disagreement with the saved market bias and missing required items',()=>{
  const c=prepareJournal(initialState()).templates[0]
  c.market={h4:'bear',level:'high',structure:'lh',middle:'no'}
  const text=points({...trade,checklist:c})
  assert.match(text,/showed Sell for a long trade/)
  assert.match(text,/unmarked/)
  c.market={h4:'bull',level:'low',structure:'hl',middle:'no'}
  c.ema={position:'above',movement:'toward'}
  assert.match(points({...trade,checklist:c}),/moving toward the 65 EMA/)
})
test('CSV and full backups preserve the recorded risk and the personal lesson',()=>{
  const item={...trade,riskUsd:'50.00',lesson:'Check the 5m FVG, then review.'}
  const [reloaded]=parseCSV(csvText([item]))
  assert.equal(reloaded.riskUsd,item.riskUsd)
  assert.equal(reloaded.lesson,item.lesson)
  assert.equal(riskReward(reloaded).netR,1.44)
  assert.ok(validBackup({...initialState(),trades:[trade,item]}))
  assert.equal(tradeError(trade),'')
  for(const bad of ['0','-1','abc',0.005,Infinity])assert.match(tradeError({...item,riskUsd:bad}),/positive initial risk/)
  const [legacy]=parseCSV('date,symbol,side,pnl,entry,sl,exit\n2026-12-26,GC,Long,12,100,95,102')
  assert.equal(riskReward(legacy).actual,0.4)
})
