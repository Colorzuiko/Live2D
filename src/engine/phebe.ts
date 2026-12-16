// Phebe's rig is shared by the studio WebGL renderer and MZ's PIXI meshes.
import { articulatedPose } from './phebeMotion'
// Both Gemini originals are registered on a 1024 x 1536 stage. L/R in control IDs are anatomical.
type Point = [number,number]
// Resting eye apertures, brow inclination & height, lip shape, gaze x/y, cheek intensity and optional brow asymmetry.
type Face=[number,number,number,number,number,number?,number?,number?,number?]
const faces:Face[]=[
 [1,1,0,0,1],
 [.87,.87,5,2,0],[.7,.7,-6,-3,2,0,-.4],[.62,.45,4,0,0,.8,0,0,5],[.59,.61,5,2,8,-.4],[.58,.64,-1,-1,1,.28,-.38,.9],
 [.59,.61,8,2,2,-.55],[1.14,1.14,0,-6,6,0,.2,.4],[1,1,0,0,0],[.51,.55,-3,0,2,0,-.7,.32],[1.15,1.15,-3,-5,10,.3,0,1],
 [.88,.82,-5,1,2],[.58,.6,8,4,0],[.94,.87,7,2,8],[.57,.59,-5,-1,2,-.2,-.9,.28],[.44,.48,-1,0,4,0,-.6],
 [.7,.72,6,4,0,0,.45],[1.15,1.15,-6,-4,10],[1.24,1.24,-4,-7,11],[.86,.89,-6,-2,2,-.26],[.9,.9,3,2,0],
 [.56,.58,-2,0,4,0,-.6],[.17,.17,0,1,4,0,-.75],[.62,.67,5,2,15,.74],[1.19,1.19,0,-6,7],[.96,.99,2,-1,15,.66,.66],
 [.8,.83,-2,0,2,-.27,-.66],[.63,.62,10,4,0],[0,.34,5,2,2,0,0,0,4],[1.12,1.13,-1,-6,6,0,.1,.34],[.64,.7,1,-2,9,0,0,.1,4],
 [.93,.93,0,0,1,0,0,.4],[.94,.97,-6,-2,9],[.91,.9,-1,-4,9,0,0,.4],[1,1.02,2,-3,9,.36,.1,.18,2],[.92,.92,-1,-1,1,0,0,.12],
 [.79,.8,-5,-2,1,0,-.25,.14],[.58,.61,0,-1,1,.3,0,.43],[0,0,-1,-1,1,0,0,.71],[.71,.7,2,-1,1],[.52,.75,1,-2,1,.7,0,0,6],
 [.59,.58,0,-1,1,0,.39],[.75,.83,1,-3,9,.42,0,.21,5],[0,0,0,-3,12,0,0,.66],[1.19,1.19,-1,-5,4],[1.2,1.2,-6,-6,10],
 [1.22,1.21,-3,-7,11],[.08,.08,-8,-1,10,0,-.6,.72],[1.07,1.07,0,-4,6,0,0,.54],[1.04,1.04,0,-3,4],[1.17,1.17,-3,-4,3],
 [1.03,1.05,-5,-3,3,0,0,.38],[.67,.7,1,-2,12,0,0,.51],[1,1,-1,-1,1,0,0,.39],[.86,.9,-4,-2,1,.63,-.25,.88],[.62,.65,4,2,15,.45,0,1],
 [.94,1.08,1,-2,7,0,0,0,7],[0,0,0,0,1],[0,0,-1,-6,7],[0,0,-3,-3,14,0,0,.4,5],[1,1,0,-3,1,0,0,.42]
]
export const mouths=[[21,1.65],[25,5],[20,4.5],[25,4],[15,5],[27,12],[36,23],[14,15],[31,7],[35,12],[23,10],[25,27],[21,6],[25,16],[23,18],[14,7]]
// Centers and fitted extents for the left-facing drawings. Each pair contains
// two different projections of the lids, never a reflected frontal sprite.
type Placement = [x:number,y:number,w:number,h:number]
export const leftEyes:Placement[][]=[
 [[449,188,20,26.7],[449,188,21,27],[449,187,21,29],[449,188,19,27],
  [449,189,21,21],[449,191,21,16],[449,192,22,12],[450,193,21,8],
  [449,189,22,22],[449,190,21,24],[449,190,22,15],[450,191,21,10]],
 [[505,180,49,30],[505,180,49,30],[505,179,49,32],[505,180,49,30],
  [505,181,48,24],[505,183,48,18],[505,184,48,14],[505,185,46,10],
  [502,181,50,26],[505,182,49,29],[502,182,48,18],[505,183,46,14]]
]
// Measured iris centers as a fraction of each trimmed plate, before reflection.
const frontalIris=[.392,.393,.410,.394,.413,.442,.43,.5,.46,.39,.45,.5]
const farIris=[.698,.729,.732,.682,.722,.718,.687,.5,.705,.694,.731,.5]
const nearIris=[.376,.38,.35,.37,.404,.416,.406,.5,.464,.39,.519,.5]
export const leftMouths:Placement[]=[
 [471,232,17,2],[472,232,19,4],[471,232,16,4],[472,232,22,3.6],
 [470,232,12,4],[472,232,21,10],[474,232,28,19],[470,231,11,14],
 [472,232,24,8],[474,232,27,11],[471,232,19,9],[472,231,20,23],
 [472,232,18,5],[472,233,21,12],[472,231,19,15],[470,232,13,6]
]
const clamp=(x:number)=>Math.max(0,Math.min(1,x))
const ease=(x:number)=>clamp(x)**2*(3-2*clamp(x))
const mix=(a:number,b:number,f:number)=>a+(b-a)*f
type MapPoint=(x:number,y:number)=>Point
type Layer={move:MapPoint,alpha:number,grey:number}
export type Cue={number:number,strength?:number,previous?:number,aperture?:number,brow?:number,tongue?:number,tremble?:number,mouth?:number}
export function phebePose(side:boolean,params:Partial<Record<string,number>>,time:number,cue?:Cue){
 const get=(k:string,d=0)=>params['Param'+k]??d
 const n=cue?.number??0
 const layers:Record<string,Layer>={}
 const put=(id:string,move:MapPoint,alpha=1,grey=0)=>{if(alpha>.001)layers[id]={move,alpha,grey}}
 const move=articulatedPose(side,params)
 const rest:MapPoint=(x,y)=>[x,y]
 for(const id of ['costume','rearL','rearR','lockL','lockR','fringeL','fringeR','fringeC','ribbonL','ribbonR','wispL','wispR'])put(id,rest)

 const gray=n===44 ? 1 : n===50 ? .26 : 0
 if(gray)put('tone',rest,1,n===50?2:gray)
 const f=faces[n]??faces[0],from=faces[cue?.previous??0]??f,blend=cue?.strength??1
 const value=(i:number)=>mix(from[i]??0,f[i]??0,blend)
 const box=(id:string,x:number,y:number,w:number,h:number,r=0,opacity=1,grey=0,fx?:MapPoint)=>{
   const c=Math.cos(r),s=Math.sin(r)
   put(id,(u,v)=>{
     const [a,b]=fx?fx(u,v):[u,v],xx=(a-.5)*w,yy=(b-.5)*h
     const puff=id.endsWith('_10')?(get('CheekPuff')+([23,55].includes(n)?.36:0))*Math.sign(x-(side?472:515)):0
     return [x+c*xx-s*yy+puff,y+s*xx+c*yy]
   },opacity,grey)
 }
 for(let i=0;i<2;i++){
   const suffix=i?'L':'R',dir=i?1:-1,prefix='eye'+i+'_'
   const ex=side?(i?505:449):(i?554:474),ey=side?(i?180:188):182,ew=side?(i?49:20):46
   const aperture=get('Eye'+suffix+'Open',1)*value(i)*(cue?.aperture??1)
   // Paired catalog poses change lid designs together. Drawn asymmetry is still
   // expressed as aperture and brow movement. Preserve intentional winks/winces.
   const paired=n!==28&&(cue?.previous!==28||blend===1)&&Math.abs(get('EyeLOpen',1)-get('EyeROpen',1))<.001
   const opening=paired?(value(0)+value(1))*.5*get('Eye'+suffix+'Open',1)*(cue?.aperture??1):aperture
   const gx=Math.max(-1,Math.min(1,get('EyeBallX')+value(5)))
   const gy=Math.max(-1,Math.min(1,get('EyeBallY')+value(6)))
   const browY=(side?(i?157:165):160.5)+value(3)+dir*value(8)+(cue?.brow??0)*.48-get('Brow'+suffix+'Y')*10
   box(prefix+3,ex+(side?(i?-5:-4):(i?-3:2)),browY,ew*(side&&!i?.87:1), (side&&!i?5:8)+get('Brow'+suffix+'Form')*2,-dir*(value(2)*.043+get('Brow'+suffix+'Angle')*.43),1)
   const blush=Math.max(value(7),get('Cheek'))
   if(side)box(prefix+10,i?509:458,i?203:207,i?48:17,i?20:14,i?-.08:.18,blush*.92)
   else box(prefix+10,ex+dir*3,ey+21,ew*1.12,22,0,blush)
   const symbolX=ex+(side&&!i?4:0)
   if(n===43&&side)box(prefix+'caret',symbolX,ey,i?30:15,i?19:15,i?-.065:.09)
   else if(n===43||n===58)box(prefix+7,symbolX,ey,-dir*(n===43?21:ew*.64),n===43?ew*.56:20,n===43?dir*Math.PI/2:0)
   else if(n===57)box(prefix+'ink',symbolX,ey,ew*.84,8)
   else if(n===59){
     // Rotate in the eye's own plane before projecting the far eye in perspective.
     const c=Math.cos(time*3*dir),s=Math.sin(time*3*dir)
     box(prefix+6,symbolX,ey,side&&!i?16:33,side&&!i?24:34,0,1,0,
       (u,v)=>[.5+c*(u-.5)-s*(v-.5),.5+s*(u-.5)+c*(v-.5)])
   }
   else {
     const happy=get('Eye'+suffix+'Smile')>.4||[38,53,60].includes(n)
     // Lowered eyelids occlude, rather than flatten, the drawn irises.
     let tile=0
     if(opening<.13)tile=happy?11:7
     else if(opening<.38)tile=6
     else if(opening<.54)tile=5
     else if([4,6,12,13,16,23,27,55].includes(n))tile=8
     else if([3,30,37,39,40,41,42,52].includes(n))tile=10
     else if(opening<.68)tile=5
     else if([17,18,36,45].includes(n))tile=9
     else if([44,49].includes(n))tile=3
     else if([24,46,50].includes(n))tile=2
     else if([7,34].includes(n))tile=1
     else if(opening<.85)tile=4
     const [lx,ly,lw,h]=side?leftEyes[i][tile]:[ex,ey+(1-aperture)*5,(tile===0?1:dir)*ew,[30,30,32,32,24,18,13,10,23,30,19,14][tile]]
     const vertical=[1,1,1.18,1.18,.74,.57,.27,0,.77,1,.7,0][tile]
     const adjust=1+Math.max(-.14,Math.min(.13,(aperture-vertical)*.52))
     const closed=tile===7||tile===11
     const measured=side?(i?nearIris:farIris)[tile]:!i&&!tile?.619:frontalIris[tile]
     const pivot=side?(i?499:453):514+dir*35
     const travel=side&&!i?1.35:3.4
     const dx=Math.max(-.128,Math.min(.128,(pivot-lx+gx*travel)/lw+.5-measured))
     const dy=-gy*.057
     box('lid'+i+'_'+tile,lx,ly,lw,h*adjust,0,1,gray,(u,v)=>{
       if(closed)return [u,v]
       // Pin corners, crease and lash border. Gaze acts in the central iris only.
       const edge=ease(u/.32)*ease((1-u)/.29)*ease((v-.18)/.35)*ease((1-v)/.28)
       return [u+edge*dx,v+edge*dy]
     })
     if(aperture>.38)box(prefix+11,side?(i?499:451):ex-1,ey,side&&!i?6:12,side&&!i?9:14,0,get('EyeStarry'))
   }
   if([17,18,45,47].includes(n)){
     const tx=side?(i?516:454):ex+dir*ew*.26
     box(prefix+8,tx,ey+(side?10:12),side&&i?15:9,side?5:7,0,.85)
     if(n===47)box(prefix+'stream',tx+(side&&!i?3:0),ey+(side?22:25)+Math.sin(time*6)*3,side&&!i?4:6,side&&!i?22:30,side&&!i?-.23:0)
   }
   if(i&&[10,11,17,18,19,49].includes(n))box(prefix+9,ex+ew*.51,ey+12+Math.sin(time*3)*2,7,17)
 }
 const talk=get('MouthOpenY'),form=get('MouthForm'),tongue=cue?.tongue??0
 let shape=n?f[4]:form<-.25?2:form<.1?0:1
 if(talk>.07)shape=get('MouthFunnel')+get('MouthPucker')>.42?7:form<-.3?10:talk>.62?6:talk>.23?5:4
 else if(tongue>.025)shape=13
 const [mx,my,w,h]=side?leftMouths[shape]:[515,233,...mouths[shape]]
 let mw=w,mh=h
 if(talk>.07)mh=Math.max(2,mh*(.33+talk*.85))
 if(shape===13)mh=5+Math.ceil(tongue*3)*4
 if(n===31)mw=side?29:39
 if(n===35&&talk<=.07){mw=side?18:24;mh=side?3.2:3.75}
 if(n===21&&talk<=.07)mh=9
 if(n===32&&talk<=.07)mh=6
 if((n===51||n===50)&&talk<=.07){mw=side?23:29;mh=5.1}
 if(n===48)mw*=.85
 if(n===7){mw*=.86;mh*=.92}
 if(n===39){mw*=1.27;mh*=1.25}
 if([22,30,36,56,57].includes(n)){mw*=.74;mh*=.72}
 if(n===29){mw*=1.13;mh*=1.11}
 if([32,34,42].includes(n))mw*=1.15
 box('lip'+shape,mx+get('MouthX')*3+(cue?.tremble??0),my,mw,mh*(cue?.mouth??1),
   [5,30,39,40,42].includes(n)?(side?-.14:-.22):0,1,gray)
 return (id:string,src:Float32Array,dst:Float32Array)=>{
   const l=layers[id]
   if(!l)return {opacity:0,cheekBlush:0,ledGlow:0,sparkleBoost:0}
   for(let j=0;j<src.length;j+=2){
     const [u,v]=l.move(src[j],src[j+1])
     const [x,y]=move(u,v,id)
     dst[j]=x;dst[j+1]=y
   }
   return {opacity:l.alpha,cheekBlush:-l.grey,ledGlow:0,sparkleBoost:0}
 }
}
