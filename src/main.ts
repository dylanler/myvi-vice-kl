import * as T from 'three'
import { clamp,pi,radial,scene } from './mesh'
import { camera,forward,playerPos,render,renderer,baseFov,resize,roadUniforms } from './render'
import { createCity, obstacles, visibility } from './city'
import { createMyvi } from './myvi'
import { gatesRoute, finishMarker, routeDirection } from './mission'
import { prizes,roadHeight,setupStreets,setupTraffic,tollLight,traffic } from './streets'
import { DriftLink,Flight,StuntChain,gravity,linkBonus,nextRamp,ramps,rampLength,rampHeight } from './stunts'
import { createRings } from './rings'
import { $,cameras,drawMap,drawSpeed,drawStats,drawStunt,fmt,notify,presets,updateNotice } from './hud'
import { Sound } from './audio'
import { makeWalker } from './walk'
import { marks,tails } from './trails'

await Promise.allSettled([document.fonts.load('900 90px "Barlow Condensed"'),document.fonts.ready])
const car=createMyvi()
createCity()
setupStreets()
setupTraffic()
const starts=traffic.map(a=>({position:a.mesh.position.clone(),dir:a.dir}))
const hoops=createRings()
const marker=finishMarker()
const walker=makeWalker()
let pos=playerPos,walking=false,parkedHeading=0
function onFoot(leave:boolean){
  walking=leave
  $('more').hidden=walking
  showTray(false)
  chain.reset()
  link.cancel()
  walker.root.visible=walking
  if(walking){
    parkedHeading=heading
    pos=walker.root.position.copy(playerPos)
    pos.x+=1.8*Math.cos(heading)
    pos.z+=1.8*Math.sin(heading)
  }else{
    pos=playerPos
    camHeading=heading=motion=parkedHeading
  }
  marks.step(simTime,pos,0,0,0,false)
  tails.step(simTime,pos,0,0,0,false)
  speed=steer=vertical=0
  airborneReset()
  camIndex=0
  turbo=drifting=braking=false
  $('meters').hidden=walking
  $('pedestrian').hidden=!walking
  $('walk').textContent=walking?'Back to car':'On foot'
  $('camera').textContent='Chase cam'
  $('prompts').classList.toggle('walking',walking)
  $('driveverb').textContent=walking?'Walk':'Drive'
  $('boostverb').textContent=walking?'Sprint':'Turbo'
  $('drift').textContent=walking?'Car':'Drift'
  $('turbo').textContent=walking?'Run':'Turbo'
  $('mode').textContent=walking?'On foot':'Free Roam'
}
function airborneReset(){
  flight=null
  rampIndex=-1
  bridge=Math.abs(pos.x-96)<6.6&&pos.y>0
  flying=false
  airtime=0
}
function switchWalk(){
  if(!walking&&(mission>=0||flying||Math.abs(speed)>2.5||rampIndex!==-1)){
    notify('PARK FIRST!',mission>=0?'Finish the delivery first':'Stop on a street to walk')
    return
  }
  onFoot(!walking)
  notify(walking?'JOM JALAN!':'BACK IN THE MYVI',walking?'WASD to walk • E to return':'','#44fbea')
}
const sound=new Sound()
const input=new Set<string>()
const menu=$<HTMLDialogElement>('menu')
const down=(...keys:string[])=>keys.some(k=>input.has(k))
const approach=(a:number,b:number,k:number,dt:number)=>T.MathUtils.lerp(a,b,1-Math.exp(-k*dt))
const distance=(x:number,z:number)=>Math.hypot(pos.x-x,pos.z-z)
const turnDelta=(a:number,b:number)=>Math.atan2(Math.sin(a-b),Math.cos(a-b))

let speed=0,heading=0,motion=0,steer=0,vertical=0
let camHeading=0,camIndex=0,camLift=0,shake=0
let orbitYaw=0,orbitHeight=.29,dragId=-1,dragTime=0
let cameraY=0,clearance=12,simTime=0,groundPitch=0
let driftScore=0
let charge=100,turbo=false,flashing=0,hazards=false,braking=false
let driving=false,drifting=false,flying=false,airtime=0
let rampIndex=-1,bridge=false
let flight:Flight|null=null
const link=new DriftLink()
let landed=0,landingGlow=0,rollBank=0,rush=0
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
const stampCount=()=>ramps.filter((_,i)=>landed & (1<<i)).length
let crashCooldown=0,toll=0,arm=0,score=0
const chain=new StuntChain()
let elapsed=0,mission=-1,remaining=0,startedAt=0
let bestScore=0,bestTime=0
try{
  bestScore=Number(localStorage.getItem('myvi-score'))||0
  bestTime=Number(localStorage.getItem('myvi-roti'))||0
  landed=Number(localStorage.getItem('myvi-terbang'))&((1<<ramps.length)-1)
}catch{}
function save(){
  bestScore=Math.max(bestScore,Math.round(score))
  try{
    localStorage.setItem('myvi-score',String(bestScore))
    localStorage.setItem('myvi-terbang',String(landed))
    if(bestTime)localStorage.setItem('myvi-roti',String(bestTime))
  }catch{}
}
window.addEventListener('pagehide',save)
function reset(){
  if(walking)onFoot(false)
  pos.set(-3.15,0,36)
  speed=heading=motion=steer=vertical=camHeading=camIndex=camLift=shake=0
  turbo=braking=flying=drifting=driving=bridge=false
  airtime=0
  cameraY=groundPitch=orbitYaw=dragTime=0
  clearance=12;orbitHeight=.29
  marks.reset();tails.reset()
  traffic.forEach((a,i)=>{
    a.mesh.position.copy(starts[i].position)
    a.dir=starts[i].dir
    a.offset=a.yieldTime=0
  })
  flight=null
  hoops.reset()
  link.cancel()
  toll=arm=landingGlow=rollBank=rush=flashing=0
  hazards=false
  sound.reset()
  rampIndex=-1;charge=100
  chain.reset()
  showTray(false)
  crashCooldown=1
  car.shell.rotation.set(0,0,0)
}
reset()

function missionMode(active:boolean){
  mission=active?0:-1
  $('race').hidden=$('target').hidden=!active
  $('mode').textContent=active?'Delivery':'Free Roam'
  $('delivery').textContent=active?'End delivery':'Start roti delivery'
  marker.visible=active
  if(active){
    reset();$('mode').textContent='Delivery';remaining=45;startedAt=elapsed
    sound.start()
    notify('ROTI EXPRESS!','Hit the gold gates • 45 seconds')
    sound.effect('pickup')
  }
}
function switchMission(){
  if(mission<0)missionMode(true)
  else{missionMode(false);notify('Midnight Free Roam','Delivery cancelled','#46fedf')}
}
function updateRace(dt:number){
  if(mission<0)return
  remaining-=dt
  if(remaining<=0){
    missionMode(false);notify('ROTI DAH SEJUK!','Time’s up • M to retry','#ff4e87',3)
    sound.effect('fail');return
  }
  let goal=gatesRoute[mission]
  if(distance(goal.x,goal.z)<16){
    mission++
    sound.payoff()
    score+=300
    if(mission>=gatesRoute.length){
      const time=elapsed-startedAt
      bestTime=bestTime===0?time:Math.min(time,bestTime)
      score+=3000+Math.round(remaining*100)
      missionMode(false);save()
      notify('ROTI DELIVERED!',time.toFixed(2)+' s • Best '+bestTime.toFixed(2)+' s','#ffdb25',4)
      sound.effect('win');return
    }
    goal=gatesRoute[mission]
    sound.effect('pickup')
    notify('ON THE WAY!',goal.tip,'#ffde31',1.3)
    charge=Math.min(100,charge+14)
  }
  marker.position.set(goal.x,roadHeight(goal.x,goal.z),goal.z)
  marker.rotation.y=goal.eastWest?pi/2:0
  $('timer').textContent=remaining.toFixed(1)+' s'
  $('gates').textContent=mission+' / '+gatesRoute.length
  $('target').textContent=routeDirection(goal.x-pos.x,goal.z-pos.z,heading)
}
function radio(){
  sound.station=(sound.station+1)%presets.length
  $('station').textContent=presets[sound.station]
  $('equalizer').classList.toggle('muted',sound.station===3)
}
function switchCamera(){
  if(walking){notify("On foot","E to return to the car");return}
  camIndex=(camIndex+1)%cameras.length
  orbitYaw=camIndex===2?.72:0
  orbitHeight=.29
  dragTime=0
  $('camera').textContent=cameras[camIndex]+' cam'
  notify(cameras[camIndex],'Camera','#4cfafc',1)
}
function flash(){
  flashing=.64
  sound.effect('flash')
  let count=0
  for(const a of traffic){
    const p=a.mesh.position,x=p.x-pos.x,z=p.z-pos.z
    const ahead=x*Math.sin(heading)-z*Math.cos(heading)
    if(ahead<=0||ahead>78||Math.abs(x*Math.cos(heading)+z*Math.sin(heading))>6.78)continue
    a.yieldTime=3.6
    count++
  }
  notify(count?'BOSSKU!':'HIGH BEAMS!',count?'Bagi laluan!  +'+count*100:'Lampu tinggi','#ffde33',1.16)
  score+=count*100
}
function showTray(open:boolean){
  $('tray').hidden=!open
  $('more').setAttribute('aria-expanded',String(open))
  $('hazardButton').setAttribute('aria-pressed',String(hazards))
}
function pause(value:boolean){
  if(value===menu.open)return
  showTray(false)
  input.clear()
  document.querySelectorAll('#touch .active').forEach(el=>el.classList.remove('active'))
  sound.pause(value)
  if(value){
    save()
    $('records').textContent='Total '+fmt(score)+'  •  Drift '+fmt(driftScore)+'  •  Best '+fmt(bestScore)+(bestTime?'  •  Delivery '+bestTime.toFixed(2)+'s':'')
    $('stamps').textContent='Terbang KL  •  '+stampCount()+' / '+ramps.length+' rings'
    $('camera').textContent=cameras[camIndex]+' cam'
    menu.showModal()
  }else{
    menu.close()
    last=performance.now()
  }
}
function action(key:string){
  if(!loading.hidden)return
  sound.unlock()
  if(key==='Escape'||key==='KeyP'){pause(!menu.open);return}
  if(menu.open)return
  if(key==='Space'&&flight){
    flight.press(Number(down('KeyD','ArrowRight'))-Number(down('KeyA','ArrowLeft')))
  }
  if(walking&&['KeyF','KeyG','KeyH','Space','KeyC'].includes(key)){
    switchWalk()
    return
  }
  switch(key){
    case 'KeyE':switchWalk();break
    case 'KeyF':flash();break
    case 'KeyG':
      hazards=!hazards
      $('hazardButton').setAttribute('aria-pressed',String(hazards))
      notify(hazards?'DOUBLE SIGNAL':'Hazards off',hazards?'Parking anywhere mode':'','#ffba3b',1.12)
      break
    case 'KeyH':sound.effect('horn');notify('PON PON!','Steady lah','#ffc82a',.72);break
    case 'KeyR':radio();break
    case 'KeyC':switchCamera();break
    case 'KeyM':switchMission();break
    case 'KeyX':missionMode(false);reset();notify('BALIK MAMAK!','Car reset','#45ffeb');break
  }
  input.add(key)
}
const viewport=$('game')
viewport.onpointerdown=e=>{
  if(menu.open||walking||e.button!==0||dragId!==-1)return
  if(camIndex!==2)orbitYaw=0
  camIndex=2;dragId=e.pointerId
  viewport.setPointerCapture(dragId)
}
viewport.onpointermove=e=>{
  if(e.pointerId!==dragId)return
  orbitYaw-=e.movementX*5/innerWidth
  orbitHeight=clamp(orbitHeight+e.movementY*2.3/innerHeight,.08,1.1)
}
viewport.onlostpointercapture=()=>{dragId=-1;dragTime=2}
window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','Escape'].includes(e.code))e.preventDefault()
  if(!e.repeat)action(e.code)
})
window.addEventListener('keyup',e=>input.delete(e.code))
function background(){
  if(loading.hidden&&(driving||walking||mission>=0||sound.unlocked))pause(true)
  input.clear()
}
window.addEventListener('blur',background)
document.addEventListener('visibilitychange',()=>{if(document.hidden)background()})
window.addEventListener('pointerdown',event=>{
  if(loading.hidden)sound.unlock()
  if(!$('tray').hidden&&!(event.target as Element).closest('#tray,#more'))showTray(false)
})
$('more').onclick=()=>showTray($('tray').hidden)
for(const button of document.querySelectorAll<HTMLButtonElement>('#tray button')){
  button.onclick=()=>{
    const key=button.dataset.action!
    action(key)
    input.delete(key)
    showTray(false)
  }
}
$('radio').onclick=radio
$('mission').onclick=switchMission
$('pause').onclick=$('controls').onclick=()=>pause(true)
$('resume').onclick=()=>pause(false)
$('walk').onclick=()=>{pause(false);switchWalk()}
$('camera').onclick=()=>{switchCamera();pause(false)}
$('audio').onclick=()=>{sound.toggle();$('audio').textContent=sound.muted?'Sound off':'Sound on'}
$('reset').onclick=()=>{pause(false);action('KeyX')}
$('delivery').onclick=()=>{pause(false);switchMission()}
menu.oncancel=e=>{e.preventDefault();pause(false)}
menu.onclick=e=>{if(e.target===menu)pause(false)}
for(const element of document.querySelectorAll<HTMLButtonElement>('[data-key]')){
  const key=element.dataset.key!
  element.onpointerdown=e=>{
    e.preventDefault();element.setPointerCapture(e.pointerId);element.classList.add('active');action(key)
  }
  element.onlostpointercapture=()=>{input.delete(key);element.classList.remove('active')}
}

function collision(strength:number){
  if(strength>5&&crashCooldown<=0){
    flight=null
    link.cancel()
    sound.effect('crash')
    shake=Math.min(.325,strength/115)
    crashCooldown=.87
    notify('ADUHAI!','Careful sikit, boss','#ff659f',.92)
    chain.reset()
  }
}
function trafficStep(dt:number){
  const playerX=Math.sin(motion)*speed,playerZ=-Math.cos(motion)*speed
  for(const a of traffic){
    const m=a.mesh,p=m.position
    const axis=a.horizontal?'x':'z',across=a.horizontal?'z':'x'
    const left=a.horizontal?-a.dir:a.dir
    const isBus=a.kind==='RapidKL'
    const len=isBus?6.2:a.kind==='Grab'?2.48:3.62
    const width=isBus?2.14:a.kind==='Grab'?1.27:1.81
    const diff=(pos[axis]-p[axis])*a.dir
    const aligned=Math.abs(pos[across]-p[across])<width+.36&&Math.abs(pos.y-p.y)<1.64
    const avoid=aligned&&diff>0&&diff<len+6
    a.yieldTime=Math.max(0,a.yieldTime-dt)
    let offset=a.yieldTime>0?(a.lane>6?-5.49:6.42):0
    const along=p[axis]
    if(!a.horizontal){
      for(const r of ramps){
        if(Math.abs(r.x-a.road-left*a.lane)<3.99&&Math.abs(along-r.z)<19)offset=a.lane>6?-5.49:6.42
      }
    }
    if(avoid&&!offset)offset=a.lane>6?-5.49:6.42
    const prev=a.offset
    a.offset=approach(a.offset,offset,offset?3.95:1.38,dt)
    p[across]=a.road+left*(a.lane+a.offset)
    if(!avoid)p[axis]+=a.speed*a.dir*dt*(a.yieldTime?.72:1)
    if(Math.abs(p[axis])>297){p[axis]=a.dir*296.8;a.dir*=-1}
    p.y=a.horizontal?0:roadHeight(p.x,p.z)
    m.rotation.set(a.horizontal?0:Math.atan((roadHeight(p.x,p.z-1)-roadHeight(p.x,p.z+1))*.5)*-a.dir,
      (a.horizontal?-a.dir*pi/2:a.dir===1?pi:0)+clamp((a.offset-prev)*2,-.34,.34),0,'YXZ')
    m.visible=distance(p.x,p.z)<174
    if(!walking&&aligned&&Math.abs(diff)<len&&driving&&crashCooldown<=0){
      collision(Math.hypot(playerX,playerZ))
      if(Math.abs(speed)>4)speed*=-.21
      a.yieldTime=2.5
    }
  }
}
function contacts(){
  const radius=walking?.304:1.095
  for(const o of obstacles){
    if(pos.y>o.h)continue
    const x=pos.x-o.x,z=pos.z-o.z
    const dx=o.w+radius-Math.abs(x),dz=o.d+radius-Math.abs(z)
    if(dx<=0||dz<=0)continue
    if(dx<dz)pos.x+=dx*Math.sign(x)
    else pos.z+=dz*Math.sign(z)
    const force=Math.abs(speed*(dx<dz?Math.sin(motion):Math.cos(motion)))
    collision(force)
    if(force>Math.abs(speed)*.46)speed*=-.235
    else speed*=.968
    motion=heading
  }
  if(Math.abs(pos.x)>299||Math.abs(pos.z)>299){
    pos.x=clamp(pos.x,-298.95,298.95);pos.z=clamp(pos.z,-298.95,298.95)
    speed*=-.214;collision(Math.abs(speed)*4)
    notify('HUJUNG JALAN','Turn back into KL','#ffd025')
  }
}

function land(run:Flight){
  const reward=run.reward()
  if(!reward){
    notify('LANDING PADU!',run.distance(pos.z)>0?'More turbo to reach the ring':'Aim for the centre','#43fff3')
    return
  }
  const fresh=!(landed & (1<<run.index))
  landed|=1<<run.index
  const complete=fresh&&stampCount()===ramps.length
  const points=reward.points+(complete?8000:0)
  charge=Math.min(100,charge+reward.charge)
  score+=chain.bonus(points,run.rolling)
  link.arm()
  landingGlow=1
  sound.effect(complete?'win':'land')
  sound.payoff()
  if(fresh)save()
  notify(complete?'RAJA TERBANG!':reward.title,
    '+'+fmt(points)+'  •  +'+reward.charge+'% turbo  •  '+stampCount()+'/'+ramps.length+' rings',
    run.perfect||complete?'#ffdd49':'#47ffff',2)
}
function jump(dt:number){
  let ground=0,slope=0
  if(Math.abs(pos.x-96)<6.66&&Math.abs(pos.z)>155&&Math.abs(pos.z)<167&&!flying)bridge=true
  if(Math.abs(pos.x-96)>6.69||Math.abs(pos.z)>168)bridge=false
  if(bridge){
    ground=roadHeight(pos.x,pos.z)
    if(ground>0&&ground<7.5)slope=Math.cos(heading)*Math.sign(pos.z)*.138
    if(ground>1&&!flying)pos.x=clamp(pos.x,90.69,101.31)
  }
  let onRamp=-1
  for(let i=0;i<ramps.length;i++){
    const r=ramps[i],t=(pos.z-r.z)*r.dir
    // Keep a tyre on the lip if steering nudges us just past the edge.
    if(Math.abs(pos.x-r.x)>(rampIndex===i?3.32:3)||Math.abs(t)>rampLength/2)continue
    const floor=(.5+t/rampLength)*rampHeight
    if(rampIndex===i||pos.y>floor-.47){
      ground=floor
      slope=-r.dir*Math.cos(heading)*.26
      onRamp=i
    }
  }
  if(rampIndex>=0&&onRamp<0&&pos.y>2.89&&Math.abs(speed)>5){
    vertical=clamp(Math.abs(speed)*.285,4,16)
    flight=new Flight(rampIndex,pos.x,pos.y,pos.z)
    sound.effect('jump')
  }
  rampIndex=onRamp
  if(pos.y>ground+.061||vertical>0){
    flying=true
    airtime+=dt
    vertical-=gravity*dt
    pos.y+=vertical*dt
    if(flight&&pos.y>0){
      const {hit,rolling}=flight
      flight.step(dt,pos.x,pos.y,pos.z,vertical)
      if(!hit&&flight.hit){
        hoops.burst(flight.index)
        sound.effect('ring')
      }
      if(!rolling&&flight.rolling)sound.effect('roll')
    }
    slope=clamp(vertical*.021,-.25,.31)*Math.sign(speed)
  }
  if(pos.y<=ground+.061&&vertical<=0){
    if(flying&&airtime>.35){
      shake=.109
      if(!flight)notify(airtime>1.4?'KING OF THE ROAD!':'LANDING PADU!',airtime.toFixed(2)+'s airtime','#43fff3')
    }
    flying=false;vertical=airtime=0;pos.y=ground
  }
  groundPitch=flying?0:slope
  car.shell.rotation.x=approach(car.shell.rotation.x,slope+(braking?-.037:turbo?.032:0),11,dt)
}
function step(dt:number){
  simTime+=dt
  if(walking){
    const direction=Number(down('KeyW','ArrowUp'))-Number(down('KeyS','ArrowDown'))
    if(direction)sound.start()
    speed=approach(speed,direction*(down('ShiftLeft','ShiftRight')?7.3:3.51),14,dt)
    heading+=(Number(down('KeyD','ArrowRight'))-Number(down('KeyA','ArrowLeft')))*2.805*dt
    const oldX=pos.x,oldZ=pos.z
    pos.x+=Math.sin(heading)*speed*dt
    pos.z-=Math.cos(heading)*speed*dt
    const dx=pos.x-playerPos.x,dz=pos.z-playerPos.z
    if(Math.abs(dx*Math.cos(parkedHeading)+dz*Math.sin(parkedHeading))<1.309&&Math.abs(dx*Math.sin(parkedHeading)-dz*Math.cos(parkedHeading))<2.349){
      pos.x=oldX;pos.z=oldZ
    }
    contacts()
    if(Math.abs(pos.z)>153)bridge=true
    pos.y=bridge?roadHeight(pos.x,pos.z):0
    walker.root.rotation.y=-heading
    walker.animate(dt,speed)
    trafficStep(dt)
    return
  }
  const gas=down('KeyW','ArrowUp'),reverse=down('KeyS','ArrowDown')
  if(gas||reverse||down('ShiftLeft','ShiftRight'))sound.start()
  if(gas||reverse)driving=true
  const inputSteer=Number(down('KeyD','ArrowRight'))-Number(down('KeyA','ArrowLeft'))
  crashCooldown=Math.max(0,crashCooldown-dt)
  const handbrake=down('Space')&&!flying
  braking=(reverse&&speed>0)||(gas&&speed<0)||handbrake
  steer=approach(steer,inputSteer,handbrake?13:10.7,dt)
  const boostKey=down('ShiftLeft','ShiftRight')
  const boost=boostKey&&charge>(turbo?0:8)&&!reverse&&!handbrake
  if(boost&&!turbo)sound.effect('turbo')
  turbo=boost
  if(turbo)driving=true
  charge=clamp(charge+dt*(turbo?-27:drifting?11:2.7),0,100)
  const slide=handbrake&&Math.abs(speed)>6
  const speedAbs=Math.abs(speed)
  if(!flying){
    const accel=reverse?(speed>0?-29:-10):turbo?30:gas?(speed<0?26:13.8):0
    speed+=accel*dt
    let drag=.011*speedAbs*speedAbs*.7+1.19
    if(!accel)drag+=2.6
    if(handbrake)drag+=slide&&Math.abs(steer)>.15?6.4:21
    if(speedAbs>43&&!turbo)drag+=14
    speed=Math.sign(speed)*Math.max(0,Math.abs(speed)-drag*dt)
    speed=clamp(speed,-12.2,turbo?66:Math.max(speedAbs,44))
  }
  const turn=clamp(2.38-speedAbs*.026,1.08,2.38)*(slide?1.37:1)
  heading+=steer*turn*dt*clamp(speed/6,-1,1)*(flying?.27:1)
  const yaw=turnDelta(heading,motion)
  const countersteer=steer*yaw<0
  const grip=flying?.85:slide?(countersteer?4.6:2.42):drifting?6.5:13
  motion+=yaw*(1-Math.exp(-dt*grip))
  motion=heading-clamp(turnDelta(heading,motion),-.94,.94)
  const slip=turnDelta(heading,motion)
  drifting=!flying&&Math.abs(slip)>.255&&speedAbs>6
  pos.x+=Math.sin(motion)*speed*dt
  pos.z-=Math.cos(motion)*speed*dt
  jump(dt)
  contacts()
  trafficStep(dt)
  if(!flying&&flight){
    land(flight)
    flight=null
  }
  const roll=car.shell.rotation.z
  marks.step(simTime,pos,heading,groundPitch,roll,drifting)
  tails.step(simTime,pos,heading,car.shell.rotation.x,roll,speed>13||turbo&&speed>4,flight?.angle)
  if(drifting&&!chain.duration&&!link.active){
    notify(chain.next>2?'KING OF THE ROAD!':'DRIFT PADU!','Keep it sideways','#ff64ac',1.25)
  }
  const rate=drifting?120+Math.abs(slip)*speedAbs*9:airtime>.135?325:0
  const points=chain.step(dt,rate)
  score+=points
  if(drifting){
    driftScore+=points
    if(chain.duration>=.6)sound.payoff()
  }
  if(link.step(dt,drifting,speed,slip)){
    score+=chain.bonus(linkBonus)
    sound.effect('link')
    notify('SAMBUNG!','Ring + clean drift  •  +'+fmt(linkBonus),'#ff76c3')
  }
  if(toll<=0&&Math.abs(pos.x)<13.6&&Math.abs(pos.z+150)<12.49){
    toll=2.3;sound.effect('toll');score+=150
    if(landingGlow===0)notify('BEEP!','SmartTAG • TOL PERCUMA  +150','#40ffff')
  }
  if(Math.abs(pos.z+150)>9||Math.abs(pos.x)>13.6)toll=Math.max(0,toll-dt)
  arm=approach(arm,toll>0?1:0,17,dt)
  updateRace(dt)
  car.shell.rotation.z=approach(car.shell.rotation.z,clamp(steer*speed*.002,-.052,.052),7,dt)
}

const smokeMap=radial(1.27)
const smoke=Array.from({length:32},()=>{
  const puff=new T.Sprite(new T.SpriteMaterial({map:smokeMap,color:'#d9c0fa',transparent:true,depthWrite:false}))
  puff.visible=false;scene.add(puff)
  return {puff,life:0}
})
let smokeIndex=0
function effects(dt:number){
  const sin=Math.sin(heading),cos=Math.cos(heading)
  landingGlow=Math.max(0,landingGlow-dt*1.6)
  hoops.update(dt,simTime,pos.x,pos.z,landed)
  const pace=T.MathUtils.smoothstep(speed,20,55)
  rush=approach(rush,walking?0:pace*(turbo?1:.65),6,dt)
  roadUniforms.rush.value=reducedMotion.matches?0:rush
  roadUniforms.impact.value=reducedMotion.matches?0:landingGlow
  if(!walking){
    const spin=flight?.progress??0
    const direction=flight?.direction??1
    const roll=flight?.angle??0
    rollBank=Math.sin(spin*pi)*direction
    car.root.position.copy(pos)
    car.root.rotation.set(0,-heading,roll,'YXZ')
    // Rotate around the cabin, not the tyre contact patch.
    car.root.position.x+=.8*Math.sin(roll)*cos
    car.root.position.z+=.8*Math.sin(roll)*sin
    car.root.position.y+=.8*(1-Math.cos(roll))
    forward.set(sin,-cos)
  }
  roadUniforms.beams.value=flashing>0?2.62:1
  roadUniforms.braking.value=braking?.88:0
  flashing=Math.max(0,flashing-dt)
  const blink=hazards&&(elapsed%1)<.52
  car.lights(elapsed,flashing>0,turbo,braking,!flying)
  car.amber.color.set(blink?'#ffb10c':'#7d2336')
  car.flashers.forEach(s=>s.visible=blink)
  car.flares.forEach(s=>s.scale.set(braking?2.46:1.39,braking?1.28:.75,1))
  if(!walking)car.wheels.forEach(w=>w.rotation.x-=speed*dt/.336)
  car.steering.forEach(w=>w.rotation.y=-steer*.52)
  $('hazards').hidden=!blink
  $('effects').style.opacity=turbo?String(.27+.45*rush):flashing>0?'.47':'0'
  for(const a of smoke){
    if(a.life<=0)continue
    a.life=Math.max(0,a.life-dt)
    a.puff.visible=a.life>0
    a.puff.position.y+=.921*dt
    a.puff.material.opacity=a.life*.713
    a.puff.scale.setScalar(2.326-a.life*2.235)
  }
  if(drifting&&!walking)for(const s of [-1,1]){
    const a=smoke[smokeIndex++%smoke.length]
    a.life=.71;a.puff.visible=true
    a.puff.position.set(pos.x-1.48*sin+.89*s*cos,pos.y+.218,pos.z+1.48*cos+.89*s*sin)
  }
  tollLight(arm)
  for(const [i,p] of prizes.entries()){
    p.timeout=Math.max(0,p.timeout-dt)
    const d=distance(p.x,p.z)
    p.mesh.visible=!p.timeout&&d<107
    if(!p.mesh.visible)continue
    p.mesh.position.y=roadHeight(p.x,p.z)+1.324+.15*Math.sin(i+elapsed*2.3)
    p.mesh.rotation.y=-heading+Math.sin(elapsed*2+i*.556)*.61
    if(d<2.45&&Math.abs(pos.y+1-p.mesh.position.y)<2.34){
      const drink=p.kind==='cup'
      p.timeout=24
      charge=clamp(charge+(drink?55:22),0,100)
      score+=drink?500:200
      notify(drink?'TEH AIS KAW!':'DUIT MASUK!',drink?'+55% Turbo   +500':'+22% Turbo   +200',drink?'#33eee9':'#ffdf44',1.22)
      sound.effect('pickup')
    }
  }
}
function followCamera(dt:number){
  const fast=walking?0:clamp(Math.abs(speed)/48,0,1)
  const aim=heading-turnDelta(heading,motion)*(drifting?.55:.22)
  camHeading+=turnDelta(aim,camHeading)*(1-Math.exp(-dt*(drifting?5:8.6)))
  camLift=approach(camLift,driving?.51+fast*.49:0,3.17,dt)
  cameraY=approach(cameraY,pos.y,flying?5.9:13,dt)
  const bumper=camIndex===1
  car.root.visible=!bumper
  if(bumper){
    const y=pos.y+.773+1.99*Math.sin(car.shell.rotation.x)
    camera.position.set(pos.x+Math.sin(heading)*2.119,Math.max(.48,y),pos.z-Math.cos(heading)*2.119)
    camera.rotation.set(-.021+car.shell.rotation.x*.83,-heading,car.shell.rotation.z*.43,'YXZ')
  }else{
    const orbit=camIndex===2,cinema=camIndex===3
    if(orbit&&dragId===-1){
      dragTime-=dt
      if(dragTime<=0)orbitYaw+=dt*.22
    }
    const bank=reducedMotion.matches?0:rollBank
    const a=camHeading+(orbit?orbitYaw:cinema?1.8+Math.sin(elapsed*.39)*1.22:bank*.39)
    const dx=-Math.sin(a),dz=Math.cos(a)
    const height=walking?2.19:orbit?.86+6.65*Math.sin(orbitHeight):cinema?1.85+Math.sin(elapsed*.72)*.84:2.045+camLift*2.59
    const desired=walking?4.88:orbit?6.65*Math.cos(orbitHeight):cinema?8.9+Math.sin(elapsed*.75)*1.2:6.97+camLift*1.18+fast*.64
    let length=desired
    // Sweep from the subject to the lens, accounting for the height where
    // the sight line actually crosses each wall. Ease back out after contact.
    for(const o of obstacles){
      if(Math.abs(o.x-pos.x)>o.w+12||Math.abs(o.z-pos.z)>o.d+12)continue
      const x0=(o.x-o.w-pos.x)/(dx||.00001),x1=(o.x+o.w-pos.x)/(dx||.00001)
      const z0=(o.z-o.d-pos.z)/(dz||.00001),z1=(o.z+o.d-pos.z)/(dz||.00001)
      const near=Math.max(Math.min(x0,x1),Math.min(z0,z1)),far=Math.min(Math.max(x0,x1),Math.max(z0,z1))
      if(near>=far||near<=0||near>length+.48||o.h<pos.y+.5+(height-.9)*near/desired)continue
      length=Math.max(.44,near-.48)
    }
    clearance=Math.min(length,approach(clearance,length,6,dt))
    camera.position.set(pos.x+dx*clearance,Math.max(pos.y+1.03,cameraY+height),pos.z+dz*clearance)
    if(bridge)camera.position.y=Math.max(camera.position.y,roadHeight(camera.position.x,camera.position.z)+2.45)
    if(!walking&&clearance<3.65)camera.position.y=Math.max(camera.position.y,pos.y+2.65+(3.65-clearance)*.43)
    const pitch=walking?-.19:orbit||cinema?-Math.atan2(height-.82,desired):.006-camLift*.256
    const closePitch=-Math.atan2(camera.position.y-pos.y-.8,clearance)
    camera.rotation.set(T.MathUtils.lerp(closePitch,pitch,T.MathUtils.smoothstep(clearance,1.2,4.75)),-a,
      orbit||cinema?0:-bank*.09,'YXZ')
  }
  shake=approach(shake,0,8,dt)
  if(!reducedMotion.matches)camera.position.y+=(Math.random()-.5)*(shake+(turbo?.052:0))
  const kick=reducedMotion.matches?0:landingGlow*9-Math.abs(rollBank)*8
  camera.fov=approach(camera.fov,baseFov()+fast*8+(turbo?7:0)+kick+(bumper?9:camIndex===3?-11:0),7,dt)
  camera.updateProjectionMatrix()
}

function ui(dt:number){
  updateNotice(dt)
  drawStunt(flight,link,pos.x,pos.z,-speed*Math.cos(motion))
  drawSpeed(speed*3.6,charge)
  drawStats(score,chain,walking)
  const nearest=mission<0?nextRamp(pos.x,pos.z,landed):-1
  drawMap(pos.x,pos.z,heading,[
    ...prizes.filter(p=>!p.timeout),
    {x:-16,z:21,kind:'cup'},
    ...ramps.map((r,i)=>({...r,kind:landed & (1<<i)?'cleared':'ramp'})).filter((_,i)=>i!==nearest),
    ...(nearest>=0?[{...ramps[nearest],kind:'next'}]:[]),
    ...(mission>=0?[{...gatesRoute[mission],kind:'flag'}]:[])
  ],gatesRoute[mission])
}
const loading=$('loading')
let lost=false,resumeMenu=false
function graphicsLost(){
  if(lost)return
  lost=true
  resumeMenu=resumeMenu||menu.open||driving||walking||mission>=0||sound.unlocked
  menu.close()
  input.clear()
  sound.pause(true)
  $('status').textContent='Restoring graphics…'
  $('retry').hidden=false
  loading.hidden=false
}
renderer.domElement.addEventListener('webglcontextlost',event=>{
  event.preventDefault()
  graphicsLost()
})
renderer.domElement.addEventListener('webglcontextrestored',()=>{
  resize(.79)
  lost=false
  last=performance.now()
})
let last=performance.now(),frameBudget=0,frames=0,reduced=false
function frame(now:number){
  if(!menu.open&&!document.hidden&&!lost){
    try{
      if(renderer.getContext().isContextLost())graphicsLost()
      else drawFrame(now)
    }catch(error){
      if(!renderer.getContext().isContextLost())throw error
      graphicsLost()
    }
  }
  requestAnimationFrame(frame)
}
function drawFrame(now:number){
  const delta=Math.max(.001,(now-last)*.001)
  const slow=flight?.rolling&&flight.progress<1&&mission<0&&!reducedMotion.matches
  const dt=resumeMenu?0:clamp(delta,.001,.16)*(slow?.64:1)
  last=now
  elapsed+=dt
  if(!reduced){
    frameBudget+=delta;frames++
    if(frames>=6&&driving&&frameBudget/frames>.039){
      resize(frameBudget/frames>.135?.59:.79)
      reduced=true
    }
  }
  const steps=Math.ceil(dt*90)
  for(let i=0;i<steps;i++)step(dt/steps)
  effects(dt)
  followCamera(dt)
  visibility(pos.x,pos.z)
  ui(dt)
  sound.update(Math.abs(speed),drifting,down('KeyW','ArrowUp'),turbo,walking)
  render(car.root,elapsed)
  if(!loading.hidden&&!renderer.getContext().isContextLost()){
    loading.hidden=true
    if(resumeMenu)pause(true)
    else if(sound.paused)sound.pause(false)
    resumeMenu=false
  }
}
camera.fov=baseFov()
frame(last)
