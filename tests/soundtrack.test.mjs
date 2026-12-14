import test from 'node:test'
import assert from 'node:assert/strict'
import {Soundtrack} from '../src/soundtrack.ts'

// Use names in place of decoded audio so no network or media is required.
function setup(t){
  const played=[]
  const node=()=>({
    gain:{setTargetAtTime(value){this.value=value}},
    frequency:{},
    connect(destination){this.destination=destination;return destination},
    start(){played.push(this)},
    stop(){this.stopped=true}
  })
  const ctx={
    currentTime:0,
    createBiquadFilter:node,createGain:node,createBufferSource:node,
    decodeAudioData:async data=>data
  }
  const tracks=new Soundtrack(ctx,node())
  const pending=new Map()
  t.mock.method(globalThis,'fetch',url=>new Promise(resolve=>pending.set(url,resolve)))
  async function resolve(url,ok=true){
    pending.get(url)({ok,arrayBuffer:async()=>url})
    await new Promise(done=>setImmediate(done))
  }
  return {tracks,played,resolve}
}

test('score loops alone and the first success waits for the intro',async t=>{
  const {tracks,played,resolve}=setup(t)
  tracks.start()
  tracks.start()
  tracks.payoff()
  tracks.payoff()
  await resolve('/score.mp3')
  await resolve('/payoff.mp3')
  assert.equal(played.length,1)
  assert.equal(played[0].loop,true)
  assert.equal(tracks.fallback,false)
  await resolve('/intro.mp3')
  played[1].onended()
  tracks.payoff()
  assert.deepEqual(played.map(s=>s.buffer),['/score.mp3','/intro.mp3','/payoff.mp3'])
  tracks.reset()
  assert.ok(played[0].stopped&&played[2].stopped)
  tracks.start()
  assert.deepEqual(played.slice(3).map(s=>s.buffer),['/score.mp3','/intro.mp3'])
})

test('EQ presets share one loop and the voice stays at unity during ducking',async t=>{
  const {tracks,played,resolve}=setup(t)
  tracks.start()
  await resolve('/score.mp3')
  const eq=played[0].destination
  const music=eq.destination.gain
  const normal=music.value
  assert.equal(eq.gain.value,0)
  tracks.tune(1)
  assert.equal(eq.type,'lowshelf')
  assert.ok(eq.gain.value>0)
  tracks.tune(2)
  assert.equal(eq.type,'lowpass')
  assert.equal(played.length,1)
  await resolve('/intro.mp3')
  assert.equal(played[1].destination.gain.value,1)
  assert.ok(music.value>0&&music.value<normal)
  tracks.tune(3)
  assert.equal(music.value,0)
  played[1].onended()
  assert.equal(music.value,0)
  tracks.tune(0)
  assert.equal(music.value,normal)
  assert.equal(played.length,2)
})

test('delayed downloads respect pause, restart and mute',async t=>{
  const {tracks,played,resolve}=setup(t)
  tracks.start()
  tracks.payoff()
  tracks.setPaused(true)
  await resolve('/intro.mp3')
  await resolve('/score.mp3')
  assert.equal(played.length,0)
  tracks.reset()
  await resolve('/payoff.mp3')
  tracks.setPaused(false)
  assert.equal(played.length,0)
  tracks.setMuted(true)
  tracks.start()
  assert.equal(played.length,0)
  tracks.setMuted(false)
  assert.deepEqual(played.map(s=>s.buffer),['/score.mp3'])
  tracks.payoff()
  assert.equal(played[1].buffer,'/payoff.mp3')
  tracks.setMuted(true)
  assert.ok(played[1].stopped)
})

test('fallback starts only on score failure and missing intro never blocks payoff',async t=>{
  const {tracks,played,resolve}=setup(t)
  tracks.start()
  tracks.payoff()
  await resolve('/payoff.mp3')
  await resolve('/intro.mp3',false)
  assert.equal(tracks.fallback,false)
  assert.equal(played[0].buffer,'/payoff.mp3')
  await resolve('/score.mp3',false)
  assert.ok(tracks.fallback)
  tracks.reset()
  assert.equal(tracks.fallback,false)
})
