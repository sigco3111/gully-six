// GULLY SIX - the lane: painted houses with windows worth breaking, and jointed characters who play in it.
// Made by Parikshit Khanna.
import { THREE, V3, TAU, Builder, Inst, std, canvasTex, fitText, noiseTex, rng, lerp, clamp } from './shared/kit.js';
import { VEH } from './vehicles.js';

export const HALF = 3.5, END = -40;
const CLOTH = ['#e8413c', '#f6b93b', '#2a9d8f', '#8e44ad', '#ef7fa5', '#2e6fb7', '#f4f1ea', '#e67e22', '#27ae60', '#d63384'];

/* ------------------------------------------------------------------- signs */
const SIGNS = [
  ['PARIKSHIT KHANNA', '#7a1030', '#ffd64a', 'PRESENTS'], ['यहाँ क्रिकेट खेलना मना है', '#f4ecd8', '#c4162a', 'NO CRICKET HERE'], ['SHARMA KIRANA', '#1c56a8', '#ffe04a', 'GENERAL STORE'], ['DESI ARCADE', '#101a3a', '#39e6ff', 'by Parikshit Khanna'],
  ['पतंग', '#ff7a1a', '#fff6e0', 'KITE FIGHT TODAY'], ['TUK TUK TURBO', '#ffc400', '#14141a', 'THODA ADJUST KARO'], ['चाय', '#0d6e4c', '#fff2c0', 'ONLY ₹10'], ['MOHALLA CUP', '#c4162a', '#fff', 'FINAL TODAY 5 PM'],
  ['PINTU CLASSES', '#5a2a8a', '#ffe04a', 'MATHS & CRICKET'], ['TAILOR', '#0f7a8a', '#fff', 'SUITS IN ONE DAY'], ['STD ISD PCO', '#ffd000', '#b01020', 'XEROX'], ['आम', '#2f8a3a', '#ffe04a', 'SWEET MANGOES'],
];
export const signTex = () => canvasTex(2048, 768, (g) => { g.textAlign = 'center'; g.textBaseline = 'middle'; SIGNS.forEach(([t, bg, fg, sub], i) => { const x = (i % 4) * 512, y = Math.floor(i / 4) * 256; g.save(); g.beginPath(); g.rect(x, y, 512, 256); g.clip(); g.translate(x + 256, y + 128); g.fillStyle = bg; g.fillRect(-256, -128, 512, 256); g.strokeStyle = fg; g.lineWidth = 7; g.strokeRect(-238, -110, 476, 220); const f = (n) => `700 ${n}px "Baloo 2", sans-serif`; fitText(g, t, f, 150, 440); g.fillStyle = fg; g.fillText(t, 0, -18); g.font = f(44); g.fillText(sub, 0, 74); g.globalAlpha = 0.12; g.fillStyle = '#3a2010'; for (let k = 0; k < 40; k++) g.fillRect(Math.sin(k * 91.7 + i) * 250, Math.cos(k * 37.3) * 125, 3 + (k % 7) * 5, 2 + (k % 3)); g.restore(); }); });
const cell = (i) => { const c = i % 4, r = Math.floor(i / 4); return [c / 4 + 0.003, 1 - (r + 1) / 3 + 0.004, (c + 1) / 4 - 0.003, 1 - r / 3 - 0.004]; };
export const muralTex = () => canvasTex(1536, 896, (g, w, h) => { // the end wall every lane team paints for itself
  const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, '#1f9fb0'); f.addColorStop(1, '#0f6f86'); g.fillStyle = f; g.fillRect(0, 0, w, h); g.save(); g.translate(w / 2, h * 0.56); for (let i = 0; i < 24; i++) { g.rotate(TAU / 24); g.fillStyle = i % 2 ? 'rgba(255,212,74,.9)' : 'rgba(255,150,50,.9)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(-64, -560); g.lineTo(64, -560); g.fill(); } g.fillStyle = '#e3175f'; g.beginPath(); g.arc(0, 0, 250, 0, TAU); g.fill(); g.strokeStyle = '#fff6e0'; g.lineWidth = 14; g.beginPath(); g.arc(0, 0, 226, 0, TAU); g.stroke(); g.restore();
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff6e0'; g.font = '700 420px "Baloo 2", sans-serif'; g.fillText('6', w / 2, h * 0.6); g.lineJoin = 'round'; g.strokeStyle = '#0a2f42'; g.lineWidth = 26; g.font = '700 128px "Baloo 2", sans-serif'; for (const [t, x, y] of [['गली सिक्स', w * 0.2, 130], ['GULLY SIX', w * 0.8, 130]]) { g.strokeText(t, x, y, w * 0.38); g.fillText(t, x, y, w * 0.38); } g.lineWidth = 18; g.font = '700 74px "Baloo 2", sans-serif'; g.strokeText('PARIKSHIT KHANNA XI', w / 2, h - 62); g.fillText('PARIKSHIT KHANNA XI', w / 2, h - 62);
  g.strokeStyle = '#fff'; g.lineWidth = 15; g.lineCap = 'round'; for (const x of [w * 0.12, w * 0.88]) { for (const d of [-46, 0, 46]) { g.beginPath(); g.moveTo(x + d, h - 60); g.lineTo(x + d, h - 420); g.stroke(); } g.beginPath(); g.moveTo(x - 62, h - 430); g.lineTo(x + 62, h - 430); g.stroke(); }
  g.globalAlpha = 0.16; for (let i = 0; i < 240; i++) { g.fillStyle = i % 2 ? '#00181f' : '#fff'; g.fillRect((Math.sin(i * 12.9898) * 43758.5 % 1 + 1) % 1 * w, (Math.sin(i * 78.233) * 12543.1 % 1 + 1) % 1 * h, 4 + (i % 9) * 9, 2 + (i % 4)); }
});
export const jerseyTex = (name, num) => canvasTex(512, 512, (g, w, h) => { g.clearRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffd64a'; g.font = '700 108px Teko, sans-serif'; g.fillText(name, w / 2, 96, w - 24); g.fillStyle = '#fff'; g.font = '700 400px Teko, sans-serif'; g.fillText(num, w / 2, 330); });

/* ------------------------------------------------------------------ houses */
const WALLS = ['#2fb3ad', '#f2a23c', '#e7657f', '#4c8ed8', '#f0dcb4', '#86c05c', '#b27ad4', '#ef8a5c', '#f3c84c', '#5cb8d8'], SHUT = ['#1f5f8a', '#8a2f3a', '#1f7a5a', '#7a4a20', '#5a2f7a'];
function house(b, sg, wins, R, side, z0, w, h, col, kind) {
  const zc = z0 - w / 2, wz = (lx) => (side < 0 ? zc - lx : zc + lx), trim = '#fdf3e0', shut = R.pick(SHUT); for (const k of [b, sg]) k.push(side * HALF, 0, zc, 0, side < 0 ? Math.PI / 2 : -Math.PI / 2, 0);
  b.box(w, h, 9, col, 0, h / 2, -4.5, { bot: 0.7 }).box(w, 0.5, 9.14, '#8f7d6e', 0, 0.25, -4.5).box(w + 0.02, 0.2, 9.56, trim, 0, h, -4.5).box(w, 0.8, 0.18, col, 0, h + 0.5, 0.02).box(w + 0.06, 0.1, 0.34, trim, 0, h + 0.94, 0.02); for (let i = 0; i < Math.round(w / 0.5); i++) b.box(0.2, 0.42, 0.2, '#5a3a34', -w / 2 + 0.3 + i * 0.5, h + 0.48, 0.03, { s: [1, 1, 1] });
  const bay = w / 3, floors = Math.max(1, Math.round((h - 3.3) / 3)), pot = (x, y, z, k = 1) => { b.cyl(0.13 * k, 0.09 * k, 0.2 * k, '#c4643c', x, y + 0.1 * k, z, { n: 8 }); for (let i = 0; i < 5; i++) b.ball(0.11 * k, i % 2 ? '#3f8a3a' : '#5aa548', x + Math.cos(i * 2.4) * 0.09 * k, y + (0.27 + (i % 3) * 0.06) * k, z + Math.sin(i * 2.4) * 0.09 * k, { n: 6 }); if (R() < 0.6) for (let i = 0; i < 4; i++) b.ball(0.04 * k, R.pick(['#ff4f7d', '#ffd23f', '#fff']), x + Math.cos(i * 1.7) * 0.15 * k, y + 0.42 * k, z + Math.sin(i * 1.7) * 0.13 * k, { n: 5 }); };
  const win = (x, y, ww, hh, o = {}) => {
    b.box(ww, hh, 0.06, '#1d1418', x, y, 0.0); b.box(ww + 0.26, 0.13, 0.18, trim, x, y + hh / 2 + 0.06, 0.07).box(0.13, hh, 0.18, trim, x - ww / 2 - 0.06, y, 0.07).box(0.13, hh, 0.18, trim, x + ww / 2 + 0.06, y, 0.07).box(ww + 0.5, 0.1, 0.34, trim, x, y - hh / 2 - 0.05, 0.14); b.box(0.045, hh, 0.07, trim, x, y, 0.09).box(ww, 0.045, 0.07, trim, x, y + hh * 0.16, 0.09);
    if (!o.plain) { b.box(ww + 0.8, 0.07, 0.62, '#b4553a', x, y + hh / 2 + 0.36, 0.28, { r: [0.3, 0, 0] }); for (const s of [-1, 1]) { b.box(ww * 0.48, hh + 0.06, 0.05, shut, x + s * (ww * 0.74 + 0.12), y, 0.1, { r: [0, -s * 0.22, 0] }); for (let i = 0; i < 6; i++) b.box(ww * 0.36, 0.04, 0.03, '#0d2a3a', x + s * (ww * 0.74 + 0.12), y - hh * 0.4 + i * hh * 0.16, 0.14, { r: [0, -s * 0.22, 0] }); } } if (R() < 0.45) pot(x + R.range(-0.3, 0.3), y - hh / 2, 0.2); if (o.bars) for (let i = 0; i < 6; i++) b.box(0.025, hh, 0.03, '#2a2a30', x - ww * 0.42 + i * ww * 0.168, y, 0.13);
    if (!o.bars) wins.push({ side, x: side * HALF, y, z: wz(x), w: ww, h: hh, up: y > 3 });
  };
  const door = (x) => { b.box(1.7, 2.75, 0.16, trim, x, 1.55, 0.04).box(1.3, 2.4, 0.12, shut, x, 1.5, 0.12).box(0.04, 2.4, 0.03, '#111', x, 1.5, 0.19); for (const s of [-1, 1]) for (const yy of [0.95, 2.0]) b.box(0.42, 0.74, 0.04, '#ffffff', x + s * 0.32, yy, 0.18, { s: [1, 1, 1] }).box(0.32, 0.62, 0.05, shut, x + s * 0.32, yy, 0.185); b.box(1.9, 0.2, 0.72, '#b8a692', x, 0.1, 0.36).box(1.6, 0.2, 0.42, '#c8b6a0', x, 0.3, 0.22); for (let i = 0; i < 9; i++) b.ball(0.06, i % 2 ? '#ff8a1a' : '#ffd21a', x - 0.72 + i * 0.18, 2.8 - Math.sin((i / 8) * Math.PI) * 0.2, 0.2, { n: 5 }); };
  const balcony = (x, y) => { const bw = bay * 1.05; b.box(bw, 0.16, 1.0, trim, x, y, 0.5); for (const s of [-1, 0, 1]) b.box(0.1, 0.26, 0.5, trim, x + s * bw * 0.4, y - 0.19, 0.24, { r: [0.5, 0, 0] }); for (let i = 0; i < 12; i++) b.cyl(0.035, 0.035, 0.72, '#ffffff', x - bw * 0.46 + (i * bw * 0.92) / 11, y + 0.44, 0.94, { n: 6 }); b.box(bw, 0.08, 0.12, shut, x, y + 0.82, 0.94); for (const s of [-1, 1]) b.box(0.07, 0.07, 0.9, shut, x + s * bw * 0.48, y + 0.82, 0.5); for (let i = 0; i < 3; i++) pot(x + (i - 1) * bw * 0.34, y + 0.08, 0.72, 1.2); };
  if (kind === 'shop') { b.box(4.6, 2.7, 0.1, '#2a1c1c', -1.2, 1.6, 0.03);
    for (let i = 0; i < 15; i++) b.box(4.5, 0.13, 0.05, i % 2 ? '#9aa2aa' : '#8b939b', -1.2, 0.38 + i * 0.185, 0.10);
    b.box(4.7, 0.16, 0.16, '#6f767c', -1.2, 3.18, 0.12); b.box(4.6, 0.1, 0.3, '#c8ced4', -1.2, 0.16, 0.18); for (let r = 0; r < 4; r++) for (let i = 0; i < 12; i++) b.box(0.28, 0.38, 0.22, R.pick(CLOTH), -3.2 + i * 0.36, 0.95 + r * 0.55, 0.16); b.box(4.7, 0.95, 0.7, '#7a4a30', -1.2, 0.5, 0.5); for (let i = 0; i < 5; i++) b.cyl(0.14, 0.14, 0.34, '#d8f0ff', -2.9 + i * 0.4, 1.15, 0.6, { n: 9 }).cyl(0.15, 0.15, 0.06, '#e8413c', -2.9 + i * 0.4, 1.34, 0.6, { n: 9 }); for (let i = 0; i < 9; i++) b.box(0.54, 0.05, 1.5, i % 2 ? '#fdf3e0' : '#e8413c', -3.36 + i * 0.54, 3.02, 0.72, { r: [0.34, 0, 0] }); sg.quad(4.4, 0.95, '#fff', -1.2, 3.72, 0.12, { uv: cell(2) }); door(w / 2 - 1.5); }
  else if (kind === 'poster') { door(-bay); win(bay * 0.95, 1.85, 1.1, 1.2, { bars: 1, plain: 1 }); sg.quad(2.3, 1.15, '#fff', 0.35, 1.75, 0.02, { uv: cell(R.pick([0, 7, 8, 5])) }); } else if (kind === 'ban') { sg.quad(3.6, 1.8, '#fff', -bay * 0.62, 1.75, 0.02, { uv: cell(1) }); door(bay); }
  else { win(-bay, 1.8, 1.1, 1.2, { bars: 1, plain: 1 }); door(0.1); sg.quad(1.7, 0.85, '#fff', bay * 1.02, 1.9, 0.02, { uv: cell(R.pick([3, 4, 6, 9, 10, 11])) }); }
  const bal = R.int(0, 2); for (let f = 0; f < floors; f++) { const y = 3.3 + f * 3; b.box(w + 0.02, 0.12, 0.2, trim, 0, y - 0.05, 0.08); for (let i = 0; i < 3; i++) { const x = (i - 1) * bay * 0.98; if (f === 0 && i === bal && kind !== 'shop') { balcony(x, y + 0.12); win(x, y + 1.42, 1.15, 1.5, { plain: 1 }); } else win(x, y + 1.42, R.range(0.92, 1.12), R.range(1.2, 1.4)); } }
  b.rod([w / 2 - 0.2, 0, 0.1], [w / 2 - 0.2, h, 0.1], 0.06, '#7a8a90', { n: 7 }); b.box(0.42, 0.55, 0.16, '#c8ccd0', w / 2 - 0.75, 2.3, 0.1).box(0.3, 0.2, 0.02, '#1a2a30', w / 2 - 0.75, 2.4, 0.19);
  b.cyl(0.062, 0.062, h + 0.5, '#9aa1a7', w / 2 - 0.09, (h + 0.5) / 2, 0.11, { n: 9 });
  for (let y = 1.0; y < h; y += 2.1) b.box(0.19, 0.07, 0.19, '#868d93', w / 2 - 0.09, y, 0.11);
  b.cyl(0.075, 0.055, 0.12, '#868d93', w / 2 - 0.09, h + 0.5, 0.11, { n: 9 });
  if (R() < 0.85) {
    const ax = (R() < 0.5 ? -1 : 1) * bay * 0.98, ay = 3.3 + R.int(0, Math.max(0, floors - 1)) * 3 + 0.55;
    b.box(0.78, 0.46, 0.42, '#d8dbdd', ax, ay, 0.30, { bot: 0.88 });
    b.box(0.82, 0.06, 0.46, '#b9bec2', ax, ay + 0.26, 0.30);
    b.cyl(0.155, 0.155, 0.03, '#4a4f55', ax - 0.06, ay, 0.52, { n: 14, r: [Math.PI / 2, 0, 0] });
    for (let i = 0; i < 3; i++) b.box(0.02, 0.28, 0.02, '#8d949a', ax - 0.06, ay, 0.53, { r: [0, 0, (i * Math.PI) / 3] });
    b.box(0.3, 0.05, 0.02, '#8d949a', ax + 0.22, ay - 0.12, 0.52);
    b.box(0.1, 0.28, 0.1, '#6f767c', ax - 0.3, ay - 0.35, 0.16);
  }
  b.pop(); sg.pop();
}
const glassMat = () => std({ color: '#ffffff', roughness: 0.2 }, { key: 'glass', fColor: 'float gb = fract((vWP.y * .55 + vWP.z * .8)); diffuseColor.rgb = mix(vec3(.10, .24, .36), vec3(.30, .52, .66), smoothstep(0., 1., fract(vWP.y * .31)));', fEmissive: 'totalEmissiveRadiance += vec3(.55, .72, .85) * (smoothstep(.18, .22, gb) * smoothstep(.4, .36, gb) * .5 + smoothstep(.46, .48, gb) * smoothstep(.54, .52, gb) * .4) + vec3(.05, .09, .13);' });

/** Builds everything between the two rows of houses. */
export function buildLane(scene, city) {
  const R = rng(12), b = new Builder(), sg = new Builder(), wins = [], rows = { '-1': [], 1: [] }, kinds = { '-1': ['plain', 'poster', 'plain', 'shop', 'plain'], 1: ['plain', 'ban', 'shop', 'poster', 'plain'] }, cols = { '-1': [2, 0, 4, 7, 3], 1: [3, 8, 6, 5, 1] };
  for (const s of [-1, 1]) { let z = 9; const W = s < 0 ? [10, 9.6, 10.4, 9.4, 9.6] : [9.2, 10.4, 9.8, 9.8, 9.8]; W.forEach((w, i) => { const h = 3.3 + (s < 0 ? [2, 2, 1, 2, 2] : [2, 1, 2, 2, 1])[i] * 3 + R.range(0.1, 0.5); house(b, sg, wins, R, s, z, w, h, WALLS[cols[s][i]], kinds[s][i]); rows[s].push({ z0: z, z1: z - w, h, side: s }); z -= w; }); }
  const roofH = (s, z) => (rows[s].find((r) => z <= r.z0 && z > r.z1) || rows[s][4]).h;
  // the end wall
  b.box(7.4, 4.3, 0.6, '#d8c4a4', 0, 2.15, END - 0.3).box(7.6, 0.16, 0.8, '#fdf3e0', 0, 4.36, END - 0.3);
  // ropes, wires, bunting
  for (const [z, y] of [[-5.5, 8.2], [-19, 8.6], [-30.5, 8]]) b.rod([-HALF, y, z], [HALF, y + 0.5, z - 1.5], 0.014, '#1a1a1a', { n: 3 }).rod([-HALF, y - 0.35, z - 0.5], [HALF, y + 0.2, z + 1.2], 0.014, '#1a1a1a', { n: 3 });
  for (const z of [-11, -23.5, -34]) for (let i = 0; i < 13; i++) { const t = (i + 0.5) / 13, x = lerp(-HALF, HALF, t), y = 5.5 - Math.sin(t * Math.PI) * 0.6; b.shape([[-0.17, 0], [0.17, 0], [0, -0.38]], 0.015, CLOTH[i % 10], x, y, z); if (i) b.rod([lerp(-HALF, HALF, (i - 0.5) / 13), 5.5 - Math.sin(((i - 0.5) / 13) * Math.PI) * 0.6, z], [x, y, z], 0.01, '#222', { n: 3 }); }
  const cl = new Builder(); for (const [z, y0] of [[-8, 6.6], [-15.5, 7.1], [-27, 6.8]]) { b.rod([-HALF, y0, z], [HALF, y0, z], 0.013, '#e8e0d0', { n: 3 }); let x = -2.7; while (x < 2.6) { const w = R.range(0.6, 1.15), h = R.range(0.8, 1.7); cl.add(new THREE.PlaneGeometry(w, h, 4, 6).translate(0, -h / 2, 0), R.pick(CLOTH), x + w / 2, y0, z); x += w + R.range(0.12, 0.4); } }
  // life along the lane: a charpai, crates, pots
  b.push(-2.85, 0, -13.4); for (const [x, z] of [[-0.42, -0.9], [0.42, -0.9], [-0.42, 0.9], [0.42, 0.9]]) b.cyl(0.05, 0.05, 0.5, '#6b3b22', x, 0.25, z, { n: 6 }); for (const s of [-1, 1]) b.rod([s * 0.42, 0.45, -0.95], [s * 0.42, 0.45, 0.95], 0.04, '#6b3b22').rod([-0.46, 0.45, s * 0.9], [0.46, 0.45, s * 0.9], 0.04, '#6b3b22'); for (let i = 0; i < 9; i++) b.box(0.8, 0.015, 0.07, i % 2 ? '#e8d8b0' : '#e8413c', 0, 0.46, -0.8 + i * 0.2); b.pop();
  for (const [x, z, c] of [[2.9, -8.2, '#e8413c'], [2.9, -8.75, '#2e6fb7'], [2.9, -8.45, '#f6b93b']]) b.box(0.52, 0.34, 0.46, c, x, c === '#f6b93b' ? 0.52 : 0.17, z); for (let i = 0; i < 4; i++) b.lathe([[0.02, 0], [0.2, 0.08], [0.27, 0.24], [0.2, 0.4], [0.12, 0.46], [0.16, 0.52]], '#c4643c', -3.05 + (i % 2) * 0.1, 0, -4.4 - i * 0.55, { n: 12 });
  const plasterTex = () => canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#d6cfc2'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * w, y = Math.random() * h, r = 18 + Math.random() * 90;
    const v = 176 + Math.random() * 74;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, `rgba(${v},${v - 6},${v - 14},0.30)`); grd.addColorStop(1, `rgba(${v},${v - 6},${v - 14},0)`);
    g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  for (let i = 0; i < 22; i++) {
    const cx = Math.random() * w, cy = Math.random() * h, rad = 24 + Math.random() * 78, n = 10 + ((Math.random() * 7) | 0);
    g.beginPath();
    for (let k = 0; k <= n; k++) { const a = (k / n) * Math.PI * 2, rr = rad * (0.55 + Math.random() * 0.6); const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr * 0.8; k ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.closePath(); g.fillStyle = `rgba(${226 + Math.random() * 20},${218 + Math.random() * 18},${204 + Math.random() * 16},0.85)`; g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 2.4; g.stroke();
    g.strokeStyle = 'rgba(96,86,78,0.35)'; g.lineWidth = 1.2; g.stroke();
  }
  for (let i = 0; i < 34; i++) {
    let x = Math.random() * w, y = Math.random() * h;
    g.strokeStyle = `rgba(64,56,50,${0.22 + Math.random() * 0.28})`; g.lineWidth = 0.9 + Math.random() * 1.6;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 9; k++) { x += (Math.random() - 0.5) * 34; y += (Math.random() - 0.15) * 26; g.lineTo(x, y); }
    g.stroke();
  }
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * w, y = Math.random() * h * 0.45, hh = 70 + Math.random() * 240, ww = 8 + Math.random() * 34;
    const grd = g.createLinearGradient(0, y, 0, y + hh);
    grd.addColorStop(0, 'rgba(72,60,48,0.34)'); grd.addColorStop(1, 'rgba(72,60,48,0)');
    g.fillStyle = grd; g.fillRect(x, y, ww, hh);
  }
  for (let i = 0; i < 240; i++) { g.fillStyle = `rgba(58,52,46,${0.15 + Math.random() * 0.3})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 4, 1 + Math.random() * 4); }
}, { repeat: true });
const plaster = plasterTex();

const prop = std({ vertexColors: true, roughness: 0.88 }, { glow: true, key: 'propWall', uniforms: { uNz: { value: noiseTex() }, uPl: { value: plaster } }, fPars: 'uniform sampler2D uNz; uniform sampler2D uPl;', fColor: /* glsl */`{ vec4 pl = texture2D(uPl, vec2((vWP.x + vWP.z) * .34, vWP.y * .34)); vec2 q = vWP.xz; float a = texture2D(uNz, q * .045).r, b2 = texture2D(uNz, q * .31).g, st = texture2D(uNz, vec2(q.x * 1.7, vWP.y * .16)).b; vec3 tx = clamp((pl.rgb - .82) * 1.7 + 1.0, .74, 1.10); diffuseColor.rgb *= tx; float grime = smoothstep(.55, .98, st) * .16 + (1. - a) * .12; float wear = smoothstep(.55, .95, b2) * .18; diffuseColor.rgb *= (0.90 + 0.22 * b2) * (1. - grime) * (1. - wear); diffuseColor.rgb *= mix(.84, 1., smoothstep(.0, 1.4, vWP.y)); }` }), add = (g, m, o = {}) => { const q = new THREE.Mesh(g, m); q.castShadow = o.cast !== false; q.receiveShadow = true; scene.add(q); return q; };
  add(b.geometry(), prop); add(sg.geometry(), std({ map: signTex(), roughness: 0.8 }, { key: 'poster' }), { cast: false }); add(cl.geometry(), std({ vertexColors: true, side: THREE.DoubleSide }, { key: 'wash', vBegin: 'float wk = uv.y < 1. ? 1. - uv.y : 0.; transformed.z += sin(uTime * 2.6 + position.x * 2.1 + position.y * 1.4) * .16 * wk; transformed.x += sin(uTime * 1.7 + position.z) * .05 * wk;', fEmissive: '{ vec3 Sn = normalize((viewMatrix * vec4(uSunDir, 0.)).xyz); totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .75, .45) * smoothstep(.1, -.7, dot(normal, Sn)) * .9; }' }));
  const mural = add(new THREE.PlaneGeometry(7, 4.08), std({ map: muralTex(), roughness: 0.85 }, { key: 'poster' }), { cast: false }); mural.position.set(0, 2.12, END + 0.02);
  const floor = add(new THREE.PlaneGeometry(7.2, 66).rotateX(-Math.PI / 2), std({ roughness: 0.95 }, { key: 'lane', uniforms: { uNz: { value: noiseTex() } }, fPars: 'uniform sampler2D uNz;', fColor: /* glsl */`{ vec2 p = vWP.xz; vec4 n = texture2D(uNz, p * .07), m = texture2D(uNz, p * .39), k = texture2D(uNz, p * 1.3); vec3 g = mix(vec3(.40, .30, .22), vec3(.56, .43, .31), n.r) * (.78 + m.g * .44); vec2 q = vec2(p.x / 1.05, p.y / 1.5); q.y += floor(q.x) * .5; vec2 f = abs(fract(q) - .5); float seam = smoothstep(.465, .5, max(f.x, f.y)), id = fract(sin(dot(floor(q), vec2(12.98, 78.23))) * 43758.5), sd = smoothstep(1.35, 1.7, abs(p.x)); g = mix(g, g * (.8 + id * .34) * (1. - seam * .5), sd);
    g = mix(g, vec3(.66, .50, .34) * (.82 + .3 * m.r), smoothstep(1.5, .8, abs(p.x)) * smoothstep(-21., -18., p.y) * .75); g *= 1. - .3 * smoothstep(.62, .8, m.b) * (1. - sd * .4); float w = .035, wear = smoothstep(.28, .55, k.g); float ch = (step(abs(p.y + 1.25), w) + step(abs(p.y + 17.6), w)) * step(abs(p.x), 1.7) + step(abs(p.y - .75), w) * step(abs(p.x), 1.25) + step(abs(abs(p.x) - 1.25), w) * (step(-1.25, p.y) * step(p.y, 1.5) + step(-19., p.y) * step(p.y, -17.6)); g = mix(g, vec3(.92, .9, .86), clamp(ch, 0., 1.) * wear * .9);
    g *= 1. - .62 * smoothstep(.13, .08, abs(abs(p.x) - 3.18)); diffuseColor.rgb = g; }` }), { cast: false }); floor.position.set(0, 0.03, -23);
  // glass panes, and what is left of them afterwards
  const pane = new Inst(new THREE.PlaneGeometry(1, 1), glassMat(), wins.length, { colors: false, shadow: false }), jb = new Builder(); for (let i = 0; i < 16; i++) { const e = i % 4, t = ((i >> 2) + 0.5) / 4 - 0.5, L = 0.12 + ((i * 7) % 5) * 0.055, W = 0.13; const P = e === 0 ? [[t - W, -0.5], [t + W, -0.5], [t + 0.03, -0.5 + L]] : e === 1 ? [[t + W, 0.5], [t - W, 0.5], [t, 0.5 - L]] : e === 2 ? [[-0.5, t + W], [-0.5, t - W], [-0.5 + L, t]] : [[0.5, t - W], [0.5, t + W], [0.5 - L, t]]; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P.flatMap((q) => [q[0], q[1], 0]), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); jb.add(g, '#fff'); }
  const jag = new Inst(jb.geometry(), glassMat(), wins.length, { colors: false, shadow: false }), panes = () => { wins.forEach((w, i) => { const o = { ry: w.side < 0 ? Math.PI / 2 : -Math.PI / 2 }, x = w.x - w.side * 0.055, k = w.broken ? 1e-4 : 1, j = w.broken ? 1 : 1e-4; pane.put(x, w.y, w.z, { ...o, sx: w.w * k, sy: w.h * k }, i); jag.put(x, w.y, w.z, { ...o, sx: w.w * j, sy: w.h * j }, i); }); pane.mesh.count = jag.mesh.count = wins.length; pane.done(); jag.done(); }; panes(); scene.add(pane.mesh, jag.mesh);
  // pots along the end wall
  const pots = Array.from({ length: 7 }, (_, i) => ({ x: -2.7 + i * 0.9, y: 4.44, z: END - 0.2, broken: false })), potI = new Inst(new Builder().lathe([[0.02, 0], [0.2, 0.04], [0.31, 0.22], [0.27, 0.4], [0.15, 0.5], [0.14, 0.55], [0.2, 0.61]], '#cf6b3f', 0, 0, 0, { n: 16 }).torus(0.285, 0.022, '#fdf3e0', 0, 0.33, 0, { r: [Math.PI / 2, 0, 0], n: 18, m: 5 }).geometry(), prop, 7, { colors: false }), setPots = () => { pots.forEach((p, i) => potI.put(p.x, p.y, p.z, { s: p.broken ? 1e-4 : 1.08 }, i)); potI.mesh.count = 7; potI.done(); }; setPots(); scene.add(potI.mesh);
  // rooftop targets: a water tank on stilts and a satellite dish
  const tz = -17.5, th = roofH(-1, tz), tb = new Builder(); for (const [x, z] of [[-0.75, -0.75], [0.75, -0.75], [-0.75, 0.75], [0.75, 0.75]]) tb.box(0.22, 2.6, 0.22, '#d8b48c', x, 1.3, z); tb.box(2, 0.18, 2, '#e8c89c', 0, 2.65, 0).cyl(0.92, 0.95, 1.5, '#23262c', 0, 3.5, 0, { n: 18 }).cyl(0.3, 0.9, 0.36, '#2c3036', 0, 4.43, 0, { n: 18 }).cyl(0.26, 0.26, 0.12, '#3a3f46', 0, 4.66, 0, { n: 12 }); for (let i = 0; i < 4; i++) tb.torus(0.95, 0.035, '#343941', 0, 2.95 + i * 0.36, 0, { r: [Math.PI / 2, 0, 0], n: 20, m: 5 }); const tank = add(tb.geometry(), prop); tank.position.set(-5.2, th, tz);
  const dz = -12.5, dh = roofH(1, dz), dish = new THREE.Group(), db = new Builder(); db.lathe([[0, 0], [0.4, 0.07], [0.75, 0.24], [0.95, 0.46]], '#e8edf2', 0, 0, 0, { n: 20 }).lathe([[0.95, 0.47], [0.75, 0.25], [0.4, 0.08], [0, 0.01]], '#f4f8fc', 0, 0, 0, { n: 20 }).rod([0, 0.05, 0], [0, 0.95, 0], 0.025, '#667').cyl(0.07, 0.07, 0.16, '#e8413c', 0, 0.95, 0, { n: 8 }); const dm = add(db.geometry(), prop); dish.add(dm); dish.position.set(3.75, dh + 1.75, dz); dish.rotation.set(1.05, 0, 0.35); scene.add(dish); const pole = add(new Builder().cyl(0.06, 0.06, 1.2, '#556', 0, 0.6, 0, { n: 6 }).geometry(), prop); pole.position.set(3.75, dh + 0.6, dz);
  // parked and passing neighbours
  const vm = std({ vertexColors: true, roughness: 0.6 }, { glow: true, key: 'prop' }), put = (g, x, z, ry, s = 1) => { const m = add(g, vm); m.position.set(x, 0.03, z); m.rotation.y = ry; m.scale.setScalar(s); return m; }; put(VEH.auto(), -2.3, -35.6, 2.75); put(VEH.cow(), 2.45, -30.5, -1.9, 0.98);
  const sc = new Builder(); sc.cyl(0.26, 0.26, 0.12, '#15151a', 0, 0.26, 0.62, { n: 14, r: [0, 0, Math.PI / 2] }).cyl(0.26, 0.26, 0.12, '#15151a', 0, 0.26, -0.66, { n: 14, r: [0, 0, Math.PI / 2] }).rbox(0.36, 0.36, 0.95, 0.13, '#3fb8c8', 0, 0.62, 0.36).box(0.38, 0.06, 0.5, '#333', 0, 0.36, -0.12).box(0.44, 0.74, 0.09, '#3fb8c8', 0, 0.7, -0.46, { r: [0.2, 0, 0] }).rbox(0.3, 0.12, 0.82, 0.05, '#5a2f22', 0, 0.86, 0.32).rod([-0.36, 1.1, -0.42], [0.36, 1.1, -0.42], 0.024, '#d8dce4').ball(0.11, '#fdfdf0', 0, 0.98, -0.56, { n: 9 }); put(sc.geometry(), 2.95, -14.6, 0.35).rotation.z = -0.13;
  // neighbours on the rooftops and balconies
  for (const s of [-1, 1]) for (let i = 0; i < 15; i++) { const z = R.range(-38, -3), h = roofH(s, z); city.crowd.put(s * R.range(3.9, 5.2), h + 0.1, z, { ry: s < 0 ? Math.PI / 2 : -Math.PI / 2, s: R.range(0.82, 1.05), color: R.pick(CLOTH) }); } city.crowd.done();
  return { wins, pots, panes, setPots, roofH, rows, dish, tank: { x: -5.2, y: th + 3.5, z: tz }, dishAt: { x: 3.75, y: dh + 1.95, z: dz } };
}

/* -------------------------------------------------------------- characters */
// White vertices take the shirt colour, magenta the shorts, cyan the skin tone.
const A = '#ffffff', B = '#ff00ff', S = '#00ffff', HR = '#17100f';
const GEO = {
  torso() { const b = new Builder(); b.cyl(0.155, 0.15, 0.17, B, 0, -0.03, 0, { n: 12, s: [1.08, 1, 0.8] }).cyl(0.19, 0.18, 0.35, A, 0, 0.145, 0, { n: 16, s: [1.08, 1, 0.82] }).cyl(0.205, 0.19, 0.18, A, 0, 0.4, 0, { n: 14, s: [1.08, 1, 0.8] }).ball(0.215, A, 0, 0.48, 0, { n: 14, s: [1.1, 0.5, 0.8] }).cyl(0.056, 0.066, 0.13, S, 0, 0.61, 0, { n: 10 }).torus(0.075, 0.018, '#ffd64a', 0, 0.565, 0, { r: [Math.PI / 2, 0, 0], n: 14, m: 5 }); return b.geometry(); },
  head() { const b = new Builder(); b.ball(0.158, S, 0, 0.15, 0, { n: 18, s: [0.93, 1.08, 1] }).ball(0.171, HR, 0, 0.215, 0.028, { n: 16, s: [0.99, 0.84, 1.03] }).ball(0.026, S, 0, 0.125, -0.158, { n: 8 }); for (const s of [-1, 1]) b.ball(0.036, S, s * 0.148, 0.14, 0.01, { n: 8, s: [0.6, 1.1, 1] }).ball(0.031, '#f2f2f2', s * 0.058, 0.165, -0.131, { n: 9 }).ball(0.017, '#120a08', s * 0.058, 0.165, -0.155, { n: 7 }).box(0.056, 0.014, 0.02, HR, s * 0.06, 0.213, -0.146, { r: [0, 0, s * 0.1] }); b.box(0.07, 0.016, 0.012, '#7a2a28', 0, 0.072, -0.148); return b.geometry(); },
  cap() { return new Builder().dome(0.19, A, 0, 0.185, 0.026, { n: 18, s: [0.98, 1, 1.05] }).cyl(0.13, 0.13, 0.02, A, 0, 0.205, -0.17, { n: 14, s: [1, 1, 0.85] }).ball(0.02, A, 0, 0.37, 0.02, { n: 6 }).geometry(); },
  armU() { return new Builder().cap(0.056, 0.15, A, 0, -0.1, 0, { n: 9 }).cyl(0.045, 0.043, 0.12, S, 0, -0.22, 0, { n: 9 }).geometry(); }, armL() { return new Builder().cap(0.042, 0.17, S, 0, -0.12, 0, { n: 9 }).ball(0.055, S, 0, -0.255, 0, { n: 9 }).geometry(); },
  legU() { return new Builder().cyl(0.092, 0.082, 0.34, B, 0, -0.16, 0, { n: 11 }).cyl(0.06, 0.058, 0.1, S, 0, -0.35, 0, { n: 10 }).geometry(); }, legL() { return new Builder().ball(0.062, S, 0, 0, 0, { n: 9 }).cyl(0.058, 0.046, 0.3, S, 0, -0.16, 0, { n: 10 }).cyl(0.05, 0.05, 0.08, '#f2f2f2', 0, -0.33, 0, { n: 10 }).geometry(); },
  shoe() { return new Builder().rbox(0.125, 0.1, 0.28, 0.045, '#f2f2f2', 0, 0.02, -0.055).box(0.13, 0.03, 0.27, '#e8413c', 0, -0.035, -0.055).geometry(); },
};
const DOWN = V3(0, -1, 0), one = V3(1, 1, 1), m1 = new THREE.Matrix4(), qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), eA = new THREE.Euler(), vS = V3(), vT = V3(), vD = V3(), vP = V3(), vE = V3(), vN = V3();
export class Crew {
  constructor(scene, max = 8) { const mat = std({ vertexColors: true, roughness: 0.78 }, { key: 'kid', rim: 'vec3(1., .74, .46) * .55', vPars: 'attribute vec3 aA, aB, aS;', vBegin: 'vec3 ck = color.rgb; vColor.rgb = mix(mix(mix(vColor.rgb, aA, step(2.97, ck.r + ck.g + ck.b)), aB, step(.97, ck.r) * step(ck.g, .03) * step(.97, ck.b)), aS, step(ck.r, .03) * step(.97, ck.g) * step(.97, ck.b));' }); this.P = {}; const N = { torso: 1, head: 1, cap: 1, armU: 2, armL: 2, legU: 2, legL: 2, shoe: 2 }; for (const k in GEO) { const g = GEO[k](), n = max * N[k], t = ['aA', 'aB', 'aS'].map((a) => { const q = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); g.setAttribute(a, q); return q; }), I = new Inst(g, mat, n, { colors: false }); scene.add(I.mesh); this.P[k] = { I, t }; } }
  begin() { for (const k in this.P) this.P[k].I.mesh.count = 0; } end() { for (const k in this.P) { this.P[k].I.mesh.instanceMatrix.needsUpdate = true; for (const t of this.P[k].t) t.needsUpdate = true; } }
  put(k, m, kid) { const { I, t } = this.P[k], i = I.mesh.count++; I.mesh.setMatrixAt(i, m); t[0].setXYZ(i, kid.cA.r, kid.cA.g, kid.cA.b); t[1].setXYZ(i, kid.cB.r, kid.cB.g, kid.cB.b); t[2].setXYZ(i, kid.cS.r, kid.cS.g, kid.cS.b); }
}
/** pose = [hip xyz, body yaw pitch roll, head yaw pitch, left hand xyz, right hand xyz, left foot xyz, right foot xyz, foot yaw], all in the character's own space (forward is -Z) */
export const mixPose = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export class Kid {
  constructor({ shirt = '#2e6fb7', shorts = '#2a2a3a', skin = '#a5683f', cap = null, s = 0.9 } = {}) { this.cA = new THREE.Color(shirt); this.cB = new THREE.Color(shorts); this.cS = new THREE.Color(skin); this.cap = cap ? { cA: new THREE.Color(cap), cB: this.cB, cS: this.cS } : null; this.pos = V3(); this.yaw = 0; this.s = s; this.M = new THREE.Matrix4(); this.torso = new THREE.Matrix4(); this.pose = [...IDLE]; this.hand = V3(); }
  ease(p, k, dt) { const t = 1 - Math.exp(-k * dt); for (let i = 0; i < p.length; i++) this.pose[i] += (p[i] - this.pose[i]) * t; }
  draw(crew) {
    if (this.glb) return;
    const p = this.pose, M = this.M.compose(this.pos, qA.setFromEuler(eA.set(0, this.yaw, 0)), vS.setScalar(this.s)), qb = new THREE.Quaternion().setFromEuler(eA.set(p[4], p[3], p[5], 'YXZ')), qh = new THREE.Quaternion().setFromEuler(eA.set(0, p[3], 0, 'YXZ')), hip = V3(p[0], p[1], p[2]), put = (k, pos, q, c = this) => crew.put(k, m1.compose(pos, q, one).premultiply(M), c);
    eA.order = 'XYZ'; this.torso.compose(hip, qb, one).premultiply(M); put('torso', hip, qb); const nk = V3(0, 0.63, 0).applyQuaternion(qb).add(hip), qn = new THREE.Quaternion().setFromEuler(new THREE.Euler(p[7], p[6], 0, 'YXZ')); put('head', nk, qn); if (this.cap) put('cap', nk, qn, this.cap);
    const limb = (ka, kb, S, T, la, lb, pole) => { vD.subVectors(T, S); const L = clamp(vD.length(), 0.05, la + lb - 0.002); vD.normalize(); const ca = (la * la + L * L - lb * lb) / (2 * L), r = Math.sqrt(Math.max(la * la - ca * ca, 0)); vP.copy(pole).addScaledVector(vD, -pole.dot(vD)); if (vP.lengthSq() < 1e-6) vP.set(0, 0, 1); vP.normalize(); vE.copy(S).addScaledVector(vD, ca).addScaledVector(vP, r); vT.copy(S).addScaledVector(vD, L); put(ka, S, qA.setFromUnitVectors(DOWN, vN.subVectors(vE, S).normalize())); put(kb, vE, qB.setFromUnitVectors(DOWN, vN.subVectors(vT, vE).normalize())); };
    for (const [sd, h, f] of [[-1, 8, 14], [1, 11, 17]]) { limb('armU', 'armL', V3(sd * 0.225, 0.49, 0).applyQuaternion(qb).add(hip), V3(p[h], p[h + 1], p[h + 2]), 0.27, 0.27, V3(sd * 0.5, -0.7, 0.7).applyQuaternion(qb)); const ft = V3(p[f], p[f + 1] + 0.1, p[f + 2]); limb('legU', 'legL', V3(sd * 0.095, -0.03, 0).applyQuaternion(qh).add(hip), ft, 0.38, 0.38, V3(sd * 0.12, 0, -1).applyQuaternion(qh)); put('shoe', ft.setY(p[f + 1] + 0.055), qB.setFromEuler(new THREE.Euler(-clamp(p[f + 1] * 2.2, 0, 1.1), p[20], 0, 'YXZ'))); }
  }
}
export const IDLE = [0, 0.77, 0, 0, -0.06, 0, 0, 0, -0.3, 0.72, -0.06, 0.3, 0.72, -0.06, -0.12, 0, 0, 0.12, 0, 0, 0];
export const READY = [0, 0.6, 0.06, 0, -0.62, 0, 0, 0.12, -0.2, 0.52, -0.34, 0.2, 0.52, -0.34, -0.23, 0, 0, 0.23, 0, 0, 0];
export const HANDS_UP = [0, 0.79, 0, 0, 0.06, 0, 0, 0.25, -0.36, 1.72, -0.05, 0.36, 1.72, -0.05, -0.16, 0, 0, 0.16, 0, 0, 0];
export const HEAD_IN_HANDS = [0, 0.74, 0, 0, -0.1, 0, 0, 0.32, -0.17, 1.6, 0.02, 0.17, 1.6, 0.02, -0.14, 0, 0, 0.14, 0, 0, 0];
export const CATCHING = [0, 0.72, 0, 0, 0.08, 0, 0, 0.6, -0.08, 1.75, -0.22, 0.08, 1.75, -0.22, -0.18, 0, 0.06, 0.18, 0, -0.08, 0];
