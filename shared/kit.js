// Desi Arcade - building blocks: maths, procedural geometry, materials, ribbons, particles.
// Made by Parikshit Khanna. No models, textures or audio files: everything here is generated.
import * as THREE from '../vendor/three.min.js';
export { THREE };

/* ------------------------------------------------------------------ maths */
export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export function rng(seed) {
  let a = seed >>> 0;
  const f = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.int = (lo, hi) => Math.floor(lo + (hi - lo + 1) * f());
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.sign = () => (f() < 0.5 ? -1 : 1);
  return f;
}
export const lin = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);

/* ------------------------------------------------------------- shared uniforms */
export const U = {
  uTime: { value: 0 },
  uSunDir: { value: new THREE.Vector3(0, 0.3, -1).normalize() },
  uFogCol: { value: new THREE.Color(0.7, 0.7, 0.8) },
  uFogSun: { value: new THREE.Color(0, 0, 0) },
  uFogDen: { value: 0.002 },
  uFogH: { value: 0.004 },
  uFogMax: { value: 1 },
  uBend: { value: new THREE.Vector2(0, 0) },
  uGlow: { value: 1 },
  uPx: { value: 0.001 }, // world units per pixel at distance 1
};

const FOG_GLSL = /* glsl */`
uniform vec3 uSunDir; uniform vec3 uFogCol; uniform vec3 uFogSun; uniform float uFogDen; uniform float uFogH; uniform float uFogMax;
vec3 airlight(vec3 c, vec3 wp){
  vec3 V = wp - cameraPosition; float d = length(V); vec3 dir = V / max(d, 1e-3);
  float hf = mix(exp(-max(wp.y, 0.) * uFogH), 1., .25);
  float f = (1. - exp(-pow(d * uFogDen, 1.3) * hf)) * uFogMax;
  float s = max(dot(dir, uSunDir), 0.);
  return mix(c, uFogCol + uFogSun * pow(s, 5.), clamp(f, 0., 1.));
}`;
export const GLSL = { fog: FOG_GLSL };

/**
 * skin(material, hooks) - adds airlight fog, world bending, vertex glow and custom GLSL to any built-in material.
 * hooks: { bend, glow, uniforms, vPars, vNormal, vBegin, vWorld, fPars, fColor, fEmissive, fOut, key }
 */
export function skin(m, o = {}) {
  m.fog = false;
  m.customProgramCacheKey = () => 'da-' + (o.key || '') + (o.bend ? 'b' : '') + (o.glow ? 'g' : '') + (o.rim ? 'r' : '');
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, o.uniforms || {});
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uTime; varying vec3 vWP; ${o.bend ? 'uniform vec2 uBend;' : ''} ${o.glow ? 'attribute float glow; varying float vGlow;' : ''}
        ${o.vPars || ''}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${o.vNormal || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.glow ? 'vGlow = glow;' : ''}\n${o.vBegin || ''}`)
      .replace('#include <project_vertex>', `
        vec4 wp4 = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          wp4 = instanceMatrix * wp4;
        #endif
        wp4 = modelMatrix * wp4;
        ${o.vWorld || ''}
        vWP = wp4.xyz;
        vec4 mvPosition = viewMatrix * wp4;
        ${o.bend ? 'mvPosition.xy += uBend * mvPosition.z * mvPosition.z;' : ''}
        gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uTime; uniform float uGlow; varying vec3 vWP; ${o.glow ? 'varying float vGlow;' : ''}
        ${FOG_GLSL}
        ${o.fPars || ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${o.fColor || ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        ${o.glow ? 'totalEmissiveRadiance += diffuseColor.rgb * vGlow * uGlow;' : ''}\n${o.fEmissive || ''}`)
      .replace('#include <opaque_fragment>', `
        ${o.rim ? `{ vec3 rv = normalize(vViewPosition); float rr = pow(1. - max(dot(normal, rv), 0.), 3.); outgoingLight += ${o.rim} * rr; }` : ''}
        ${o.fOut || ''}
        #include <opaque_fragment>
        gl_FragColor.rgb = ${o.fogK ? `mix(gl_FragColor.rgb, airlight(gl_FragColor.rgb, vWP), ${o.fogK.toFixed(2)})` : 'airlight(gl_FragColor.rgb, vWP)'};`);
  };
  return m;
}
export const std = (p = {}, hooks = {}) => skin(new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...p }), hooks);
export const lam = (p = {}, hooks = {}) => skin(new THREE.MeshLambertMaterial({ ...p }), hooks);

/* --------------------------------------------------------- geometry builder */
const _m = new THREE.Matrix4(), _n3 = new THREE.Matrix3(), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
const prims = new Map();
const prim = (key, make) => { if (!prims.has(key)) prims.set(key, make()); return prims.get(key); };

/** Merges coloured primitives into one BufferGeometry (position, normal, uv, color, glow). */
export class Builder {
  constructor() { this.P = []; this.N = []; this.C = []; this.G = []; this.T = []; this.I = []; this.stack = [new THREE.Matrix4()]; }
  push(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
    const sx = Array.isArray(s) ? s : [s, s, s];
    this.stack.push(new THREE.Matrix4().multiplyMatrices(this.stack.at(-1), new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(...sx))));
    return this;
  }
  pop() { this.stack.pop(); return this; }
  /** o: { r:[x,y,z], s:[x,y,z], glow, uv:[u0,v0,u1,v1], bot (colour multiplier at the base), top } */
  add(geo, color, x = 0, y = 0, z = 0, o = {}) {
    const r = o.r || [0, 0, 0], sc = o.s || [1, 1, 1], base = this.P.length / 3;
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(r[0], r[1], r[2])), _s.set(sc[0], sc[1], sc[2])).premultiply(this.stack.at(-1));
    _n3.getNormalMatrix(_m);
    const pa = geo.attributes.position, na = geo.attributes.normal, ua = geo.attributes.uv;
    _c.set(color); const cr = _c.r, cg = _c.g, cb = _c.b, gl = o.glow || 0;
    let y0 = 0, y1 = 1; const grad = o.bot !== undefined || o.top !== undefined;
    if (grad) { geo.boundingBox || geo.computeBoundingBox(); y0 = geo.boundingBox.min.y; y1 = geo.boundingBox.max.y; }
    for (let i = 0; i < pa.count; i++) {
      _v.fromBufferAttribute(pa, i); const ly = _v.y; _v.applyMatrix4(_m); this.P.push(_v.x, _v.y, _v.z);
      _v.fromBufferAttribute(na, i).applyMatrix3(_n3).normalize(); this.N.push(_v.x, _v.y, _v.z);
      const k = grad ? lerp(o.bot ?? 1, o.top ?? 1, (ly - y0) / Math.max(y1 - y0, 1e-5)) : 1;
      this.C.push(cr * k, cg * k, cb * k); this.G.push(gl);
      let u = ua ? ua.getX(i) : 0, v = ua ? ua.getY(i) : 0;
      if (o.uv) { u = lerp(o.uv[0], o.uv[2], u); v = lerp(o.uv[1], o.uv[3], v); }
      this.T.push(u, v);
    }
    if (geo.index) for (let i = 0; i < geo.index.count; i++) this.I.push(base + geo.index.getX(i));
    else for (let i = 0; i < pa.count; i++) this.I.push(base + i);
    if (_m.determinant() < 0) for (let i = this.I.length - (geo.index ? geo.index.count : pa.count); i < this.I.length; i += 3) { const t = this.I[i]; this.I[i] = this.I[i + 1]; this.I[i + 1] = t; }
    return this;
  }
  box(w, h, d, color, x, y, z, o = {}) { const s = o.s || [1, 1, 1]; return this.add(prim('box', () => new THREE.BoxGeometry(1, 1, 1)), color, x, y, z, { ...o, s: [w * s[0], h * s[1], d * s[2]] }); }
  rbox(w, h, d, rad, color, x, y, z, o = {}) { return this.add(roundedBox(w, h, d, rad), color, x, y, z, o); }
  cyl(rt, rb, h, color, x, y, z, o = {}) { const n = o.n || 12; return this.add(prim(`cyl${rt}_${rb}_${h}_${n}_${o.open ? 1 : 0}`, () => new THREE.CylinderGeometry(rt, rb, h, n, 1, !!o.open)), color, x, y, z, o); }
  cone(r, h, color, x, y, z, o = {}) { return this.cyl(0, r, h, color, x, y, z, o); }
  ball(r, color, x, y, z, o = {}) { const n = o.n || 12; return this.add(prim(`sph${n}`, () => new THREE.SphereGeometry(1, n, Math.max(4, Math.round(n * 0.7)))), color, x, y, z, { ...o, s: (o.s || [1, 1, 1]).map((k) => k * r) }); }
  dome(r, color, x, y, z, o = {}) { const n = o.n || 14; return this.add(prim(`dome${n}`, () => new THREE.SphereGeometry(1, n, 7, 0, TAU, 0, Math.PI / 2)), color, x, y, z, { ...o, s: (o.s || [1, 1, 1]).map((k) => k * r) }); }
  cap(r, len, color, x, y, z, o = {}) { return this.add(prim(`cap${r}_${len}_${o.n || 10}`, () => new THREE.CapsuleGeometry(r, len, 4, o.n || 10)), color, x, y, z, o); }
  torus(r, t, color, x, y, z, o = {}) { return this.add(prim(`tor${r}_${t}_${o.arc || 0}_${o.n || 18}`, () => new THREE.TorusGeometry(r, t, o.m || 7, o.n || 18, o.arc || TAU)), color, x, y, z, o); }
  lathe(pts, color, x, y, z, o = {}) { return this.add(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), o.n || 14), color, x, y, z, o); }
  quad(w, h, color, x, y, z, o = {}) { return this.add(prim('quad', () => new THREE.PlaneGeometry(1, 1)), color, x, y, z, { ...o, s: [w, h, 1] }); }
  /** extrude a 2-D outline [[x,y],...] along z by depth d (centred) */
  shape(pts, d, color, x, y, z, o = {}) {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1]))), { depth: d, bevelEnabled: !!o.bevel, bevelSize: o.bevel || 0, bevelThickness: o.bevel || 0, bevelSegments: 2, curveSegments: 8 });
    g.translate(0, 0, -d / 2); return this.add(g, color, x, y, z, o);
  }
  /** thin tube between two points */
  rod(a, b, r, color, o = {}) {
    const A = _p.set(...a).clone(), B = V3(...b), L = A.distanceTo(B), mid = A.clone().add(B).multiplyScalar(0.5), dir = B.sub(A).normalize();
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), dir));
    return this.add(prim(`rod${o.n || 6}`, () => new THREE.CylinderGeometry(1, 1, 1, o.n || 6)), color, mid.x, mid.y, mid.z, { ...o, r: [e.x, e.y, e.z], s: [r, L, r] });
  }
  get tris() { return this.I.length / 3; }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.T, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3));
    g.setAttribute('glow', new THREE.Float32BufferAttribute(this.G, 1));
    g.setIndex(this.I); return g;
  }
}

export function roundedBox(w, h, d, r = 0.1, seg = 2) {
  return prim(`rb${w}_${h}_${d}_${r}_${seg}`, () => {
    const g = new THREE.BoxGeometry(1, 1, 1, seg * 2 + 1, seg * 2 + 1, seg * 2 + 1), p = g.attributes.position, n = g.attributes.normal, half = [w / 2, h / 2, d / 2], N = seg * 2 + 1;
    const snap = (t, H) => { const i = Math.round((t + 0.5) * N); if (i <= seg) return [-(H - r), -(1 - i / seg)]; return [H - r, (i - seg - 1) / seg]; };
    for (let i = 0; i < p.count; i++) {
      const a = [p.getX(i), p.getY(i), p.getZ(i)], c = [], o = [];
      a.forEach((t, k) => { const [cc, oo] = snap(t, half[k]); c.push(cc); o.push(oo); });
      const L = Math.hypot(...o) || 1; const u = o.map((k) => k / L);
      p.setXYZ(i, c[0] + u[0] * r, c[1] + u[1] * r, c[2] + u[2] * r); n.setXYZ(i, u[0], u[1], u[2]);
    }
    return g;
  });
}

/* ---------------------------------------------------------- instancing helper */
export class Inst {
  constructor(geo, mat, max, { shadow = true, receive = true, colors = true } = {}) {
    this.mesh = new THREE.InstancedMesh(geo, mat, max); this.mesh.frustumCulled = false; this.mesh.castShadow = shadow; this.mesh.receiveShadow = receive; this.mesh.count = 0; this.max = max;
    if (colors) this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3);
  }
  put(x, y, z, { ry = 0, rx = 0, rz = 0, s = 1, sx, sy, sz, color } = {}, i = this.mesh.count++) {
    if (i >= this.max) { this.mesh.count = this.max; return -1; }
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.set(sx ?? s, sy ?? s, sz ?? s)); this.mesh.setMatrixAt(i, _m);
    if (color !== undefined) this.mesh.setColorAt(i, _c.set(color));
    return i;
  }
  mat(i, m) { this.mesh.setMatrixAt(i, m); }
  done() { this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true; return this; }
}

/**
 * Draws only what the camera can see: instances in view are packed to the front of the draw list, and those further than
 * `near` metres use the simpler `lite` mesh. The view is widened a little so shadows of things just off screen survive.
 */
export class Cull {
  constructor(sets) {
    this.cam = new THREE.PerspectiveCamera(); this.fr = new THREE.Frustum(); this.pv = new THREE.Matrix4(); this.p = new THREE.Vector3(1e9, 0, 0); this.f = new THREE.Vector3(); this.fov = 0; this.asp = 0; const c = new THREE.Vector3(), m4 = new THREE.Matrix4();
    this.sets = sets.map(({ inst, lite, near = 1e9, far = 1e9, pad = 24 }) => {
      const m = inst.mesh, g = m.geometry, n = m.count, at = [m.instanceMatrix, m.instanceColor, ...Object.values(g.attributes).filter((a) => a.isInstancedBufferAttribute)].filter(Boolean); g.computeBoundingSphere(); const ball = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) { m.getMatrixAt(i, m4); c.copy(g.boundingSphere.center).applyMatrix4(m4); ball.set([c.x, c.y, c.z, g.boundingSphere.radius * m4.getMaxScaleOnAxis() + pad], i * 4); }
      const src = at.map((a) => ({ a, k: a.itemSize, all: a.array.slice(0, n * a.itemSize) })), l = lite && [lite.mesh.instanceMatrix, lite.mesh.instanceColor].map((a, i) => ({ a, k: a.itemSize, all: src[i].all })); return { m, l: lite?.mesh, n, ball, src, lsrc: l, near: near * near, far: far * far };
    });
  }
  update(camera, force) {
    const f = camera.getWorldDirection(this._f ??= new THREE.Vector3()); if (!force && this.p.distanceToSquared(camera.position) < 9 && this.f.dot(f) > 0.9988 && Math.abs(this.fov - camera.fov) < 2 && this.asp === camera.aspect) return;
    this.p.copy(camera.position); this.f.copy(f); this.fov = camera.fov; this.asp = camera.aspect; const w = this.cam; w.fov = Math.min(camera.fov + 11, 150); w.aspect = camera.aspect * 1.08; w.near = camera.near; w.far = camera.far; w.updateProjectionMatrix(); this.fr.setFromProjectionMatrix(this.pv.multiplyMatrices(w.projectionMatrix, camera.matrixWorldInverse.copy(camera.matrixWorld).invert()));
    const P = this.fr.planes, cx = this.p.x, cy = this.p.y, cz = this.p.z;
    for (const s of this.sets) {
      let a = 0, b = 0; const B = s.ball; for (let i = 0; i < s.n; i++) {
        const o = i * 4, x = B[o], y = B[o + 1], z = B[o + 2], r = -B[o + 3]; let ok = true; for (let q = 0; q < 6 && ok; q++) { const u = P[q], v = u.normal; ok = v.x * x + v.y * y + v.z * z + u.constant > r; } if (!ok) continue;
        const d = (x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2; if (d > s.far) continue; const low = s.l && d > s.near, j = low ? b++ : a++; for (const { a: { array }, k, all } of low ? s.lsrc : s.src) for (let e = 0; e < k; e++) array[j * k + e] = all[i * k + e];
      }
      s.m.count = a; for (const q of s.src) { q.a.clearUpdateRanges(); q.a.addUpdateRange(0, a * q.k); q.a.needsUpdate = true; } if (s.l) { s.l.count = b; for (const q of s.lsrc) { q.a.clearUpdateRanges(); q.a.addUpdateRange(0, b * q.k); q.a.needsUpdate = true; } }
    }
  }
}

/* ------------------------------------------------------------------ textures */
const painted = [];
/** redraws every lettered texture, once the web fonts have arrived */
export function repaint() { for (const [t, draw, g, w, h] of painted) { g.clearRect(0, 0, w, h); draw(g, w, h); t.needsUpdate = true; } }
/** the largest font size, up to `size`, at which `text` fits in `max` pixels */
export function fitText(g, text, font, size, max) { g.font = font(size); const w = g.measureText(text).width; if (w > max) size = Math.floor((size * max) / w); g.font = font(size); return size; }
export function canvasTex(w, h, draw, { srgb = true, repeat = false, aniso = 8, mips = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); painted.push([t, draw, g, w, h]); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.generateMipmaps = mips; if (!mips) t.minFilter = THREE.LinearFilter; return t;
}

let _noise;
/** 256x256 tiling noise. r: soft fbm, g: finer fbm, b: ridged fbm, a: white noise */
export function noiseTex() {
  if (_noise) return _noise;
  const N = 256, R = rng(7), data = new Uint8Array(N * N * 4);
  const lattice = (p) => { const g = new Float32Array(p * p); for (let i = 0; i < g.length; i++) g[i] = R(); return g; };
  const layer = (p) => { const g = lattice(p); return (x, y) => { const fx = (x / N) * p, fy = (y / N) * p, ix = Math.floor(fx), iy = Math.floor(fy); let tx = fx - ix, ty = fy - iy; tx = tx * tx * tx * (tx * (tx * 6 - 15) + 10); ty = ty * ty * ty * (ty * (ty * 6 - 15) + 10); const a = g[(iy % p) * p + (ix % p)], b = g[(iy % p) * p + ((ix + 1) % p)], c = g[((iy + 1) % p) * p + (ix % p)], d = g[((iy + 1) % p) * p + ((ix + 1) % p)]; return lerp(lerp(a, b, tx), lerp(c, d, tx), ty); }; };
  const A = [4, 8, 16, 32, 64].map(layer), B = [16, 32, 64, 128].map(layer), C = [6, 12, 24, 48].map(layer);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let a = 0, b = 0, c = 0, w = 0.5, s = 0; for (const f of A) { a += f(x, y) * w; s += w; w *= 0.5; } a /= s;
    w = 0.5; s = 0; for (const f of B) { b += f(x, y) * w; s += w; w *= 0.5; } b /= s;
    w = 0.5; s = 0; for (const f of C) { c += (1 - Math.abs(f(x, y) * 2 - 1)) * w; s += w; w *= 0.5; } c /= s;
    const i = (y * N + x) * 4; data[i] = clamp((a - 0.5) * 1.7 + 0.5) * 255; data[i + 1] = clamp((b - 0.5) * 1.6 + 0.5) * 255; data[i + 2] = c * 255; data[i + 3] = R() * 255;
  }
  _noise = new THREE.DataTexture(data, N, N, THREE.RGBAFormat); _noise.wrapS = _noise.wrapT = THREE.RepeatWrapping; _noise.magFilter = THREE.LinearFilter; _noise.minFilter = THREE.LinearMipmapLinearFilter; _noise.generateMipmaps = true; _noise.anisotropy = 4; _noise.needsUpdate = true;
  return _noise;
}

/* ------------------------------------------------------------------- ribbons */
/** Many camera-facing polylines in one draw call. Width never drops below `minPx` pixels, so strings stay readable. */
export class Ribbons {
  constructor(lines, pts, { additive = false, bend = false, minPx = 1.6 } = {}) {
    this.L = lines; this.n = pts; const V = lines * pts * 2;
    this.pos = new Float32Array(V * 3); this.nxt = new Float32Array(V * 3); this.col = new Float32Array(V * 4); this.wid = new Float32Array(V);
    const side = new Float32Array(V), idx = [];
    for (let l = 0; l < lines; l++) for (let i = 0; i < pts; i++) { const a = (l * pts + i) * 2; side[a] = -1; side[a + 1] = 1; if (i < pts - 1) idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new THREE.BufferGeometry(); const dyn = (arr, k) => { const b = new THREE.BufferAttribute(arr, k); b.setUsage(THREE.DynamicDrawUsage); return b; };
    g.setAttribute('position', dyn(this.pos, 3)); g.setAttribute('nxt', dyn(this.nxt, 3)); g.setAttribute('col', dyn(this.col, 4)); g.setAttribute('wid', dyn(this.wid, 1)); g.setAttribute('side', new THREE.BufferAttribute(side, 1)); g.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { ...U },
      vertexShader: `attribute vec3 nxt; attribute vec4 col; attribute float side; attribute float wid; uniform float uPx; uniform vec2 uBend; varying vec4 vC; varying float vS; varying vec3 vWP;
        void main(){ vec4 a = viewMatrix * vec4(position,1.), b = viewMatrix * vec4(nxt,1.); vec3 t = b.xyz - a.xyz; vec3 n = cross(t, a.xyz); n /= max(length(n), 1e-5);
        float px = uPx * -a.z * ${minPx.toFixed(2)} * .5; float w = max(wid, px); a.xyz += n * side * w * step(1e-6, wid); vC = col; vC.a *= mix(clamp(wid / max(px,1e-6), 0., 1.), 1., .55); vS = side; vWP = position;
        ${bend ? 'a.xy += uBend * a.z * a.z;' : ''} gl_Position = projectionMatrix * a; }`,
      fragmentShader: `varying vec4 vC; varying float vS; varying vec3 vWP; ${FOG_GLSL}
        void main(){ float e = 1. - vS*vS; vec4 c = vC; c.a *= smoothstep(0., .5, e); ${additive ? 'c.rgb *= c.a; float d = length(vWP - cameraPosition); c.rgb *= exp(-d * uFogDen * .35);' : 'c.rgb = airlight(c.rgb, vWP);'} if (c.a < .003) discard; gl_FragColor = c; }`,
    });
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
  }
  /** pts: Vector3[], width: number | fn(t), color: THREE.Color, alpha: number | fn(t) */
  set(l, pts, width, color, alpha = 1) {
    const n = this.n;
    for (let i = 0; i < n; i++) {
      const k = Math.min(i, pts.length - 1), p = pts[k], last = k >= pts.length - 1, q = last ? pts[Math.max(k - 1, 0)] : pts[k + 1], t = i / (n - 1);
      const w = typeof width === 'function' ? width(t) : width, a = typeof alpha === 'function' ? alpha(t) : alpha, cc = typeof color === 'function' ? color(t) : color;
      for (let s = 0; s < 2; s++) {
        const v = (l * n + i) * 2 + s, j = v * 3, c = v * 4; this.pos[j] = p.x; this.pos[j + 1] = p.y; this.pos[j + 2] = p.z;
        if (last) { this.nxt[j] = 2 * p.x - q.x; this.nxt[j + 1] = 2 * p.y - q.y; this.nxt[j + 2] = 2 * p.z - q.z; } else { this.nxt[j] = q.x; this.nxt[j + 1] = q.y; this.nxt[j + 2] = q.z; }
        this.col[c] = cc.r; this.col[c + 1] = cc.g; this.col[c + 2] = cc.b; this.col[c + 3] = a; this.wid[v] = w;
      }
    }
  }
  hide(l) { const n = this.n; for (let i = 0; i < n * 2; i++) { this.wid[l * n * 2 + i] = 0; this.col[(l * n * 2 + i) * 4 + 3] = 0; } }
  flush() { const a = this.mesh.geometry.attributes; a.position.needsUpdate = a.nxt.needsUpdate = a.col.needsUpdate = a.wid.needsUpdate = true; }
}

/* ----------------------------------------------------------------- particles */
/** One pooled draw call for glows (0), tumbling paper (1), smoke (2), streaking sparks (3) and shards (4). */
export class Particles {
  constructor(max = 900, { bend = false } = {}) {
    this.max = max; this.live = []; this.free = [];
    const q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
    const mk = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.iP = mk('iP', 3); this.iV = mk('iV', 3); this.iC = mk('iC', 4); this.iD = mk('iD', 4); g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...U },
      vertexShader: `attribute vec3 iP, iV; attribute vec4 iC, iD; uniform vec2 uBend; varying vec2 vUv; varying vec4 vC; varying float vT, vK; varying vec3 vWP;
        void main(){ vUv = uv; vC = iC; vT = iD.z; vWP = iP; vec4 c = viewMatrix * vec4(iP, 1.); vec2 p = position.xy * iD.x; vK = 1.;
          if (vT > 2.5 && vT < 3.5) { vec3 v = mat3(viewMatrix) * iV; vec2 d = normalize(v.xy + 1e-4); float L = iD.x + length(v.xy) * iD.w; p = d * position.x * L + vec2(-d.y, d.x) * position.y * iD.x; }
          else { float a = iD.y; if (vT > .5 && vT < 1.5 || vT > 3.5) { float sq = cos(a * 1.7); p.x *= sq; vK = .55 + .45 * abs(sq); } p = mat2(cos(a), sin(a), -sin(a), cos(a)) * p; }
          if (vT > .5 && vT < 1.5) vC.a *= smoothstep(1.2, 5., -c.z); c.xy += p; ${bend ? 'c.xy += uBend * c.z * c.z;' : ''} gl_Position = projectionMatrix * c; }`,
      fragmentShader: `varying vec2 vUv; varying vec4 vC; varying float vT, vK; varying vec3 vWP; ${FOG_GLSL}
        void main(){ vec2 p = vUv * 2. - 1.; float r = dot(p, p); float a = 1.; float add = 1.;
          if (vT < .5) { a = pow(max(1. - r, 0.), 2.2); }
          else if (vT < 1.5) { add = 0.; }
          else if (vT < 2.5) { a = pow(max(1. - r, 0.), 1.6); add = 0.; }
          else if (vT < 3.5) { a = max(1. - abs(p.y), 0.) * smoothstep(1., .2, abs(p.x)); }
          else { if (abs(p.x) + p.y * .9 > .55 || p.y < -.8) discard; add = .55; }
          a *= vC.a; if (a < .004) discard; vec3 c = vC.rgb * vK; c = add > .9 ? c : airlight(c, vWP);
          gl_FragColor = vec4(c * a, a * (1. - add)); }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 8;
  }
  emit(o) {
    if (this.live.length >= this.max) this.live.shift();
    this.live.push({ x: o.x, y: o.y, z: o.z, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, s: o.size ?? 0.3, s1: o.size1 ?? o.size ?? 0.3, c: o.color, a: o.alpha ?? 1, t: 0, life: o.life ?? 1, g: o.grav ?? 0, d: o.drag ?? 0, k: o.type ?? 0, r: o.rot ?? Math.random() * 6.28, w: o.spin ?? 0, st: o.stretch ?? 0.05, floor: o.floor });
  }
  /** spray n particles; fn(i) returns emit options */
  burst(n, fn) { for (let i = 0; i < n; i++) this.emit(fn(i)); }
  clear() { this.live.length = 0; }
  update(dt) {
    let w = 0; const L = this.live;
    for (let i = 0; i < L.length; i++) {
      const p = L[i]; p.t += dt; if (p.t >= p.life) continue;
      const k = Math.exp(-p.d * dt); p.vx *= k; p.vy = p.vy * k - p.g * dt; p.vz *= k; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.w * dt;
      if (p.floor !== undefined && p.y < p.floor) { p.y = p.floor; p.vy *= -0.35; p.vx *= 0.6; p.vz *= 0.6; p.w *= 0.5; }
      L[w++] = p;
    }
    L.length = w;
    for (let i = 0; i < w; i++) {
      const p = L[i], u = p.t / p.life, f = p.k === 1 || p.k === 4 ? smooth(1, 0.75, u) : (1 - u) * (1 - u * 0.4) * smooth(0, p.k === 2 ? 0.15 : 0.02, u + 0.001), j = i * 3, q = i * 4;
      this.iP.array[j] = p.x; this.iP.array[j + 1] = p.y; this.iP.array[j + 2] = p.z; this.iV.array[j] = p.vx; this.iV.array[j + 1] = p.vy; this.iV.array[j + 2] = p.vz;
      this.iC.array[q] = p.c.r; this.iC.array[q + 1] = p.c.g; this.iC.array[q + 2] = p.c.b; this.iC.array[q + 3] = p.a * f;
      this.iD.array[q] = lerp(p.s, p.s1, u); this.iD.array[q + 1] = p.r; this.iD.array[q + 2] = p.k; this.iD.array[q + 3] = p.st;
    }
    this.mesh.geometry.instanceCount = w; this.iP.needsUpdate = this.iV.needsUpdate = this.iC.needsUpdate = this.iD.needsUpdate = true;
  }
}

/* ------------------------------------------------------------------ geometry maths */
const _a = V3(), _b = V3(), _r = V3();
/** closest distance between segments p1-q1 and p2-q2; returns { d, s, t } */
export function segSeg(p1, q1, p2, q2, out = {}) {
  _a.subVectors(q1, p1); _b.subVectors(q2, p2); _r.subVectors(p1, p2);
  const a = _a.dot(_a), e = _b.dot(_b), f = _b.dot(_r); let s, t;
  if (a < 1e-9 && e < 1e-9) { s = t = 0; } else if (a < 1e-9) { s = 0; t = clamp(f / e); } else {
    const c = _a.dot(_r); if (e < 1e-9) { t = 0; s = clamp(-c / a); } else { const b = _a.dot(_b), den = a * e - b * b; s = den > 1e-9 ? clamp((b * f - c * e) / den) : 0; t = (b * s + f) / e; if (t < 0) { t = 0; s = clamp(-c / a); } else if (t > 1) { t = 1; s = clamp((b - c) / a); } }
  }
  const dx = p1.x + _a.x * s - (p2.x + _b.x * t), dy = p1.y + _a.y * s - (p2.y + _b.y * t), dz = p1.z + _a.z * s - (p2.z + _b.z * t);
  out.d = Math.sqrt(dx * dx + dy * dy + dz * dz); out.s = s; out.t = t; return out;
}
