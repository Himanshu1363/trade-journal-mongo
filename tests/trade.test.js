import test from 'node:test'
import assert from 'node:assert/strict'
import {initialState,stats,closed,validBackup} from '../src/model.js'
import {resultFor,chooseResult,editAmount,tradeError,savedTrade} from '../src/trade.js'
import {parseCSV,csvText} from '../src/csv.js'
import {prepareJournal} from '../src/market.js'

const draft={
  ...initialState().setup,id:'example',created:10,date:'2026-12-25',entry:'2390.30',qty:'0.1',exit:'',pnl:'',
  notes:'Sweep and reclaim, 5m FVG',review:'',before:'data:image/png;base64,YQ==',
  checklist:prepareJournal(initialState()).templates[0]
}
test('an entry can stay open, then accept an exit and review under the same id',()=>{
  const open=savedTrade(draft)
  assert.equal(tradeError(open),'')
  assert.equal(resultFor(open.pnl),'Open')
  assert.equal(stats([open]).n,0)
  const finished=savedTrade({...open,exit:'2395.50',pnl:'48.90',review:'Closed at target',after:'data:image/jpeg;base64,YQ=='})
  assert.equal(tradeError(finished),'')
  assert.equal(finished.id,open.id)
  assert.deepEqual(finished.checklist,open.checklist)
  assert.equal(finished.notes,open.notes)
  assert.equal(finished.before,open.before)
  assert.equal(resultFor(finished.pnl),'Win')
  assert.equal(stats([finished]).net,48.9)
  const backup=JSON.parse(JSON.stringify({...initialState(),trades:[finished]}))
  assert.ok(validBackup(backup))
  assert.deepEqual(backup.trades[0],finished)
})
test('result buttons and signed P&L use a single net amount',()=>{
  assert.equal(resultFor(editAmount('20','Loss')),'Loss')
  assert.equal(editAmount('−5.75','Loss'),'-5.75')
  assert.equal(editAmount('5.75','Loss'),'-5.75')
  assert.equal(chooseResult('32.75','Loss').pnl,'-32.75')
  assert.equal(chooseResult(-23,'Win').pnl,'23')
  assert.equal(resultFor('-10.12'),'Loss')
  assert.equal(resultFor(0),'Break-even')
  assert.equal(resultFor('0.00'),'Break-even')
  assert.deepEqual(chooseResult('-15','Open'),{pnl:'',exit:''})
  assert.ok(closed(chooseResult('','Break-even')))
  assert.equal(tradeError({...draft,pnl:'-0.25'},'Loss'),'')
  assert.equal(tradeError({...draft,pnl:'0'}),'')
  assert.ok(tradeError({...draft,pnl:'0'},'Win'))
  assert.ok(tradeError(draft,'Loss'))
  assert.ok(tradeError({...draft,exit:'2400'}))
  for(const pnl of ['abc','1.456','-','1e6',' '])assert.ok(tradeError({...draft,pnl}))
})
test('export and reimport preserve both notes, signed net P&L and the attached checklist',()=>{
  const rows=[draft,{...draft,created:11,exit:'2386.25',review:'Stopped, recheck\nnext time',pnl:-43.35},{...draft,created:12,pnl:0,exit:'2390.30'}]
  const imported=parseCSV(csvText(rows))
  assert.deepEqual(imported.map(t=>resultFor(t.pnl)),['Break-even','Loss','Open'])
  assert.equal(imported[1].notes,draft.notes)
  assert.equal(imported[1].review,rows[1].review)
  assert.equal(imported[1].exit,rows[1].exit)
  assert.equal(imported[1].entry,draft.entry)
  assert.deepEqual(imported[1].checklist,draft.checklist)
  assert.equal(stats(imported).net,-43.35)
  const legacy=parseCSV('date,symbol,side,pnl,notes\n2026-12-25,GC,Long,10,Old note')
  assert.equal(legacy[0].notes,'Old note')
  assert.equal(legacy[0].review,'')
})
