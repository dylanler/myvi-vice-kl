import * as T from 'three'
import { scene } from './mesh'

// Fixed-size ring of independent quads. A break in contact (jump, reset,
// straightening up) starts a new strip instead of drawing across the gap.
function pair(capacity:number,lifetime:number,light:boolean){
  const positions=new T.BufferAttribute(new Float32Array(capacity*12),3).setUsage(T.DynamicDrawUsage)
  const stamps=new T.BufferAttribute(new Float32Array(capacity*4).fill(-lifetime),1).setUsage(T.DynamicDrawUsage)
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',positions)
  geometry.setAttribute('stamp',stamps)
  const indices=[],uv=[]
  for(let i=0;i<capacity;i++){
    const j=i*4
    indices.push(j,j+1,j+2,j+2,j+1,j+3)
    uv.push(0,0,1,0,0,1,1,1)
  }
  geometry.setIndex(indices)
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  const material=new T.ShaderMaterial({
    uniforms:{now:{value:0},life:{value:lifetime}},
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    blending:light?T.AdditiveBlending:T.NormalBlending,
    vertexShader:`
      attribute float stamp;
      uniform float now,life;
      varying float age,across;
      void main(){
        age=clamp((now-stamp)/life,0.,1.);
        across=uv.x*2.-1.;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying float age,across;
      void main(){
        float r=abs(across);
        ${light?`
          float core=exp(-r*r*60.);
          gl_FragColor=vec4(1.8,.012+.077*core,.058,(core+.33*pow(1.-r,2.))*(1.-age)*(1.-age));
        `:`
          float grain=.86+.14*cos(29.*r);
          gl_FragColor=vec4(.003,.002,.009,grain*.86*(1.-smoothstep(.73,1.,r))*(1.-age*age));
        `}
      }`
  })
  const mesh=new T.Mesh(geometry,material)
  mesh.frustumCulled=false
  scene.add(mesh)
  let index=0,connected=false,previous=0
  const edges=Array.from({length:4},()=>new T.Vector3())
  const end=new T.Vector3()
  return {
    reset(){
      connected=false
      stamps.array.fill(-lifetime)
      stamps.needsUpdate=true
    },
    step(time:number,pos:T.Vector3,heading:number,pitch:number,roll:number,active:boolean,spin=0){
      material.uniforms.now.value=time
      mesh.visible=active||time-previous<lifetime
      if(!active){connected=false;return}
      const sin=Math.sin(heading),cos=Math.cos(heading)
      const z=light?2.066:1.293,x=light?.79:.919
      const width=light?.115:.118
      for(let i=0;i<4;i++){
        const side=i<2?-1:1
        const offset=i%2?width:-width
        // Follow both lamps through a roll about the centre of the cabin.
        const lampY=.14+offset+roll*x*side-z*Math.sin(pitch)
        const across=light?x*side*Math.cos(spin)-lampY*Math.sin(spin):x*side+offset
        const y=pos.y+(light?.8+lampY*Math.cos(spin)+x*side*Math.sin(spin):.028-z*Math.sin(pitch))
        end.set(pos.x-z*sin+across*cos,y,pos.z+z*cos+across*sin)
        if(connected){
          const k=index*4+i%2
          positions.setXYZ(k,edges[i].x,edges[i].y,edges[i].z)
          positions.setXYZ(k+2,end.x,end.y,end.z)
          stamps.setX(k,previous)
          stamps.setX(k+2,time)
          if(i%2)index=(index+1)%capacity
        }
        edges[i].copy(end)
      }
      positions.needsUpdate=stamps.needsUpdate=true
      connected=true
      previous=time
    }
  }
}

export const marks=pair(1800,12,false)
export const tails=pair(96,.21,true)
