// The website's stand-in for the Jarvis program. The page is the real Jarvis page; this file plays the part of the PC
// behind it with a few ready examples, so every button does something. Nothing here leaves the visitor's browser.
(() => {
  const store = (init) => { const m = new Map(Object.entries(init || {})); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); }, clear: () => m.clear(), key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; } }; };
  const now = Date.now(), H = 3600e3;
  const chats = [
    { id: 'th_0000000000000001', mode: 'code', name: 'Tic-tac-toe with neon lights', pinned: true, savedAt: now - 2 * H, updatedAt: now - 2 * H, items: [{ who: 'you', text: 'make a tic-tac-toe game against a bot' }, { who: 'jarvis', text: 'Done. It is one page, **tictactoe.html**: you play X, the bot plays O, and the winning line lights up.' }] },
    { id: 'th_0000000000000002', mode: 'chat', name: 'Weekend in Vienna', savedAt: now - 5 * H, updatedAt: now - 5 * H, items: [{ who: 'you', text: 'plan a relaxed weekend in Vienna' }, { who: 'jarvis', text: '**Saturday**\n• Morning: Naschmarkt for breakfast\n• Afternoon: Belvedere\n• Evening: a walk through the first district\n\n**Sunday**\n• Morning: Schönbrunn gardens\n• Afternoon: a long coffee before the train' }] },
    { id: 'th_0000000000000003', mode: 'computer', name: 'Sort the Downloads folder', savedAt: now - 26 * H, updatedAt: now - 26 * H, items: [{ who: 'you', text: 'sort my Downloads folder by type' }, { who: 'jarvis', text: 'Sorted into Pictures, Documents, Installers and Music. Nothing was deleted.' }] },
    { id: 'th_0000000000000004', mode: 'chat', name: 'Email to the landlord', savedAt: now - 50 * H, updatedAt: now - 50 * H, items: [{ who: 'you', text: 'write a short email about the broken heating' }, { who: 'jarvis', text: 'Hello,\n\nThe heating in the living room has not worked since Monday. Could you send someone this week? I am home every day after 4 pm.\n\nThank you!' }] },
  ];
  for (const [k, v] of [['localStorage', store({ jarvis_saved_chats: JSON.stringify(chats), jarvis_chats_moved: '1' })], ['sessionStorage', store()]]) { try { Object.defineProperty(window, k, { value: v, configurable: true }); } catch (e) {} }

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), on = {}, $ = (s, r = document) => r.querySelector(s);
  const fire = (ev, d) => { for (const f of [...(on[ev] || [])]) { try { f(d); } catch (e) { console.warn('demo', ev, e); } } };
  const site = (d) => { try { parent !== window && parent.postMessage({ from: 'jarvis-app', device: 'pc', ...d }, location.origin); } catch (e) {} };
  const jobs = {};                                                            // one job per place: ws (chat, code, screen), image, video, blender, agent
  class Stopped extends Error {}
  function start(lane, fn) { halt(lane); const j = jobs[lane] = { off: false, wait: async (ms) => { await sleep(ms); if (j.off) throw new Stopped(); } }; (async () => { try { await fn(j); } catch (e) { if (!(e instanceof Stopped)) console.warn(e); } finally { if (jobs[lane] === j) delete jobs[lane]; } })(); }
  function halt(lane) { const j = jobs[lane]; if (!j) return false; j.off = true; delete jobs[lane]; return true; }
  function note(text) { const box = $('#toasts'); if (!box) return; const t = document.createElement('div'); t.className = 'toast info'; t.innerHTML = '<i>i</i><span></span>'; $('span', t).textContent = text; box.append(t); while (box.children.length > 3) box.firstChild.remove(); setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, 5200); }
  const answers = {}; const ask = (id) => new Promise((r) => { answers[id] = r; });

  // ------------------------------------------------------------------ chat
  const SAY = [
    [/capital of australia/, 'The capital of Australia is **Canberra**. Many people guess Sydney, but Canberra was built as a compromise between Sydney and Melbourne.'],
    [/\b(disk|drives?|storage)\b/, 'On your PC I would look at your drives. Here, click **Agent** on the left and try the disk space example.'],
    [/news|artemis|\blatest\b/, 'At home I would search the web now and show you where each answer comes from. This website shows examples only, so I would rather not invent news here.'],
    [/day off|e-?mail/, '**Subject: Day off on Friday**\n\nHi,\n\nCould I take this Friday off? My tasks for the week will be finished by Thursday, and I will hand over anything open before I leave.\n\nThank you!'],
    [/fun fact|\bspace\b|venus/, 'A day on Venus is longer than its year. Venus needs about **243 Earth days** to turn once, but only about **225 days** to go around the Sun.'],
    [/\b(pictures?|images?|photos?)\b/, 'I make pictures too. Click **Image** on the left and pick one of the examples.'],
    [/\b(videos?|clips?|film)\b/, 'I make short videos with sound too. Click **Video** on the left and pick one of the examples.'],
    [/\b3d\b/, 'I build 3D models too. Click **3D** on the left and pick one of the examples.'],
    [/\b(free|price|cost|pay)\b/, 'Jarvis is free. It runs on your own computer, so there is no account and no subscription.'],
    [/\b(privacy|private|safe)\b|my data/, 'Your chats stay on your PC. The models run there too, so nothing you write has to leave your computer.'],
    [/vienna|weekend|\bplan (my|a|the)\b/, '**Saturday:** market breakfast, a museum, a long walk.\n**Sunday:** gardens in the morning, coffee before the train.\n\nTell me what you like and I will change it.'],
    [/\b(code|game|website|script|app|timer)\b/, 'I can build that. Click **Code** on the left and pick one of the examples.'],
    [/who are you|what can you do|\bhelp\b|^(hi|hey|hello)\b/, 'Hi, I am Jarvis. I run on **your own PC**. I can:\n• answer questions and write for you\n• build and fix code in your projects\n• use your computer with mouse and keyboard\n• make pictures, videos and 3D models\n• do all of that from your phone\n\nClick a mode on the left and try it.'],
  ];
  const answerFor = (t) => (SAY.find(([re]) => re.test(t.toLowerCase())) || [0, 'This is the website version of me, so I only know a few examples. On your own PC I would answer this properly.\n\nTry one of these:\n• **what can you do**\n• **tell me a fun fact about space**\n• **write a short polite email asking for a day off**'])[1];
  const talk = (d) => start('ws', async (j) => {
    await j.wait(350); fire('talk_status', { text: 'Thinking...' }); await j.wait(650);
    const mine = (d.files || []).filter((f) => f.name !== 'Earlier in this conversation').length + (d.images || []).length;
    const text = mine ? 'I got your file, but this is only a website: it stays in your browser and I did not open it. On your PC I would read it and answer.' : answerFor(d.text), bits = text.match(/[^\s]+\s*/g) || [text]; 
    for (let i = 0; i < bits.length; i += 3) { fire('talk_delta', { text: bits.slice(i, i + 3).join('').replace(/ $/, '') }); await j.wait(45); }
    fire('talk_reply', { text, segments: 0 });
  });

  // ------------------------------------------------------------------ code
  const PROJECTS = [
    { re: /\btic\b|\btoe\b/, like: /\b(games?|play|bot)\b/, file: 'tictactoe.html', name: 'tic-tac-toe', steps: ['Lay out the board and the page', 'Let the bot answer every move', 'Add the winning line and the glow', 'Play it and check that it works'], how: ['one page, a 3 by 3 grid', 'looks ahead at every possible game', 'drawn with SVG, short and smooth', 'clicks through a full game'], done: 'Done. It is one page, **tictactoe.html**. You play X, the bot plays O and never loses. Click the preview to play.' },
    { re: /timer|focus|pomodoro|clock|countdown/, file: 'timer.html', name: 'focus timer', steps: ['Draw the ring and the time', 'Start, pause and reset', 'Switch between focus and break', 'Run it and check the times'], how: ['an SVG circle that empties', 'keeps exact time, even in the background', '25 and 5 minutes, both changeable', 'presses every button once'], done: 'Done. **timer.html** has a 25 minute focus round and a 5 minute break, with start, pause and reset.' },
  ];
  function replan(steps, text) {                                               // "skip step 2, add a score" changes the plan
    let rest = text.trim(); const out = [...steps], cut = rest.match(/\b(?:skip|remove|drop|delete|without)\s+(?:the\s+)?(?:step\s+)?(\d+|last\s+step)\b[\s,.]*(?:and\b)?\s*/i);
    if (cut) { const n = /^\d/.test(cut[1]) ? +cut[1] - 1 : out.length - 1; if (out.length > 1 && out[n]) out.splice(n, 1); rest = rest.replace(cut[0], '').trim(); }
    if (rest) out.splice(Math.max(0, out.length - 1), 0, { text: (rest[0].toUpperCase() + rest.slice(1)).slice(0, 70), how: 'added because you asked', state: 'todo' });
    return out;
  }
  const code = (d) => start('ws', async (j) => {
    lastTid = d.tid; const id = { tid: d.tid }, step = (kind, x) => fire('ws_step', { kind, ...id, ...x }), t = d.text.split('\nAttached files:')[0].toLowerCase(); let tok = 0, asked = false;
    const type = async (think, src, n = 26) => {
      for (let i = 0; i < think.length; i += 9) { step('live', { text: think.slice(0, i + 9), detail: '' }); tok += 3; step('tokens', { text: String(tok) }); await j.wait(30); }
      for (let i = 1; i <= n; i++) { step('live', { text: think, detail: src.slice(0, Math.round(src.length * i / n)) }); tok += Math.round(src.length / n / 3.6); step('tokens', { text: String(tok) }); await j.wait(70); }
    };
    if (/hello\.py|prints? the date|\bpython\b/.test(t)) {
      await type('A small script. It needs datetime, one print, and I should run it once to be sure.', 'from datetime import date\n\nprint("Hello! Today is", date.today().strftime("%A, %d %B %Y"))\n', 10);
      step('step', { text: 'write_file hello.py', detail: 'The script itself' }); await j.wait(500);
      step('step', { text: 'python hello.py', detail: 'Run it once to check' }); await j.wait(700);
      step('result', { detail: 'Hello! Today is ' + new Date().toLocaleDateString('en-GB', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' }) });
      step('preview', { detail: JSON.stringify({ token: 'demo', main: 'hello.py', files: [{ path: 'hello.py', kind: 'code', run: true }] }) });
      step('done', { text: 'Done. **hello.py** prints today\'s date, and I ran it once to check.' }); step('end'); return;
    }
    const known = PROJECTS.find((x) => x.re.test(t)), p = known || PROJECTS.find((x) => x.like?.test(t)) || PROJECTS[1];
    if (!known) { step('info', { text: `This website can only show ready examples, so here is one: a ${p.name}.` }); await j.wait(500); }
    const src = await fetch('files/' + p.file).then((r) => r.text()).catch(() => '<!doctype html>');
    if (d.ultracode) {
      let steps = p.steps.map((text, i) => ({ text, how: p.how[i], state: 'todo' }));
      await type(`${known ? 'They want' : 'The example is'} a ${p.name}. I will split it into a few steps and check each one before I go on.`, '', 0);
      step('plan', { detail: JSON.stringify({ steps }) });
      for (;;) { const q = 'q' + Math.random(); step('plan_ask', { id: q }); const a = await ask(q); if (j.off) throw new Stopped(); if (a.ok) break; await j.wait(700); asked = true; steps = replan(steps, a.text || ''); step('plan_set', { detail: JSON.stringify({ steps }) }); }
      for (let i = 0; i < steps.length; i++) {
        step('plan_update', { detail: JSON.stringify({ i, state: 'active' }) }); const a = Math.floor(src.length * i / steps.length), b = Math.floor(src.length * (i + 1) / steps.length);
        await type(`Step ${i + 1}: ${steps[i].text.toLowerCase()}. ${steps[i].how}.`, src.slice(a, Math.min(b, a + 1600)), 16);
        step('step', { text: i === steps.length - 1 ? `test_page ${p.file}` : `${i ? 'edit_file' : 'write_file'} ${p.file}`, detail: steps[i].how }); await j.wait(350);
        step('plan_update', { detail: JSON.stringify({ i, state: 'done', note: i === steps.length - 1 ? 'works, no errors' : steps[i].how }) }); await j.wait(1900);
      }
    } else {
      await type(`${known ? 'They want' : 'The example is'} a ${p.name}. One page is enough: the layout first, then the logic, then I test it.`, src.slice(0, 2400), 30);
      step('step', { text: 'write_file ' + p.file, detail: 'The whole page in one file' }); await j.wait(600);
      step('step', { text: 'test_page ' + p.file, detail: 'Open it, click through it, look for errors' }); await j.wait(900);
      step('result', { detail: 'Opened. No errors.\nClicked every button once: all of them react.' });
    }
    step('preview', { detail: JSON.stringify({ token: 'demo', main: p.file, files: [{ path: p.file, kind: 'html' }] }) });
    step('done', { text: p.done + (asked ? '\n\nThis website shows the ready example, so your change is only in the plan. On your PC it is in the result too.' : '') }); step('end');
  });

  // ------------------------------------------------------------------ the pretend desktop for Computer use and JDive
  const I = { notes: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 11h7M9 15h7"/>', music: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.500" cy="16" r="2.5"/>', web: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>', paint: '<path d="M4 20c4 0 5-1 5-4l9-11 2 2L9 16"/>', gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M5.600 18.400l2.100-2.100M16.300 7.700l2.100-2.100"/>' };
  const APPS = { notes: 'Notepad', music: 'Music', web: 'Browser', paint: 'Paint', gear: 'Settings' };
  let desk, cur, cx = 900, cy = 520;
  function buildDesk() {
    if (desk) return desk; desk = document.createElement('div'); desk.id = 'desk';
    const ic = (k) => `<svg viewBox="0 0 24 24">${I[k]}</svg>`;
    const win = (k, body) => `<section class="dk-win" data-w="${k}"><header>${ic(k)}<b>${APPS[k]}</b><i class="dk-min"></i><i class="dk-max"></i><i class="dk-close" data-close="${k}">&times;</i></header>${body}</section>`;
    desk.innerHTML = '<div class="dk-wall"></div><div class="dk-pill"><span></span><b>Jarvis is working</b><button type="button">Stop</button></div>' +
      '<div class="dk-start"><div class="dk-search"></div><div class="dk-hit"></div></div>' +
      win('notes', '<div class="dk-text" contenteditable="true" spellcheck="false"></div>') +
      win('music', '<div class="dk-mu"><nav><u>Home</u><u>Search</u><u data-k="liked">Liked Songs</u></nav><div><h4>Good evening</h4><ol>' + ['Night drive', 'Slow tide', 'Glass city', 'Paper moon', 'Northern line'].map((n, i) => `<li data-song="${i}"><span>${i + 1}</span>${n}<em>${3 + i % 2}:${10 + i * 7}</em></li>`).join('') + '</ol></div><footer><b>Nothing playing</b><button type="button" data-k="play"></button><span class="dk-eq"><i></i><i></i><i></i><i></i><i></i></span></footer></div>') +
      win('web', '<div class="dk-web"><div class="dk-url" contenteditable="true" spellcheck="false"></div><div class="dk-page"></div></div>') +
      win('paint', '<div class="dk-paint"><div class="dk-tools">' + Object.values(PAINT).map((c) => `<i style="background:${c}"></i>`).join('') + '</div><canvas width="1040" height="560"></canvas></div>') +
      win('gear', '<div class="dk-set"><nav><u data-set="system">System</u><u data-k="display" data-set="display">Display</u><u data-set="sound">Sound</u><u data-set="network">Network</u></nav><div><h4>Display</h4>' +
        '<div data-part="system" hidden><p>This is an example PC on a website.</p><p>Nothing you do here changes your own PC.</p></div><div data-part="display"><p>Brightness</p><div class="dk-slide"><i></i></div><p>Night light</p><button type="button" class="dk-tog" data-k="night" aria-label="Night light"></button></div>' +
        '<div data-part="sound" hidden><p>Volume</p><div class="dk-slide"><i></i></div></div><div data-part="network" hidden><p>Connected</p></div></div></div>') +
      '<svg class="dk-ink" viewBox="0 0 1280 800"></svg><div class="dk-bar"><button type="button" class="dk-win-btn" data-k="start"><i></i><i></i><i></i><i></i></button>' + Object.keys(APPS).map((k) => `<button type="button" data-app="${k}" title="${APPS[k]}">${ic(k)}</button>`).join('') + '<span class="dk-clock"></span></div>' +
      '<svg id="dk-cur" viewBox="0 0 24 24"><path d="M5 2.500 19 13.200l-6.200.9 3.500 6.600-2.700 1.400-3.500-6.700L5.600 20z"/></svg>';
    document.body.append(desk); cur = $('#dk-cur', desk); const clock = () => { $('.dk-clock', desk).textContent = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); }; clock(); setInterval(clock, 15000);
    // visitors can use this desktop too
    desk.addEventListener('click', (e) => { const at = (q) => e.target.closest(q), a = at('[data-app]'), c = at('[data-close]'), m = at('.dk-min'), x = at('.dk-max'), k = at('[data-k]')?.dataset.k, g = at('[data-song]'), n = at('.dk-mu nav u'), p = at('[data-set]'), sl = at('.dk-slide'), st = $('.dk-start', desk);
      if (k === 'start') { st.classList.toggle('on'); $('.dk-search', st).textContent = ''; $('.dk-hit', st).innerHTML = '<div class="dk-apps">' + Object.keys(APPS).map((q) => `<button type="button" data-app="${q}">${ic(q)}<span>${APPS[q]}</span></button>`).join('') + '</div>'; }
      else if (!at('.dk-start') || a) st.classList.remove('on');
      if (a) { const q = a.dataset.app; show(q, a.closest('.dk-start') ? true : !isOpen(q)); }
      if (c || m) show((c || m).closest('.dk-win').dataset.w, false); if (x) x.closest('.dk-win').classList.toggle('big');
      if (k === 'night') night(!at('.dk-tog').classList.contains('on')); if (k === 'play') play($('.dk-eq', desk).classList.contains('on') ? null : 0); if (g) play(+g.dataset.song);
      if (n) tabTo(n, n.textContent); if (p) { tabTo(p, p.textContent); part(p.dataset.set); }
      if (sl) { const r = sl.getBoundingClientRect(); $('i', sl).style.width = Math.round(Math.min(1, Math.max(0.04, (e.clientX - r.left) / r.width)) * 100) + '%'; } });
    desk.addEventListener('pointerdown', (e) => { const w = e.target.closest('.dk-win'); if (w) w.style.zIndex = ++zTop; });
    $('.dk-url', desk).addEventListener('keydown', (e) => { if (e.key !== 'Enter') return; e.preventDefault(); const q = e.target.textContent.trim(); if (q) results(q); });
    let pen = null, ink = '#111'; $('.dk-tools', desk).addEventListener('click', (e) => { if (e.target.tagName !== 'I') return; ink = e.target.style.backgroundColor; desk.querySelectorAll('.dk-tools i').forEach((x) => x.classList.toggle('on', x === e.target)); }); const cv = $('canvas', desk), at = (e) => [e.offsetX * cv.width / cv.clientWidth, e.offsetY * cv.height / cv.clientHeight];
    cv.addEventListener('pointerdown', (e) => { pen = at(e); }); cv.addEventListener('pointermove', (e) => { if (!pen) return; const p = at(e); line(pen, p, ink); pen = p; }); addEventListener('pointerup', () => { pen = null; });
    $('.dk-pill button', desk).onclick = () => { fire('ws_step', { kind: 'info', tid: lastTid, text: 'Stopped.' }); DO.ws_stop(); deskOff(); };
    return desk;
  }
  let lastTid = '';
  const isOpen = (k) => $(`[data-w="${k}"]`, desk).classList.contains('on');
  let zTop = 5;
  function show(k, v) { const w = $(`[data-w="${k}"]`, desk); w.classList.toggle('on', v); if (v) w.style.zIndex = ++zTop; $(`.dk-bar [data-app="${k}"]`, desk).classList.toggle('on', v); }
  const NAMES = ['Night drive', 'Slow tide', 'Glass city', 'Paper moon', 'Northern line'];
  function play(i) { desk.querySelectorAll('[data-song]').forEach((l, n) => l.classList.toggle('on', n === i)); $('.dk-eq', desk).classList.toggle('on', i !== null); $('.dk-mu footer b', desk).textContent = i === null ? 'Paused' : NAMES[i]; $('[data-k=play]', desk).classList.toggle('on', i !== null); }
  function tabTo(u, title) { u.parentElement.querySelectorAll('u').forEach((o) => o.classList.toggle('on', o === u)); $('h4', u.closest('.dk-mu, .dk-set')).textContent = title; }
  const part = (k) => desk.querySelectorAll('[data-part]').forEach((d) => { d.hidden = d.dataset.part !== k; });
  const night = (v) => { $('.dk-tog', desk).classList.toggle('on', v); desk.classList.toggle('night', v); };
  const results = (q) => { const p = $('.dk-page', desk); p.innerHTML = `<h5></h5>${'<div><b></b><i></i><i></i></div>'.repeat(4)}`; $('h5', p).textContent = 'Example results for ' + q.slice(0, 60); };
  const liked = () => tabTo($('[data-k=liked]', desk), 'Liked Songs');
  function tidy() { if (!desk) return; Object.keys(APPS).forEach((k) => show(k, false)); play(null); $('.dk-mu footer b', desk).textContent = 'Nothing playing'; night(false); $('.dk-text', desk).textContent = ''; $('.dk-url', desk).textContent = ''; $('.dk-page', desk).innerHTML = ''; tabTo($('.dk-mu nav u', desk), 'Home'); tabTo($('[data-k=display]', desk), 'Display'); part('display');
    const cv = $('canvas', desk); cv.getContext('2d').clearRect(0, 0, cv.width, cv.height); loose(); }
  function loose() { if (!desk) return; $('.dk-start', desk).classList.remove('on'); $('.dk-ink', desk).innerHTML = ''; cur.classList.remove('dn'); desk.querySelectorAll('.hit').forEach((x) => x.classList.remove('hit')); }
  function line(a, b, c, w = 5) { const x = $('canvas', desk).getContext('2d'); x.strokeStyle = c; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); x.moveTo(...a); x.lineTo(...b); x.stroke(); }
  const deskOn = (box) => { buildDesk(); desk.style.zoom = 1 / (parseFloat(document.body.style.zoom) || 1); document.body.classList.add('desk'); document.body.classList.toggle('desk-pill', !box); setCur(cx, cy); };
  const deskOff = () => { document.body.classList.remove('desk', 'desk-pill'); loose(); };
  function setCur(x, y) { cx = x; cy = y; cur.style.transform = `translate(${x}px,${y}px)`; }
  const centre = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  async function glide(j, x, y, ms = 420) { const x0 = cx, y0 = cy, t0 = performance.now(), bend = (x - x0) * 0.08; for (;;) { const u = Math.min(1, (performance.now() - t0) / ms), k = u * u * (3 - 2 * u); setCur(x0 + (x - x0) * k, y0 + (y - y0) * k + Math.sin(u * Math.PI) * bend); if (u >= 1) break; await j.wait(14); } }
  async function click(j, el, ms) { const [x, y] = centre(el); await glide(j, x, y, ms); cur.classList.add('dn'); el.classList.add('hit'); await j.wait(110); cur.classList.remove('dn'); el.classList.remove('hit'); }
  async function keys(j, el, text, ms = 38) { for (const ch of text) { el.textContent += ch; await j.wait(ms * (0.6 + Math.random() * 0.8)); } }
  async function openApp(j, k, say) {
    if (isOpen(k)) { if (+$(`[data-w="${k}"]`, desk).style.zIndex !== zTop) { say('step', { text: `Bring ${APPS[k]} to the front`, detail: 'Its button in the taskbar' }); await click(j, $(`.dk-bar [data-app="${k}"]`, desk)); show(k, true); await j.wait(250); } return; }
    say('step', { text: `Open ${APPS[k]}`, detail: 'Straight from the Start menu' });
    await click(j, $('[data-k=start]', desk)); const s = $('.dk-start', desk), box = $('.dk-search', s); box.textContent = ''; s.classList.add('on'); $('.dk-hit', s).innerHTML = ''; await j.wait(160);
    await keys(j, box, APPS[k].toLowerCase(), 34); $('.dk-hit', s).innerHTML = `<svg viewBox="0 0 24 24">${I[k]}</svg>${APPS[k]}`; await click(j, $('.dk-hit', s), 260); s.classList.remove('on'); show(k, true); await j.wait(320);
  }
  // the same lines and colours the real JDive draws in Paint (made by make_drawings.py)
  const PAINT = { black: '#14161a', gray: '#7f7f7f', 'light gray': '#c3c3c3', brown: '#b97a57', cream: '#efe4b0', gold: '#ffc90e', yellow: '#fff200', orange: '#ff7f27', red: '#ec1c24', 'dark red': '#88001b', lime: '#b5e61d', green: '#22b14c', 'sky blue': '#99d9ea', 'light blue': '#00a2e8', blue: '#3f48cc' };
  const DRAW = fetch('files/drawings.json').then((r) => r.json()).catch(() => null);
  function pour(cv, x, y, hex) {                                               // the Fill tool: colours one closed area
    const c = cv.getContext('2d'), W = cv.width, H = cv.height, im = c.getImageData(0, 0, W, H), d = im.data, v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), s0 = (y * W + x) * 4, was = d[s0 + 3] ? [d[s0], d[s0 + 1], d[s0 + 2]] : [255, 255, 255];
    const seen = new Uint8Array(W * H), todo = [y * W + x], same = (p) => { const q = p * 4, clear = !d[q + 3], k = d[q + 3] / 255; let far = 0; for (let i = 0; i < 3; i++) far += Math.abs((clear ? 255 : d[q + i] * k + 255 * (1 - k)) - was[i]); return far < 240; };
    while (todo.length) { const p = todo.pop(); if (seen[p] || !same(p)) continue; seen[p] = 1; const px = p % W; if (px) todo.push(p - 1); if (px < W - 1) todo.push(p + 1); if (p >= W) todo.push(p - W); if (p < W * (H - 1)) todo.push(p + W); }
    for (let p = 0; p < seen.length; p++) if (seen[p]) { const q = p * 4; d[q] = v[0]; d[q + 1] = v[1]; d[q + 2] = v[2]; d[q + 3] = 255; } c.putImageData(im, 0, 0);
  }
  async function draw(j, say, t) {
    await openApp(j, 'paint', say); const cv = $('canvas', desk), all = await DRAW; cv.getContext('2d').clearRect(0, 0, cv.width, cv.height);
    if (!all) return 'The example drawings did not load. Please reload the page.';
    const words = t.match(/[a-z]+/g) || [], find = (w) => (all[w] && w !== 'same' ? w : all.same[w]) || (w.length > 3 && w.endsWith('s') ? find(w.slice(0, -1)) : null), known = words.map(find).find(Boolean), D = all[known || 'house'], tools = Object.keys(PAINT);
    const S = (x, y) => { const r = cv.getBoundingClientRect(); return [r.left + x * r.width / cv.width, r.top + y * r.height / cv.height]; }, pick = (c) => click(j, desk.querySelectorAll('.dk-tools i')[tools.indexOf(c)], 150), outline = (p) => { for (let i = 2; i < p.length; i += 2) line([p[i - 2], p[i - 1]], [p[i], p[i + 1]], PAINT.black, 4); };
    let part = ''; await pick('black');
    for (const [name, p] of D.lines) {
      if (name !== part) { part = name; say('step', { text: 'Draw the ' + name, detail: 'Hold the mouse and follow the line' }); }
      await glide(j, ...S(p[0], p[1]), 90); let run = 0;
      for (let i = 2; i < p.length; i += 2) { const a = [p[i - 2], p[i - 1]], b = [p[i], p[i + 1]], len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / 34)); let q = a; for (let k = 1; k <= n; k++) { const e = [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]; line(q, e, PAINT.black, 4); q = e; run += len / n; if (run > 30) { run = 0; setCur(...S(...e)); await j.wait(11); } } }
    }
    let ink = ''; say('step', { text: 'Color every side', detail: 'Light on top, darker on the side' });
    for (const [c, x, y] of D.fills) { if (c !== ink) { ink = c; await pick(c); } await glide(j, ...S(x, y), 110); pour(cv, x, y, PAINT[c]); D.lines.forEach(([, p]) => outline(p)); await j.wait(50); } setCur(...S(985, 525)); await j.wait(1800);
    return known ? `I drew ${/^[aeiou]/.test(known) ? 'an' : 'a'} ${known} in 3D.` : `This website knows ${Object.keys(all).length - 1} drawings, for example a car, a castle or a dragon. Here is a house.`;
  }
  async function mark(j, say, t) {
    await openApp(j, 'music', say); const nth = [/first|\b1\b/, /second|\b2\b/, /third|\b3\b/, /fourth|\b4\b/, /fifth|last|\b5\b/].findIndex((q) => q.test(t)), el = desk.querySelector(`[data-song="${nth < 0 ? 2 : nth}"]`), r = el.getBoundingClientRect(), ink = $('.dk-ink', desk), cross = /cross/.test(t), under = /underline/.test(t);
    say('step', { text: cross ? 'Cross it out' : under ? 'Underline it' : 'Circle it', detail: 'On top of your screen, nothing is changed' });
    const w = r.width * 0.62, x0 = r.left - 6, y0 = r.top - 4, h = r.height + 8, pts = cross ? [[x0, y0], [x0 + w, y0 + h]] : under ? [[x0, y0 + h], [x0 + w, y0 + h - 3]] : Array.from({ length: 34 }, (_, i) => [x0 + w / 2 + (w / 2 + 8) * Math.cos(-2 + i / 32 * 6.4), y0 + h / 2 + (h / 2 + 7) * Math.sin(-2 + i / 32 * 6.4)]);
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'polyline'); ink.innerHTML = ''; ink.append(p); await glide(j, ...pts[0], 380); let d = '';
    for (let i = 0; i < pts.length; i++) { const n = i && pts.length < 5 ? 14 : 1, a = pts[Math.max(0, i - 1)]; for (let k = 1; k <= n; k++) { const q = [a[0] + (pts[i][0] - a[0]) * k / n, a[1] + (pts[i][1] - a[1]) * k / n]; d += q.map((v) => v.toFixed(1)).join() + ' '; p.setAttribute('points', d); setCur(...q); await j.wait(16); } }
    setTimeout(() => { if (p.isConnected) p.remove(); }, 6000); return 'Marked it for you.';
  }
  async function act(j, text, say) {
    text = text.split('\nAttached files:')[0]; const t = text.toLowerCase();
    if (/notepad|\bnotes?\b|^(please )?(type|write)\b/.test(t)) { await openApp(j, 'notes', say); const m = text.match(/(?:type|write)\s+(.+)$/i), e = $('.dk-text', desk); const w = m ? m[1].replace(/^["“]|["”]$/g, '').replace(/\s+in(to)? notepad$/i, '') : ''; if (w) { say('step', { text: `Type "${w.slice(0, 40)}"`, detail: 'Into the empty note' }); await click(j, e); e.textContent = ''; await keys(j, e, w.slice(0, 200), 52); return `Notepad is open and says "${w.slice(0, 40)}".`; } return 'Notepad is open.'; }
    if (/\b(circle|underline|cross|mark)\b/.test(t)) return mark(j, say, t);
    if (/\b(draw|sketch|house)\b|\bin 3-?d\b/.test(t)) return draw(j, say, t);
    if (/\bpaint\b/.test(t)) { await openApp(j, 'paint', say); return 'Paint is open.'; }
    if (/browser|\bedge\b|chrome|\bweb\b|website|\bsearch\b|weather|google/.test(t)) { await openApp(j, 'web', say); const q = (t.match(/search (?:the web )?(?:for )?(.+)$/) || [0, /weather/.test(t) ? 'the weather' : ''])[1], u = $('.dk-url', desk), p = $('.dk-page', desk); u.textContent = ''; p.innerHTML = '';
      if (q) { say('step', { text: `Search for ${q}`, detail: 'Type into the address bar' }); await click(j, u); await keys(j, u, q.slice(0, 60)); await j.wait(200); results(q); return `The browser is open and searched for ${q}.`; } return 'The browser is open.'; }
    if (/spotify|\bmusic\b|\bsongs?\b|\bplay\b|\bpause\b/.test(t)) { await openApp(j, 'music', say);
      if (/\b(pause|stop)\b/.test(t)) { say('step', { text: 'Press pause', detail: 'At the bottom of the player' }); await click(j, $('[data-k=play]', desk)); play(null); return 'The music is paused.'; }
      if (!/\b(play|liked|songs?)\b/.test(t)) return 'The music player is open.';
      say('step', { text: 'Click Liked Songs', detail: 'In the list on the left' }); await click(j, $('[data-k=liked]', desk)); liked(); await j.wait(250); say('step', { text: 'Press play', detail: 'The first song' }); await click(j, desk.querySelector('[data-song="0"]')); play(0); return 'Your liked songs are playing.'; }
    if (/\bsettings?\b|display|bright|night light/.test(t)) { await openApp(j, 'gear', say); say('step', { text: 'Click Display', detail: 'In the list on the left' }); await click(j, $('[data-k=display]', desk)); tabTo($('[data-k=display]', desk), 'Display'); part('display'); await j.wait(250);
      if (/night/.test(t)) { const v = !/\boff\b/.test(t); say('step', { text: `Turn night light ${v ? 'on' : 'off'}`, detail: 'The switch under Brightness' }); await click(j, $('.dk-tog', desk)); night(v); return `Night light is ${v ? 'on' : 'off'}.`; } return 'Settings is open on Display.'; }
    await j.wait(400); return 'On your own PC I would do that now. Here I can show Notepad, music, the browser, Settings, drawing in 3D and marking things on the screen.';
  }
  const computer = (d) => start('ws', async (j) => {
    const say = (kind, x) => fire('ws_step', { kind, tid: d.tid, ...x }), box = document.body.classList.contains('jdive-mini'); lastTid = d.tid;
    say('info', { text: d.mode === 'jdive' ? 'On it.' : 'Looking at your screen...' }); await j.wait(box ? 150 : 700); if (!box) { buildDesk(); tidy(); } deskOn(box); await j.wait(box ? 100 : 500);
    let end; try { end = await act(j, d.text, say); } catch (e) { if (!box) deskOff(); throw e; }
    await j.wait(box ? 200 : 1500); if (!box) deskOff(); say('done', { text: end }); say('end');
  });

  // ------------------------------------------------------------------ pictures, video, 3D, agent, phone
  const PICS = [[/\bcars?\b|cobble/, 'car'], [/fisherm|portrait/, 'fisherman'], [/cabin|snow|mountain|winter/, 'cabin'], [/lighthouse/, 'lighthouse'], [/(?:)/, 'lighthouse', 1]];
  const VIDS = [[/\bfire|campfire|\bcamp/, 'campfire'], [/surf|big wave/, 'surf'], [/ocean|\bsea\b|waves?\b|beach/, 'ocean'], [/(?:)/, 'ocean', 1]];
  const MODELS = [[/\bbear|teddy/, 'teddy', 'teddy bear'], [/barrel/, 'barrel', 'wooden barrel'], [/guitar/, 'guitar', 'electric guitar'], [/(?:)/, 'guitar', 'electric guitar', 1]];
  const pick = (list, t) => list.find(([re]) => re.test((t || '').toLowerCase()));
  const image = (d) => start('image', async (j) => { const [, f, any] = pick(PICS, d.prompt); fire('image_progress', { status: 'Loading the image model...' }); await j.wait(700); for (let i = 4; i <= 100; i += 8) { fire('image_progress', { status: `Painting ${Math.min(100, i)}%` }); await j.wait(140); } fire('image_done', { url: `media/${f}.webp`, filename: `${f}.webp` }); if (any) note('This website only has ready pictures, so here is one. On your PC you get what you ask for.'); });
  const video = (d) => start('video', async (j) => { const [, f, any] = pick(VIDS, d.prompt); for (const [s, n] of [['Making the first picture', 6], ['Filming', 12], ['Adding the sound', 5]]) for (let i = 1; i <= n; i++) { fire('video_progress', { status: `${s} ${Math.round(i / n * 100)}%` }); await j.wait(150); } fire('video_done', { url: `media/${f}.mp4`, filename: `${f}.mp4` }); if (any) note('This website only has ready clips, so here is one. On your PC you get what you ask for.'); });
  const three = (d) => start('blender', async (j) => { const [, f, name, any] = pick(MODELS, d.text); await j.wait(300); fire('typing', { active: false }); fire('segment', { index: 0, action: 'build_start', args: { query: name }, text: '' }); await j.wait(400);
    for (const [s, n] of [['Finding a photo', 4], ['Sculpting the shape', 12], ['Painting the surface', 8]]) for (let i = 1; i <= n; i++) { fire('model_progress', { object: name, status: `${s}: ${Math.round(i / n * 100)}%` }); await j.wait(130); } fire('model_ready', { url: `media/${f}.glb`, object: name }); if (any) note('This website only has three ready models, so here is one. On your PC you get what you ask for.'); });
  // "Animate": the page runs these few lines on the model
  const MOVES = { teddy: ['It hops and looks around', 'const k = Math.abs(Math.sin(t * 3)); model.position.set(base.pos.x, base.pos.y + k * size.y * 0.12, base.pos.z); model.rotation.y = base.rotY + Math.sin(t * 1.5) * 0.5; model.rotation.z = Math.sin(t * 3) * 0.07;'],
    barrel: ['It wobbles and turns', 'model.rotation.y = base.rotY + t * 0.9; model.rotation.z = Math.sin(t * 2.4) * 0.10; model.position.set(base.pos.x, base.pos.y + Math.abs(Math.sin(t * 2.4)) * size.y * 0.03, base.pos.z);'],
    guitar: ['It turns slowly and sways', 'model.rotation.y = base.rotY + t * 0.7; model.rotation.z = Math.sin(t * 1.8) * 0.10; model.position.set(base.pos.x, base.pos.y + (1 + Math.sin(t * 1.8)) * size.y * 0.02, base.pos.z);'] };
  const animate = (d) => start('animate', async (j) => { const id = 'a' + Date.now(), [plan, code] = MOVES[pick(MODELS, d.object)[1]]; fire('animate_job', { job: id, budget: 5 });
    for (const [text, log] of [['Thinking how it moves', 'It should stay in the picture and loop'], ['Writing the motion', plan], ['Testing the motion', 'The test run works']]) { fire('animate_status', { job: id, text, log }); await j.wait(1500); } fire('animate_design', { job: id, code, plan, seconds: 5 }); });
  const AGENT = [
    [/\bdisks?\b|free space|storage/, [['read_disks', 'I look at every drive on this PC', 'C: 209 GB free of 931 GB (example)'], ['done', '', 'This is an example: 209 GB free of 931 GB. On your PC I read your real drives.']]],
    [/\bip\b/, [['network_info', 'I ask Windows for the network settings', '192.0.2.24 (example address)'], ['done', '', 'This is an example: 192.0.2.24. On your PC I show your real address.']]],
    [/shopping|\blist\b|\bfile\b/, [['write_file', 'A plain text file is enough', 'Desktop\\shopping list.txt'], ['read_file', 'I open it once to check', 'Milk, bread, eggs, apples, coffee'], ['done', '', 'This is an example, nothing was saved. On your PC the list would be on your desktop now.']]],
    [/(?:)/, [['think', 'I split the job into small steps', 'Three steps'], ['web_search', 'I collect what I need', 'The pages that help'], ['write_file', 'I write it up', 'notes.txt'], ['done', '', 'This is an example of how I work through a bigger job. On your PC I would really do it.']]]];
  let agentCard = null;
  const agent = (d) => start('agent', async (j) => { const s = pick(AGENT, d.prompt)[1]; for (let i = 0; i < s.length; i++) { const [tool, thinking, result] = s[i], last = i === s.length - 1; if (!last) { agentCard = { step: i + 1, tool, thinking }; fire('agent_step', { ...agentCard, status: 'running' }); await j.wait(1100); } fire('agent_step', { step: i + 1, tool: last ? 'Finished' : tool, thinking, result, status: last ? 'done' : 'completed' }); await j.wait(400); } });
  let phoneRan = false;
  const phone = async () => { fire('phone_state', { state: phoneRan ? 'connected' : 'waiting' }); if (phoneRan) return; phoneRan = true; await sleep(2500); const go = () => $('#panel-phone')?.classList.contains('active'); while (!go()) await sleep(400); fire('phone_state', { state: 'connected' });
    for (const [k, x, ms] of [['user', { text: 'build me a teddy bear in 3D' }, 900], ['step', { name: 'web photo', status: 'running' }, 1100], ['step', { name: 'web photo', status: 'done' }, 300], ['step', { name: 'trellis', status: 'running' }, 2200], ['step', { name: 'trellis', status: 'done' }, 300], ['answer', { text: 'Your teddy bear is ready. You can spin it on your phone.' }, 0]]) { fire('phone_feed', { kind: k, ...x }); await sleep(ms); } };

  // ------------------------------------------------------------------ the pretend program
  const persona = { name: '', about: '', personality: 'friendly', length: 'normal', swearing: 'off', name_use: 'sometimes', voice: 'jarvis' }, VOICES = { jarvis: 'Jarvis' };
  let model = 'auto'; const models = [['auto', 'Auto', 'follows the effort'], ['4b', 'Jarvis 4B', 'the fastest, answers straight away'], ['9b', 'MiMo 9B', 'balanced, good for chat'], ['14b', 'Ornith 9B', 'the best at code']].map(([key, label, note]) => ({ key, label, note, installed: true }));
  const DO = {
    get_model: () => fire('model_choice', { model, models }), set_model: (d) => { model = d.model; fire('model_choice', { model, models }); },
    get_persona: () => fire('persona', { settings: persona, voices: VOICES }), set_persona: (d) => { for (const k of ['name', 'about']) persona[k] = $('#pp-' + k).value; Object.assign(persona, d); fire('persona', { settings: persona, voices: VOICES, saved: true }); },
    ws_route: async (d) => { await sleep(650); const t = d.text.toLowerCase(); fire('ws_routed', { id: d.id, to: /\b(code|script|game|page|app|website|timer|program|python|bug)\b|tic-tac/.test(t) && !/^open/.test(t) ? 'code' : /\b(open|click|type|draw|play|settings|notepad|spotify|screen|circle|underline)\b/.test(t) ? 'computer' : 'chat' }); },
    talk_message: talk, ws_task: (d) => (d.mode === 'code' ? code(d) : computer(d)), ws_answer: (d) => { answers[d.id]?.(d); delete answers[d.id]; },
    ws_stop: () => { if (!halt('ws')) return; for (const k of Object.keys(answers)) { answers[k]({ ok: false }); delete answers[k]; } fire('ws_step', { kind: 'end', tid: lastTid }); if (document.body.classList.contains('jdive-mini')) loose(); else deskOff(); },
    stop: ({ mode } = {}) => { if (!halt(mode)) return; if (mode === 'image' || mode === 'video') fire(mode + '_error', { error: 'Stopped' }); if (mode === 'blender') fire('model_error', { error: 'Stopped' }); if (mode === 'agent' && agentCard) fire('agent_step', { ...agentCard, result: 'Stopped', status: 'error' }); },
    voice_test: () => note('On your PC you hear the voice now. This website stays silent.'), animate_design: animate, animate_cancel: () => halt('animate'),
    user_message: three, generate_image: image, generate_video: video, agent_task: agent, phone_get: phone, jdive_window: (d) => { heard.jdive = 0; if (d.mini) { buildDesk(); tidy(); deskOn(true); } else if (desk) deskOff(); },
    speak: (d) => fire('spoken', { id: d.id, audio: null }), ws_resume_check: (cb) => typeof cb === 'function' && cb(null),
  };
  window.io = () => { const s = { connected: true, on: (e, f) => { (on[e] = on[e] || []).push(f); return s; }, off: (e, f) => { on[e] = (on[e] || []).filter((x) => x !== f); return s; },
    emit: (e, ...a) => { const cb = typeof a[a.length - 1] === 'function' ? a[a.length - 1] : null; if (/^chats_/.test(e)) { setTimeout(() => cb?.({ ok: false }), 0); return s; } setTimeout(() => (DO[e] ? DO[e](...a) : cb?.(null)), 0); return s; } }; setTimeout(() => fire('connect'), 30); return s; };
  // attached files stay in the browser: the "upload" only pretends
  const X = window.XMLHttpRequest; window.XMLHttpRequest = class extends X { open(m, u, ...r) { this._up = /^\/upload/.test(u); if (!this._up) super.open(m, u, ...r); } send(b) { if (!this._up) return super.send(b); setTimeout(() => { Object.defineProperty(this, 'status', { value: 200 }); Object.defineProperty(this, 'responseText', { value: '{"path":"your file"}' }); this.onload?.(); }, 500); } };
  // the microphone buttons "hear" a ready sentence: the visitor's real microphone is never touched
  const HEAR = { all: ['what can you do', 'open Notepad and type hello'], chat: ['tell me a fun fact about space', 'what can you do'], code: ['make a tic-tac-toe game against a bot'], computer: ['open Notepad and type hello', 'draw a car in 3D'], image: ['a cozy cabin in snowy mountains at dusk'], video: ['ocean waves crashing on rocks at sunset'], blender: ['show me an electric guitar'], agent: ['how much free disk space do I have'], jdive: ['open Spotify and play my liked songs', 'draw a house in 3D', 'circle the third song'] }, heard = {};
  const modeNow = () => $('.mode-btn.active')?.dataset.mode || 'all', mini = () => document.body.classList.contains('jdive-mini');
  let told = false, talked = 0;                                                // talked: sentences in this voice mode
  addEventListener('click', (e) => { if (e.target.closest?.('#ws-speak')) talked = 0; }, true);
  class DemoSR {
    start() {
      this._on = true; const m = mini() ? 'jdive' : modeNow(), list = HEAR[m] || HEAR.all; heard[m] = heard[m] || 0; setTimeout(() => this.onstart?.(), 20);
      if (!told) { told = true; note('Example voice: this website never uses your microphone.'); }
      if (mini() && heard.jdive >= list.length) { this._t = setTimeout(() => { if (this._on && mini()) $('#jd-line').textContent = 'That was the example. Press × to go back.'; }, 7600); return; }
      const line = list[heard[m] % list.length], w = line.split(' '); let i = 0;
      const say = (text, fin) => this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: text }], { isFinal: fin })] });
      const next = () => { if (!this._on) return; const live = !mini() && $('#ws-speak')?.classList.contains('live') && !$('#panel-ws .ws-mic.listening');
        if (!i && live) { if (talked >= list.length) { $('#ws-speak').click(); note('That was the example voice. On your PC you just keep talking.'); return; } talked++; }
        i++; say(w.slice(0, i).join(' '), false); if (i < w.length) this._t = setTimeout(next, 170); else { heard[m]++; this._t = setTimeout(() => this._on && say(line, true), 260); } };
      this._t = setTimeout(next, mini() ? 1500 : 800);
    }
    stop() { if (!this._on) return; this._on = false; clearTimeout(this._t); this.onend?.(); } abort() { this.stop(); }
  }
  window.SpeechRecognition = window.webkitSpeechRecognition = DemoSR;

  // ------------------------------------------------------------------ tell the site around the laptop what was clicked
  addEventListener('DOMContentLoaded', () => {
    // after JDive the page shows what was done; this starts it once more
    const again = document.createElement('button'); again.id = 'jd-again'; again.type = 'button'; again.textContent = 'Start again';
    again.addEventListener('click', () => $('#jd-start').click()); $('.ws-composer').append(again);
    document.addEventListener('click', (e) => { const m = e.target.closest?.('.mode-btn'); const k = m ? m.dataset.mode : e.target.closest?.('#btn-settings') ? 'settings' : e.target.closest?.('#btn-persona') ? 'persona' : e.target.closest?.('#effort') ? 'effort' : e.target.closest?.('#model-btn') ? 'model' : e.target.closest?.('#cmdk-btn') ? 'search' : null; if (k) site({ mode: k }); }, true);
    let acc = 0, at = 0;
    addEventListener('wheel', (e) => { for (let n = e.target; n && n !== document.documentElement; n = n.parentElement) { if (n.scrollHeight > n.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(n).overflowY)) { if (e.deltaY > 0 ? n.scrollTop + n.clientHeight < n.scrollHeight - 2 : n.scrollTop > 2) { acc = 0; return; } } } if (e.ctrlKey || $('dialog[open]')) return; const t = performance.now(); if (t - at > 900 || Math.sign(acc) !== Math.sign(e.deltaY)) acc = 0; at = t; acc += e.deltaY; if (Math.abs(acc) >= 300) { site({ key: acc > 0 ? 'next' : 'prev' }); acc = 0; } }, { passive: true });
    addEventListener('keydown', (e) => { if (e.target !== document.body || e.ctrlKey || e.altKey || e.metaKey) return; if (e.key === 'ArrowRight') site({ key: 'next' }); if (e.key === 'ArrowLeft') site({ key: 'prev' }); if (e.key === 'Escape') site({ key: 'esc' }); });
  });
  window.__demo = { act, deskOn, deskOff, get busy() { return Object.keys(jobs).length > 0; } };
})();
