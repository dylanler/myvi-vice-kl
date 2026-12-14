import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export type Paint = string | number | T.Material
export type Point = [number, number, number]
export const pi = Math.PI
export const clamp = T.MathUtils.clamp
let seed = 1879
export function random() {seed = (seed * 16807) % 2147483647; return seed / 2147483647}
export const range = (a:number,b:number)=>a+random()*(b-a)
export const pick = <A>(values:A[])=>values[Math.floor(random()*values.length)]
export const scene = new T.Scene()
export function group(parent:T.Object3D,x=0,y=0,z=0,ry=0){
  const g=new T.Group()
  g.position.set(x,y,z)
  g.rotation.y=ry
  parent.add(g)
  return g
}
const matCache = new Map<Paint,T.MeshBasicMaterial>()
export function solid(p:Paint){
  if(typeof p==='object')return p
  if(!matCache.has(p))matCache.set(p,new T.MeshBasicMaterial({color:p}))
  return matCache.get(p)!
}
export function mesh(parent:T.Object3D,geo:T.BufferGeometry,paint:Paint,x=0,y=0,z=0){
  const m=new T.Mesh(geo,solid(paint))
  m.position.set(x,y,z)
  parent.add(m)
  return m
}
const cube=new T.BoxGeometry(), panel=new T.PlaneGeometry()
export function box(g:T.Object3D,p:Paint,x:number,y:number,z:number,w:number,h:number,d:number,r=0){
  if(r>0)return mesh(g,new RoundedBoxGeometry(w,h,d,2,r),p,x,y,z)
  const m=mesh(g,cube,p,x,y,z)
  m.scale.set(w,h,d)
  return m
}
export function plane(g:T.Object3D,p:Paint,x:number,y:number,z:number,w:number,h:number,ry=0){
  const m=mesh(g,panel,p,x,y,z)
  m.scale.set(w,h,1);m.rotation.y=ry
  return m
}
export function cyl(g:T.Object3D,p:Paint,x:number,y:number,z:number,rt:number,rb:number,h:number,n=12){
  return mesh(g,new T.CylinderGeometry(rt,rb,h,n),p,x,y,z)
}
export function beam(g:T.Object3D,p:Paint,a:Point,b:Point,r:number,n=6,endRadius=r){
  const dir=new T.Vector3(...b).sub(new T.Vector3(...a))
  const m=cyl(g,p,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,endRadius,r,dir.length(),n)
  m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize())
  return m
}
export function polygon(g:T.Object3D,p:Paint,points:Point[]){
  const vertices:number[]=[]
  for(let i=2;i<points.length;i++)vertices.push(...points[0],...points[i-1],...points[i])
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(new Array(vertices.length/3*2).fill(0),2))
  geo.computeVertexNormals()
  const mat=solid(p)
  mat.side=T.DoubleSide
  return mesh(g,geo,mat)
}
export function art(w:number,h:number,draw:(c:CanvasRenderingContext2D)=>void){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  // Keep the source pixels available for texture uploads after a GPU reset.
  draw(canvas.getContext('2d',{willReadFrequently:true})!)
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
  return tex
}
export function painted(tex:T.Texture,transparent=false){
  return new T.MeshBasicMaterial({map:tex,transparent,depthWrite:!transparent})
}
export function radial(strength:number){
  return art(128,128,c=>{
    const grad=c.createRadialGradient(64,64,0,64,64,64)
    for(let i=0;i<=32;i++)grad.addColorStop(i/32,'rgba(255,255,255,'+Math.pow(1-i/32,strength)+')')
    c.fillStyle=grad;c.fillRect(0,0,128,128)
  })
}
const halo=radial(3)
const glowCache = new Map<Paint,T.SpriteMaterial>()
export function glow(g:T.Object3D,col:string|number,x:number,y:number,z:number,w:number,h=w){
  if(!glowCache.has(col))glowCache.set(col,new T.SpriteMaterial({map:halo,color:col,blending:T.AdditiveBlending,transparent:true,depthWrite:false,fog:false}))
  const s=new T.Sprite(glowCache.get(col))
  s.position.set(x,y,z);s.scale.set(w,h,1);g.add(s)
  return s
}
const poolMaterials=new Map<Paint,T.MeshBasicMaterial>()
export function pool(g:T.Object3D,col:string|number,x:number,y:number,z:number,w:number,d:number){
  if(!poolMaterials.has(col))poolMaterials.set(col,new T.MeshBasicMaterial({color:col,map:radial(1.8),transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
  const m=plane(g,poolMaterials.get(col)!,x,y,z,w,d)
  m.rotation.x=-pi/2
  return m
}
const atlases=new Map<T.Material,{material:T.Material,x:number,y:number,w:number,h:number}>()
// All UVs come from unit planes. Pad each tile to avoid color bleed in the mipmaps.
export function atlas(materials:T.MeshBasicMaterial[],nx:number,ny:number,width:number,height:number){
  const page=painted(art(nx*width,ny*height,c=>{
    c.fillStyle='#170f32';c.fillRect(0,0,nx*width,ny*height)
    materials.forEach((m,i)=>{
      const x=i%nx,y=Math.floor(i/nx)
      c.drawImage(m.map!.image as HTMLCanvasElement,width*x+3,height*y+3,width-6,height-6)
    })
  }))
  page.map!.anisotropy=2
  materials.forEach((m,i)=>atlases.set(m,{material:page,
    x:(i%nx+4/width)/nx,y:1-(Math.floor(i/nx)+1-4/height)/ny,
    w:(1-8/width)/nx,h:(1-8/height)/ny}))
}
// Collapse static, identically shaded geometry, retaining independent moving parts.
export function batch(root:T.Group){
  const buckets=new Map<T.Material,T.BufferGeometry[]>()
  const originals:T.Mesh[]=[]
  root.updateWorldMatrix(true,true)
  const inv=root.matrixWorld.clone().invert()
  root.traverse(obj=>{
    if(!(obj instanceof T.Mesh)||obj.userData.dynamic)return
    const mat = obj.material as T.MeshBasicMaterial
    if(mat.transparent || !(mat instanceof T.MeshBasicMaterial))return
    const basic=!mat.map
    const tile=atlases.get(mat)
    const key=basic?combined:(tile?.material??mat)
    let geo=obj.geometry.index?obj.geometry.toNonIndexed():obj.geometry.clone()
    geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,obj.matrixWorld))
    if(basic){
      const count=geo.attributes.position.count
      const cols=new Float32Array(count*3)
      for(let j=0;j<count;j++)mat.color.toArray(cols,j*3)
      geo.setAttribute('color',new T.BufferAttribute(cols,3))
      geo.deleteAttribute('uv')
    }
    if(tile){
      const uv=geo.getAttribute('uv')
      for(let i=0;i<uv.count;i++)uv.setXY(i,tile.x+uv.getX(i)*tile.w,tile.y+uv.getY(i)*tile.h)
    }
    geo.deleteAttribute('normal')
    if(!buckets.has(key))buckets.set(key,[])
    buckets.get(key)!.push(geo)
    originals.push(obj)
  })
  for(const obj of originals)obj.removeFromParent()
  const prune=(obj:T.Object3D)=>{
    for(const child of [...obj.children]){
      if(child instanceof T.Group) {
        prune(child)
        if(!child.children.length)obj.remove(child)
      }
    }
  }
  prune(root)
  for(const [mat,geos] of buckets)mesh(root,mergeGeometries(geos),mat)
}
const combined=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})

// Merge rigid, untextured parts within one suspension or steering joint. Keep
// normals and the material instance so clearcoat and animated LEDs survive.
export function batchParts(root:T.Group){
  root.updateWorldMatrix(true,true)
  const inverse=root.matrixWorld.clone().invert()
  const buckets=new Map<T.Material,T.BufferGeometry[]>()
  const originals:T.Mesh[]=[]
  root.traverse(obj=>{
    if(!(obj instanceof T.Mesh)||obj.material.map||obj.material.transparent)return
    const mat=obj.material as T.Material
    const geo=obj.geometry.index?obj.geometry.toNonIndexed():obj.geometry.clone()
    geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,obj.matrixWorld))
    geo.deleteAttribute('uv')
    if(!buckets.has(mat))buckets.set(mat,[])
    buckets.get(mat)!.push(geo)
    originals.push(obj)
  })
  for(const obj of originals)obj.removeFromParent()
  for(const [mat,geos] of buckets){
    const m=mesh(root,mergeGeometries(geos),mat)
    m.castShadow=m.receiveShadow=mat instanceof T.MeshStandardMaterial
  }
}
