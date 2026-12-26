// Sounds: recorded thrusters, blast, boom and thud plus synthesized repulsor, glass and steps. One compressor, one outdoor reverb.
let ac = null, soundOn = true, bus = null, verb = null;
const SFX = { thrust: 'sfx/thrust.mp3', blast: 'sfx/blast.mp3', boom: 'sfx/boom.mp3', thud: 'sfx/thud.mp3' }, BUF = {};
function audio() {
  if (!soundOn) return null;
  if (!ac) {
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.25;
    comp.connect(ac.destination);
    bus = ac.createGain(); bus.gain.value = 0.9; bus.connect(comp);
    verb = ac.createConvolver(); verb.buffer = impulse(ac, 2.4, 2.6);       // open night air, a building far behind
    const wet = ac.createGain(); wet.gain.value = 0.32; verb.connect(wet); wet.connect(comp);
    for (const [k, url] of Object.entries(SFX))
      fetch(url).then((r) => r.arrayBuffer()).then((b) => ac.decodeAudioData(b)).then((d) => { BUF[k] = d; }).catch(() => {});
  }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}
function impulse(a, sec, decay) {                    // a stereo reverb tail: decaying noise with early reflections
  const n = Math.floor(a.sampleRate * sec), b = a.createBuffer(2, n, a.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay);
    for (const [t, g] of [[0.011, 0.5], [0.023, 0.35], [0.041, 0.25], [0.067, 0.18]]) d[Math.floor(t * a.sampleRate) + c * 13] += g;
  }
  return b;
}
function out(gain, wet = true) {                     // a gain node into the mix (and the reverb)
  const g = ac.createGain(); g.gain.value = gain; g.connect(bus); if (wet) g.connect(verb); return g;
}
function playBuf(name, { at = 0, gain = 1, rate = 1, lp = 0, wet = true } = {}) {
  const b = BUF[name]; if (!b) return null;
  const s = ac.createBufferSource(); s.buffer = b; s.playbackRate.value = rate;
  let node = s;
  if (lp) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; s.connect(f); node = f; }
  node.connect(out(gain, wet)); s.start(ac.currentTime + at);
  return s;
}
function noiseBuf(a, sec) {
  const b = a.createBuffer(1, a.sampleRate * sec, a.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}
function burst({ at = 0, dur = 0.2, type = 'bandpass', f = 1000, q = 1, gain = 0.3, attack = 0.002 }) {
  const t = ac.currentTime + at, n = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
  n.buffer = noiseBuf(ac, dur + 0.05); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  n.connect(fl); fl.connect(g); g.connect(bus); g.connect(verb); n.start(t); n.stop(t + dur + 0.05);
}
function sub(at, f0, f1, dur, gain) {                // a sine body drop: the weight you feel in your chest
  const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.05);
}
function glass(at, amount) {                         // a pane breaking: a sharp crack, then many small pieces ringing
  burst({ at, dur: 0.09, type: 'highpass', f: 2500, q: 0.7, gain: 0.55 * amount, attack: 0.001 });
  for (let i = 0; i < 46 * amount; i++) {
    const t = at + 0.02 + Math.pow(Math.random(), 1.8) * 1.3;
    burst({ at: t, dur: 0.03 + Math.random() * 0.12, type: 'bandpass', f: 2800 + Math.random() * 7000, q: 18 + Math.random() * 30, gain: 0.05 + Math.random() * 0.1 });
  }
}
function playCharge(big = false) {                   // the repulsor powering up: a rising whine on a swelling hum
  const a = audio(); if (!a) return;
  const t = a.currentTime, dur = big ? 2.2 : 1.7, o = out(1);
  o.gain.setValueAtTime(0.0001, t); o.gain.exponentialRampToValueAtTime(big ? 0.3 : 0.22, t + dur * 0.9); o.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.3);
  const f = a.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 3;
  f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(big ? 4200 : 3400, t + dur);
  for (const det of [0, 9, -7]) {
    const s = a.createOscillator(); s.type = 'sawtooth'; s.detune.value = det;
    s.frequency.setValueAtTime(70, t); s.frequency.exponentialRampToValueAtTime(big ? 900 : 700, t + dur);
    const vib = a.createOscillator(), vg = a.createGain(); vib.frequency.value = 7; vg.gain.value = 6;
    vib.connect(vg); vg.connect(s.frequency); vib.start(t); vib.stop(t + dur + 0.4);
    s.connect(f); s.start(t); s.stop(t + dur + 0.4);
  }
  f.connect(o);
  const hum = a.createOscillator(), hg = a.createGain(); hum.frequency.value = 48;
  hg.gain.setValueAtTime(0.0001, t); hg.gain.exponentialRampToValueAtTime(0.25, t + dur); hg.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.3);
  hum.connect(hg); hg.connect(bus); hum.start(t); hum.stop(t + dur + 0.4);
  burst({ at: 0, dur: dur, type: 'highpass', f: 6000, q: 0.5, gain: 0.025, attack: dur * 0.9 });   // air crackling around the palm
}
function playHoloBlip() {
  const a = audio(); if (!a) return;
  const t = a.currentTime;
  [880, 1320, 1760].forEach((fr, i) => {
    const o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.value = fr;
    g.gain.setValueAtTime(0.0001, t + i * 0.06); g.gain.exponentialRampToValueAtTime(0.06, t + i * 0.06 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.06 + 0.25);
    o.connect(g); g.connect(bus); g.connect(verb); o.start(t + i * 0.06); o.stop(t + i * 0.06 + 0.3);
  });
}
function playLanding() {                             // heavy armour hitting concrete
  const a = audio(); if (!a) return;
  playBuf('boom', { gain: 0.9, rate: 0.72, lp: 900 });
  playBuf('thud', { gain: 1.0, rate: 0.6, lp: 1200 });
  sub(0, 90, 32, 0.9, 0.9);
  burst({ at: 0.01, dur: 0.35, type: 'bandpass', f: 1800, q: 0.8, gain: 0.35 });          // the concrete cracks
  for (let i = 0; i < 14; i++) burst({ at: 0.08 + Math.random() * 0.7, dur: 0.04 + Math.random() * 0.08, type: 'bandpass', f: 600 + Math.random() * 2400, q: 4, gain: 0.04 + Math.random() * 0.06 });   // grit falling
}
function playShot() {
  const a = audio(); if (!a) return;
  playBuf('blast', { gain: 1.0, rate: 1.0 });
  playBuf('boom', { gain: 0.55, rate: 0.85, lp: 700, at: 0.02 });
  sub(0, 140, 38, 0.7, 0.8);
  const z = a.createOscillator(), zg = a.createGain(), zf = a.createBiquadFilter(), t = a.currentTime;   // the beam itself
  z.type = 'sawtooth'; z.frequency.setValueAtTime(1900, t); z.frequency.exponentialRampToValueAtTime(110, t + 0.4);
  zf.type = 'lowpass'; zf.frequency.value = 2600;
  zg.gain.setValueAtTime(0.18, t); zg.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
  z.connect(zf); zf.connect(zg); zg.connect(bus); zg.connect(verb); z.start(t); z.stop(t + 0.5);
  glass(0.05, 1);
}
let rumble = null;
function setRumble(level) {                          // the boot thrusters while he flies down (recorded rocket roar)
  const a = ac && soundOn ? ac : null;
  if (!a || !BUF.thrust) return;
  if (!rumble) {
    const s = a.createBufferSource(); s.buffer = BUF.thrust; s.loop = true;
    const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
    const g = a.createGain(); g.gain.value = 0;
    s.connect(f); f.connect(g); g.connect(bus); s.start();
    rumble = { g, f, s };
  }
  rumble.g.gain.setTargetAtTime(level * 0.8, a.currentTime, 0.08);
  rumble.f.frequency.setTargetAtTime(500 + level * 2500, a.currentTime, 0.1);
  rumble.s.playbackRate.setTargetAtTime(0.85 + level * 0.25, a.currentTime, 0.2);
}

function setSound(on) { soundOn = on; if (!on && rumble) rumble.g.gain.value = 0; if (on) audio(); if (ac && !on) ac.suspend(); }
function playTouch() {                               // boots reach the roof
  const a = audio(); if (!a) return;
  playBuf('thud', { gain: 0.55, rate: 0.85, lp: 1500 }); sub(0, 120, 45, 0.35, 0.5);
}
function playStep(n) {                               // armour walking on wet stone
  const a = audio(); if (!a) return;
  playBuf('thud', { gain: 0.26, rate: 1.05 + (n % 3) * 0.06, lp: 1700 });
  sub(0, 105, 52, 0.16, 0.22);
  burst({ at: 0.004, dur: 0.05, type: 'bandpass', f: 2600, q: 5, gain: 0.05 });
  burst({ at: 0.05, dur: 0.07, type: 'bandpass', f: 4200, q: 9, gain: 0.022 });
}
function playPut(soft) {                             // a laptop on wood
  const a = audio(); if (!a) return;
  sub(0, 190, 95, 0.09, soft ? 0.10 : 0.2); burst({ dur: 0.05, type: 'lowpass', f: 900, q: 0.6, gain: soft ? 0.06 : 0.13 });
}
function playLid() {                                 // hinge and power-on
  const a = audio(); if (!a) return;
  burst({ dur: 0.035, type: 'bandpass', f: 3100, q: 6, gain: 0.06 }); playHoloBlip();
}
export { audio, setSound, setRumble, playCharge, playLanding, playShot, playTouch, playStep, playPut, playLid };
