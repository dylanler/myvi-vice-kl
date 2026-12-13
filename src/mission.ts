import { batch,box,glow,group,pi,scene } from './mesh'

export const gatesRoute=[
  {x:-3,z:-90,eastWest:false,tip:'Take the ramp'},
  {x:-3,z:-189,eastWest:false,tip:'Through the toll • Turn right at KLCC'},
  {x:93,z:-189,eastWest:true,tip:'Turn right onto the flyover'},
  {x:99,z:-93,eastWest:false,tip:'Straight ahead'},
  {x:99,z:88,eastWest:false,tip:'Keep going'},
  {x:99,z:189,eastWest:false,tip:'Turn right at Pudu'},
  {x:3,z:189,eastWest:true,tip:'Right again towards Bukit Bintang'},
  {x:-3,z:28,eastWest:false,tip:'Finish by the mamak!'}
]
export function routeDirection(dx:number,dz:number,heading:number){
  const delta=Math.atan2(dx,-dz)-heading
  const dir=['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(delta*4/pi)%8+8)%8]
  return dir+'  '+Math.round(Math.hypot(dx,dz))+' m'
}
export function finishMarker(){
  const g=group(scene)
  for(const s of [-1,1]){
    box(g,'#ffd642',s*6.8,3.3,0,.284,6.6,.284)
    box(g,'#fffbe1',s*6.8,3.3,.017,.316,6.6,.144)
    glow(g,'#ffb21f',s*6.8,3.35,0,3.6,15)
  }
  box(g,'#ffcf25',0,6.13,0,13.87,.916,.331)
  for(let j=0;j<35;j++)for(let k=0;k<2;k++){
    if((j+k)%2)box(g,'#190b23',j*.39-6.63,5.934+.39*k,0,.392,.39,.345)
  }
  box(g,'#ffde62',0,.034,0,13.56,.065,.417)
  batch(g)
  g.visible=false
  return g
}
