import * as T from 'three';
import {radiusAt} from './profile.js';
const V=T.Vector3, PI=Math.PI, TAU=2*PI;
const polar=[0,1,3,5,7,6,4,2];
const R=28, N=80, steps=40;
const smooth=(x,a,b)=>T.MathUtils.smoothstep(x,a,b);
const bands=Array.from({length:R},(_,j)=>{
  const a=j*TAU/R-5*TAU/R;
  return {x:Math.sin(a),y:Math.cos(a),ventral:smooth(-Math.cos(a),.06,.49)};
});
const radius=u=>.071+.189*Math.pow(1-u,1.07);

// A cubic through all six joints. Parallel transport prevents the underside
// and cups from flipping when the arm points along the vertical.
export class Path {
  constructor(index) {
    this.a=(polar.indexOf(index)-.5)*PI/4;
    this.d=new V(Math.sin(this.a),0,Math.cos(this.a));
    this.right=new V(this.d.z,0,-this.d.x);
    this.rings=Array.from({length:steps+1},()=>({c:new V(),x:new V(),y:new V(),z:new V()}));
    this.tangents=Array.from({length:6},()=>new V());
  }
  sample(u,c,z) {
    const i=Math.min(4,Math.floor(u*5)), t=u*5-i, b=t*t, a=b*t;
    const p=this.joints[i], q=this.joints[i+1], m=this.tangents[i], n=this.tangents[i+1];
    c.copy(p).multiplyScalar(1-3*b+2*a).addScaledVector(q,3*b-2*a)
     .addScaledVector(m,t-2*b+a).addScaledVector(n,a-b);
    z.copy(p).multiplyScalar(6*(b-t)).addScaledVector(q,6*(t-b))
     .addScaledVector(m,1-4*t+3*b).addScaledVector(n,3*b-2*t).normalize();
  }
  update(points,twist=0) {
    this.joints=points;
    const m=this.tangents;
    m[0].copy(this.d).multiplyScalar(.42);
    for(let i=1;i<5;i++){
      const len=Math.min(points[i].distanceTo(points[i-1]),points[i].distanceTo(points[i+1]));
      m[i].subVectors(points[i+1],points[i-1]).normalize().multiplyScalar(len);
    }
    m[5].subVectors(points[5],points[4]);
    const q=new T.Quaternion();
    for(let k=0;k<=steps;k++){
      const f=this.rings[k], prev=this.rings[k-1];
      this.sample(k/steps,f.c,f.z);
      if(!k) f.x.copy(this.right);
      else f.x.copy(prev.x).applyQuaternion(q.setFromUnitVectors(prev.z,f.z));
      if(twist)f.x.applyAxisAngle(f.z,twist*(smooth(k/steps,.35,1)-smooth((k-1)/steps,.35,1)));
      f.y.crossVectors(f.z,f.x).normalize();
    }
  }
}

export const palette=[
  {top:0xf3634a,belly:0xffd0bf,rim:0xffe4d7,well:0xea9886},
  {top:0x53ceb1,belly:0xcff6ea,rim:0xe6fff3,well:0x80cdbb}
];
function vinyl(){
  const m=new T.MeshPhysicalMaterial({vertexColors:true,roughness:.235,clearcoat:.35,clearcoatRoughness:.21,envMapIntensity:.76});
  m.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('reflectedLight.directSpecular +','0.004*reflectedLight.directSpecular +')
      .replace('clearcoatSpecularDirect +','0.005*clearcoatSpecularDirect +')
      .replace('#include <opaque_fragment>',`
      float rim=pow(1.-max(dot(normal,normalize(vViewPosition)),0.),3.);
      outgoingLight+=.045*diffuseColor.rgb*rim;
      #include <opaque_fragment>`);
  };
  return m;
}

// Shared indexed collar. Each arm starts on a closed boundary made of an
// upper arc, a shared web edge, a lower arc and a second shared web edge.
// Only crown and oral poles are triangles. All other patches are quad strips.
export function makeSurface(paths) {
  const geom=new T.BufferGeometry(), faces=[], colors=[], verts=[], edges=[];
  function vert(weight=0){
    const i=verts.length;
    colors.push(weight);verts.push(new V());edges.push([]);return i;
  }
  function edge(a,b){edges[a].push(b);edges[b].push(a)}
  const ring=(n,weight)=>Array.from({length:n},(_,i)=>vert(typeof weight==='function'?weight(i):weight));
  function strip(a,b){
    for(let i=0,n=a.length;i<n;i++){
      const j=(i+1)%n;
      faces.push(a[i],a[j],b[i],a[j],b[j],b[i]);edge(a[i],a[j]);edge(a[i],b[i]);
    }
  }
  function close(a,v,flip=false){
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length;faces.push(a[flip?j:i],a[flip?i:j],v);edge(a[i],a[j]);edge(a[i],v);
    }
  }
  const levels=[.338,.391,.445,...Array.from({length:42},(_,i)=>.492+1.828*Math.sin((i/42)*PI/2))];
  const head=levels.map(()=>ring(N,0)), top=vert(0);
  for(let i=1;i<levels.length;i++)strip(head[i-1],head[i]);
  close(head.at(-1),top);
  const underside=[[.57,-.316],[.48,-.36],[.37,-.38],[.23,-.394],[.11,-.4]];
  const belly=underside.map(()=>ring(N,1)), base=vert(1);
  for(let i=1;i<belly.length;i++)strip(belly[i],belly[i-1]);
  close(belly.at(-1),base,true);
  const webs=polar.map(()=>[vert(),vert(.15),vert(.92)]);
  const blend=[...head[0],...head[1],...head[2],...belly[0],...belly[1],...webs.flat()];
  const sleeves=polar.map((id,l)=>{
    const root=[], offset=l*10;
    for(let j=0;j<=10;j++)root.push(head[0][(offset+j)%N]);
    root.push(...webs[(l+1)%8]);
    for(let j=10;j>=0;j--)root.push(belly[0][(offset+j)%N]);
    root.push(...webs[l].slice().reverse());
    const s=[root];
    for(let k=1;k<=steps+4;k++) {
      const r=ring(R,j=>bands[j].ventral);
      strip(r,s[k-1]);s.push(r);
      if(k<=10)blend.push(...r);
    }
    const pole=vert(.36);
    close(s.at(-1),pole,true);
    return {s,pole,path:paths[id]};
  });
  const ref=verts.map(()=>new V()), tmp=blend.map(()=>new V());
  const pos=new T.BufferAttribute(new Float32Array(verts.length*3),3).setUsage(T.DynamicDrawUsage);
  const col=new T.BufferAttribute(new Float32Array(verts.length*3),3);
  geom.setAttribute('position',pos);geom.setAttribute('color',col);geom.setIndex(faces);
  const m=vinyl(), mesh=new T.Mesh(geom,m);
  mesh.name='Continuous vinyl • crown, umbrella, eight arms';mesh.frustumCulled=false;
  const smoke=new T.MeshPhysicalMaterial({color:0x38282c,transparent:true,opacity:.76,roughness:.25,clearcoat:.4,clearcoatRoughness:.24,envMapIntensity:.6,depthWrite:false,depthFunc:T.EqualDepth});
  smoke.onBeforeCompile=m.onBeforeCompile;
  const depth=new T.Mesh(geom,new T.MeshBasicMaterial({colorWrite:false}));
  depth.name='Smoked glass depth prepass';depth.frustumCulled=false;depth.renderOrder=3;depth.visible=false;
  // Hold neutral head vertices in a separate array so no deformation accumulates.
  for(let j=0;j<N;j++){
    const a=(j-10)*TAU/N, x=Math.sin(a), z=Math.cos(a);
    levels.forEach((h,i)=>ref[head[i][j]].set(x*radiusAt(h),h,z*radiusAt(h)));
    underside.forEach(([r,h],i)=>ref[belly[i][j]].set(x*r,h,z*r));
    if(j%10===0)[[.714,.16],[.743,-.008],[.676,-.18]].forEach(([r,h],i)=>ref[webs[j/10][i]].set(x*r,h,z*r));
  }
  ref[top].set(0,2.32,0);ref[base].set(0,-.402,0);
  let mode=null;
  const v=new V();
  function update(p,mint,xray){
    if(mode!==mint){
      const pal=palette[+mint], a=new T.Color(pal.top), b=new T.Color(pal.belly), c=new T.Color();
      const occlusion=new Float32Array(colors.length).fill(1);
      for(const {s} of sleeves)for(let k=0;k<=steps;k++)for(let j=0;j<R;j++){
        occlusion[s[k][j]]=(.71+.29*smooth(k,0,17))*(1-.16*bands[j].ventral);
      }
      for(const row of belly)for(const i of row)occlusion[i]=.67;
      colors.forEach((w,i)=>{c.copy(a).lerp(b,w).multiplyScalar(occlusion[i]);col.setXYZ(i,c.r,c.g,c.b)});
      col.needsUpdate=true;mode=mint;
    }
    m.emissive.setHex(mint?0x1aefc1:0xff4820);m.emissiveIntensity=p.glow*.33;
    mesh.material=xray?smoke:m;depth.visible=!!xray;
    const scale=new V(p.sx,p.sy,p.sx);
    function headPoint(i){verts[i].copy(ref[i]).multiply(scale).applyQuaternion(p.tilt)}
    for(const row of head)for(const i of row)headPoint(i);
    headPoint(top);
    const squash=Math.min(1,p.center.y/.408);
    for(const row of belly)for(const i of row){verts[i].copy(ref[i]);verts[i].y*=squash}
    verts[base].copy(ref[base]);verts[base].y*=squash;
    for(const web of webs)for(const i of web)verts[i].copy(ref[i]);
    for(const {s,path,pole} of sleeves){
      for(let k=1;k<s.length;k++){
        const f=path.rings[Math.min(k,steps)],u=Math.min(1,k/steps);
        const theta=Math.max(0,k-steps)*PI/10, r=radius(u)*Math.cos(theta);
        for(let j=0;j<R;j++) {
          const b=bands[j], point=verts[s[k][j]];
          point.copy(f.c).addScaledVector(f.x,r*b.x*1.015)
            .addScaledVector(f.y,r*b.y*(.905+.095*u)).addScaledVector(f.z,.071*Math.sin(theta));
          // Spread the proximal rings over the web instead of folding the
          // underside and mantle back through the central hub.
          if(k<9){
            const hub=verts[s[0][j]];
            const drift=v.copy(hub).sub(path.joints[0]).dot(path.d);
            point.addScaledVector(path.d,Math.max(0,drift)*(1-k/9));
            point.lerp(hub,Math.pow(1-k/9,2)*.86);
          }
        }
      }
      const last=path.rings[steps];verts[pole].copy(last.c).addScaledVector(last.z,.071);
    }
    // Relax only the common junction, preserving all distal tip articulation.
    for(let iter=0;iter<10;iter++){
      for(let j=0;j<blend.length;j++){
        const i=blend[j],q=tmp[j].set(0,0,0);
        for(const adj of edges[i])q.add(verts[adj]);
        q.multiplyScalar(1/edges[i].length);
      }
      for(let j=0;j<blend.length;j++)verts[blend[j]].lerp(tmp[j],.72);
    }
    for(let i=0;i<verts.length;i++){
      const a=verts[i];pos.setXYZ(i,a.x,a.y,a.z);
    }
    pos.needsUpdate=true;geom.computeVertexNormals();
  }
  return {mesh,depth,update,geom};
}

// Revolved annular lip with a bowl, drawn in one instanced call for all 160 cups.
export function makeCups(paths,fast=false) {
  const section=fast?[[0,-.19],[1,.12],[.76,.46],[.51,.36],[.37,.14],[0,.08]]:[[0,-.19],[.73,-.19],[.91,-.05],[1,.17],[.95,.33],[.83,.45],[.67,.47],[.57,.4],[.52,.25],[.4,.14],[.21,.08],[0,.06]];
  const geo=new T.LatheGeometry(section.map(([x,y])=>new T.Vector2(x,y)),fast?8:14);
  const col=new T.BufferAttribute(new Float32Array(geo.attributes.position.count*3),3);
  geo.setAttribute('color',col);
  const mat=new T.MeshStandardMaterial({roughness:.32,vertexColors:true,envMapIntensity:.65});
  const mesh=new T.InstancedMesh(geo,mat,160);mesh.frustumCulled=false;
  mesh.name='Eight pairs of staggered sucker rows';mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const m=new T.Matrix4(), x=new V(), y=new V(), z=new V(), pos=new V(), tangent=new V(), right=new V(), up=new V(), scl=new V();
  let mode=null;
  function update(mint) {
    if(mode!==mint) {
      const pal=palette[+mint], rim=new T.Color(pal.rim), well=new T.Color(pal.well);
      for(let i=0;i<col.count;i++) {
        const color=i%section.length>=(fast?4:8)?well:rim;col.setXYZ(i,color.r,color.g,color.b);
      }
      col.needsUpdate=true;mode=mint;
    }
    let i=0;
    for(const path of paths)for(let j=0;j<20;j++){
      const u=.246+.735*(1-Math.pow(1-j/20,1.32)), a=(j%2?1:-1)*.395;
      const k=Math.floor(u*steps), f=path.rings[k], g=path.rings[k+1];
      path.sample(u,pos,tangent);
      right.lerpVectors(f.x,g.x,u*steps-k).normalize();up.crossVectors(tangent,right).normalize();
      const r=radius(u), size=r*.345;
      pos.addScaledVector(right,Math.sin(a)*r).addScaledVector(up,-Math.cos(a)*r*(.905+.095*u));
      y.copy(up).multiplyScalar(-Math.cos(a)).addScaledVector(right,Math.sin(a)).addScaledVector(tangent,.09).normalize();
      x.crossVectors(y,tangent).normalize();z.crossVectors(x,y);
      m.makeBasis(x,y,z).scale(scl.set(size,size,size)).setPosition(pos);
      mesh.setMatrixAt(i++,m);
    }
    mesh.instanceMatrix.needsUpdate=true;
  }
  return {mesh,update};
}
