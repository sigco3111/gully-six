// Desi Arcade - renderer, cinematic post-processing, game loop, adaptive quality and input.
// Made by Parikshit Khanna.
import { THREE, U, clamp, damp, lerp, rng } from './kit.js';

const Q = new URLSearchParams(location.search), LEVELS = [1, 0.84, 0.7, 0.58, 0.48];
export const CAP = Q.has('cap');   // frame-by-frame mode, used to record the trailer
export const AUTO = Q.has('auto'); // the game plays itself
export const param = (k, d) => (Q.has(k) ? Q.get(k) : d);
if (CAP) Math.random = rng(Number(param('seed', 11)));

/* ----------------------------------------------------------- post-processing */
const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const pass = (fragmentShader, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...extra });

class Post {
  constructor(r, samples) {
    this.r = r; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.scene = new THREE.Scene();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.quad = new THREE.Mesh(g); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const o = { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false };
    this.main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples, depthBuffer: true });
    this.acc = null; this.o = o;
    this.mips = [0, 1, 2, 3, 4, 5].map(() => new THREE.WebGLRenderTarget(4, 4, o));
    this.rayA = new THREE.WebGLRenderTarget(4, 4, o); this.rayB = new THREE.WebGLRenderTarget(4, 4, o);
    this.bright = pass(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float th;
      vec3 s(vec2 o){ vec3 c = min(texture2D(t, vUv + o * px).rgb, vec3(24.)); float l = max(c.r, max(c.g, c.b)); return c * smoothstep(th * .55, th * 1.7, l) / (1. + l * .12); }
      void main(){ gl_FragColor = vec4((s(vec2(-1.,-1.)) + s(vec2(1.,-1.)) + s(vec2(-1.,1.)) + s(vec2(1.,1.))) * .25, 1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 1 } });
    this.down = pass(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px;
      void main(){ vec3 c = texture2D(t, vUv).rgb * 4.; c += texture2D(t, vUv + px).rgb + texture2D(t, vUv - px).rgb + texture2D(t, vUv + vec2(px.x, -px.y)).rgb + texture2D(t, vUv + vec2(-px.x, px.y)).rgb; gl_FragColor = vec4(c / 8., 1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.up = pass(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float k;
      void main(){ vec3 c = texture2D(t, vUv + vec2(-px.x*2., 0.)).rgb + texture2D(t, vUv + vec2(px.x*2., 0.)).rgb + texture2D(t, vUv + vec2(0., px.y*2.)).rgb + texture2D(t, vUv + vec2(0., -px.y*2.)).rgb;
      c += 2. * (texture2D(t, vUv + px).rgb + texture2D(t, vUv - px).rgb + texture2D(t, vUv + vec2(px.x, -px.y)).rgb + texture2D(t, vUv + vec2(-px.x, px.y)).rgb); gl_FragColor = vec4(c / 12. * k, 1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } }, { blending: THREE.AdditiveBlending, transparent: true });
    this.ray = pass(`varying vec2 vUv; uniform sampler2D t; uniform vec2 sun; uniform float len;
      void main(){ vec2 d = (sun - vUv) * len; vec3 c = vec3(0.); float w = 0.; for (int i = 0; i < 12; i++) { float f = float(i) / 12.; float k = 1. - f * .75; vec2 u = vUv + d * f; if (u.x > 0. && u.y > 0. && u.x < 1. && u.y < 1.) c += texture2D(t, u).rgb * k; w += k; } gl_FragColor = vec4(c / w, 1.); }`, { t: { value: null }, sun: { value: new THREE.Vector2() }, len: { value: 0.5 } });
    this.copy = pass('varying vec2 vUv; uniform sampler2D t; uniform float k; void main(){ gl_FragColor = vec4(texture2D(t, vUv).rgb * k, 1.); }', { t: { value: null }, k: { value: 1 } }, { blending: THREE.AdditiveBlending, transparent: true });
    this.look = {
      bloom: { value: 0.55 }, rays: { value: 0 }, exposure: { value: 1 }, sat: { value: 1.08 }, contrast: { value: 1.04 }, vig: { value: 0.32 }, grain: { value: 0.022 }, ca: { value: 0.0 }, flash: { value: new THREE.Color(0, 0, 0) }, fade: { value: 0 },
      shadowTint: { value: new THREE.Color(0, 0, 0) }, highTint: { value: new THREE.Color(1, 1, 1) }, speed: { value: 0 },
    };
    this.final = pass(`varying vec2 vUv; uniform sampler2D t, b, ry; uniform float bloom, rays, exposure, sat, contrast, vig, grain, ca, fade, speed, time, aspect; uniform vec3 flash, shadowTint, highTint;
      vec3 rrt(vec3 v){ vec3 a = v * (v + .0245786) - .000090537; vec3 q = v * (.983729 * v + .4329510) + .238081; return a / q; }
      vec3 aces(vec3 c){ c = mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777) * c; c = rrt(c); return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602) * c, 0., 1.); }
      float h(vec2 p){ p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
      void main(){ vec2 c = vUv - .5; float r2 = dot(c, c); vec2 o = c * (r2 * ca + .0006 * ca);
        vec3 col = vec3(texture2D(t, vUv + o).r, texture2D(t, vUv).g, texture2D(t, vUv - o).b);
        if (speed > .001) { vec3 s = vec3(0.); for (int i = 1; i <= 6; i++) s += texture2D(t, vUv - c * smoothstep(.02, .35, r2) * speed * float(i) * .022).rgb; col = mix(col, s / 6., smoothstep(.02, .2, r2) * min(speed * 1.5, 1.)); }
        col += texture2D(b, vUv).rgb * bloom + texture2D(ry, vUv).rgb * rays;
        col = aces(col * exposure * 1.55); float l = dot(col, vec3(.2126, .7152, .0722)); col = max(mix(vec3(l), col, sat), 0.);
        col = mix(col + shadowTint * (1. - l) * (1. - l), col, l) * mix(vec3(1.), highTint, l); col = clamp((col - .5) * contrast + .5, 0., 1.);
        col *= 1. - vig * smoothstep(.12, .78, r2 * (aspect < 1. ? 1.15 : 1.5)); col += flash; col = mix(col, vec3(0.), fade);
        col = mix(col * 12.92, 1.055 * pow(max(col, 0.), vec3(1. / 2.4)) - .055, step(.0031308, col)); col += (h(vUv * vec2(913., 517.) + fract(time * 7.13)) - .5) * grain; gl_FragColor = vec4(col, 1.); }`,
    { t: { value: null }, b: { value: null }, ry: { value: null }, time: { value: 0 }, aspect: { value: 1 }, ...this.look });
    this.sunUv = new THREE.Vector2(); this.sunVis = 0; this._v = new THREE.Vector3();
  }
  size(w, h) {
    this.w = w; this.h = h; this.main.setSize(w, h); this.final.uniforms.aspect.value = w / h;
    this.mips.forEach((m, i) => m.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)))); this.rayA.setSize(Math.max(2, w >> 2), Math.max(2, h >> 2)); this.rayB.setSize(Math.max(2, w >> 2), Math.max(2, h >> 2));
    if (this.acc) this.acc.setSize(w, h);
  }
  draw(mat, target, clear = false) { this.quad.material = mat; this.r.setRenderTarget(target); if (clear) this.r.clear(); this.r.render(this.scene, this.cam); }
  begin() { if (!this.acc) this.acc = new THREE.WebGLRenderTarget(this.w, this.h, this.o); this.r.setRenderTarget(this.acc); this.r.setClearColor(0, 1); this.r.clear(); }
  add(k) { this.copy.uniforms.t.value = this.main.texture; this.copy.uniforms.k.value = k; this.draw(this.copy, this.acc); }
  finish(camera, src = this.main) {
    const { mips, look } = this, px = (m, rt, k = 1) => m.uniforms.px.value.set(k / rt.width, k / rt.height);
    this.bright.uniforms.t.value = src.texture; px(this.bright, src); this.draw(this.bright, mips[0]);
    for (let i = 1; i < mips.length; i++) { this.down.uniforms.t.value = mips[i - 1].texture; px(this.down, mips[i - 1]); this.draw(this.down, mips[i]); }
    if (look.rays.value > 0.001) {
      const v = this._v.copy(U.uSunDir.value).multiplyScalar(1000).add(camera.position).project(camera), facing = camera.getWorldDirection(new THREE.Vector3()).dot(U.uSunDir.value);
      this.sunUv.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5); const off = Math.max(Math.abs(v.x), Math.abs(v.y)); this.sunVis = facing > 0 ? 1 - clamp((off - 0.9) / 0.7) : 0;
    }
    const k = look.rays.value * this.sunVis; const keep = look.rays.value;
    if (k > 0.001) {
      this.ray.uniforms.sun.value.copy(this.sunUv); this.ray.uniforms.t.value = mips[1].texture; this.ray.uniforms.len.value = 0.12; this.draw(this.ray, this.rayA);
      this.ray.uniforms.t.value = this.rayA.texture; this.ray.uniforms.len.value = 0.85; this.draw(this.ray, this.rayB);
    }
    for (let i = mips.length - 1; i > 0; i--) { this.up.uniforms.t.value = mips[i].texture; this.up.uniforms.k.value = 0.82; px(this.up, mips[i], 0.5); this.draw(this.up, mips[i - 1]); }
    look.rays.value = k; const u = this.final.uniforms; u.t.value = src.texture; u.b.value = mips[0].texture; u.ry.value = this.rayB.texture; this.draw(this.final, null); look.rays.value = keep;
  }
}

/* -------------------------------------------------------------------- engine */
export class Engine {
  constructor({ fov = 60, near = 0.1, far = 3000, maxPixels = 2.1e6, shadow = 2048 } = {}) {
    this.canvas = document.createElement('canvas'); this.canvas.id = 'game'; document.body.prepend(this.canvas);
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: CAP }));
    r.autoClear = false; r.toneMapping = THREE.NoToneMapping; r.shadowMap.enabled = !!shadow; r.shadowMap.type = THREE.PCFShadowMap; r.setPixelRatio(1); r.info.autoReset = false;
    this.mobile = matchMedia('(pointer: coarse)').matches; this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches; this.maxPixels = this.mobile ? Math.min(maxPixels, 1.5e6) : maxPixels; this.shadowSize = this.mobile ? Math.min(shadow, 1024) : shadow;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(fov, 1, near, far); this.fov = fov;
    this.post = new Post(r, CAP ? 4 : this.mobile ? 2 : 4); this.look = this.post.look;
    this.time = 0; this.real = 0; this.ts = 1; this.tsTarget = 1; this.slow = 0; this.stop = 0; this.trauma = 0; this.timers = []; this.level = CAP ? 0 : this.guess(); this.scale = LEVELS[this.level]; this.ms = []; this.rest = 40; this.paused = false;
    this.quality(); this.before = []; this.update = () => {}; this.kick = 0; addEventListener('resize', () => this.resize()); this.resize();
    document.addEventListener('visibilitychange', () => { this.last = 0; });
  }
  resize() {
    const w = innerWidth, h = innerHeight, dpr = CAP ? devicePixelRatio : Math.min(devicePixelRatio || 1, 2); let k = dpr * this.scale; if (!CAP) k = Math.min(k, Math.sqrt(this.maxPixels / (w * h)) * this.scale);
    const W = Math.max(2, Math.round(w * k)), H = Math.max(2, Math.round(h * k)); this.renderer.setSize(W, H, false); this.post.size(W, H); this.aspect = w / h; this.portrait = this.aspect < 0.85; this.camera.aspect = w / h; this.lens(this.camera.fov); this.onresize?.();
  }
  lens(fov) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); U.uPx.value = (2 * Math.tan((fov * Math.PI) / 360)) / this.post.h; }
  shake(k) { this.trauma = Math.min(1, this.trauma + k * (this.calm ? 0.25 : 1)); }
  slowmo(scale, secs) { this.tsTarget = scale; this.slow = secs; }
  hitstop(secs) { this.stop = Math.max(this.stop, secs); }
  after(secs, fn) { const t = { t: secs, fn }; this.timers.push(t); return t; }
  cancel(t) { this.timers = this.timers.filter((q) => q !== t); }
  tick(rdt) {
    this.real += rdt; this.rdt = rdt;
    for (const t of [...this.timers]) { t.t -= rdt; if (t.t <= 0) { this.cancel(t); t.fn(); } }
    if (this.slow > 0) { this.slow -= rdt; if (this.slow <= 0) this.tsTarget = 1; }
    this.ts = damp(this.ts, this.tsTarget, this.tsTarget < this.ts ? 30 : 7, rdt); let k = this.ts; if (this.stop > 0) { this.stop -= rdt; k = 0.03; }
    const dt = rdt * k; this.dt = dt; this.time += dt; U.uTime.value = this.time; this.update(dt, rdt);
    this.look.ca.value = damp(this.look.ca.value, this.baseCa || 0.012, 5, rdt); const f = this.look.flash.value, fk = Math.exp(-9 * rdt); f.multiplyScalar(fk); this.trauma = Math.max(0, this.trauma - rdt * 1.5);
  }
  /** a copy of the current picture, for score cards */
  snapshot() { this.render(); const c = document.createElement('canvas'); c.width = this.canvas.width; c.height = this.canvas.height; c.getContext('2d').drawImage(this.canvas, 0, 0); return c; }
  flash(hex, k = 0.4) { this.look.flash.value.set(hex).multiplyScalar(k); }
  scenePass() {
    const c = this.camera, p = c.position.clone(), q = c.quaternion.clone(), s = this.trauma * this.trauma;
    if (s > 0.0005) { const t = this.real * 31, n = (a) => Math.sin(t * a + a * 7) * 0.6 + Math.sin(t * a * 1.7 + a * 3) * 0.4; c.rotateX(n(1.1) * s * 0.035); c.rotateY(n(1.37) * s * 0.035); c.rotateZ(n(0.93) * s * 0.05); c.position.x += n(1.21) * s * 0.35; c.position.y += n(1.53) * s * 0.3; }
    c.updateMatrixWorld(); for (const f of this.before) f(this); this.renderer.setRenderTarget(this.post.main); this.renderer.setClearColor(0, 1); this.renderer.clear(); this.renderer.render(this.scene, c); this.shaken = { p, q };
  }
  unshake() { this.camera.position.copy(this.shaken.p); this.camera.quaternion.copy(this.shaken.q); }
  render() { const sm = this.renderer.shadowMap; this.odd = !this.odd; if (this.lazy && !this.odd) { const a = sm.autoUpdate, n = sm.needsUpdate; sm.autoUpdate = sm.needsUpdate = false; this.renderer.info.reset(); this.scenePass(); sm.autoUpdate = a; sm.needsUpdate = n; } else { this.renderer.info.reset(); this.scenePass(); } this.post.final.uniforms.time.value = this.real; this.post.finish(this.camera); this.unshake(); }
  /** one output frame of `dt`, averaged over `sub` sub-frames for real motion blur (trailer capture) */
  step(dt, sub = 1, shutter = 0.6) {
    if (sub <= 1) { this.tick(dt); this.render(); } else {
      this.renderer.info.reset(); this.post.begin(); this.tick(dt * (1 - shutter));
      for (let i = 0; i < sub; i++) { this.tick((dt * shutter) / sub); this.scenePass(); this.post.add(1 / sub); if (i < sub - 1) this.unshake(); }
      this.post.final.uniforms.time.value = this.real; this.post.finish(this.camera, this.post.acc); this.unshake();
    }
    syncAnimations(dt);
  }
  /** advance the game without drawing (tests and trailer capture) */
  skip(secs, dt = 1 / 60) { for (let t = 0; t < secs - 1e-6; t += dt) { this.tick(dt); syncAnimations(dt); } }
  run(update) {
    this.update = update; if (CAP) { window.__engine = this; return; }
    // shaders compile in the background while the loading screen is up
    const r = this.renderer; this.tick(1 / 60); this.camera.updateMatrixWorld(); r.setRenderTarget(this.post.main); const ready = r.compileAsync(this.scene, this.camera).catch(() => {}); r.setRenderTarget(null);
    const loop = (now) => {
      requestAnimationFrame(loop); if (!this.last) { this.last = now; return; } const ms = now - this.last; this.last = now; if (this.paused || document.hidden) return;
      this.tick(Math.min(ms / 1000, 1 / 20)); this.render(); this.adapt(ms); if (!this.drawn) { this.drawn = true; requestAnimationFrame(() => document.documentElement.classList.add('drawn')); }
    };
    ready.then(() => requestAnimationFrame(loop));
  }
  /** the quality level that suited this device last time, or a first guess from the GPU's name */
  guess() {
    try { const v = localStorage.getItem('desi-arcade.quality'); if (v !== null) return clamp(Number(v) | 0, 0, LEVELS.length - 1); } catch { /* private mode */ }
    const g = this.renderer.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'), n = x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; return /Intel|UHD|Iris|Mali|Adreno|SwiftShader|Basic Render/i.test(n) ? 1 : 0;
  }
  /** Trade resolution for frame rate so weak GPUs stay smooth. Resizing stalls a frame or two, so it happens rarely and in big steps. */
  adapt(ms) {
    if (this.rest > 0) { this.rest--; return; } if (ms > 150) return; this.ms.push(ms); if (this.ms.length < 50) return;
    const s = this.ms.sort((a, b) => a - b).slice(0, 44), m = s.reduce((a, b) => a + b) / s.length; this.ms = []; if (m < 20 || this.level >= LEVELS.length - 1) return;
    this.level = Math.min(LEVELS.length - 1, this.level + (m > 32 ? 2 : 1)); this.scale = LEVELS[this.level]; this.rest = 40; this.quality(); this.resize(); try { localStorage.setItem('desi-arcade.quality', this.level); } catch { /* private mode */ }
  }
  /** the cheaper levels also refresh shadows every other frame, and the cheapest ones soften edges less */
  quality() { const n = CAP ? 4 : this.mobile || this.level > 1 ? 2 : 4; if (this.post.main.samples !== n) { this.post.main.samples = n; this.post.main.dispose(); } this.lazy = !CAP && this.level > 0; }
}

/** In capture mode CSS animations follow game time instead of the wall clock. */
export function syncAnimations(dt) {
  if (!CAP) return;
  for (const a of document.getAnimations()) { if (a.playState === 'finished') continue; if (a.playState !== 'paused') a.pause(); const end = a.effect.getComputedTiming().endTime, t = (Number(a.currentTime) || 0) + dt * 1000; if (t >= end) a.finish(); else a.currentTime = t; }
}

/* --------------------------------------------------------------------- input */
export class Input {
  constructor(el) {
    this.keys = new Set(); this.h = {}; this.mouse = { x: 0, y: 0, seen: false }; this.touch = null; this.isTouch = false; this.stick = { x: 0, y: 0 }; this.rest = { x: 0, y: 0, k: 0 };
    addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || e.altKey) return; if (/^(Space|Arrow)/.test(e.code) && !/^(BUTTON|A)$/.test(document.activeElement?.tagName)) e.preventDefault(); if (e.repeat) return; this.keys.add(e.code); this.fire('key', e.code); });
    addEventListener('keyup', (e) => { this.keys.delete(e.code); this.fire('keyup', e.code); }); addEventListener('blur', () => this.keys.clear());
    const n = (e) => ({ x: (e.clientX / innerWidth) * 2 - 1, y: -((e.clientY / innerHeight) * 2 - 1) });
    el.addEventListener('pointerdown', (e) => { const p = n(e); this.isTouch = e.pointerType !== 'mouse'; if (this.isTouch) { if (!this.touch) this.touch = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, t: performance.now() }; else this.fire('second'); } else Object.assign(this.mouse, p, { seen: true }); this.fire('down', p, e); });
    addEventListener('pointermove', (e) => { const p = n(e); if (e.pointerType === 'mouse') { this.rest.k = Math.max(0, this.rest.k - Math.hypot(p.x - this.mouse.x, p.y - this.mouse.y) * 1.1); Object.assign(this.mouse, p, { seen: true }); } else if (this.touch?.id === e.pointerId) { this.touch.x = e.clientX; this.touch.y = e.clientY; } this.fire('move', p, e); });
    const up = (e) => { if (this.touch?.id === e.pointerId) { const t = this.touch; this.fire('swipe', { dx: (t.x - t.sx) / innerWidth, dy: -(t.y - t.sy) / innerHeight, ms: performance.now() - t.t }); this.touch = null; } this.fire('up', n(e), e); };
    addEventListener('pointerup', up); addEventListener('pointercancel', up); el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  on(name, fn) { (this.h[name] ??= []).push(fn); return this; }
  fire(name, ...a) { for (const f of this.h[name] || []) f(...a); }
  /** the pointer is still over the Play button when a game starts: let it count as the middle until the hand moves */
  recentre() { Object.assign(this.rest, { x: this.mouse.x, y: this.mouse.y, k: 1 }); }
  /** steering in [-1, 1] from keys, a floating touch stick, or the mouse position */
  steer({ mouse = true, radius = 64 } = {}) {
    const k = this.keys, s = this.stick; let x = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0), y = (k.has('ArrowUp') || k.has('KeyW') ? 1 : 0) - (k.has('ArrowDown') || k.has('KeyS') ? 1 : 0);
    if (x || y) this.keyed = performance.now();
    else if (this.touch) { x = clamp((this.touch.x - this.touch.sx) / radius, -1, 1); y = clamp(-(this.touch.y - this.touch.sy) / radius, -1, 1); }
    else if (mouse && this.mouse.seen && !this.isTouch && performance.now() - (this.keyed || 0) > 1200) { const dz = (v) => Math.sign(v) * clamp((Math.abs(v) - 0.05) / 0.6); const r = this.rest; x = dz(this.mouse.x - r.x * r.k); y = dz(this.mouse.y - r.y * r.k); }
    s.x = x; s.y = y; return s;
  }
}
