// GULLY SIX - street cricket: point at anything in the lane, tap as the ring closes, and hit it.
// Made by Parikshit Khanna.
import { THREE, U, V3, TAU, clamp, lerp, damp, smooth, rng, lin, Builder, Inst, std, Ribbons, Particles, canvasTex } from './shared/kit.js';
import { Engine, Input, CAP, AUTO, param } from './shared/engine.js';
import { AudioKit } from './shared/audio.js';
import { UI, fonts, fmt } from './shared/ui.js';
import { buildCity, skyDome } from './shared/city.js';
import { LOOKS, applyLook } from './shared/looks.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { clone as cloneSkeleton } from './utils/SkeletonUtils.js';
import { HALF, END, buildLane, jerseyTex, Crew, Kid, mixPose, IDLE, READY, HANDS_UP, HEAD_IN_HANDS, CATCHING } from './world.js';

const R = rng(Number(param('seed', (Math.random() * 1e9) | 0)));
const engine = new Engine({ fov: 50, near: 0.12, far: 2600 }), { scene, camera, look } = engine;
const audio = new AudioKit('gully').attach(engine), input = new Input(engine.canvas);
await fonts([['700 40px "Baloo 2"', 'गली सिक्स यहाँ क्रिकेट खेलना मना है पतंग चाय आम A10'], ['700 40px Teko', 'PARIKSHIT 25']]);

/* ------------------------------------------------------------------- world */
const sky = skyDome(); scene.add(sky.mesh);
const sun = new THREE.DirectionalLight('#ffb877', 4.6), hemi = new THREE.HemisphereLight('#9ab6de', '#b07a4e', 1.55); scene.add(sun, sun.target, hemi);
{
  const L = LOOKS[param('look', 'A')] || LOOKS.A;
  applyLook(L, { sun, hemi, sky, U, look });
  const el = L.el, az = L.az; U.uSunDir.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)); sun.target.position.set(0, 0, -17); sun.position.copy(U.uSunDir.value).multiplyScalar(90).add(sun.target.position);
  sun.castShadow = true; sun.shadow.mapSize.set(engine.shadowSize, engine.shadowSize); Object.assign(sun.shadow.camera, { left: -27, right: 27, top: 27, bottom: -27, near: 20, far: 150 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  for (const [z, col, k] of L.lamps || []) { const p = new THREE.PointLight(col, k, 11, 2); p.position.set(0, 2.7, z); scene.add(p); }
}
const city = buildCity(scene, { seed: 9, sky, palette: ['#4fa9d6', '#f2a64a', '#e8786a', '#f5d67c', '#7cc48c', '#c48ad8', '#fbe8c6', '#58c4b8', '#ef8f5e', '#8fb6ee', '#f4b9a0'], R: 430, detail: 215, crowd: 260, treeN: 170, maxH: 4, keep: (x, z, m) => !(Math.abs(x) < 13.5 + m && z > -43 - m && z < 16 + m) && Math.hypot(x - 118, z + 96) > 24 + m });
city.root.traverse((o) => { o.castShadow = false; }); engine.before.push(() => city.cull.update(camera));
const lane = buildLane(scene, city), { wins, pots } = lane;
// --- asset pass: Polyfork GLB backdrop + lane props (CC BY 4.0, credits in CREDITS.md)
{
  const gl = new GLTFLoader(), box = new THREE.Box3(), sz = V3();
  const put = (url, x, y, z, ry, fitH, col, onload) => gl.load(url, (g) => {
    const m = g.scene; m.updateMatrixWorld(true); box.setFromObject(m); box.getSize(sz);
    m.scale.setScalar(fitH / Math.max(sz.y, 1e-4)); m.position.set(x, y, z); m.rotation.y = ry;
    m.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); if (col) o.material.color.set(col); o.castShadow = true; o.receiveShadow = true; } });
    scene.add(m); onload?.(m);
  });
  // skyline behind the end wall, plus one block on each flank
  put('./assets/models/bazaar.glb', -7.5, 0, -47, 0.12, 12.5, '#d9905c');
  put('./assets/models/bazaar.glb', 7.2, 0, -49, -0.18, 13.5, '#c96f52');
  put('./assets/models/bazaar.glb', -11.5, 0, -30, 0.42, 11.5, '#b8845f');
  put('./assets/models/bazaar.glb', 11.0, 0, -22, -0.5, 12.0, '#cf8a55');
  // rooftop tank, cart and bicycle in the lane
  put('./assets/models/tank.glb', 4.35, 8.15, -13.2, 0.3, 1.8, '#2b2f36');
  put('./assets/models/tank.glb', -4.4, 6.9, -26.5, -0.2, 1.7, '#3a3f46');
  put('./assets/models/vadapav.glb', 2.55, 0, -8.6, -1.35, 1.55, null);
  put('./assets/models/city-bicycle.glb', -2.95, 0, -15.8, 0.35, 1.05, null);
  put('./assets/models/delivery-tricycle.glb', 2.95, 0, -23.5, -1.45, 1.45, null);
  // Kenney Mini Characters (CC0) - chibi kids, separate limb nodes so poses stay code-driven
  gl.load('./assets/models/human.glb', (g) => {
    const src = g.scene, bb = new THREE.Box3().setFromObject(src), hh = Math.max(bb.max.y - bb.min.y, 1e-3);
    [bowler, ...squad].forEach((k) => {
      const c = cloneSkeleton(src); c.scale.setScalar((1.72 / hh) * (k.s || 1));
      c.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true; o.receiveShadow = true;
        o.material = o.material.clone();
        if (/vest|t-shirt|shirt/i.test(o.name)) o.material.color.copy(k.cA);
        else if (/short/i.test(o.name)) o.material.color.copy(k.cB);
      });
      scene.add(c);
      const mx = new THREE.AnimationMixer(c);
      const acts = g.animations.map((a) => mx.clipAction(a));
      acts[0]?.play();
      k.glb = c; k.mixer = mx; k.acts = acts; k.act = 0;
    });
  });
}

const SMASH = { t: 0, d: 0.62, p: V3(), k: 'wall' };
const parts = new Particles(1100); scene.add(parts.mesh);
const trail = new Ribbons(2, 26, { additive: true }); scene.add(trail.mesh);
const Y = V3(0, 1, 0), a3 = V3(), b3 = V3(), c3 = V3(), m4 = new THREE.Matrix4(), q1 = new THREE.Quaternion(), one = V3(1, 1, 1);

/* ----------------------------------------------------------------- players */
const crew = new Crew(scene, 11);
const hero = new Kid({ shirt: '#1d57d8', shorts: '#12275c', skin: '#a8693f', cap: '#1d57d8', s: 0.98 }), bowler = new Kid({ shirt: '#e23b34', shorts: '#22222c', skin: '#8d5533', cap: '#fff2d8', s: 0.96 });
const squad = [new Kid({ shirt: '#ffb921', shorts: '#2b3d7a', skin: '#b87a4c', s: 0.9 }), new Kid({ shirt: '#1ea58c', shorts: '#3a2a22', skin: '#94592f', cap: '#e23b34', s: 0.94 }), new Kid({ shirt: '#8a4be0', shorts: '#1f1f28', skin: '#a5683f', s: 0.86 })], SPOT = [[-1.9, -10.6], [1.85, -18.6], [-1.6, -27.5]];
const aunty = new Kid({ shirt: '#e0246a', shorts: '#e0246a', skin: '#b0724c', s: 1.02 }), sitters = [new Kid({ shirt: '#f4ead6', shorts: '#e8dcc4', skin: '#8d5533', s: 1 }), new Kid({ shirt: '#2fb3a4', shorts: '#3c3c4a', skin: '#a8693f', cap: '#ffb921', s: 0.8 })];
const SIT = [0, 0.52, 0, 0, -0.08, 0, 0, 0.05, -0.2, 0.62, -0.34, 0.2, 0.62, -0.34, -0.13, 0, -0.42, 0.13, 0, -0.42, 0]; sitters.forEach((k, i) => { k.pos.set(-2.75, 0, -13 - i * 0.75); k.yaw = -1.5; });

// the hero's shirt says whose game this is
const jersey = new THREE.Mesh(new THREE.CylinderGeometry(0.216, 0.186, 0.4, 14, 1, true, -0.95, 1.9), std({ map: jerseyTex('PARIKSHIT', '25'), transparent: true, side: THREE.DoubleSide, roughness: 0.7 }, { key: 'poster' })); jersey.matrixAutoUpdate = false; jersey.frustumCulled = false; scene.add(jersey); const jOff = new THREE.Matrix4().compose(V3(0, 0.31, 0.004), new THREE.Quaternion(), V3(1.08, 1, 0.84));
const prop = std({ vertexColors: true, roughness: 0.62 }, { glow: true, key: 'prop' });
const bat = new THREE.Mesh(new Builder().cyl(0.019, 0.019, 0.28, '#1b1b24', 0, -0.05, 0, { n: 10 }).cyl(0.025, 0.025, 0.04, '#e23b34', 0, 0.08, 0, { n: 10 }).rbox(0.118, 0.52, 0.04, 0.014, '#efcb90', 0, -0.45, 0.004).box(0.104, 0.17, 0.004, '#e23b34', 0, -0.36, -0.0185).box(0.104, 0.028, 0.0046, '#ffd22e', 0, -0.47, -0.0185).box(0.026, 0.46, 0.02, '#d9b074', 0, -0.46, 0.028).geometry(), prop); bat.castShadow = true; bat.matrixAutoUpdate = false; bat.frustumCulled = false; scene.add(bat);
// hero body: adult model from the catalog, bat still driven by the GRIP/SWING curves
const hS = V3(), hq = new THREE.Quaternion();
const HQ = {
  ra: new THREE.Quaternion(-0.0611, 0.0004, 0.5098, 0.8581),
  rf: new THREE.Quaternion(0.1164, -0.975, 0.1217, -0.1447),
  la: new THREE.Quaternion(0.1559, 0.0623, 0.9648, -0.2024),
  lf: new THREE.Quaternion(0.3874, -0.2925, -0.3493, 0.8015),
};
{
  const gl = new GLTFLoader();
  gl.load('./assets/models/human.glb', (g) => {
    const src = g.scene, bb = new THREE.Box3().setFromObject(src), hh = Math.max(bb.max.y - bb.min.y, 1e-3);
    const c = cloneSkeleton(src); c.scale.setScalar(1.74 / hh);
    c.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    const B = {};
    c.traverse((o) => { if (o.isBone) B[o.name] = o; });
    scene.add(c);
    let mx = null;
    if (g.animations.length) { mx = new THREE.AnimationMixer(c); mx.clipAction(g.animations[0]).play(); mx.update(0.4); }
    hero.glb = c; hero.bones = B; hero.mixer = mx; jersey.visible = false;
  });

  // spectators (two sitters on the step, the aunty in the window) use the adult pack figure too;
  // the pack has no sit clip, so the seated pair gets the idle pose and a hand-set leg bend.
  const SPECT = [];
  gl.load('./assets/models/human.glb', (g) => {
    const src = g.scene, bb0 = new THREE.Box3().setFromObject(src), hh = Math.max(bb0.max.y - bb0.min.y, 1e-3);
    const mk = (k, sit) => {
      const c = cloneSkeleton(src), s2 = (k.s || 1) * 1.72 / hh;
      c.scale.setScalar(s2);
      c.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true; o.receiveShadow = true; o.material = o.material.clone();
        if (/vest|t-shirt|shirt/i.test(o.name)) o.material.color.copy(k.cA);
        else if (/short/i.test(o.name)) o.material.color.copy(k.cB);
      });
      const B = {}; c.traverse((o) => { if (o.isBone) B[o.name] = o; });
      let mx = null;
      if (g.animations.length) { mx = new THREE.AnimationMixer(c); mx.clipAction(g.animations[0]).play(); mx.update(0.45); }
      if (sit) {
        if (mx) mx.timeScale = 0;                       // frozen idle frame: natural arms, still legs
        for (const n of ['LeftUpLeg', 'RightUpLeg']) if (B[n]) B[n].rotation.x = -Math.PI / 2;
        for (const n of ['LeftLeg', 'RightLeg']) if (B[n]) B[n].rotation.x = Math.PI / 2;
        for (const n of ['LeftFoot', 'RightFoot']) if (B[n]) B[n].rotation.x = 0.06;
      }
      c.position.set(k.pos.x, 0, k.pos.z); c.rotation.y = k.yaw;
      c.updateMatrixWorld(true);
      const bb = new THREE.Box3().setFromObject(c), y0 = -bb.min.y;
      c.position.y = y0;
      scene.add(c);
      k.glb = c; k.bones = B; k.mixer = mx; k.y0 = y0; k.ch = 0;
      SPECT.push(k);
    };
    sitters.forEach((k) => mk(k, true));
    mk(aunty, false);
    aunty.glb.visible = false;
  });

// ---- crowd: bake the adult figure into one static geometry for the balcony InstancedMesh
gl.load('./assets/models/human.glb', (g) => {
  const src = g.scene; src.updateMatrixWorld(true);
  const pos = [], nrm = [], col = [], v = new THREE.Vector3(), n3 = new THREE.Vector3(), nm = new THREE.Matrix3();
  src.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    const gg = o.geometry, P = gg.attributes.position, N = gg.attributes.normal, C = gg.attributes.color;
    if (!P || !N) return;
    nm.getNormalMatrix(o.matrixWorld);
    const idx = gg.index ? gg.index.array : null, n = idx ? idx.length : P.count;
    for (let i = 0; i < n; i++) {
      const k = idx ? idx[i] : i;
      v.fromBufferAttribute(P, k).applyMatrix4(o.matrixWorld); pos.push(v.x, v.y, v.z);
      n3.fromBufferAttribute(N, k).applyMatrix3(nm).normalize(); nrm.push(n3.x, n3.y, n3.z);
      if (C) col.push(C.getX(k), C.getY(k), C.getZ(k)); else col.push(1, 1, 1);
    }
  });
  if (!pos.length) return;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeBoundingBox();
  const bb = geo.boundingBox, s2 = 1.75 / Math.max(bb.max.y - bb.min.y, 1e-3);
  geo.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2);
  geo.scale(s2, s2, s2);
  city.crowd.mesh.geometry = geo;
  const ic = city.crowd.mesh.instanceColor;
// Made by Parikshit Khanna.
import { THREE, U, V3, TAU, clamp, lerp, damp, smooth, rng, lin, Builder, Inst, std, Ribbons, Particles, canvasTex } from './shared/kit.js';
import { Engine, Input, CAP, AUTO, param } from './shared/engine.js';
import { AudioKit } from './shared/audio.js';
import { UI, fonts, fmt } from './shared/ui.js';
import { buildCity, skyDome } from './shared/city.js';
import { LOOKS, applyLook } from './shared/looks.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { clone as cloneSkeleton } from './utils/SkeletonUtils.js';
import { HALF, END, buildLane, jerseyTex, Crew, Kid, mixPose, IDLE, READY, HANDS_UP, HEAD_IN_HANDS, CATCHING } from './world.js';

const R = rng(Number(param('seed', (Math.random() * 1e9) | 0)));
const engine = new Engine({ fov: 50, near: 0.12, far: 2600 }), { scene, camera, look } = engine;
const audio = new AudioKit('gully').attach(engine), input = new Input(engine.canvas);
await fonts([['700 40px "Baloo 2"', 'गली सिक्स यहाँ क्रिकेट खेलना मना है पतंग चाय आम A10'], ['700 40px Teko', 'PARIKSHIT 25']]);

/* ------------------------------------------------------------------- world */
const sky = skyDome(); scene.add(sky.mesh);
const sun = new THREE.DirectionalLight('#ffb877', 4.6), hemi = new THREE.HemisphereLight('#9ab6de', '#b07a4e', 1.55); scene.add(sun, sun.target, hemi);
{
  const L = LOOKS[param('look', 'A')] || LOOKS.A;
  applyLook(L, { sun, hemi, sky, U, look });
  const el = L.el, az = L.az; U.uSunDir.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)); sun.target.position.set(0, 0, -17); sun.position.copy(U.uSunDir.value).multiplyScalar(90).add(sun.target.position);
  sun.castShadow = true; sun.shadow.mapSize.set(engine.shadowSize, engine.shadowSize); Object.assign(sun.shadow.camera, { left: -27, right: 27, top: 27, bottom: -27, near: 20, far: 150 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  for (const [z, col, k] of L.lamps || []) { const p = new THREE.PointLight(col, k, 11, 2); p.position.set(0, 2.7, z); scene.add(p); }
}
const city = buildCity(scene, { seed: 9, sky, palette: ['#4fa9d6', '#f2a64a', '#e8786a', '#f5d67c', '#7cc48c', '#c48ad8', '#fbe8c6', '#58c4b8', '#ef8f5e', '#8fb6ee', '#f4b9a0'], R: 430, detail: 215, crowd: 260, treeN: 170, maxH: 4, keep: (x, z, m) => !(Math.abs(x) < 13.5 + m && z > -43 - m && z < 16 + m) && Math.hypot(x - 118, z + 96) > 24 + m });
city.root.traverse((o) => { o.castShadow = false; }); engine.before.push(() => city.cull.update(camera));
const lane = buildLane(scene, city), { wins, pots } = lane;
// --- asset pass: Polyfork GLB backdrop + lane props (CC BY 4.0, credits in CREDITS.md)
{
  const gl = new GLTFLoader(), box = new THREE.Box3(), sz = V3();
  const put = (url, x, y, z, ry, fitH, col, onload) => gl.load(url, (g) => {
    const m = g.scene; m.updateMatrixWorld(true); box.setFromObject(m); box.getSize(sz);
    m.scale.setScalar(fitH / Math.max(sz.y, 1e-4)); m.position.set(x, y, z); m.rotation.y = ry;
    m.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); if (col) o.material.color.set(col); o.castShadow = true; o.receiveShadow = true; } });
    scene.add(m); onload?.(m);
  });
  // skyline behind the end wall, plus one block on each flank
  put('./assets/models/bazaar.glb', -7.5, 0, -47, 0.12, 12.5, '#d9905c');
  put('./assets/models/bazaar.glb', 7.2, 0, -49, -0.18, 13.5, '#c96f52');
  put('./assets/models/bazaar.glb', -11.5, 0, -30, 0.42, 11.5, '#b8845f');
  put('./assets/models/bazaar.glb', 11.0, 0, -22, -0.5, 12.0, '#cf8a55');
  // rooftop tank, cart and bicycle in the lane
  put('./assets/models/tank.glb', 4.35, 8.15, -13.2, 0.3, 1.8, '#2b2f36');
  put('./assets/models/tank.glb', -4.4, 6.9, -26.5, -0.2, 1.7, '#3a3f46');
  put('./assets/models/vadapav.glb', 2.55, 0, -8.6, -1.35, 1.55, null);
  put('./assets/models/city-bicycle.glb', -2.95, 0, -15.8, 0.35, 1.05, null);
  put('./assets/models/delivery-tricycle.glb', 2.95, 0, -23.5, -1.45, 1.45, null);
  // Kenney Mini Characters (CC0) - chibi kids, separate limb nodes so poses stay code-driven
  gl.load('./assets/models/human.glb', (g) => {
    const src = g.scene, bb = new THREE.Box3().setFromObject(src), hh = Math.max(bb.max.y - bb.min.y, 1e-3);
    [bowler, ...squad].forEach((k) => {
      const c = cloneSkeleton(src); c.scale.setScalar((1.72 / hh) * (k.s || 1));
      c.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true; o.receiveShadow = true;
        o.material = o.material.clone();
        if (/vest|t-shirt|shirt/i.test(o.name)) o.material.color.copy(k.cA);
        else if (/short/i.test(o.name)) o.material.color.copy(k.cB);
      });
      scene.add(c);
      const mx = new THREE.AnimationMixer(c);
      const acts = g.animations.map((a) => mx.clipAction(a));
      acts[0]?.play();
      k.glb = c; k.mixer = mx; k.acts = acts; k.act = 0;
    });
  });
}

const SMASH = { t: 0, d: 0.62, p: V3(), k: 'wall' };
const parts = new Particles(1100); scene.add(parts.mesh);
const trail = new Ribbons(2, 26, { additive: true }); scene.add(trail.mesh);
const Y = V3(0, 1, 0), a3 = V3(), b3 = V3(), c3 = V3(), m4 = new THREE.Matrix4(), q1 = new THREE.Quaternion(), one = V3(1, 1, 1);

/* ----------------------------------------------------------------- players */
const crew = new Crew(scene, 11);
const hero = new Kid({ shirt: '#1d57d8', shorts: '#12275c', skin: '#a8693f', cap: '#1d57d8', s: 0.98 }), bowler = new Kid({ shirt: '#e23b34', shorts: '#22222c', skin: '#8d5533', cap: '#fff2d8', s: 0.96 });
const squad = [new Kid({ shirt: '#ffb921', shorts: '#2b3d7a', skin: '#b87a4c', s: 0.9 }), new Kid({ shirt: '#1ea58c', shorts: '#3a2a22', skin: '#94592f', cap: '#e23b34', s: 0.94 }), new Kid({ shirt: '#8a4be0', shorts: '#1f1f28', skin: '#a5683f', s: 0.86 })], SPOT = [[-1.9, -10.6], [1.85, -18.6], [-1.6, -27.5]];
const aunty = new Kid({ shirt: '#e0246a', shorts: '#e0246a', skin: '#b0724c', s: 1.02 }), sitters = [new Kid({ shirt: '#f4ead6', shorts: '#e8dcc4', skin: '#8d5533', s: 1 }), new Kid({ shirt: '#2fb3a4', shorts: '#3c3c4a', skin: '#a8693f', cap: '#ffb921', s: 0.8 })];
const SIT = [0, 0.52, 0, 0, -0.08, 0, 0, 0.05, -0.2, 0.62, -0.34, 0.2, 0.62, -0.34, -0.13, 0, -0.42, 0.13, 0, -0.42, 0]; sitters.forEach((k, i) => { k.pos.set(-2.75, 0, -13 - i * 0.75); k.yaw = -1.5; });

// the hero's shirt says whose game this is
const jersey = new THREE.Mesh(new THREE.CylinderGeometry(0.216, 0.186, 0.4, 14, 1, true, -0.95, 1.9), std({ map: jerseyTex('PARIKSHIT', '25'), transparent: true, side: THREE.DoubleSide, roughness: 0.7 }, { key: 'poster' })); jersey.matrixAutoUpdate = false; jersey.frustumCulled = false; scene.add(jersey); const jOff = new THREE.Matrix4().compose(V3(0, 0.31, 0.004), new THREE.Quaternion(), V3(1.08, 1, 0.84));
const prop = std({ vertexColors: true, roughness: 0.62 }, { glow: true, key: 'prop' });
const bat = new THREE.Mesh(new Builder().cyl(0.019, 0.019, 0.28, '#1b1b24', 0, -0.05, 0, { n: 10 }).cyl(0.025, 0.025, 0.04, '#e23b34', 0, 0.08, 0, { n: 10 }).rbox(0.118, 0.52, 0.04, 0.014, '#efcb90', 0, -0.45, 0.004).box(0.104, 0.17, 0.004, '#e23b34', 0, -0.36, -0.0185).box(0.104, 0.028, 0.0046, '#ffd22e', 0, -0.47, -0.0185).box(0.026, 0.46, 0.02, '#d9b074', 0, -0.46, 0.028).geometry(), prop); bat.castShadow = true; bat.matrixAutoUpdate = false; bat.frustumCulled = false; scene.add(bat);
// hero body: adult model from the catalog, bat still driven by the GRIP/SWING curves
const hS = V3(), hq = new THREE.Quaternion();
const HQ = {
  ra: new THREE.Quaternion(-0.0611, 0.0004, 0.5098, 0.8581),
  rf: new THREE.Quaternion(0.1164, -0.975, 0.1217, -0.1447),
  la: new THREE.Quaternion(0.1559, 0.0623, 0.9648, -0.2024),
  lf: new THREE.Quaternion(0.3874, -0.2925, -0.3493, 0.8015),
};
{
  const gl = new GLTFLoader();
  gl.load('./assets/models/human.glb', (g) => {
    const src = g.scene, bb = new THREE.Box3().setFromObject(src), hh = Math.max(bb.max.y - bb.min.y, 1e-3);
    const c = cloneSkeleton(src); c.scale.setScalar(1.74 / hh);
    c.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    const B = {};
    c.traverse((o) => { if (o.isBone) B[o.name] = o; });
    scene.add(c);
    let mx = null;
    if (g.animations.length) { mx = new THREE.AnimationMixer(c); mx.clipAction(g.animations[0]).play(); mx.update(0.4); }
    hero.glb = c; hero.bones = B; hero.mixer = mx; jersey.visible = false;
  });

  // spectators (two sitters on the step, the aunty in the window) use the adult pack figure too;
  // the pack has no sit clip, so the seated pair gets the idle pose and a hand-set leg bend.
  const SPECT = [];
  gl.load('./assets/models/human.glb', (g) => {
    const src = g.scene, bb0 = new THREE.Box3().setFromObject(src), hh = Math.max(bb0.max.y - bb0.min.y, 1e-3);
    const mk = (k, sit) => {
      const c = cloneSkeleton(src), s2 = (k.s || 1) * 1.72 / hh;
      c.scale.setScalar(s2);
      c.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true; o.receiveShadow = true; o.material = o.material.clone();
        if (/vest|t-shirt|shirt/i.test(o.name)) o.material.color.copy(k.cA);
        else if (/short/i.test(o.name)) o.material.color.copy(k.cB);
      });
      const B = {}; c.traverse((o) => { if (o.isBone) B[o.name] = o; });
      let mx = null;
      if (g.animations.length) { mx = new THREE.AnimationMixer(c); mx.clipAction(g.animations[0]).play(); mx.update(0.45); }
      if (sit) {
        if (mx) mx.timeScale = 0;                       // frozen idle frame: natural arms, still legs
        for (const n of ['LeftUpLeg', 'RightUpLeg']) if (B[n]) B[n].rotation.x = -Math.PI / 2;
        for (const n of ['LeftLeg', 'RightLeg']) if (B[n]) B[n].rotation.x = Math.PI / 2;
        for (const n of ['LeftFoot', 'RightFoot']) if (B[n]) B[n].rotation.x = 0.06;
      }
      c.position.set(k.pos.x, 0, k.pos.z); c.rotation.y = k.yaw;
      c.updateMatrixWorld(true);
      const bb = new THREE.Box3().setFromObject(c), y0 = -bb.min.y;
      c.position.y = y0;
      scene.add(c);
      k.glb = c; k.bones = B; k.mixer = mx; k.y0 = y0; k.ch = 0;
      SPECT.push(k);
    };
    sitters.forEach((k) => mk(k, true));
    mk(aunty, false);
    aunty.glb.visible = false;
  });

// ---- crowd: bake the adult figure into one static geometry for the balcony InstancedMesh
gl.load('./assets/models/human.glb', (g) => {
  const src = g.scene; src.updateMatrixWorld(true);
  const pos = [], nrm = [], col = [], v = new THREE.Vector3(), n3 = new THREE.Vector3(), nm = new THREE.Matrix3();
  src.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    const gg = o.geometry, P = gg.attributes.position, N = gg.attributes.normal, C = gg.attributes.color;
    if (!P || !N) return;
    nm.getNormalMatrix(o.matrixWorld);
    const idx = gg.index ? gg.index.array : null, n = idx ? idx.length : P.count;
    for (let i = 0; i < n; i++) {
      const k = idx ? idx[i] : i;
      v.fromBufferAttribute(P, k).applyMatrix4(o.matrixWorld); pos.push(v.x, v.y, v.z);
      n3.fromBufferAttribute(N, k).applyMatrix3(nm).normalize(); nrm.push(n3.x, n3.y, n3.z);
      if (C) col.push(C.getX(k), C.getY(k), C.getZ(k)); else col.push(1, 1, 1);
    }
  });
  if (!pos.length) return;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeBoundingBox();
  const bb = geo.boundingBox, s2 = 1.75 / Math.max(bb.max.y - bb.min.y, 1e-3);
  geo.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2);
  geo.scale(s2, s2, s2);
  city.crowd.mesh.geometry = geo;
  const ic = city.crowd.mesh.instanceColor;
  if (ic) { for (let i = 0; i < ic.array.length; i++) ic.array[i] = 1 - (1 - ic.array[i]) * 0.45; ic.needsUpdate = true; }
});
}
const BR = 0.085, ballM = new THREE.Mesh(new Builder().ball(BR, '#dcef3c', 0, 0, 0, { n: 16 }).torus(BR * 0.93, BR * 0.24, '#e23b34', 0, 0, 0, { r: [0.5, 0.3, 0], n: 20, m: 6, }).geometry(), std({ vertexColors: true, roughness: 0.7, emissive: '#3c4208' }, { key: 'tape' })); ballM.castShadow = true; scene.add(ballM);
// stumps stuck in a row of bricks
const stumpG = new Builder().cyl(0.021, 0.021, 0.72, '#f0cf98', 0, 0.36, 0, { n: 9 }).cyl(0.0225, 0.0225, 0.09, '#e23b34', 0, 0.62, 0, { n: 9 }).geometry(), bailG = new Builder().cyl(0.013, 0.013, 0.115, '#e23b34', 0, 0, 0, { n: 7, r: [0, 0, Math.PI / 2] }).geometry(), STZ = 0.75;
const sticks = [-0.115, 0, 0.115].map((x) => ({ g: 0, home: V3(x, 0.09, STZ) })).concat([-0.058, 0.058].map((x) => ({ g: 1, home: V3(x, 0.83, STZ) }))).map((s) => { const m = new THREE.Mesh(s.g ? bailG : stumpG, prop); m.castShadow = true; scene.add(m); return { ...s, m, v: V3(), w: V3(), fly: false }; });
{ const b = new Builder(); for (let i = 0; i < 3; i++) b.box(0.2, 0.09, 0.13, ['#c0593a', '#b34f33', '#c9653f'][i], (i - 1) * 0.205, 0.075, STZ); const m = new THREE.Mesh(b.geometry(), prop); m.castShadow = m.receiveShadow = true; scene.add(m); }
const setStumps = () => sticks.forEach((s) => { s.fly = false; s.m.position.copy(s.home); s.m.rotation.set(0, 0, 0); });
// gold rings mark this over's bonus targets
const marks = Array.from({ length: 2 }, () => { const m = new THREE.Mesh(new Builder().torus(1, 0.055, '#ffc21a', 0, 0, 0, { n: 40, m: 8, glow: 5 }).torus(0.72, 0.022, '#fff0b0', 0, 0, 0, { n: 36, m: 6, glow: 4 }).geometry(), prop); m.visible = false; scene.add(m); return m; });
const tagT = canvasTex(256, 128, (g, w, h) => { g.font = '800 104px "Baloo 2", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 20; g.strokeStyle = '#5a1a08'; g.strokeText('+10', w / 2, h / 2 + 6); g.fillStyle = '#ffe04a'; g.fillText('+10', w / 2, h / 2 + 6); }), tags = marks.map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tagT, transparent: true, depthTest: false, toneMapped: false })); s.renderOrder = 9; s.visible = false; scene.add(s); return s; });
// the timing ring, and the cross-hair that shows where the shot will go
const overlay = (frag, uniforms) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms, vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: frag })); m.renderOrder = 9; m.frustumCulled = false; m.visible = false; scene.add(m); return m; };
const ring = overlay(`varying vec2 p; uniform float r, k, a, q; float li(float d, float w){ float e = fwidth(d) + .002; return smoothstep(w + e, w - e, abs(d)); }
  void main(){ float d = length(p), R = max(r, .2); float w = .026 + .014 * k + .012 * q; float t = li(d - .2, .017), c = li(d - R, w), h = smoothstep(.20, .0, abs(d - R)) * (.09 + .17 * q + .22 * k), g = smoothstep(.2, .0, d) * .1 + k * smoothstep(.3, .2, d) * .14; vec3 col = mix(vec3(1., .74, .1), vec3(.25, 1., .42), k) * (1.5 + k * .4 + q * .55); float al = max(max(t * .95, c), max(g, h)) * a; if (al < .004) discard; gl_FragColor = vec4(mix(vec3(1.7), col, step(t, c) + (1. - step(t, c)) * k), al); }`, { r: { value: 1 }, k: { value: 0 }, a: { value: 0 }, q: { value: 0 } });
const cross = overlay(`varying vec2 p; uniform float a, g; void main(){ float d = length(p), e = fwidth(d) + .004; float o = smoothstep(.09 + e, .09, abs(d - .72)) + smoothstep(.15 + e, .15, d); float al = o * a; if (al < .004) discard; gl_FragColor = vec4(mix(vec3(1.5), vec3(2.6, 1.7, .2), g), al); }`, { a: { value: 0.9 }, g: { value: 0 } });

/* ------------------------------------------------------------------- state */
const GR = 10.5, CZ = -0.72, BX = 0.44, LEAD = 0.06, RUN = 1.1, NAMES = { yorker: '요커', bouncer: '바운서', spin: '스핀', slow: '슬로 볼', pace: '' };
const G = { mode: 'title', st: 'idle', t: 0, wait: 0, runs: 0, w: 0, balls: [], over: 1, faced: 0, streak: 0, fire: false, sixes: 0, broke: 0, gold: 0, targets: [], cheer: 0, cheerHold: 0, pb: false, mood: null, cam: V3(0, 2, 6), look: V3(0, 1, -10), shot: 'bat', cut: 0, plan: null, hint: 0, tipped: 0 };
const me = { x: -BX, t: -1, tc: 0.1, s: 0, hit: null, toe: V3(0, 1, 0), grip: V3(), tip: [], C: V3(0.44, 0.7, -0.6) }, ball = { p: V3(0, -5, 0), on: false }, B = { p: ball.p, v: V3(), t: 0, n: 0 }, kaim = { x: 0, y: 0.35, on: false };
const D = { t: 0, P0: V3(), v0: V3(), P1: V3(), v1: V3(), C: V3() }, live = () => G.mode === 'play', say = (n, o) => { if (live()) audio.play(n, o); };
const ndc = (p) => { a3.copy(p).project(camera); return [a3.x * 0.5 + 0.5, 0.5 - a3.y * 0.5]; }, call = (t, o) => { if (live()) ui.pop(t, o); };
const dust = (x, y, z, n, col = '#d8b08a', k = 1) => parts.burst(n, () => ({ x, y, z, vx: (Math.random() - 0.5) * 2.4 * k, vy: Math.random() * 1.6 * k, vz: (Math.random() - 0.5) * 2.4 * k, size: 0.12, size1: 0.55 * k, color: lin(col, 0.9), alpha: 0.42, life: 0.55 + Math.random() * 0.35, type: 2, drag: 2.4 }));
const spark = (p, n, col, v, life = 0.35) => parts.burst(n, () => { const a = Math.random() * TAU, u = Math.random() * 2 - 1, s = v * (0.4 + Math.random()), h = Math.sqrt(1 - u * u); return { x: p.x, y: p.y, z: p.z, vx: Math.cos(a) * h * s, vy: u * s, vz: Math.sin(a) * h * s, size: 0.035, stretch: 0.05, color: lin(col, 3.4), life: life * (0.6 + Math.random() * 0.8), type: 3, drag: 2.5, grav: 5 }; });
const confetti = (p, n, v = 6) => parts.burst(n, (i) => ({ x: p.x, y: p.y, z: p.z, vx: (Math.random() - 0.5) * v, vy: Math.random() * v, vz: (Math.random() - 0.5) * v, size: 0.09 + Math.random() * 0.07, color: lin(['#ffd22e', '#ff4f6d', '#2fc4b2', '#ffffff', '#ff8a3c'][i % 5], 1.1), life: 1.4 + Math.random(), type: 1, spin: 6 + Math.random() * 8, grav: 5, drag: 1.4 }));

/* ----------------------------------------------------------------- bowling */
function path(t, o) { if (t < D.t1) { const u = t / D.t1; return o.set(D.P0.x + D.v0.x * t + D.sw * Math.sin(u * Math.PI) * 0.5, D.P0.y + D.v0.y * t - (GR / 2) * t * t, D.P0.z + D.v0.z * t); } const u = t - D.t1; return o.set(D.P1.x + D.v1.x * u, Math.max(BR, BR + D.v1.y * u - (GR / 2) * u * u), D.P1.z + D.v1.z * u); }
function release() {
  const o = G.over, r = R(), type = live() && o === 1 ? (r < 0.3 && G.balls.length > 2 ? 'slow' : 'pace') : r < 0.46 ? 'pace' : r < 0.6 ? 'yorker' : r < 0.73 ? 'bouncer' : r < 0.88 ? 'spin' : 'slow';
  const top = Math.min(26.5, 14.6 + o * 1.35), sp = Math.max(11.5, R.range(top - 1.4, top) * { pace: 1, yorker: 1.04, bouncer: 1.02, spin: 0.74, slow: 0.7 }[type]), zp = { pace: R.range(-5.6, -3.7), yorker: -1.75, bouncer: -8.6, spin: R.range(-5, -4), slow: R.range(-5.6, -4.4) }[type], e = { pace: 0.62, yorker: 0.34, bouncer: 0.84, spin: 0.68, slow: 0.66 }[type];
  const straight = R() < 0.45 + Math.min(0.4, o * 0.07), lx = straight ? R.range(-0.13, 0.13) : R.range(0.16, 0.42) * (R() < 0.7 ? 1 : -1), turn = type === 'spin' ? R.sign() * R.range(0.25, 0.5) : R.range(-0.06, 0.06);
  D.P0.copy(bowler.hand); D.t1 = (zp - D.P0.z) / sp; D.v0.set((lx - turn - D.P0.x) / D.t1, (BR - D.P0.y + (GR / 2) * D.t1 * D.t1) / D.t1, sp); D.sw = o > 2 && type === 'pace' ? R.range(-0.5, 0.5) : 0; D.P1.set(lx - turn, BR, zp); const vz = sp * (type === 'slow' ? 0.9 : 0.86); D.v1.set((turn / (CZ - zp)) * vz, -(D.v0.y - GR * D.t1) * e, vz); D.tc = D.t1 + (CZ - zp) / vz; path(D.tc, D.C); D.t = 0; D.b = D.done = false; D.type = type; D.kmh = Math.round(sp * 3.6);
  G.st = 'ball'; G.t = 0; ball.on = true; say('whoosh', { v: 0.35, d: 0.3 }); if (AUTO || !live()) G.plan = think(); if (live()) { ui.set('sp', `${D.kmh} km/h${NAMES[type] ? ` ${NAMES[type].toLowerCase()}` : ''}`); if (G.hint < 2 && !AUTO) { G.hint++; ui.pop(input.isTouch ? 'Tap as the ring closes' : 'Swing as the ring closes', { cls: 'sm' }); } }
}

/* ----------------------------------------------------------------- batting */
const T = (k, p, ref) => ({ k, p, ref });
const winT = (w) => T('win', V3(w.x, w.y, w.z), w), potT = (p) => T('pot', V3(p.x, p.y + 0.3, p.z), p), tankT = () => T('tank', V3(lane.tank.x, lane.tank.y, lane.tank.z)), dishT = () => T('dish', V3(lane.dishAt.x, lane.dishAt.y, lane.dishAt.z));
const seen = (w) => !w.broken && w.z < -5.5 && w.z > -31;
/** what is under a point on the screen, with a little help towards things worth hitting */
function aimAt(nx, ny) {
  if (ny < -0.06) ny = 0.24; const asp = engine.aspect; let best = null, bd = input.isTouch ? 0.17 : 0.13; const tryT = (t, k) => { a3.copy(t.p).project(camera); if (a3.z > 1) return; const d = Math.hypot((a3.x - nx) * asp, a3.y - ny) * k; if (d < bd) { bd = d; best = t; } };
  for (const g of G.targets) if (!g.done) tryT(g.t, 0.75); if (!best) { bd = input.isTouch ? 0.085 : 0.06; for (const w of wins) if (seen(w)) tryT(winT(w), 1); for (const p of pots) if (!p.broken) tryT(potT(p), 1); tryT(tankT(), 0.7); tryT(dishT(), 0.7); } if (best) return best;
  const o = camera.position, d = b3.set(nx, ny, 0.5).unproject(camera).sub(o).normalize(), at = (t) => V3().copy(d).multiplyScalar(t).add(o);
  if (Math.abs(d.x) > 1e-4) { const s = Math.sign(d.x), h = at((s * HALF - o.x) / d.x); if (h.z > END && h.z < 4 && h.y > 0 && h.y < lane.roofH(s, h.z) + 0.5) return T('wall', h); } const e = at((END - o.z) / d.z); if (e.y > 0 && e.y < 4.4 && Math.abs(e.x) < HALF) return T('end', e); const h = at(58 / Math.hypot(d.x, d.z)); h.y = Math.max(h.y, 13); return T('sky', h);
}
function swing(aim) {
  if (me.t >= 0 && me.s < 0.97) return; if (G.st === 'fly' || G.st === 'dead') return; me.t = 0; me.tc = 0.1; me.hit = null; me.tip.length = 0; say('whoosh', { v: 0.5, d: 0.22 }); if (G.st !== 'ball' || D.done) return;
  const err = D.t - (D.tc - LEAD), a = Math.abs(err) / (input.isTouch ? 1.3 : 1.1), q = a < 0.042 ? 'perfect' : a < 0.09 ? 'good' : a < 0.135 ? 'ok' : a < 0.18 ? 'edge' : null; if (!q) return; const at = Math.max(D.t + 0.02, D.tc); me.tc = at - D.t; me.hit = { at, q, err, aim }; me.C.set(D.C.x + BX, clamp(D.C.y, 0.16, 1.5), CZ + 0.12).divideScalar(hero.s);
}
function contact() {
  const { q, err, aim } = me.hit; me.hit = null; G.st = 'fly'; G.t = 0; D.done = true; B.t = 0; B.n = 0; B.wall = 0; B.out = B.done = B.gone = false; B.fire = G.fire; B.q = q; B.last = V3().copy(B.p);
  if (q === 'edge') { const a = R.range(-0.95, 0.95), s = R.range(5, 8.5); B.v.set(Math.sin(a) * s, R.range(7, 9.5), -Math.cos(a) * s); } else {
    const d = c3.copy(aim.p).sub(B.p), S = { perfect: 34, good: 28, ok: 19 }[q], t = d.length() / S; B.v.copy(d).divideScalar(t); B.v.y += (GR * t) / 2; const loose = { perfect: 0, good: aim.ref || G.targets.some((g) => g.t === aim) ? 0.016 : 0.045, ok: 0.14 }[q] * (0.5 + R() * 0.8); B.v.applyAxisAngle(Y, -Math.sign(err || 1) * loose); if (q === 'ok') B.v.y *= R.range(0.75, 1.15);
  }
  G.fc = foresee(); G.shot = q === 'edge' || G.fc.k === 'bounce' || G.fc.k === 'wall' ? 'watch' : G.fc.k === 'win' ? 'win' : G.fc.k === 'six' ? 'sky' : 'follow'; const p = B.p;
  if (q === 'perfect') { say('perfect'); engine.hitstop(0.07); engine.slowmo(0.2, 0.26); engine.shake(0.5); engine.flash('#fff0c0', 0.16); look.ca.value = 0.05; spark(p, 42, '#ffd070', 11); navigator.vibrate?.(45); parts.emit({ x: p.x, y: p.y, z: p.z, size: 0.4, size1: 3.2, color: lin('#ffc860', 2.6), life: 0.22, type: 0 }); } else { say('bat', { v: q === 'good' ? 1 : 0.6 }); engine.hitstop(q === 'good' ? 0.035 : 0.01); engine.shake(q === 'good' ? 0.3 : 0.12); spark(p, q === 'good' ? 18 : 6, '#ffd8a0', 6); }
  if (live()) ui.pop({ perfect: 'PERFECT', good: 'Good', ok: err < 0 ? 'Early' : 'Late', edge: 'Edged!' }[q], { at: ndc(p), cls: q === 'perfect' ? 'gold' : q === 'edge' ? 'bad' : '' });
  if (q === 'edge') { const L = foresee('bounce').p; let bd = 1e9, bk = null; for (const f of [...squad, bowler]) { const d = Math.hypot(f.pos.x - L.x, f.pos.z - L.z); if (d < bd) { bd = d; bk = f; } } bk.goal = L; }
}
/** one step of ball flight; returns what it ran into */
function flight(b, h) {
  b.v.y -= GR * h; b.p.addScaledVector(b.v, h); b.t += h; const { p, v } = b;
  if (!b.tank && a3.set(p.x - lane.tank.x, (p.y - lane.tank.y) * 0.9, p.z - lane.tank.z).length() < 1.25) { b.tank = true; return { k: 'tank' }; }
  if (b.out) { const s = Math.sign(p.x), own = Math.abs(p.x) < 12.5 && p.z > END - 1; let g = 0; if (own) g = Math.abs(p.x) > HALF ? lane.roofH(s, p.z) : 0; else { const c = city.roofNear(p.x, p.z); g = Math.abs(p.x - c.x) < c.w / 2 && Math.abs(p.z - c.z) < c.d / 2 ? c.h : 0; } return p.y < g + BR && v.y < 0 ? { k: 'land' } : null; }
  if (a3.set(p.x - lane.dishAt.x, p.y - lane.dishAt.y, p.z - lane.dishAt.z).length() < 1.15 && !b.dish) { b.dish = true; return { k: 'dish' }; }
  if (p.z < END + BR) { if (p.y < 4.34 && Math.abs(p.x) < HALF + 0.2) { p.z = END + BR; v.z *= -0.42; v.x *= 0.7; v.y *= 0.7; return { k: 'end' }; } for (const q of pots) if (!q.broken && Math.abs(p.x - q.x) < 0.44 && p.y < q.y + 0.95 && p.z > END - 0.9) return { k: 'pot', q }; if (p.z < END - 0.9) { b.out = true; return { k: 'six' }; } return null; }
  if (Math.abs(p.x) > HALF - BR && p.z < 9) { const s = Math.sign(p.x); const h = lane.roofH(s, p.z); if (Math.abs(p.x) > HALF + 0.4 || p.y > h + 0.9) { if (Math.abs(p.x) < 6.7 && p.y > h + BR) return null; b.out = true; return { k: 'six' }; } else { p.x = s * (HALF - BR); if (v.length() > 8) for (const w of wins) if (w.side === s && !w.broken && Math.abs(p.z - w.z) < w.w / 2 + 0.16 && Math.abs(p.y - w.y) < w.h / 2 + 0.16) return { k: 'win', w }; v.x *= -0.5; v.z *= 0.8; return { k: 'wall' }; } }
  if (p.y < BR) { p.y = BR; v.y *= -0.52; v.x *= 0.82; v.z *= 0.82; return { k: 'bounce' }; } return null;
}
function foresee(want) { const b = { p: V3().copy(B.p), v: V3().copy(B.v), t: 0 }; for (let i = 0; i < 700; i++) { const e = flight(b, 1 / 120); if (e && (!want || e.k === want || e.k === 'bounce')) return { ...e, p: b.p, t: b.t }; } return { k: 'none', p: b.p, t: b.t }; }

/* ----------------------------------------------------------------- scoring */
const SIX = [['CHHAKKA!', 'That ball is not coming back'], ['OUT OF THE GULLY!', 'Someone ask the neighbours'], ['GAYI BALL!', 'Next lane, next life'], ['CHHAT PAAR!', 'Clean over the rooftops']], WIN = [['SORRY AUNTY!', 'Act natural'], ['KAANCH TOOTA!', 'There goes the pocket money'], ['BHAAGO!', 'She has seen your shirt'], ['WINDOW GONE!', 'It was open. Technically.']], pickC = (l, i) => l[i % l.length];
function checkPB() { const b = ui.best || 0; if (G.pb || b <= 0 || G.runs <= b) return; G.pb = true; ui.pop('NEW PERSONAL BEST', { cls: 'gold', sub: `Past your ${fmt(b)}` }); engine.flash('#ffd060', 0.09); engine.shake(0.18); G.cheer = 1; G.cheerHold = Math.max(G.cheerHold, 1.3); say('cheer', { v: 0.7 }); confetti(a3.set(0, 6.4, -14), 26, 7); }
function award(n, label, p, gold) {
  B.done = true; const k = G.fire ? 2 : 1, tot = (n + (gold ? 10 : 0)) * k; if (n >= 4) { G.streak++; G.cheer = 1; } else { G.streak = 0; if (G.fire) G.fire = false; } if (!live()) return; G.runs += tot; checkPB(); G.balls.push([label, gold ? 'g' : n >= 4 ? 'b' : '']); ui.bump('score'); if (tot) { const q = ndc(p); if (n >= 4) q[1] = Math.max(q[1], 0.52); ui.pop(`+${tot}`, { at: q, cls: n >= 4 ? 'gold' : '' }); }
  if (G.streak === 3 && !G.fire) { G.fire = true; engine.after(0.9, () => { call('ON FIRE!', { cls: 'gold', sub: 'Every run counts double' }); say('dholroll', { n: 8 }); }); }
}
function rest(secs) { G.st = 'dead'; G.t = 0; G.wait = secs; }
function goldAt(k, ref) { for (const g of G.targets) if (!g.done && g.t.k === k && (!ref || g.t.ref === ref)) { g.done = true; G.gold++; confetti(g.t.p, 46); engine.after(0.25, () => say('loot')); return true; } return false; }
function smashWin(w) {
  w.broken = true; G.broke++; G.cheerHold = 1.3; lane.panes(); const g = goldAt('win', w), [t, s] = pickC(WIN, G.broke); B.gone = true; ball.on = false; award(5, '5', w, g); say('glass'); engine.after(0.12, () => say('cheer', { v: 0.6 })); call(g ? 'NISHANA!' : t, { cls: 'gold', sub: g ? 'Bang on target, +10' : s }); engine.slowmo(0.13, 0.62); engine.shake(0.4); engine.flash('#e8f6ff', 0.14); look.ca.value = 0.05; navigator.vibrate?.([30, 30, 60]);
  parts.burst(130, () => ({ x: w.x - w.side * 0.08, y: w.y + (Math.random() - 0.5) * w.h, z: w.z + (Math.random() - 0.5) * w.w, vx: -w.side * (0.8 + Math.random() * 5.5), vy: (Math.random() - 0.35) * 5, vz: (Math.random() - 0.6) * 4.5, size: 0.05 + Math.random() * 0.17, color: lin(Math.random() < 0.3 ? '#ffffff' : '#a8d8f0', 0.8 + Math.random() * 1.3), alpha: 0.9, life: 1.3 + Math.random() * 0.8, type: 4, spin: (Math.random() - 0.5) * 16, grav: 10, floor: 0.05 })); spark(w, 26, '#e8f8ff', 7, 0.5); engine.after(0.16, () => parts.burst(60, () => ({ x: w.x + (Math.random() - 0.5) * w.w, y: w.y + (Math.random() - 0.5) * w.h, z: w.z + (Math.random() - 0.5) * w.w, vx: -w.side * (0.3 + Math.random() * 3.2), vy: (Math.random() - 0.15) * 2.4, vz: (Math.random() - 0.5) * 2.4, size: 0.03 + Math.random() * 0.04, stretch: 0.07, color: lin(Math.random() < 0.5 ? '#ffffff' : '#cdeaff', 3.4), life: 1.6 + Math.random() * 1.2, type: 3, drag: 1.1, grav: 1.9 }))); parts.burst(10, () => ({ x: w.x + (Math.random() - 0.5) * w.w * 0.8, y: w.y + (Math.random() - 0.5) * w.h, z: w.z, size: 0.16 + Math.random() * 0.3, size1: 0.02, color: lin('#dff2ff', 2.2), life: 0.5 + Math.random() * 0.3, type: 0 }));
  aunty.pos.set(w.side * (HALF - 0.22), w.y - w.h / 2 - 0.66, w.z); aunty.yaw = w.side < 0 ? -Math.PI / 2 : Math.PI / 2; aunty.t = 0; aunty.t0 = performance.now(); aunty.on = true; rest(1.55);
}
function wallSmash(p, v) {
  // the ball leaves the gully and slams a facade: chunks, dust, flash, shake
  const side = Math.abs(v.x) > Math.abs(v.z) * 1.2;
  let qx = p.x, qy = clamp(p.y, 1.4, 7.2), qz = p.z;
  if (side) { qx = Math.sign(v.x) * (HALF + 0.06); qz = clamp(p.z, END + 1.5, 2); }
  else { qz = END + 0.24; qx = clamp(p.x, -HALF - 1.3, HALF + 1.3); }
  const dir = side ? -Math.sign(v.x) : 1;
  parts.burst(210, () => ({ x: qx + (Math.random() - 0.5) * 1.4, y: qy + (Math.random() - 0.5) * 1.1, z: qz + (Math.random() - 0.5) * 0.5, vx: dir * (0.5 + Math.random() * 3.4) + (Math.random() - 0.5) * 2.6, vy: 0.5 + Math.random() * 4.4, vz: (side ? 0 : 1) * (0.4 + Math.random() * 3.6) + (Math.random() - 0.5) * 2.2, size: 0.16 + Math.random() * 0.42, color: lin(Math.random() < 0.22 ? '#f5e8cd' : Math.random() < 0.5 ? '#c8623a' : '#a54f2e', 0.85 + Math.random() * 0.5), life: 1.1 + Math.random() * 1.2, type: 4, spin: (Math.random() - 0.5) * 17, grav: 12, floor: 0.04 }));
  dust(qx, qy, qz, 40, '#e8d6b8', 4.2);
  parts.burst(34, () => ({ x: qx + (Math.random() - 0.5) * 1.2, y: qy + (Math.random() - 0.5) * 0.9, z: qz + (Math.random() - 0.5) * 0.5, vx: dir * (0.35 + Math.random() * 1.5) + (Math.random() - 0.5) * 1.2, vy: 0.55 + Math.random() * 1.9, vz: (Math.random() - 0.5) * 1.3, size: 0.28 + Math.random() * 0.45, size1: 1.05 + Math.random() * 0.95, color: lin(Math.random() < 0.5 ? '#cfc8c0' : '#a0988e', 0.95), alpha: 0.32, life: 1.5 + Math.random() * 1.2, type: 2, grav: -0.45 }));
  spark(a3.set(qx, qy, qz), 36, '#ffd9a0', 9, 0.62);
  say('crash'); engine.after(0.06, () => say('glass'));
  engine.shake(0.62); engine.flash('#ffdca6', 0.1); navigator.vibrate?.([24, 40, 90]);
  G.smashes = (G.smashes || 0) + 1; SMASH.p.set(qx, qy, qz); SMASH.k = 'wall'; SMASH.d = 0.62; SMASH.t = SMASH.d; G.cut = 1;
}
function six() { G.sixes++; G.cheerHold = 1.6; award(6, '6', B.p, false); const [t, s] = pickC(SIX, G.sixes); call(t, { cls: 'gold', sub: s }); say('cheer', { v: 0.85, d: 1.6 }); if (G.sixes % 2) say('dholroll', { n: 7 }); engine.slowmo(0.42, 0.55); engine.flash('#ffcf5a', 0.1); look.ca.value = 0.035; confetti(a3.set(0, 6, -14), 40, 9); spark(B.p, 30, '#ffe0a0', 10, 0.5); parts.emit({ x: B.p.x, y: B.p.y, z: B.p.z, size: 0.5, size1: 4.4, color: lin('#ffd06a', 2.4), life: 0.3, type: 0 }); wallSmash(B.p, B.v); }
function onHit(e) {
  const p = B.p, sp = B.v.length();
  if (e.k === 'bounce') { B.n++; if (sp > 2) { dust(p.x, 0.05, p.z, 5); say('bounce', { v: clamp(sp * 0.02, 0.08, 0.4) }); } } else if (e.k === 'wall') { B.wall++; dust(p.x, p.y, p.z, 9, '#fff0dc'); say('bounce', { v: 0.45 }); engine.shake(0.1); }
  else if (B.done) return; else if (e.k === 'end') { dust(p.x, p.y, p.z, 16, '#7fd8d0', 1.3); award(4, '4', p, false); call('CHAUKA!', { cls: 'gold', sub: 'Straight down the gully' }); say('cheer', { v: 0.6 }); say('pot'); engine.shake(0.25); rest(1.3); }
  else if (e.k === 'win') smashWin(e.w); else if (e.k === 'pot') { e.q.broken = true; lane.setPots(); const g = goldAt('pot', e.q); award(6, '6', p, g); G.sixes++; G.cheerHold = 1.2; call(g ? 'NISHANA!' : 'MATKA PHODA!', { cls: 'gold', sub: g ? 'Bang on target, +10' : 'And that is six as well' }); say('pot'); say('cheer', { v: 0.7 }); engine.slowmo(0.2, 0.5); engine.shake(0.3); parts.burst(60, () => ({ x: p.x, y: p.y, z: END - 0.2, vx: (Math.random() - 0.5) * 6, vy: Math.random() * 5, vz: (Math.random() - 0.2) * 6, size: 0.06 + Math.random() * 0.16, color: lin(Math.random() < 0.8 ? '#c8623a' : '#fdf3e0', 0.9), life: 1.5, type: 4, spin: (Math.random() - 0.5) * 14, grav: 10, floor: 0.05 })); B.v.multiplyScalar(0.4); rest(1.5); }
  else if (e.k === 'tank') { const g = goldAt('tank'); award(6, '6', p, g); G.sixes++; G.cheerHold = 1.2; call('TANKI PHODI!', { cls: 'gold', sub: g ? 'Bang on target, +10' : 'No bath for anyone today' }); say('metal'); say('splash', { v: 1 }); say('cheer', { v: 0.7 }); engine.slowmo(0.22, 0.6); engine.shake(0.45); G.leak = 2.4; parts.burst(120, () => ({ x: p.x, y: p.y, z: p.z, vx: 1 + Math.random() * 6, vy: Math.random() * 7, vz: (Math.random() - 0.3) * 8, size: 0.14, size1: 0.5, color: lin('#bfe6ff', 1.1), alpha: 0.6, life: 0.9 + Math.random() * 0.5, type: 2, grav: 11 })); B.v.set(B.v.x * -0.25 + 2, 4, 3); rest(1.7); }
  else if (e.k === 'dish') { const g = goldAt('dish'); award(6, '6', p, g); G.sixes++; G.cheerHold = 1.2; call('NO SIGNAL!', { cls: 'gold', sub: g ? 'Bang on target, +10' : 'Right in the middle of her serial' }); say('metal'); say('cheer', { v: 0.7 }); engine.slowmo(0.22, 0.55); engine.shake(0.4); G.spin = 26; spark(p, 50, '#8fe0ff', 9, 0.6); B.v.multiplyScalar(-0.3).setY(5); rest(1.6); }
  else if (e.k === 'six') six(); else if (e.k === 'land') landed();
}
function landed() { dust(B.p.x, B.p.y + 0.1, B.p.z, 18, '#e8c8a0', 2.4); B.gone = true; ball.on = false; say('bounce', { v: 0.3 }); if (G.st === 'fly') rest(0.75); }
function wicket(kind) {
  G.streak = 0; G.fire = false; G.mood = 'out'; G.cheer = 0.25; rest(1.9); if (!live()) return; G.w++; G.balls.push(['W', 'w']); say(kind === 'bowled' ? 'stumps' : 'cheer', { v: 0.5 }); engine.after(0.15, () => say('aww')); engine.slowmo(0.25, 0.7); engine.shake(0.6); engine.flash('#ff3a2a', 0.16); navigator.vibrate?.([80, 40, 120]); if (kind === 'bowled') { SMASH.p.set(0, 0.62, STZ + 0.06); SMASH.k = 'wicket'; SMASH.t = 0.5; G.cut = 1; dust(0, 0.12, STZ + 0.1, 22, '#d9c3a4', 2.2); parts.emit({ x: 0, y: 0.1, z: STZ + 0.1, size: 0.5, size1: 3.8, color: lin('#ff5a2a', 2.1), life: 0.34, type: 0 }); spark(a3.set(0, 0.75, STZ + 0.06), 22, '#ffd9c0', 6, 0.4); } else if (kind === 'caught') { SMASH.p.set(ball.p.x, ball.p.y, ball.p.z); SMASH.k = 'catch'; SMASH.d = 0.45; SMASH.t = 0.45; G.cut = 1; spark(a3.set(ball.p.x, ball.p.y, ball.p.z), 14, '#ffe6b0', 5, 0.35); }
  ui.pop(kind === 'bowled' ? 'CLEAN BOWLED!' : 'CAUGHT!', { cls: 'bad', sub: G.w >= 3 ? 'All out' : `${3 - G.w} wicket${G.w === 2 ? '' : 's'} left` }); if (G.w >= 3) engine.after(1.7, end);
}
function newTargets() { const pool = wins.filter((w) => seen(w) && w.z > -26 && w.z < -7 && w.up).map(winT), out = []; if (R() < 0.5) out.push(R() < 0.5 ? tankT() : dishT()); else if (R() < 0.6) { const p = pots.filter((q) => !q.broken); if (p.length) out.push(potT(R.pick(p))); } while (out.length < 2 && pool.length) { const w = pool.splice(Math.floor(R() * pool.length), 1)[0]; if (out.every((o) => o.p.distanceTo(w.p) > 5)) out.push(w); } G.targets = out.map((t) => ({ t, done: false })); }
function nextBall() {
  if (G.mode === 'over') return; if (live() && G.balls.length >= 6) { G.over++; G.balls = []; newTargets(); lane.setPots(); say('dholroll', { n: 6 }); ui.pop(`오버 ${G.over}`, { cls: 'gold', sub: G.over === 2 ? '더 빨라진다. 요커가 온다' : '더 빨라졌다. 새 골드 타겟' }); }
  G.st = 'idle'; G.t = 0; G.mood = null; G.shot = 'bat'; G.cut = 1; me.t = -1; me.s = 0; me.hit = null; ball.on = false; B.gone = false; B.done = false; me.tip.length = 0; setStumps(); squad.forEach((k, i) => { k.pos.set(SPOT[i][0], 0, SPOT[i][1]); k.goal = null; k.yaw = Math.PI; }); bowler.goal = null; aunty.on = false; G.leak = 0; trail.hide(0); trail.hide(1);
}

/* --------------------------------------------------------- playing by itself */
const script = param('plan') ? param('plan').split(',') : null; let sc = 0;
function think() {
  let k = script ? script[sc++ % script.length] : null; const e = script ? R.range(-0.012, 0.012) : R() < 0.62 ? R.range(-0.035, 0.035) : R() < 0.75 ? R.range(-0.09, 0.09) : R.range(-0.2, 0.2); const gold = G.targets.filter((g) => !g.done); if (!k) k = gold.length && R() < 0.5 ? 'gold' : R.pick(['six', 'six', 'win', 'six', 'end']); let aim;
  if (k === 'gold' && gold.length) aim = R.pick(gold).t; else if (k === 'tank') aim = tankT(); else if (k === 'dish') aim = dishT(); else if (k === 'pot') aim = potT(R.pick(pots.filter((p) => !p.broken))); else if (k === 'end') aim = T('end', V3(R.range(-2, 2), 2.6, END)); else if (k === 'win' || k === 'winl' || k === 'winr') { const l = wins.filter((w) => seen(w) && w.z > -21 && w.z < -8 && w.up && (k === 'win' || w.side === (k === 'winl' ? -1 : 1))); aim = l.length ? winT(R.pick(l)) : null; } if (!aim) aim = T('sky', V3(R.range(-22, 22), R.range(17, 26), -56)); if (k === 'miss') return null; return { aim, at: D.tc - LEAD + e };
}

/* --------------------------------------------------------------- animation */
const HP = (hip, body, head, lf, rf, fy) => [...hip, ...body, ...head, 0, 0, 0, 0, 0, 0, ...lf, ...rf, fy];
const SWING = [[0, HP([0, 0.69, 0.04], [-0.36, -0.27, 0], [-0.05, 0.02], [-0.03, 0, -0.27], [0.03, 0, 0.27], -1)], [0.2, HP([0, 0.71, 0.09], [-0.8, -0.2, 0], [-0.05, 0.02], [-0.03, 0.05, -0.24], [0.03, 0, 0.28], -1.1)], [0.5, HP([0.04, 0.65, -0.1], [-0.22, -0.34, 0], [0, -0.12], [0.02, 0, -0.5], [0.05, 0, 0.28], -0.9)], [0.72, HP([0.01, 0.74, -0.17], [0.2, -0.05, 0.04], [0, 0.14], [0.02, 0, -0.5], [0.07, 0.05, 0.2], -0.6)], [1, HP([0, 0.76, -0.16], [0.42, 0.03, 0.05], [0, 0.32], [0.02, 0, -0.5], [0.09, 0.08, 0.14], -0.4)]];
const GRIP = [[0, V3(0.26, 1.26, 0.04), V3(0.09, 0.74, -0.66)], [0.2, V3(0.14, 1.2, 0.27), V3(0.02, 0.9, 0.43)], [0.36, V3(0.25, 1.02, 0.08), V3(0.22, -0.15, 0.96)], [0.5, V3(), V3()], [0.62, V3(0.2, 1.17, -0.42), V3(0.1, 0.3, -0.95)], [0.78, V3(-0.02, 1.42, -0.34), V3(-0.35, 0.9, -0.2)], [1, V3(-0.19, 1.43, -0.12), V3(-0.45, 0.05, 0.89)]];
const seg = (K, s) => { let i = 0; while (i < K.length - 2 && s > K[i + 1][0]) i++; return [K[i], K[i + 1], smooth(0, 1, clamp((s - K[i][0]) / (K[i + 1][0] - K[i][0]))) * 0.5 + clamp((s - K[i][0]) / (K[i + 1][0] - K[i][0])) * 0.5]; };
function batter(dt) {
  if (me.t >= 0) { me.t += dt; if (me.t < me.tc) me.s = 0.13 + 0.37 * Math.pow(me.t / me.tc, 1.5); else { const u = clamp((me.t - me.tc) / 0.36); me.s = 0.5 + 0.5 * (1 - Math.pow(1 - u, 2.3)); if (me.t > me.tc + 0.75 && G.st !== 'fly' && G.st !== 'dead') { me.t = -1; me.s = 0; } } } else { const left = G.st === 'ball' ? D.tc - D.t : 9; me.s = damp(me.s, 0.15 * smooth(0.55, 0.1, left), 14, dt); }
  const want = G.st === 'ball' || G.st === 'fly' ? D.C.x - BX : -BX; if (G.st !== 'fly') me.x = damp(me.x, want, 7, dt); hero.pos.set(me.x, 0, -0.12);
  // the bat's sweet spot has to be exactly where the ball is
  const c = GRIP[3], hi = smooth(0.85, 1.4, me.C.y); c[2].set(lerp(0.24, 0.86, hi), lerp(-0.94, -0.34, hi), lerp(-0.22, -0.38, hi)).normalize(); c[1].copy(me.C).addScaledVector(c[2], -0.5); const [g0, g1, gu] = seg(GRIP, me.s); me.grip.lerpVectors(g0[1], g1[1], gu); me.toe.lerpVectors(g0[2], g1[2], gu).normalize();
  let [p0, p1, pu] = seg(SWING, me.s), pose = mixPose(p0[1], p1[1], pu); const t = engine.time; pose[1] += Math.sin(t * 2.6) * 0.008; if (G.st === 'idle' || G.st === 'run') { me.grip.y += Math.max(0, Math.sin(t * 7)) * 0.05 * (me.t < 0 ? 1 : 0); }
  if (G.mood === 'out') { pose = [...HEAD_IN_HANDS]; me.grip.set(0.3, 0.62, -0.1); me.toe.set(0.15, -0.98, -0.1).normalize(); } const out = G.mood === 'out'; hero.pose = out ? hero.pose : pose; if (out) { hero.ease(pose, 9, dt); hero.pose[11] = 0.3; hero.pose[12] = 0.62; hero.pose[13] = -0.1; } else { const h = hero.pose; h[8] = me.grip.x; h[9] = me.grip.y; h[10] = me.grip.z; a3.copy(me.grip).addScaledVector(me.toe, 0.105); h[11] = a3.x; h[12] = a3.y; h[13] = a3.z; if (G.st === 'fly' || G.st === 'dead') { a3.copy(B.p).sub(hero.pos); h[6] = damp(me.hy || 0, clamp(Math.atan2(-a3.x, -a3.z), -1, 1), 6, dt); me.hy = h[6]; } else me.hy = 0; }
  if (hero.glb) {
    hero.M.compose(hero.pos, hq.set(0, 0, 0, 1), hS.setScalar(hero.s));
    hero.glb.position.copy(hero.pos); hero.glb.rotation.y = Math.PI;
    hero.mixer?.update(dt);
    const B = hero.bones || {};
    const swing = me.t >= 0 ? Math.sin(Math.PI * clamp(me.s * 1.1)) : 0;
    const ready = G.mood === 'out' ? 0 : 1;
    // batting stance solved against the GRIP curve: both hands sit on the handle
    if (B.RightArm) B.RightArm.quaternion.slerp(HQ.ra, ready);
    if (B.RightForeArm) B.RightForeArm.quaternion.slerp(HQ.rf, ready);
    if (B.LeftArm) B.LeftArm.quaternion.slerp(HQ.la, ready);
    if (B.LeftForeArm) B.LeftForeArm.quaternion.slerp(HQ.lf, ready);
    if (swing > 0) {
      if (B.RightArm) { B.RightArm.rotateX(-1.15 * swing); B.RightArm.rotateZ(-0.45 * swing); }
      if (B.LeftArm) { B.LeftArm.rotateX(-1.0 * swing); }
      if (B.Spine2) { B.Spine2.rotateY(-0.42 * swing); }
      if (B.Spine1) { B.Spine1.rotateY(-0.2 * swing); }
    }
    hero.glb.updateMatrixWorld(true);
  }
  hero.draw(crew); const ph = Math.atan2(-me.toe.z, -me.toe.y), f = b3.set(0, Math.sin(ph), -Math.cos(ph)), yv = c3.copy(me.toe).negate(), zv = f.negate().addScaledVector(yv, -f.dot(yv)).normalize(), xv = V3().crossVectors(yv, zv); m4.makeBasis(xv, yv, zv).setPosition(me.grip); bat.matrix.multiplyMatrices(hero.M, m4); jersey.matrix.multiplyMatrices(hero.torso, jOff);
  // a ribbon of light behind the blade
  if (me.t >= 0 && me.s < 0.95 && dt > 0) { me.tip.unshift(V3(0, -0.52, 0).applyMatrix4(bat.matrix)); if (me.tip.length > 16) me.tip.pop(); } else if (me.tip.length) me.tip.pop(); if (me.tip.length > 2) trail.set(1, me.tip, (u) => 0.2 * (1 - u), G.fire ? FIRE : WHITE, (u) => 0.5 * (1 - u) * (1 - u)); else trail.hide(1);
}
const WHITE = lin('#fff2c8', 1.1), FIRE = lin('#ff6a1a', 2.6), COMET = lin('#ffd23a', 1.5); const TAILC = lin('#ff4d1f', 1.1), TRC = new THREE.Color();
const jog = (ph, k = 1, lean = -0.26) => { const a = Math.sin(ph), c = Math.cos(ph); return [0, 0.73 + Math.abs(a) * 0.05, 0, a * 0.2, lean * k, 0, 0, 0.08, -0.26, 0.86 + Math.max(0, -a) * 0.14, 0.02 + a * 0.28, 0.26, 0.86 + Math.max(0, a) * 0.14, 0.02 - a * 0.28, -0.1, Math.max(0, c) * 0.26 * k, -a * 0.42 * k, 0.1, Math.max(0, -c) * 0.26 * k, a * 0.42 * k, 0]; };
const armAt = (deg) => { const b = (deg * Math.PI) / 180; return [0.27, 1.1 + 0.53 * Math.cos(b), -0.06 - 0.53 * Math.sin(b)]; };
function bowl(dt) {
  const k = bowler; k.yaw = Math.PI; let p;
  if (G.st === 'idle') { k.pos.set(0.35, 0, -24.6); p = [...READY]; p[4] = -0.3; p[1] = 0.68; p[11] = 0.12; p[12] = 0.95; p[13] = -0.3; p[8] = -0.02; p[9] = 0.95; p[10] = -0.3; k.ease(p, 12, dt); }
  else if (G.st === 'run') { const u = clamp(G.t / RUN); k.pos.set(lerp(0.35, 0.3, u), 0, lerp(-24.6, -17.3, u)); p = jog(G.t * 17, 1, -0.2); const st = Math.floor((G.t * 17) / Math.PI); if (st !== G.step) { G.step = st; say('runup'); dust(k.pos.x, 0.05, k.pos.z, 2); } const w = smooth(0.72, 1, u); if (w > 0) { const [ax, ay, az] = armAt(lerp(-205, 12, clamp((u - 0.72) / 0.28))); p[11] = lerp(p[11], ax, w > 0.02 ? 1 : w); p[12] = ay; p[13] = az; p[8] = -0.2; p[9] = lerp(1.6, 0.9, w); p[10] = -0.42; p[4] = lerp(-0.1, -0.22, w); p[3] = lerp(0.55, -0.12, w); p[14] = -0.08; p[15] = 0.22 * (1 - w); p[16] = -0.5; p[17] = 0.12; p[18] = 0.04; p[19] = 0.3; k.pose = p; k.pos.y = 0.1 * Math.sin(w * Math.PI); } else k.ease(p, 30, dt); }
  else { if (G.st === 'ball') { const u = clamp(G.t / 0.32); p = [...READY]; const [ax, ay, az] = armAt(lerp(12, 150, u)); p[11] = lerp(ax, -0.1, u * 0.6); p[12] = ay; p[13] = az; p[4] = lerp(-0.25, -0.7, Math.sin(u * Math.PI)) * (1 - u * 0.4); p[14] = -0.08; p[16] = -0.42 * (1 - u); p[19] = 0.3 * (1 - u); k.pose = p; k.pos.z = lerp(-17.3, -16.4, u); k.pos.y = 0; } else chase(k, dt); }
  // the right hand, in world space, is where the ball leaves from
  k.hand.set(k.pose[11], k.pose[12], k.pose[13]).multiplyScalar(k.s).applyAxisAngle(Y, k.yaw).add(k.pos); k.draw(crew); if (G.st === 'idle' || G.st === 'run') { ball.p.copy(k.hand); ball.on = true; }
}
/** fielders chase, watch, celebrate or despair */
function chase(k, dt) {
  const b = ball.p; let p; if (k.goal && G.st === 'fly') { const dx = k.goal.x - k.pos.x, dz = k.goal.z - k.pos.z, d = Math.hypot(dx, dz); if (d > 0.18) { const s = Math.min(d, 5.4 * dt); k.pos.x += (dx / d) * s; k.pos.z += (dz / d) * s; k.yaw = Math.atan2(-dx, -dz); k.ph = (k.ph || 0) + dt * 16; k.ease(jog(k.ph), 25, dt); return; } p = CATCHING; }
  const near = Math.hypot(b.x - k.pos.x, b.z - k.pos.z); if (G.st === 'fly' || G.st === 'dead') { const w = Math.atan2(-(b.x - k.pos.x), -(b.z - k.pos.z)); let dy = w - k.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); if (ball.on && near > 1) k.yaw += dy * (1 - Math.exp(-6 * dt)); }
  if (!p) p = G.mood === 'out' ? HANDS_UP : G.st === 'dead' && B.done && G.cheer > 0.1 ? HEAD_IN_HANDS : G.st === 'fly' ? [...IDLE].map((v, i) => (i === 7 ? clamp((b.y - 1.4) / Math.max(near, 2), -0.1, 0.9) : v)) : READY; k.ease(p, 10, dt); if (G.mood === 'out') { k.pos.y = Math.abs(Math.sin(engine.time * 9 + k.s * 40)) * 0.32; } else k.pos.y = 0;
}
function bonesOf(g) { const m = {}; g.traverse((o) => { if (o.isBone) m[o.name] = o; }); return m; }
function fielders(dt, rdt = dt) {
  squad.forEach((k, i) => { chase(k, dt); if (G.st !== 'fly' && G.st !== 'dead') k.pose[1] += Math.sin(engine.time * 3 + i * 2) * 0.006; k.draw(crew); if (k.glb && k.celeb > 0) { k.celeb = Math.max(0, k.celeb - dt); const w = Math.min(1, k.celeb / 0.3) * Math.min(1, (1.25 - k.celeb) / 0.1); k.glb.position.y += Math.abs(Math.sin(engine.time * 11 + i)) * 0.16 * w; } }); sitters.forEach((k, i) => { const p = G.cheer > 0.3 ? SIT.map((v, j) => (j === 9 || j === 12 ? 1.5 : v)) : SIT; k.ease(p, 9, dt); k.pose[6] = Math.sin(engine.time * 0.7 + i * 2) * 0.4 + 0.5; k.draw(crew); if (k.glb && k.bones) { k.ch = damp(k.ch, G.cheer > 0.3 ? 1 : 0, 7, dt); const up = -0.15 - k.ch * 2.15 + Math.sin(engine.time * 9 + i) * 0.12 * k.ch; if (k.bones.LeftArm) k.bones.LeftArm.rotation.x = up; if (k.bones.RightArm) k.bones.RightArm.rotation.x = up; if (k.bones.LeftArm) k.bones.LeftArm.rotation.z = 0.1 + k.ch * 0.35; if (k.bones.RightArm) k.bones.RightArm.rotation.z = -0.1 - k.ch * 0.35; if (k.bones.Head) k.bones.Head.rotation.y = Math.sin(engine.time * 0.5 + i * 2) * 0.35; const st = 1 - k.ch; for (const n of ['LeftUpLeg', 'RightUpLeg']) if (k.bones[n]) k.bones[n].rotation.x = -Math.PI / 2 * st; for (const n of ['LeftLeg', 'RightLeg']) if (k.bones[n]) k.bones[n].rotation.x = Math.PI / 2 * st; for (const n of ['LeftFoot', 'RightFoot']) if (k.bones[n]) k.bones[n].rotation.x = 0.06 * st; k.glb.position.y = k.y0 + k.ch * 0.42 * (k.s || 1) + Math.abs(Math.sin(engine.time * 6.5 + i * 1.7)) * 0.14 * k.ch; } });
  if (aunty.on) { aunty.t = (performance.now() - (aunty.t0 ?? performance.now())) / 1000; const u = smooth(0, 0.12, aunty.t); if (aunty.glb) { aunty.glb.visible = u > 0; aunty.glb.position.set(aunty.pos.x, aunty.pos.y + aunty.y0, aunty.pos.z); aunty.glb.rotation.y = aunty.yaw; aunty.mixer?.update(rdt * u); } if (u > 0) { const w = Math.sin(engine.time * 13); aunty.pose = [0, 0.77, 0.1 - 0.3 * u, 0.1 * w, -0.5 * u, 0, 0.1 * w, -0.2, -0.3, 0.98, -0.42, 0.26, 1.5 + w * 0.12, -0.55 - w * 0.1, -0.1, 0, 0.3, 0.1, 0, 0.3, 0]; aunty.pos.y += 0; aunty.draw(crew); } }
}

/* --------------------------------------------------------------- the rally */
function play(dt, rdt) {
  G.t += dt;
  if (G.st === 'idle') { if (G.t > 0.5) { G.st = 'run'; G.t = 0; G.step = 0; } } else if (G.st === 'run') { if (G.t >= RUN) release(); }
  else if (G.st === 'ball') { D.t += dt; path(D.t, ball.p); if (!D.b && D.t >= D.t1) { D.b = true; dust(D.P1.x, 0.04, D.P1.z, 8); say('bounce', { v: 0.45 }); } if (G.plan && D.t >= G.plan.at) { swing(G.plan.aim); G.plan = null; }
    if (me.hit && D.t >= me.hit.at) contact(); else if (!D.done && ball.p.z > STZ - 0.05) { D.done = true; const p = ball.p; if (Math.abs(p.x) < 0.2 && p.y < 0.86) { sticks.forEach((s, i) => { s.fly = true; s.v.set((s.home.x - p.x) * 7 + R.range(-1.6, 1.6), R.range(2.6, 5.5) + (s.g ? 2 : 0), R.range(1.2, 4)); s.w.set(R.range(4, 13), R.range(-5, 5), R.range(-8, 8)); }); spark(p, 24, '#ffd8a0', 6); dust(p.x, 0.1, p.z, 12); wicket('bowled'); } else { G.balls.length < 6 && live() && G.balls.push(['•', '']); G.streak = 0; G.fire = false; call(me.t >= 0 ? 'BEATEN!' : 'Well left', { cls: 'sm' }); rest(0.6); } }
  } else if (G.st === 'fly' || G.st === 'dead') {
    if (ball.on && !B.gone && D.done && B.v.lengthSq() > 0 && (G.st === 'fly' || B.done)) { const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; for (let i = 0; i < n && !B.gone; i++) { const e = flight(B, h); if (e) onHit(e); if (G.st === 'fly' && !B.done && !B.wall && !B.n && B.t > 0.12) caught(); } } else if (G.st === 'dead' && ball.on && !B.gone && !B.done) { D.t += dt; if (G.mood !== 'out') path(D.t, ball.p); if (ball.p.z > 7) ball.on = false; }
    if (G.st === 'fly' && !B.done && (B.t > 2.7 || (B.n > 1 && B.v.length() < 5) || B.n > 5)) { const far = -B.p.z, n = far > 25 ? 3 : far > 13 ? 2 : far > 4 ? 1 : 0; award(n, n ? String(n) : '•', B.p, false); if (n) call(`${n} run${n > 1 ? 's' : ''}`, { cls: 'sm' }); rest(0.6); } if (G.st === 'fly' && B.out && B.t > 3.6) landed();
    if (G.st === 'dead') { G.wait -= rdt; if (G.wait <= 0 && G.mode !== 'over' && G.w < 3) nextBall(); }
  }
  for (const s of sticks) if (s.fly) { s.v.y -= 10 * dt; s.m.position.addScaledVector(s.v, dt); s.m.rotation.x += s.w.x * dt; s.m.rotation.y += s.w.y * dt; s.m.rotation.z += s.w.z * dt; if (s.m.position.y < 0.05) { s.m.position.y = 0.05; s.v.y *= -0.35; s.v.x *= 0.6; s.v.z *= 0.6; s.w.multiplyScalar(0.45); } }
}
function caught() { for (const k of [...squad, bowler]) { const d = Math.hypot(B.p.x - k.pos.x, B.p.z - k.pos.z); if (d < 0.72 && B.p.y > 0.25 && B.p.y < 2.05) { if (k.tried === B.last) continue; k.tried = B.last; const easy = B.v.length() < 14; if (R() < (easy ? 0.88 : 0.42)) { B.v.set(0, 0, 0); B.done = true; B.gone = true; ball.p.set(k.pos.x, 1.6, k.pos.z - 0.1); k.goal = null; k.celeb = 1.25; dust(k.pos.x, 0.06, k.pos.z, 20, '#ffd27a', 2.4); parts.emit({ x: k.pos.x, y: 0.08, z: k.pos.z, size: 0.35, size1: 3.1, color: lin('#ffcf5a', 1.9), life: 0.42, type: 0 }); wicket('caught'); return; } call('DROPPED!', { cls: 'sm', sub: 'Butter fingers' }); B.v.multiplyScalar(0.35).setY(2); B.v.x += R.range(-2, 2); say('bounce', { v: 0.4 }); return; } } }

/* ------------------------------------------------------------- game on, over */
function begin() {
  Object.assign(G, { mode: 'play', runs: 0, w: 0, balls: [], over: Number(param('over', 1)), faced: 0, streak: 0, fire: false, sixes: 0, broke: 0, gold: 0, cheer: 0, cheerHold: 0, pb: false, hint: 0, leak: 0 }); sc = 0; if (param('fire')) { G.fire = true; G.streak = 3; } wins.forEach((w) => { w.broken = false; }); pots.forEach((p) => { p.broken = false; }); lane.panes(); lane.setPots(); parts.clear(); newTargets(); audio.music(true, 1);
  ui.setHud(`<div class="score"><span data-k="score">0</span><small>/<span data-k="w">0</span></small></div><div class="rank" data-k="rank">루키</div><div class="lbl">오버 <b data-k="over">1</b></div><div class="balls" data-k="balls"></div><div class="streak"><i data-k="sbar"></i></div><div class="combo" data-k="fire"></div><div class="foot"><span class="lbl" data-k="gold"></span><span class="lbl" data-k="sp"></span></div>`); nextBall(); G.t = -0.7; ui.pop('시작!', { cls: 'gold', sub: '골드 링은 +10점' }); say('cheer', { v: 0.4 });
}
function end() { if (!live()) return; G.mode = 'over'; audio.music(true, 0); audio.play('dholroll', { n: 8 }); const o = G.over - 1 + (G.balls.length >= 6 ? 1 : 0), b = G.balls.length % 6; ui.over({ kicker: '아웃', head: G.runs >= 200 ? '골목의 전설' : G.runs >= 100 ? '센추리!' : G.runs >= 50 ? '동네 영웅' : G.runs >= 20 ? '제법인데?' : '한 오버 더', score: G.runs, unit: 'runs', lines: [['식스', G.sixes], ['깨진 창문', G.broke], ['골드 타겟', G.gold], ['상대한 오버', `${o}.${b}`]], share: `I smashed ${fmt(G.runs)} runs, ${G.sixes} sixes and ${G.broke} windows in GULLY SIX, a 3D street-cricket game by Parikshit Khanna.` }); }
const RANKS = [[0, '루키'], [20, '골목 고수'], [50, '동네 영웅'], [100, '센추리 클럽'], [200, '골목의 전설']];
let shown = ''; function hud() { ui.set('score', fmt(G.runs)); ui.cls('score', 'pb', !!G.pb); ui.set('w', String(G.w)); ui.set('over', String(G.over)); ui.set('fire', G.fire ? '더블 런' : G.streak === 2 ? '한 번만 더 맞히면 더블' : ''); let rk = RANKS[0][1]; for (const [n, t] of RANKS) if (G.runs >= n) rk = t; ui.set('rank', rk); ui.css('sbar', '--v', String(Math.max(0, Math.min(1, G.streak / 3)))); ui.css('sbar', 'width', `${Math.max(0, Math.min(1, G.streak / 3)) * 100}%`); document.documentElement.classList.toggle('hot', !!G.fire); const s = G.balls.map((b) => b.join('')).join() + G.over; if (s !== shown || !ui.hud.querySelector('.balls').children.length) { shown = s; ui.hud.querySelector('.balls').innerHTML = Array.from({ length: 6 }, (_, i) => `<i class="${G.balls[i]?.[1] || ''}">${G.balls[i]?.[0] || ''}</i>`).join(''); } const n = G.targets.filter((g) => !g.done).length; ui.set('gold', n ? `남은 골드 타겟: ${n}` : '골드 타겟 모두 명중'); }

/* ------------------------------------------------------------------ camera */
function cameras(dt, rdt) {
  const por = engine.portrait, snap = G.cut > 0; let fov = por ? 64 : 52, kp = 5, kl = 7; const w = B.p;
  if (G.mode === 'over') { const t = engine.real * 0.1; a3.set(Math.sin(t) * 1.6, 2.2, 4.6); b3.set(-0.2, 1, -4); }
  else if (G.shot === 'bat') { const u = G.st === 'ball' ? clamp(D.t / D.tc) : 0; a3.set(por ? 0.42 : 0.72, (por ? 2.55 : 2.12) - u * 0.12, (por ? 5.5 : 4.5) - u * 0.4); b3.set(por ? -0.05 : 0.05, 1.95, -14); fov -= u * 1.5; }
  else if (G.shot === 'win' && G.fc.k === 'win') { const e = G.fc.w, u = clamp(B.t / Math.max(G.fc.t, 0.05)), v = smooth(0.08, 1, u); a3.set(lerp(por ? 0.42 : 0.72, -e.side * (por ? 2.1 : 1.6), v), lerp(2.1, e.y + 0.1, v), lerp(por ? 5.1 : 4.1, e.z + (por ? 4.9 : 4.2), v)); b3.copy(w).lerp(c3.set(e.x, e.y - 0.05, e.z - 0.3), B.gone ? 1 : u * u); kp = B.gone ? 5 : 15; kl = 16; fov = por ? 66 : 52; }
  else if (G.shot === 'sky') { const v = c3.set(B.v.x, 0, B.v.z).normalize(), hi = smooth(3, 13, G.cam.y); a3.copy(w).addScaledVector(v, -(por ? 9.5 : 8)); a3.y = Math.max(a3.y + 2.6, 2.2 + Math.min(B.t, 1.4) * 9); if (G.cam.y < 9.5 && G.cam.z > END) a3.x = clamp(a3.x, -2.2, 2.2); b3.copy(w).addScaledVector(v, 5 + hi * 9); b3.y -= hi * 3.2; kp = 2.5; kl = 9; fov = por ? 70 : 56; if (B.gone) { a3.copy(G.cam); b3.copy(G.look); } }
  else if (G.shot === 'follow') { const e = G.fc.p, q = a3.set(clamp(e.x * 0.35, -1.5, 1.5), Math.max(e.y * 0.8 + 0.5, 2), Math.min(e.z + (por ? 11 : 9), 2)); b3.copy(w).lerp(e, G.st === 'dead' ? 1 : 0.5); if (e.y > 7) q.y = e.y + 1.3; kp = 3.6; kl = 8; }
  else { a3.set(por ? 0.42 : 0.72, por ? 2.75 : 2.35, por ? 5.3 : 4.3); b3.set(w.x * 0.35, clamp(w.y * 0.5 + 0.8, 1, 4), Math.min(w.z, -6)); }
  if (G.mode === 'title') { const t = engine.time; if (por) { a3.set(0.75 + Math.sin(t * 0.3) * 0.2, 1.75, 4.5); b3.set(-0.1, 0.35, -3); fov = 62; } else { a3.set(-2.35 + Math.sin(t * 0.27) * 0.16, 1.42 + Math.sin(t * 0.21) * 0.08, 3.1); b3.set(-1.05, 1.62, -8); fov = 46; } kp = kl = 3; }
  if (SMASH.t > 0) { SMASH.t -= rdt; const q = SMASH.p, u = SMASH.t / SMASH.d, j = Math.sin(engine.time * 26) * 0.16 * u; if (SMASH.k === 'catch') { a3.set(-q.x, 0, STZ - q.z).normalize().multiplyScalar(4.7).add(q); a3.y = q.y + 1.55; b3.set(q.x, q.y - 0.02, q.z); kp = 20; kl = 20; fov = 38 + u * 4; } else if (SMASH.k === 'wicket') { a3.set(q.x + 2.85 - u * 0.3, q.y + 0.62 + j * 0.4, q.z + 4.3); b3.set(q.x, q.y + 0.34, q.z); kp = 24; kl = 24; fov = 38; } else { a3.set(clamp(q.x * 0.26 + j, -1.8, 1.8), clamp(q.y + 2.3 + j * 0.5, 2.6, 7.4), Math.min(q.z + 10.2 - u * 1.4, 2.4)); b3.set(q.x * 0.9, q.y + 1.15, q.z); kp = 26; kl = 26; fov = 44 + u * 2; } }
  if (snap) { G.cut = 0; G.cam.copy(a3); G.look.copy(b3); engine.lens(fov); if (G.mode === 'play' && !G.fresh) { look.fade.value = Math.max(look.fade.value, 0.75); } } const k = 1 - Math.exp(-kp * rdt), l = 1 - Math.exp(-kl * rdt); G.cam.lerp(a3, k); G.look.lerp(b3, l); camera.position.copy(G.cam); camera.up.set(0, 1, 0); camera.lookAt(G.look); engine.lens(damp(camera.fov, fov, 5, rdt));
}

/* -------------------------------------------------------------------- loop */
const ui = new UI({ slug: 'gully', title: 'GULLY <br>SIX', hindi: 'गली सिक्स', tag: '골목 하나, 테이프 볼 하나. 사정거리 안의 모든 창문이 타깃. 타이밍을 맞추고, 원하는 곳을 노리고, 아줌마가 나오면 모른 척.', keys: [['마우스', '조준'], ['클릭', '스윙'], ['방향키', '조준'], ['스페이스', '스윙']], touch: '링이 닫히는 순간, 노린 지점을 탭하세요.', engine, audio, onStart: begin });
const hands = (nx, ny) => { if (!live() || AUTO) return; if (G.st === 'dead') { if (G.t > 0.4 && G.w < 3) G.wait = 0; return; } swing(aimAt(nx, ny)); };
input.on('down', (p) => { kaim.on = false; hands(p.x, p.y); }).on('key', (k) => { if (k === 'Space') { const m = kaim.on || !input.mouse.seen ? kaim : input.mouse; hands(m.x, m.y); } if (/^(Arrow|Key[WASD]$)/.test(k)) kaim.on = true; });
const F = new THREE.Vector3(), hist = [];
function overlays(rdt) {
  const show = G.st === 'ball' && !D.done && !me.hit && me.t < 0 && G.mode !== 'title', left = D.tc - LEAD - D.t; ring.visible = show; if (show) { ring.position.copy(D.C); ring.quaternion.copy(camera.quaternion); ring.scale.setScalar(engine.portrait ? 1.3 : 1.12); const u = ring.material.uniforms; u.r.value = 0.2 + Math.max(0, left) * 1.15; u.k.value = Math.abs(left) < 0.05 ? 1 : 0; u.q.value = smooth(0.55, 0.0, Math.max(0, left)); u.a.value = smooth(0, 0.12, D.t) * (left < -0.08 ? 0.2 : 1); }
  const k = input.keys, ax = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0), ay = (k.has('ArrowUp') || k.has('KeyW') ? 1 : 0) - (k.has('ArrowDown') || k.has('KeyS') ? 1 : 0); kaim.x = clamp(kaim.x + ax * rdt * 1.3, -0.95, 0.95); kaim.y = clamp(kaim.y + ay * rdt * 1.3, 0, 0.92); if (input.mouse.seen && kaim.on && !ax && !ay && G.mx !== input.mouse.x) kaim.on = false; G.mx = input.mouse.x;
  const aiming = live() && !AUTO && !input.isTouch && G.shot === 'bat' && (G.st === 'idle' || G.st === 'run' || G.st === 'ball'); cross.visible = aiming; if (aiming) { const m = kaim.on || !input.mouse.seen ? kaim : input.mouse, t = aimAt(m.x, m.y), d = camera.position.distanceTo(t.p); cross.position.copy(t.p); cross.quaternion.copy(camera.quaternion); cross.scale.setScalar(d * 0.026); cross.material.uniforms.g.value = damp(cross.material.uniforms.g.value, t.k === 'win' || t.k === 'tank' || t.k === 'dish' || t.k === 'pot' ? 1 : 0, 18, rdt); } document.body.style.cursor = aiming ? 'none' : '';
  marks.forEach((m, i) => { const g = G.targets[i], on = !!g && !g.done && G.mode === 'play'; m.visible = tags[i].visible = on; if (!on) return; const t = g.t, s = (t.k === 'win' ? 0.98 : t.k === 'pot' ? 0.62 : 1.45) * (1 + 0.07 * Math.sin(engine.real * 5 + i * 2)); m.position.copy(t.p); if (t.k === 'win') { m.position.x -= t.ref.side * 0.24; m.rotation.set(0, t.ref.side < 0 ? Math.PI / 2 : -Math.PI / 2, 0); } else { m.position.z += t.k === 'pot' ? 0.5 : 1.2; m.rotation.set(0, 0, 0); } m.scale.setScalar(s); const d = camera.position.distanceTo(m.position); tags[i].position.copy(m.position); tags[i].position.y += s + d * 0.026; if (t.k === 'win') tags[i].position.x -= t.ref.side * 0.35; tags[i].scale.set(d * 0.085, d * 0.0425, 1); });
}
function update(dt, rdt) {
  for (const k of [bowler, ...squad]) { if (k.glb) { k.glb.position.copy(k.pos); k.glb.rotation.y = k.yaw + Math.PI; const want = k.goal ? 1 : 0; if (k.acts && k.act !== want) { k.acts[k.act]?.fadeOut(0.25); k.acts[want]?.reset().fadeIn(0.25).play(); k.act = want; } k.mixer?.update(dt); } }
  audio.update(); play(dt, rdt); crew.begin(); batter(dt); bowl(dt); fielders(dt, rdt); crew.end(); G.cheerHold = Math.max(0, G.cheerHold - rdt); G.cheer = G.cheerHold > 0 ? Math.max(G.cheer, 0.95) : damp(G.cheer, 0, 0.55, rdt); city.uCheer.value = G.cheer;
  if (G.leak > 0) { G.leak -= dt; for (let i = 0; i < 3; i++) parts.emit({ x: lane.tank.x + 0.9, y: lane.tank.y - 0.3, z: lane.tank.z + 0.2, vx: 3 + Math.random() * 1.4, vy: 0.8 + Math.random(), vz: 0.6 + Math.random(), size: 0.12, size1: 0.4, color: lin('#cfeaff', 1.05), alpha: 0.55, life: 1.3, type: 2, grav: 10 }); } if (G.spin) { lane.dish.rotation.y += G.spin * dt; G.spin = damp(G.spin, 0, 0.9, dt); }
  const p = ball.p; ballM.visible = ball.on; ballM.position.copy(p); const sp = G.st === 'fly' || G.st === 'dead' ? B.v.length() : 12; ballM.rotation.x -= dt * sp * 1.6; ballM.scale.setScalar(G.st === 'ball' ? 1.15 + camera.position.distanceTo(p) * 0.045 : 1.1 + clamp((camera.position.distanceTo(p) - 8) / 30) * 1.6);
  if (ball.on && (G.st === 'ball' || ((G.st === 'fly' || G.st === 'dead') && B.v.lengthSq() > 9))) { hist.unshift(V3().copy(p)); if (hist.length > 26) hist.pop(); } else hist.length = Math.max(0, hist.length - 2); if (G.st === 'idle') hist.length = 0; if (hist.length > 2) { const f = G.st !== 'ball', w = f ? 0.13 + clamp(camera.position.distanceTo(p) / 60) * 0.3 : p.z > -0.4 ? 0 : 0.045; trail.set(0, hist, (u) => w * (1 - u * 0.85), (u) => TRC.copy(f && B.fire ? FIRE : COMET).lerp(TAILC, u * 0.9), (u) => (f ? 0.85 : 0.3) * (1 - u)); } else trail.hide(0); trail.flush();
  if (B.fire && G.st === 'fly' && ball.on && dt > 0) for (let i = 0; i < 3; i++) parts.emit({ x: p.x, y: p.y, z: p.z, vx: (Math.random() - 0.5) * 2, vy: (Math.random() - 0.5) * 2, vz: (Math.random() - 0.5) * 2, size: 0.55, size1: 0.1, color: i ? lin('#ff5a14', 2.4) : lin('#ffd060', 2.6), life: 0.4 + Math.random() * 0.2, type: 0 }); if (G.fire && G.st !== 'fly' && Math.random() < dt * 40) { F.set(0, -0.3 - Math.random() * 0.4, 0).applyMatrix4(bat.matrix); parts.emit({ x: F.x, y: F.y, z: F.z, vy: 0.8 + Math.random(), size: 0.16, size1: 0.03, color: lin('#ff6a1a', 2.2), life: 0.35, type: 0 }); }
  parts.update(dt); cameras(dt, rdt); overlays(rdt); if (live()) { hud(); audio.intensity(G.fire ? 3 : G.streak >= 1 || G.over > 2 ? 2 : 1); } look.fade.value = damp(look.fade.value, 0, look.fade.value > 0.8 ? 3.4 : 8, rdt); look.speed.value = damp(look.speed.value, G.shot === 'sky' && G.st === 'fly' && B.t < 1 ? 0.55 : 0, 8, rdt);
}
nextBall(); G.t = -0.4; newTargets(); look.fade.value = 1; engine.baseCa = 0.01; G.cut = 1;
engine.run(update); document.documentElement.classList.add('ready'); window.__game = { G, me, D, B, ball, lane, ui, audio, engine, begin, end, swing, aimAt, squad, hero }; if (AUTO && !CAP) engine.after(1.2, () => ui.start());
