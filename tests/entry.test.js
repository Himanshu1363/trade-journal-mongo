import test from 'node:test'
import assert from 'node:assert/strict'
import {entryGroup,entryProgress,entryBias,emaBias,validEMA} from '../src/entry.js'
import {prepareJournal,clearTemplate,prepareTemplate} from '../src/market.js'
import {initialState,progress,validBackup} from '../src/model.js'
const up={position:'above',movement:'away'}
const down={position:'below',movement:'away'}

test('only matching, directional EMA and market observations confirm a direction',()=>{
  for(const [ema,matching,conflicting] of [[up,'Buy','Sell'],[down,'Sell','Buy']]){
    assert.equal(emaBias(ema).label,matching)
    assert.equal(entryBias(ema,matching).label,matching)
    assert.equal(entryBias(ema,conflicting).label,'Neutral')
    assert.equal(entryBias(ema,'Neutral').label,'Neutral')
    assert.equal(entryBias(ema,'Pending').label,'Pending')
    assert.equal(entryBias(ema,undefined).label,matching)
  }
})
test('toward the EMA, at the EMA and unclear movement stay neutral',()=>{
  for(const position of ['above','below','at']){
    for(const movement of ['toward','flat']){
      for(const market of ['Buy','Sell','Neutral','Pending']){
        assert.equal(entryBias({position,movement},market).label,'Neutral')
      }
    }
  }
  assert.equal(entryBias({position:'at',movement:'away'},'Buy').label,'Neutral')
})
test('partial observations and clearing an answer cannot produce a directional entry',()=>{
  for(const ema of [{},{position:'above'},{movement:'away'}]){
    assert.equal(entryBias(ema,'Buy').label,'Pending')
    assert.equal(entryProgress(ema).count,Object.keys(ema).length)
  }
  assert.equal(validEMA({position:'random'}),false)
  assert.equal(validEMA({movement:1}),false)
  assert.equal(validEMA({}),true)
  assert.equal(validEMA(undefined),true)
})
test('all three templates get EMA inputs, old snapshots keep their score, and reset clears only the draft',()=>{
  const data=initialState()
  // Recreate the built-in item that existed when this snapshot was saved.
  data.templates[0].groups[1].items.splice(2,0,{id:'legacy-cvd',label:'CVD or volume confirms direction',required:false})
  const legacy={...data.templates[0],market:{h4:'bull',structure:'hl',level:'low',middle:'no'}}
  const oldTrade={...data.setup,id:'old',date:'2026-01-01',created:0,pnl:50,checklist:legacy}
  data.trades.push(oldTrade)
  const journal=prepareJournal(data)
  for(const template of journal.templates)assert.deepEqual(template.ema,{})
  assert.equal(progress(journal.trades[0].checklist).n,14)
  assert.equal(journal.trades[0].checklist.ema,undefined)
  const live=journal.templates[0]
  live.ema=up
  assert.equal(progress(live).count,2)
  assert.equal(progress(live).n,16)
  journal.trades.push({...oldTrade,id:'new',checklist:structuredClone(live)})
  journal.templates[0]=clearTemplate(live)
  assert.deepEqual(journal.templates[0].ema,{})
  assert.deepEqual(journal.trades[1].checklist.ema,up)
  assert.equal(progress(journal.templates[0]).count,0)
  const backup=JSON.parse(JSON.stringify(journal))
  assert.ok(validBackup(backup))
  backup.trades[1].checklist.ema.movement='invalid'
  assert.equal(validBackup(backup),false)
})
test('a custom category can opt in without adding an EMA to unrelated checklists',()=>{
  const t=initialState().templates[0]
  const g=entryGroup(t)
  g.name='My checks'
  assert.equal(prepareTemplate(t).ema,undefined)
  g.name='Entry'
  assert.deepEqual(prepareTemplate(t).ema,{})
})
