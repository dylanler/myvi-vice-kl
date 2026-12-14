import * as T from 'three'
import {createPipeline,lampData,moveLights,streetProbe} from './lighting'
import { art, clamp, group, mesh, pi, random, scene } from './mesh'

export const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance',alpha:false})
document.querySelector('#game')!.appendChild(renderer.domElement)
const pipeline=createPipeline(renderer)
const mirrorRT=pipeline.mirror
const updateProbe=streetProbe(renderer,pipeline.type)
const mirror=new T.PerspectiveCamera()
export const camera=new T.PerspectiveCamera(58,1,.055,640)
export const asphalt=group(scene)
let renderScale=1
export function resize(scale=renderScale){
  renderScale=scale
  const w=innerWidth,h=innerHeight
  const maxDpr=matchMedia('(pointer: coarse)').matches?1.6:2
  const factor=Math.min(devicePixelRatio,maxDpr,Math.sqrt(4608000/(w*h)))*scale
  camera.aspect=w/h
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(factor)
  renderer.setSize(w,h)
  pipeline.resize(Math.floor(w*factor),Math.floor(h*factor))
}
resize()
window.addEventListener('resize',()=>resize())
const noise=art(512,512,c=>{
  const img=c.getImageData(0,0,512,512)
  for(let i=0;i<img.data.length;i+=4){
    img.data[i]=random()*255;img.data[i+1]=random()*255;img.data[i+2]=random()*255;img.data[i+3]=255
  }
  c.putImageData(img,0,0)
})
noise.colorSpace=T.NoColorSpace
noise.wrapS=noise.wrapT=T.RepeatWrapping
noise.anisotropy=1
const sky = mesh(scene,new T.SphereGeometry(495,48,32),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms:{noiseTex:{value:noise}},
  vertexShader:`
    varying vec3 eye;
    void main(){
      eye=position;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
  fragmentShader:`
    varying vec3 eye;
    uniform sampler2D noiseTex;
    float n(vec2 p){return texture2D(noiseTex,p/512.).g;}
    float cloud(vec2 p){
      return n(p)*.5+n(p*2.1)*.25+n(p*4.2)*.125+n(p*8.4)*.0625+n(p*17.)*.032;
    }
    void main(){
      vec3 d=normalize(eye);
      float y=max(0.,d.y);
      vec3 col=mix(vec3(1.08,.29,.36),vec3(.32,.13,.57),smoothstep(-.035,.2,y));
      col=mix(col,vec3(.045,.089,.279),smoothstep(.08,.54,y));
      col=mix(col,vec3(.048,.036,.142),smoothstep(.44,.9,y));
      vec2 uv=d.xz/(max(.01,y)+.025);
      float c=cloud(uv*vec2(2.6,6.9)+24.);
      col+=smoothstep(.44,.75,c)*vec3(.46,.17,.26)*(1.-smoothstep(.09,.58,y));
      col-=smoothstep(.45,.8,cloud(uv*vec2(.9,2.8)+43.))*vec3(.15,.06,.12);
      vec2 sp=vec2(atan(d.x,d.z),asin(d.y))*106.;
      vec3 s=texture2D(noiseTex,(floor(sp)+.5)/512.).xyz;
      col+=smoothstep(.943,1.,s.x)*(1.-smoothstep(.001,.185,length(fract(sp)-.5)))*.95;
      float r=distance(d,normalize(vec3(-.118,.361,-1.)));
      col+=vec3(.48,.56,.89)*exp(-r*12.);
      col+=vec3(.16,.21,.39)*exp(-abs(r-.079)*240.);
      float dust=cloud(d.xy*135.);
      col=mix(col,vec3(1.65,1.41,.99)-dust*vec3(.2,.39,.58),1.-smoothstep(.042,.044,r));
      gl_FragColor=vec4(pow(max(col,vec3(0.)),vec3(2.2)),1.);
      #include <colorspace_fragment>
    }`
}))
sky.renderOrder=8
asphalt.renderOrder=7
scene.fog=new T.FogExp2('#623d96',.00368)
const mirrorMatrix=new T.Matrix4()
export const playerPos=new T.Vector3()
export const forward=new T.Vector2()
export const roadUniforms={
  rush:pipeline.rush,impact:pipeline.impact,
  mirrorMap:{value:mirrorRT.texture},textureMatrix:{value:mirrorMatrix},
  noiseTex:{value:noise},car:{value:playerPos},front:{value:forward},beams:{value:1.},braking:{value:0.}
}
// A lower-frequency data map provides connected puddles and coarse patches,
// independent of the high frequency normals used to break up reflections.
const roughness=art(512,512,c=>{
  const field=c.createImageData(512,512)
  for(const size of [8,16,32,64,128,256]){
    const a=Float32Array.from({length:size*size},()=>Math.random())
    const value=(x:number,y:number)=>a[(x%size)+(y%size)*size]
    const smooth=(x:number)=>x*x*(3-2*x)
    for(let j=0;j<512;j++)for(let i=0;i<512;i++){
      const u=i*size/512,v=j*size/512,x=Math.floor(u),y=Math.floor(v)
      const t=smooth(u-x),r=smooth(v-y)
      const n=(value(x,y)*(1-t)+value(x+1,y)*t)*(1-r)+(value(x,y+1)*(1-t)+value(x+1,y+1)*t)*r
      const k=4*(j*512+i)
      field.data[k+1]+=n*107*Math.pow(8/size,.625)
      field.data[k+3]=255
    }
  }
  c.putImageData(field,0,0)
})
roughness.wrapS=roughness.wrapT=T.RepeatWrapping
roughness.colorSpace=T.NoColorSpace
const road=new T.ShaderMaterial({
  lights:true,
  uniforms:{...T.UniformsUtils.clone(T.UniformsLib.lights),...roadUniforms,
    roughnessMap:{value:roughness},lamps:{value:lampData}},
  vertexShader:`
    varying vec3 world;
    varying vec4 ref;
    uniform mat4 textureMatrix;
    #include <common>
    #include <shadowmap_pars_vertex>
    void main(){
      vec4 worldPosition=modelMatrix*vec4(position,1.);
      vec3 transformedNormal=normalMatrix*normal;
      #include <shadowmap_vertex>
      world=worldPosition.xyz;
      ref=textureMatrix*vec4(world,1.);
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,
  fragmentShader:`
    #include <common>
    #include <bsdfs>
    #include <lights_pars_begin>
    #include <shadowmap_pars_fragment>
    #include <shadowmask_pars_fragment>
    uniform sampler2D roughnessMap;
    uniform vec3 lamps[4];
    uniform sampler2D mirrorMap;
    uniform sampler2D noiseTex;
    uniform vec3 car;
    uniform vec2 front;
    uniform float beams;
    uniform float braking;
    uniform float rush,impact;
    varying vec3 world;
    varying vec4 ref;
    float band(float x,float a,float w,float aa){return 1.-smoothstep(w-aa,w+aa,abs(x-a));}
    vec3 colorAt(vec2 uv){return texture2D(mirrorMap,clamp(uv,.001,.999)).rgb;}
    void main(){
      vec2 p=world.xz;
      vec2 rel=p-cameraPosition.xz;
      float dist=length(rel);
      vec3 viewDir=normalize(cameraPosition-world);
      float aa=clamp(fwidth(dist)*.24,.012,.15);
      vec3 grit=texture2D(noiseTex,p*.19).rgb-.5;
      vec3 ripples=texture2D(noiseTex,p*.039).rgb-.5;
      vec3 patches=texture2D(noiseTex,p*.004).rgb-.5;
      vec2 g=abs(mod(p+48.,96.)-48.);
      float across=max(g.x,g.y),along=min(g.x,g.y);
      float tracks=abs(abs(mod(along,6.3)-3.15)-.92);
      float rut=1.-smoothstep(.03,.41,tracks);
      float water=texture2D(roughnessMap,p/24.).g+.11*patches.b+.044*ripples.b;
      water+=.09*smoothstep(10.,13.,along)-.092*rut*step(13.,across);
      float shine=smoothstep(.39,.66,water);
      float rough=mix(.65,.095,shine);
      float fresnel=.045+.955*pow(1.-max(.0,viewDir.y),5.);
      
      vec2 uv=ref.xy/ref.w*.5+.5;
      float fuzz=clamp(8./dist,.14,1.)*rough*1.85;
      uv+=vec2(.012,.086)*(grit.xy+ripples.xy*.52+patches.xy*.2)*fuzz;
      vec2 offset=vec2(.002,.014)*fuzz;
      vec3 reflection=(colorAt(uv-offset)+colorAt(uv+offset)+colorAt(uv)+colorAt(uv-offset*2.)+colorAt(uv+offset*2.))*.2;
      vec3 col=vec3(.026,.024,.061)+vec3(.018)*max(0.,patches.x+.3);
      float axis=g.x<g.y?p.y:p.x;
      vec3 paint=vec3(0.);
      if(across>13.){
        float dash=1.-smoothstep(1.85-aa,1.85+aa,abs(mod(axis+2.,8.)-4.));
        float lane=band(along,6.3,.095,aa)*dash+band(along,12.3,.1,aa);
        float zebra=band(across,15.35,1.72,aa)*(1.-smoothstep(.30-aa,.32+aa,abs(mod(along+.6,1.2)-.6)));
        paint=vec3(.48,.54,.74)*max(max(lane,zebra),band(across,18.,.2,aa));
        paint+=vec3(.96,.55,.058)*(band(along,.2,.075,aa)+band(along,12.7,.058,aa));
      }else{
        float crosslines=min(abs(g.x-g.y),abs(g.x+g.y-24.));
        paint=vec3(.92,.46,.045)*max(band(across,12.,.08,aa),band(crosslines,0.,.13,aa)*step(across,12.));
      }
      col+=paint*.49*(1.-shine*.42);
      col*=max(.15,1.+grit.g*.95+ripples.r*.37+patches.b*.21);
      col+=reflection*(.12+.35*shine+.31*fresnel+grit.r*.16);
      // GGX specular lobe for nearby sodium lamps. Area-light width limits
      // the minimum roughness so very wet spots retain a continuous highlight.
      vec3 normalW=normalize(vec3((grit.r+ripples.r)*rough*.17,1.,grit.g*rough*.2));
      for(int i=0;i<4;i++){
        vec3 light=vec3(lamps[i].x-p.x,7.6,lamps[i].y-p.y);
        float d2=dot(light,light);
        vec3 l=normalize(light);
        vec3 h=normalize(l+viewDir);
        float nh=clamp(dot(normalW,h),0.,1.);
        float a2=pow(rough+.245,4.);
        float denom=nh*nh*(a2-1.)+1.;
        float ggx=a2/(3.14159*denom*denom);
        col+=vec3(1.,.411,.108)*lamps[i].z*(7.2*l.y+min(85.,ggx*(1.4+fresnel*2.)))/d2;
      }
      col*=.52+.48*getShadowMask();
      vec2 delta=p-car.xz;
      float side=dot(delta,vec2(-front.y,front.x)),ahead=dot(delta,front);
      float atGround=1.-smoothstep(.12,3.8,car.y);
      float head=exp(-pow(abs(abs(side)-.8)/(.76+max(0.,ahead)*.16),2.))*smoothstep(1.65,4.,ahead)*(1.-smoothstep(beams*5.,beams*16.,ahead));
      col+=head*(vec3(.22,.29,.44)+paint*.6)*beams*atGround;
      col+=vec3(1.,.004,.028)*exp(-pow(abs(abs(side)-.78)*2.,2.)-abs(ahead+2.)*.86)*(.39+braking)*atGround;
      float shade=length(vec2(side*.81,ahead*.43));
      col*=mix(1.,.07+.93*smoothstep(.71,1.29,shade),atGround);
      vec3 neon=mix(vec3(.29,.002,.35),vec3(.04,.63,1.3),rush);
      col+=neon*exp(-abs(shade-.95)*4.)*atGround;
      col+=vec3(.04,.47,1.1)*rush*exp(-abs(side)*1.9-abs(ahead+2.6)*.78)*atGround;
      if(impact>0.){
        float wave=length(delta)-(1.-impact)*13.;
        col+=vec3(.12,1.5,1.85)*impact*exp(-abs(wave)*2.9);
      }
      col*=1.-.86*exp(-pow(abs(abs(side)-.92),2.)*21.-pow(abs(abs(ahead)-1.30),2.)*5.)*atGround;
      col=mix(col,vec3(.114,.041,.31),smoothstep(68.,360.,dist));
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`
})
const pavement=mesh(asphalt,new T.PlaneGeometry(810,810),road)
pavement.rotation.x=-pi/2
pavement.receiveShadow=true
const direction=new T.Vector3()
export function render(body:T.Object3D,time:number){
  moveLights(playerPos,time)
  asphalt.visible=false
  updateProbe(body,sky,time)
  camera.updateMatrixWorld()
  mirror.copy(camera)
  mirror.position.y=-camera.position.y
  camera.getWorldDirection(direction)
  direction.y*=-1
  mirror.up.set(0,-1,0)
  mirror.lookAt(direction.add(mirror.position))
  mirror.updateMatrixWorld()
  mirrorMatrix.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
  sky.position.copy(mirror.position)
  renderer.shadowMap.needsUpdate=true
  renderer.setRenderTarget(mirrorRT)
  renderer.render(scene,mirror)
  renderer.setRenderTarget(null)
  asphalt.visible=true
  sky.position.copy(camera.position)
  pipeline.draw(camera)
}
export const baseFov=()=>clamp(58+Math.max(0,1.5-camera.aspect)*29,58,88)
