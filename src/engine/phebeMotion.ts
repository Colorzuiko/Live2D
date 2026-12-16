// One independent clock and set of springs per portrait. Expressions do not reset them.
import { createDefaultParams, type ParamValues, type PhysicsConfig } from '../types/live2d'
import { BUST_DEFAULTS } from './bustPhysics'
import { Live2DPhysicsEngine } from './physics'

export const phebeDefaults: PhysicsConfig = {
  ...BUST_DEFAULTS, enabled:true, breathEnabled:true, breathAmp:1, breathSpeed:1,
  bangsFlow:1, strandFlow:1, hairStiffness:1, hairDamping:.72, clothIntensity:1.15, ledPulse:false,
  eyeJellyIntensity:0, earBounce:0, autoBlink:false, blinkInterval:3.4
}
const defaults=createDefaultParams()
const axes=['ParamBodyAngleX','ParamBodyAngleY','ParamBodyAngleZ','ParamAngleX','ParamAngleY','ParamAngleZ'] as const
export class PhebeMotion {
  private physics=new Live2DPhysicsEngine()
  private elapsed=0
  private phase=0
  private filtered=axes.map(()=>0)
  private active=false
  constructor(private offset=0){}
  reset(){
    this.physics=new Live2DPhysicsEngine()
    this.phase=this.elapsed=0
    this.filtered.fill(0)
    this.active=false
  }
  update(dtRaw:number, input:Partial<ParamValues>,config=phebeDefaults,blink=false){
    const p={...defaults,...input}
    const dt=Math.max(0,Math.min(dtRaw,.05))
    const cfg={...config,breathEnabled:false,ledPulse:false}
    if(!config.enabled){
      if(this.active)this.reset()
      for(const axis of axes)p[axis]=0
      p.ParamBreath=.5
      return this.physics.update(dt,p,cfg,blink)
    }
    this.active=true
    this.elapsed+=dt
    this.phase+=dt*1.52*config.breathSpeed
    const t=this.elapsed+this.offset, sin=Math.sin
    // Continuous phase through slider changes, shorter inhalation and a soft exhale.
    const gain=Math.min(1,this.elapsed*1.6)
    const phase=this.phase+.10*sin(t*.85)+this.offset
    const wave=(sin(phase)-.10*sin(phase*2))*.48
    if(config.breathEnabled)p.ParamBreath=Math.max(0,Math.min(1,.5+wave*gain*config.breathAmp))
    const lift=p.ParamBreath-.5
    for(const [i,k] of axes.entries()){
      const rate=i<3?5:8
      this.filtered[i]+=(p[k]-this.filtered[i])*(1-Math.exp(-dt*rate))
      p[k]=this.filtered[i]
    }
    p.ParamBodyAngleX+=gain*(1.15*sin(t*.81)+.42*sin(t*1.39))
    p.ParamBodyAngleY+=lift*5.6+gain*.44*sin(t*.87)
    p.ParamBodyAngleZ+=gain*(1.54*sin(t*.94+.38)+.51*sin(t*1.51-.25))
    p.ParamAngleZ+=gain*(1.8*sin(t*.94-.22)+.7*sin(t*1.26))
    p.ParamAngleY+=gain*1.8*sin(t*1.46-.48)
    // Reuse the Studio two-stage hair pendulums, cloth and damped bust springs.
    // Feed the measured torso lift into inertia; breathing has already been sampled.
    const out=this.physics.update(dt,p,cfg,blink)
    // Two phase components let a gust reach each moving tip after the root.
    // The clock belongs to the model, so neither a new face nor a view swap restarts it.
    const gust=t*1.84+.32*sin(t*1.11)
    const pressure=gain*(.71+.29*sin(t*.78+.36))/Math.sqrt(config.hairStiffness)
    return Object.assign(out,{
      ParamBreezeX:pressure*(sin(gust)+.23*sin(t*3.71)),
      ParamBreezeY:pressure*(Math.cos(gust)+.23*Math.cos(t*3.71)),
      ParamBangsFlow:config.bangsFlow??1,
      ParamStrandFlow:config.strandFlow??1
    })
  }
}

type Point=[number,number]
const ramp=(n:number)=>n<=0?0:n>=1?1:n*n*(3-2*n)
const ellipse=(x:number,y:number)=>Math.max(0,1-x*x-y*y)**2
export function articulatedPose(side:boolean,p:Partial<Record<string,number>>){
  const get=(name:string)=>p['Param'+name]??0
  const breath=(p.ParamBreath??.5)-.5
  const yaw=get('AngleX')/30,pitch=get('AngleY')/30,turn=get('BodyAngleX')/15
  const roll=get('AngleZ')*.004,lean=get('BodyAngleZ')*.0078
  const cx=side?500:513,neck=side?495:514
  const rise=breath*6+get('BodyAngleY')*.54
  const skirt=get('SkirtSway'),ribbon=get('RibbonSway')
  const front=get('HairFront'),a=get('HairSide1'),b=get('HairSide2')
  const c=get('HairBack1'),d=get('HairBack2')
  const rx=get('BustRX'),ry=get('BustRY'),lx=get('BustLX'),ly=get('BustLY')
  const wind=Math.tanh
  const flow=p.ParamStrandFlow??1, fringe=p.ParamBangsFlow??1
  const breezeX=get('BreezeX'),breezeY=get('BreezeY')
  const gust=(phase:number)=>breezeX*Math.cos(phase)-breezeY*Math.sin(phase)
  return (x:number,y:number,id:string):Point=>{
    // Pelvis and spine fall off to planted boots. Rotate the head, face tint and
    // every feature around the same neck joint so the lashes never slide on skin.
    const torso=ramp((1020-y)/660)
    const head=ramp((325-y)/63)
    const theta=lean*torso, angle=roll*head
    const dx=x-neck,dy=y-268
    const hx=dx*(Math.cos(angle)-1)-dy*Math.sin(angle)+yaw*6*head
    const hy=dy*(Math.cos(angle)-1)+dx*Math.sin(angle)-pitch*4*head
    const sx=x+hx-cx,sy=y+hy-760
    const wide=ellipse((x-cx)/180,(y-394)/156)
    let X=cx+sx*Math.cos(theta)-sy*Math.sin(theta)+turn*torso*12+wide*breath*(x-cx)*.052
    let Y=760+sy*Math.cos(theta)+sx*Math.sin(theta)-torso*rise
    // Clothes, locks and their underpainting share the same base deformation.
    if(y>270&&y<530){
      const v=(y-427)/92
      const r=ellipse((x-(side?418:465))/(side?52:70),v)*(side?.74:1)
      const l=ellipse((x-(side?504:560))/(side?75:70),v)
      X+=(rx*r+lx*l)*5.7
      Y+=(ry*r+ly*l)*8.6
      Y-=wide*breath*2.2
      if(side)X-=wide*breath*4.5
      X+=ribbon*4*ellipse((x-(side?472:513))/68,(y-388)/61)
    }
    if(id==='costume'){
      const hem=ramp((y-642)/360)*ramp((1260-y)/175)
      X+=hem*skirt*8*ramp((Math.abs(x-cx)-52)/142)
    }else if(id.startsWith('fringe')){
      // Bend only below the beret. The center point stays between the eyes.
      const middle=id==='fringeC'
      const sign=middle?0:id==='fringeL'?1:-1
      const length=ramp((y-102)/(middle?87:114))
      const phase=.9*length+.44*sign
      const lag=wind(6*front+1.6*a+.46*gust(phase))
      const sway=fringe*length*(middle?(side?4.2:5.8):side&&sign<0?3.8:6)
      X+=sway*lag
      Y+=sway*(.17*sign*lag-.16*lag*lag+.08*gust(phase+.9))
    }else if(id.startsWith('ribbon')||id.startsWith('wisp')){
      // Light flyaways follow the breeze sooner than the long trailing locks.
      const fine=id.startsWith('wisp'),sign=id.endsWith('L')?1:-1
      const root=side&&sign<0?232:200
      const length=ramp((y-root)/(fine?178:411))
      const phase=(fine?.44:1.1)+.33*sign+length*(fine?1.28:2.04)
      const pull=fine?a*(1-length)+b*length:c*(1-length)+d*length
      const lag=wind(3.8*pull+(fine?.83:.57)*gust(phase))
      const sway=flow*length*(fine?19:26)
      X+=sway*lag
      Y+=sway*(-.22*lag*lag+.23*sign*lag+.15*gust(phase+.84))
    }else if(id==='rearL'||id==='rearR'){
      const sign=id==='rearL'?1:-1
      const length=ramp((y-225)/397)
      // Keep the hidden inner edge behind the cape. The loose lengths trail the torso.
      const edge=(side?(sign<0?211:438):sign<0?180:452)+sign*(y-330)*.35
      // The front view's screen-right rear section is only a slim sliver.
      const gap=sign*(x-200-edge)
      const spread=!side&&sign>0?.55*ramp((gap-14)/32):ramp((gap-19)/56)
      const lag=wind(3.4*(c*(1-length)+d*length)+sign*.69*a)
      const deflect=flow*spread*ramp((y-225)/150)
      X+=deflect*(9+12*length)*lag
      Y+=deflect*(sign*lag*3.8+length*lag*lag*2)
    }
    if(id==='lockL'||id==='lockR'){
      const sign=id==='lockL'?1:-1
      const length=ramp((y-247)/226)
      const phase=.87+sign*.37+length*1.26
      const lag=wind(3.4*(a*(1-length)+b*length)+sign*.76*d+.46*gust(phase))
      const bend=flow*length*(side&&sign<0?11:16)
      X+=bend*lag
      Y+=bend*(sign*.23*lag-.17*lag*lag+.09*gust(phase+.72))
    }
    return [X,Y]
  }
}
