import test from 'node:test'
import assert from 'node:assert/strict'
import {DriftLink,Flight,StuntChain,comboWindow,gravity,linkBonus,nextRamp,ramps,rampHeight,rampLength,rings} from '../src/stunts.ts'

test('air and drift scale with the chain, roll and link bonuses bank exactly once',()=>{
  const chain=new StuntChain()
  let total=650
  total+=chain.step(1,325)
  total+=chain.bonus(2000,true)
  total+=chain.step(.5,0)
  assert.equal(chain.next,3)
  total+=chain.step(.25,400)
  total+=chain.step(.25,400)
  assert.equal(chain.multiplier,3)
  total+=chain.bonus(linkBonus)
  assert.equal(chain.banked,325+2000+600+1200)
  assert.equal(total,650+chain.banked)
  total+=chain.step(comboWindow,0)
  assert.equal(total,4775)
  assert.equal(chain.banked,0)
  assert.equal(chain.next,1)
})

test('the displayed next rate caps at eight and resets on a crash',()=>{
  const chain=new StuntChain()
  for(let i=1;i<=10;i++){
    const expected=Math.min(i,8)
    assert.equal(chain.next,expected)
    assert.equal(chain.step(.5,200),100*expected)
    chain.step(.1,0)
  }
  chain.reset()
  assert.equal(chain.life,0)
  assert.equal(chain.step(1,325),325)
})

function jump(index,speed,tapOffset=Infinity,offset=0,hz=120){
  const r=ramps[index]
  const x=r.x+offset
  let z=r.z+rampLength/2*r.dir
  let y=rampHeight
  let vertical=Math.min(16,speed*.285)
  const flight=new Flight(index,x,y,z)
  const tapAt=Math.abs(rings[index].z-z)/speed+tapOffset
  let pressed=false
  while(y>0){
    if(!pressed&&flight.time>=tapAt){
      flight.press(-1)
      pressed=true
    }
    z+=speed*r.dir/hz
    vertical-=gravity/hz
    y+=vertical/hz
    flight.step(1/hz,x,y,z,vertical)
  }
  return flight
}

test('all eight rings are reachable on gas and with turbo in both directions',()=>{
  for(const index of ramps.keys()){
    for(const speed of [34.8,52.7,60]){
      const run=jump(index,speed,0)
      assert.equal(run.reward()?.points,2000)
      assert.equal(run.angle,-2*Math.PI)
      assert.equal(run.progress,1)
    }
  }
})

test('early buffer and late grace grant a roll, with a narrower perfect window',()=>{
  for(const rate of [90,120,240]){
    const points=offset=>jump(0,52,offset,0,rate).reward()?.points
    assert.equal(points(-.34),500)
    assert.equal(points(-.28),1200)
    assert.equal(points(-.09),2000)
    assert.equal(points(.08),2000)
    assert.equal(points(.15),1200)
    assert.equal(points(.18),500)
    assert.equal(points(Infinity),500)
  }
})

test('missing the rim or falling short never grants a trick',()=>{
  assert.equal(jump(0,52,0,3.7).reward(),null)
  assert.equal(jump(0,22,0).reward(),null)
  assert.equal(jump(0,52,0,2.9).reward().charge,50)
})

test('the marker skips earned rings and disappears after a complete tour',()=>{
  const x=ramps[0].x,z=ramps[0].z
  assert.equal(nextRamp(x,z,0),0)
  assert.notEqual(nextRamp(x,z,1),0)
  assert.equal(nextRamp(x,z,255),-1)
})

test('drift link requires a sustained slide and clean exit and pays once',()=>{
  const link=new DriftLink()
  link.arm()
  link.step(2.2,false,20,0)
  link.step(.09,true,20,.3)
  assert.equal(link.step(.01,false,20,0),false)
  link.step(.3,true,20,.4)
  assert.ok(link.committed)
  assert.equal(link.step(.02,false,20,.2),false)
  assert.equal(link.step(.02,false,20,.08),true)
  assert.equal(link.step(.02,false,20,0),false)
})

test('time out, stopping, reset or crash cancels the link',()=>{
  const link=new DriftLink()
  link.arm()
  link.step(2.5,false,20,0)
  assert.equal(link.active,false)
  link.arm()
  link.step(.3,true,20,.4)
  link.cancel()
  assert.equal(link.step(.01,false,20,0),false)
  link.arm()
  link.step(.3,true,20,.4)
  assert.equal(link.step(.01,false,7,0),false)
  assert.equal(link.active,false)
})
