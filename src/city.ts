import * as T from 'three'
import {atlas,batch,beam,box,cyl,glow,group,painted,pi,pick,plane,Point,polygon,random,range,scene} from './mesh'
import {cyan,facades,pink,shopWindows,signs} from './art'
import {label} from './myvi'
import {lampPositions} from './lighting'

export const obstacles:{x:number,z:number,w:number,d:number,h:number}[]=[]
function wall(x:number,z:number,w:number,d:number,h:number){
  obstacles.push({x,z,w:w/2,d:d/2,h})
}
const landmarks=group(scene)
function towers(){
  const tx=33,tz=-151
  for(const x of [tx-12,tx+12]){
    const g=group(landmarks,x,0,tz)
    wall(x,tz,19,19,94)
    const floor=(y:number,r:number,h:number,colour:string)=>{
      for(const a of [0,pi/4])cyl(g,colour,0,y,0,r,r,h,8).rotation.y=a
    }
    const levels=[[0,8.9,31],[31,7.92,51],[51,6.74,65],[65,5.51,75],[75,4.37,81],[81,3.1,85],[85,1.95,87]]
    for(const [b,r,t] of levels){
      floor((b+t)*.5,r,t-b,'#336187')
      for(let y=b;y<t;y+=1.16){
        cyl(g,y%4<1.2?'#c6ffff':'#88e9ff',0,y,0,r*1.038,r*1.038,.443,16)
        cyl(g,'#c1dafa',0,y+.5,0,r,r,.125,16)
      }
      for(let j=0;j<16;j++){
        const a=j*pi/8
        cyl(g,j%2?'#f9feff':'#a8dcfd',Math.cos(a)*r,(b+t)*.5,Math.sin(a)*r,.142,.142,t-b,5)
      }
      floor(t-.37,r*1.035,.73,'#edffff')
    }
    cyl(g,'#c3e7fe',0,89,0,.41,1.88,4,12)
    for(let y=87;y<91;y+=.77)cyl(g,'#fffaff',0,y,0,.68+(91-y)*.347,.68+(91-y)*.347,.29,12)
    cyl(g,'#eeffff',0,95,0,.106,.484,9)
    cyl(g,'#ff396e',0,99.6,0,.32,.32,.8)
    glow(g,'#ff2266',0,99.8,0,4.7)
    glow(g,'#49b9fe',0,75,5,27,49)
  }
  box(landmarks,'#8bbeea',tx,45,tz,22,2.91,3.55)
  for(const y of [43.5,45,46.5])box(landmarks,'#effffa',tx,y,tz,22,.468,4.12)
  for(let j=-5;j<=5;j++)box(landmarks,'#254873',tx+j,45,tz+1.795,.11,2.37,.28)
  for(const s of [-1,1])beam(landmarks,'#c6faff',[tx,43,tz+1.72],[tx+11*s,26,tz+1.72],.39)
  const kl=group(landmarks,-43,0,-122)
  wall(-43,-122,10,10,71)
  cyl(kl,'#fbbff0',0,25,0,1.789,2.44,50,16)
  cyl(kl,'#ff58b1',0,50,0,6.84,1.8,7.21,24)
  cyl(kl,'#6f3d8c',0,56,0,6.26,6.84,5.3,24)
  for(let j=0;j<10;j++)cyl(kl,j%2?'#ffe2e7':'#ff6198',0,49+j,0,j<5?3.95+j*.78:7.05,j<5?3.51+j*.78:7.12,.51,24)
  cyl(kl,'#ffdad0',0,59,0,3.2,7,2.24,24)
  cyl(kl,'#ff58a7',0,62,0,1.03,2.05,4)
  for(let i=0;i<8;i++)cyl(kl,i%2?'#fff6fa':'#ff1c6b',0,65+i*1.48,0,.71-i*.075,.8-i*.075,1.5)
  glow(kl,'#ff1878',0,55,6,25)
  glow(kl,'#ff2f7e',0,76,0,5)
  batch(landmarks)
}

const roadSigns= ['←  KLCC     2 km','Jln. Bukit Bintang  ↑','←  Jln. Sultan Ismail','Pusat Bandar  ↑'].map(s=>label(s,'white','#075998','bold 66px sans-serif',768,112))
function boulevard(g:T.Group,x:number,z:number,s:number,close:boolean){
  const pole=group(g,x,0,z)
  cyl(pole,'#100f27',0,3.44,0,.062,.13,6.92,8)
  cyl(pole,'#43315c',0,.56,0,.18,.215,1.12,8)
  beam(pole,'#2a2046',[0,6.73,0],[-s*.76,7.6,0],.07)
  beam(pole,'#493475',[-s*.76,7.6,0],[-s*2.88,7.84,0],.066)
  box(pole,'#443353',-s*2.9,7.8,0,1.52,.182,.48)
  const bulb=box(pole,'#ffb655',-s*2.91,7.68,0,1.495,.077,.45)
  lampPositions.push(bulb.getWorldPosition(new T.Vector3()))
  if(close){
    glow(pole,'#ff993f',-s*2.9,7.59,.05,9.9,8.7)
    glow(pole,'#ffcf8e',-s*2.93,7.55,.062,4.9,1.19)
  }
}
function palm(g:T.Group,x:number,z:number,h:number,detailed:boolean){
  const tree=group(g,x,0,z,range(-.35,.35))
  const bend=range(-1.1,1.1)
  beam(tree,'#241538',[0,0,0],[bend*.38,h*.7,0],.244,7,.152)
  beam(tree,'#382149',[bend*.38,h*.7,0],[bend,h,0],.16,7,.12)
  const crown=group(tree,bend,h,0)
  for(let j=0;j<(detailed?17:11);j++){
    const a=(j*2.4),r=range(2.24,4.4),dy=range(-2.68,1.33)
    const leaf=group(crown,0,0,0,a)
    const point=(t:number):Point=>[t*r,Math.sin(t*pi)*1.17+t*dy,0]
    const tone=pick(['#095463','#073950','#085252','#137366','#11756e','#13385b'])
    const count=detailed?12:5
    for(let i=0;i<count;i++){
      const t=(i+.5)/count,width=Math.sin(t*pi)*.4
      const [xx,yy]=point(t)
      for(const s of [-1,1]){
        polygon(leaf,s===1?tone:'#092d47',[point(i/count),point((i+1.16)/count),[xx+.39,yy-width*1.19,width*s],[xx+.118,yy-width*.782,width*.99*s]])
      }
    }
  }
}
function signal(g:T.Group,x:number,z:number,s:number){
  const pole=group(g,x,0,z)
  cyl(pole,'#1e1938',0,3.199,0,.085,.117,6.4)
  box(pole,'#201832',-s*3.725,6.39,0,7.52,.129,.134)
  for(const t of [2,4])box(pole,'#201832',-s*t,5.29,0,.048,2.19,.048)
  plane(pole,pick(roadSigns),-s*3.35,4.071,.158,4.25,.732,0)
  for(const dx of [-s*7.31,-s*.28]){
    const head=group(pole,dx,dx===-s*.28?3.8:5.75,0,0)
    box(head,'#0a061a',0,0,0,.59,1.573,.61)
    for(let k=0;k<3;k++)cyl(head,['#5a1634','#4e3020','#53ffba'][k],0,.49-.49*k,.337,.181,.18,.09,12).rotation.x=pi/2
    glow(head,'#10ff8c',0,-.49,.45,1.84)
  }
}
function mamak(g:T.Group){
  for(let j=0;j<4;j++){
    const a=group(g,-16.5,0,19+j*3.44)
    cyl(a,'#c92a55',0,.938,0,.796,.796,.1)
    cyl(a,'#aca6af',0,.47,0,.067,.067,.87)
    cyl(a,'#f0b24b',.4,1.11,0,.066,.053,.23)
    for(let k=0;k<3;k++){
      const chair=group(a,0,0,0,k*pi*.67)
      const color=k===0?'#127af8':'#ff1543'
      box(chair,color,0,.58,1.04,.535,.068,.49)
      box(chair,color,0,.838,1.264,.535,.497,.066)
      for(const s of [-1,1])for(const t of [-1,1])box(chair,color,s*.217,.348,1.04+t*.18,.063,.459,.065)
    }
  }
}
const districts:{x:number,z:number,street:T.Group,skyline:T.Group}[]=[]
export function visibility(x:number,z:number){
  for(const part of districts){
    const d=Math.hypot(x-part.x,z-part.z)
    part.street.visible=d<179
    part.skyline.visible=d<339
  }
}
export function createCity(){
  const signsList=signs(),windows=facades(),shops=shopWindows()
  atlas(windows,4,4,512,1024)
  atlas(signsList.slice(0,4),2,2,1024,512)
  atlas([...signsList.slice(4),...shops],4,4,1024,256)
  towers()
  function building(g:T.Group,x:number,z:number,w:number,h:number,d:number,neon:boolean){
    wall(x,z,w,d,h)
    const b=group(g,x,0,z)
    const tex=pick(windows)
    box(b,'#191534',0,h-.1,0,w-.04,.202,d-.04)
    for(const s of [-1,1]){
      const n=Math.ceil(h/44)
      for(let j=0;j<n;j++){
        plane(b,tex,0,h/n*(j+.5),s*d/2,w,h/n,s===1?0:pi)
        plane(b,tex,s*w/2,h/n*(j+.5),0,d,h/n,pi/2*s)
      }
    }
    if(neon){
      const c=pick([cyan,'#427dff','#d254ff',pink,'#b351ff'])
      box(b,c,0,h,0,w+.19,.229,d+.19)
      if(random()>.46)for(const s of [-1,1]){
        box(b,c,s*w/2,h/2,d/2,.145,h,.145)
        box(b,c,s*w/2,h/2,-d/2,.145,h,.145)
      }
    }
    box(b,'#14142f',0,h+.611,0,w*.66,1.33,d*.65)
    if(h>32){
      cyl(b,'#15172b',0,h+2.87,0,.073,.196,5,5)
      box(b,'#ff2d6e',0,h+5.5,0,.341,.489,.347)
    }
  }
  function ad(g:T.Group,x:number,y:number,z:number,ry:number,index:number,w:number,h:number){
    const b=group(g,x,y,z,ry)
    box(b,'#100b25',0,0,0,w+.22,h+.2,.37)
    plane(b,signsList[index],0,0,.205,w,h)
    for(const s of [-1,1])box(b,'#151329',s*w*.31,-h*.67,0,.135,h*.49,.145)
    glow(b,[pink,'#ff8921',cyan,pink][index],0,0,.55,w*1.49,h*1.67)
  }
  for(let a=-3;a<3;a++)for(let b=-3;b<3;b++){
    const cx=a*96+48,cz=b*96+48
    const block=group(scene),skyline=group(scene)
    districts.push({x:cx,z:cz,street:block,skyline})
    const close=Math.abs(cx)<98&&Math.abs(cz)<171
    box(block,'#322b50',cx,.052,cz,70,.12,70)
    for(let side=0;side<4;side++){
      const facade=group(block,cx,0,cz,side*pi/2)
      box(facade,'#9893a6',0,.105,34.946,70,.159,.167)
      if(close)for(let i=0;i<35;i++)box(facade,i%2?'#242038':'#e3a746',i*2-34,.112,35.044,2,.191,.089)
    }
    const central=Math.abs(cx)===48
    for(let k=0;k<3;k++)for(let l=0;l<3;l++){
      const x=cx+(k-1)*19,z=cz+(l-1)*19
      const main=central&&Math.abs(x)<39
      if(z===-144&&x>0&&x<66 || z===-125&&x===-48)continue
      const ht=main&&z>-170&&z<95?range(7,13.5):range(13,close?49:72)
      const special=(x===-29&&z===29)
      building(skyline,x,z,range(15,18.66),ht,range(14,18.33),random()>.48)
      if(k!==1){
        const s=k===0?-1:1
        const shop=group(block,x+s*9.1,0,z,s*pi/2)
        box(shop,'#251438',0,2.416,0,18.93,4.83,1.995)
        plane(shop,pick(shops),0,1.568,1.023,18.64,2.911)
        plane(shop,signsList[special?6:Math.floor(range(4,signsList.length))],0,3.927,1.042,15.92,1.767)
        box(shop,pick([cyan,pink,'#ffb535','#f9484a']),0,3.022,1.286,18.97,.085,.513)
        box(shop,'#422349',0,3.08,1.208,18.94,.168,1.409)
        for(const dx of [-9.29,-3.1,3.1,9.29])box(shop,'#332649',dx,1.58,1.11,.238,3.11,.26)
        if(main&&z!==29&&z!==-29&&l!==1)ad(block,x+s*11,7.5,z,s*(l===0?2.112:1.015),Math.floor(range(0,4)),8.66,4.27)
      }
      if(l!==1){
        const s=l===0?-1:1
        const shop=group(block,x,0,z+s*9.42,s===1?0:pi)
        box(shop,'#231b3d',0,2.72,0,18.98,5.44,1.23)
        plane(shop,pick(shops),0,1.859,.642,18.51,3.59)
        plane(shop,signsList[Math.floor(range(4,14))],0,4.497,.661,16.965,1.54)
        box(shop,pick([cyan,pink,'#aa46fa']),0,3.625,.84,18.92,.108,.641)
        if(k===1&&random()>.38)ad(block,x,8,z+s*11,s===1?0:pi,Math.floor(range(0,4)),9.21,4.8)
      }
    }
    for(const s of [-1,1]){
      const x=cx+s*34.3,z=cz+s*34.3
      for(const t of [-1,1]){
        boulevard(block,x,cz+t*21+(cx===-48&&cz===48&&s===1&&t===-1?6.3:0),-s,close)
        if(close){
          const pole=group(block,cx+t*26,0,z,pi/2)
          boulevard(pole,0,0,s,true)
        }
      }
      for(const dz of [-30,1,31]){
        const pz=cz+dz
        if(Math.abs(x)<17&&(pz===18||pz===-17))continue
        palm(block,x-s*.65,pz,range(6.8,11.37),close&&Math.abs(x)<18)
      }
      if(Math.abs(cx)<150&&Math.abs(cz)<150)signal(block,x,cz-s*34.5,-s)
    }
    if(cx===-48&&cz===48){
      ad(block,-15.8,6.45,20.05,.939,0,7.89,4.46)
      mamak(block)
      palm(block,-13.94,30.56,8.5,true)
    }
    if(cx===48&&cz===48){
      ad(block,15.65,7.55,15.55,-.81,1,9.323,5.22)
      palm(block,14.694,25.8,8.65,true)
    }
    if(cx===48&&cz===-48)ad(block,18.71,8.468,-18.98,-.419,2,10.61,5.757)
    if(cx===-48&&cz===-48)ad(block,-19.1,8.642,-18.59,.367,3,9.777,5.747)
    batch(block);batch(skyline)
  }

  const bg=group(scene)
  for(let i=0;i<4;i++){
    for(let j=-10;j<11;j++){
      const x=j*33,z=range(325,384)
      const h=range(31,137)
      building(bg,i%2?(i===1?z:-z):x,i%2?x:(i===2?z:-z),range(21,32),h,range(22,29),true)
    }
  }
  batch(bg)
  // Additional office towers frame the view down the central avenue.
  const edge=group(scene)
  for(const [x,z,w,h] of [[-62,-74,24,58],[-76,-34,21,68],[71,-31,22,51],[66,-74,19,71],[-30,-188,14,52],[19,-228,23,70]]){
    building(edge,x,z,w,h,16,true)
  }
  batch(edge)
}
