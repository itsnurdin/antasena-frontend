import * as T from 'three';
import {makeSurface,makeCups,Path} from './skin.js';
import {createFace} from './face.js';
import {MAX_REACH} from './motion.js';
export const armColors=['#F5C242','#F06A4E','#52B788','#4EA8DE','#9B72CF','#48BFE3','#E07A9A','#8E9AAF'];

const V=T.Vector3, up=new V(0,1,0);
function child(parent,name){
  const joint=new T.Bone();
  joint.name=name;parent.add(joint);
  return joint;
}
function boneView(){
  const group=new T.Group(), temp=new T.Object3D();
  function batch(g,n,order){
    const b=new T.InstancedMesh(g,new T.MeshBasicMaterial({transparent:true,depthTest:false,depthWrite:false}),n);
    b.frustumCulled=false;b.renderOrder=order;group.add(b);return b;
  }
  const links=batch(new T.CylinderGeometry(1,1,1,12),43,5);
  const dots=batch(new T.SphereGeometry(1,16,12),52,6);
  const light=new T.Color(0xffffff);
  const cols=armColors.map(c=>new T.Color(c));
  const outline=batch(new T.SphereGeometry(1,16,10),52,5.5);
  const v=new V();
  function update(spine,paths) {
    let a=0,b=0;
    function chain(arr,color,thickness){
      for(let i=0;i<arr.length;i++){
        const point=arr[i];
        temp.position.copy(point);temp.scale.setScalar(thickness*1.24);temp.updateMatrix();
        outline.setMatrixAt(a,temp.matrix);outline.setColorAt(a,color);
        temp.scale.setScalar(thickness);temp.updateMatrix();
        dots.setMatrixAt(a,temp.matrix);dots.setColorAt(a,light);a++;
        if(!i)continue;
        const prev=arr[i-1];
        temp.position.lerp(prev,.5);
        v.subVectors(point,prev);temp.scale.set(thickness*.55,v.length(),thickness*.55);
        temp.quaternion.setFromUnitVectors(up,v.normalize());temp.updateMatrix();
        links.setMatrixAt(b,temp.matrix);links.setColorAt(b,color);b++;
      }
    }
    chain(spine,light,.062);
    paths.forEach((path,i)=>chain(path.joints,cols[i],.052));
    for(const mesh of [links,dots,outline]){
      mesh.instanceMatrix.needsUpdate=true;
      mesh.instanceColor.needsUpdate=true;
    }
  }
  return {group,update};
}
export function createRig(fast=false) {
  const group=new T.Group();
  group.name='Octo';
  const hub=child(group,'Spine • collar'), spine=[hub];
  for(let i=1;i<4;i++)spine.push(child(spine[i-1],'Spine '+i));
  const spineCoords=spine.map(()=>new V());
  const paths=armColors.map((_,i)=>new Path(i));
  const bones=paths.map((_,i)=>{
    const chain=[];
    for(let j=0;j<6;j++) chain.push(child(chain[j-1]||hub,'Arm '+(i+1)+' • '+j));
    return chain;
  });
  const head=new T.Group();hub.add(head);
  const coords=paths.map(()=>bones[0].map(()=>new V()));
  const skin=makeSurface(paths), cups=makeCups(paths,fast), face=createFace(), rig=boneView();
  head.add(face.group);hub.add(skin.mesh,skin.depth,cups.mesh,rig.group);
  const reach=[];
  function update(p,mint,xray) {
    group.position.copy(p.center);group.quaternion.copy(p.rotation);
    head.scale.set(p.sx,p.sy,p.sx);head.quaternion.copy(p.tilt);
    spine[1].quaternion.copy(p.tilt);
    for(let i=1;i<4;i++)spine[i].position.set(0,.68*p.sy,0).applyQuaternion(i===1?p.tilt:new T.Quaternion());
    // FK on the solved local offsets produces the control points for both
    // the continuous surface and the armature overlay, before world placement.
    for(let i=0;i<8;i++) {
      const arm=p.arms[i];
      for(let j=0;j<6;j++){
        const offset=bones[i][j].position.copy(arm[j]);
        if(j)offset.sub(arm[j-1]);
      }
    }
    // Evaluate in collar space, avoiding an inverse world transform per joint.
    hub.updateMatrixWorld(true);
    const inverse=hub.matrixWorld.clone().invert();
    const read=(joint,out)=>out.setFromMatrixPosition(joint.matrixWorld).applyMatrix4(inverse);
    spine.forEach((joint,j)=>read(joint,spineCoords[j]));
    paths.forEach((path,i)=>{
      bones[i].forEach((joint,j)=>read(joint,coords[i][j]));
      path.update(coords[i],p.twists?.[i]||0);
      reach[i]=Math.min(100,Math.round(100*coords[i][5].distanceTo(coords[i][0])/MAX_REACH));
    });
    if(face.group.userData.xray!==xray) {
      face.group.traverse(obj=>{obj.renderOrder=9;if(obj.isMesh){
        obj.material.transparent=xray;obj.material.needsUpdate=true;
      }});
      face.group.userData.xray=xray;
    }
    face.update(p,mint,xray);skin.update(p,mint,xray);cups.update(mint);
    rig.group.visible=!!xray;
    if(xray)rig.update(spineCoords,paths);
    return reach;
  }
  return {group,update,paths,reach};
}
