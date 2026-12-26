import test from 'node:test'
import assert from 'node:assert/strict'
import {pastedFile,pasteTarget,readClipboardImage,readScreenshot} from '../src/screenshots.js'

const image=new Blob(['png'],{type:'image/png'})
test('native paste recognizes a screenshot from either browser clipboard list',()=>{
  assert.equal(pastedFile({files:[image]}),image)
  assert.equal(pastedFile({items:[{kind:'file',type:'image/png',getAsFile:()=>image}]}),image)
})
test('pasting notes and chart links passes through unchanged',()=>{
  assert.equal(pastedFile({items:[{kind:'string',type:'text/plain'},{kind:'string',type:'text/html'}]}),null)
  assert.equal(pastedFile({files:[new Blob(['abc'],{type:'text/plain'})]}),null)
  assert.equal(pastedFile(null),null)
})
test('focus selects the right phase, otherwise use the first empty slot or ask',()=>{
  assert.equal(pasteTarget({},'after'),'after')
  assert.equal(pasteTarget({before:'saved'},'before'),'before')
  assert.equal(pasteTarget({}),'before')
  assert.equal(pasteTarget({before:'saved'}),'after')
  assert.equal(pasteTarget({after:'saved'}),'before')
  assert.equal(pasteTarget({before:'saved',after:'saved'}),null)
})
test('the Paste button reads only image representations',async()=>{
  const clipboard={read:async()=>[{types:['text/plain','image/png'],getType:async type=>{
    assert.equal(type,'image/png');return image
  }}]}
  assert.equal(await readClipboardImage(clipboard),image)
  await assert.rejects(readClipboardImage({read:async()=>[{types:['text/plain']}]}),/Copy a screenshot/)
  await assert.rejects(readClipboardImage({read:async()=>{throw Error('NotAllowedError')}}),/blocked/)
  await assert.rejects(readClipboardImage(null),/unavailable/)
})
test('invalid or oversized images are rejected before file reading',async()=>{
  for(const input of [{type:'image/png',size:5242881},{type:'image/svg+xml',size:15},{type:'image/jpeg',size:0}]){
    await assert.rejects(readScreenshot(input),/5 MB/)
  }
})
