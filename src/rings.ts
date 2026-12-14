import * as T from 'three'
import {art,group,pi,plane,pool,scene} from './mesh'
import {ramps,rings,ringHeight,ringRadius} from './stunts'

// Fourteen rays echo the Bintang Persekutuan on the Myvi's back window.
function rimTexture(){
  return art(768,768,c=>{
    c.translate(384,384)
    function arc(radius:number,width:number,colour:string,start=0,end=2*pi){
      c.strokeStyle=colour
      c.lineWidth=width
      c.beginPath()
      c.arc(0,0,radius,start,end)
      c.stroke()
    }
    c.shadowColor='#ff3a93'
    c.shadowBlur=35
    arc(282,28,'#fe1674')
    c.shadowBlur=0
    arc(280,15,'#2a1142')
    arc(266,6,'#fff9df')
    arc(298,3,'#ffb681')
    const sector=2*pi/14
    for(let j=0;j<14;j++){
      c.rotate(sector)
      arc(281,10,'#ffb72b',.017,sector-.017)
      arc(312,4,'#ff7879',.05,sector-.05)
      for(let k=-2;k<=2;k++)arc(324,k?6:13,'#fff1aa',.22+.045*k,.235+.045*k)
      c.fillStyle='#ffc03e'
      c.beginPath()
      c.moveTo(-21,-300)
      c.lineTo(0,-358)
      c.lineTo(21,-300)
      c.lineTo(0,-313)
      c.fill()
      arc(253,8,'#ffde66',-.026,.026)
    }
  })
}

export function createRings(){
  const map=rimTexture()
  const diameter=ringRadius*768/266
  const gates=rings.map((r,i)=>{
    const root=group(scene,r.x,ringHeight,r.z)
    const material=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true})
    const rim=plane(root,material,0,0,0,diameter,diameter)
    pool(root,'#ff1987',0,.03-ringHeight,0,10,14)
    const ramp=ramps[i]
    pool(root,'#ff2987',0,.035-ringHeight,ramp.z-r.z-7*r.dir,10,12)
    return {root,rim,material}
  })

  // One additive draw for the comet tails cast out from the broken rim.
  const count=84
  const points=new T.BufferAttribute(new Float32Array(count*6),3).setUsage(T.DynamicDrawUsage)
  const colours=new T.BufferAttribute(new Float32Array(count*6),3)
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',points)
  geometry.setAttribute('color',colours)
  const sparks=new T.LineSegments(geometry,new T.LineBasicMaterial({
    vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false
  }))
  sparks.frustumCulled=false
  sparks.visible=false
  scene.add(sparks)
  const rays=Array.from({length:count},(_,i)=>{
    const angle=2*pi*i/count
    const colour=new T.Color(['#ff3987','#ffb425','#52fcff'][i%3]).multiplyScalar(4)
    colours.setXYZ(i*2,colour.r,colour.g,colour.b)
    return {x:Math.sin(angle),y:Math.cos(angle),speed:5+((i*17)%11),z:((i*37)%29)}
  })
  let broken=-1,age=0
  return {
    reset(){
      broken=-1
      sparks.visible=false
    },
    burst(index:number){
      broken=index
      age=0
      sparks.position.copy(gates[index].root.position)
    },
    update(dt:number,time:number,x:number,z:number,visited:number){
      age+=dt
      for(const [i,{root,rim,material}] of gates.entries()){
        const r=rings[i]
        const distance=Math.hypot(r.x-x,r.z-z)
        root.visible=distance<145
        if(!root.visible)continue
        const cleared=visited & (1<<i)
        if(cleared)material.color.setRGB(.3,2.6,3.5)
        else material.color.setRGB(2.5,1.6,1.35)
        material.opacity=Math.min(1,(145-distance)/35)
        rim.rotation.z=time*.42*r.dir
        const burst=i===broken&&age<.55
        if(burst)material.opacity*=Math.max(0,1-age*3)
        rim.visible=broken!==i||burst||age>2
        rim.scale.setScalar(diameter*(burst?1+age*2:1))
      }
      sparks.visible=broken>=0&&age<.72
      if(!sparks.visible)return
      sparks.material.opacity=1-age/.72
      for(const [i,ray] of rays.entries()){
        for(let end=0;end<2;end++){
          const t=Math.max(0,age-end*.09)
          const radius=ringRadius+t*ray.speed
          points.setXYZ(i*2+end,ray.x*radius,ray.y*radius-8*t*t,rings[broken].dir*t*ray.z)
        }
      }
      points.needsUpdate=true
    }
  }
}
