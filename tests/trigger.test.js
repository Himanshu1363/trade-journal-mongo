import test from 'node:test'
import assert from 'node:assert/strict'
import {entryBias,entryProgress,triggerBias,validTrigger} from '../src/entry.js'
import {prepareJournal,clearTemplate} from '../src/market.js'
import {initialState,validBackup,progress,flat} from '../src/model.js'

const up={position:'above',movement:'away'}, down={position:'below',movement:'away'}
test('lower timeframe FVG alone, with either EMA or with both EMAs counts once',()=>{
  for(const [fvg,role,trend,ema] of [['bull','support','Buy',up],['bear','resistance','Sell',down]]){
    for(const supplement of [{},{ema8:role},{ema21:role},{ema8:role,ema21:role},{ema8:'none',ema21:'none'}]){
      const trigger={fvg,...supplement}
      assert.equal(triggerBias(trigger).label,trend)
      assert.equal(entryBias(ema,trend,trigger).label,trend)
      assert.deepEqual(entryProgress(ema,trigger),{count:3,n:3})
    }
    assert.equal(triggerBias({ema8:role,ema21:role}).label,trend)
  }
})
test('disagreement, no trigger and missing context never count as aligned evidence',()=>{
  for(const trigger of [{fvg:'bull',ema21:'resistance'},{fvg:'bear',ema8:'support'},
      {ema8:'support',ema21:'resistance'},{fvg:'none',ema8:'none',ema21:'none'}]){
    assert.equal(triggerBias(trigger).label,'Neutral')
    assert.equal(entryBias(up,'Buy',trigger).label,'Neutral')
  }
  assert.equal(entryBias(up,'Buy',{fvg:'bear'}).label,'Neutral')
  assert.equal(entryBias(down,'Sell',{fvg:'bull'}).label,'Neutral')
  assert.equal(entryBias(up,'Pending',{fvg:'bull'}).label,'Pending')
  assert.equal(entryBias(up,'Neutral',{fvg:'bull'}).label,'Neutral')
  assert.equal(entryBias({...up,movement:'toward'},'Buy',{fvg:'bull'}).label,'Neutral')
  assert.equal(entryBias(up,'Buy',{}).label,'Buy')
  assert.equal(validTrigger({ema8:'unexpected'}),false)
  assert.equal(validTrigger({ema21:'support',fvg:'bull'}),true)
})
test('retire default CVD checks only from working copies while keeping custom items and historical results',()=>{
  const d=initialState()
  for(const [index,label] of [[0,'CVD or volume confirms direction'],[2,'CVD divergence present']]){
    const t=d.templates[index]
    const item={id:'old',label,required:false}, custom={id:'own',label:'My confirmation',required:false}
    t.groups[1].items.push(item,custom)
    t.done=['old','own']
    t.ema=up
    d.trades.push({...d.setup,id:String(index),date:'2026-12-25',pnl:0,created:index,checklist:structuredClone(t)})
  }
  const saved=structuredClone(d.trades)
  const next=prepareJournal(d)
  assert.deepEqual(next.trades,saved)
  assert.deepEqual(next.trades.map(t=>progress(t.checklist)),saved.map(t=>progress(t.checklist)))
  for(const t of next.templates){
    assert.ok(!flat(t).some(i=>i.label.includes('CVD')))
    assert.deepEqual(t.trigger,{})
  }
  assert.deepEqual(next.templates[0].done,['own'])
  assert.equal(next.templates[0].ema.position,'above')
  assert.ok(validBackup(next))
  assert.deepEqual(prepareJournal(next),next)
})
test('entry trigger persists through backup and clears with the next trade',()=>{
  const d=prepareJournal(initialState())
  const t=d.templates[0]
  t.trigger={fvg:'bull',ema8:'support',ema21:'support'}
  assert.equal(progress(t).count,1)
  d.trades.push({...d.setup,id:'sample',date:'2026-12-25',pnl:0,created:0,checklist:t})
  d.templates[0]=clearTemplate(t)
  const backup=JSON.parse(JSON.stringify(d))
  assert.ok(validBackup(backup))
  assert.deepEqual(prepareJournal(backup).trades[0].checklist.trigger,t.trigger)
  assert.deepEqual(backup.templates[0].trigger,{})
  assert.equal(progress(backup.templates[0]).count,0)
})
