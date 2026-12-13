import * as T from 'three'
import { art, painted, pi, pick, range, random } from './mesh'

export const pink='#ff2586',cyan='#23ecff'
type Ctx=CanvasRenderingContext2D
function tube(c:Ctx,path:Path2D,color:string,r=11){
  c.strokeStyle=color;c.lineWidth=r*1.78;c.shadowColor=color;c.shadowBlur=28
  for(let i=0;i<2;i++)c.stroke(path)
  c.strokeStyle='#fffaee';c.shadowBlur=4;c.lineWidth=r*.66;c.stroke(path)
  c.shadowBlur=0
}
function border(c:Ctx,x:number,y:number,w:number,h:number,r:number,color:string){
  const p=new Path2D()
  p.roundRect(x,y,w,h,r)
  tube(c,p,color,7)
}
function neon(c:Ctx,text:string,x:number,y:number,size:number,color:string,maxWidth:number,fill='#fff9ea'){
  c.save()
  c.textAlign='center';c.textBaseline='middle';c.font='900 '+size+'px "Barlow Condensed", sans-serif'
  c.fillStyle=color;c.shadowColor=color;c.shadowBlur=19
  for(let i=0;i<3;i++)c.fillText(text,x,y,maxWidth)
  c.shadowBlur=6;c.fillStyle=fill;c.fillText(text,x,y,maxWidth)
  c.restore()
}
function drink(c:Ctx,x:number,y:number,scale:number,color:string){
  c.save();c.translate(x,y);c.scale(scale,scale);c.rotate(.151)
  const liquid=new Path2D('M-98 -80L96 -80L69 119L-69 119Z')
  c.fillStyle='#fc782c';c.fill(liquid)
  c.lineJoin='round';c.lineCap='round'
  tube(c,new Path2D('M-121 -130L-78 131L78 131L121 -130ZM-132 -131L-124 -163L124 -163L132 -131ZM32 -164L53 -226L118 -243'),color,11)
  tube(c,new Path2D('M-94 -63Q-62 -82 -10 -57T92 -65M-64 -30L-53 62'),color,8)
  c.fillStyle='#ffe2a3'
  for(const [x1,y1] of [[5,28],[-23,-18],[42,-18],[-21,75]]){
    c.save();c.translate(x1,y1);c.rotate(.45);c.fillRect(-16,-16,32,32);c.restore()
  }
  c.restore()
}
export function signs(){
  const list=[
    art(1024,512,c=>{
      c.fillStyle='#250b35';c.fillRect(0,0,1024,512)
      border(c,26,23,972,466,43,pink)
      c.save();c.translate(182,255)
      c.lineCap='round';c.lineJoin='round'
      tube(c,new Path2D('M-93 -31L89 -31L89 64Q89 122 34 122L-40 122Q-93 122 -93 67ZM89 -19C179 -26 166 83 89 79M-103 151H120'),cyan)
      tube(c,new Path2D('M-51 -77C-5 -120 -93 -129 -45 -174M15 -77C53 -127 -23 -128 21 -182M70 -75C111 -115 36 -128 83 -164'),pink,9)
      c.restore()
      neon(c,'MAMAK',646,154,211,'#ff1474',638,'#ffecfc')
      neon(c,'24 JAM',636,359,176,'#fe8c00',528,'#fff48b')
      for(const x of [377,906])tube(c,new Path2D('M'+x+' 328h49m-49 37h49'),pink,6)
    }),
    art(1024,512,c=>{
      const gr=c.createLinearGradient(0,0,890,485);gr.addColorStop(0,'#651446');gr.addColorStop(.75,'#240b54')
      c.fillStyle=gr;c.fillRect(0,0,1024,512)
      border(c,27,23,970,466,25,'#ff9818')
      drink(c,785,299,.994,'#ff9b35')
      c.save();c.translate(317,248);c.rotate(-.059);c.transform(1,0,-.1,1,0,0)
      neon(c,'TEH',0,-99,210,pink,437)
      neon(c,'TARIK',0,83,215,'#ff9200',527,'#fff475')
      c.restore()
    }),
    art(1024,512,c=>{
      c.fillStyle='#130b35';c.fillRect(0,0,1024,512)
      border(c,23,24,978,457,21,cyan)
      tube(c,new Path2D('M395 196L357 71L455 142L513 48L580 142L670 71L626 196ZM404 221H621'),'#ffb901',11)
      neon(c,'MYVI KING',511,337,193,'#d621ff',905)
    }),
    art(1024,512,c=>{
      c.fillStyle='#360929';c.fillRect(0,0,1024,512)
      border(c,19,21,984,469,33,'#ff4747')
      neon(c,'KOPI',512,137,210,'#ff671d',695)
      neon(c,'K A W',512,331,195,'#fa183c',804)
      tube(c,new Path2D('M148 432H875'),'#ffa727')
    })
  ]
  const shops=[
    ['BUKIT BINTANG',cyan],['SELAMAT DATANG',pink],['MAMAK 24 JAM','#ff7516'],
    ['NASI LEMAK','#23f5c3'],['KOPITIAM','#ff9438'],['KEDAI TAYAR','#ff384f'],
    ['KL MIDNIGHT','#bc28ff'],['TEH TARIK','#ff6241'],['PETRONAS','#04eecc'],
    ['JALAN ALOR',pink],['RapidKL','#429cff']
  ]
  for(const [text,color] of shops){
    list.push(art(1024,192,c=>{
      const face=c.createLinearGradient(0,0,0,192)
      face.addColorStop(0,'#2c1a43');face.addColorStop(.48,'#100d25');face.addColorStop(1,'#1c1232')
      c.fillStyle=face;c.fillRect(0,0,1024,192)
      border(c,16,16,992,160,13,color)
      const transit=text==='RapidKL',fuel=text==='PETRONAS'
      if(transit||fuel){
        const x=transit?305:256
        c.save();c.translate(x,92)
        if(fuel){
          tube(c,new Path2D('M0 -61Q-79 25 -20 51Q28 69 40 21Q44 3 0 -61Z'),color,6)
          c.fillStyle=color;c.beginPath();c.arc(0,14,18,0,pi*2);c.fill()
        }else{
          tube(c,new Path2D('M-67 -18L25 -18L3 -44M45 14L-42 14L-14 38'),'#ff2261',8)
        }
        c.restore()
      }else{
        for(const x of [73,909]){
          for(let i=0;i<3;i++)tube(c,new Path2D('M'+(x+i*16)+' 121l17 -52'),color,5)
        }
      }
      neon(c,text,transit||fuel?573:512,91,130,color,transit||fuel?465:711)
      c.fillStyle='#f0eeff0e';c.beginPath();c.moveTo(22,22);c.lineTo(1001,22)
      c.lineTo(1001,52);c.lineTo(22,93);c.fill()
      for(const x of [37,987])for(const y of [35,157]){
        c.fillStyle='#a2a2bc';c.beginPath();c.arc(x,y,3,0,pi*2);c.fill()
      }
    }))
  }
  return list.map(tex=>painted(tex))
}

export function facades(){
  return Array.from({length:12},(_,i)=>{
    const texture=art(512,1024,c=>{
      const bg=pick(['#101438','#131333','#0e1233','#181640','#131134'])
      c.fillStyle=bg;c.fillRect(0,0,512,1024)
      const cols=pick([7,9,12,14,16]),rows=pick([13,19,22,24])
      const w=512/cols,h=1024/rows
      const tones=[['#7597ff','#4993d5','#5b7eca','#ffd2a0'],['#d56cdf','#f4a67c','#adb1ff','#8848f4'],['#ffde8a','#b17683','#fcb788','#817dc4'],['#44c0f3','#709fff','#38b6db','#e2b1ff']][i%4]
      for(let y=0;y<rows;y++){
        const lit=random()
        for(let x=0;x<cols;x++){
          const on=random()<(lit>.68?.58:.26)
          c.fillStyle=on?pick(tones):pick(['#212250','#273264','#182046','#1b1740'])
          c.globalAlpha=range(.43,1)
          const dh=h*(i%2?.54:.76)
          c.fillRect(w*x+2,h*y,w-(i%3?5:13),dh)
          if(on){
            c.fillStyle=bg;c.globalAlpha=.52
            c.fillRect(w*x+3,h*y+dh*.35,w-6,dh*.65)
            if(i%3)c.fillRect(w*x+w*.52,h*y,2,dh)
            c.fillStyle='#fff1df';c.globalAlpha=.55
            c.fillRect(w*x+w*.31,h*y+1,w*.31,1.6)
            c.fillStyle='#080821';c.globalAlpha=.72
            if((x*7+y*13+i)%3){
              c.fillRect(w*x+w*.16,h*y+dh*.72,w*.17,dh*.28)
              c.fillRect(w*x+2,h*y+dh*.82,w*.68,dh*.18)
            }
          }
        }
        c.fillStyle='#090c27';c.globalAlpha=.75;c.fillRect(0,h*y-4,512,4)
        c.fillStyle='#55608a';c.globalAlpha=.33;c.fillRect(0,h*y-1,512,1)
      }
      const sheen=c.createLinearGradient(0,0,512,0)
      sheen.addColorStop(0,'#91578d4d');sheen.addColorStop(.14,'#9058981a')
      sheen.addColorStop(.45,'#06081842');sheen.addColorStop(1,'#020519ad')
      c.globalAlpha=1;c.fillStyle=sheen;c.fillRect(0,0,512,1024)
      for(let x=0;x<512;x+=w*(i%3?3:1)){
        c.fillStyle='#080b22';c.fillRect(x,0,3,1024)
        c.fillStyle='#535477';c.fillRect(x+3,0,1,1024)
      }
    })
    texture.wrapS=texture.wrapT=T.RepeatWrapping
    return painted(texture)
  })
}

export function shopWindows(){
  return Array.from({length:5},(_,i)=>painted(art(1024,256,c=>{
    const top=['#ff9d4b','#fd467c','#6874ec','#ffc372','#28b7cb'][i]
    const grad=c.createLinearGradient(0,0,0,256)
    grad.addColorStop(0,'#372647');grad.addColorStop(.31,top);grad.addColorStop(1,'#291942')
    c.fillStyle=grad;c.fillRect(0,0,1024,256)
    // Backlit shop interiors with rows of bottles, shelf lips and pendant lights.
    for(let j=0;j<6;j++){
      const start=10+j*170
      if(j%3!==1){
        c.fillStyle='#211736c2';c.fillRect(start,77,150,123)
        for(let y=107;y<206;y+=30){
          for(let k=0;k<14;k++){
            const x=start+3+10*k,h=range(9,25)
            c.fillStyle=pick([top,'#258a9b','#c04250','#fd734e','#ebca79','#c7b196'])
            c.fillRect(x,y-h,8,h);c.fillRect(x+2,y-h-3,4,3)
            c.fillStyle='#ffefc299';c.fillRect(x,y-h*.7,8,h*.36)
          }
          c.fillStyle='#150e28';c.fillRect(start,y,149,5)
          c.fillStyle=top;c.fillRect(start,y,149,1.5)
        }
      }else{
        c.fillStyle='#22152d';c.fillRect(start+78,10,2,59)
        c.beginPath();c.arc(start+79,69,19,pi,2*pi);c.fill()
        c.fillStyle='#fff5c9';c.fillRect(start+66,68,26,4)
        c.fillStyle='#17152f';c.fillRect(start+4,160,157,70)
        c.fillStyle=top;c.fillRect(start+4,161,157,5)
        c.fillStyle='#231035';c.fillRect(start+21,130,45,32)
      }
    }
    for(let x=0;x<=1024;x+=128){
      c.fillStyle='#fff1cc';c.fillRect(x+19,32,91,5)
      c.fillStyle='#171131';c.fillRect(x,0,8,256)
      c.fillStyle='#ffcfae52';c.fillRect(x+8,60,2,170)
      c.fillStyle='#f4cfe81c';c.beginPath();c.moveTo(x+8,60);c.lineTo(x+69,60)
      c.lineTo(x+27,228);c.lineTo(x+8,228);c.fill()
    }
    c.fillStyle='#140e24';c.fillRect(0,56,1024,6);c.fillRect(0,229,1024,27)
    c.fillStyle='#fedc9e';c.fillRect(494,133,4,29);c.fillRect(530,133,4,29)
  })))
}
