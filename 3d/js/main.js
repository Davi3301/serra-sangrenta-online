// ============================================================================
// SERRA SANGRENTA 3D · MOTOR
// A simulação é a mesma do 2D (os arquivos ../js/*.js rodam como sempre); aqui
// só trocamos o desenho: em vez do canvas de cima, um mundo 3D em primeira pessoa.
// O canvas 2D continua por cima, transparente, só para textos e efeitos.
// ============================================================================
import * as THREE from '../vendor/three.module.min.js';
import { Mundo, groundY, WATER_Y, materials, CH } from './mundo.js';
import { Atores } from './atores.js';
import { Maos } from './maos.js';
import { Mochila } from './mochila.js';
import { Criacao } from './criacao.js';
import { GB, OBJ3 } from './modelos.js';

// ---------------- qualidade ----------------
const LV = [
  { n: 'Baixa', d: 'Para PC fraco: resolução menor, visão mais curta, sem sombras e poucas luzes.', pr: .62, view: 46, near: 22, actors: 38, shadows: 0, lights: 2, grass: 0, aa: false, budget: 3 },
  { n: 'Média', d: 'Equilíbrio: visão média, sem sombras, luzes das fogueiras e lampiões.', pr: .85, view: 72, near: 30, actors: 52, shadows: 0, lights: 4, grass: 1, aa: false, budget: 4 },
  { n: 'Alta', d: 'Sombras do sol, visão longa e mais luzes. Para PC bom.', pr: 1, view: 100, near: 38, actors: 70, shadows: 1, lights: 6, grass: 1, aa: true, budget: 5 },
  { n: 'Ultra', d: 'Tudo no máximo: sombras finas, visão bem longe e resolução cheia. Para PC forte.', pr: 1.5, view: 140, near: 50, actors: 95, shadows: 2, lights: 8, grass: 1, aa: true, budget: 6 },
];
if (SET.q3 === undefined) SET.q3 = 'auto'; if (SET.fov3 === undefined) SET.fov3 = 75; if (SET.sens3 === undefined) SET.sens3 = 1; if (SET.q3auto === undefined) SET.q3auto = 1;
const A = { lvl: clamp(SET.q3auto, 0, 3), n: 0, t0: 0, work: 0, bad: 0, good: 0, banned: {} };
const level = () => SET.q3 === 'auto' ? A.lvl : SET.q3;
let Q = LV[level()];

// ---------------- renderizador e cena ----------------
const glc = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas: glc, antialias: LV[SET.q3 === 'auto' ? A.lvl : SET.q3].aa, powerPreference: 'high-performance' });
renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.autoClear = false;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(SET.fov3, 1, .05, 300); camera.rotation.order = 'YXZ';
const hemi = new THREE.HemisphereLight(0xbfd0e0, 0x3a3428, 1), sun = new THREE.DirectionalLight(0xffffff, 1.2);
sun.shadow.camera.left = sun.shadow.camera.bottom = -28; sun.shadow.camera.right = sun.shadow.camera.top = 28; sun.shadow.camera.near = 1; sun.shadow.camera.far = 120; sun.shadow.bias = -.0008; sun.shadow.normalBias = .03;
const amb = new THREE.AmbientLight(0xf0dcc0, 0); // luz que entra pelas janelas quando você está dentro de casa
scene.add(hemi, sun, sun.target, amb);
const torch = new THREE.PointLight(0xffa860, 0, 14, 1.4); scene.add(torch);
const flash = new THREE.SpotLight(0xfff4d8, 0, 30, .45, .5, 1.2); scene.add(flash, flash.target);
scene.fog = new THREE.Fog(0x0a0c12, 10, 80);
// céu: um domo com degradê que acompanha a câmera
const skyU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() }, stars: { value: 0 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), new THREE.ShaderMaterial({ uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: 'uniform vec3 top; uniform vec3 hor; uniform vec3 sunDir; uniform vec3 sunCol; uniform float stars; varying vec3 vP; float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164)))*43758.5453); } void main(){ float y = max(vP.y, 0.); vec3 c = mix(hor, top, pow(y, .55)); float s = max(dot(normalize(vP), sunDir), 0.); c += sunCol * (pow(s, 380.) * 3. + pow(s, 10.) * .35); vec3 q = floor(vP * 180.); float st = step(.9975, h(q)) * stars * smoothstep(.0,.25,vP.y); c += vec3(st); gl_FragColor = vec4(c, 1.); }' }));
sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);

const mundo = new Mundo(scene), atores = new Atores(scene), maos = new Maos(), mochila = new Mochila(renderer), criacao = new Criacao(renderer);
window.M3 = { THREE, scene, camera, renderer, mundo, atores, maos, mochila, criacao, LV, level, groundY, get look() { return look; } }; // para depurar no console

// ---------------- o canvas 2D vira camada de efeitos por cima ----------------
const ov = cv, og = cv.getContext('2d'); // (o jogo 2D já criou o canvas #cv e o contexto)
function applyQuality(rebuild) {
  Q = LV[level()]; const dpr = window.devicePixelRatio || 1;
  renderer.setPixelRatio(clamp(Q.pr * Math.min(dpr, 1.5), .5, 2));
  renderer.shadowMap.enabled = Q.shadows > 0; sun.castShadow = Q.shadows > 0; const sz = Q.shadows > 1 ? 2048 : 1024; if (sun.shadow.mapSize.x !== sz) { sun.shadow.mapSize.set(sz, sz); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  camera.far = Q.view + 40; camera.updateProjectionMatrix(); atores.setLights(Q.lights);
  if (rebuild) for (const c of mundo.chunks.values()) { mundo.disposeChunk(c); c.built = false; }
  resize3();
}
function resize3() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); mochila.resize(w, h); criacao.resize(w, h); }
addEventListener('resize', resize3);

// ---------------- primeira pessoa: mouse travado, WASD relativo à câmera ----------------
const look = { yaw: 0, pitch: -.05, carYaw: 0 }, kb = { w: 0, a: 0, s: 0, d: 0 };
let locked = false, wantLock = false, lockByUs = false;
const uiOpen = () => !!(UI.tab || UI.over || UI.dialog || (typeof CS !== 'undefined' && CS.on) || G.state !== 'play' || mochila.on || criacao.on);
ov.addEventListener('mousedown', () => { if (!uiOpen() && !locked) { try { const pr = ov.requestPointerLock(); if (pr && pr.catch) pr.catch(() => { }); } catch (e) { } } });
document.addEventListener('pointerlockchange', () => {
  const was = locked; locked = document.pointerLockElement === ov;
  if (was && !locked && !lockByUs && G.state === 'play' && !uiOpen()) showPause(); // Esc tira a trava: abre a pausa
  lockByUs = false; hint3.hidden = locked || uiOpen() || G.state !== 'play';
});
document.addEventListener('mousemove', e => { if (!locked) return; const k = .0023 * SET.sens3; if (P.driving) look.carYaw = clamp(look.carYaw + e.movementX * k, -1.7, 1.7); else look.yaw += e.movementX * k; look.pitch = clamp(look.pitch - e.movementY * k, -1.45, 1.35); });
addEventListener('keydown', e => { const k = e.key.toLowerCase(); if (k in kb) kb[k] = 1; if (k === 'arrowup') kb.w = 1; if (k === 'arrowdown') kb.s = 1; if (k === 'arrowleft') kb.a = 1; if (k === 'arrowright') kb.d = 1; if (k === 'f3') { e.preventDefault(); SET.fps3 = !SET.fps3; saveSet(); } }, true);
addEventListener('keyup', e => { const k = e.key.toLowerCase(); if (k in kb) kb[k] = 0; if (k === 'arrowup') kb.w = 0; if (k === 'arrowdown') kb.s = 0; if (k === 'arrowleft') kb.a = 0; if (k === 'arrowright') kb.d = 0; }, true);
addEventListener('blur', () => { kb.w = kb.a = kb.s = kb.d = 0; });
window.STICK = { on: false, x: 0, y: 0 };
// antes de cada passo da simulação: anda para onde a câmera olha (o 2D anda nos eixos da tela)
const _update = update;
update = function (dt) {
  if (!P.driving) {
    keys.w = keys.a = keys.s = keys.d = keys.arrowup = keys.arrowdown = keys.arrowleft = keys.arrowright = false;
    const f = kb.w - kb.s, r = kb.d - kb.a, cy = Math.cos(look.yaw), sy = Math.sin(look.yaw);
    let mx = cy * f - sy * r, my = sy * f + cy * r; const l = Math.hypot(mx, my); STICK.on = l > .01 && !uiOpen(); if (l) { STICK.x = mx / l; STICK.y = my / l; }
  } else { STICK.on = false; keys.w = !!kb.w; keys.s = !!kb.s; keys.a = !!kb.a; keys.d = !!kb.d; }
  aimPoint(); _update(dt);
};
// o que você "pega" com E é o que está na sua frente, não só o mais perto
const _findTarget = findTarget;
findTarget = function () { if (P.driving) return _findTarget(); const px = P.x, py = P.y, d = 24; P.x += Math.cos(look.yaw) * d; P.y += Math.sin(look.yaw) * d; try { _findTarget(); } finally { P.x = px; P.y = py; } };
// ponto do chão para onde você olha (mira, construção, colocar objetos)
function aimPoint() {
  const pitch = look.pitch, dist = pitch < -.08 ? clamp(1.0 / Math.tan(-pitch), .9, 5.5) : 5.5, yaw = P.driving ? (G.car.ang + look.carYaw) : look.yaw;
  mouse.wx = P.x + Math.cos(yaw) * dist * TILE; mouse.wy = P.y + Math.sin(yaw) * dist * TILE;
  // o 2D também usa a posição do mouse na tela; deixamos coerente com a câmera
  cam.x = P.x - VW / 2; cam.y = P.y - VH / 2; mouse.x = (mouse.wx - cam.x) * Z; mouse.y = (mouse.wy - cam.y) * Z;
}

// ---------------- interface por cima ----------------
const m3 = document.getElementById('m3');
m3.innerHTML = `<div id="cross"><i></i><svg viewBox="0 0 40 40"><circle id="crossring" cx="20" cy="20" r="15" pathLength="100"/></svg></div>
  <div id="prompt3" hidden><kbd>E</kbd><span></span></div><div id="act3" hidden><span></span><i><b></b></i></div>
  <div id="hint3" hidden>Clique para jogar · Esc pausa · F3 mostra o FPS</div><div id="fps3" hidden></div>`;
const cross = document.getElementById('cross'), ring = document.getElementById('crossring'), prompt3 = document.getElementById('prompt3'), act3 = document.getElementById('act3'), hint3 = document.getElementById('hint3'), fps3 = document.getElementById('fps3');
const V = new THREE.Vector3();
function overlay(dt) {
  const w = ov.clientWidth, h = ov.clientHeight, dpr = ov.width / Math.max(1, w); og.setTransform(1, 0, 0, 1, 0, 0); og.clearRect(0, 0, ov.width, ov.height); og.setTransform(dpr, 0, 0, dpr, 0, 0);
  // tontura do medo e febre do Tecido
  if (G.state === 'play') {
    if (P.sanity < 45) { og.fillStyle = `rgba(90,10,30,${(45 - P.sanity) / 45 * (.14 + .06 * Math.sin(RT * 3))})`; og.fillRect(0, 0, w, h); }
    if (P.inf >= 50) { const k = (P.inf - 50) / 50, gr = og.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .3, w / 2, h / 2, Math.max(w, h) * .7); gr.addColorStop(0, 'rgba(60,90,20,0)'); gr.addColorStop(1, `rgba(60,90,20,${.18 + .22 * k})`); og.fillStyle = gr; og.fillRect(0, 0, w, h); }
  }
  // números de dano e avisos flutuando no mundo
  og.textAlign = 'center'; og.textBaseline = 'middle';
  for (const t of G.texts) { const X = t.x / TILE, Zz = t.y / TILE; V.set(X, groundY(X, Zz) + 1.3 + t.t * .6, Zz).project(camera); if (V.z > 1) continue; const k = t.t / .9; og.globalAlpha = clamp(1 - k * k, 0, 1); og.font = `700 ${t.big ? 22 : 16}px Barlow, sans-serif`; og.lineWidth = 4; og.strokeStyle = 'rgba(8,6,10,.85)'; const sx = (V.x + 1) / 2 * w, sy = (1 - V.y) / 2 * h; og.strokeText(t.s, sx, sy); og.fillStyle = t.c; og.fillText(t.s, sx, sy); }
  og.globalAlpha = 1;
  // mira, aviso de ação e barras
  const play = G.state === 'play' && !uiOpen() && !P.dead && !P.sleeping;
  cross.hidden = !play || P.driving && !(typeof v3 === 'function' && v3().armored);
  const drawK = P.draw > 0 ? P.draw : P.reload ? P.reload.t / P.reload.dur : 0; ring.style.strokeDashoffset = 100 - drawK * 100; ring.style.opacity = drawK > 0 ? 1 : 0; ring.style.stroke = P.draw >= 1 ? '#6fae72' : '#d9b36c';
  const tg = play && G.target && !BUILD.on && !P.action ? G.target.label : ''; if (prompt3.lastChild.textContent !== tg) prompt3.lastChild.textContent = tg; prompt3.hidden = !tg;
  const pr = P.action ? [P.action.label, P.action.t / P.action.dur] : P.reload ? ['Recarregando', P.reload.t / P.reload.dur] : null; act3.hidden = !pr || !play;
  if (pr) { act3.firstChild.textContent = pr[0]; act3.lastChild.firstChild.style.width = clamp(pr[1], 0, 1) * 100 + '%'; }
}

// ---------------- fantasmas de construção ----------------
const ghost = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), new THREE.MeshBasicMaterial({ color: 0x6fae72, transparent: true, opacity: .35, depthWrite: false }));
const ghostEdge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0)), new THREE.LineBasicMaterial({ color: 0x6fae72 })); ghost.add(ghostEdge); ghost.visible = false; scene.add(ghost);
function updateGhost() {
  ghost.visible = false; if (G.state !== 'play' || uiOpen()) return;
  let ok = true;
  if (BUILD.on && BUILD.tile) { const [tx, ty] = BUILD.tile, pc = BUILDS[BUILD.sel]; ok = !BUILD.err; const hh = pc && pc.tile === T.FLOOR ? .08 : 2.1; ghost.scale.set(1, hh, 1); ghost.position.set(tx + .5, groundY(tx + .5, ty + .5), ty + .5); ghost.visible = true; }
  else if (G.ghost) { const q = G.ghost, r = q.r / TILE * 2; ok = q.ok; ghost.scale.set(r, .6, r); ghost.position.set(q.x / TILE, groundY(q.x / TILE, q.y / TILE), q.y / TILE); ghost.visible = true; }
  const c = ok ? 0x6fae72 : 0xc8484e; ghost.material.color.setHex(c); ghostEdge.material.color.setHex(c);
}

// ---------------- dia, noite, tempo e lugar ----------------
const CT = new THREE.Color(), CH2 = new THREE.Color(), CF = new THREE.Color();
const C = (h, s) => CT.set(h).clone();
let indoorK = 0;
function lighting(dt, X, Z) {
  const h = hourNow(), dk = darkness(), day = 1 - dk;
  const dusk = h > 16.5 && h < 20.5 ? Math.sin((h - 16.5) / 4 * Math.PI) : h > 4.8 && h < 7.5 ? Math.sin((h - 4.8) / 2.7 * Math.PI) : 0;
  const inside = INDOOR[tileAtPx(P.x, P.y)] ? 1 : 0; indoorK += (inside - indoorK) * Math.min(1, dt * 3);
  // céu
  CT.set('#6f8db0').lerp(CH2.set('#3a2a48'), dusk * .6).lerp(CF.set('#04060c'), dk); skyU.top.value.copy(CT);
  CT.set('#c8d2dc').lerp(CH2.set('#e0905a'), dusk * .8).lerp(CF.set('#0a0c14'), dk); skyU.hor.value.copy(CT);
  // sol (ou lua) pelo horário
  const sa = ((h - 6) / 12) * Math.PI, sy = Math.sin(sa), sx = Math.cos(sa); const isDay = h > 5.5 && h < 19; const sdir = isDay ? new THREE.Vector3(sx, Math.max(.08, sy), .35).normalize() : new THREE.Vector3(-.4, .7, -.3).normalize();
  skyU.sunDir.value.copy(sdir); skyU.sunCol.value.set(isDay ? '#fff0d0' : '#5060a0').multiplyScalar(isDay ? (1 - dk) : .25); skyU.stars.value = dk;
  sun.position.set(X + sdir.x * 60, sdir.y * 60, Z + sdir.z * 60); sun.target.position.set(X, 0, Z);
  sun.color.set(isDay ? '#fff4e4' : '#8090c0').lerp(CH2.set('#ffb070'), dusk * .7); sun.intensity = isDay ? (1.35 * day + .25 * dusk) : .5 * (1 - indoorK * .6);
  hemi.color.set('#c8d8e8').lerp(CH2.set('#5a6a9a'), dk); hemi.groundColor.set('#4a4232').lerp(CH2.set('#0a0a10'), dk);
  hemi.intensity = (.85 * day + .07 + dk * .2) * (1 - indoorK * .5) * (G.state === 'title' ? 1.6 : 1);
  amb.color.set('#f0dcc0').lerp(CH2.set('#6a78a0'), dk); amb.intensity = indoorK * (.9 * day + .12);
  // névoa: de dia longe, à noite perto (a lanterna e as fogueiras fazem a diferença)
  const w = G.v2 ? G.v2.weather : 'limpo', wk = G.v2 ? G.v2.wk || 0 : 0;
  let far = Q.view * (1 - dk * .72), near = far * .25; if (w === 'neblina') { far = lerp(far, 16, wk); near = 1; } else if (w === 'chuva') far *= 1 - .35 * wk;
  scene.fog.near = near; scene.fog.far = Math.max(12, far); scene.fog.color.copy(skyU.hor.value).lerp(CH2.set(w === 'neblina' && dk < .5 ? '#a8acb4' : '#000000'), w === 'neblina' ? wk * .6 : 0);
  // luz da mão: tocha, sinalizador, clarão do tiro
  const it = G.state === 'play' && !P.driving ? curItem() : null; let tl = 0;
  if (it && it.light) tl = 1.8 + Math.sin(RT * 10) * .15 + Math.sin(RT * 23) * .08; if (P.flash > 0) tl = Math.max(tl, 4);
  if (tl > 0) { torch.color.set(0xffa860); torch.intensity = tl * (.3 + dk * .9); torch.distance = (it && it.light ? it.light / TILE * 2.2 : 10) * (typeof lightMul === 'function' ? lightMul() : 1); }
  // sem tocha: os olhos se acostumam ao escuro e dá para ver um pouco em volta (como o raio de visão do 2D)
  else { torch.color.set(0x8a98bc); torch.intensity = dk * 1.3; torch.distance = 7.5; }
  const lant = G.state === 'play' && invCount('lanterna') > 0 && !P.driving; flash.intensity = lant ? 2.8 * dk + .2 : 0;
  return dk;
}

// ---------------- câmera ----------------
let bobT = 0;
function placeCamera(dt) {
  if (G.state === 'title') { const X = P.x / TILE, Zz = P.y / TILE; camera.position.set(X, groundY(X, Zz) + 2.4 + Math.sin(RT * .3) * .2, Zz + 1.5); camera.rotation.set(-.12 + Math.sin(RT * .2) * .03, -Math.PI / 2 - .35 + Math.sin(RT * .13) * .08, 0); return; }
  if (CS.on) { const X = CS.cx / TILE, Zz = CS.cy / TILE, a = CS.t * .12 + .6; camera.position.set(X - Math.cos(a) * 7, groundY(X, Zz) + 4.5, Zz - Math.sin(a) * 7); camera.lookAt(X, groundY(X, Zz) + .6, Zz); return; }
  if (P.driving && G.car) {
    const c = G.car, ca = c.ang, X = c.x / TILE, Zz = c.y / TILE; camera.position.set(X + Math.cos(ca) * .05 - Math.sin(ca) * .18, groundY(X, Zz) + 1.18, Zz + Math.sin(ca) * .05 + Math.cos(ca) * .18);
    look.carYaw *= Math.max(0, 1 - dt * .6); const yaw = ca + look.carYaw; camera.rotation.set(look.pitch * .8, -yaw - Math.PI / 2, 0); P.ang = yaw; return;
  }
  P.ang = look.yaw; const X = P.x / TILE, Zz = P.y / TILE, gy = groundY(X, Zz);
  let eye = P.crouch ? .86 : 1.22; if (P.sleeping) eye = .35; if (P.dead || P.downed > 0) eye = .3;
  let y = gy + eye; if (P.swim === 'fundo' || gy < WATER_Y - .6) y = Math.max(y, WATER_Y + .3);
  if (P.moving && !P.sleeping) bobT += dt * (P.sprint ? 13 : 9); const bob = P.moving ? Math.sin(bobT) * .035 : 0, side = P.moving ? Math.cos(bobT * .5) * .02 : 0;
  const sh = (G.shake || 0) * .012; camera.position.set(X - Math.sin(look.yaw) * side + (Math.random() - .5) * sh, y + bob + (Math.random() - .5) * sh, Zz + Math.cos(look.yaw) * side + (Math.random() - .5) * sh);
  camera.rotation.set(look.pitch, -look.yaw - Math.PI / 2, P.dead ? .5 : P.roll > 0 ? Math.sin(P.roll / .26 * Math.PI) * .15 : 0);
}

// ---------------- o desenho de cada quadro (substitui o do 2D) ----------------
let lastPlay = false, fpsN = 0, fpsT = 0, fpsTxt = '', lastNow = 0;
draw = function (dt) {
  RDT = dt; RT += dt; const t0 = performance.now(), raw = lastNow ? (t0 - lastNow) / 1000 : 0, rdt = Math.min(.05, raw); lastNow = t0; // rdt anda mesmo com o jogo pausado (mochila, criação)
  // sincroniza a direção do olhar com o personagem ao (re)entrar no jogo
  const playing = G.state === 'play'; if (playing && !lastPlay) { look.yaw = P.ang || 0; look.pitch = -.05; } lastPlay = playing;
  if (uiOpen() && locked) { lockByUs = true; document.exitPointerLock(); }
  const X = P.x / TILE, Zz = P.y / TILE;
  mundo.update(X, Zz, Q, mundo.chunks.size < 4 ? 400 : Q.budget);
  placeCamera(dt);
  const dk = lighting(dt, camera.position.x, camera.position.z);
  torch.position.copy(camera.position).add(V.set(0, -.15, 0)); flash.position.copy(camera.position); camera.getWorldDirection(V); flash.target.position.copy(camera.position).addScaledVector(V, 6);
  sky.position.copy(camera.position); sky.scale.setScalar(camera.far * .9);
  atores.update(dt, camera, Q, dk); updateGhost();
  // água mexendo
  const wm = materials().water; wm.opacity = .78 + Math.sin(RT * .8) * .03; wm.emissive.setRGB(.02 + dk * .0, .06 * (1 - dk), .08 * (1 - dk));
  const inv = mochila.on || criacao.on; document.documentElement.classList.toggle('inv3', inv);
  renderer.setRenderTarget(null);
  if (mochila.on) mochila.render(rdt); else if (criacao.on) criacao.render(rdt);
  else { renderer.clear(); renderer.render(scene, camera); if (playing && !P.dead && !P.sleeping && !CS.on) maos.render(renderer, dt, camera, hemi, sun, torch.intensity, torch.color); }
  overlay(dt);
  // FPS e qualidade automática
  fpsN++; fpsT += rdt; if (fpsT >= .5) { fpsTxt = Math.round(fpsN / fpsT) + ' FPS · ' + LV[level()].n + (SET.q3 === 'auto' ? ' (auto)' : ''); fpsN = 0; fpsT = 0; }
  fps3.hidden = !SET.fps3; if (SET.fps3 && fps3.textContent !== fpsTxt) fps3.textContent = fpsTxt;
  autoQ(raw, performance.now() - t0);
};
// Qualidade automática. Se o FPS cai, desce um nível e confere: se melhorou, fica; se não mudou nada,
// era a tela que está limitada (30 Hz, economia de bateria, navegador) e o nível volta, sem castigar o PC.
function autoQ(raw, work) {
  if (SET.q3 !== 'auto' || G.state !== 'play' || uiOpen() || document.hidden || raw > .5) { A.n = 0; A.t0 = 0; A.work = 0; return; }
  A.n++; A.t0 += raw; A.work += work; if (A.t0 < 3) return;
  const fps = A.n / A.t0, w = A.work / A.n; A.n = 0; A.t0 = 0; A.work = 0;
  if (A.skip) { A.skip--; return; } // o primeiro trecho depois de mudar ainda está remontando o mundo
  const set = l => { A.lvl = l; SET.q3auto = l; saveSet(); applyQuality(true); A.skip = 1; A.bad = A.good = 0; };
  if (A.probe) {
    const pr = A.probe; A.probe = null;
    if (fps < pr.fps * 1.12) { A.cap = Math.max(20, pr.fps * 1.05); set(pr.from); return; }
    A.banned[pr.from] = 1; toast(`Gráficos: ${LV[A.lvl].n} (para não travar)`, 'u_eye'); return;
  }
  const top = A.cap ? Math.min(60, A.cap) : 60;
  A.bad = fps < top * .7 ? A.bad + 1 : 0; A.good = fps > top * .93 && w < 8 ? A.good + 1 : 0;
  if (A.bad >= 2 && A.lvl > 0) { A.probe = { from: A.lvl, fps }; set(A.lvl - 1); }
  else if (A.good >= 4 && A.lvl < 3 && !A.banned[A.lvl + 1]) { set(A.lvl + 1); toast(`Gráficos: ${LV[A.lvl].n} (sobrou desempenho)`, 'u_eye'); }
}

// ---------------- mochila e criação no lugar dos painéis 2D ----------------
const _openPanel = openPanel, _closePanel = closePanel, _renderPanel = renderPanel;
openPanel = function (tab) {
  if (tab === 'inv' && !UI.chest) { if (G.state !== 'play' || UI.dialog || P.sleeping) return; criacao.close(); UI.tab = 'inv'; mochila.open(); sfx('ui'); return; }
  if (tab === 'craft') { if (G.state !== 'play' || UI.dialog || P.sleeping) return; mochila.close(); UI.tab = 'craft'; criacao.open(); sfx('ui'); return; }
  mochila.close(); criacao.close(); return _openPanel(tab);
};
closePanel = function () { mochila.close(); criacao.close(); return _closePanel(); };
renderPanel = function () { if (mochila.on) return mochila.refresh(); if (criacao.on) return criacao.refresh(); return _renderPanel(); };
// baús e porta-malas usam a mochila 3D também (o baú aparece do lado)
const _openChest = typeof openChest === 'function' ? openChest : null;
if (_openChest) openChest = function (o) { UI.chest = o; criacao.close(); UI.tab = 'inv'; mochila.open(o); sfx('ui'); };

// ---------------- ajustes de gráfico na pausa ----------------
const css = document.createElement('style'); css.textContent = `#over .gfx3 .seg{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin:8px 0}#over .gfx3 .seg .btn{flex:1 1 0;min-width:88px;margin:0;padding:8px 6px}#over .gfx3 .gd{min-height:36px;margin:2px 0 8px;font-size:13px;color:var(--muted);text-align:center}#over .gfx3 h3{margin:10px 0 0;font-family:var(--display);font-weight:400;font-size:15px;color:var(--gold);text-align:center}`; document.head.appendChild(css);
function gfxMenu() {
  const g = SET.q3, desc = g === 'auto' ? `Ajusta sozinho conforme o PC aguenta. Agora está em <b>${LV[A.lvl].n}</b>.` : LV[g].d;
  const qb = [['auto', 'Automático'], ...LV.map((l, i) => [i, l.n])].map(([v, n]) => `<button class="btn ${String(g) === String(v) ? '' : 'sec'}" data-a="q3" data-v="${v}">${n}</button>`).join('');
  overlay2(`<h2>Gráficos</h2><div class="seg">${qb}</div><p class="gd">${desc}</p>
    <div class="sets"><label><span>Campo de visão</span><input type="range" id="set-fov3" min="60" max="100" step="1" value="${SET.fov3}"><b id="sv-fov3">${SET.fov3}°</b></label>
    <label><span>Sensibilidade do mouse</span><input type="range" id="set-sens3" min="0.3" max="2.5" step="0.05" value="${SET.sens3}"><b id="sv-sens3">${Math.round(SET.sens3 * 100)}%</b></label></div>
    <div class="seg"><button class="btn sec" data-a="fps3">${SET.fps3 ? 'Esconder contador de FPS' : 'Mostrar contador de FPS (F3)'}</button></div>
    <p class="gd">A suavização de bordas muda ao reabrir o jogo.</p><div class="menu"><button class="btn" data-a="g3back">Voltar</button></div>`);
  const m = document.querySelector('#over .modal'); if (m) m.classList.add('gfx3');
}
function overlay2(html) { UI.over = true; $('over').hidden = false; $('over').innerHTML = `<div class="modal card">${html}</div>`; }
$('over').addEventListener('input', e => { if (e.target.id === 'set-fov3') { SET.fov3 = +e.target.value; camera.fov = SET.fov3; camera.updateProjectionMatrix(); $('sv-fov3').textContent = SET.fov3 + '°'; saveSet(); } if (e.target.id === 'set-sens3') { SET.sens3 = +e.target.value; $('sv-sens3').textContent = Math.round(SET.sens3 * 100) + '%'; saveSet(); } });
const _overAct = overAct;
overAct = function (a, v) {
  if (a === 'gfx3') { UI.g3from = G.state === 'play' ? 'pause' : 'title'; if (UI.g3from === 'title') $('title').hidden = true; sfx('ui'); return gfxMenu(); }
  if (a === 'q3') { sfx('ui'); SET.q3 = v === 'auto' ? 'auto' : +v; if (SET.q3 === 'auto') A.banned = {}; saveSet(); applyQuality(true); return gfxMenu(); }
  if (a === 'fps3') { SET.fps3 = !SET.fps3; saveSet(); return gfxMenu(); }
  if (a === 'g3back') { sfx('ui'); if (UI.g3from === 'pause') showPause(); else { $('over').hidden = true; $('over').innerHTML = ''; UI.over = false; showTitle(); } return; }
  return _overAct(a, v);
};
const _showPause = showPause;
showPause = function () { _showPause(); const h = document.querySelector('#over [data-a="help2"]'); if (h) h.insertAdjacentHTML('afterend', '<button class="btn sec" data-a="gfx3">Gráficos</button>'); };
const _showTitle = showTitle;
showTitle = function () {
  _showTitle(); const h1 = document.querySelector('#title h1'); if (h1 && !h1.querySelector('.d3')) h1.insertAdjacentHTML('beforeend', ' <span class="d3">3D</span>');
  const hb = document.querySelector('#title [data-a="help"]'); if (hb && !document.querySelector('#title [data-a="gfx3"]')) hb.insertAdjacentHTML('afterend', '<button class="btn sec" data-a="gfx3">Gráficos</button>');
  for (const el of document.querySelectorAll('#title .foot')) el.textContent = el.textContent.replace('Jogo para teclado e mouse', 'Versão 3D · mouse e teclado');
};

// ---------------- construções e objetos novos aparecem na hora ----------------
const _setTile = setTile, _gridAdd = gridAdd, _gridRemove = gridRemove;
setTile = function (tx, ty, t) { _setTile(tx, ty, t); mundo.markTile(tx, ty); };
gridAdd = function (o) { _gridAdd(o); mundo.addObj(o); };
gridRemove = function (o) { _gridRemove(o); mundo.removeObj(o); };

// ---------------- partida ----------------
document.documentElement.classList.add('d3');
applyQuality(false);
if (!$('title').hidden) showTitle();
