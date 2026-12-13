import * as T from 'three'
import { batch,box,cyl,group,plane,scene } from './mesh'
import { label } from './myvi'

// Joint origins are at the hips, shoulders and knees so the shoes plant on the street.
export function makeWalker(){
  const root=group(scene)
  root.visible=false
  const body=group(root)
  const shirt='#241946',denim='#102042',skin='#bd744e',accent='#fd2879'
  const joints:{hip:T.Group,knee:T.Group,arm:T.Group,side:number}[]=[]
  const badge=label('VICE','#fff9cf',accent,'italic 900 115px "Barlow Condensed"')
  const torso=group(body)
  box(torso,shirt,0,1.125,0,.51,.627,.318,.093)
  box(torso,'#362468',0,1.388,.095,.462,.177,.253,.074)
  box(torso,accent,0,.866,0,.477,.067,.33,.033)
  plane(torso,badge,0,1.182,.165,.336,.11)
  cyl(torso,skin,0,1.539,0,.158,.142,.295)
  cyl(torso,'#20162d',0,1.621,0,.173,.164,.14)
  cyl(torso,'#fd277f',0,1.731,0,.129,.181,.15)
  box(torso,'#ffb718',0,1.676,-.138,.32,.047,.304,.018)
  box(torso,'#201229',0,1.571,-.139,.296,.079,.06,.024)
  box(torso,'#ffdf44',0,1.719,.16,.097,.046,.021)
  for(const side of [-1,1]){
    const hip=group(body,side*.137,.87,0)
    const knee=group(hip,0,-.39,0)
    const arm=group(body,side*.285,1.349,0)
    box(torso,skin,side*.157,1.527,0,.047,.076,.085,.02)
    box(hip,denim,0,-.184,0,.21,.478,.219,.051)
    box(knee,'#172349',0,-.161,0,.182,.402,.184,.051)
    box(knee,'#eeeaff',0,-.377,-.055,.205,.147,.323,.041)
    box(knee,accent,0,-.374,.095,.159,.052,.025,.012)
    box(arm,shirt,0,-.139,0,.156,.397,.231,.061)
    box(arm,accent,0,-.259,0,.159,.055,.227,.024)
    box(arm,skin,0,-.428,-.059,.115,.326,.139,.044).rotation.x=.352
    joints.push({hip,knee,arm,side})
    batch(knee)
    batch(arm)
  }
  batch(torso)
  let cycle=0
  return {root,animate(dt:number,v:number){
    const stride=Math.min(1,Math.abs(v)*.243)
    cycle+=Math.min(12,Math.abs(v)*2.69)*dt*Math.sign(v)
    body.position.y=.003+Math.abs(Math.sin(cycle))*.065*stride
    body.rotation.y=Math.cos(cycle)*stride*.125
    for(const j of joints){
      const phase=Math.sin(cycle)*j.side*stride
      j.hip.rotation.x=phase*.67
      j.knee.rotation.x=-Math.max(0,-Math.cos(cycle)*j.side)*stride*.653
      j.arm.rotation.x=-phase*.618
      j.arm.rotation.z=j.side*.114
    }
  }}
}
