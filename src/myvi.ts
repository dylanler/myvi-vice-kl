import * as T from 'three'
import { art, batchParts, beam, box, cyl, glow, group, mesh, painted, pi, plane, Point, polygon, radial, scene } from './mesh'

export function label(words:string,fg:string,bg:string,font:string,w=512,h=128){
  return painted(art(w,h,c=>{
    c.fillStyle=bg;c.fillRect(0,0,w,h)
    c.fillStyle=fg;c.font=font;c.textAlign='center';c.textBaseline='middle'
    c.fillText(words,w/2,h*.55,w*.95)
  }),bg==='transparent')
}

const yellow=new T.MeshPhysicalMaterial({
  color:'#ffbe02',metalness:.5,roughness:.19,clearcoat:1,clearcoatRoughness:.095,
  side:T.DoubleSide
})
const glass=new T.MeshPhysicalMaterial({
  color:'#5a709f',metalness:.94,roughness:.16,clearcoat:1,clearcoatRoughness:.052,
  specularIntensity:1,side:T.DoubleSide,envMapIntensity:2.3
})
const black=new T.MeshStandardMaterial({color:'#121126',roughness:.26,metalness:.44,side:T.DoubleSide})
const silver=new T.MeshStandardMaterial({color:'#eaf3ff',roughness:.21,metalness:.84,side:T.DoubleSide})
const rubber=new T.MeshStandardMaterial({color:'#100e1a',roughness:.86})

// Fair the cross sections in both directions. Each sampled ring shares
// vertices with its neighbours, including the seam along the centreline.
function skin(parent:T.Object3D,p:T.Material,rings:Point[][],arches=false){
  const geometry=new T.BufferGeometry(),verts:number[]=[],indices:number[]=[]
  const n=rings[0].length*5
  const rails=rings[0].map((_,i)=>new T.CatmullRomCurve3(rings.map(row=>new T.Vector3(...row[i]))))
  const steps=arches?112:40
  for(let i=0;i<=steps;i++){
    const ring=new T.CatmullRomCurve3(rails.map(rail=>rail.getPoint(i/steps)),true)
    for(let j=0;j<n;j++){
      const {x,y,z}=ring.getPoint(j/n)
      const dz=Math.min(Math.abs(z+1.303),Math.abs(z-1.293))
      const arch=.328+Math.sqrt(Math.max(0,.374**2-dz**2))
      const lift=arches&&dz<.374?Math.max(0,arch-y)*T.MathUtils.smoothstep(Math.abs(x),.73,.84):0
      verts.push(x,y+lift,z)
      if(i>0){
        const k=(i-1)*n+j,l=(i-1)*n+(j+1)%n
        indices.push(k,l,k+n,k+n,l,l+n)
      }
    }
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  mesh(parent,geometry,p)
}

function alloy(axle:T.Group,s:number){
  const wheel=group(axle)
  const ring=(mat:T.Material,x:number,r:number,tube:number)=>{
    mesh(wheel,new T.TorusGeometry(r,tube,8,52),mat,s*x,0,0).rotation.y=pi/2
  }
  const disc=(mat:T.Material,x:number,r:number,w:number)=>{
    cyl(wheel,mat,s*x,0,0,r,r,w,48).rotation.z=pi/2
  }
  const profile=[
    [.245,-.111],[.294,-.121],[.318,-.111],[.332,-.092],[.336,-.068],
    ...[-.058,0,.058].flatMap(x=>[[.336,x-.005],[.331,x-.004],[.331,x+.004],[.336,x+.005]]),
    [.336,.069],[.332,.092],[.318,.111],[.294,.121],[.245,.111],[.245,-.111]
  ]
  mesh(wheel,new T.LatheGeometry(profile.map(([r,x])=>new T.Vector2(r,x)),56),rubber).rotation.z=pi/2
  disc(black,.038,.254,.139)
  disc(silver,.11,.195,.013)
  disc(black,.121,.147,.01)
  ring(rubber,.117,.304,.003)
  ring(silver,.127,.245,.012)
  ring(black,.13,.221,.008)
  box(axle,'#df173c',s*.124,.03,.163,.018,.138,.047,.008)
  for(let i=0;i<5;i++){
    const a=i*pi*.4
    const position=(x:number,r:number,t=a):Point=>[s*x,r*Math.cos(t),r*Math.sin(t)]
    for(const sign of [-1,1]){
      beam(wheel,silver,position(.158,.046),position(.136,.24,a+sign*.22+.1),.021,5,.009)
    }
    cyl(wheel,silver,...position(.17,.052),.009,.009,.012,6).rotation.z=pi/2
    for(let j=0;j<4;j++)cyl(wheel,black,...position(.12,.178,a+j*pi*.1),.006,.006,.006,6).rotation.z=pi/2
  }
  disc(silver,.145,.068,.035)
  disc(black,.165,.033,.01)
  batchParts(wheel)
  return wheel
}

// An additive cone with grazing-angle and distance falloff simulates light
// scattering in the humid air without a full-screen ray march.
const shaft=new T.ShaderMaterial({
  transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.FrontSide,
  uniforms:{power:{value:1}},
  vertexShader:`
    varying float depth,edge;
    void main(){
      vec4 eye=modelViewMatrix*vec4(position,1.);
      edge=abs(dot(normalize(normalMatrix*normal),normalize(eye.xyz)));
      depth=uv.y;
      gl_Position=projectionMatrix*eye;
    }`,
  fragmentShader:`
    varying float depth,edge;
    uniform float power;
    void main(){
      float scatter=smoothstep(.003,.27,edge)*pow(max(0.,1.-depth),2.);
      gl_FragColor=vec4(.58,.79,1.,scatter*.105*power);
    }`
})
const lens=new T.MeshBasicMaterial({color:new T.Color(2.4,3.8,5.2)})
const ember=new T.MeshBasicMaterial({color:new T.Color(3.6,.06,.085),side:T.DoubleSide})
const flame=new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
  uniforms:{time:{value:0}},
  vertexShader:`
    varying vec2 coord;
    uniform float time;
    void main(){
      coord=uv;
      vec3 p=position;
      p.y+=uv.y*(.13*sin(60.*time+uv.x*25.13)+.09*sin(97.*time));
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
  fragmentShader:`
    varying vec2 coord;
    void main(){
      float t=coord.y;
      vec3 col=mix(vec3(.28,.51,3.),vec3(2.6,1.1,.28),smoothstep(.02,.54,t));
      gl_FragColor=vec4(col,1.-smoothstep(.23,.97,t));
    }`
})
// The tiger is only revealed mid-roll. Mirror each half of the livery so
// the eyes and stripes stay crisp even when seen at a steep angle.
function skidPlate(chassis:T.Group){
  const tiger=painted(art(512,512,c=>{
    c.fillStyle='#101126'
    c.fillRect(0,0,512,512)
    c.translate(256,245)
    function facet(colour:string,...xy:number[]){
      c.beginPath()
      for(let i=0;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1])
      c.closePath()
      c.fillStyle=colour
      c.fill()
    }
    for(const side of [-1,1]){
      c.save()
      c.scale(side,1)
      facet('#ff4277',110,-139,214,-192,175,-71)
      facet('#ff9221',-1,-126,73,-177,168,-105,219,42,106,163,-1,219)
      facet('#ffd33a',0,-118,61,-146,135,-86,0,109)
      facet('#15132d',19,-55,101,-97,50,-102,68,-172)
      facet('#15132d',44,49,131,-73,177,-98,142,-23,184,-15,88,39)
      facet('#15132d',83,86,214,14,155,90,104,101,99,148,-1,224,-1,83)
      facet('#2afffc',55,21,136,-36,108,10)
      facet('#fff9e4',0,71,47,39,142,69,70,95,51,171,25,112,0,97)
      facet('#fb275a',-1,58,40,63,0,102)
      c.restore()
    }
  }))
  box(chassis,black,0,.175,0,1.61,.092,3.65,.035)
  plane(chassis,tiger,0,.112,0,1.37,1.37).rotation.x=pi/2
  for(const s of [-1,1]){
    box(chassis,'#34fcff',s*.738,.111,0,.036,.024,2.03)
    beam(chassis,silver,[s*.4,.123,.74],[s*.64,.145,1.87],.043)
    beam(chassis,silver,[s*.72,.105,-.77],[s*.21,.105,-1.46],.043)
    for(let i=0;i<5;i++)box(chassis,rubber,0,.11,s*(.81+i*.18),.69,.076,.095)
  }
}

export function createMyvi(){
  const root=group(scene),shell=group(root)
  const wheels:T.Group[]=[],steering:T.Group[]=[]
  const brake=new T.MeshBasicMaterial({color:'#f70a2e'})
  const amber=new T.MeshBasicMaterial({color:'#661021'})
  const headlamps:T.Mesh[]=[],jets:T.Mesh[]=[]
  const contact=group(root)
  const ao=new T.MeshBasicMaterial({color:'#01010b',map:radial(.83),transparent:true,depthWrite:false})
  plane(contact,ao,0,.016,0,3.36,5.37).rotation.x=-pi/2
  const flares:T.Sprite[]=[],flashers:T.Sprite[]=[]
  const chassis=group(shell)
  // Rounded box sections of the hatchback, built from nose to rear.
  const body:Point[][]=[]
  for(const [z,w,t,b] of [[-2.07,.75,.67,.24],[-2,.91,.742,.195],[-1.78,.98,.85,.18],[-1.28,1,.918,.2],[-.93,.985,.97,.185],[.2,.97,.992,.18],[1.17,1,1.04,.18],[1.62,.995,1.055,.18],[1.89,.962,1.04,.195],[1.99,.89,.99,.235],[2.014,.775,.94,.28]]){
    body.push([[0,t+.028,z],[-w*.83,t,z],[-w*.95,t-.038,z],[-w,t-.131,z],[-w*.998,t-.174,z],[-w*.972,b+.29,z],[-w*.989,b+.18,z],[-w*.955,b+.04,z],[-w*.86,b,z],[0,b,z],[w*.86,b,z],[w*.955,b+.04,z],[w*.989,b+.18,z],[w*.972,b+.29,z],[w*.998,t-.174,z],[w,t-.131,z],[w*.95,t-.038,z],[w*.83,t,z]])
  }
  skin(chassis,yellow,body,true)
  skidPlate(chassis)
  polygon(chassis,yellow,body[0]);polygon(chassis,yellow,body.at(-1)!)
  const cabin:Point[][]=[]
  for(const [z,w,h] of [[-1.17,.88,.94],[-.343,.743,1.536],[-.19,.731,1.584],[.16,.733,1.61],[1.16,.732,1.611],[1.413,.747,1.58],[1.57,.773,1.49],[1.77,.833,1.24],[1.9,.885,1.012]]){
    cabin.push([[0,h,z],[-w*.78,h-.036,z-.023],[-w,h-.064,z],[-.918,.91,z],[.918,.91,z],[w,h-.064,z],[w*.78,h-.036,z-.023]])
  }
  skin(chassis,glass,cabin)
  box(chassis,black,0,1.584,.615,1.49,.08,1.774,.04)
  box(chassis,black,0,.486,0,1.43,.454,3.6,.12)
  box(chassis,black,0,.233,1.859,1.622,.125,.406,.057)
  box(chassis,yellow,0,.579,1.882,1.92,.155,.217,.063)
  box(chassis,black,0,.296,1.954,1.591,.179,.223,.077)
  // Crown the tailgate and give its lower edge a rolled crease above the diffuser.
  box(chassis,yellow,0,.824,1.95,1.43,.366,.144,.072)
  box(chassis,yellow,0,.491,1.935,1.502,.203,.239,.076)
  box(chassis,black,0,.423,2.057,1.496,.049,.044,.019)
  box(chassis,black,0,.19,2.021,1.76,.08,.216,.038)
  box(chassis,black,0,1.63,1.127,.07,.042,.18,.018)
  beam(chassis,black,[0,1.615,1.1],[0,1.784,1.25],.029,12,.005)
  const parts=group(chassis)
  for(const s of [-1,1]){
    const side=(p:T.Material,pts:Point[])=>polygon(chassis,p,pts.map(([x,y,z])=>[s*x,y,z]))
    side(yellow,[[.911,.958,-1.3],[.729,1.55,-.33],[.748,1.552,-.236],[.94,.955,-1.139]])
    side(black,[[.9,.96,.073],[.75,1.56,.141],[.749,1.55,.27],[.926,.972,.26]])
    side(yellow,[[.922,.916,1.096],[.737,1.559,1.38],[.753,1.57,1.524],[.937,.988,1.915]])
    side(yellow,[[.752,1.565,1.519],[.656,1.564,1.529],[.781,1.084,1.91],[.938,.985,1.915]])
    beam(chassis,silver,[s*.909,.956,-1.123],[s*.933,1.041,1.47],.012)
    beam(chassis,black,[s*.76,1.554,1.43],[s*.85,1.027,1.88],.031)
    beam(chassis,black,[s*.956,.889,.218],[s*.976,.192,.28],.006)
    box(chassis,black,s*.962,.155,0,.088,.116,1.934,.032)
    box(chassis,'#ff353b',s*1.008,.135,0,.008,.016,1.91)
    for(const z of [-.01,1.11])box(chassis,black,s*.988,.845,z,.044,.048,.209,.02)
    beam(chassis,black,[s*.864,1.009,-.821],[s*1.102,1.048,-.937],.044)
    box(chassis,black,s*1.097,1.1,-.88,.268,.16,.179,.067)
    box(chassis,yellow,s*1.08,1.144,-.879,.266,.093,.185,.042)
    box(chassis,amber,s*1.171,1.09,-.919,.089,.024,.115,.01)

    beam(chassis,'#74451b',[s*.543,.819,2.047],[s*.634,.584,2.057],.005)
    beam(chassis,'#74451b',[s*.634,.584,2.058],[0,.577,2.058],.005)
    beam(chassis,'#fadd50',[s*.627,.582,2.049],[0,.575,2.049],.003)
    beam(chassis,'#111325',[s*.723,.323,2.051],[s*.941,.23,1.975],.043)
    beam(chassis,'#fb183c',[s*.697,.174,2.118],[s*.943,.183,2.014],.012)
    beam(chassis,black,[s*.738,1.505,1.595],[s*.763,1.591,1.8],.036)
    // Lamp housings, red running lights and turn signals.
    side(black,[[.443,1.026,2.029],[.817,1.085,1.954],[.978,1.092,1.728],[.983,.837,1.759],[.875,.753,2.012],[.547,.808,2.044]])
    side(brake,[[.466,1.006,2.037],[.811,1.066,1.962],[.966,1.071,1.75],[.973,.855,1.777],[.862,.773,2.02],[.562,.826,2.051]])
    side(black,[[.525,.972,2.054],[.859,1.006,1.982],[.899,.951,1.983],[.83,.856,2.04],[.596,.872,2.06]])
    side(amber,[[.573,.957,2.066],[.85,.983,2.002],[.828,.927,2.037],[.595,.92,2.067]])
    side(silver,[[.602,.911,2.068],[.821,.915,2.043],[.814,.891,2.048],[.62,.887,2.069]])
    const led:Point[]=[[.493,.998,2.056],[.873,1.037,1.972],[.925,.994,1.921],[.858,.816,2.047],[.588,.842,2.069]]
    for(let i=1;i<led.length;i++){
      const a=led[i-1],b=led[i]
      beam(parts,ember,[a[0]*s,a[1],a[2]],[b[0]*s,b[1],b[2]],.014)
    }
    for(let i=0;i<6;i++){
      box(chassis,ember,s*(.612+i*.038),.937+i*.003,2.076-i*.005,.016,.021,.013)
    }
    flares.push(glow(shell,'#ff0018',s*.782,.925,2.128,1.404,.79))
    flashers.push(glow(shell,'#ff9509',s*.748,.949,2.163,1.3,.75))
    side(black,[[.714,.569,2.065],[.921,.588,2.035],[.971,.263,1.911],[.803,.295,2.02]])
    side(brake,[[.83,.54,2.061],[.887,.54,2.051],[.921,.344,2.002],[.879,.352,2.02]])
    cyl(chassis,silver,s*.64,.231,2.085,.077,.077,.144,36).rotation.x=pi/2
    cyl(chassis,rubber,s*.64,.231,2.162,.063,.063,.013,36).rotation.x=pi/2
    for(const z of [-1.303,1.293]){
      const axle=group(root,s*.913,.333,z)
      if(z<0)steering.push(axle)
      wheels.push(alloy(axle,s))
      plane(contact,ao,s*.92,.022,z,.78,1.31).rotation.x=-pi/2
      const curve=new T.CatmullRomCurve3(Array.from({length:25},(_,i)=>{
        const angle=i*pi/24
        return new T.Vector3(s*.99,.328+.378*Math.sin(angle),z+.376*Math.cos(angle))
      }))
      mesh(chassis,new T.TubeGeometry(curve,40,.021,7,false),black)
    }
    box(chassis,black,s*.619,1.596,1.595,.14,.097,.429,.03).rotation.x=-.12
    box(chassis,black,s*.777,1.623,1.633,.064,.1,.399,.027)
    const lamp=group(chassis,s*.674,.722,-2.017,-s*.25)
    box(lamp,black,0,0,0,.555,.175,.15,.068)
    for(let j=-1;j<=1;j++){
      cyl(lamp,silver,j*.128,.008,-.069,.055,.055,.021,20).rotation.x=pi/2
      cyl(lamp,lens,j*.128,.008,-.082,.039,.039,.019,20).rotation.x=pi/2
    }
    box(lamp,lens,0,-.058,-.073,.464,.018,.022,.008)
    box(lamp,lens,s*.23,-.018,-.069,.02,.094,.021,.008)
    glow(lamp,'#9abdff',0,0,-.169,2.51,1.11)
    const cone=mesh(shell,new T.CylinderGeometry(1.78,.12,12,32,1,true).translate(0,6,0),shaft,s*.68,.722,-2.099)
    cone.rotation.set(-pi/2-.055,-s*.043,0,'YXZ')
    headlamps.push(cone)
    box(chassis,black,s*.741,.39,-2,.242,.187,.095,.046)
    box(chassis,lens,s*.769,.39,-2.05,.032,.153,.041,.011)
  }
  box(chassis,black,0,.461,-2.049,1.174,.398,.108,.047)
  for(let i=0;i<6;i++)box(chassis,i===5?silver:rubber,0,.317+i*.053,-2.106,1.107,.017,.034,.008)
  box(chassis,black,0,1.65,1.643,1.643,.064,.437,.03)
  box(chassis,yellow,0,1.67,1.785,1.671,.064,.213,.028).rotation.x=-.073
  box(chassis,brake,0,1.603,1.805,.709,.033,.041,.013)
  box(chassis,black,0,1.027,1.953,1.514,.049,.095,.024)
  box(chassis,black,0,.806,2.051,.996,.034,.035,.017)
  box(chassis,black,0,.696,2.058,.538,.177,.04,.018)
  plane(chassis,label('MYVI  1','#ffffff','#080812','bold 99px Arial'),0,.696,2.08,.479,.143)
  plane(chassis,label('MYVI','#faf9ff','transparent','italic 900 122px Arial'),.484,.726,2.047,.197,.046)
  plane(chassis,label('GT','#ba0021','transparent','italic 900 123px Arial'),.637,.723,2.046,.09,.05)
  const logo=painted(art(256,192,c=>{
    c.fillStyle='#f3f5ff';c.beginPath();c.ellipse(128,96,126,93,0,0,pi*2);c.fill()
    c.fillStyle='#141229';c.beginPath();c.ellipse(128,96,111,78,0,0,pi*2);c.fill()
    c.fillStyle='white';c.beginPath();c.moveTo(54,149);c.lineTo(110,44);c.bezierCurveTo(237,11,241,123,118,116);c.lineTo(134,90);c.bezierCurveTo(180,96,193,59,133,73);c.lineTo(90,156);c.fill()
  }),true)
  plane(chassis,logo,0,.921,2.065,.15,.106)
  plane(chassis,logo,0,.69,-2.115,.133,.09,pi)
  for(let i=-2;i<=2;i++)box(chassis,black,.19*i,.193,2.049,.032,.157,.219,.012)
  beam(chassis,black,[.185,1.084,1.909],[-.343,1.136,1.875],.012)
  beam(chassis,rubber,[-.08,1.149,1.867],[-.525,1.149,1.867],.012)
  for(let j=0;j<6;j++)box(chassis,'#292235',0,1.207+j*.054,1.807-j*.04,1.364,.0035,.007)
  // Malaysia flag sticker on the rear window.
  plane(chassis,painted(art(180,96,c=>{
    for(let i=0;i<14;i++){c.fillStyle=i%2?'white':'#fa1540';c.fillRect(0,i*7,180,7)}
    c.fillStyle='#13226b';c.fillRect(0,0,89,55);c.fillStyle='#ffdd53';c.beginPath();c.arc(34,27,21,0,2*pi);c.fill()
    c.fillStyle='#13226b';c.beginPath();c.arc(40,27,18,0,2*pi);c.fill()
    c.fillStyle='#ffe802';c.font='28px sans-serif';c.fillText('✷',46,38)
  })),.562,1.236,1.772,.166,.099).rotation.x=-.637
  batchParts(chassis)
  const burst=group(shell)
  for(const s of [-1,1]){
    const jet=mesh(burst,new T.CylinderGeometry(.004,.068,.86,24,6,true).translate(0,.43,0),flame,s*.64,.231,2.169)
    jet.rotation.x=pi/2
    jets.push(jet)
    glow(burst,'#319aff',s*.64,.225,2.38,1.23,.85)
    glow(burst,'#ff7027',s*.64,.225,2.72,.68,.61)
  }
  function lights(time:number,flash:boolean,boost:boolean,braking:boolean,grounded:boolean){
    contact.visible=grounded
    contact.rotation.x=grounded?shell.rotation.x:0
    brake.color.set(braking?'#ff222d':'#c00a2b').multiplyScalar(braking?3.2:1)
    shaft.uniforms.power.value=flash?2.5:1
    lens.color.setRGB(2.4,3.8,5.2).multiplyScalar(flash?2:1)
    for(const cone of headlamps)cone.scale.y=flash?1.88:1
    burst.visible=boost
    flame.uniforms.time.value=time
    jets.forEach((j,i)=>j.scale.y=1+.21*Math.sin(i*3+time*65))
  }
  return {root,shell,wheels,steering,amber,flares,flashers,lights}
}
