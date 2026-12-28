import * as THREE from 'three'
import { radiusAt } from './profile.js'

const PI = Math.PI
const { cos, sin, sqrt } = Math
const { clamp, smoothstep } = THREE.MathUtils
const eyeR = .282
const eyeY = .695
const eyeAngle = .553
const { Color, Group, Mesh, MeshStandardMaterial, BufferGeometry, Float32BufferAttribute } = THREE

function mesh(parent, name, geo, mat) {
  const obj = new Mesh(geo, mat)
  obj.name = name
  parent.add(obj)
  return obj
}

// Disc patches share an index buffer. The radial profile can also turn
// backwards into the opening of the trumpet or down the sides of the socket.
function patches(n, profiles, evaluate) {
  const p = [], c = [], normals = [], idx = []
  profiles.forEach((profile, j) => {
    profile.forEach((r, row) => {
      for (let i = 0; i < n; i++) {
        const a = i * 2 * PI / n
        const [x,y,z,col,normal] = evaluate(r, cos(a), sin(a), j)
        const vi = p.length / 3
        p.push(x,y,z)
        if (col) c.push(col.r,col.g,col.b)
        if (normal) normals.push(...normal)
        if (row) {
          const next = i === n-1 ? vi+1-n : vi+1
          idx.push(vi-n,vi,next,vi-n,next,next-n)
        }
      }
    })
  })
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(p,3))
  if (c.length) g.setAttribute('color', new Float32BufferAttribute(c,3))
  g.setIndex(idx)
  if (normals.length) g.setAttribute('normal', new Float32BufferAttribute(normals,3))
  else g.computeVertexNormals()
  return g
}

function surfaceNormal(y, theta) {
  const dy = (radiusAt(y+.001)-radiusAt(y-.001)) * 500
  const len = Math.hypot(dy,1)
  return [sin(theta)/len,-dy/len,cos(theta)/len]
}

// Spot positions are azimuth, height, horizontal/vertical radii and tint.
// Evaluate on the mantle, rather than pasting flat circles onto a tangent.
function freckles() {
  const spots = [
    [.286,1.064,.046,.043, .87], [.547,1.118,.074,.069,1], [.808,1.057,.039,.039,.83],
    [1.17,.986,.048,.040,.57], [1.40,.964,.077,.068,.67], [1.62,1.047,.039,.037,.5],
  ]
  const pattern = spots.concat(spots.map(([a,...rest])=>[-a,...rest]))
  const g = patches(24,pattern.map(()=>[0,.4,.77,1]), (t,u,v,i) => {
    const [angle,h,w,b] = pattern[i]
    const y = h+b*t*v, r = radiusAt(y)+.003, theta = angle+w*t*u/r
    return [r*sin(theta),y,r*cos(theta),null,surfaceNormal(y,theta)]
  })
  const color = new Float32BufferAttribute(new Float32Array(3*g.attributes.position.count),3)
  g.setAttribute('color',color)
  g.tint = (mint) => {
    const base = new Color(mint ? 0x53ceb1 : 0xf3634a)
    const pigment = new Color(mint ? 0x37a98e : 0xd94b34)
    pattern.forEach((spot,j)=>{
      const c = base.clone().lerp(pigment,spot[4])
      for(let i=0;i<96;i++) color.setXYZ(96*j+i,c.r,c.g,c.b)
    })
    color.needsUpdate = true
  }
  return g
}

function socketGeometry() {
  // A soft sculpted annulus. Sink its outer skirt into the mantle along
  // the local curvature, and darken the narrow contact below the globe.
  const profile = [[.238,.115,.52],[.257,.090,.60],[.271,.078,.70],
    [.286,.061,.86],[.304,.034,.95],[.326,.008,1],[.349,-.020,1],[.372,-.045,1]]
  return patches(56,[profile],([r,z,tint],u,v) => {
    const x=r*u, y=r*v, z0 = z - (.6*x*x + .108*y*y) * smoothstep(r,.254,.37)
    return [x,y,z0,new Color(tint,tint,tint)]
  })
}

function irisGeometry() {
  const iris = [[0,0xf4c430],[.085,0xe5a21e],[.122,0xf6c52c],[.167,0xffcf39],
    [.178,0xf4c430],[.183,0x95602b],[.190,0x744427]]
  return patches(64,[iris],([r,color],u,v) => {
    const x=r*u, y=r*v, z=sqrt(.284**2-r*r)
    return [x,y,z,new Color(color).multiplyScalar(1-.27*v*r/.19),[x/.284,y/.284,z/.284]]
  })
}

function pupilGeometry() {
  return patches(64,[[0,.35,.65,.87,.96,1]],(t,u,v) => {
    // Exact ray intersection with a horizontal capsule in the corneal plane.
    const a = .064, b = .062
    const r = (a*Math.abs(v) > b*Math.abs(u)
      ? b/Math.abs(v) : a*Math.abs(u) + sqrt(b*b-a*a*v*v)) * t
    const x=r*u,y=r*v,z=sqrt(.287**2-r*r)
    return [x,y,z,null,[x/.287,y/.287,z/.287]]
  })
}

function reflectionGeometry() {
  return patches(28,[[0,.6,1],[0,.6,1]],(t,u,v,i) => {
    const x = i ? .091+.012*t*u : -.053+.038*t*u
    const y = i ? -.025+.012*t*v : .054+.038*t*v
    return [x,y,sqrt(.289**2-x*x-y*y)]
  })
}

// Spherical eyelid sectors rotate around the globe's horizontal hinge.
// A varying seam latitude gives the fully closed lids their expression.
// The two sides of the face share both dynamic geometry buffers.
function makeLids() {
  const columns = 40, rows = 20, count = (columns+1)*(rows+1)*2
  const pos = new Float32BufferAttribute(new Float32Array(count*3),3)
  const nrm = new Float32BufferAttribute(new Float32Array(count*3),3)
  const colors = new Float32BufferAttribute(new Float32Array(count*3),3)
  const g = new BufferGeometry(), indices = []
  const ink = new Color(0x361715)
  const seam = new Color()
  for (let j=0;j<2;j++) {
    for (let row=0;row<rows;row++) {
      for (let col=0;col<columns;col++) {
        const a=(j*(rows+1)+row)*(columns+1)+col,b=a+columns+1
        if (j) indices.push(a,b,a+1,b,b+1,a+1)
        else indices.push(a,a+1,b,b,a+1,b+1)
      }
    }
  }
  g.setAttribute('position',pos)
  g.setAttribute('normal',nrm)
  g.setAttribute('color',colors)
  g.setIndex(indices)
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(),.30)
  g.updateLids = (blink,happy,flesh) => {
    const amount = Math.max(blink,happy)
    if (!amount) return
    for (let col=0;col<=columns;col++) {
      const a = (col/columns-.5)*PI, x=sin(a), c=cos(a)
      const line = (.24-.62*x*x) * (2*happy-1)
      const taper = 1-smoothstep(Math.abs(x),.62,.90)
      const width = (.027+.045*amount)*taper
      for (let j=0;j<2;j++) {
        const dir = j ? -1 : 1
        const closure = j ? amount**1.5 : 1-(1-amount)**2.66
        const edge = line*closure + dir*(1.54*(1-closure)+.85*(1-smoothstep(amount,0,.24)))
        for (let row=0;row<=rows;row++) {
          const u = row<2 ? row*width : width+.018+(PI-dir*edge-width-.018)*(row-2)/(rows-2)
          const b = edge + dir*u
          const y=c*sin(b),z=c*cos(b)
          const r = row===0 ? .292 : row===1 ? .294 : .296
          const index = (j*(rows+1)+row)*(columns+1)+col
          pos.setXYZ(index,r*x,r*y,r*z)
          nrm.setXYZ(index,x,y,z)
          seam.copy(flesh)
          if (row<2) seam.lerp(ink,taper*smoothstep(amount,.4,.92))
          else if (row===2) seam.multiplyScalar(.78)
          colors.setXYZ(index,seam.r,seam.g,seam.b)
        }
      }
    }
    pos.needsUpdate=nrm.needsUpdate=colors.needsUpdate=true
  }
  return g
}

// The top stays tucked into the mouth. Bend the back of the tongue
// forwards and round off the tip, with a shallow groove along the middle.
function tongueGeometry() {
  const g = new THREE.SphereGeometry(1,48,32)
  const pos = g.attributes.position, colors = []
  const root = new Color(0xc33753), tip = new Color(0xff94a2)
  const tint = new Color()
  for (let i=0;i<pos.count;i++) {
    const x=pos.getX(i), y=pos.getY(i), z=pos.getZ(i), t=(1-y)/2
    const crease = Math.exp(-x*x*66)*Math.max(0,z)*(1-smoothstep(t,.49,.86))
    pos.setXYZ(i,x*(1+.09*t),-t,.72*t+.24*sin(t*PI)+.22*z-.042*crease)
    tint.copy(root).lerp(tip,smoothstep(t,0,.79)).multiplyScalar(1-.33*crease)
    colors.push(tint.r,tint.g,tint.b)
  }
  g.setAttribute('color',new Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  return g
}

function mouthRig(face, skin) {
  const anchor = new Group()
  const mouthY = .407
  anchor.position.set(0,mouthY,radiusAt(mouthY))
  face.add(anchor)
  const dark = new MeshStandardMaterial({color:0x3a1814,roughness:.54,envMapIntensity:.16})
  const smile = new Group()
  anchor.add(smile)
  const pts = []
  for(let i=-8;i<=8;i++) {
    const x=.134*i/8, y=.038*(i/8)**2-.016
    pts.push(new THREE.Vector3(x,y,sqrt(radiusAt(mouthY+y)**2-x*x)-anchor.position.z+.010))
  }
  mesh(smile,'Smile',new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),32,.017,10),dark)
  const sphere = new THREE.SphereGeometry(1,36,22)
  for(const i of [0,16]) {
    const cap = mesh(smile,'Smile • rounded corner',sphere,dark)
    cap.scale.setScalar(.017)
    cap.position.copy(pts[i])
  }
  const open = new Group()
  anchor.add(open)
  open.rotation.x = .17
  const opening=sphere.clone(), pos=opening.attributes.position
  for(let i=0;i<pos.count;i++) pos.setX(i,pos.getX(i)*(1+.2*pos.getY(i)))
  opening.computeVertexNormals()
  const cavity = mesh(open,'Open mouth',opening,dark)
  cavity.scale.set(.135,.105,.033)
  cavity.position.set(0,.008,.007)
  const tongue = mesh(open,'Tongue',tongueGeometry(),new MeshStandardMaterial({
    vertexColors:true,roughness:.38,envMapIntensity:.36
  }))
  tongue.position.set(0,.007,.025)

  const trumpet = new Group()
  anchor.add(trumpet)
  const puckerY = .536-mouthY, puckerZ = radiusAt(.536)-anchor.position.z
  trumpet.rotation.x = -.23
  // Profile runs from the bottom of the bore over a rolled lip back to the cheek.
  const profile = [[.064,.230,.23],[.077,.268,.30],[.086,.316,.62],
    [.094,.334,.89],[.104,.345,1.14],[.118,.349,1.26],[.130,.345,1.18],
    [.143,.334,1.07],[.149,.317,1],[.146,.299,.97],[.135,.282,.96],
    [.124,.253,.94],[.118,.211,.91],[.119,.140,.88],[.128,.085,.93],
    [.147,.042,.99],[.172,.004,1],[.188,-.046,1],[.19,-.100,1]]
  const tube = patches(56,[profile],([r,z,k],u,v)=>[r*u,r*v,z,new Color(k,k,k)])
  mesh(trumpet,'Toot • rolled lip',tube,skin)
  const bore = mesh(trumpet,'Toot • inner mouth',sphere,dark)
  bore.position.z=.25
  bore.scale.set(.083,.083,.052)
  return (speak,toot,blee,flop) => {
    const tuck = smoothstep(Math.max(toot,speak),.02,.32)
    smile.visible = tuck<1
    smile.scale.set(1-.85*tuck,1-.62*tuck,1)
    open.visible = speak>.12 && toot<.01
    open.scale.set(.73+.27*speak,speak,.58+.42*speak)
    tongue.visible = speak>.26
    tongue.scale.set(.073+.011*blee,.078+.122*blee,.037+.135*blee)
    tongue.rotation.z=flop*blee
    trumpet.visible = toot>.025
    const push = smoothstep(toot,0,.55)
    trumpet.position.set(0,puckerY*push,puckerZ*push)
    trumpet.scale.set(.38+.62*toot,.38+.62*toot,toot)
  }
}

export function createFace() {
  const group = new Group()
  group.name = 'Face'
  const skin = new MeshStandardMaterial({vertexColors:true,roughness:.29,envMapIntensity:.72})
  const frecklesMat = new MeshStandardMaterial({vertexColors:true,roughness:.24,envMapIntensity:.85})
  const sculpture = mesh(group,'Brow and temple pigment',freckles(),frecklesMat)
  const socket = socketGeometry(), lids = makeLids()
  const ball = new THREE.SphereGeometry(eyeR,48,32)
  const white = new MeshStandardMaterial({
    color:0xfffdf7,emissive:0xfffdf7,emissiveIntensity:.16,roughness:.33,envMapIntensity:.5,
  })
  const gold = new MeshStandardMaterial({
    vertexColors:true,emissive:0xf4c430,emissiveIntensity:.06,roughness:.36,envMapIntensity:.19,
  })
  // Let the two modelled glints read clearly even under the studio's key lights.
  const obsidian = new THREE.MeshPhysicalMaterial({
    color:0x141110,roughness:.27,specularIntensity:.067,envMapIntensity:.7
  })
  const highlights = new THREE.MeshBasicMaterial({color:0xffffff,toneMapped:false})
  const eyelidMat = new MeshStandardMaterial({vertexColors:true,roughness:.28,envMapIntensity:.71})
  const iris = irisGeometry(), pupil = pupilGeometry(), shine = reflectionGeometry()
  const eyes = [-1,1].map(side=>{
    const base = new Group(), globe = new Group(), gaze = new Group()
    const theta = side*eyeAngle, r = radiusAt(eyeY)+.036
    base.position.set(r*sin(theta),eyeY,r*cos(theta))
    base.name = side<0 ? 'Eye L' : 'Eye R'
    group.add(base)
    const rim = mesh(base,'Socket',socket,skin)
    rim.rotation.set(.177,theta,0,'YXZ')
    base.add(globe)
    globe.position.z=.077
    rim.position.z=-.025
    globe.rotation.set(-.34,.059*side,0,'YXZ')
    mesh(globe,'Sclera',ball,white)
    globe.add(gaze)
    mesh(gaze,'Amber iris',iris,gold)
    mesh(gaze,'Pupil',pupil,obsidian)
    mesh(gaze,'Catchlights',shine,highlights)
    const eyelid = mesh(globe,'Hinged eyelids',lids,eyelidMat)
    return {base,gaze,eyelid,side}
  })
  const mouth = mouthRig(group,skin)
  let lastMint
  function update(pose, mint=false, xray=false) {
    const { blink=0, happy=0, wide=0, sleep=0, gazeX=0, gazeY=0, dizzy=0, glow=0 } = pose
    const close = clamp(Math.max(blink,sleep),0,1)
    skin.color.set(xray ? 0x38282c : mint ? 0x53ceb1 : 0xf3634a)
    skin.emissive.set(mint ? 0x1aefc1 : 0xff4820)
    skin.emissiveIntensity = xray ? 0 : .33*glow
    if(lastMint!==mint) {
      sculpture.geometry.tint(mint)
      lastMint=mint
    }
    sculpture.visible=!xray
    frecklesMat.emissive.copy(skin.emissive)
    frecklesMat.emissiveIntensity=skin.emissiveIntensity
    lids.updateLids(close,happy,skin.color)
    // Keep the irises out near the temples, as in the front view of Octo.
    // As attention locks on a target, bring the far eye around to follow it.
    const drift=pose.drift||0
    const focus=clamp(Math.abs(gazeX)*.92+Math.abs(gazeY)*.35,0,1)
    const splay=(.355+.105*drift)*(1-.77*focus)*(1-dizzy)
    for (const {base,gaze,eyelid,side} of eyes) {
      base.scale.setScalar(1+.095*wide-.044*sleep)
      gaze.rotation.set(-.36*gazeY + side*(.094*drift+.27*dizzy),
        .44*gazeX + side*(splay-.24*dizzy), side*(.43*dizzy-.31*splay),'YXZ')
      eyelid.visible = Math.max(close,happy)>.001
    }
    mouth(pose.open||0,pose.toot||0,pose.blee||0,pose.tongueRoll||0)
  }
  update({})
  return {group,update}
}
