// Desi Arcade - a procedural walled city: painted facades, terraces, chhatris, a lake palace and a hill fort.
// Made by Parikshit Khanna.
import { THREE, Builder, Inst, Cull, std, lam, canvasTex, noiseTex, rng, lerp, clamp, smooth, U, TAU, GLSL } from './kit.js';

export const PINK_CITY = ['#e2876a', '#d8745a', '#e99f7b', '#f1b88f', '#c9664d', '#ecc7a0', '#f5d9b4', '#d88d7a', '#c97b62', '#f3e3c6', '#e8b25c', '#8fb0b4', '#efa58c'];

/* ------------------------------------------------------------ facade atlas */
// 4x4 tiles, one bay x one storey each. Bottom row: street level. Second canvas: where light shows at night.
function facades() {
  const S = 256, col = document.createElement('canvas'), glo = document.createElement('canvas'); col.width = col.height = glo.width = glo.height = S * 4;
  const c = col.getContext('2d'), g = glo.getContext('2d'), R = rng(42); g.fillStyle = '#000'; g.fillRect(0, 0, S * 4, S * 4);
  const both = (f) => { f(c); f(g); };
  const arch = (k, x, y, w, h, cusp = 0) => { k.beginPath(); k.moveTo(x, y + h); k.lineTo(x, y + h * 0.42); if (cusp) { const n = 5; for (let i = 0; i <= n; i++) { const a = Math.PI - (Math.PI * i) / n, px = x + w / 2 + (Math.cos(a) * w) / 2, py = y + h * 0.42 - Math.sin(a) * h * 0.4 * (i === n / 2 ? 1.1 : 1); if (i) k.quadraticCurveTo(px - (w / n) * 0.35, py + 4, px, py); } } else k.quadraticCurveTo(x + w * 0.02, y + h * 0.1, x + w / 2, y), k.quadraticCurveTo(x + w * 0.98, y + h * 0.1, x + w, y + h * 0.42); k.lineTo(x + w, y + h); k.closePath(); };
  const win = (x, y, w, h, o = {}) => {
    c.fillStyle = o.frame || 'rgba(255,250,240,1)'; arch(c, x - 11, y - 13, w + 22, h + 17, o.cusp); if (o.rect) { c.beginPath(); c.rect(x - 10, y - 10, w + 20, h + 14); } c.fill(); c.strokeStyle = 'rgba(90,40,30,.32)'; c.lineWidth = 3; c.stroke();
    both((k) => { if (o.rect) { k.beginPath(); k.rect(x, y, w, h); } else arch(k, x, y, w, h, o.cusp); const f = k.createLinearGradient(0, y, 0, y + h); if (k === c) { f.addColorStop(0, '#2a1418'); f.addColorStop(1, '#5b3430'); } else { f.addColorStop(0, '#fff'); f.addColorStop(1, '#b8b8b8'); } k.fillStyle = f; k.fill(); });
    if (o.jaali) both((k) => { k.save(); if (o.rect) { k.beginPath(); k.rect(x, y, w, h); } else arch(k, x, y, w, h, o.cusp); k.clip(); k.strokeStyle = k === c ? 'rgba(245,215,185,.85)' : '#000'; k.lineWidth = 3.5; for (let i = -h; i < w + h; i += 15) { k.beginPath(); k.moveTo(x + i, y); k.lineTo(x + i + h, y + h); k.moveTo(x + i + h, y); k.lineTo(x + i, y + h); k.stroke(); } k.restore(); });
    if (o.shut) { const sw = w * 0.5; both((k) => { k.fillStyle = k === c ? o.shut : '#000'; k.fillRect(x - sw * 0.72, y + h * 0.1, sw * 0.7, h * 0.9); k.fillRect(x + w + sw * 0.02, y + h * 0.1, sw * 0.7, h * 0.9); }); c.fillStyle = 'rgba(0,0,0,.2)'; for (let i = 0; i < 9; i++) { c.fillRect(x - sw * 0.72, y + h * (0.14 + i * 0.095), sw * 0.7, 3); c.fillRect(x + w + sw * 0.02, y + h * (0.14 + i * 0.095), sw * 0.7, 3); } }
    if (o.curtain) both((k) => { k.save(); arch(k, x, y, w, h, o.cusp); k.clip(); k.fillStyle = k === c ? o.curtain : '#777'; for (let i = 0; i < 6; i++) { k.globalAlpha = k === c ? 0.75 + (i % 2) * 0.25 : 1; k.fillRect(x + (i * w) / 6, y, w / 6 + 1, h * 0.72 + (i % 2) * 6); } k.restore(); });
    c.fillStyle = 'rgba(255,248,235,1)'; c.fillRect(x - 16, y + h, w + 32, 8); c.fillStyle = 'rgba(70,25,25,.4)'; c.fillRect(x - 16, y + h + 8, w + 32, 7);
  };
  const awn = (x, y, w, h) => { const f = c.createLinearGradient(0, y, 0, y + h); f.addColorStop(0, '#fff6e6'); f.addColorStop(1, '#d9b79a'); c.fillStyle = f; c.beginPath(); c.moveTo(x + 8, y); c.lineTo(x + w - 8, y); c.lineTo(x + w, y + h); c.lineTo(x, y + h); c.fill(); c.fillStyle = 'rgba(60,20,20,.38)'; c.fillRect(x, y + h, w, 12); };
  const rail = (y) => { both((k) => { k.strokeStyle = k === c ? '#fff3df' : '#000'; k.lineWidth = 6; k.beginPath(); k.moveTo(14, y); k.lineTo(242, y); k.stroke(); k.lineWidth = 4; for (let i = 20; i < 240; i += 15) { k.beginPath(); k.moveTo(i, y); k.lineTo(i, y + 44); k.stroke(); } }); c.fillStyle = 'rgba(255,244,225,1)'; c.fillRect(6, y + 44, 244, 11); c.fillStyle = 'rgba(60,20,20,.42)'; c.fillRect(6, y + 55, 244, 13); };
  const upper = [
    () => win(83, 70, 90, 130, { cusp: 1, jaali: 1 }), () => { win(42, 82, 64, 116, { cusp: 1 }); win(150, 82, 64, 116, { cusp: 1 }); }, () => win(88, 72, 80, 118, { rect: 1, shut: '#4f9a94' }), () => { win(84, 62, 88, 160, { cusp: 1, curtain: '#e0463f' }); rail(166); },
    () => { awn(50, 40, 156, 26); win(82, 84, 92, 116, { jaali: 1 }); }, () => { c.fillStyle = 'rgba(120,60,50,.22)'; arch(c, 92, 92, 72, 96, 0); c.fill(); c.strokeStyle = 'rgba(255,246,230,.95)'; c.lineWidth = 7; c.stroke(); }, () => { for (const x of [36, 104, 172]) win(x, 84, 48, 110, { cusp: 0 }); }, () => { awn(44, 34, 168, 24); win(82, 78, 92, 114, { rect: 1, jaali: 1 }); },
    () => { win(86, 86, 84, 110, { cusp: 1, shut: '#3f7fae' }); }, () => { win(84, 62, 88, 160, { rect: 1, curtain: '#f0b429' }); rail(166); }, () => { c.strokeStyle = 'rgba(255,248,232,.95)'; c.lineWidth = 6; for (const r of [54, 38, 20]) { c.beginPath(); c.arc(128, 128, r, 0, TAU); c.stroke(); } for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; c.beginPath(); c.moveTo(128 + Math.cos(a) * 20, 128 + Math.sin(a) * 20); c.lineTo(128 + Math.cos(a) * 54, 128 + Math.sin(a) * 54); c.stroke(); } }, () => win(80, 72, 96, 126, { cusp: 1, shut: '#8d3b30', jaali: 1 }),
  ];
  const street = [
    () => { both((k) => { k.fillStyle = k === c ? '#3b2226' : '#fff'; k.fillRect(34, 76, 188, 180); }); c.fillStyle = 'rgba(240,215,180,.55)'; for (const y of [120, 164, 208]) c.fillRect(40, y, 176, 6); for (let i = 0; i < 26; i++) { c.fillStyle = ['#e8b33c', '#d9503f', '#5ba36a', '#e9e2cf', '#b9549b'][i % 5]; c.fillRect(42 + (i % 9) * 19, 98 + Math.floor(i / 9) * 44, 14, 21); } for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#fff6e2' : '#e2503d'; c.beginPath(); c.moveTo(24 + i * 26, 46); c.lineTo(50 + i * 26, 46); c.lineTo(52 + i * 26, 84); c.lineTo(22 + i * 26, 84); c.fill(); } },
    () => { win(74, 58, 108, 198, { cusp: 1, frame: '#fff4de' }); c.fillStyle = '#2f7f86'; c.fillRect(80, 132, 46, 124); c.fillRect(130, 132, 46, 124); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(126, 132, 4, 124); },
    () => { c.fillStyle = '#a9b4b8'; c.fillRect(30, 72, 196, 184); c.fillStyle = 'rgba(0,0,0,.17)'; for (let y = 76; y < 256; y += 12) c.fillRect(30, y, 196, 4); c.fillStyle = '#2f5f9a'; c.fillRect(30, 40, 196, 32); c.fillStyle = '#ffe9a6'; for (let i = 0; i < 7; i++) c.fillRect(46 + i * 24, 50, 16, 12); },
    () => { c.fillStyle = 'rgba(140,70,55,.4)'; c.fillRect(0, 190, 256, 66); win(92, 96, 72, 84, { rect: 1, jaali: 1 }); },
  ];
  for (let v = 0; v < 16; v++) {
    const row = v >> 2, x = (v & 3) * S, y = (3 - row) * S; c.save(); g.save(); c.beginPath(); c.rect(x, y, S, S); c.clip(); g.beginPath(); g.rect(x, y, S, S); g.clip(); c.translate(x, y); g.translate(x, y); c.fillStyle = '#fbf6ee'; c.fillRect(0, 0, S, S);
    for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(120,70,50,${0.02 + R() * 0.05})`; c.fillRect(R() * S, R() * S * 0.6, 3 + R() * 20, 30 + R() * 160); } c.fillStyle = '#fffdf6'; c.fillRect(0, 0, S, 14); c.fillStyle = 'rgba(80,30,26,.36)'; c.fillRect(0, 14, S, 7);
    (row ? upper[(row - 1) * 4 + (v & 3)] : street[v & 3])(); c.restore(); g.restore();
  }
  const mk = (cv, srgb) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; return t; };
  return { col: mk(col, true), glo: mk(glo, false) };
}

let _fac;
export function buildingMaterial() {
  _fac ??= facades();
  return std({ roughness: 0.92 }, {
    key: 'facade', uniforms: { uFac: { value: _fac.col }, uFacG: { value: _fac.glo }, uNz: { value: noiseTex() } },
    vPars: 'attribute vec4 aDim; varying vec3 vB; varying float vSeed;',
    vBegin: `{ float sx = abs(normal.x); float ww = sx > .5 ? aDim.z : aDim.x; float bays = max(1., floor(ww / 3.1 + .5)), st = max(1., floor(aDim.y / 3.3 + .5)); float uu = sx > .5 ? .5 - position.z * sign(normal.x) : position.x * sign(normal.z) + .5; vB = vec3(uu * bays, position.y * st, step(.5, normal.y)); vSeed = aDim.w + sx * 3.1 + (normal.x + normal.z) * 1.7; }`,
    fPars: 'uniform sampler2D uFac, uFacG, uNz; varying vec3 vB; varying float vSeed; float vLit = 0.; float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }',
    fColor: `if (vB.z < .5) { vec2 cell = floor(vB.xy), f = clamp(fract(vB.xy), .006, .994); float h = h21(cell + floor(vSeed * 97.) * vec2(.37, .73)); float row = cell.y < .5 ? 0. : 1. + floor(h * 2.999); vec2 at = (vec2(floor(fract(h * 71.3) * 3.999), row) + f) * .25; vec2 dx = dFdx(vB.xy) * .25, dy = dFdy(vB.xy) * .25;
        diffuseColor.rgb *= textureGrad(uFac, at, dx, dy).rgb * mix(.6, 1., smoothstep(-1., 8., vWP.y)); vLit = textureGrad(uFacG, at, dx, dy).r * step(.38, fract(h * 13.7)) * (.45 + fract(h * 29.1)); }
      else { float n = texture2D(uNz, vWP.xz * .045).g; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .47, .38), .5) * (.68 + n * .5); }`,
    fEmissive: 'totalEmissiveRadiance += vec3(1., .56, .2) * vLit * uGlow * 2.6;',
  });
}

/* ------------------------------------------------------------------ props */
const chhatri = (col = '#fff1dc') => { const b = new Builder(); b.box(3, 0.35, 3, col, 0, 0.17, 0); for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) b.cyl(0.13, 0.17, 2.1, col, x * 1.15, 1.35, z * 1.15, { n: 6 }); b.box(3.3, 0.16, 3.3, col, 0, 2.46, 0); b.lathe([[1.45, 0], [1.5, 0.35], [1.25, 0.95], [0.7, 1.45], [0.18, 1.75], [0, 1.8]], col, 0, 2.52, 0, { n: 12 }); b.cone(0.12, 0.9, '#ffcf5a', 0, 4.7, 0, { n: 6 }); return b.geometry(); };
const parapet = () => { const b = new Builder(), c = '#ffffff'; for (const s of [-1, 1]) { b.box(1, 0.75, 0.035, c, 0, 0.37, s * 0.4825); b.box(0.035, 0.75, 1, c, s * 0.4825, 0.37, 0); for (let i = 0; i < 6; i++) { const t = -0.42 + i * 0.168; b.box(0.085, 0.5, 0.034, c, t, 0.98, s * 0.4825); b.box(0.034, 0.5, 0.085, c, s * 0.4825, 0.98, t); } } return b.geometry(); };
/** the same parapet for buildings far away: only the faces that can be seen from there */
const farParapet = () => { const b = new Builder(), q = (w, h, x, y, z, ry) => b.add(new THREE.PlaneGeometry(w, h).rotateY(ry).translate(x, y, z), '#ffffff', 0, 0, 0); for (const s of [-1, 1]) for (const [ry, o] of [[s > 0 ? 0 : Math.PI, 0.5], [s > 0 ? Math.PI : 0, 0.465]]) { q(1, 0.75, 0, 0.37, s * o, ry); q(1, 0.75, s * o, 0.37, 0, ry + Math.PI / 2); for (let i = 0; i < 6; i++) { const t = -0.42 + i * 0.168; q(0.085, 0.5, t, 0.98, s * o, ry); q(0.085, 0.5, s * o, 0.98, t, ry + Math.PI / 2); } } return b.geometry(); };
const tank = () => { const b = new Builder(); b.box(2.6, 2.3, 2.4, '#f2ddc4', 0, 1.15, 0); b.box(2.9, 0.2, 2.7, '#fff4e2', 0, 2.36, 0); b.box(0.9, 1.6, 0.06, '#3d7f88', 0.4, 0.85, 1.22); b.cyl(0.62, 0.66, 1.25, '#1f2227', -0.45, 3.05, 0, { n: 12 }); b.cyl(0.3, 0.6, 0.22, '#2a2e34', -0.45, 3.78, 0, { n: 12 }); return b.geometry(); };
const laundry = () => { const b = new Builder(), C = ['#e8413c', '#f6c445', '#2a9d8f', '#f4f1ea', '#7b4bb3', '#ef7fa5', '#2e6fb7']; for (const x of [-3, 3]) b.cyl(0.05, 0.05, 2.4, '#7a5a48', x, 1.2, 0, { n: 5 }); b.box(6, 0.03, 0.03, '#333', 0, 2.3, 0); for (let i = 0; i < 7; i++) b.box(0.66, 0.8 + (i % 3) * 0.35, 0.03, C[i], -2.5 + i * 0.83, 1.86 - (i % 3) * 0.17, 0); return b.geometry(); };
export const personGeo = () => { const b = new Builder(); b.cyl(0.17, 0.36, 0.95, '#ffffff', 0, 0.48, 0, { n: 8 }); b.cyl(0.24, 0.2, 0.55, '#ffffff', 0, 1.15, 0, { n: 8 }); b.ball(0.2, '#9b6242', 0, 1.62, 0, { n: 8 }); b.ball(0.215, '#1c1214', 0, 1.69, -0.03, { n: 8, s: [1, 0.8, 1] }); b.rod([0.22, 1.32, 0], [0.42, 1.95, 0.05], 0.065, '#9b6242'); b.rod([-0.22, 1.32, 0], [-0.42, 1.92, 0.05], 0.065, '#9b6242'); return b.geometry(); };
const tree = () => { const b = new Builder(), R = rng(4); b.cyl(0.22, 0.36, 3, '#6b4a35', 0, 1.5, 0, { n: 6 }); for (let i = 0; i < 6; i++) { const a = R() * TAU, r = R() * 1.5; b.ball(1.3 + R() * 0.9, ['#5f8a3a', '#6f9a42', '#4d7634'][i % 3], Math.cos(a) * r, 3.6 + R() * 1.9, Math.sin(a) * r, { n: 7, bot: 0.55, top: 1.15 }); } return b.geometry(); };
const palm = () => { const b = new Builder(); b.cyl(0.14, 0.26, 7, '#8a6a4c', 0, 3.5, 0, { n: 6 }); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; b.push(0, 7, 0, 0, a, 0); b.add(new THREE.PlaneGeometry(0.7, 3.2, 1, 3).rotateX(-1.25).translate(0, -0.35, 1.5), '#5f8f3c', 0, 0, 0); b.pop(); } return b.geometry(); };

/** A layered honeycomb palace front, in the spirit of Jaipur's wind palace. */
function windPalace() {
  const b = new Builder(), wall = '#ffffff', trim = '#fff3e2', dark = '#5a2a2a'; const tiers = [[46, 8, 13], [42, 7.4, 12], [34, 6.8, 9], [22, 6.2, 6], [12, 5.6, 3]]; let y = 0;
  tiers.forEach(([w, h, n], t) => {
    b.box(w, h, 5 - t * 0.6, wall, 0, y + h / 2, -t * 0.25, { bot: 0.82 }); b.box(w + 0.8, 0.4, 5.6 - t * 0.6, trim, 0, y + h, -t * 0.25);
    for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * (w / n), z = 2.7 - t * 0.55; b.cyl(1.25, 1.25, h * 0.62, wall, x, y + h * 0.45, z, { n: 6 }); b.dome(1.32, trim, x, y + h * 0.76, z, { n: 6, s: [1, 0.72, 1] }); b.cone(0.1, 0.8, '#ffd36a', x, y + h * 0.76 + 1.2, z, { n: 4 }); for (const [dx, dz, ry] of [[0, 1.1, 0], [0.95, 0.55, 1.047], [-0.95, 0.55, -1.047]]) b.box(0.62, h * 0.3, 0.06, dark, x + dx, y + h * 0.47, z + dz, { r: [0, ry, 0], glow: 9 }); b.box(2.5, 0.22, 1.5, trim, x, y + h * 0.18, z); }
    y += h;
  });
  for (const s of [-1, 1]) for (const [x, yy] of [[21, 8], [17, 15.4], [10.5, 22.2]]) { b.dome(1.7, trim, s * x, yy, 0, { n: 10, s: [1, 1.1, 1] }); b.cone(0.12, 1.1, '#ffd36a', s * x, yy + 2.3, 0, { n: 4 }); }
  b.dome(2.6, trim, 0, y, 0, { n: 12, s: [1, 1.15, 1] }); b.cone(0.16, 1.8, '#ffd36a', 0, y + 3.8, 0, { n: 5 }); return b.geometry();
}
/** The palace that seems to float on the lake. */
function lakePalace() {
  const b = new Builder(), c = '#f7cf9c', t = '#fff0d6', d = '#5a2f2a'; b.box(64, 3, 44, '#c99a72', 0, 0.4, 0); const tiers = [[56, 9, 36, 1.9], [44, 8, 27, 10.9], [26, 6, 16, 18.9]];
  tiers.forEach(([w, h, dp, y], k) => { b.box(w, h, dp, c, 0, y + h / 2, 0, { bot: 0.85 }); b.box(w + 1.2, 0.6, dp + 1.2, t, 0, y + h, 0); const n = Math.round(w / 4); for (const s of [-1, 1]) { for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * (w / n); b.box(1.7, h * 0.52, 0.2, d, x, y + h * 0.45, (s * dp) / 2 + s * 0.06, { glow: 9 }); b.dome(0.86, d, x, y + h * 0.7, (s * dp) / 2 + s * 0.02, { n: 8, s: [1, 1, 0.2], glow: 9 }); } const m = Math.round(dp / 4.4); for (let i = 0; i < m; i++) b.box(0.2, h * 0.52, 1.7, d, (s * w) / 2 + s * 0.06, y + h * 0.45, (i - (m - 1) / 2) * (dp / m), { glow: 9 }); }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const x = sx * (w / 2 - 2), z = sz * (dp / 2 - 2), r = 2.6 - k * 0.3; for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; b.cyl(0.18, 0.18, 2.6, t, x + Math.cos(a) * r * 0.8, y + h + 1.6, z + Math.sin(a) * r * 0.8, { n: 5 }); } b.cyl(r * 1.15, r * 1.15, 0.3, t, x, y + h + 3, z, { n: 10 }); b.lathe([[r, 0], [r * 1.05, 0.6], [r * 0.8, 1.7], [r * 0.3, 2.6], [0, 3]], t, x, y + h + 3.1, z, { n: 12 }); b.cone(0.16, 1.6, '#ffd36a', x, y + h + 6.7, z, { n: 5 }); } });
  b.lathe([[5, 0], [5.4, 1.4], [4.3, 4], [1.8, 6.4], [0, 7.4]], t, 0, 25.2, 0, { n: 16 }); b.cone(0.3, 3, '#ffd36a', 0, 33.8, 0, { n: 6 }); return b.geometry();
}

/* ------------------------------------------------------------------- water */
export function lakeMaterial(sky) {
  return new THREE.ShaderMaterial({ uniforms: { ...U, ...sky, uNz: { value: noiseTex() } },
    vertexShader: 'varying vec3 vWP; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vWP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vWP; uniform sampler2D uNz; uniform float uTime, uGlow; uniform vec3 uZen, uMid, uSunCol; ${GLSL.fog}
      void main(){ vec3 V = normalize(vWP - cameraPosition); float d = length(vWP - cameraPosition); vec2 p = vWP.xz; float t = uTime;
        vec2 n = (texture2D(uNz, p * .021 + vec2(t * .011, t * .007)).rg - .5) + (texture2D(uNz, p * .074 + vec2(-t * .021, t * .016)).gr - .5) * .6 + (texture2D(uNz, p * .23 + vec2(t * .05, -t * .04)).rg - .5) * .8; n *= 1.15 / (1. + d * .006);
        vec3 N = normalize(vec3(n.x * .3, 1., n.y * .3)); vec3 R = reflect(V, N); R.y = abs(R.y); float s = max(dot(R, uSunDir), 0.);
        vec3 hor = uFogCol + uFogSun * pow(s, 5.); vec3 sky = mix(hor, uMid, smoothstep(0., .3, R.y)); sky = mix(sky, uZen, smoothstep(.2, .9, R.y));
        float F = .03 + .97 * pow(1. - max(dot(-V, N), 0.), 5.); vec3 deep = mix(vec3(.015, .15, .19), uFogCol * .16, .35) * (1. - uGlow * .7); vec3 c = mix(deep, sky, F * .92);
        c += uSunCol * (pow(s, 420.) * 9. + pow(s, 60.) * .22) * smoothstep(0., .04, uSunDir.y + .05); gl_FragColor = vec4(airlight(c, vWP), 1.); }` });
}

/* -------------------------------------------------------------------- sky */
export function skyDome({ far = 2400 } = {}) {
  const uniforms = { ...U, uNz: { value: noiseTex() }, uZen: { value: new THREE.Color('#2b67a8') }, uMid: { value: new THREE.Color('#e9b48a') }, uSunCol: { value: new THREE.Color(3, 2, 1) }, uCloudLit: { value: new THREE.Color('#ffe6c4') }, uCloudDark: { value: new THREE.Color('#b98a98') }, uStars: { value: 0 }, uCloud: { value: 0.5 }, uDisc: { value: 1 } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(far, 40, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 vD; uniform sampler2D uNz; uniform float uTime, uStars, uCloud, uDisc; uniform vec3 uZen, uMid, uSunCol, uSunDir, uFogCol, uFogSun, uCloudLit, uCloudDark;
      float cl(vec2 p){ float a = texture2D(uNz, p).r; a += (texture2D(uNz, p * 2.7 + .31).r - .5) * .55; a += (texture2D(uNz, p * 7.1 + .7).g - .5) * .3; return a; }
      void main(){ vec3 d = normalize(vD); float h = max(d.y, 0.), s = max(dot(d, uSunDir), 0.); vec3 hor = uFogCol + uFogSun * pow(s, 5.);
        vec3 c = mix(hor, uMid, smoothstep(0., .3, h)); c = mix(c, uZen, smoothstep(.16, .8, h));
        if (uStars > .01) { vec2 q = d.xz / (1. + d.y) * 3.; vec4 n = texture2D(uNz, q * 1.3); float st = step(.985, n.a) * smoothstep(.02, .3, h); vec2 cell = fract(q * 1.3 * 256.) - .5; c += st * smoothstep(.45, .1, length(cell)) * uStars * (1.2 + sin(uTime * 2. + n.g * 60.)) * vec3(.9, .95, 1.1); }
        c += uSunCol * (pow(s, 1600.) * 22. * uDisc + pow(s, 90.) * .5 + pow(s, 9.) * .2);
        if (d.y > .008) { vec2 p = d.xz / (d.y + .16) * .085 + vec2(uTime * .0011, uTime * .0005); float a = cl(p); float k = smoothstep(1. - uCloud, 1.32 - uCloud, a + .16); vec2 sd = normalize(uSunDir.xz + 1e-4) * .016; float lit = clamp((a - cl(p + sd)) * 3.2 + .56, 0., 1.); vec3 cc = mix(uCloudDark, uCloudLit, lit) + uSunCol * pow(s, 14.) * .4 * (1. - k * .6); c = mix(c, cc, k * smoothstep(.008, .13, d.y) * .9); }
        gl_FragColor = vec4(c, 1.); }` }));
  m.frustumCulled = false; m.renderOrder = 10; return { mesh: m, u: uniforms }; // drawn after the city, so hidden sky pixels cost nothing
}

/* -------------------------------------------------------------- the whole city */
export function buildCity(scene, { seed = 5, R = 520, detail = 270, pitch = 17, palette = PINK_CITY, lake = true, keep = () => true, sky, hills = true, landmarks = true, crowd = 260, treeN = 260, minH = 2, maxH = 5 } = {}) {
  const Rn = rng(seed), root = new THREE.Group(); scene.add(root); const list = [], inLake = (x, z, m = 0) => lake && ((x - 10) / (205 + m)) ** 2 + ((z + 330) / (175 + m)) ** 2 < 1;
  const n = Math.ceil(R / pitch);
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
    const x = i * pitch + Math.floor((i + 900) / 4) * 5 - 1127 + Rn.range(-1.2, 1.2), z = j * pitch + Math.floor((j + 900) / 3) * 5.5 - 1650 + Rn.range(-1.2, 1.2), r = Math.hypot(x, z); if (r > R || inLake(x, z, 14) || Rn() < 0.05) continue;
    const w = Rn.range(11, pitch - 1.2), d = Rn.range(11, pitch - 1.2), h = Rn.int(minH, maxH) * 3.3 + Rn.range(-0.2, 0.3) + (Rn() < 0.05 ? 6.6 : 0); if (!keep(x, z, Math.max(w, d) * 0.5)) continue; list.push({ x, z, w, d, h, r, seed: Rn(), color: Rn.pick(palette) });
  }
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0); const dim = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 4), 4); box.setAttribute('aDim', dim); const B = new Inst(box, buildingMaterial(), list.length);
  list.forEach((b, i) => { B.put(b.x, 0, b.z, { sx: b.w, sy: b.h, sz: b.d, color: b.color }); dim.setXYZW(i, b.w, b.h, b.d, b.seed); }); root.add(B.done().mesh);
  const prop = std({ vertexColors: true, roughness: 0.9 }, { glow: true, key: 'prop' }), near = list.filter((b) => b.r < detail), P = new Inst(parapet(), prop, near.length), P2 = new Inst(farParapet(), prop, near.length), C = new Inst(chhatri(), prop, 190), T = new Inst(tank(), prop, 320), L = new Inst(laundry(), std({ vertexColors: true, side: THREE.DoubleSide }, { glow: true, key: 'cloth', vWorld: 'wp4.x += sin(uTime * 2.2 + wp4.x * .8 + wp4.z) * .12 * (1. - step(2.2, position.y));' }), 120);
  const uCheer = { value: 0 }, F = new Inst(personGeo(), std({ vertexColors: true }, { glow: true, key: 'crowd', uniforms: { uCheer }, vPars: 'uniform float uCheer;', vWorld: 'float ph = fract(sin(dot(instanceMatrix[3].xz, vec2(12.98, 78.23))) * 43758.5) * 6.28; float hop = abs(sin(uTime * (5. + ph * .4) + ph)); float rise = smoothstep(0., 1., clamp(uCheer * 1.7 - ph * .16, 0., 1.)); wp4.y += hop * (.08 + uCheer * .95) + rise * hop * .34; wp4.x += sin(uTime * 3. + ph) * .06 * position.y;' }), crowd), wear = ['#e8413c', '#f6b93b', '#2a9d8f', '#8e44ad', '#ef7fa5', '#2e6fb7', '#f4f1ea', '#e67e22', '#27ae60', '#d63384'];
  for (const b of near) {
    P.put(b.x, b.h, b.z, { sx: b.w + 0.3, sz: b.d + 0.3, color: b.color }); const q = Rn(); if (q < 0.26) C.put(b.x + (b.w / 2 - 2.3) * Rn.sign(), b.h, b.z + (b.d / 2 - 2.3) * Rn.sign(), { color: Rn() < 0.6 ? b.color : '#fff3df' }); else if (q < 0.68) T.put(b.x + (b.w / 2 - 2.4) * Rn.sign(), b.h, b.z + (b.d / 2 - 2.4) * Rn.sign(), { ry: Rn.int(0, 3) * (Math.PI / 2), color: b.color });
    if (Rn() < 0.3) L.put(b.x + Rn.range(-2, 2), b.h, b.z + Rn.range(-3, 3), { ry: Rn() * 3 }); if (Rn() < 0.55) for (let k = Rn.int(1, 4); k--;) F.put(b.x + Rn.range(-0.38, 0.38) * b.w, b.h, b.z + Rn.range(-0.38, 0.38) * b.d, { ry: Rn() * TAU, s: Rn.range(0.85, 1.1), color: Rn.pick(wear) });
  }
  for (const k of [P, P2, C, T, L, F]) root.add(k.done().mesh);
  const nz = noiseTex(), ground = new THREE.Mesh(new THREE.CircleGeometry(hills ? 1700 : R + 200, 64).rotateX(-Math.PI / 2), std({ color: '#b98a66', roughness: 1 }, { key: 'ground', uniforms: { uNz: { value: nz } }, fPars: 'uniform sampler2D uNz;', fColor: 'diffuseColor.rgb *= .62 + texture2D(uNz, vWP.xz * .012).r * .7; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.24, .32, .1), smoothstep(.5, .75, texture2D(uNz, vWP.xz * .0031).r) * .5);' })); ground.receiveShadow = true; root.add(ground);
  const tr = new Inst(tree(), lam({ vertexColors: true }, { glow: true, key: 'tree' }), treeN), pm = new Inst(palm(), lam({ vertexColors: true, side: THREE.DoubleSide }, { glow: true, key: 'tree' }), 70);
  for (let i = 0; i < treeN * 6 && tr.mesh.count < treeN; i++) { const x = Rn.range(-R, R), z = Rn.range(-R, R); if (inLake(x, z, 6) || !keep(x, z, 3) || list.some((b) => Math.abs(b.x - x) < b.w / 2 + 1.5 && Math.abs(b.z - z) < b.d / 2 + 1.5)) continue; tr.put(x, 0, z, { ry: Rn() * TAU, s: Rn.range(0.9, 1.9) }); }
  if (lake) for (let i = 0; i < 70; i++) { const a = Rn() * TAU, m = Rn.range(4, 12); pm.put(10 + Math.cos(a) * (205 + m), 0, -330 + Math.sin(a) * (175 + m), { ry: Rn() * TAU, s: Rn.range(0.8, 1.3) }); }
  root.add(tr.done().mesh, pm.done().mesh);
  if (lake) {
    const w = new THREE.Mesh(new THREE.CircleGeometry(1, 72).rotateX(-Math.PI / 2).scale(212, 1, 182), lakeMaterial({ uZen: sky.u.uZen, uMid: sky.u.uMid, uSunCol: sky.u.uSunCol })); w.position.set(10, 0.35, -330); root.add(w);
    const p = new THREE.Mesh(lakePalace(), prop); p.position.set(-34, 0, -318); p.rotation.y = 0.22; p.castShadow = true; root.add(p);
  }
  if (landmarks) { const wp = new THREE.Mesh(windPalace(), std({ vertexColors: true, color: '#e8876a' }, { glow: true, key: 'prop' })); wp.position.set(118, 0, -96); wp.rotation.y = -0.85; wp.castShadow = wp.receiveShadow = true; root.add(wp); }
  let hillY = () => 0;
  if (hills) {
    const D = nz.image.data, sm = (x, z) => { const X = ((x * 0.16) % 256 + 256) % 256, Z = ((z * 0.16) % 256 + 256) % 256, ix = X | 0, iz = Z | 0, fx = X - ix, fz = Z - iz, at = (a, b) => D[(((b & 255) << 8) + (a & 255)) * 4] / 255; return lerp(lerp(at(ix, iz), at(ix + 1, iz), fx), lerp(at(ix, iz + 1), at(ix + 1, iz + 1), fx), fz); };
    hillY = (x, z) => { const r = Math.hypot(x, z), up = smooth(560, 900, r) * (1 - 0.35 * smooth(1300, 1700, r)); return up * (22 + 215 * Math.pow(clamp(sm(x, z) * 1.15), 2) + 60 * Math.pow(1 - Math.abs(sm(x * 2.3 + 90, z * 2.3) * 2 - 1), 2) + 30 * sm(x * 5.3, z * 5.3)) - 1; };
    const g = new THREE.RingGeometry(540, 1700, 220, 40).rotateX(-Math.PI / 2), pa = g.attributes.position, ca = new Float32Array(pa.count * 3), c1 = new THREE.Color('#a8794f'), c2 = new THREE.Color('#6f7a3d'), cc = new THREE.Color();
    for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), z = pa.getZ(i), y = hillY(x, z); pa.setY(i, y); cc.lerpColors(c2, c1, clamp(sm(x * 3, z * 3) * 1.3)); ca.set([cc.r, cc.g, cc.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(ca, 3)); g.computeVertexNormals(); root.add(new THREE.Mesh(g, lam({ vertexColors: true }, { key: 'hill', uniforms: { uNz: { value: nz } }, fPars: 'uniform sampler2D uNz;', fColor: 'float hr = texture2D(uNz, vWP.xz * .0052 + vWP.y * .003).b, hs = texture2D(uNz, vWP.xz * .021).g, ht = texture2D(uNz, vWP.xz * .083).a; diffuseColor.rgb *= .42 + hr * .75; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.13, .17, .055), smoothstep(.44, .62, hs) * (.45 + .4 * ht)); diffuseColor.rgb *= .8 + .4 * hs;' })));
    // the hill fort: walls and bastions that follow the ridge
    const f = new Builder(), wall = '#e9bd8a', pts = []; for (let i = 0; i <= 13; i++) { const a = lerp(-2.62, -2.02, i / 13); let best = [0, 0, -1]; for (let r = 700; r < 1000; r += 20) { const x = Math.cos(a) * r, z = Math.sin(a) * r, y = hillY(x, z); if (y > best[2]) best = [x, z, y]; } pts.push(best); }
    pts.forEach(([x, z, y], i) => { f.cyl(9, 10.5, 30, wall, x, y + 5, z, { n: 10, bot: 0.8 }); f.cyl(10, 10, 2, '#f6d9ae', x, y + 20.5, z, { n: 10 }); if (i % 3 === 1) { f.box(26, 22, 20, wall, x + 4, y + 24, z - 6); f.lathe([[7, 0], [7.5, 2.5], [5, 6.5], [0, 10]], '#fff0d4', x + 4, y + 35, z - 6, { n: 12 }); for (let k = 0; k < 4; k++) f.box(2.4, 5, 0.4, '#5a2f2a', x - 5 + k * 6, y + 26, z + 4.2, { glow: 9 }); } const q = pts[i + 1]; if (q) { const L = Math.hypot(q[0] - x, q[1] - z); f.box(L, 22, 5, wall, (x + q[0]) / 2, (y + q[2]) / 2 + 3, (z + q[1]) / 2, { r: [0, -Math.atan2(q[1] - z, q[0] - x), 0], bot: 0.75 }); } });
    root.add(new THREE.Mesh(f.geometry(), prop));
  }
  const grid = new Map(), key = (x, z) => `${Math.floor(x / 24)},${Math.floor(z / 24)}`; for (const b of list) { const k = key(b.x, b.z); (grid.get(k) || grid.set(k, []).get(k)).push(b); }
  /** a terrace close to (x, z), for tying kite strings to */
  const roofNear = (x, z) => { for (let r = 0; r < 5; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const c = grid.get(`${Math.floor(x / 24) + i},${Math.floor(z / 24) + j}`); if (c) return c[0]; } return list[0]; };
  let cull; const mk = () => new Cull([{ inst: B }, { inst: P, lite: P2, near: 135 }, { inst: C }, { inst: T, far: 420 }, { inst: L, far: 330 }, { inst: F, far: 260 }, { inst: tr }, ...(lake ? [{ inst: pm }] : [])]);
  return { root, list, roofNear, uCheer, prop, hillY, inLake, crowd: F, get cull() { return (cull ??= mk()); } };
}
