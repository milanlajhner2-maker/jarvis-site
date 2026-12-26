// The live 3D draft of the film: same scene, same movement, same camera as the final pictures, drawn in the browser.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';

const V = (a) => new THREE.Vector3(a[0], a[2], -a[1]);          // Blender (z up) -> three (y up)
const CQ = new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

export async function makeLive(canvas, T, onProgress) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.03, 1500);
  scene.fog = new THREE.FogExp2(0x0b0d14, 0.0042);

  // ---- sky: dark blue above, a warm haze over the city
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec3 d;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec3 q = normalize(d); float e = max(q.y, 0.);
        vec3 c = mix(vec3(.050,.034,.030), vec3(.012,.012,.021), smoothstep(0.,.13,e)); c = mix(c, vec3(.0022,.0032,.0085), smoothstep(.10,.6,e));
        vec2 u = q.xz / (e + .12); float cl = n(u*1.3)*.55 + n(u*2.9)*.3 + n(u*6.1)*.15;
        c += vec3(.020,.017,.019) * smoothstep(.45,.85,cl) * (1.-smoothstep(.1,.75,e));
        gl_FragColor = vec4(c,1.); }` }));
  scene.add(sky);

  // ---- files
  const loaded = {}; const total = { m: 20.9e6, h: 1.6e6 };
  const prog = (k) => (e) => { loaded[k] = e.loaded; onProgress && onProgress(clamp(((loaded.m || 0) + (loaded.h || 0)) / (total.m + total.h))); };
  const [gltf, hdr, bin] = await Promise.all([
    new GLTFLoader().loadAsync('film5.glb', prog('m')), new RGBELoader().loadAsync('night.hdr', prog('h')),
    fetch('film5.bin').then((r) => r.arrayBuffer())]);
  const pm = new THREE.PMREMGenerator(renderer);
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = pm.fromEquirectangular(hdr).texture; scene.environmentIntensity = 0.42; hdr.dispose();
  const root = gltf.scene; scene.add(root);
  // three uses a material's own sky strength only when the sky is set on the material itself
  const sky2 = (m, k) => { m.envMap = scene.environment; m.envMapIntensity = k; };

  const HERO = [], byName = {};
  root.traverse((o) => { byName[o.name] = o;
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = true;
    const m = o.material;
    if (o.isSkinnedMesh) { HERO.push(o); o.frustumCulled = false; sky2(m, 0.85); if (m.name === 'Lights' || m.name === 'Arc Reactor') { m.emissiveIntensity = Math.max(2.2, m.emissiveIntensity * 1.4); } }
    if (/^(City|Streets|Beacon|RailGlass|Pad)/.test(m.name)) o.castShadow = false;
    if (/^City/.test(m.name)) { sky2(m, 0.045); m.emissiveIntensity = 1.35;
      if (m.emissiveMap) m.onBeforeCompile = (q) => { q.fragmentShader = q.fragmentShader.replace('#include <emissivemap_fragment>', 'vec4 em = texture2D(emissiveMap, vEmissiveMapUv, 1.1) * .65 + texture2D(emissiveMap, vEmissiveMapUv, 2.6) * .6; totalEmissiveRadiance *= em.rgb;'); }; }
    if (m.name === 'LTbezel') m.roughness = 0.6;
    if (m.name === 'LTlegend') m.emissiveIntensity = 0.9;
    if (m.name === 'Walnut') m.onBeforeCompile = (q) => { q.fragmentShader = q.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular *= .3;'); };   // no white glare along the table edge
    if (m.name === 'LTscreen' || m.name === 'PHscreen') { m.roughness = 1; m.color.set(0x020203); m.emissive.set(0x0b0e15); sky2(m, 0); }   // the page itself lies on top
    if (m.map) m.map.anisotropy = 8; if (m.normalMap) m.normalMap.anisotropy = 8;
  });

  // ---- movement
  const N = T.frames, B = T.bones.length, q = new Float32Array(bin, 0, N * B * 4), hp = new Float32Array(bin, N * B * 16, N * 3), lt = new Float32Array(bin, N * B * 16 + N * 12, N * 8);
  const bones = T.bones.map((n) => { const b = byName[n]; return b ? { b, q0: b.quaternion.clone(), p0: b.position.clone() } : null; });
  const hipI = T.bones.indexOf('mixamorigHips');
  const LT = byName.LT, LID = byName.LT_lid;
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), va = new THREE.Vector3(), vb = new THREE.Vector3();
  function pose(f) {
    const i = Math.min(N - 2, Math.max(0, Math.floor(f))), u = clamp(f - i);
    for (let k = 0; k < B; k++) {
      const o = bones[k]; if (!o) continue;
      qa.fromArray(q, (i * B + k) * 4); qb.fromArray(q, ((i + 1) * B + k) * 4); qa.slerp(qb, u);
      o.b.quaternion.copy(o.q0).multiply(qa);
    }
    const h = bones[hipI];
    va.fromArray(hp, i * 3); vb.fromArray(hp, (i + 1) * 3); va.lerp(vb, u);
    h.b.position.copy(h.p0).add(va.applyQuaternion(h.q0));
    va.fromArray(lt, i * 8); vb.fromArray(lt, (i + 1) * 8); LT.position.lerpVectors(va, vb, u);
    qa.fromArray(lt, i * 8 + 3); qb.fromArray(lt, (i + 1) * 8 + 3); LT.quaternion.copy(qa.slerp(qb, u));
    LID.quaternion.setFromAxisAngle(va.set(1, 0, 0), lt[i * 8 + 7] * (1 - u) + lt[(i + 1) * 8 + 7] * u);
    return -lt[i * 8 + 7] * 180 / Math.PI;
  }

  // ---- light
  const L = T.land;
  const spot = (p, t, color, power, ang, blend, shadow, dist = 0) => {
    const s = new THREE.SpotLight(color, power, dist, ang, blend, 2); s.position.copy(V(p)); s.target.position.copy(V(t)); scene.add(s, s.target);
    if (shadow) { s.castShadow = true; s.shadow.mapSize.set(shadow, shadow); s.shadow.bias = -0.0004; s.shadow.normalBias = 0.02; s.shadow.radius = 5; s.shadow.camera.near = 0.3; }
    return s;
  };
  spot([L[0] + 0.7, L[1] + 1.5, 9.5], [L[0], L[1], 0], 0xd2e3ff, 330, 0.24, 0.6, 1024, 40);
  spot([-5.0, 5.6, 5.2], [0.4, 0.9, 1.0], 0x86abff, 250, 0.62, 0.8, 2048, 40);
  spot([5.6, 4.6, 3.6], [1.0, 0.5, 1.2], 0x94b0ff, 130, 0.62, 0.8, 0, 40);
  spot([-3.0, -5.6, 1.9], [0.6, 0.8, 1.1], 0xffa15c, 26, 0.75, 0.9, 0, 30);
  spot([0.9, -4.4, 3.0], [1.25, 0.2, 1.4], 0xcfe0ff, 30, 0.6, 0.9, 1024, 30);
  const lamp = spot([1.35 + 0.63 - 0.02, -0.52, 1.46], [1.47, -0.33, 1.0], 0xffb26b, 3.4, 0.92, 0.75, 1024); lamp.shadow.camera.near = 0.05;
  spot([-6.3, 1.80, 2.32], [-6.2, 0.9, 0], 0xffae63, 11, 1.0, 0.9, 0);
  RectAreaLightUniformsLib.init();
  const glow = new THREE.RectAreaLight(0x9fc0ff, 0, 0.33, 0.205); LID.add(glow); glow.position.set(0, -0.008, 0.12); glow.rotation.x = -Math.PI / 2;   // the lit screen itself
  const hit = new THREE.PointLight(0xff8a3c, 0, 9, 2); hit.position.copy(V([T.fist[0], T.fist[1] - 0.2, 0.25])); scene.add(hit);
  const rep = new THREE.PointLight(0x7fd0ff, 0, 5, 2); scene.add(rep);
  const jet = new THREE.PointLight(0xffc48a, 0, 8, 2); scene.add(jet);

  // ---- the beam of light over the landing ring, seen in the haze
  {
    const top = V([L[0] + 0.7, L[1] + 1.5, 9.5]), bot = V([L[0], L[1], 0]), len = top.distanceTo(bot);
    const g = new THREE.CylinderGeometry(0.10, 2.1, len, 48, 1, true); g.translate(0, -len / 2, 0);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
      vertexShader: 'varying vec3 n, e; varying float h; void main(){ vec4 p = modelViewMatrix*vec4(position,1.); n = normalize(normalMatrix*normal); e = normalize(-p.xyz); h = uv.y; gl_Position = projectionMatrix*p; }',
      fragmentShader: 'varying vec3 n, e; varying float h; void main(){ float r = pow(clamp(abs(dot(normalize(n), normalize(e))), 0., 1.), 2.2); gl_FragColor = vec4(vec3(.55,.68,1.) * r * (.010 + .060*h*h), 1.); }' }));
    m.position.copy(top); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), bot.clone().sub(top).normalize()); scene.add(m);
  }

  // ---- wet floor: a mirrored picture of the scene, blurred by the roughness of each spot
  const mir = new THREE.WebGLRenderTarget(1024, 576, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const mcam = new THREE.PerspectiveCamera(), mM = new THREE.Matrix4(), terrace = byName.Terrace, bed = byName.TerraceBed;
  {
    const m = terrace.material; sky2(m, 0.10);
    m.onBeforeCompile = (s) => {
      s.uniforms.tMir = { value: mir.texture }; s.uniforms.uMir = { value: mM };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uMir; varying vec4 vMir;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvMir = uMir * modelMatrix * vec4(transformed, 1.);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tMir; varying vec4 vMir;')
        .replace('#include <opaque_fragment>', `{
          vec2 r = vMir.xy / vMir.w + normal.xz * 0.018;
          vec3 nn = normalize(vNormal); float nv = clamp(dot(nn, normalize(vViewPosition)), 0., 1.);
          float gloss = 1. - smoothstep(.04, .62, roughnessFactor);
          vec3 c = textureLod(tMir, r, 1. + roughnessFactor * 8.).rgb;
          float fr = .030 + .97 * pow(1. - nv, 5.);
          outgoingLight = outgoingLight * mix(1., .55, gloss) + c * fr * mix(.30, 1.0, gloss);
        }
        #include <opaque_fragment>`);
    };
  }
  const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), cl = [plane];
  function mirror() {
    mcam.copy(cam); cam.updateMatrixWorld();
    const S = new THREE.Matrix4().makeScale(1, -1, 1);
    mcam.matrixAutoUpdate = false; mcam.matrixWorldAutoUpdate = false;
    // reflected position, look direction and up
    const p = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld), d = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion), up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    p.applyMatrix4(S); d.y *= -1; up.y *= -1; up.negate();
    // a real camera under the floor: the picture is flipped left to right, the projection below takes care of it
    const m = new THREE.Matrix4().lookAt(p, p.clone().add(d), up.negate()); m.setPosition(p);
    mcam.matrixWorld.copy(m); mcam.matrixWorldInverse.copy(m).invert(); mcam.projectionMatrix.copy(cam.projectionMatrix); mcam.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
    mM.copy(bias).multiply(mcam.projectionMatrix).multiply(mcam.matrixWorldInverse);
    terrace.visible = bed.visible = false; if (byName.Pad) byName.Pad.visible = false;
    renderer.clippingPlanes = cl; const tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; const au = renderer.shadowMap.autoUpdate;
    renderer.setRenderTarget(mir); renderer.clear(); renderer.render(scene, mcam); renderer.setRenderTarget(null);
    renderer.shadowMap.autoUpdate = au; renderer.clippingPlanes = []; renderer.toneMapping = tm;
    terrace.visible = bed.visible = true; if (byName.Pad) byName.Pad.visible = true;
  }

  // ---- fire, sparks, dust
  const tex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.55)'); g.addColorStop(0.6, 'rgba(255,255,255,.10)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const sprite = (color, op = 1, add = true) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, opacity: op, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, fog: false })); s.visible = false; scene.add(s); return s; };
  const flameMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, uniforms: { t: { value: 0 }, k: { value: 0 }, s: { value: 0 } },
    vertexShader: `uniform float t, k, s; varying float h, r; float n(float x){ return sin(x)+sin(x*2.3+1.7)*.6+sin(x*4.1+.4)*.35; }
      void main(){ h = -position.y; vec3 p = position; float w = h*h; p.x += n(t*31.+h*9.+s)*.028*w; p.z += n(t*27.+h*8.+s*2.)*.028*w; p.y *= .55+.75*k + .10*n(t*43.+s);
        vec4 v = modelViewMatrix*vec4(p,1.); vec3 nn = normalize(normalMatrix*normal); r = abs(dot(nn, normalize(-v.xyz))); gl_Position = projectionMatrix*v; }`,
    fragmentShader: `uniform float k; varying float h, r; void main(){ float hh = clamp(h, 0., 1.); float core = pow(clamp(r, 0., 1.), 1.6); vec3 a = mix(vec3(.75,.90,1.), vec3(1.,.62,.24), smoothstep(.02,.45,h)); a = mix(a, vec3(1.,.22,.05), smoothstep(.45,1.,h));
        float f = core * pow(1.-hh, 1.4) * smoothstep(0.,.04,h+.02) * k; gl_FragColor = vec4(a * f * 5.5, 1.); }` });
  const jets = [['mixamorigLeftFoot', 1.05, 0.062], ['mixamorigRightFoot', 1.05, 0.062], ['mixamorigLeftHand', 0.55, 0.034], ['mixamorigRightHand', 0.55, 0.034]].map(([n, len, rad], i) => {
    const g = new THREE.CylinderGeometry(rad, rad * 0.25, 1, 20, 14, true); g.translate(0, -0.5, 0);
    const m = new THREE.Mesh(g, flameMat()); m.material.uniforms.s.value = i * 2.7; m.frustumCulled = false; scene.add(m);
    return { m, bone: byName[n], len, foot: i < 2, up: byName[n.replace('Foot', 'Leg').replace('Hand', 'ForeArm')], kid: byName[n.replace('Foot', 'ToeBase').replace('Hand', 'HandMiddle1')], halo: sprite(0x9fd0ff, 0.9) };
  });
  const SN = 260, sp = new Float32Array(SN * 6), sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const sc = new Float32Array(SN * 6); sg.setAttribute('color', new THREE.BufferAttribute(sc, 3));
  const sparks = new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); sparks.frustumCulled = false; scene.add(sparks);
  const dust = Array.from({ length: 34 }, (_, i) => { const s = sprite(0x9aa4b4, 0, false); s.userData = { a: i / 34 * 6.283 + hash(i) * 0.3, v: 1.3 + hash(i + 50) * 1.5, z: 0.12 + hash(i + 90) * 0.25, r: 0.35 + hash(i + 130) * 0.4 }; return s; });
  // cracks burnt into the roof under the fist
  const crackT = (() => { const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'); x.translate(512, 512); x.lineCap = 'round';
    const go = (a, r, l, w, d) => { let px = Math.cos(a) * r, py = Math.sin(a) * r; x.beginPath(); x.moveTo(px, py); const n = 9; for (let i = 1; i <= n; i++) { a += (hash(a * 91 + i * 7 + d) - 0.5) * 0.62; px += Math.cos(a) * l / n; py += Math.sin(a) * l / n; x.lineTo(px, py);
      if (d < 2 && hash(a * 31 + i) > 0.62) { const q = [px, py]; x.lineWidth = w; x.stroke(); go2(q, a + (hash(i + a) > 0.5 ? 0.7 : -0.7), l * 0.42, w * 0.55, d + 1); x.beginPath(); x.moveTo(px, py); } } x.lineWidth = w; x.stroke(); };
    const go2 = (p, a, l, w, d) => { x.save(); x.translate(p[0], p[1]); go(a, 0, l, w, d); x.restore(); };
    x.strokeStyle = '#fff'; for (let i = 0; i < 13; i++) go(i / 13 * 6.283 + hash(i) * 0.4, 6 + hash(i + 3) * 14, 230 + hash(i + 9) * 230, 5.5, 0);
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t; })();
  const cg = new THREE.PlaneGeometry(1.9, 1.9); cg.rotateX(-Math.PI / 2);
  const crackD = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ map: crackT, alphaMap: crackT, color: 0x020202, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  const crackH = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ map: crackT, color: 0xff5a1a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3 }));
  for (const m of [crackD, crackH]) { m.position.copy(V([T.fist[0], T.fist[1], 0.006])); m.visible = false; scene.add(m); }
  // repulsor and beam
  const palmGlow = sprite(0xbfe8ff), palmHalo = sprite(0x3da8ff);
  const beamM = (c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const beams = [[0.010, new THREE.Color(6, 8, 10)], [0.036, new THREE.Color(0.5, 1.5, 3)]].map(([r, c]) => { const g = new THREE.CylinderGeometry(r, r, 1, 16, 1, true); g.translate(0, 0.5, 0); const m = new THREE.Mesh(g, beamM(c)); m.frustumCulled = false; m.visible = false; scene.add(m); return m; });
  const corner = V(T.corner);

  const M = T.marks, w1 = new THREE.Vector3(), w2 = new THREE.Vector3(), w3 = new THREE.Vector3();
  const repLevel = (f) => f < M.aim - 26 ? 0 : f < M.fire ? smooth(M.aim - 26, M.fire - 2, f) : f < M.fire + 9 ? 1.9 : Math.max(0, 1.2 * (1 - (f - M.fire - 9) / 26));
  function effects(f, t) {
    const th = f < T.touch ? (T.thrust[Math.floor(f)] || 0) : 0, k = clamp(th / 3.4, 0, 1.15);
    jet.intensity = 0;
    jets.forEach((j, i) => {
      const on = k > 0.02; j.m.visible = j.halo.visible = on; if (!on) return;
      j.bone.getWorldPosition(w1); j.up.getWorldPosition(w2); j.kid.getWorldPosition(w3);
      const d = j.foot ? w1.clone().sub(w2).normalize() : w3.clone().sub(w1).normalize();
      if (!j.foot) { d.y -= 0.9; d.normalize(); }
      const p = w1.clone().addScaledVector(d, j.foot ? 0.10 : 0.07); if (j.foot) p.lerp(w3, 0.35);
      j.m.position.copy(p); j.m.quaternion.setFromUnitVectors(w2.set(0, -1, 0), d); const kk = j.foot ? k : k * 0.8;
      j.m.scale.set(1, j.len * (0.5 + kk), 1); j.m.material.uniforms.t.value = t; j.m.material.uniforms.k.value = kk;
      j.halo.position.copy(p); const s = (j.foot ? 0.42 : 0.24) * (0.6 + kk); j.halo.scale.set(s, s, 1); j.halo.material.opacity = 0.55 * kk;
      if (i === 0) { jet.position.copy(p); jet.intensity = 9 * k; }
    });
    const s = (f - T.bottom + 1) / 30;                                          // seconds since the hit
    hit.intensity = s > 0 ? 13 * Math.exp(-s * 6.5) : 0;
    crackD.visible = crackH.visible = s > 0;
    if (s > 0) { const g = clamp(s / 0.08); crackD.scale.setScalar(g); crackH.scale.setScalar(g); crackH.material.opacity = Math.min(1, 1.6 * Math.exp(-s * 1.15)); crackD.material.opacity = 0.9; }
    sparks.visible = s > 0 && s < 1.5;
    if (sparks.visible) {
      const o = V([T.fist[0], T.fist[1], 0.05]);
      for (let i = 0; i < SN; i++) {
        const a = hash(i) * 6.283, v = 1.2 + hash(i + 300) * 5.2, up = 1.0 + hash(i + 600) * 3.6, life = 0.35 + hash(i + 900) * 0.95;
        const at = (q) => { const dr = (1 - Math.exp(-2.2 * q)) / 2.2; return [o.x + Math.cos(a) * v * dr, Math.max(0.01, o.y + up * dr - 4.9 * q * q), o.z + Math.sin(a) * v * dr]; };
        const p = at(s), p2 = at(Math.max(0, s - 0.022)), c = s < life ? Math.pow(1 - s / life, 1.3) * 5 : 0;
        sp.set(p, i * 6); sp.set(p2, i * 6 + 3); sc.set([c, c * 0.45, c * 0.12, c * 0.4, c * 0.12, c * 0.02], i * 6);
      }
      sg.attributes.position.needsUpdate = sg.attributes.color.needsUpdate = true;
    }
    dust.forEach((d) => { const q = (f - T.touch) / 30, u = d.userData; d.visible = q > 0 && q < 2.4; if (!d.visible) return;
      const r = 0.25 + u.v * (1 - Math.exp(-2.3 * q)) / 1.5, z = u.z * (1 + q * 0.8), s2 = u.r * (0.5 + 1.7 * (1 - Math.exp(-1.6 * q)));
      d.position.set(L[0] + Math.cos(u.a) * r, z, -L[1] + Math.sin(u.a) * r); d.scale.set(s2, s2 * 0.62, 1); d.material.opacity = 0.115 * smooth(0, 0.12, q) * Math.pow(1 - q / 2.4, 1.4); });
    const r = repLevel(f), hand = byName.mixamorigRightHand; palmGlow.visible = palmHalo.visible = r > 0.01; rep.intensity = 0;
    if (r > 0.01) {
      hand.getWorldPosition(w1); byName.mixamorigRightHandMiddle1.getWorldPosition(w2);
      const palm = w1.lerp(w2, 0.5), dir = corner.clone().sub(palm).normalize(); palm.addScaledVector(dir, 0.045);
      const fl = 0.93 + 0.07 * Math.sin(t * 61);
      palmGlow.position.copy(palm); palmHalo.position.copy(palm); palmGlow.scale.setScalar(0.13 * (0.5 + r) * fl); palmHalo.scale.setScalar(0.42 * (0.4 + r) * fl);
      palmGlow.material.opacity = clamp(r); palmHalo.material.opacity = clamp(r * 0.55); rep.position.copy(palm).addScaledVector(dir, 0.1); rep.intensity = 2.2 * r * r;
      const b = f >= M.fire && f < M.fire + 11 ? 1 - smooth(M.fire + 5, M.fire + 11, f) : 0;
      beams.forEach((m, i) => { m.visible = b > 0; if (!m.visible) return; const e = corner.clone().add(corner.clone().sub(palm).multiplyScalar(1.5)); m.position.copy(palm); m.quaternion.setFromUnitVectors(w3.set(0, 1, 0), dir); m.scale.set(b, palm.distanceTo(e), b); });
    } else beams.forEach((m) => { m.visible = false; });
  }

  // ---- picture
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
  const comp = new EffectComposer(renderer, rt); comp.addPass(new RenderPass(scene, cam));
  // real lens blur for the two close-ups: what is behind the laptop or the phone goes soft, like in a film camera
  const lens = new ShaderPass({ uniforms: { tDiffuse: { value: null }, tDepth: { value: null }, px: { value: new THREE.Vector2() }, focus: { value: 1 }, amount: { value: 0 }, maxR: { value: 14 }, sharp: { value: .22 }, near: { value: cam.near }, far: { value: cam.far } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse, tDepth; uniform vec2 px; uniform float focus, amount, maxR, near, far, sharp;
      float zAt(vec2 u){ float d = texture2D(tDepth, u).x; return near * far / (far - d * (far - near)); }
      float coc(float z){ return clamp((abs(1. - focus / z) - sharp) * (sharp > .1 ? 2.1 : 4.5), 0., 1.) * maxR * amount; }
      void main(){ float z0 = zAt(vUv), s0 = coc(z0), n = 1., r = 1.; vec4 src = texture2D(tDiffuse, vUv); vec3 c = min(src.rgb, vec3(9.)); float st = maxR / 12.; float a0 = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
        for (float a = 0.; a < 240.; a += 2.39996323) { if (r > maxR) break;
          vec2 u = vUv + vec2(cos(a + a0), sin(a + a0)) * px * r; float z = zAt(u), s = coc(z); if (z > z0) s = clamp(s, 0., s0 * 2.);
          c += mix(c / n, min(texture2D(tDiffuse, u).rgb, vec3(9.)), smoothstep(r - .5, r + .5, s)); n += 1.; r += st / r * 1.0; }
        gl_FragColor = vec4(c / n, src.a); }` });
  const drawLens = lens.render.bind(lens); lens.render = (r, wb, rb, ...x) => { lens.uniforms.tDepth.value = rb.depthTexture; drawLens(r, wb, rb, ...x); };
  comp.addPass(lens);
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.30, 0.5, 1.0); comp.addPass(bloom); comp.addPass(new OutputPass());
  let W = 0, H = 0, quality = 1;
  function resize() { W = innerWidth; H = innerHeight; const d = Math.min(devicePixelRatio || 1, 1.5) * quality; renderer.setPixelRatio(d); renderer.setSize(W, H, false); comp.setPixelRatio(d); comp.setSize(W, H); lens.uniforms.px.value.set(1 / (W * d), 1 / (H * d)); lens.uniforms.maxR.value = Math.max(5, H * d * 0.017); }
  resize();
  const c0 = new THREE.Vector3(), c1 = new THREE.Vector3(), free = { yaw: 0, pitch: 0, dist: 0 };
  function camera(f) {
    const i = Math.min(N - 2, Math.max(0, Math.floor(f))), u = clamp(f - i), a = T.cam[i], b = T.cam[i + 1];
    c0.copy(V(a.p)); c1.copy(V(b.p)); cam.position.lerpVectors(c0, c1, u);
    qa.set(a.q[1], a.q[2], a.q[3], a.q[0]); qb.set(b.q[1], b.q[2], b.q[3], b.q[0]); cam.quaternion.copy(CQ).multiply(qa.slerp(qb, u));
    const lens = a.l + (b.l - a.l) * u, asp = W / H, h = T.sensor / 2 / lens;
    cam.aspect = asp; cam.fov = 2 * Math.atan(asp >= 16 / 9 ? h / asp : h * 9 / 16) * 180 / Math.PI; cam.updateProjectionMatrix();
  }
  let lidDeg = 0, last = -1; const fwd = new THREE.Vector3(), v1 = new THREE.Vector3(), PHONE = byName.PH;
  function draw(f, t, opt = {}) {
    const z = opt.view;                                                   // the page's zoom, done by the camera itself: always sharp, never a black edge
    if (z && Math.abs(z.s - 1) + Math.abs(z.x) / 999 + Math.abs(z.y) / 999 > 0.001) cam.setViewOffset(W * z.s, H * z.s, -z.x, -z.y, W, H); else if (cam.view && cam.view.enabled) cam.clearViewOffset();
    lidDeg = pose(f); effects(f, t); camera(f);
    if (opt.cam) { cam.position.copy(V(opt.cam.p)); cam.lookAt(V(opt.cam.t)); cam.fov = opt.cam.fov || 40; cam.updateProjectionMatrix(); }
    glow.intensity = 2.4 * smooth(38, 80, lidDeg);
    scene.updateMatrixWorld();
    const soft = smooth(M.open - 20, M.laptop - 6, f) * (1 - smooth(M.phone + 14, M.phone + 34, f)), toPhone = smooth(M.laptop_end, M.phone - 4, f);
    lens.enabled = soft > 0.01;
    if (lens.enabled) { lens.uniforms.amount.value = soft; cam.getWorldDirection(fwd); const far1 = v1.setFromMatrixPosition(LID.matrixWorld).sub(cam.position).dot(fwd), far2 = v1.setFromMatrixPosition(PHONE.matrixWorld).sub(cam.position).dot(fwd); lens.uniforms.focus.value = far1 + (far2 - far1) * toPhone; lens.uniforms.sharp.value = 0.22 - 0.175 * toPhone; }
    if (cam.position.y < 4 && (f < M.laptop - 12 || f > M.phone + 12 || opt.cam)) mirror();
    comp.render();
  }
  const api = { draw, resize, get lid() { return lidDeg; }, renderer, scene, cam, byName, setQuality(k) { quality = k; resize(); }, bloom };
  // compile everything before the first picture, so the film does not stutter
  draw(0, 0); draw(T.bottom + 2, 0); draw(M.laptop, 0);
  return api;
}
