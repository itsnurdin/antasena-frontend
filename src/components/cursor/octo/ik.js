import * as T from 'three';
import {MAX_REACH} from './motion.js';
const V=T.Vector3;
const lock=(x,min,max)=>Math.max(min,Math.min(max,x));
const zero=new V();
function spring(position,velocity,target,h,k,damping){
  velocity.addScaledVector(position,-k*h).addScaledVector(target,k*h).multiplyScalar(Math.exp(-damping*h));
  position.addScaledVector(velocity,h);
}
function step(state,target,dt){
  // Integrate in short substeps even when the display is under load.
  const n=Math.max(1,Math.ceil(dt*120)),h=dt/n;
  if(target && !state.active) {
    state.active=true;state.goal.copy(target);state.velocity.copy(zero);
  }
  for(let j=0;j<n;j++){
    if(target)spring(state.goal,state.velocity,target,h,950,42);
    state.speed+=((target?1:0)-state.weight)*610*h;
    state.speed*=Math.exp(-(target?35:23)*h);
    state.weight+=state.speed*h;
  }
  if(!target && Math.abs(state.weight)<.0007 && Math.abs(state.speed)<.02){
    state.active=false;state.weight=state.speed=0;
  }
}
function solve(points,target,side,weight,pressed) {
  // A bend guide supplies a pole for an otherwise straight chain. Preserve
  // the guide's curvature with variable segment lengths, then solve forward
  // and backward. Only the distal four segments stretch beyond normal reach.
  const root=points[0], vec=target.clone().sub(root), span=vec.length();
  const arc=lock(1.05*MAX_REACH-span,.15,1.05);
  const guide=[root.clone()], lengths=[0];
  for(let i=1;i<6;i++){
    const t=i/5, w=Math.sin(t*Math.PI);
    const point=root.clone().lerp(target,t);
    point.addScaledVector(root,w*(.25+arc*(1-t)));
    point.y+=w*(.18+arc*.17)*(pressed?1:.8);
    point.x+=side*w*(.12+arc*.17);
    if(target.y>1 && i<4)point.z+=w*.43;
    if(i===1) point.lerp(points[1],.58);
    guide.push(point);
    lengths.push(point.distanceTo(guide[i-1]));
  }
  // Blend the current spline into the guide before iterative constraint projection.
  for(let i=1;i<5;i++)guide[i].lerp(points[i],.128);
  const dir=new V();
  function snap(a,b,length){
    dir.subVectors(b,a).normalize();b.copy(a).addScaledVector(dir,length);
  }
  for(let s=0;s<8;s++){
    guide[5].copy(target);
    for(let i=5;i>0;i--)snap(guide[i],guide[i-1],lengths[i]);
    guide[0].copy(root);
    for(let i=1;i<6;i++)snap(guide[i-1],guide[i],lengths[i]);
  }
  guide[5].copy(target);
  for(let i=1;i<=5;i++)points[i].lerp(guide[i],weight);
}
function projectTarget(pt,camera,front=true){
  // A parallel camera ray is intersected with the grip plane. Slide along
  // that ray near the deck so screen alignment survives the height limit.
  const v=new V(pt.x,pt.y,0).unproject(camera);
  const axis=camera.getWorldDirection(new V());
  const origin=new V(0,.55,0).addScaledVector(axis,front?-1.38:.45);
  v.addScaledVector(axis,origin.sub(v).dot(axis));
  if(v.y<.1 && Math.abs(axis.y)>.01)v.addScaledVector(axis,(.1-v.y)/axis.y);
  return v;
}
export class CursorIK {
  constructor(){
    this.limbs=Array.from({length:8},()=>({active:false,weight:0,speed:0,goal:new V(),velocity:new V()}));
    this.targets=[];this.dispatch=false;this.locked=false;this.pointer=null;this.arm=-1;
  }
  get settling(){return this.limbs.some(l=>l.active)}
  // Accept a world-space Vector3 for direct scene integrations. Normalized
  // viewport coordinates are used only by the built-in pointer playground.
  apply(p,camera,dt){
    const local=world=>world.clone().sub(p.center).applyQuaternion(p.rotation.clone().invert());
    const world=v=>v.clone().applyQuaternion(p.rotation).add(p.center);
    const pointer=this.pointer;
    let cursor=null;
    if(!this.dispatch && pointer) {
      cursor=pointer.isVector3?pointer:projectTarget(pointer,camera);
      if(!this.locked||this.arm<0) {
        let best=Infinity;
        for(let i=0;i<4;i++){
          const d=world(p.arms[i][5]).distanceToSquared(cursor)*(this.arm===i?.91:1);
          if(d<best){this.arm=i;best=d}
        }
      }
    }
    p.twists=new Array(8).fill(0);
    this.limbs.forEach((l,i)=>{
      const el=this.targets[i];
      const dest=this.dispatch&&el?(el.isVector3?el:projectTarget(el,camera,i<4)):this.arm===i?cursor:null;
      if(!l.active&&!dest)return;
      step(l,dest,Math.min(.24,dt));
      if(!l.active)return;
      const w=lock(l.weight,-.117,1.03), q=local(l.goal), side=i%2?1:-1;
      solve(p.arms[i],q,side,w,this.dispatch||this.locked);
      p.twists[i]=side*(this.locked?.68:.32)*w;
      if(i===this.arm&&!this.dispatch){
        p.gazeX=T.MathUtils.lerp(p.gazeX,lock(q.x*.58,-1,1),w);
        p.gazeY=T.MathUtils.lerp(p.gazeY,lock((q.y-.7)*.6,-1,1),w);
      }
    });
  }
}
