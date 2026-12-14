import * as T from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import { scene } from './mesh'

// Keep highlights in linear light until both the planar reflections and bloom are in.
export function createPipeline(renderer:T.WebGLRenderer){
  const hdr=renderer.extensions.has('EXT_color_buffer_float')
  const type=hdr?T.HalfFloatType:T.UnsignedByteType
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.04
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.shadowMap.autoUpdate=false
  const target=new T.WebGLRenderTarget(1,1,{type,samples:Math.min(4,renderer.capabilities.maxSamples)})
  const mirror=new T.WebGLRenderTarget(1,1,{type})
  const levels=Array.from({length:4},()=>new T.WebGLRenderTarget(1,1,{type,depthBuffer:false}))
  const vertexShader=`
    varying vec2 vUv;
    void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}
  `
  const blur=new T.ShaderMaterial({
    vertexShader,depthTest:false,depthWrite:false,
    uniforms:{src:{value:target.texture},stepUV:{value:new T.Vector2()},threshold:{value:0}},
    fragmentShader:`
      varying vec2 vUv;
      uniform vec2 stepUV;
      uniform float threshold;
      uniform sampler2D src;
      void main(){
        vec2 d=stepUV;
        vec3 c=texture2D(src,vUv).rgb*4.;
        c+=texture2D(src,vUv+d).rgb+texture2D(src,vUv-d).rgb;
        d.x=-d.x;
        c+=texture2D(src,vUv+d).rgb+texture2D(src,vUv-d).rgb;
        c=min(c*.125,vec3(7.));
        float peak=max(max(c.r,c.g),c.b);
        gl_FragColor=vec4(c*mix(1.,smoothstep(.38,1.4,peak),threshold),1.);
      }
    `
  })
  const rush={value:0},impact={value:0}
  const finish=new T.ShaderMaterial({
    vertexShader,depthTest:false,depthWrite:false,
    uniforms:{
      source:{value:target.texture},
      rush,impact,
      nearGlow:{value:levels[0].texture},midGlow:{value:levels[1].texture},
      halo:{value:levels[2].texture},haze:{value:levels[3].texture}
    },
    fragmentShader:`
      varying vec2 vUv;
      uniform sampler2D source,nearGlow,midGlow,halo,haze;
      uniform float rush,impact;
      void main(){
        vec3 rgb=texture2D(source,vUv).rgb;
        vec3 glow=texture2D(nearGlow,vUv).rgb*.042+texture2D(midGlow,vUv).rgb*.068
                 +texture2D(halo,vUv).rgb*.096+texture2D(haze,vUv).rgb*.125;
        vec2 center=vUv-.5;
        // Pull neon along the vanishing lines. Keep the car and the next
        // intersection sharp even under full boost.
        vec2 ray=vUv-vec2(.5,.64);
        float edge=smoothstep(.29,.57,length(ray*vec2(1.,.78)));
        float speed=edge*(rush+impact*.48);
        if(speed>.01){
          vec2 stepUV=ray*.021*speed;
          vec3 streak=texture2D(source,vUv-stepUV).rgb+
                      texture2D(source,vUv-stepUV*2.).rgb+
                      texture2D(source,vUv-stepUV*3.).rgb;
          rgb=mix(rgb,streak/3.,.51*speed);
          glow+=texture2D(midGlow,vUv-stepUV*4.).rgb*speed*.21;
        }
        glow+=vec3(.03,.41,.56)*impact*edge;
        gl_FragColor=vec4((rgb+glow)*(1.03-.68*dot(center,center)),1.);
        #include <tonemapping_fragment>
        float y=dot(gl_FragColor.rgb,vec3(.2126,.7152,.0722));
        gl_FragColor.rgb=max(vec3(.0),mix(vec3(y),gl_FragColor.rgb,1.05));
        #include <colorspace_fragment>
        gl_FragColor.rgb+=(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5)/255.;
      }
    `
  })
  const quad=new FullScreenQuad(blur)
  function resize(w:number,h:number){
    const samples=w*h>2300000||matchMedia('(pointer: coarse)').matches?2:4
    target.samples=Math.min(samples,renderer.capabilities.maxSamples)
    target.setSize(w,h)
    mirror.setSize(Math.ceil(w*.5),Math.ceil(h*.5))
    levels.forEach((level,i)=>level.setSize(Math.ceil(w/(3<<i)),Math.ceil(h/(3<<i))))
  }
  function draw(camera:T.Camera){
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    let source=target
    quad.material=blur
    for(const level of levels){
      blur.uniforms.src.value=source.texture
      blur.uniforms.stepUV.value.set(1.28/source.width,1.28/source.height)
      blur.uniforms.threshold.value=source===target?1:0
      renderer.setRenderTarget(level)
      quad.render(renderer)
      source=level
    }
    quad.material=finish
    renderer.setRenderTarget(null)
    quad.render(renderer)
  }
  return {resize,draw,mirror,type,rush,impact}
}

// Stagger cube faces across frames, publishing only complete, filtered captures.
// Sampling an independent PMREM also keeps reflective traffic out of a feedback loop.
export function streetProbe(renderer:T.WebGLRenderer,type:T.TextureDataType){
  const env=new T.WebGLCubeRenderTarget(64,{type})
  const probe=new T.CubeCamera(.15,550,env)
  const pmrem=new T.PMREMGenerator(renderer)
  let filtered:T.WebGLRenderTarget|undefined
  let face=0,lastUpdate=0
  const capture=new T.Vector3()
  renderer.domElement.addEventListener('webglcontextrestored',()=>{
    // The filtered reflections live on the GPU. Recapture all six faces
    // before displaying the first restored frame, even when parked.
    scene.environment=null
    filtered?.dispose()
    filtered=undefined
    face=0
  })
  return (body:T.Object3D,sky:T.Object3D,time:number)=>{
    if(!face&&filtered){
      if(time-lastUpdate<.16||capture.distanceToSquared(body.position)<9&&time-lastUpdate<2.5)return
    }
    if(!face){
      capture.copy(body.position)
      probe.position.copy(capture).y+=1.22
      probe.updateMatrixWorld()
    }
    const visible=body.visible
    body.visible=false
    sky.position.copy(probe.position)
    if(!filtered){
      probe.update(renderer,scene)
    }else{
      renderer.setRenderTarget(env,face)
      renderer.render(scene,probe.children[face] as T.Camera)
      renderer.setRenderTarget(null)
      face=(face+1)%6
    }
    body.visible=visible
    if(!face){
      filtered=pmrem.fromCubemap(env.texture,filtered)
      scene.environment=filtered.texture
      scene.environmentIntensity=1.75
      lastUpdate=time
    }
  }
}

const moon=new T.DirectionalLight('#fff1dc',2.45)
moon.castShadow=true
moon.shadow.mapSize.set(2048,2048)
Object.assign(moon.shadow.camera,{left:-24,right:24,top:24,bottom:-24,near:1,far:90})
moon.shadow.camera.updateProjectionMatrix()
moon.shadow.normalBias=.024
moon.shadow.bias=-.00024
moon.shadow.radius=3.4
scene.add(moon,moon.target,new T.HemisphereLight('#e7daff','#ac689f',1.43))
for(const [color,amount,x,y,z] of [['#61caff',2.9,-5,2,-4],['#ff42b7',2.6,3,2,-4]] as const){
  const light=new T.DirectionalLight(color,amount)
  light.position.set(x,y,z)
  scene.add(light)
}

// Only the four nearest luminaires need to light moving vehicles. The rest
// retain their lens flares, reflections, and baked pools on the pavement.
export const lampPositions:T.Vector3[]=[]
const localLamps=Array.from({length:4},()=>{
  const light=new T.PointLight('#ffa856',0,26,2)
  scene.add(light)
  return light
})
export const lampData=localLamps.map(()=>new T.Vector3())
const nearest=Array<number>(4)
export function moveLights(focus:T.Vector3,time:number){
  moon.target.position.copy(focus)
  moon.position.copy(focus).add(new T.Vector3(17,35,16))
  nearest.fill(Infinity)
  for(const point of lampPositions){
    const dist=point.distanceToSquared(focus)
    if(dist>=nearest[3])continue
    let i=3
    while(i>0&&dist<nearest[i-1]){
      nearest[i]=nearest[i-1]
      localLamps[i].position.copy(localLamps[i-1].position)
      --i
    }
    nearest[i]=dist
    localLamps[i].position.copy(point)
  }
  localLamps.forEach((light,i)=>{
    const {x,z}=light.position
    const energy=(1+.026*Math.sin(time*3+x+z))*(1-T.MathUtils.smoothstep(nearest[i],400,1000))
    light.intensity=energy*134
    lampData[i].set(x,z,energy)
  })
}
