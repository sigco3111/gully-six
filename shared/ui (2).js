// Desi Arcade - title screens, HUD, call-outs, results and share cards.
// Made by Parikshit Khanna.
import { CAP, AUTO, param } from './engine.js';
import { repaint } from './kit.js';

export const AUTHOR = 'Parikshit Khanna';
export const REPO = 'https://github.com/pkhanna123/desi-arcade';
const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } } };
export const fmt = (n) => Math.round(n).toLocaleString('en-IN');

const ICON = {
  home: '<path d="M3 11.5 12 4l9 7.5M6 10v9h12v-9"/>', pause: '<path d="M8 5v14M16 5v14"/>', play: '<path d="M7 4.5v15l12-7.5z"/>',
  sound: '<path d="M4 10v4h3.5L12 18V6L7.5 10zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>', mute: '<path d="M4 10v4h3.5L12 18V6L7.5 10zM16 10l5 5M21 10l-5 5"/>',
};
const icon = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;

export class UI {
  /** o: { slug, title, hindi, tag, keys:[[key,label]], touch, onStart, engine, audio, share(result) } */
  constructor(o) {
    this.o = o; this.key = `da-best-${o.slug}`; this.best = store.get(this.key, 0); this.cache = {}; document.documentElement.dataset.game = o.slug; if (CAP) document.documentElement.classList.add('cap');
    const keys = o.keys.map(([k, l]) => `<li><kbd>${k}</kbd><span>${l}</span></li>`).join('');
    this.root = el(`<div class="ui">
      <div class="hud" hidden></div><div class="pops" aria-live="polite"></div><div class="arrows"></div>
      <a class="wm" href="${REPO}" target="_blank" rel="noopener"><span>Made by</span><b>${AUTHOR}</b></a>
      <nav class="tools"><a href="../" title="All games" aria-label="All games">${icon('home')}</a><button data-b="mute" title="Sound (M)" aria-label="Toggle sound">${icon('sound')}</button><button data-b="pause" title="Pause (P)" aria-label="Pause" hidden>${icon('pause')}</button></nav>
      <section class="title"><p class="by">A ${AUTHOR} game</p><p class="hi" lang="hi">${o.hindi}</p><h1>${o.title}</h1><p class="tag">${o.tag}</p>
        <div class="go"><button class="cta" data-b="start">Play</button><p class="best" ${this.best ? '' : 'hidden'}>Best <b>${fmt(this.best)}</b></p></div>
        <ul class="keys">${keys}</ul><p class="touch">${o.touch}</p></section>
      <section class="over" hidden><div class="card"><p class="ov-k"></p><h2></h2><p class="ov-s"><b>0</b><span></span></p><ul class="ov-l"></ul><p class="ov-b"></p><div class="go"><button class="cta" data-b="again">Play again</button><button class="ghost" data-b="share">Share score</button></div><a class="more" href="../">More games by ${AUTHOR}</a></div></section>
      <section class="paused" hidden><h2>Paused</h2><button class="cta" data-b="resume">Resume</button></section></div>`);
    document.body.append(this.root); const $ = (s) => this.root.querySelector(s); this.$ = $; this.hud = $('.hud'); this.pops = $('.pops');
    const on = (b, f) => $(`[data-b=${b}]`).addEventListener('click', (e) => { e.currentTarget.blur(); f(); });
    const start = () => { if (this.state === 'play') return; o.audio?.unlock(); this.show('play'); o.audio?.play('start'); o.onStart(); };
    on('start', start); on('again', start); on('pause', () => this.pause(true)); on('resume', () => this.pause(false)); on('share', () => this.share());
    const mute = () => { const m = o.audio.mute(); $('[data-b=mute]').innerHTML = icon(m ? 'mute' : 'sound'); }; on('mute', mute); if (o.audio?.muted) $('[data-b=mute]').innerHTML = icon('mute');
    addEventListener('keydown', (e) => { if (e.repeat || e.ctrlKey || e.metaKey) return; if (e.code === 'KeyM') mute(); if (e.code === 'KeyP' || e.code === 'Escape') { if (this.state === 'play') this.pause(!o.engine.paused); } if ((e.code === 'Enter' || e.code === 'Space') && !/^(BUTTON|A)$/.test(document.activeElement?.tagName)) { if (this.state === 'title' || (this.state === 'over' && this.ready)) start(); } });
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'play' && !AUTO) this.pause(true); });
    this.start = start; this.show('title'); const gm = param('hud'); if (gm === '0') this.root.classList.add('bare');
  }
  show(s) { this.state = s; this.root.dataset.state = s; this.$('.title').hidden = s !== 'title'; this.$('.over').hidden = s !== 'over'; this.hud.hidden = s !== 'play'; this.$('[data-b=pause]').hidden = s !== 'play'; this.ready = false; if (s !== 'play') this.arrows([]); }
  pause(p) { this.o.engine.paused = p; this.$('.paused').hidden = !p; if (this.o.audio?.ctx) { if (p) this.o.audio.ctx.suspend(); else this.o.audio.ctx.resume(); } this.o.engine.last = 0; }
  /** fast text update: only touches the DOM when the value changes */
  set(k, v) { if (this.cache[k] === v) return; this.cache[k] = v; const n = this.hud.querySelector(`[data-k="${k}"]`); if (n) n.textContent = v; }
  css(k, prop, v) { const c = `${k}|${prop}`; if (this.cache[c] === v) return; this.cache[c] = v; this.hud.querySelector(`[data-k="${k}"]`)?.style.setProperty(prop, v); }
  cls(k, name, on) { const c = `${k}.${name}`; if (this.cache[c] === on) return; this.cache[c] = on; this.hud.querySelector(`[data-k="${k}"]`)?.classList.toggle(name, on); }
  bump(k) { const n = this.hud.querySelector(`[data-k="${k}"]`); if (!n) return; n.classList.remove('bump'); void n.offsetWidth; n.classList.add('bump'); }
  setHud(html) { this.cache = {}; this.hud.innerHTML = html; }
  /** call-out. at: [x, y] in 0..1 screen space (omit for the centre stage) */
  pop(text, { sub = '', cls = '', at = null } = {}) {
    const n = el(`<div class="pop ${cls} ${at ? 'at' : 'mid'}"><b></b>${sub ? '<i></i>' : ''}</div>`); n.firstChild.textContent = text; if (sub) n.lastChild.textContent = sub; if (at) { const now = this.o.engine.real * 1000, near = (this.spots ??= []).filter((q) => now - q.t < 700 && Math.abs(q.x - at[0]) < 0.16); let y = at[1]; for (const q of near) if (Math.abs(q.y - y) < 0.075) y = q.y - 0.075; this.spots = [...near, { x: at[0], y, t: now }].slice(-6); at = [at[0], y]; n.style.left = `${Math.min(88, Math.max(12, at[0] * 100))}%`; n.style.top = `${Math.min(86, Math.max(12, at[1] * 100))}%`; } else for (const o of this.pops.querySelectorAll('.mid')) o.remove();
    this.pops.append(n); if (!at) for (const t of n.children) { const w = t.scrollWidth, m = innerWidth * 0.88; if (w > m) t.style.fontSize = `${(parseFloat(getComputedStyle(t).fontSize) * m) / w}px`; } while (this.pops.children.length > 9) this.pops.firstChild.remove(); n.addEventListener('animationend', (e) => { if (e.target === n) n.remove(); });
  }
  /** edge-of-screen pointers: [{ x, y, a, c }] with x,y in 0..1 and a in radians */
  arrows(list) { const w = this.$('.arrows'); while (w.children.length < list.length) w.append(el('<i></i>')); [...w.children].forEach((n, i) => { const a = list[i]; n.hidden = !a; if (a) { n.style.transform = `translate(${a.x * innerWidth}px, ${a.y * innerHeight}px) rotate(${a.a}rad) scale(${a.s || 1})`; n.style.setProperty('--c', a.c); } }); }
  over({ kicker = '', head, score, unit = 'points', lines = [], share }) {
    const nb = score > this.best; if (nb) { this.best = score; if (!AUTO) store.set(this.key, score); } this.result = { score, share }; this.snap = this.o.engine.snapshot?.(); this.show('over');
    this.$('.ov-k').textContent = kicker; this.$('.over h2').textContent = head; this.$('.ov-s span').textContent = unit; const num = this.$('.ov-s b'); this.$('.ov-l').replaceChildren(...lines.map(([k, v]) => { const li = el('<li><span></span><b></b></li>'); li.firstChild.textContent = k; li.lastChild.textContent = v; return li; })); this.$('.ov-b').textContent = nb ? 'New personal best!' : `Best ${fmt(this.best)}`; this.$('.ov-b').classList.toggle('nb', nb); this.$('.over .card').classList.toggle('pb', nb); this.$('.best').hidden = false; this.$('.best b').textContent = fmt(this.best);
    const t0 = performance.now(), roll = () => { const u = Math.min(1, (performance.now() - t0) / 900); num.textContent = fmt(score * (1 - (1 - u) ** 3)); if (u < 1) requestAnimationFrame(roll); }; if (CAP) num.textContent = fmt(score); else roll(); this.o.engine.after(0.7, () => { this.ready = true; });
  }
  /** a 1080x1350 score card with the final frame, shared as an image when the device allows it */
  async share() {
    const { score, share } = this.result, url = location.origin + location.pathname, text = `${share} Beat me:`; let file;
    try {
      await document.fonts.ready; const c = document.createElement('canvas'); c.width = 1080; c.height = 1350; const g = c.getContext('2d'); g.fillStyle = '#140a1f'; g.fillRect(0, 0, 1080, 1350);
      if (this.snap) { const s = Math.max(1080 / this.snap.width, 1350 / this.snap.height); g.drawImage(this.snap, (1080 - this.snap.width * s) / 2, (1350 - this.snap.height * s) / 2, this.snap.width * s, this.snap.height * s); }
      const f = g.createLinearGradient(0, 380, 0, 1350); f.addColorStop(0, 'rgba(10,4,20,0)'); f.addColorStop(0.62, 'rgba(10,4,20,.86)'); f.addColorStop(1, 'rgba(10,4,20,.98)'); g.fillStyle = f; g.fillRect(0, 0, 1080, 1350);
      g.fillStyle = '#fff'; g.textBaseline = 'alphabetic'; g.font = '700 92px "Baloo 2", sans-serif'; g.fillText(this.o.title.replace(/<[^>]+>/g, ''), 70, 960); g.font = '700 250px Teko, sans-serif'; g.fillStyle = '#ffc83d'; g.fillText(fmt(score), 66, 1160); g.fillStyle = 'rgba(255,255,255,.92)'; g.font = '600 40px "Baloo 2", sans-serif'; g.fillText(`Made by ${AUTHOR}`, 70, 1238); g.fillStyle = 'rgba(255,255,255,.7)'; g.font = '500 32px "Baloo 2", sans-serif'; g.fillText(url.replace(/^https?:\/\//, ''), 70, 1288);
      file = new File([await new Promise((r) => c.toBlob(r, 'image/png'))], `${this.o.slug}-${score}.png`, { type: 'image/png' });
    } catch { /* fall back to a text share */ }
    try { if (file && navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], text: `${text} ${url}` }); return; } if (navigator.share) { await navigator.share({ text, url }); return; } } catch (e) { if (e.name === 'AbortError') return; }
    open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`, '_blank', 'noopener');
  }
}

/** Signs are painted on canvases, so they need the fonts first. A slow network never holds up the game: signs are repainted when the fonts land. */
export async function fonts(list) {
  let ready = false; const all = Promise.all(list.map(([f, t]) => document.fonts.load(f, t))).then(() => { ready = true; }).catch(() => {});
  await Promise.race([all, new Promise((r) => setTimeout(r, CAP ? 20000 : 900))]); if (!ready) all.then(() => ready && repaint());
}
