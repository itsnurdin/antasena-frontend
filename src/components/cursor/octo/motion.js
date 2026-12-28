import * as THREE from 'three';

export const MAX_REACH = 2.38;
export const clips = [
  ['Idle',24,true], ['Crawl',16,true], ['Jet',12,true], ['Perch',32,true],
  ['Loading',24,true], ['Settle',16,false], ['Sleep',24,true], ['Wake up',16,false],
  ['Left arm',16,false], ['Right arm',16,false], ['All arms',20,false],
  ['Spin and flop',24,false], ['Glow and turn',40,true], ['Stretch',24,false],
  ['Toot',28,false], ['Roll',20,false]
].map(([name,frames,loop]) => ({name,frames,loop}));

const {sin,cos,sqrt,PI,max,min} = Math;
const TAU = PI*2, rad = PI/180;
const v = (x=0,y=0,z=0) => new THREE.Vector3(x,y,z);
const quat = (x=0,y=0,z=0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x,y,z,'YXZ'));
const lerp = THREE.MathUtils.lerp;
const clamp = n => max(0,min(1,n));
const ease = (x,a,b) => THREE.MathUtils.smoothstep(x,a,b);
const pulse = (f,a,b,c,d) => ease(f,a,b) * (1-ease(f,c,d));
const blink = (f,mid,r=2) => 1-ease(Math.abs(f-mid),0,r);
const floor = [0,.278,.216,.178,.133,.102]; // joint-centre heights including cup clearance
const collar = .54;
const bases = Array.from({length:8},(_,i) => {
  const pair = i>>1, s = i%2 ? 1 : -1, a = PI/8 + pair*PI/4;
  // Positive side displacement moves the limb away from the face centreline.
  const at = (r,h,side=0) => v(s*(r*sin(a)+side*cos(a)),h,r*cos(a)-side*sin(a));
  return {i, pair, s, at, order: s < 0 ? pair : 7-pair};
});
function blendLeg(leg,target,k) {
  if (k >= 1) return target;
  for (let j=1;j<6;j++) leg[j].lerp(target[j],k);
  return leg;
}
function deform(p,weight,shape) {
  if (!weight) return;
  for(const b of bases) p.arms[b.i] = blendLeg(p.arms[b.i],shape(b),weight);
}

// Grounded profile. Solve the axial component from desired chord length so
// a lifted or laterally swept endpoint still reads the requested extension.
// u is deliberately non-uniform to pack more joints near strong curvature.
function foot(b,y,reach,lift=0,side=0,sweep=0,arch=0,hook=0) {
  const tip = floor[5]+lift-y;
  const run = sqrt(max(.001,(reach*MAX_REACH)**2 - tip*tip - side*side));
  const h = clamp(lift*1.4) + hook;
  const tuck = 1-ease(reach,.48,.72);
  const u = [0,.2+.013*h+.051*tuck,.4+.034*h+.026*tuck,.6+.049*h,.8+.046*h,1];
  const rise = [0,0,0,.091,.431,1];
  const limb = [b.at(collar,0)];
  for(let j=1;j<6;j++) {
    const bend = sin(PI*j/5);
    const height = floor[j] - y + rise[j]*lift + arch*bend;
    limb.push(b.at(collar+run*u[j],height,side*u[j]*u[j]+sweep*bend));
  }
  return limb;
}
function restingLeg(b,y,t) {
  const k = b.pair, w = t+k*PI/2;
  const trail = .042*cos(w)+b.s*.027*sin(t);
  const curl = [.352,.569,.683,.538][k]+.047*sin(w)+trail*.35
    + b.s*[-.04,-.049,.056,.037][k]*cos(t);
  const limb = foot(b,y,[.745,.908,.863,.76][k]+.016*cos(w+.67*b.s),curl,
    [.002,.037,-.021,-.517][k]+trail + b.s*[-.074,-.107,.088,-.057][k]*cos(t),
    [.161,-.177,.159,-.125][k]+.038*sin(w),0,.16);
  if(k===0) {
    limb[4].add(b.at(.047,-.021,.018));
    limb[5].add(b.at(0,0,-.038));
  }
  return limb;
}
function idle(t=0) {
  const breath = sin(t), y = .42 + .03*breath;
  return {
    center:v(0,y,0), rotation:quat(), tilt:quat((-3+breath)*rad,.027*sin(t),.012*sin(t)),
    sy:1+.025*breath, sx:1-.009*breath,
    arms:bases.map(b=>restingLeg(b,y,t)),
    blink:0,happy:0,wide:0,gazeX:0,gazeY:0,open:0,toot:0,glow:0,dizzy:0,
    sleep:0,ripple:0,loading:0,drift:0,blee:0,tongueRoll:0
  };
}

function idleFace(p,f) {
  // The blank look leads the head, and the tip trails the jaw by one frame.
  p.drift=pulse(f,2,5,11,17);
  const lean=pulse(f,3,7,11,18);
  if (lean) p.tilt.multiply(quat(-.047*lean,0,-.081*lean));
  p.open=.91*pulse(f,4,6,12,16);
  p.blee=pulse(f,5,7,11,15);
  p.tongueRoll=p.blee*(.23+.075*sin((f-6)*1.12));
  p.blink=blink(f,18);
}

function crawl(p,f,t) {
  const pull = sin(t-1.6), sway = sin(t+.55);
  p.center.set(.099*sway,.46+.05*cos(t*2),.245*pull);
  p.tilt = quat(.091+.06*pull,.075*sway,-.096*sway);
  p.sy = 1+.028*sin(t*2);
  p.sx = 1-.019*sin(t*2);
  p.gazeX = .3*sway;
  p.gazeY = -.29;
  deform(p,1,b => {
    const front = b.pair === 0;
    // Opposite banks plant in succession. The front pair hold a long
    // extension while the rear pair tuck beneath the pushing body.
    const step = (f-1 + (front ? .36*b.s : b.pair*5+2.3*b.s) +16)%16;
    const contact = 1-pulse(step,5,10.6,11.4,15.99);
    const pickup = pulse(step,8.4,11.4,13,15.99);
    const reach = lerp(.53+.063*b.s, front ? .975+.019*b.s : .886+.05*b.s,contact);
    const plant = foot(b,p.center.y,reach,.023+pickup*(front ? .57 : .78),
      (front ? .062 : -.22)+pickup*.32,.105*contact-.135*pickup,.235*pickup);
    // World-space stance correction opposes the body sway.
    for(let j=1;j<6;j++) {
      plant[j].x -= p.center.x * j*.176*contact;
      if (!front) plant[j].z -= p.center.z * j*.16*contact;
    }
    return plant;
  });
}

// Front roots swing around the sides into separate streams below the back
// pair, keeping the eight arms in a layered fan even viewed from the side.
const streams = [
  [[.464,-.218,.641],[.592,-.524,.25],[.52,-.616,-.29],[.351,-.552,-.93],[.158,-.439,-1.43]],
  [[.847,-.065,.179],[1.118,-.152,-.25],[1.073,-.158,-.925],[.793,-.151,-1.55],[.435,-.058,-2.103]],
  [[.733,.042,-.375],[.808,.103,-.842],[.785,.175,-1.392],[.679,.259,-1.93],[.462,.348,-2.45]],
  [[.265,.014,-.862],[.346,.087,-1.341],[.343,.212,-1.821],[.264,.377,-2.244],[.189,.614,-2.681]]
];
function jet(p,f,t) {
  const burst = pulse(f,3,4.24,10,13), coil = pulse(f,1,2.7,3,4.3);
  p.center.set(0,.42-.067*coil+.63*burst+.109*sin(PI*burst),.18*sin(t-2.5)*burst-.135*coil);
  p.tilt = quat(-.052+.912*burst-.09*coil,0,.055*sin(t)*burst);
  p.sy = 1-.145*coil+.1*burst;
  p.sx = 1+.092*coil-.07*burst;
  p.blink = .55*coil;
  p.wide = burst;
  p.gazeY = .69*burst;
  deform(p,coil,b=>foot(b,.353,.89,.27,0,.118));
  // Sweep around the collar in polar coordinates. Cartesian blending
  // between a forward reach and its reverse would fold the tips through
  // the body as thrust builds and releases.
  for(const b of bases) streams[b.pair].forEach(([x,y,z],j) => {
    const point = p.arms[b.i][j+1];
    const az = lerp(Math.atan2(b.s*point.x,point.z),Math.atan2(x,z),burst);
    const r = lerp(Math.hypot(point.x,point.z),Math.hypot(x,z),burst);
    const wake = .068*(j/4)**2*sin(t*2-j*.45+b.pair*.6);
    const scoop = b.pair===0 ? .38*sin(PI*burst)*((j+1)/5)**1.55 : 0;
    point.set(b.s*r*sin(az),lerp(point.y,y+wake,burst)-scoop,r*cos(az));
  });
}

function perch(p,f,t) {
  const hop = pulse(f,1,4,4,8), land = pulse(f,6,8,8,11);
  const breath = .015*sin(2*t);
  p.center.y = .405+.815*hop-.046*land+breath;
  p.sy = 1+.062*hop-.119*land+breath;
  p.sx = 1-.025*hop+.084*land;
  p.tilt = quat(.143+.043*sin(t)-.23*hop,.135*sin(t),-.037*sin(t*2));
  p.gazeX = .58*sin(t);
  p.gazeY = -.6+.18*cos(2*t)+.55*hop;
  p.blink = blink(f,8,1.56);
  deform(p,1,b=>{
    if (b.pair>=2) return foot(b,p.center.y-.675*hop,b.pair===2 ? .732 : .602,
      .051+.23*hop,b.pair===2 ? .075 : -.057,-.075);
    const swing = .11*sin(t*2+b.s*.78);
    const front = b.pair===0;
    const guides = front ?
      [[.328,.271,.83],[.451,.206,1.123],[.532,-.197,1.302],
        [.564,-.747,1.322+swing*.32],[.57,-1.146+swing*.56,1.413+swing]] :
      [[.812,.26,.421],[1.097,.218,.738],[1.287,.199,1.097],
        [1.401,-.054,1.298],[1.431,-.471+swing*.27,1.37+swing*.64]];
    return [b.at(collar,0),...guides.map(([x,y,z],j)=>
      v(b.s*x,y-p.center.y+hop*(.777+.08*j+(front ? .018*j*j : 0)),z+hop*.045*j))];
  });
}
function loading(p,t) {
  p.loading=1;
  p.center.y=.442+.048*sin(2*t);
  p.sy = 1+.038*sin(2*t);
  p.sx = 1-.013*sin(2*t);
  p.tilt = quat(-.084-.038*cos(t),-.062*sin(t),.04*sin(t));
  p.gazeX = -.54*sin(t);
  p.gazeY = .59;
  deform(p,1,b=>{
    const phase = t-b.order*PI/4;
    const tap = (.5+.5*cos(phase))**5;
    return foot(b,p.center.y,.805-.081*tap,.06+.97*tap,
      .091*sin(phase),-.06+.1*cos(phase),.116*tap);
  });
}

function settle(p,f) {
  const drop = 1-ease(f,1,4), bounce = pulse(f,4,8,8,12);
  const impact = pulse(f,1,4,4,7);
  const decay = max(0,f-8);
  const tail = Math.exp(-.44*decay)*sin(decay*1.25)*(1-ease(f,12,16));
  p.center.y += .442*drop-.063*impact+.062*bounce+.036*tail;
  p.sy += .024*drop-.12*impact+.04*bounce+.014*tail;
  p.sx += -.014*drop+.09*impact-.019*bounce-.006*tail;
  p.tilt = quat(-.05236+.11*impact-.028*bounce+.014*tail);
  p.blink = blink(f,8,2.25);
  deform(p,1-ease(f,9,16),b=>foot(b,p.center.y-.407*drop,
    .838+.121*impact-.078*bounce,.221*drop+.061+.477*bounce+.032*tail,.02,.071));
}
function sleep(p,t) {
  p.sleep=p.blink=1;
  p.center.y=.349+.013*sin(t);
  p.sy=.93+.02*sin(t);
  p.sx=1.023-.009*sin(t);
  p.tilt=quat(.155+.024*cos(t),-.052,.064+.011*cos(t));
  deform(p,1,b=>foot(b,p.center.y,.72+.042*cos(b.pair*1.8),.079+.035*sin(t+b.pair),
    .112*sin(b.pair*1.67),.094));
}
function wake(p,f) {
  const asleep = 1-ease(f,3,4.5);
  const jump = pulse(f,3,5.5,5.5,8.5);
  const impact = pulse(f,6.5,8.5,9,11);
  const rebound = pulse(f,9,11.5,11.5,14);
  const wide = pulse(f,3,4.3,7,8);
  if (asleep>0) {
    sleep(p,0);
    p.center.y = lerp(.42,p.center.y,asleep);
    p.tilt.slerp(quat(-3*rad),1-asleep);
    p.sy = lerp(1,p.sy,asleep);
    p.sx = lerp(1,p.sx,asleep);
    p.sleep = asleep;
  }
  p.blink = max(asleep,blink(f,9,1.03),blink(f,11,1.03));
  p.wide = wide;
  p.center.y += .661*jump-.069*impact+.069*rebound;
  p.sy += .08*jump-.115*impact+.029*rebound;
  p.sx += -.036*jump+.09*impact-.02*rebound;
  p.tilt.multiply(quat(-.076*jump+.095*impact));
  p.gazeY=.32*jump;
  p.open=pulse(f,3.5,5,6.5,9);
  p.drift=.62*wide;
  deform(p,pulse(f,3,4.8,11.5,16),b=>foot(b,p.center.y-.67*jump,
    .855+.11*jump+.09*impact,.076+.148*jump+.098*rebound,0,.031,.086*jump));
}

function click(p,f,left) {
  const side = left ? -1 : 1;
  const active = pulse(f,1,5,9,16);
  const tap = pulse(f,5,7.8,9,11.8);
  const pull = pulse(f,9,11,11,14.5);
  p.gazeX=.86*active*side;
  p.gazeY=(.38-.94*tap)*active;
  p.open=pulse(f,2,4.5,6.5,9);
  p.blee=.85*pulse(f,3,5,6,8.5);
  p.tongueRoll=side*.23*active;
  p.center.x=-.089*side*active;
  p.center.y+=.092*active-.104*tap;
  p.tilt=quat(-.052+.154*tap,.198*side*active,.098*side*active);
  deform(p,active,b=>{
    if (b.i !== (left?0:1)) {
      const counter = b.s===-side;
      return foot(b,p.center.y,counter ? .918-.038*b.pair : .712,
        (counter ? .241 : .394)+.041*b.pair, -.037,.08);
    }
    const arch = [b.at(collar,0), b.at(.883,-.031,.079),
      b.at(1.189,.129,.274),b.at(1.489,.497,.489),
      b.at(1.742,.887,.705),b.at(2.045,1.065-.255*pull,.851)];
    const poke = [b.at(collar,0),b.at(.924,.112,.063),b.at(1.29,.34,.236),
      b.at(1.688,.358,.458),b.at(2.076,.134,.664),b.at(2.362,.109-p.center.y,.828)];
    return blendLeg(arch,poke,tap);
  });
}
function allArms(p,f) {
  const gather = pulse(f,1,4.5,5,7);
  const strike = pulse(f,5,7,10.5,14.1);
  const recoil = pulse(f,10.5,13.8,13.8,20);
  p.ripple = f>=6 && f<=15 ? lerp(.001,1,(f-6)/9) : 0;
  p.center.y += .23*gather-.074*strike+.081*recoil;
  p.sy += .069*gather-.146*strike+.042*recoil;
  p.sx += -.024*gather+.095*strike-.019*recoil;
  p.tilt=quat(-3*rad+.12*strike-.052*recoil);
  p.wide=gather;
  p.open=pulse(f,2,4,6,8);
  p.blee=.16*pulse(f,3,5,6,7);
  p.blink=blink(f,7,1.4);
  deform(p,gather,b=>foot(b,.65,.555,.623,.154,-.16,.061,.27));
  deform(p,strike,b=>foot(b,.346,b.pair%2===0?1:.928,.005,0,.021));
  deform(p,recoil,b=>foot(b,.501,.673,.814,0,.145,.052));
}

function flop(p,f) {
  const air = clamp((f-1)/13);
  const drift = sin(air*PI);
  const toss = pulse(f,1,3.7,11.8,14);
  const smash = pulse(f,12.8,14.65,17.3,20.8);
  const spring = pulse(f,18.5,21.4,21.4,24);
  const wobble = sin((f-19)*TAU/5)*pulse(f,18,20,21,24);
  p.center.y += 2.08*drift-.088*smash+.205*spring;
  p.center.x = .185*drift-.261*smash+.081*wobble;
  p.center.z = .077*sin(air*TAU);
  // Separate local twist from the tumble axis, so the face is readable at
  // the inverted apex while the underside and individual cups are exposed.
  const spin = ease(air,0,1)*TAU;
  p.rotation = quat(-.235*drift,0,spin).multiply(quat(0,2*spin));
  const inverse = p.rotation.clone().invert();
  p.tilt=quat(-3*rad-.07*drift+.161*smash,.27*wobble,.414*smash+.138*wobble);
  p.sy += -.048*toss-.2*smash+.064*spring;
  p.sx += .022*toss+.156*smash-.046*spring;
  p.wide=toss;
  p.dizzy=pulse(f,1,4,17,21.5);
  p.open=pulse(f,2,5,19,23);
  p.blee=pulse(f,3,6,18,22);
  p.tongueRoll=.37*sin(2*spin-.45)+.48*wobble;
  p.blink=blink(f,15,1.8);
  p.gazeX=.75*wobble;
  deform(p,toss,b=>{
    const wave = b.order*PI*.75 + air*TAU*2;
    const span = 1.033+.157*drift**6+.125*sin(wave);
    const flail = .32*sin(wave-.7);
    const leg = [b.at(collar,0)];
    for(let j=1;j<=5;j++) {
      const u=j/5;
      const side = u**2*.35*cos(wave-2*u);
      const y = -(u**1.5)*(.27+.55*drift**4)+flail*sin(u*u*2.31)+.252*sin(wave+3*u)*u*u;
      leg.push(b.at(collar+span*u,y,side));
    }
    // Check the airborne silhouette in world space as the arms whip over.
    for(let j=1;j<=5;j++) {
      const point = leg[j].applyQuaternion(p.rotation);
      const excess = max(0,p.center.y+point.y-3.975);
      point.y -= excess*.875;
      point.applyQuaternion(inverse);
    }
    return leg;
  });
  deform(p,smash,b=>foot(b,.332,.876+.062*b.s,.027+.093*(1-b.s),.097*b.s,.15*b.s));
  deform(p,spring,b=>foot(b,.514,.71,.562,.14*wobble,-.08));
}
function glow(p,t) {
  const sway = sin(2*t);
  const bounce = .5+.5*cos(4*t);
  p.glow=.62+.38*bounce;
  p.happy=1;
  p.center.x=.104*sway;
  p.center.y=.477+.186*bounce;
  p.sy+=.062*bounce-.028;
  p.sx+=.018-.043*bounce;
  p.tilt=quat(-.115-.066*bounce,28*rad*sway,-.178*sin(2*t-.38));
  deform(p,1,b=>{
    const up = .5+.5*b.s*sin(2*t-.46*b.pair);
    return foot(b,p.center.y,.742+.063*up,
      .687+.232*up+.174*bounce-.062*b.pair,-.115*b.s*sway,.102,0,.113);
  });
}
function stretch(p,f) {
  const gather = pulse(f,1,3.65,4,5);
  const extend = pulse(f,4,5,16,24);
  p.center.y-=.014*gather+.079*extend;
  p.center.z-=.123*extend;
  p.sy-=.025*gather+.092*extend;
  p.sx+=.014*gather+.048*extend;
  p.blink=.52*extend;
  p.tilt=quat(-3*rad+.089*gather-.262*extend);
  deform(p,gather,b=>foot(b,.406,.625,.429,0,.103));
  deform(p,extend,b=>foot(b,.341,[1,.44,.778,.88][b.pair],
    [.01,.436,.117,.049][b.pair],[.015,.117,.081,0][b.pair],
    [.012,-.213,.118,-.054][b.pair]));
}
function toot(p,f) {
  const inhale=pulse(f,1,5.8,6,8);
  const blow=pulse(f,6,7.65,18,25);
  const jitter = sin((f-7)*2.26)*blow;
  p.toot=pulse(f,6,7.4,18,23);
  p.wide=blow;
  p.gazeY=.212*blow;
  p.blink=.41*inhale;
  p.center.y+=.10*inhale+.061*blow+.013*jitter;
  p.center.z-=.125*blow;
  p.sy+=.08*inhale-.072*blow+.014*jitter;
  p.sx+=.08*inhale+.028*blow;
  p.tilt=quat(-3*rad+.027*inhale-.173*blow+.021*jitter);
  deform(p,inhale,b=>foot(b,.52,.61,.253,0,-.123));
  deform(p,blow,b=>foot(b,.481,[.92,.753,.726,.482][b.pair]+.012*jitter,
    [.675,.98,.858,.328][b.pair]+.043*jitter,.017,.089));
}
function roll(p,f,reverse) {
  const gather = pulse(f,1,4,17,20);
  const phase = clamp((f-4)/12);
  const arc = sin(phase*PI);
  p.sy-=.21*gather;
  p.sx+=.135*gather;
  p.tilt=quat(-3*rad*(1-gather));
  p.blink=gather;
  p.rotation=quat((reverse?-1:1)*TAU*ease(phase,0,1));
  // Orbit the collar around the centre of the folded-up body.
  const pivot=.557*gather;
  p.center.set(0,.42+.355*gather+pivot+.353*arc,0)
    .sub(v(0,pivot,0).applyQuaternion(p.rotation));
  deform(p,gather,b=>[
    b.at(collar,0),b.at(.764,-.072),b.at(.839,-.339,.052*b.s),
    b.at(.714,-.552,.096*b.s),b.at(.456,-.655,.095*b.s),b.at(.239,-.671,.066*b.s)
  ]);
  // Spiral underneath the mantle through the fold instead of shortening
  // the distal bones as their tangents reverse.
  const spiral = sin(gather*PI);
  p.center.y += .058*spiral;
  for(const b of bases) for(let j=1;j<=5;j++) {
    const offset = spiral*[0,.03,.10,.26,.488,.76][j];
    p.arms[b.i][j].add(b.at(0,j===5 ? -.162*spiral : 0,b.s*offset));
  }
}

/**
 * One-based sample at an integer or fractional frame. Pose evaluation has
 * no integration state. The IK pass can edit the returned joints in place.
 */
export function poseAt(index,frame,heading=0,reverse=false) {
  const {frames:n,loop} = clips[index];
  const f = loop ? 1+((frame-1)%n+n)%n : min(n,max(1,frame));
  const t = TAU*(f-1)/n;
  const p = idle(index===0 ? t : 0);
  if(loop || f<n) {
    switch(index) {
      case 0: idleFace(p,f); break;
      case 1: crawl(p,f,t); break;
      case 2: jet(p,f,t); break;
      case 3: perch(p,f,t); break;
      case 4: loading(p,t); break;
      case 5: settle(p,f); break;
      case 6: sleep(p,t); break;
      case 7: wake(p,f); break;
      case 8: case 9: click(p,f,index===8); break;
      case 10: allArms(p,f); break;
      case 11: flop(p,f); break;
      case 12: glow(p,t); break;
      case 13: stretch(p,f); break;
      case 14: toot(p,f); break;
      case 15: if(f<n) roll(p,f,reverse); break;
    }
  }
  const orientation = quat(0,heading);
  p.center.applyQuaternion(orientation);
  p.rotation.premultiply(orientation);
  return p;
}
