// The shot: the screen glass breaks in the top-left corner like real tempered glass. Pieces in the corner box fall out
// carrying the picture that was on them; the dark box left behind holds the downloads.
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
let cracks, cctx, hole = null;
export function initGlass(canvas) { cracks = canvas; cctx = canvas.getContext('2d'); }
export function fitGlass() { const d = Math.min(2, devicePixelRatio || 1); cracks.width = Math.round(innerWidth * d); cracks.height = Math.round(innerHeight * d); }
export function clearGlass() { hole = null; cctx.setTransform(1, 0, 0, 1, 0, 0); cctx.clearRect(0, 0, cracks.width, cracks.height); }
export function breakGlass(impact, snap) { hole = makeHole(impact); hole.snap = snap; return hole; }
const rnd = (a, b) => a + Math.random() * (b - a);
function makeHole(impact) {
  const W = innerWidth, H = innerHeight, phone = W < 720;
  const [ix, iy] = impact;
  const bw = phone ? W * 0.9 : clamp(W * 0.34, 330, 470);
  const bh = Math.max(phone ? clamp(H * 0.42, 300, 380) : clamp(H * 0.5, 320, 430), iy + 80);
  const crackR = Math.max(bw, bh) * 1.45;
  // the fracture mesh: rays all the way round the impact, rings across them
  const RAYS = 40, ang = [], rad = [];
  for (let i = 0; i < RAYS; i++) ang.push(2 * Math.PI * (i / RAYS) + rnd(-0.05, 0.05));
  for (let r = 18; r < crackR * 1.1; r *= rnd(1.22, 1.34)) rad.push(r);
  const V = ang.map((a, i) => rad.map((r) => {
    const aa = a + rnd(-0.03, 0.03), rr = r * rnd(0.93, 1.07);
    return [ix + Math.cos(aa) * rr, iy + Math.sin(aa) * rr];
  }));
  ang.push(ang[0]); V.push(V[0]);                               // the last ray is the first one again: a closed circle
  // ring segments bend a little in the middle, like real cracks
  const mid = (p, q) => { const t = rnd(0.4, 0.6), n = rnd(-0.12, 0.12), dx = q[0] - p[0], dy = q[1] - p[1];
    return [p[0] + dx * t - dy * n, p[1] + dy * t + dx * n]; };
  const M = ang.slice(0, -1).map((_, i) => rad.map((_, k) => mid(V[i][k], V[i + 1][k])));
  const inBox = (x, y) => x < bw && y < bh;
  const shards = [];
  for (let i = 0; i < RAYS; i++) for (let k = -1; k < rad.length - 1; k++) {
    const pts = k < 0 ? [[ix, iy], V[i][0], M[i][0], V[i + 1][0]]
                      : [V[i][k], M[i][k], V[i + 1][k], V[i + 1][k + 1], M[i][k + 1], V[i][k + 1]];
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    const r = Math.hypot(cx - ix, cy - iy);
    const falls = inBox(cx, cy);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    shards.push({ pts, cx, cy, r, i, k, falls, bb: [x0, y0, x1 - x0, y1 - y0],
      delay: 0.1 + (r / Math.max(bw, bh)) * 0.35 + rnd(0, 0.12),          // the pieces nearest the impact go first
      vx: rnd(-40, 120), vy: rnd(-90, 20), w: rnd(-5, 5), life: rnd(0.8, 1.2),
      ring: falls || Math.random() < 0.7 });                                // outside the box some rings stay unbroken
  }
  // neighbours (shards are stored ray by ray, rad.length cells per ray, the first one the triangle at the impact)
  const at = (i, k) => (k < -1 || k > rad.length - 2) ? null : shards[((i + RAYS) % RAYS) * rad.length + k + 1];
  for (const s of shards) { s.outer = at(s.i, s.k + 1); s.next = at(s.i + 1, s.k); s.prev = at(s.i - 1, s.k); }
  return { ix, iy, bw, bh, crackR, shards, snap: null };
}
function path(pts, dx = 0, dy = 0) {
  cctx.beginPath(); cctx.moveTo(pts[0][0] + dx, pts[0][1] + dy);
  for (let j = 1; j < pts.length; j++) cctx.lineTo(pts[j][0] + dx, pts[j][1] + dy);
  cctx.closePath();
}
export function drawCracks(el) {                                // el = seconds since the shot
  const dpr = cracks.width / innerWidth;
  cctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cctx.clearRect(0, 0, innerWidth, innerHeight);
  if (!hole) return;
  const { ix, iy, crackR, shards } = hole;
  const reach = crackR * (1 - Math.pow(1 - clamp(el / 0.16), 3));   // cracks race out in ~0.16 s
  // 1. the hole: every piece that has started to fall leaves dark behind it
  cctx.fillStyle = '#04070b'; cctx.strokeStyle = '#04070b'; cctx.lineWidth = 1.2;
  for (const s of shards) if (s.falls && el > s.delay) { path(s.pts); cctx.fill(); cctx.stroke(); }
  // 2. cracks in the glass that stays: a dark line with a bright edge, fading with distance
  cctx.lineCap = 'round'; cctx.lineJoin = 'round';
  for (const s of shards) {
    if (s.falls && el > s.delay) continue;
    if (s.r > reach) continue;
    const a = Math.pow(clamp(1 - s.r / crackR), 0.55);
    const pts = s.pts, n = pts.length;
    // radial edge on the left side of the cell, ring edge on its outer side
    const radial = s.k < 0 ? [pts[0], pts[1]] : [pts[0], pts[n - 1]];
    const ring = s.k < 0 ? [pts[1], pts[2], pts[3]] : [pts[n - 1], pts[n - 2], pts[n - 3]];
    for (const [line, on] of [[radial, true], [ring, s.ring]]) {
      if (!line || !on) continue;
      for (const pass of [0, 1]) {
        cctx.beginPath(); cctx.moveTo(line[0][0] + pass * 0.7, line[0][1] + pass * 0.7);
        for (let j = 1; j < line.length; j++) cctx.lineTo(line[j][0] + pass * 0.7, line[j][1] + pass * 0.7);
        cctx.strokeStyle = pass ? `rgba(240,248,255,${0.95 * a})` : `rgba(6,9,14,${0.8 * a})`;
        cctx.lineWidth = pass ? 0.9 : 1.8; cctx.stroke();
      }
    }
  }
  // 3. a cold glow on the broken rim of the hole
  cctx.save(); cctx.shadowColor = 'rgba(80,200,255,.9)'; cctx.shadowBlur = 12;
  cctx.strokeStyle = 'rgba(190,235,255,.85)'; cctx.lineWidth = 1.1;
  for (const s of shards) {
    if (!s.falls || el <= s.delay) continue;
    const p = s.pts, n = p.length;
    for (const [t, seg] of [[s.outer, s.k < 0 ? [p[1], p[2], p[3]] : [p[n - 3], p[n - 2], p[n - 1]]],
                            [s.prev, s.k < 0 ? [p[0], p[1]] : [p[0], p[5]]], [s.next, s.k < 0 ? [p[3], p[0]] : [p[2], p[3]]]]) {   // shared edge with a piece that stays
      if (!t || t.falls) continue;
      cctx.beginPath(); cctx.moveTo(...seg[0]); for (let j = 1; j < seg.length; j++) cctx.lineTo(...seg[j]); cctx.stroke();
    }
  }
  cctx.restore();
  // 4. the falling pieces: the picture that was on them, a glass sheen, a bright broken edge
  for (const s of shards) {
    if (!s.falls || el <= s.delay) continue;
    const t = el - s.delay, fade = 1 - t / s.life;
    if (fade <= 0) continue;
    const dx = s.vx * t, dy = s.vy * t + 0.5 * 2400 * t * t, rot = s.w * t;
    cctx.save();
    cctx.globalAlpha = fade;
    cctx.translate(s.cx + dx, s.cy + dy); cctx.rotate(rot); cctx.translate(-s.cx, -s.cy);
    path(s.pts); cctx.save(); cctx.clip();
    const [bx, by, bw, bh] = s.bb;
    // copy only the part of the picture under this piece, kept inside the canvas (Safari draws nothing otherwise)
    const sx = clamp(bx, 0, innerWidth), sy = clamp(by, 0, innerHeight);
    const sw = clamp(bx + bw, 0, innerWidth) - sx, sh = clamp(by + bh, 0, innerHeight) - sy;
    if (hole.snap && sw > 1 && sh > 1) cctx.drawImage(hole.snap, sx * dpr, sy * dpr, sw * dpr, sh * dpr, sx, sy, sw, sh);
    const g = cctx.createLinearGradient(bx, by, bx + bw, by + bh);
    g.addColorStop(0, 'rgba(210,235,255,.22)'); g.addColorStop(0.5, 'rgba(210,235,255,.04)'); g.addColorStop(1, 'rgba(210,235,255,.16)');
    cctx.fillStyle = g; cctx.fillRect(bx, by, bw, bh);
    cctx.restore();
    cctx.strokeStyle = 'rgba(240,250,255,.8)'; cctx.lineWidth = 0.9; cctx.stroke();
    cctx.restore();
  }
}

