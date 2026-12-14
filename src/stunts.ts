export const ramps=[
  {x:-3.15,z:-46,dir:-1},{x:9.1,z:64,dir:1},
  {x:-99.15,z:45,dir:-1},{x:-184,z:-139,dir:1},
  {x:183,z:145,dir:-1},{x:195,z:-68,dir:1},
  {x:284,z:-36,dir:-1},{x:-291,z:144,dir:-1}
]
export const rampLength=12, rampHeight=3.25
export const ringHeight=7.25, ringRadius=3.35
export const rings=ramps.map(r=>({...r,z:r.z+r.dir*(rampLength/2+22)}))
export const gravity=21
export const comboWindow=2.4
export const linkBonus=1200
const buffer=.30, grace=.17, perfect=.095

// Points are paid immediately. Only continuous airtime and drift earnings
// scale with the chain, while landings and links pay a fixed bonus.
export class StuntChain {
  banked=0
  life=0
  duration=0
  multiplier=0
  get next(){return Math.min(this.multiplier+1,8)}
  reset(){
    this.banked=this.life=this.duration=this.multiplier=0
  }
  bonus(points:number,roll=false){
    this.banked+=points
    this.life=comboWindow
    if(roll)this.multiplier=this.next
    return points
  }
  step(dt:number,pointsPerSecond:number){
    if(pointsPerSecond===0){
      this.duration=0
      this.life=Math.max(0,this.life-dt)
      if(!this.life)this.reset()
      return 0
    }
    if(!this.duration)this.multiplier=this.next
    this.duration+=dt
    this.life=comboWindow
    const points=dt*pointsPerSecond*this.multiplier
    this.banked+=points
    return points
  }
}

// Enter the slide before the combo expires. A sustained slide extends the
// window until the driver catches it, or a collision cancels the attempt.
export class DriftLink {
  private slide=0
  private window=0
  get active(){return this.window>0}
  get committed(){return this.slide>=.26}
  get fraction(){return this.window/comboWindow}
  arm(){
    this.window=comboWindow
    this.slide=0
  }
  cancel(){
    this.window=this.slide=0
  }
  step(dt:number,drifting:boolean,speed:number,slip:number){
    if(!this.active)return false
    if(speed<8){
      this.cancel()
      return false
    }
    if(drifting){
      this.slide+=dt
      return false
    }
    if(this.committed&&Math.abs(slip)<.12){
      this.cancel()
      return true
    }
    if(!this.committed)this.slide=0
    this.window=Math.max(0,this.window-dt)
    return false
  }
}

export function nextRamp(x:number,z:number,visited:number){
  let nearest=Infinity,index=-1
  ramps.forEach((r,i)=>{
    if(visited & (1<<i))return
    const distance=Math.hypot(r.x-x,r.z-z)
    if(distance<nearest){nearest=distance;index=i}
  })
  return index
}

// The ring is a plane, not a sphere. Interpolate the crossing so a quick
// pass at low frame rate has exactly the same target as a slow approach.
export class Flight {
  readonly index:number
  readonly ring
  private previousDistance:number
  private x:number
  private y:number
  private pressed=-Infinity
  private crossed=Infinity
  private rollStarted=Infinity
  private duration=1
  time=0
  hit=false
  perfect=false
  direction=1
  constructor(index:number,x:number,y:number,z:number){
    this.index=index
    this.ring=rings[index]
    this.previousDistance=this.distance(z)
    this.x=x
    this.y=y
  }
  distance(z:number){return (this.ring.z-z)*this.ring.dir}
  get rolling(){return this.rollStarted!==Infinity}
  get progress(){return Math.min(1,Math.max(0,(this.time-this.rollStarted)/this.duration))}
  get angle(){
    const t=this.progress
    return this.direction*2*Math.PI*t*t*(3-2*t)
  }
  get open(){return !this.rolling&&this.time<=this.crossed+grace}
  press(direction:number){
    if(!this.open)return
    this.pressed=this.time
    this.direction=direction<0?-1:1
  }
  step(dt:number,x:number,y:number,z:number,vertical:number){
    this.time+=dt
    const d=this.distance(z)
    if(this.previousDistance>0&&d<=0&&this.crossed===Infinity){
      const t=this.previousDistance/(this.previousDistance-d)
      const dx=this.x+(x-this.x)*t-this.ring.x
      const dy=this.y+(y-this.y)*t+.8-ringHeight
      this.crossed=this.time-(1-t)*dt
      this.hit=Math.hypot(dx,dy)<=ringRadius+.18
    }
    this.previousDistance=d
    this.x=x
    this.y=y
    if(this.rolling||!this.hit)return
    const error=this.pressed-this.crossed
    if(error < -buffer||error>grace)return
    // Reserve enough time to settle the wheels before a low landing.
    const remaining=(vertical+Math.sqrt(vertical*vertical+2*gravity*y))/gravity
    if(remaining<.26)return
    this.rollStarted=this.time
    this.duration=Math.min(.85,remaining-.045)
    this.perfect=Math.abs(error)<=perfect
  }
  reward(){
    if(!this.hit)return null
    if(this.perfect)return {title:'PERFECT ROLL!',points:2000,charge:50}
    if(this.rolling)return {title:'BARREL ROLL!',points:1200,charge:35}
    return {title:'FLYING OVER KL!',points:500,charge:20}
  }
}
