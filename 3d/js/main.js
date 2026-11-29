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
import { U3, Grama, Ar, Acabamento, setGlowK } from './visual.js';

// ---------------- qualidade ----------------
const LV = [
  { n: 'Baixa', d: 'Para PC fraco: resolução menor, visão curta, sem sombras, sem grama e sem filtro na imagem.', ao: 0, pr: .62, view: 46, near: 22, actors: 38, shadows: 0, lights: 2, grass: 0, grassR: 0, grassN: 0, post: 0, aa: false, budget: 3 },
  { n: 'Média', d: 'Sombras do sol, grama, flores e samambaias perto de você, bordas suaves e o filtro sombrio da imagem.', ao: 0, pr: .85, view: 72, near: 30, actors: 52, shadows: 1, lights: 4, grass: 16000, grassR: 11, grassN: 13, post: 1, aa: false, budget: 4 },
  { n: 'Alta', d: 'Sombras finas, sombra de contato nos cantos, raios de sol, grama densa, brilho no fogo e nos olhos. Para PC bom.', ao: 1, pr: 1, view: 100, near: 38, actors: 70, shadows: 2, lights: 6, grass: 40000, grassR: 16, grassN: 19, post: 2, aa: true, budget: 5 },
  { n: 'Ultra', d: 'Tudo no máximo: sombra de contato caprichada, sombras em alta definição, campo de grama, visão bem longe. Para PC forte.', ao: 2, pr: 1.5, view: 140, near: 50, actors: 95, shadows: 3, lights: 8, grass: 80000, grassR: 22, grassN: 26, post: 2, aa: true, budget: 6 },
];
const SHQ = [null, { size: 1024, r: 18 }, { size: 2048, r: 28 }, { size: 4096, r: 36 }];
if (SET.q3 === undefined) SET.q3 = 'auto'; if (SET.fov3 === undefined) SET.fov3 = 75; if (SET.sens3 === undefined) SET.sens3 = 1; if (SET.q3auto === undefined) SET.q3auto = 1;
const A = { lvl: clamp(SET.q3auto, 0, 3), n: 0, t0: 0, work: 0, bad: 0, good: 0, banned: {} };
const level = () => SET.q3 === 'auto' ? A.lvl : SET.q3;
let Q = LV[level()];

// ---------------- renderizador e cena ----------------
const glc = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas: glc, antialias: LV[SET.q3 === 'auto' ? A.lvl : SET.q3].aa, powerPreference: 'high-performance' });
renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.autoClear = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12; // tom de cinema
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(SET.fov3, 1, .05, 300); camera.rotation.order = 'YXZ';
const hemi = new THREE.HemisphereLight(0xbfd0e0, 0x3a3428, 1), sun = new THREE.DirectionalLight(0xffffff, 1.2);
sun.shadow.camera.left = sun.shadow.camera.bottom = -28; sun.shadow.camera.right = sun.shadow.camera.top = 28; sun.shadow.camera.near = 1; sun.shadow.camera.far = 120; sun.shadow.bias = -.0008; sun.shadow.normalBias = .03;
const amb = new THREE.AmbientLight(0xf0dcc0, 0); // luz que entra pelas janelas quando você está dentro de casa
scene.add(hemi, sun, sun.target, amb);
const torch = new THREE.PointLight(0xffa860, 0, 14, 1.4); scene.add(torch);
const flash = new THREE.SpotLight(0xfff4d8, 0, 30, .45, .5, 1.2); scene.add(flash, flash.target);
scene.fog = new THREE.Fog(0x0a0c12, 10, 80);
// céu: um domo com degradê que acompanha a câmera
const skyU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() }, stars: { value: 0 }, uTime: { value: 0 }, cover: { value: .6 }, cloudCol: { value: new THREE.Color() }, moon: { value: 0 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({ uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `uniform vec3 top; uniform vec3 hor; uniform vec3 sunDir; uniform vec3 sunCol; uniform vec3 cloudCol; uniform float stars; uniform float uTime; uniform float cover; uniform float moon; varying vec3 vP;
    float h3(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164)))*43758.5453); }
    float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
    float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * vn(p); p = p * 2.03 + vec2(1.7, 9.2); a *= .5; } return s; }
    void main(){
      vec3 d = normalize(vP); float y = max(d.y, 0.);
      vec3 c = mix(hor, top, pow(y, .5));
      float s = max(dot(d, sunDir), 0.);
      c += sunCol * (pow(s, 900.) * 7. * (1. + moon) + pow(s, 14.) * .22 + pow(s, 3.) * .06);
      float st = step(.9978, h3(floor(d * 190.))) * stars * smoothstep(.0, .3, d.y);
      vec2 uv = d.xz / (d.y + .14) * .5 + vec2(uTime * .004, uTime * .0025);
      float n = fbm(uv * 1.4), n2 = fbm(uv * 3.1 + 4.);
      float cl = smoothstep(1. - cover - .12, 1. - cover + .3, n * .8 + n2 * .3) * smoothstep(.0, .14, d.y);
      vec3 cc = mix(cloudCol * .75, cloudCol * 1.25 + sunCol * .25, n2) + sunCol * pow(s, 5.) * .35;
      c = mix(c + vec3(st), cc, cl * .94);
      c = mix(hor, c, smoothstep(-.04, .16, d.y));
      gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);

const mundo = new Mundo(scene), atores = new Atores(scene), maos = new Maos(), mochila = new Mochila(renderer), criacao = new Criacao(renderer);
const grama = new Grama(scene), ar = new Ar(scene), acab = new Acabamento(renderer, scene, camera);
window.M3 = { THREE, scene, camera, renderer, mundo, atores, maos, mochila, criacao, grama, ar, acab, LV, level, groundY, get look() { return look; } }; // para depurar no console

// ---------------- o canvas 2D vira camada de efeitos por cima ----------------
const ov = cv, og = cv.getContext('2d'); // (o jogo 2D já criou o canvas #cv e o contexto)
function applyQuality(rebuild) {
  Q = LV[level()]; const dpr = window.devicePixelRatio || 1;
  renderer.setPixelRatio(clamp(Q.pr * Math.min(dpr, 1.5), .5, 2));
  const sc = SHQ[Q.shadows]; renderer.shadowMap.enabled = !!sc; sun.castShadow = !!sc;
  if (sc) { if (sun.shadow.mapSize.x !== sc.size) { sun.shadow.mapSize.set(sc.size, sc.size); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } const c = sun.shadow.camera; c.left = c.bottom = -sc.r; c.right = c.top = sc.r; c.updateProjectionMatrix(); }
  camera.far = Q.view + 40; camera.updateProjectionMatrix(); atores.setLights(Q.lights);
  if (rebuild) for (const c of mundo.chunks.values()) { mundo.disposeChunk(c); c.built = false; }
  grama.setQuality(Q); setGlowK(Q.post > 1 ? 1.9 : 1.1); document.documentElement.classList.toggle('post3', Q.post > 0);
  resize3(); acab.setup(Q, maos.scene, maos.cam); acab.resize(innerWidth, innerHeight);
}
function resize3() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); mochila.resize(w, h); criacao.resize(w, h); acab.resize(w, h); }
addEventListener('resize', resize3);

// ---------------- primeira pessoa: mouse travado, WASD relativo à câmera ----------------
const look = { yaw: 0, pitch: -.05, carYaw: 0 }, kb = { w: 0, a: 0, s: 0, d: 0, turnL: 0, turnR: 0 };
let locked = false, lockByUs = false, lockFail = 0, curX = -1, curIn = false;
const uiOpen = () => !!(UI.tab || UI.over || UI.dialog || (typeof CS !== 'undefined' && CS.on) || G.state !== 'play' || mochila.on || criacao.on);
const canLook = () => G.state === 'play' && !uiOpen() && !P.sleeping;
// prende o mouse (só funciona dentro de um clique ou tecla). Se o navegador recusar (página embutida,
// itch, janela sem foco), o jogo continua: a câmera segue o mouse solto e vira sozinha nas bordas.
function wantLock() {
  if (locked || !canLook() || !ov.requestPointerLock) return;
  try { const pr = ov.requestPointerLock(); if (pr && pr.catch) pr.catch(() => { lockFail = performance.now(); }); } catch (e) { lockFail = performance.now(); }
}
document.addEventListener('pointerlockerror', () => { lockFail = performance.now(); });
// o clique que prende o mouse não vira golpe
addEventListener('mousedown', e => {
  if (e.target !== ov || locked || !canLook() || P.dead) return;
  const fresh = performance.now() - lockFail > 4000; wantLock(); if (fresh && ov.requestPointerLock) { e.stopPropagation(); }
}, true);
document.addEventListener('pointerlockchange', () => {
  const was = locked; locked = document.pointerLockElement === ov;
  if (locked) lockFail = 0;
  if (was && !locked && !lockByUs && G.state === 'play' && !uiOpen()) showPause(); // Esc tira a trava: abre a pausa
  lockByUs = false; hint3.hidden = locked || uiOpen() || G.state !== 'play';
});
function turn(dx, dy) {
  const k = .0022 * SET.sens3;
  if (P.driving) look.carYaw = clamp(look.carYaw + dx * k, -1.7, 1.7); else look.yaw += dx * k;
  look.pitch = clamp(look.pitch - dy * k * (SET.invY3 ? -1 : 1), -1.42, 1.32);
}
document.addEventListener('mousemove', e => {
  curX = e.clientX; curIn = true;
  const dx = e.movementX || 0, dy = e.movementY || 0;
  if (Math.abs(dx) > 350 || Math.abs(dy) > 350) return; // salto falso do Chrome com o mouse preso
  if (locked) return turn(dx, dy);
  if (canLook()) turn(dx, dy); // mouse solto: a câmera segue o mouse
});
addEventListener('mouseout', e => { if (!e.relatedTarget) curIn = false; }); // o mouse saiu da janela: para de virar na borda
document.addEventListener('visibilitychange', () => { if (document.hidden) curIn = false; });
// mouse solto encostado na borda da tela: continua virando (dá para dar a volta inteira)
function edgeTurn(dt) {
  if (locked || !curIn || !canLook() || curX < 0) return; const w = innerWidth, m = Math.max(30, w * .05);
  const k = curX < m ? -(1 - curX / m) : curX > w - m ? (curX - (w - m)) / m : 0; if (k) turn(k * 900 * dt, 0);
}
addEventListener('keydown', e => { const k = e.key.toLowerCase(); if (k in kb) kb[k] = 1; if (k === 'arrowup') kb.w = 1; if (k === 'arrowdown') kb.s = 1; if (k === 'arrowleft') kb.turnL = 1; if (k === 'arrowright') kb.turnR = 1; if (k === 'f3') { e.preventDefault(); SET.fps3 = !SET.fps3; saveSet(); } }, true);
addEventListener('keyup', e => { const k = e.key.toLowerCase(); if (k in kb) kb[k] = 0; if (k === 'arrowup') kb.w = 0; if (k === 'arrowdown') kb.s = 0; if (k === 'arrowleft') kb.turnL = 0; if (k === 'arrowright') kb.turnR = 0; }, true);
addEventListener('blur', () => { kb.w = kb.a = kb.s = kb.d = kb.turnL = kb.turnR = 0; curIn = false; });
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
    if (P.sanity < 45 && !acab.comp) { og.fillStyle = `rgba(90,10,30,${(45 - P.sanity) / 45 * (.14 + .06 * Math.sin(RT * 3))})`; og.fillRect(0, 0, w, h); }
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
const LM = new THREE.Matrix4(), LMi = new THREE.Matrix4(), O3 = new THREE.Vector3(), VS = new THREE.Vector3(), VT = new THREE.Vector3(), UPV = new THREE.Vector3(0, 1, 0);
function lighting(dt, X, Z) {
  const h = hourNow(), dk = darkness(), day = 1 - dk;
  const dusk = h > 16.5 && h < 20.5 ? Math.sin((h - 16.5) / 4 * Math.PI) : h > 4.8 && h < 7.5 ? Math.sin((h - 4.8) / 2.7 * Math.PI) : 0;
  const inside = INDOOR[tileAtPx(P.x, P.y)] ? 1 : 0; indoorK += (inside - indoorK) * Math.min(1, dt * 3);
  const w = G.v2 ? G.v2.weather : 'limpo', wk = G.v2 ? G.v2.wk || 0 : 0, rain = w === 'chuva' ? wk : 0, mist = w === 'neblina' ? wk : 0;
  // céu nublado e frio de dia, vermelho-sangue no fim da tarde, quase preto à noite
  CT.set('#56616a').lerp(CH2.set('#2b1a26'), dusk * .75).lerp(CF.set('#020308'), dk).lerp(CH2.set('#3e4448'), rain * .5 * day); skyU.top.value.copy(CT);
  CT.set('#8e968f').lerp(CH2.set('#9a3a26'), dusk * .85).lerp(CF.set('#07090e'), dk).lerp(CH2.set('#5e6466'), rain * .5 * day); skyU.hor.value.copy(CT);
  skyU.cloudCol.value.set('#7c8484').lerp(CH2.set('#5a2a2a'), dusk * .8).lerp(CF.set('#0b0d12'), dk); skyU.cover.value = .58 + rain * .35 + mist * .2; skyU.uTime.value = RT;
  // sol (ou lua) pelo horário
  const sa = ((h - 6) / 12) * Math.PI, sy = Math.sin(sa), sx = Math.cos(sa); const isDay = h > 5.5 && h < 19; const sdir = isDay ? VS.set(sx, Math.max(.08, sy), .35).normalize() : VS.set(-.4, .7, -.3).normalize();
  skyU.sunDir.value.copy(sdir); skyU.sunCol.value.set(isDay ? '#ffe8c8' : '#8a9ac8').multiplyScalar(isDay ? (1 - dk) * (1 - rain * .7) : .3); skyU.stars.value = dk * (1 - rain); skyU.moon.value = isDay ? 0 : 1;
  // sombra presa à grade de texels: não treme quando você anda
  const sc = SHQ[Q.shadows]; LM.lookAt(O3, VT.copy(sdir).negate(), UPV); LMi.copy(LM).invert(); VT.set(X, 0, Z).applyMatrix4(LMi);
  if (sc) { const tx = sc.r * 2 / sc.size; VT.x = Math.round(VT.x / tx) * tx; VT.y = Math.round(VT.y / tx) * tx; } VT.applyMatrix4(LM);
  sun.target.position.copy(VT); sun.position.copy(VT).addScaledVector(sdir, 60);
  sun.color.set(isDay ? '#e9e4d6' : '#7888b8').lerp(CH2.set('#ff6a3a'), dusk * .8); sun.intensity = (isDay ? (1.05 * day + .4 * dusk) : .42 * (1 - indoorK * .6)) * (1 - rain * .55);
  hemi.color.set('#a9b3b6').lerp(CH2.set('#4a5680'), dk).lerp(CF.set('#b05a40'), dusk * .25); hemi.groundColor.set('#615848').lerp(CH2.set('#0c0c12'), dk);
  hemi.intensity = (.84 * day + .06 + dk * .18) * (1 - indoorK * .5) * (G.state === 'title' ? 1.5 : 1);
  amb.color.set('#e8d4b8').lerp(CH2.set('#5a6890'), dk); amb.intensity = indoorK * (.8 * day + .1);
  U3.uSky.value.copy(skyU.hor.value).lerp(CF.copy(skyU.cloudCol.value), .3); U3.uWind.value = 1 + rain * 1.2 + dusk * .3;
  // neblina pesada: o vale some no cinza de dia e no preto à noite
  let far = Q.view * (.66 - dk * .4), near = far * .1; if (mist) { far = lerp(far, 14, mist); near = 0; } else if (rain) far *= 1 - .4 * rain;
  if (acab.shafts) {
    camera.updateMatrixWorld(); VT.copy(sdir).multiplyScalar(30).add(camera.position).project(camera);
    const edge = 1 - clamp((Math.max(Math.abs(VT.x), Math.abs(VT.y)) - .75) / .9, 0, 1), on = VT.z < 1 && edge > 0 && (G.state === 'play' || G.state === 'title');
    acab.setSun((VT.x + 1) / 2, (VT.y + 1) / 2, on ? (isDay ? .55 + dusk * 1.2 : .3) * (1 - rain * .8) * (1 - indoorK) * edge : 0, CF.copy(sun.color));
  }
  scene.fog.near = near; scene.fog.far = Math.max(11, far); scene.fog.color.copy(skyU.hor.value).lerp(CH2.set(mist && dk < .5 ? '#9aa09e' : '#000000'), mist ? mist * .5 : .08);
  // luz da mão: tocha, sinalizador, clarão do tiro
  const it = G.state === 'play' && !P.driving ? curItem() : null; let tl = 0;
  if (it && it.light) tl = 1.8 + Math.sin(RT * 10) * .15 + Math.sin(RT * 23) * .08; if (P.flash > 0) tl = Math.max(tl, 4);
  if (tl > 0) { torch.color.set(0xffa860); torch.intensity = tl * (.3 + dk * .9); torch.distance = (it && it.light ? it.light / TILE * 2.2 : 10) * (typeof lightMul === 'function' ? lightMul() : 1); }
  // sem tocha: os olhos se acostumam ao escuro e dá para ver um pouco em volta (como o raio de visão do 2D)
  else { torch.color.set(0x8a98bc); torch.intensity = dk * 1.45; torch.distance = 8; }
  const lant = G.state === 'play' && invCount('lanterna') > 0 && !P.driving; flash.intensity = lant ? 2.8 * dk + .2 : 0;
  return dk;
}

// ---------------- câmera ----------------
let bobT = 0, bobK = 0, eyeY = null, csDist = 6;
// câmera das cenas: gira devagar em volta, baixa, e chega mais perto quando uma parede, um telhado ou o morro ficaria no caminho
const CS_BLOCK = new Set([T.WALL, T.WWALL, T.SWALL, T.DOOR, T.MWALL, T.GATE, T.SLIT, T.MOUNT]);
function csCamera(dt) {
  const X = CS.cx / TILE, Zz = CS.cy / TILE, gy = groundY(X, Zz), a = CS.t * .1 + .6, dx = -Math.cos(a), dz = -Math.sin(a), MAXD = 6.2, ty = gy + 1.05;
  const inside = !!INDOOR[tileAt(Math.floor(X), Math.floor(Zz))]; let dist = MAXD;
  for (let d = .5; d <= MAXD; d += .2) {
    const x = X + dx * d, z = Zz + dz * d, t = tileAt(Math.floor(x), Math.floor(z)), y = ty + 1.35 * (d / MAXD);
    if (CS_BLOCK.has(t) || (!inside && INDOOR[t]) || groundY(x, z) > y - .5) { dist = Math.max(1.1, d - .45); break; }
  }
  csDist += (dist - csDist) * Math.min(1, dt * 5); if (!(csDist > 0)) csDist = dist;
  const cx = X + dx * csDist, cz = Zz + dz * csDist; camera.position.set(cx, Math.max(ty + 1.35 * (csDist / MAXD), groundY(cx, cz) + .9), cz); camera.lookAt(X, gy + .85, Zz);
}
function placeCamera(dt) {
  if (G.state === 'title') { const X = P.x / TILE, Zz = P.y / TILE; camera.position.set(X, groundY(X, Zz) + 1.9 + Math.sin(RT * .3) * .15, Zz + 1.5); camera.rotation.set(-.12 + Math.sin(RT * .2) * .03, -Math.PI / 2 - .35 + Math.sin(RT * .13) * .08, 0); return; }
  if (CS.on) return csCamera(dt);
  if (P.driving && G.car) {
    const c = G.car, ca = c.ang, X = c.x / TILE, Zz = c.y / TILE; camera.position.set(X - Math.cos(ca) * .06 - Math.sin(ca) * .18, groundY(X, Zz) + 1.42, Zz - Math.sin(ca) * .06 + Math.cos(ca) * .18);
    look.carYaw *= Math.max(0, 1 - dt * .6); const yaw = ca + look.carYaw; camera.rotation.set(look.pitch * .8, -yaw - Math.PI / 2, 0); P.ang = yaw; return;
  }
  P.ang = look.yaw; const X = P.x / TILE, Zz = P.y / TILE, gy = groundY(X, Zz);
  let eye = P.crouch ? .86 : 1.22; if (P.sleeping) eye = .35; if (P.dead || P.downed > 0) eye = .3;
  let y = gy + eye; if (P.swim === 'fundo' || gy < WATER_Y - .6) y = Math.max(y, WATER_Y + .3);
  if (P.moving && !P.sleeping) bobT += dt * (P.sprint ? 12 : 8.5); bobK += ((P.moving && !P.sleeping ? 1 : 0) - bobK) * Math.min(1, dt * 6); const bob = Math.sin(bobT) * .028 * bobK, side = Math.cos(bobT * .5) * .016 * bobK;
  eyeY = eyeY === null ? y : eyeY + (y - eyeY) * Math.min(1, dt * 14); // degraus e agachar sem pulos
  const sh = Math.min(.25, (G.shake || 0) * .01), st = RT * 31; camera.position.set(X - Math.sin(look.yaw) * side + Math.sin(st) * sh, eyeY + bob + Math.sin(st * 1.37 + 1) * sh, Zz + Math.cos(look.yaw) * side + Math.sin(st * .83 + 2) * sh);
  camera.rotation.set(look.pitch + (G.shake ? Math.sin(RT * 23) * Math.min(.03, G.shake * .002) : 0), -look.yaw - Math.PI / 2, P.dead ? .5 : P.roll > 0 ? Math.sin(P.roll / .26 * Math.PI) * .15 : 0);
}

// ---------------- o desenho de cada quadro (substitui o do 2D) ----------------
let lastPlay = false, fpsN = 0, fpsT = 0, fpsTxt = '', lastNow = 0, lastHp = -1, hurtK = 0;
draw = function (dt) {
  RDT = dt; RT += dt; const t0 = performance.now(), raw = lastNow ? (t0 - lastNow) / 1000 : 0, rdt = Math.min(.05, raw); lastNow = t0; // rdt anda mesmo com o jogo pausado (mochila, criação)
  // sincroniza a direção do olhar com o personagem ao (re)entrar no jogo
  const playing = G.state === 'play'; if (playing && !lastPlay) { look.yaw = P.ang || 0; look.pitch = -.05; } lastPlay = playing;
  edgeTurn(rdt); if ((kb.turnL || kb.turnR) && canLook() && !P.driving) turn((kb.turnR - kb.turnL) * 650 * rdt, 0);
  if (uiOpen() && locked) { lockByUs = true; document.exitPointerLock(); }
  const X = P.x / TILE, Zz = P.y / TILE;
  mundo.update(X, Zz, Q, mundo.chunks.size < 4 ? 400 : Q.budget);
  placeCamera(dt);
  const dk = lighting(dt, camera.position.x, camera.position.z);
  torch.position.copy(camera.position).add(V.set(0, -.15, 0));
  // cenas à noite: uma luz sobre a cena, para dar para ver o que está acontecendo
  if (CS.on && G.state === 'play') { const cx = CS.cx / TILE, cz = CS.cy / TILE; torch.position.set(cx, groundY(cx, cz) + 3.5, cz); torch.distance = 18; torch.intensity = Math.max(torch.intensity, dk * 3); }
  flash.position.copy(camera.position); camera.getWorldDirection(V); flash.target.position.copy(camera.position).addScaledVector(V, 6); // lanterna aponta para onde você olha
  sky.position.copy(camera.position); sky.scale.setScalar(camera.far * .9);
  atores.update(dt, camera, Q, dk); updateGhost();
  U3.uTime.value = RT; grama.update(X, Zz, Q, groundY); ar.update(dt, camera, dk, indoorK, G.state === 'play' || G.state === 'title');
  // água mexendo
  const wm = materials().water; wm.opacity = .82 + Math.sin(RT * .8) * .03; wm.emissive.setRGB(.01, .03 * (1 - dk), .045 * (1 - dk));
  const inv = mochila.on || criacao.on; document.documentElement.classList.toggle('inv3', inv);
  renderer.setRenderTarget(null);
  if (mochila.on) mochila.render(rdt); else if (criacao.on) criacao.render(rdt);
  else {
    const hands = playing && !P.dead && !P.sleeping && !CS.on;
    if (playing && lastHp >= 0 && P.hp < lastHp - .3) hurtK = Math.min(1, hurtK + (lastHp - P.hp) / 18); lastHp = playing ? P.hp : -1; hurtK = Math.max(0, hurtK - rdt * 1.5);
    if (acab.comp) { if (hands) maos.pose(renderer, dt, camera, hemi, sun, torch.intensity, torch.color); acab.render(rdt, hands, playing && P.sanity < 45 ? (45 - P.sanity) / 45 * .3 : 0, hurtK); }
    else { renderer.clear(); renderer.render(scene, camera); if (hands) maos.render(renderer, dt, camera, hemi, sun, torch.intensity, torch.color); }
  }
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
closePanel = function () { const was = !!(UI.tab || mochila.on || criacao.on); mochila.close(); criacao.close(); const r = _closePanel(); if (was) wantLock(); return r; }; // fechou com Tab/C: o mouse volta a ficar preso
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
  const r = _overAct(a, v); if (a === 'resume') wantLock(); return r;
};
const _showPause = showPause;
showPause = function () { _showPause(); const zl = document.querySelector('#over #set-zoom'); if (zl && zl.closest('label')) zl.closest('label').remove(); const h = document.querySelector('#over [data-a="help2"]'); if (h) h.insertAdjacentHTML('afterend', '<button class="btn sec" data-a="gfx3">Gráficos</button>'); };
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
