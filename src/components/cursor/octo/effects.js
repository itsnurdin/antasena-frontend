import * as THREE from 'three';

const TAU = Math.PI * 2;
const smooth = THREE.MathUtils.smoothstep;
const ink = '#221e22';

// Draw the small, camera-facing glyphs once. Mipmaps also keep the sprite
// sheet readable when the same scene is rendered at thumbnail size.
function paint(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function glyph(map) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map, transparent: true, depthWrite: false, toneMapped: false
  }));
  sprite.renderOrder = 35;
  return sprite;
}

function tootBadge() {
  return paint(1024, 640, ctx => {
    // Center the main bubble in the texture with room for its shadow and tail.
    function bubble(x, y, w, h) {
      const glaze = ctx.createLinearGradient(0, y, 0, y + h);
      glaze.addColorStop(0, '#ffffff');
      glaze.addColorStop(.58, '#fffefe');
      glaze.addColorStop(1, '#f7f6f7');
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, h/2);
      ctx.fillStyle = glaze;
      ctx.shadowColor = 'rgba(52,37,54,.18)';
      ctx.shadowBlur = h*.16;
      ctx.shadowOffsetY = h*.15;
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = 'rgba(70,53,67,.14)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    bubble(778, 554, 38, 38);
    bubble(668, 477, 82, 82);
    bubble(126, 168, 772, 304);
    ctx.fillStyle = '#171518';
    ctx.font = '900 172px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const text = 'TOOT!';
    const bounds = ctx.measureText(text);
    const baseline = 320 + (bounds.actualBoundingBoxAscent - bounds.actualBoundingBoxDescent) / 2;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 6;
    ctx.strokeStyle = ctx.fillStyle;
    ctx.strokeText(text, 512, baseline);
    ctx.fillText(text, 512, baseline);
  });
}

function loadingArrow() {
  return paint(256, 256, ctx => {
    ctx.strokeStyle = ctx.fillStyle = ink;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.lineWidth = 17;
    ctx.beginPath();
    ctx.arc(128, 128, 84, 1.32, TAU);
    ctx.stroke();
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(183, 120);
    ctx.lineTo(240, 120);
    ctx.lineTo(212, 165);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });
}

function sleepGlyph(character) {
  return paint(192, 192, ctx => {
    ctx.fillStyle = ink;
    ctx.font = '900 178px Arial, sans-serif';
    ctx.textAlign = 'center';
    const m = ctx.measureText(character);
    ctx.fillText(character, 96, 96 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent)/2);
  });
}

function swayMarks(side) {
  return paint(128, 256, ctx => {
    ctx.translate(64, 128);
    ctx.scale(side, 1);
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#51444d';
    for (let i = 0; i < 2; i++) {
      const x = i*44 - 37, h = 104 - i*33;
      ctx.lineWidth = 10 - i*2;
      ctx.beginPath();
      ctx.moveTo(x, -h);
      ctx.quadraticCurveTo(x+44, 0, x, h);
      ctx.stroke();
    }
  });
}

// Interpolate elliptical sections across both lobes for a soft, inflated
// heart. Each end is a single pole, so the gloss rolls over the silhouette.
function heartGeometry() {
  const pos = [-1, .27, 0], idx = [];
  const sections = 48, sides = 32;
  for (let i = 1; i < sections; i++) {
    const a = i*Math.PI/sections;
    const x = -Math.cos(a), r = Math.sin(a), notch = Math.exp(-x*x/.045);
    const upper = .27 + r*(.56 + .45*x*x - .34*notch);
    const lower = .27 - r*(1.32 - .80*Math.sqrt(.008+x*x));
    const depth = .55*r*(.92 + .34*x*x - .12*notch);
    for (let j = 0; j < sides; j++) {
      const b = j*TAU/sides;
      pos.push(x, (upper+lower + (upper-lower)*Math.cos(b))*.5, depth*Math.sin(b));
      const start = 1 + (i-1)*sides;
      const v = start+j, w = start+(j+1)%sides;
      if (i === 1) idx.push(0, w, v);
      else idx.push(v-sides, w-sides, v, v, w-sides, w);
      if (i === sections-1) idx.push(v, w, start+sides);
    }
  }
  pos.push(1, .27, 0);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// The impact lives on the floor so its projected ellipse responds to orbit.
function impactRing(dots) {
  const count = dots ? 58 : 36;
  const geo = dots ? new THREE.SphereGeometry(.0105, 8, 5) :
    new THREE.CapsuleGeometry(.008, .064, 3, 8).rotateZ(Math.PI/2);
  const material = new THREE.MeshBasicMaterial({
    color: '#64545a', transparent: true, depthWrite: false
  });
  const ring = new THREE.InstancedMesh(geo, material, count);
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    const a = TAU*(i+.5)/count;
    matrix.makeRotationY(a).setPosition(Math.sin(a), 0, Math.cos(a));
    ring.setMatrixAt(i, matrix);
  }
  ring.position.y = .055;
  return ring;
}

export function createEffects() {
  const group = new THREE.Group();
  group.name = 'Expression effects';
  const spinner = glyph(loadingArrow());
  const badge = glyph(tootBadge());
  const zMaps = [sleepGlyph('z'), sleepGlyph('Z')];
  const snores = Array.from({length:3}, () => zMaps.map(glyph));
  const lines = [-1, 1].map(side => glyph(swayMarks(side)));
  const heartGeo = heartGeometry();
  const hearts = ['#ff505d', '#ff6b7a', '#ff4957'].map(color => {
    const heart = new THREE.Mesh(heartGeo, new THREE.MeshPhysicalMaterial({
      color, roughness:.21, clearcoat:.45, clearcoatRoughness:.17,
      transparent:true, depthWrite:false
    }));
    heart.renderOrder = 32;
    return heart;
  });
  const rings = [impactRing(false), impactRing(true)];
  group.add(spinner, badge, ...snores.flat(), ...hearts, ...lines, ...rings);

  const crown = new THREE.Vector3();
  const view = new THREE.Quaternion();
  // Camera-space offsets attached to a true world point on the mantle.
  function beside(object, point, x, y, depth = 1) {
    object.position.set(x, y, depth).applyQuaternion(view).add(point);
  }

  function update(pose, index, t, camera) {
    const { loading, glow, toot, sleep, ripple, center } = pose;
    group.visible = !!(loading || glow || toot || sleep || ripple);
    if (!group.visible) return;
    camera.getWorldQuaternion(view);
    crown.set(0, 2.32*pose.sy, 0).applyQuaternion(pose.tilt).applyQuaternion(pose.rotation).add(center);
    spinner.visible = loading > 0;
    if (spinner.visible) {
      beside(spinner, crown, 0, .54, .4);
      spinner.material.rotation = -t*TAU;
      spinner.scale.setScalar(.82);
      spinner.material.opacity = loading;
    }
    badge.visible = toot > 0;
    if (badge.visible) {
      const age = t*28-6;
      const bounce = .14*Math.sin(age*1.1)*Math.exp(-Math.max(0,age)*.38);
      const width = 2.65*(.5+.5*toot+bounce);
      beside(badge, crown, -1.55-.17*toot, .12+bounce);
      badge.scale.set(width, width*.625, 1);
      badge.material.opacity = toot;
    }
    for (let i = 0; i < snores.length; i++) {
      // Wake-up begins partway through the same drift, then fades.
      const u = (t*(index === 7 ? 16/24 : 1)+.14+i/3)%1;
      const uppercase = smooth(u, .53, .68);
      const alpha = sleep*smooth(u, 0, .15)*(1-smooth(u, .73, 1));
      for (let j = 0; j < 2; j++) {
        const z = snores[i][j];
        z.material.opacity = alpha*(j ? uppercase : 1-uppercase);
        z.visible = z.material.opacity > 0;
        if (!z.visible) continue;
        beside(z, crown, .89+.47*u+.07*Math.cos(TAU*u), -.21+1.45*u);
        z.scale.setScalar((.38+.34*u)*(j ? .85+.15*uppercase : 1+.16*uppercase));
        z.material.rotation = -.09+.16*Math.sin(TAU*u);
      }
    }
    for (let i = 0; i < hearts.length; i++) {
      const heart = hearts[i];
      heart.visible = glow > 0;
      if (!heart.visible) continue;
      const side = i === 1 ? 1 : -1;
      const u = (2*t+.14+i/3)%1;
      const pulse = smooth(u, 0, .17)*(1-smooth(u, .74, 1));
      const size = (.17+.092*Math.sin(Math.PI*u))*(.66+.34*pulse);
      beside(heart, crown, side*(.88+.32*Math.sin(u*2.8)+.15*Math.sin(TAU*(t+i/3))), -.94+1.89*u);
      heart.quaternion.copy(view);
      heart.rotateZ(side*(.12+.24*Math.sin(TAU*u)));
      heart.rotateY(.35*Math.cos(TAU*u));
      heart.scale.setScalar(size);
      heart.material.opacity = pulse;
    }
    for (let i = 0; i < lines.length; i++) {
      const mark = lines[i];
      mark.visible = glow > 0;
      if (!mark.visible) continue;
      const side = 2*i-1, beat = (1+side*Math.sin(2*TAU*t))/2;
      beside(mark, center, side*(2.27+.18*beat), .46+.12*beat, .1);
      mark.scale.set(.49, .98, 1);
      mark.material.opacity = .26+.33*beat;
    }
    for (let i = 0; i < rings.length; i++) {
      const ring = rings[i];
      const u = (ripple-.10*i)/.90;
      ring.visible = u > 0 && u < 1;
      if (!ring.visible) continue;
      ring.position.x = center.x;
      ring.position.z = center.z;
      ring.scale.setScalar(2.47-.17*i + 1.12*(1-(1-u)**2));
      ring.material.opacity = .76*smooth(u, 0, .12)*(1-smooth(u, .3, 1));
    }
  }
  return { group, update };
}
