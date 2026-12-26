// The page: one film with four stops. Buttons, wheel, keys and swipes all steer the same player.
import * as snd from './sound.js';
import { initGlass, fitGlass, clearGlass, breakGlass, drawCracks } from './glass.js';

const DOWNLOADS = {                                   // real files only; empty = "Coming soon"
  android: 'https://github.com/milanlajhner2-maker/jarvis-site/releases/latest/download/Jarvis.apk',
  pc: 'https://github.com/milanlajhner2-maker/jarvis-site/releases/latest/download/Jarvis.exe',
};
const Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const T = await fetch('track5.json').then((r) => r.json()), M = T.marks, FPS = 30;
const STOPS = [
  { id: 'landing', name: 'Landing', at: 0 }, { id: 'laptop', name: 'Laptop', at: M.laptop },
  { id: 'phone', name: 'Phone', at: M.phone }, { id: 'get', name: 'Download', at: M.end }];
const film = $('film'), cracks = $('cracks'), stage = $('stage'), info = $('info'), sect = $('sect'), downloads = $('downloads');
if (Q.has('mute')) snd.setSound(false);

// ===================================================================== the player
// pos = the film frame on screen, goal = where it is heading. Forward runs at the film's own speed; pressing Next again
// while it runs hurries it; Back rewinds quickly. A wheel notch moves the goal by NOTCH frames and stops never get skipped.
let pos = Q.has('f') ? +Q.get('f') : 0, goal = pos, rate = 1, vel = 0, wheelAt = 0;
const NOTCH = 26;
const stopIdx = (f) => { let i = 0; STOPS.forEach((s, k) => { if (f >= s.at - 0.01) i = k; }); return i; };
const moving = () => Math.abs(goal - pos) > 0.01;
function go(f, hurry = 1) { goal = clamp(f, 0, M.end); rate = goal < pos ? 2.6 : hurry; paint(); }
function next() {
  const i = stopIdx(pos);
  if (goal > pos + 1) { rate = 3; const s = STOPS.find((x) => x.at > goal + 1); if (rateBoost && s) goal = s.at; rateBoost = true; return paint(); }
  rateBoost = false; const s = STOPS[i + 1]; if (s) go(s.at);
}
let rateBoost = false;
function prev() { rateBoost = false; const i = stopIdx(pos - 1.5); go(moving() && goal < pos ? (STOPS[Math.max(0, stopIdx(goal - 1.5))].at) : STOPS[i].at); }
function jump(i) { const s = STOPS[i]; rateBoost = false; const d = Math.abs(s.at - pos); go(s.at, d > 200 && s.at > pos ? 2.2 : 1); if (i === 0 && pos < 1) replay(); }
function replay() { pos = 0; go(STOPS[1].at); }
addEventListener('wheel', (e) => {
  if (e.ctrlKey) return; e.preventDefault(); if (big) return;
  const n = clamp(e.deltaY / (e.deltaMode === 1 ? 3 : 100), -3, 3), now = performance.now(); if (!n) return;
  if (moving() && Math.sign(goal - pos) === Math.sign(n)) { rate = Math.min(3.2, rate + 0.35 * Math.abs(n)); if (freeGoal) goal = limit(goal + n * NOTCH, n); wheelAt = now; return; }
  freeGoal = true; rate = n < 0 ? 1.6 : 1; goal = limit(pos + n * NOTCH, n); wheelAt = now; paint();
}, { passive: false });
let freeGoal = false;
function limit(g, dir) { for (const s of STOPS) { if (dir > 0 && pos < s.at - 0.01 && g > s.at) return s.at; if (dir < 0 && pos > s.at + 0.01 && g < s.at) return s.at; } return clamp(g, 0, M.end); }
addEventListener('keydown', (e) => {
  if (e.target.closest?.('input,textarea')) return;
  const k = e.key;
  if (k === 'ArrowRight' || k === 'ArrowDown' || k === 'PageDown' || (k === ' ' && !e.target.closest?.('button'))) { e.preventDefault(); next(); }
  else if (k === 'ArrowLeft' || k === 'ArrowUp' || k === 'PageUp') { e.preventDefault(); prev(); }
  else if (k === 'Home') jump(0); else if (k === 'End') jump(3); else if (k === 'Escape') setBig(false);
  else if (/^[1-4]$/.test(k)) jump(+k - 1);
});
let ty = null;
stage.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') ty = [e.clientX, e.clientY]; });
addEventListener('pointerup', (e) => { if (!ty) return; const dy = e.clientY - ty[1], dx = e.clientX - ty[0]; ty = null; const d = Math.abs(dy) > Math.abs(dx) ? dy : dx; if (Math.abs(d) > 46) d < 0 ? next() : prev(); });
$('b-next').onclick = next; $('b-prev').onclick = prev;
const chaps = $('chaps');
STOPS.forEach((s, i) => { const b = document.createElement('button'); b.className = 'chap'; b.role = 'tab'; b.innerHTML = `${s.name}<i><u></u></i>`; b.onclick = () => jump(i); chaps.append(b); });
function paint() {
  const i = stopIdx(goal < pos ? goal : pos);
  [...chaps.children].forEach((c, k) => { c.classList.toggle('on', k === i); c.setAttribute('aria-selected', k === i);
    const a = STOPS[k].at, b = STOPS[k + 1]?.at ?? M.end; c.querySelector('u').style.transform = `scaleX(${k === 3 ? (pos >= M.end - 0.5 ? 1 : 0) : clamp((pos - a) / (b - a))})`; });
  $('b-prev').disabled = pos < 1 && goal < 1; $('b-next').disabled = pos >= M.end - 0.5;
}

// ===================================================================== the two screens
const FW = 1920, FH = 1080;
const cover = () => { const s = Math.max(innerWidth / FW, innerHeight / FH); return { s, x: (innerWidth - FW * s) / 2, y: (innerHeight - FH * s) / 2 }; };
function corners(name, f) {
  const a = T.corners[name], i = Math.floor(f), u = f - i, p = a[i], q = a[Math.min(a.length - 1, i + 1)]; if (!p || !q) return null;
  const c = cover(), out = []; for (let k = 0; k < 4; k++) out.push([c.x + (p[k * 2] * (1 - u) + q[k * 2] * u) * FW * c.s, c.y + (p[k * 2 + 1] * (1 - u) + q[k * 2 + 1] * u) * FH * c.s]); return out;
}
function quad(w, h, [a, b, c, d]) {                     // CSS matrix that lays a w x h page onto four corners
  const dx1 = b[0] - c[0], dx2 = d[0] - c[0], dx3 = a[0] - b[0] + c[0] - d[0], dy1 = b[1] - c[1], dy2 = d[1] - c[1], dy3 = a[1] - b[1] + c[1] - d[1];
  const D = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / D, hh = (dx1 * dy3 - dx3 * dy1) / D;
  const m = [b[0] - a[0] + g * b[0], b[1] - a[1] + g * b[1], g, d[0] - a[0] + hh * d[0], d[1] - a[1] + hh * d[1], hh, a[0], a[1], 1];
  return `matrix3d(${m[0] / w},${m[1] / w},0,${m[2] / w},${m[3] / h},${m[4] / h},0,${m[5] / h},0,0,1,0,${m[6]},${m[7]},0,1)`;
}
const SCR = { LT: { el: $('scr-pc'), w: 1280, h: 800 }, PH: { el: $('scr-phone'), w: 390, h: 844 } };
function turned() {                                     // a phone held upright, "bigger": the laptop's page lies sideways over the whole screen
  const W = innerWidth, H = innerHeight, top = 74, foot = 84, k = Math.min((W - 16) / 800, (H - top - foot) / 1280), w = 800 * k, h = 1280 * k, x = (W - w) / 2, y = top + (H - top - foot - h) / 2;
  return [[x + w, y], [x + w, y + h], [x, y + h], [x, y]];
}
function placeScreen(n, f, on) {
  const s = SCR[n], side = big && n === 'LT' && innerWidth < 720 && innerHeight > innerWidth && document.body.classList.contains('at-laptop');
  const q = side ? turned() : (on > 0 && corners(n, f) || null)?.map((p) => [p[0] * z.s + z.x, p[1] * z.s + z.y]);
  s.el.style.zIndex = side ? 3 : '';
  const area = q ? (q[1][0] - q[0][0]) * (q[3][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[3][0] - q[0][0]) : 0;
  const see = area > 200 && Math.min(...q.map((p) => p[0])) < innerWidth && Math.max(...q.map((p) => p[0])) > 0;
  s.el.style.visibility = see ? 'visible' : 'hidden'; if (!see) return;
  s.el.style.transform = quad(s.w, s.h, q); s.el.querySelector('.off').style.opacity = 1 - on;
}
// "bigger": the whole picture slides and grows until the screen fills the window
let big = false, z = { s: 1, x: 0, y: 0 };
function setBig(v) { big = v; document.body.classList.toggle('big', v); $('b-full').setAttribute('aria-label', v ? 'Back to normal size' : 'Make the screen bigger'); }
$('b-full').onclick = () => setBig(!big);
function zoomGoal(at) {
  const n = at === 'laptop' ? 'LT' : at === 'phone' ? 'PH' : null, q = n && corners(n, Math.min(T.frames - 1, Math.round(pos))); if (!q) return { s: 1, x: 0, y: 0 };
  const x0 = Math.min(q[0][0], q[3][0]), x1 = Math.max(q[1][0], q[2][0]), y0 = Math.min(q[0][1], q[1][1]), y1 = Math.max(q[2][1], q[3][1]);
  const W = innerWidth, H = innerHeight, narrow = W / H < 1.25, pad = narrow ? 10 : 18, foot = 84, top = narrow && n === 'PH' ? 70 : pad;
  const fit = Math.min((W - pad * 2) / (x1 - x0), (H - top - foot) / (y1 - y0));
  if (!big && !(narrow && (x1 - x0 > W || x0 < 0 || x1 > W))) return { s: 1, x: 0, y: 0 };
  const s = fit; return { s, x: W / 2 - s * (x0 + x1) / 2, y: (H - foot + top) / 2 - s * (y0 + y1) / 2 };
}

// ===================================================================== words for what is clicked inside the screens
let INFO = {}; fetch('info.json').then((r) => r.json()).then((d) => { INFO = d; }).catch(() => {});
let infoT = 0;
addEventListener('message', (e) => {
  if (e.origin !== location.origin || !e.data || e.data.from !== 'jarvis-app') return;
  if (e.data.mode) { const m = INFO[e.data.device]?.[e.data.mode]; if (!m) return; info.querySelector('.t span').textContent = m.name; info.querySelector('.for').textContent = m.for; info.querySelector('.good').textContent = m.good; info.classList.add('on'); infoT = performance.now(); }
  if (e.data.key === 'next') next(); if (e.data.key === 'prev') prev(); if (e.data.key === 'esc') setBig(false);
});
const WORDS = { phone: ['On your phone', 'The same Jarvis, in your pocket', 'Tap anything on the phone. It talks to your PC, so the heavy work happens at home.'] };

// ===================================================================== sound follows the film
const CUES = [[T.touch, () => snd.playTouch()], [T.bottom, () => { snd.playLanding(); kick(); }], [115, () => snd.playStep(0)], [135, () => snd.playStep(1)], [156, () => snd.playStep(2)], [177, () => snd.playStep(3)],
  [184, () => snd.playPut(true)], [226, () => snd.playPut(false)], [250, () => snd.playLid()], [M.aim - 24, () => snd.playCharge(true)], [M.fire, () => fire()]];
function kick() { const s = $('shake'); s.classList.remove('shake'); void s.offsetWidth; s.classList.add('shake'); }
let shotT = -1;
function impact() { const c = cover(), a = T.cam[M.fire], t = T.corner; void a; void t; return [clamp(c.x + 0.10 * FW * c.s, innerWidth * 0.05, innerWidth * 0.2), clamp(c.y + 0.13 * FH * c.s, 40, innerHeight * 0.2)]; }
function snapshot() { const s = document.createElement('canvas'); s.width = cracks.width; s.height = cracks.height; const c = cover(), x = s.getContext('2d');
  if (live) { live.draw(pos, performance.now() / 1000); x.drawImage(film, 0, 0, s.width, s.height); } void c; return s; }
function shatter(quiet) {
  const p = impact(), hole = breakGlass(p, quiet ? null : snapshot()); shotT = performance.now() - (quiet ? 5000 : 0);
  const w = downloads.offsetWidth, h = downloads.offsetHeight, k = Math.min(1.1, (hole.bw * 0.74) / w, (hole.bh * 0.74) / h);
  downloads.style.transform = `translate(${hole.bw * 0.45 - w / 2}px, ${hole.bh * 0.47 - h / 2}px) scale(${k})`;
  if (!quiet) { const fl = $('flash'); fl.style.setProperty('--fx', p[0] + 'px'); fl.style.setProperty('--fy', p[1] + 'px'); fl.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, easing: 'ease-out' }); kick(); }
}
function fire() { snd.playShot(); shatter(false); }

// ===================================================================== one picture
let lastAt = null;
function hush(id) { try { $(id).contentDocument.querySelectorAll('video,audio').forEach((v) => { v.muted = true; }); } catch { /* page not loaded yet */ } }   // clips go silent when the film moves on
let live = null, lastT = performance.now(), idleT = 0, idle = null, lastPos = -1, lastDraw = 0, slow = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
  if (idle !== null && moving()) { pos = idle; idle = null; }      // he goes on from exactly where he was, no jump
  const was = pos;
  if (moving()) {                                       // speed eases, so nothing jerks when a button is pressed
    const dir = Math.sign(goal - pos); vel += (dir * rate - vel) * Math.min(1, dt * (rate > 1.01 ? 7 : 14));
    let step = vel * FPS * dt; const left = goal - pos;
    if (dir * step <= 0) step = dir * 0.2; if (Math.abs(step) >= Math.abs(left)) { step = left; vel = 0; freeGoal = false; rate = 1; rateBoost = false; }
    pos += step; if (pos > was && pos - was < 8) for (const [f, fn] of CUES) if (was < f && pos >= f) fn();
    paint();
  } else vel = 0;
  if (pos < M.fire && shotT > 0) { shotT = -1; clearGlass(); }
  const at = moving() ? null : STOPS[stopIdx(pos)].id, near = Math.abs(pos - goal) < 26 ? STOPS[stopIdx(goal)].id : null;
  document.body.classList.toggle('at-laptop', at === 'laptop'); document.body.classList.toggle('at-phone', at === 'phone'); document.body.classList.toggle('at-screen', at === 'laptop' || at === 'phone');
  SCR.LT.el.classList.toggle('live', at === 'laptop'); SCR.PH.el.classList.toggle('live', at === 'phone' || at === 'laptop');
  if (big && at !== 'laptop' && at !== 'phone') setBig(false);
  if (at !== lastAt) { if (lastAt === 'laptop') hush('app-pc'); if (lastAt === 'phone') hush('app-phone'); lastAt = at; }
  // while the page waits at the laptop he keeps breathing: the film swings through the idle part and back
  let show = pos;
  if (at === 'laptop' && pos >= M.laptop && pos <= M.laptop_end) {
    if (idle === null) idleT = (pos - M.laptop) / FPS;
    idleT += dt; const L = M.laptop_end - M.laptop, x = (idleT * FPS) % (2 * L); show = idle = M.laptop + (x < L ? x : 2 * L - x);
  } else idle = null;
  snd.setRumble(moving() && goal > pos && pos < T.touch - 8 ? clamp((T.thrust[Math.floor(pos)] || 0) / 3) : 0);
  const g = zoomGoal(at), k = Math.min(1, dt * 9), was2 = z.s + z.x + z.y; z.s += (g.s - z.s) * k; z.x += (g.x - z.x) * k; z.y += (g.y - z.y) * k;
  if (Math.abs(g.s - z.s) < 0.0005 && Math.abs(g.x - z.x) + Math.abs(g.y - z.y) < 0.3) z = { ...g };
  const zooming = Math.abs(z.s + z.x + z.y - was2) > 0.01;
  if (live && (zooming || show !== lastPos || at === null || now - lastDraw > 500) && !(at && !zooming && now - lastDraw < 31)) { live.draw(show, now / 1000, { view: z }); lastPos = show; lastDraw = now; }
  // the laptop goes dark when the phone's turn comes
  placeScreen('LT', pos, smooth(248, 262, pos) * (1 - 0.93 * smooth(M.laptop_end + 4, M.phone - 4, pos))); placeScreen('PH', pos, 1);
  const words = WORDS[at] && innerWidth > 720 && !big ? WORDS[at] : null;
  if (words && sect.dataset.k !== at) { sect.dataset.k = at; sect.children[0].textContent = words[0]; sect.children[1].textContent = words[1]; sect.children[2].textContent = words[2]; }
  sect.classList.toggle('on', !!words);
  if (!(at === 'laptop' || at === 'phone') || now - infoT > 9000) info.classList.remove('on');
  const el = shotT > 0 ? (now - shotT) / 1000 : -1;
  if (el >= 0 && (el < 2.4 || el > 4.9 && el < 5.2)) drawCracks(el);
  downloads.classList.toggle('on', el > 0.75); $('credit').classList.toggle('on', pos >= M.end - 1);
  void near;
}

// ===================================================================== start
initGlass(cracks); fitGlass();
addEventListener('resize', () => { live?.resize(); fitGlass(); lastPos = -1; if (shotT > 0) { shatter(true); } });
for (const [k, url] of Object.entries(DOWNLOADS)) { const a = $('dl-' + k); if (url) a.href = url; }
const tap = $('tapsound'), bs = $('b-sound'); let on = !Q.has('mute');
bs.classList.toggle('off', !on);
bs.onclick = () => { on = !on; bs.classList.toggle('off', !on); snd.setSound(on); tap.classList.add('gone'); };
for (const ev of ['pointerdown', 'touchend', 'keydown']) addEventListener(ev, () => { if (on) { snd.audio(); tap.classList.add('gone'); } }, { passive: true });
if (!on || snd.audio()?.state === 'running') tap.classList.add('gone');
paint();
if (!Q.has('noapp')) { $('app-pc').src = 'app/index.html'; $('app-phone').src = 'phone/index.html'; }
const { makeLive } = await import('./live.js');
live = await makeLive(film, T, (p) => { document.querySelector('#load u').style.width = Math.round(p * 100) + '%'; });
$('load').classList.add('gone'); $('black').classList.add('gone');
window.__site = { live, T, go, next, prev, jump, setPos(f) { pos = goal = f; lastPos = -1; paint(); }, get pos() { return pos; }, get moving() { return moving(); } };
if (!Q.has('f')) { lastT = performance.now(); go(STOPS[1].at); }
requestAnimationFrame(frame);
