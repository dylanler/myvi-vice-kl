import * as T from 'three'
import {art,batch,beam,box,clamp,cyl,glow,group,mesh,painted,pi,pick,plane,polygon,range,scene} from './mesh'
import {label} from './myvi'
import {cyan,pink} from './art'

export const ramps=[
  {x:-3.15,z:-46,dir:-1},{x:9.1,z:64,dir:1},
  {x:-99.15,z:45,dir:-1},{x:-184,z:-139,dir:1},
  {x:183,z:145,dir:-1},{x:195,z:-68,dir:1},
  {x:284,z:-36,dir:-1},{x:-291,z:144,dir:-1}
]
export const rampLength=12, rampHeight=3.25
export function roadHeight(x:number,z:number){
  if(Math.abs(x-96)>6.48)return 0
  return clamp((166-Math.abs(z))*.139,0,7.5)
}
const gates:T.Group[]=[]
const lamps:T.Mesh[]=[]
export function tollLight(up:number){
  gates.forEach((barrier,i)=>{
    barrier.rotation.z=up*1.48
    ;(lamps[i].material as T.MeshBasicMaterial).color.set(up>.1?'#49ffc0':'#ff184e')
  })
}
const money=painted(art(256,256,c=>{
  let gr=c.createLinearGradient(35,0,210,256)
  gr.addColorStop(0,'#fff271');gr.addColorStop(.5,'#ff9904');gr.addColorStop(1,'#ffc12a')
  c.fillStyle=gr;c.fillRect(0,0,256,256)
  c.strokeStyle='#fff69d';c.lineWidth=12;c.beginPath();c.arc(128,128,111,0,pi*2);c.stroke()
  c.fillStyle='#bb5100';c.textBaseline='middle';c.textAlign='center';c.font='900 117px "Barlow Condensed"';c.fillText('RM',128,134)
  c.fillStyle='#fffadd';c.fillText('RM',128,127)
}))
export type Prize={x:number,z:number,kind:string,mesh:T.Group,timeout:number}
export const prizes:Prize[]=[]
function prize(x:number,z:number,teh=false){
  const g=group(scene,x,1.28,z)
  if(teh){
    cyl(g,'#fe942a',0,.03,0,.457,.315,1.1,16)
    cyl(g,'#ffedbf',0,.53,0,.463,.463,.19,16)
    cyl(g,'#08fbf8',0,.671,0,.531,.531,.11,16)
    beam(g,'#ff4392',[0,.67,.15],[.159,1.143,.15],.047)
    for(let i=0;i<2;i++)plane(g,label('TEH AIS','#512240','#ffc637','900 94px "Barlow Condensed"'),0,.06,(i?.429:-.429),.731,.318,i?0:pi)
    glow(g,cyan,0,.11,0,3.978)
  }else{
    cyl(g,'#ffcb40',0,0,0,.632,.632,.103,32).rotation.x=pi/2
    for(const s of [-1,1])mesh(g,new T.CircleGeometry(.617,32),money,0,0,s*.056).rotation.y=s<0?pi:0
    glow(g,'#ffb212',0,0,0,3.57)
  }
  batch(g)
  prizes.push({x,z,kind:teh?'cup':'rm',mesh:g,timeout:0})
}
export function setupStreets(){
  const groupStatic=group(scene)
  const deck=group(groupStatic,96,0,0)
  const sign=label('↑  LEBUHRAYA KL','#fff','#067161','bold 82px Arial',840)
  const chevrons=painted(art(256,512,c=>{
    c.fillStyle='#1c1848';c.fillRect(0,0,256,512)
    for(let y=0;y<512;y+=150){
      c.strokeStyle='#fc2a80';c.lineWidth=48
      c.beginPath();c.moveTo(0,y+92);c.lineTo(128,y+14);c.lineTo(256,y+92);c.stroke()
      c.strokeStyle='#fff5b0';c.lineWidth=16;c.stroke()
    }
  }))
  box(deck,'#313157',0,7.24,0,13,.519,224.086)
  box(deck,'#ffd887',0,7.514,0,.144,.021,224.086)
  for(let z=-105;z<112;z+=35)box(deck,'#2c2253',0,3.48,z,1.218,6.971,1.393)
  for(const s of [-1,1]){
    const slope=group(deck,0,3.75,s*139.02)
    slope.rotation.x=s*Math.atan(.139)
    box(slope,'#313157',0,-.239,0,13,.477,54.486)
    box(slope,'#ffd887',0,.011,0,.144,.019,54.486)
    for(const m of [-1,1]){
      box(slope,'#171335',m*6.55,.372,0,.186,.762,54.486)
      box(slope,cyan,m*6.55,.79,0,.207,.054,54.486)
    }
    box(deck,'#171335',s*6.55,7.84,0,.186,.761,224)
    box(deck,cyan,s*6.55,8.248,0,.209,.058,224)
    for(let z=-107;z<112;z+=28){
      box(deck,'#0f1137',s*6.54,10.35,z,.154,5.86,.154)
      box(deck,'#caeeff',s*5.58,13.21,z,2.15,.144,.274)
      glow(deck,cyan,s*5.58,13.15,z,3.51)
    }
    plane(deck,sign,0,5.1,s*164,11,1.72,s===1?0:pi)
    for(const m of [-1,1])cyl(deck,'#26203e',m*5.01,2.558,s*164,.13,.13,5.1)
  }
  for(const r of ramps){
    const g=group(groupStatic,r.x,0,r.z,r.dir===-1?0:pi)
    const h=rampHeight,l=rampLength/2
    polygon(g,'#181943',[[-3,0,l],[3,0,l],[3,h,-l],[-3,h,-l]])
    for(const s of [-1,1]){
      polygon(g,'#392159',[[s*3,0,l],[s*3,0,-l],[s*3,h,-l]])
      beam(g,pink,[s*3,0,l],[s*3,h,-l],.112)
      glow(g,pink,s*3,h,-l,3.75)
    }
    box(g,'#150f2a',0,h/2,-l,6,h,.085)
    plane(g,chevrons,0,h*.5+.026,0,5.87,Math.hypot(rampLength,h)).rotation.x=-pi/2+Math.atan(h/rampLength)
  }
  const booth=group(groupStatic,0,0,-150)
  box(booth,'#2d2762',0,5.72,0,26.8,.782,7.236)
  box(booth,'#51e9fb',0,6.15,0,26.93,.131,7.293)
  const tag=label('SmartTAG','#031543','#ffcd05','italic bold 91px Arial')
  const rfid=label('RFID','#fff','#0a54aa','italic bold 106px Arial')
  for(let i=0;i<4;i++){
    const x=-9.45+i*6.3
    for(const s of [-1,1]){
      plane(booth,i%2?rfid:tag,x,5.5,s*3.685,5.762,1.66,s===1?0:pi)
      box(booth,'#fafaed',x,5.248,s*2,3.43,.064,.346)
    }
    box(booth,'#4e578b',x-3.15,2.691,0,.504,5.315,5.273)
    box(booth,'#222339',x-3,1.202,0,.68,2.195,2.48)
    box(booth,'#ffbd1a',x-3,.708,3.046,.522,1.433,.457)
    const barrier=group(scene,x-2.855,1.231,-146.878)
    gates.push(barrier)
    for(let k=0;k<10;k++)box(barrier,k%2?'#f60835':'#fffadc',.269+k*.546,0,0,.55,.17,.127)
    batch(barrier)
    lamps.push(box(scene,new T.MeshBasicMaterial({color:'#ff3366'}),x,4.198,-146.413,.984,.401,.541))
  }
  box(booth,'#4e578b',12.6,2.691,0,.504,5.315,5.273)
  batch(groupStatic)
  prize(-9.4,22);prize(-9.4,15);prize(-9.4,8)
  prize(-3.15,-24,true);prize(-3.15,-87)
  prize(8.97,-38,true);prize(-40,3.1,true);prize(-69,3.1)
  prize(48,-3.1);prize(64,-3.1);prize(80,-3.1)
  for(let k=-2;k<=2;k++)for(let l=-2;l<=2;l++){
    if(k!==0)prize(k*96-3.15,l*96+23,(k+l)%2===0)
    if(l!==0)prize(k*96+45,l*96-3.15,(k+l)%3===0)
  }
}

const paints=['#88a4d6','#e8295d','#826fea','#1b9fdf','#ead4c9','#108b96']
const grab=label('Grab','#fff','#0eb55f','bold 112px Arial')
const rapid=label('rapidKL','#0659ab','#fffbef','italic bold 108px Arial')
const transit=label('KL SENTRAL','#ffcc33','#0e0d29','bold 99px "Barlow Condensed"')
function trafficModel(type:string){
  const g=group(scene)
  const bus=type==='RapidKL',bike=type==='Grab',sedan=type==='Bezza'
  const paint=pick(paints)
  if(bike){
    cyl(g,'#0ba259',0,.91,0,.237,.176,.721)
    cyl(g,'#262344',0,1.455,0,.248,.242,.354)
    box(g,'#373851',0,.47,0,.438,.473,1.318)
    box(g,'#0eb55f',0,.972,.496,.721,.682,.662)
    plane(g,grab,0,.961,.842,.659,.268)
    for(const s of [-1,1]){
      cyl(g,'#090824',0,.267,s*.601,.264,.264,.14).rotation.z=pi/2
      box(g,s===1?'#ff2637':'#feffdf',0,.615,s*.683,.326,.219,.118)
    }
  }else if(bus){
    box(g,'#e8e6eb',0,1.78,0,2.531,2.965,9.779)
    box(g,'#282144',0,2.245,0,2.551,1.47,9.79)
    box(g,'#1779ce',0,.614,0,2.56,.554,9.812)
    box(g,'#e61d46',0,1.201,0,2.563,.227,9.83)
    for(const s of [-1,1]){
      plane(g,rapid,s*1.29,.775,0,2.86,.832,s*pi/2)
      plane(g,transit,0,2.686,s*4.905,2.22,.469,s===1?0:pi)
      for(let j=-4;j<=4;j++)box(g,'#111125',s*1.277,2.243,j,.035,1.506,.078)
    }
  }else{
    box(g,paint,0,.569,0,1.843,.836,sedan?4.217:3.873,.166)
    box(g,'#191732',0,1.094,.145,1.672,.788,sedan?2.5:2.891,.226)
    box(g,paint,0,1.449,.19,1.56,.163,sedan?2.055:2.471,.081)
    box(g,'#15102b',0,.244,0,1.85,.172,sedan?4.174:3.838)
    for(const s of [-1,1]){
      box(g,paint,s*.784,1.135,.15,.145,.656,.102)
      box(g,'#151328',0,.702,s*(sedan?2.11:1.936),.605,.156,.023)
    }
  }
  for(const s of [-1,1]){
    const w=bus?1.11:.661,l=bus?4.94:sedan?2.119:1.946
    if(!bike){
      for(const t of [-1,1]){
        const z=t*(bus?2.964:1.278)
        cyl(g,'#0c0b20',s*(bus?1.248:.877),.33,z,.336,.336,.126,12).rotation.z=pi/2
        cyl(g,'#6d6983',s*(bus?1.315:.947),.331,z,.172,.172,.037,8).rotation.z=pi/2
      }
      box(g,'#ff1b3c',s*w,.781,l,.418,.222,.097)
      box(g,'#ffefcf',s*w,.781,-l,.442,.163,.082)
    }
    glow(g,'#81caff',s*(bike?.02:w),.78,bike?-.777:-l-.169,bike?1.273:3.99,1.967)
    glow(g,'#ff072a',s*(bike?.02:w),.794,bike?.831:l+.184,bike?.779:2.66,1.72)
  }
  batch(g)
  return g
}
export type Driver={mesh:T.Group,road:number,horizontal:boolean,dir:number,speed:number,lane:number,offset:number,yieldTime:number,kind:string}
export const traffic:Driver[]=[]
export function setupTraffic(){
  const add=(kind:string,road:number,horizontal:boolean,dir:number,along:number,lane:number)=>{
    const m=trafficModel(kind)
    m.position.set(horizontal?along:road+dir*lane,0,horizontal?road-dir*lane:along)
    traffic.push({mesh:m,road,horizontal,dir,lane,offset:0,speed:range(8,15),yieldTime:0,kind})
  }
  add('Axia',0,false,-1,2,9.3)
  add('Bezza',0,false,1,12,9.15)
  add('Grab',0,false,1,-6,3.2)
  add('Axia',0,false,-1,-19,3.15)
  add('RapidKL',0,true,-1,18,8.9)
  add('Bezza',0,true,1,-26,3.05)
  for(let i=-3;i<=3;i++)for(const horizontal of [false,true])for(let j=0;j<4;j++){
    if(i===0&&j===1)continue
    const at=range(-288,288)
    add(pick(['Grab','Axia','Bezza','Axia','RapidKL']),i*96,horizontal,j%2?-1:1,Math.abs(at)<65&&i===0?at+160:at,j<2?3.15:9.15)
  }
}
