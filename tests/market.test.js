import test from 'node:test'
import assert from 'node:assert/strict'
import {biasFor,clearTemplate,marketProgress,prepareJournal,validMarket} from '../src/market.js'
import {initialState,progress,validBackup} from '../src/model.js'

const buy={h4:'bull',level:'low',structure:'hl',middle:'no'}
const sell={h1:'bear',level:'high',structure:'lh',middle:'no'}
test('one or both FVG origins count once and allow aligned setups',()=>{
  for(const level of ['low','demand'])for(const structure of ['hh','hl']){
    for(const origin of [{h4:'bull'},{h1:'bull'},{h1:'bull',h4:'bull'},{h1:'bull',h4:'none'}]){
      const market={...origin,level,structure,middle:'no'}
      assert.equal(biasFor(market).label,'Buy')
      assert.deepEqual(marketProgress(market),{count:4,n:4})
    }
  }
  for(const level of ['high','supply'])for(const structure of ['lh','ll']){
    for(const origin of [{h4:'bear'},{h1:'bear'},{h1:'bear',h4:'bear'},{h4:'bear',h1:'none'}]){
      const market={...origin,level,structure,middle:'no'}
      assert.equal(biasFor(market).label,'Sell')
      assert.deepEqual(marketProgress(market),{count:4,n:4})
    }
  }
})
test('missing answers cannot produce a directional bias',()=>{
  for(const key of Object.keys(buy)){
    const m={...buy};delete m[key]
    assert.equal(biasFor(m).label,'Pending')
  }
})
test('mid-range, unclear levels, conflicting swings and opposing timeframes are neutral',()=>{
  for(const m of [{...buy,h1:'bear'},{...sell,h4:'bull'},{...sell,middle:'yes'},{...buy,middle:'yes'},
    {...buy,h4:'none'},{...sell,structure:'hl'},{...buy,structure:'ll'},{...buy,level:'high'},
    {...sell,level:'demand'},{...buy,level:'zone'},{...sell,level:'neither'},{...sell,structure:'mixed'}])
    assert.equal(biasFor(m).label,'Neutral')
})
test('historical scores do not change when templates are upgraded or reset',()=>{
  const data=initialState(), t=data.templates[0]
  // Recreate the built-in item that existed when this snapshot was saved.
  data.templates[0].groups[1].items.splice(2,0,{id:'legacy-cvd',label:'CVD or volume confirms direction',required:false})
  t.done=[t.groups[0].items[0].id]
  const previous={...data.setup,id:'a',date:'2026-01-01',created:1,pnl:100,checklist:structuredClone(t)}
  data.trades.push(previous)
  const journal=prepareJournal(data), current=journal.templates[0]
  assert.equal(progress(journal.trades[0].checklist).percent,10)
  assert.equal(progress(current).n,16)
  current.market={...sell}
  assert.equal(progress(current).count,5)
  const saved=structuredClone(current)
  journal.templates[0]=clearTemplate(current)
  assert.equal(biasFor(saved.market).label,'Sell')
  assert.equal(progress(journal.templates[0]).count,0)
  assert.equal(biasFor(journal.templates[0].market).label,'Pending')
  journal.trades.push({...previous,id:'b',checklist:saved})
  assert.ok(validBackup(JSON.parse(JSON.stringify(journal))))
  assert.equal(validMarket({structure:'wrong'}),false)
})

