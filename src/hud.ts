import {pi,clamp} from './mesh'
import {DriftLink,Flight,StuntChain,comboWindow,linkBonus,ramps,rampLength,rings} from './stunts'
export const $=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
export const presets=['EQ · Original','EQ · Bass Boost','EQ · Mamak Lo-Fi','Music off']
export const cameras=['Chase','Bumper','Orbit','Cinematic']
export const fmt=(n:number)=>Math.round(n).toLocaleString('en-US')
const notices=$('notices')
let expiry=0
export function notify(title:string,caption='',color='#ffde40',seconds=1.7){
  expiry=seconds
  $('shout').textContent=title
  $('caption').textContent=caption
  notices.style.color=color
  notices.classList.remove('pop')
  void notices.offsetWidth
  notices.classList.add('pop')
}
export function updateNotice(dt:number){
  if(expiry>0){
    expiry-=dt
    if(expiry<=0)notices.classList.remove('pop')
  }
}
const dial=$<HTMLCanvasElement>('dial')
const dc=dial.getContext('2d',{willReadFrequently:true})!
const arc=(v:number)=>pi*(.785+v*1.43)
const spectrum=dc.createLinearGradient(-111,0,111,0)
spectrum.addColorStop(0,'#ffe17c')
spectrum.addColorStop(.42,'#ff9a57')
spectrum.addColorStop(.78,'#ff4081')
spectrum.addColorStop(1,'#ff208d')
function gauge(from:number,to:number,r:number,width:number,c:string|CanvasGradient){
  dc.beginPath()
  dc.arc(0,0,r,arc(from),arc(to))
  dc.lineWidth=width;dc.strokeStyle=c;dc.stroke()
}
let prevSpeed=-1,prevBoost=-1,prevGear=''
dial.addEventListener('contextrestored',()=>{prevSpeed=-1})
export function drawSpeed(v:number,boost:number){
  const speed=Math.round(Math.abs(v))
  const gear=v<-.8?'R':v<=.8?'N':String(clamp(Math.ceil(v/38),1,6))
  if(prevBoost!==boost)$('charge').style.width=boost+'%'
  prevBoost=boost
  if(speed===prevSpeed&&gear===prevGear&&document.fonts.status==='loaded')return
  prevGear=gear;prevSpeed=speed
  const ratio=clamp(speed/240,0,1)
  $('gear').textContent=gear
  $('speed').textContent=String(speed).padStart(3,'0')
  // Context restoration resets the drawing state, including the origin.
  dc.setTransform(2,0,0,2,dial.width/2,dial.height/2)
  dc.clearRect(-130,-130,260,260)
  gauge(0,1,119,1,'#fff8')
  gauge(0,1,111,7,'#120d26')
  dc.globalAlpha=.77
  gauge(0,1,111,4,spectrum)
  dc.globalAlpha=1
  dc.textAlign='center';dc.textBaseline='middle';dc.font='italic 800 13px Barlow, sans-serif'
  for(let i=0;i<=60;i++){
    const u=i/60,major=i%10===0,mid=i%5===0
    gauge(u-.0025,u+.0025,major?96:mid?98:100,major?16:mid?12:7,i>=45?'#ff4485':mid?'white':'#f0eaffbd')
    if(major){
      dc.fillStyle=i>=45?'#ff79ab':'#fff9fe'
      dc.fillText(String(i*4),Math.cos(arc(u))*76,Math.sin(arc(u))*76)
    }
  }
  dc.shadowBlur=15;dc.shadowColor=ratio>.63?'#ff2586':'#ffc146'
  gauge(0,Math.max(.008,ratio),111,8,spectrum)
  gauge(ratio-.004,ratio+.004,103,24,'#fff')
  dc.shadowBlur=0
}

const stats=$('stats'),chainPanel=$('chain')
export function drawStats(total:number,chain:StuntChain,walking:boolean){
  stats.hidden=total===0
  if(stats.hidden)return
  const points=fmt(total)
  if($('points').textContent!==points)$('points').textContent=points
  chainPanel.hidden=walking||chain.life===0
  if(chainPanel.hidden)return
  const banked=fmt(chain.banked)
  if($('banked').textContent!==banked)$('banked').textContent=banked
  const rate=chain.duration?'Drift & air ×'+chain.multiplier:'Next drift / air ×'+chain.next
  if($('rate').textContent!==rate)$('rate').textContent=rate
  chainPanel.style.setProperty('--life',String(chain.life/comboWindow))
}
const cue=$('ringCue')
const cursor=$('cursor')
const trick=$('trick')
const counter=$('combo')
export function drawStunt(flight:Flight|null,link:DriftLink,x:number,z:number,vz:number){
  const index=flight?.index??ramps.findIndex(r=>{
    const ahead=(r.z-z)*r.dir
    return vz*r.dir>8&&ahead>=-rampLength/2&&ahead<48&&Math.abs(r.x-x)<4.8
  })
  cue.hidden=index<0||!!(flight&&!flight.open&&!flight.hit)
  if(!cue.hidden){
    let label=''
    if(flight?.rolling)label=flight.perfect?'PERFECT!':'BARREL ROLL'
    else if(flight?.hit&&!flight.open)label='RING CLEAR!'
    if(trick.textContent!==label)trick.textContent=label
    // The centre mark is the crossing instant. The blue shoulders of
    // the gold timing zone include the early buffer and late grace.
    const eta=(rings[index].z-z)/vz
    cursor.style.left=clamp(78-eta*83,0,99)+'%'
  }
  counter.hidden=!link.active||!cue.hidden
  $('landing').hidden=!link.active
  if(!counter.hidden){
    const hint=link.committed?'Straighten up':'Link a drift'
    const text=hint+' for +'+fmt(linkBonus)
    if(counter.textContent!==text)counter.textContent=text
    counter.style.setProperty('--life',String(link.fraction))
  }
}

type Dot={x:number,z:number,kind:string,dir?:number}
const radar=$<HTMLCanvasElement>('radar')
const ctx=radar.getContext('2d',{alpha:false,willReadFrequently:true})!
export function drawMap(x:number,z:number,heading:number,dots:Dot[],target?:{x:number,z:number}){
  ctx.setTransform(2,0,0,2,radar.width/2,radar.height/2)
  ctx.fillStyle='#494365';ctx.fillRect(-100,-100,200,200)
  const scale=.89
  ctx.save()
  ctx.rotate(-heading);ctx.scale(scale,scale);ctx.translate(-x,-z)
  for(let i=-3;i<3;i++)for(let j=-3;j<3;j++){
    const ax=i*96+48,bz=j*96+48
    if(Math.abs(ax-x)>205||Math.abs(bz-z)>205)continue
    ctx.lineWidth=1.8;ctx.strokeStyle='#a99bb8';ctx.fillStyle='#100f29'
    ctx.beginPath();ctx.roundRect(ax-38,bz-38,76,76,6);ctx.fill();ctx.stroke()
    for(let r=0;r<3;r++)for(let t=0;t<3;t++){
      const q=(i+3)*39+(j+3)*27+r*11+t*3
      const bx=ax-34+r*23,bz2=bz-34+t*23
      ctx.fillStyle=['#29203f','#322446','#24203b','#1e203b','#45254d'][q%5]
      ctx.fillRect(bx,bz2,20,20)
      ctx.fillStyle='#100f29'
      ctx.fillRect(bx+(q%2)*11,bz2+(q%3)*6,9,8)
    }
  }
  ctx.setLineDash([5,5])
  ctx.lineWidth=1;ctx.strokeStyle='#cbb4c977'
  for(let i=-3;i<=3;i++){
    ctx.beginPath();ctx.moveTo(-288,i*96);ctx.lineTo(288,i*96);ctx.moveTo(i*96,-288);ctx.lineTo(i*96,288);ctx.stroke()
  }
  ctx.setLineDash([])
  ctx.strokeStyle='#ff5194';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(96,-166);ctx.lineTo(96,166);ctx.stroke()
  if(target){
    ctx.strokeStyle='#fcd33b';ctx.lineWidth=3
    ctx.setLineDash([6,5]);ctx.beginPath();ctx.moveTo(x,z)
    if(Math.abs(target.x-x)>Math.abs(target.z-z))ctx.lineTo(x,target.z)
    else ctx.lineTo(target.x,z)
    ctx.lineTo(target.x,target.z);ctx.stroke()
    ctx.setLineDash([])
  }
  ctx.restore()
  const rotate=(dx:number,dz:number)=>[(dx*Math.cos(heading)+dz*Math.sin(heading))*scale,(dz*Math.cos(heading)-dx*Math.sin(heading))*scale]
  const icons:number[][]=[]
  for(const p of dots.slice().reverse()){
    let [ax,bz]=rotate(p.x-x,p.z-z)
    const dist=Math.hypot(ax,bz)
    if((dist>89&&p.kind!=='flag'&&p.kind!=='next')||dist<14)continue
    if(dist>89){ax*=89/dist;bz*=89/dist}
    if(icons.some(([x,y])=>Math.hypot(x-ax,y-bz)<(p.kind==='rm'?13:20)))continue
    if(p.kind!=='rm')icons.push([ax,bz])
    ctx.save();ctx.translate(ax,bz)
    const cup=p.kind==='cup',ramp=p.dir!==undefined,flag=p.kind==='flag'
    if(cup||ramp||flag){
      ctx.fillStyle=p.kind==='cleared'?'#6b6a98':ramp?'#ff2686':cup?'#4ef3e9':'#ffcf33'
      ctx.strokeStyle=p.kind==='next'&&dist>89?'#fff6ad':'#100c31';ctx.lineWidth=2.7
      ctx.beginPath();ctx.arc(0,0,10.8,0,pi*2);ctx.fill();ctx.stroke()
      ctx.fillStyle=ctx.strokeStyle='#100e29'
      if(ramp){
        ctx.rotate(-heading+(p.dir===1?pi:0))
        for(const y of [-4,1]){
          ctx.beginPath();ctx.moveTo(-5,y+3.5);ctx.lineTo(0,y);ctx.lineTo(5,y+3.5);ctx.stroke()
        }
      }else if(flag){
        ctx.fillRect(-5.5,-5.5,1.7,12)
        for(let i=0;i<3;i++)for(let j=0;j<3;j++)if(!((i+j)%2))ctx.fillRect(-4.5+i*3,-5.5+j*2.66,3,2.66)
      }else{
        ctx.fillRect(-4,-2,8,8);ctx.fillRect(-5,-5,10,2);ctx.fillRect(0,-7,2,3)
      }
    }else{
      ctx.beginPath();ctx.arc(0,0,3.48,0,pi*2);ctx.fillStyle='#ffd94b';ctx.fill()
      ctx.strokeStyle='#392451';ctx.lineWidth=1;ctx.stroke()
    }
    ctx.restore()
  }
  ctx.save();ctx.shadowColor='#ff2887';ctx.shadowBlur=13
  ctx.beginPath();ctx.moveTo(0,-13);ctx.lineTo(8.9,9);ctx.lineTo(0,5.6);ctx.lineTo(-8.9,9);ctx.closePath()
  ctx.fillStyle='white';ctx.fill();ctx.strokeStyle='#ff2887';ctx.lineWidth=2.8;ctx.stroke();ctx.restore()
  // Give a pinned destination priority over north when bearings coincide.
  const [nx,nz]=rotate(0,-99)
  $('area').textContent=Math.abs(x-96)<8&&Math.abs(z)<110?'Saloma Link':Math.abs(x)>218||Math.abs(z)>220?'Jalan Duta':z<-111?'KLCC':x>64?'Ampang':x<-58?'Jalan Alor':z>87?'Pudu':'Bukit Bintang'
  if(icons.some(([x,y])=>Math.hypot(x-nx,y-nz)<20))return
  ctx.fillStyle='#080918';ctx.beginPath();ctx.arc(nx,nz,10,0,pi*2);ctx.fill()
  ctx.fillStyle='#ffd067';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='900 14px Barlow, sans-serif'
  ctx.fillText('N',nx,nz+1)
}
