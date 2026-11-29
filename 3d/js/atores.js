// ============================================================================
// SERRA SANGRENTA 3D · ATORES
// Criaturas, animais, pessoas, amigos do multijogador, a caminhonete, itens no
// chão, projéteis, partículas, sangue, fogo, luzes e chuva. Tudo lê o estado da
// simulação do 2D a cada quadro; nada aqui muda a regra do jogo.
// ============================================================================
import { regGlow } from './visual.js';
import * as THREE from '../vendor/three.module.min.js';
import { GB, P_BOXC, P_SPH, P_CYL, P_CYLT, P_CONE, P_ICO, P_OCT, P_TORUS, U, itemModel, PAL } from './modelos.js';
import { groundY, WATER_Y, materials } from './mundo.js';

// ---------------- materiais compartilhados ----------------
const MATS = new Map();
export function mat(col, opt) { const k = col + (opt ? JSON.stringify(opt) : ''); let m = MATS.get(k); if (!m) { m = opt && opt.glow ? regGlow(new THREE.MeshBasicMaterial({ color: col, toneMapped: false, transparent: !!opt.opacity, opacity: opt.opacity || 1 })) : new THREE.MeshLambertMaterial(Object.assign({ color: col, flatShading: true }, opt || {})); MATS.set(k, m); } return m; }
const FLASH = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0xff8080, emissiveIntensity: .6 });
function part(parent, geo, col, sx, sy, sz, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, opt) { const m = new THREE.Mesh(geo, mat(col, opt)); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = !(opt && opt.glow); parent.add(m); return m; }
// barra entre dois pontos (patas, lanças)
const _up = new THREE.Vector3(0, 1, 0);
function rodMesh(parent, x1, y1, z1, x2, y2, z2, r, col) { const d = new THREE.Vector3(x2 - x1, y2 - y1, z2 - z1), L = d.length() || 1e-4; const m = new THREE.Mesh(P_CYL(4), mat(col)); m.scale.set(r, L, r); m.position.set(x1, y1, z1); m.quaternion.setFromUnitVectors(_up, d.normalize()); m.castShadow = true; parent.add(m); return m; }
function pivot(parent, x, y, z) { const p = new THREE.Group(); p.position.set(x, y, z); parent.add(p); return p; }
const EYE = '#ff5a46';

// ---------------- pessoas ----------------
// frente = +X local; a direção do 2D (ang) vira rotação -ang em Y
export function humanoid(o = {}) {
  const g = new THREE.Group(), s = o.scale || 1, th = o.thin || 1, al = o.arm || 1, ll = o.leg || 1, skin = o.skin || '#c8a288', shirt = o.shirt || '#5a3a34', pants = o.pants || '#3a3026', hair = o.hair || '#3a2a22';
  const body = pivot(g, 0, 0, 0), hipY = .5 * s * ll;
  // pernas afinando até o tornozelo, bota com bico
  const legs = [-1, 1].map(k => { const p = pivot(body, 0, hipY, k * .082 * s * th); part(p, P_CYLT(6, 1.4), pants, .045 * s * th, .5 * s * ll, .05 * s, 0, -.5 * s * ll); part(p, P_BOXC(), o.boot || '#2a2420', .15 * s, .06 * s, .1 * s, .025 * s, -.5 * s * ll + .03 * s); return p; });
  const torso = pivot(body, 0, hipY, 0); if (o.hunch) torso.rotation.z = -o.hunch;
  // tronco: cintura fina, ombros largos, pescoço
  part(torso, P_CYLT(7, 1.3), shirt, .085 * s, .42 * s, .125 * s * th, 0, 0); part(torso, P_ICO(1), shirt, .09 * s, .06 * s, .16 * s * th, 0, .41 * s);
  part(torso, P_CYL(6), skin, .04 * s, .07 * s, .04 * s, 0, .43 * s); part(torso, P_CYLT(7, .9), pants, .088 * s, .07 * s, .118 * s * th, 0, -.02 * s);
  if (o.armor) part(torso, P_BOXC(), o.armor, .2 * s, .3 * s, .34 * s * th, 0, .24 * s);
  if (o.growth) part(torso, P_ICO(1), PAL.flesh, .14 * s, .12 * s, .14 * s, .02, .36 * s, .14 * s);
  const arms = [-1, 1].map(k => { const p = pivot(torso, 0, .4 * s, k * .19 * s * th); part(p, P_ICO(1), shirt, .055 * s, .055 * s, .055 * s, 0, -.01 * s); part(p, P_CYLT(6, 1.25), shirt, .042 * s, .21 * s, .042 * s, 0, -.21 * s); part(p, P_CYLT(6, 1.2), o.armSkin || skin, .03 * s, .24 * s * al, .03 * s, 0, -.2 * s - .24 * s * al); part(p, P_ICO(1), o.armSkin || skin, .04 * s, .05 * s, .035 * s, 0, -.2 * s - .26 * s * al); return p; });
  const head = pivot(torso, 0, .44 * s, 0);
  // cabeça arredondada com queixo e nariz
  part(head, P_ICO(1), skin, .1 * s, .125 * s, .095 * s, .005 * s, .13 * s); part(head, P_ICO(1), skin, .07 * s, .06 * s, .07 * s, .03 * s, .05 * s);
  if (!o.mask && !o.faceless) part(head, P_BOXC(), skin, .03 * s, .045 * s, .025 * s, .1 * s, .12 * s);
  if (o.mask) { part(head, P_BOXC(), o.mask, .05 * s, .26 * s, .22 * s, .11 * s, .13 * s); part(head, P_BOXC(), '#1a0a10', .02 * s, .04 * s, .04 * s, .135 * s, .16 * s, .05 * s); part(head, P_BOXC(), '#1a0a10', .02 * s, .04 * s, .04 * s, .135 * s, .16 * s, -.05 * s); }
  else if (!o.faceless) { const ec = o.eyes || '#1a1418', glow = !!o.eyesGlow; part(head, P_ICO(), ec, .012 * s, .016 * s, .02 * s, .1 * s, .155 * s, .04 * s, 0, 0, 0, glow ? { glow: true } : null); part(head, P_ICO(), ec, .012 * s, .016 * s, .02 * s, .1 * s, .155 * s, -.04 * s, 0, 0, 0, glow ? { glow: true } : null); }
  // cabelo em calota (fica atrás e em cima, o rosto continua à mostra)
  if (o.style !== 'raspado' && !o.mask) { part(head, P_ICO(1), hair, .105 * s, .1 * s, .104 * s, -.018 * s, .18 * s); if (o.style === 'longo') part(head, P_CYLT(6, 1.1), hair, .06 * s, .24 * s, .1 * s, -.07 * s, -.02 * s); }
  if (o.style === 'bone' || o.hat) { const hc = o.hat || '#3a5a8a'; part(head, P_ICO(1), hc, .114 * s, .08 * s, .112 * s, -.005 * s, .215 * s); part(head, P_BOXC(), hc, .11 * s, .014 * s, .16 * s, .1 * s, .205 * s, 0, 0, -.12); }
  if (o.feathers) for (let i = 0; i < 4; i++) part(head, P_CONE(3), ['#c83a3a', '#e8e0d0', '#2a2a30', '#c8a446'][i], .03 * s, .25 * s, .02 * s, -.05 * s, .3 * s, (i - 1.5) * .05 * s, 0, 0, (i - 1.5) * .3);
  if (o.spear) { rodMesh(arms[1], -.35 * s, -.45 * s, 0, .95 * s, -.45 * s, 0, .02, '#6e5238'); part(arms[1], P_OCT(), '#8a8070', .04, .03, .02, 1.0 * s, -.45 * s, 0, 0, 0, Math.PI / 2); }
  return { g, body, legs, arms, head, torso, h: (hipY + .9 * s), kind: 'biped', hunch: o.hunch || 0 };
}
function animBiped(a, phase, moving, t) {
  const sw = moving ? Math.sin(phase) * .7 : 0; a.legs[0].rotation.z = sw; a.legs[1].rotation.z = -sw;
  if (!a.armPose) { a.arms[0].rotation.z = -sw * .8; a.arms[1].rotation.z = sw * .8 + (a.reach || 0); }
  a.body.position.y = moving ? Math.abs(Math.cos(phase)) * .03 : Math.sin(t * 2) * .006;
}

// ---------------- criaturas ----------------
function quad(o) {
  const g = new THREE.Group(), body = pivot(g, 0, 0, 0), L = o.len || .8, H = o.h || .5, Wd = o.w || L * .45, lh = o.legH || H * .55, cb = o.body || PAL.flesh;
  part(body, P_SPH(8), cb, L * .5, H * .32, Wd * .5, 0, lh + H * .2);
  if (o.back) part(body, P_SPH(6), o.back, L * .35, H * .2, Wd * .35, -L * .05, lh + H * .38);
  if (o.ribs) for (let i = 0; i < 5; i++) part(body, P_TORUS(), PAL.bone, Wd * .45, H * .3, .06, -L * .25 + i * L * .12, lh + H * .2, 0, 0, Math.PI / 2);
  if (o.open) part(body, P_SPH(6), '#5a0a14', L * .3, H * .2, Wd * .42, L * .05, lh + H * .14, 0);
  const head = pivot(body, L * .5, lh + H * .35, 0);
  part(head, P_SPH(7), o.head || cb, H * .3, H * .27, H * .26, H * .18, 0);
  if (o.snout) part(head, P_BOXC(), o.snout, H * .26, H * .14, H * .16, H * .42, -H * .05);
  if (o.teeth) for (let i = 0; i < 5; i++) part(head, P_CONE(3), PAL.bone, .015, .05, .015, H * .45, -H * .12, (i - 2) * H * .05, Math.PI);
  if (o.antlers) for (const k of [-1, 1]) { part(head, P_CYL(4), PAL.bone, .015, .4, .015, H * .1, H * .2, k * H * .12, k * .4, 0, -.3); part(head, P_CYL(4), PAL.bone, .012, .2, .012, H * .2, H * .45, k * H * .2, k * .9, 0, .4); }
  if (o.ears) for (const k of [-1, 1]) part(head, P_CONE(3), o.head || cb, .05, H * .25, .03, H * .05, H * .2, k * H * .12, 0, 0, -.2);
  if (!o.noEyes) for (const k of [-1, 1]) part(head, P_ICO(), o.eye || EYE, .028, .028, .028, H * .4, H * .07, k * H * .12, 0, 0, 0, { glow: true });
  const legs = [];
  for (const [x, z] of [[L * .3, Wd * .32], [L * .3, -Wd * .32], [-L * .3, Wd * .32], [-L * .3, -Wd * .32]]) { const p = pivot(body, x, lh + H * .05, z); part(p, P_CYL(5), o.leg || o.head || cb, H * .07, lh + H * .05, H * .07, 0, -(lh + H * .05)); legs.push(p); }
  if (o.tail) { const t = pivot(body, -L * .5, lh + H * .25, 0); part(t, P_CYL(4), o.tail, .03, L * .35, .03, 0, 0, 0, 0, 0, Math.PI / 2 + .5); }
  return { g, body, head, legs, kind: 'quad', h: lh + H * .6 };
}
function bug(o) {
  const g = new THREE.Group(), body = pivot(g, 0, 0, 0), L = o.len || .5, H = o.h || .18, n = o.legs || 6, cb = o.body || PAL.flesh, legs = [];
  part(body, P_SPH(8), cb, L * .5, H * .5, L * .3, 0, H * .9);
  if (o.bands) for (let i = -2; i <= 1; i++) part(body, P_TORUS(), PAL.bone, L * .22, L * .22, .05, i * L * .14, H * .95, 0, 0, Math.PI / 2);
  const head = pivot(body, L * .48, H * .9, 0); part(head, P_SPH(7), o.head || '#cfc6b0', H * .55, H * .5, H * .5, H * .25, 0);
  for (const k of [-1, 1]) part(head, P_ICO(), EYE, .025, .025, .025, H * .55, H * .15, k * H * .22, 0, 0, 0, { glow: true });
  if (o.jaws) for (const k of [-1, 1]) part(head, P_CONE(3), PAL.bone, .02, H * .8, .02, H * .7, -H * .1, k * H * .2, 0, 0, -Math.PI / 2 + k * .3);
  for (let i = 0; i < n / 2; i++) for (const k of [-1, 1]) {
    const x = L * (.3 - i * (.6 / Math.max(1, n / 2 - 1))), p = pivot(body, x, H * .9, k * L * .2), reach = o.reach || L * .55;
    rodMesh(p, 0, 0, 0, 0, H * .5, k * reach * .55, .018, o.leg || '#5a1420'); rodMesh(p, 0, H * .5, k * reach * .55, 0, -H * .9, k * reach, .014, o.leg || '#5a1420'); legs.push(p);
  }
  if (o.frog) for (const k of [-1, 1]) { const p = pivot(body, -L * .3, H * .9, k * L * .25); part(p, P_BOXC(), cb, L * .45, .07, .09, -L * .1, -H * .4, 0, 0, 0, .5); legs.push(p); }
  return { g, body, head, legs, kind: 'bug', h: H * 1.6 };
}
function worm(o) {
  const g = new THREE.Group(), segs = [], n = o.n || 6, r = o.r || .15;
  for (let i = 0; i < n; i++) { const s = new THREE.Group(); g.add(s); part(s, P_SPH(7), i % 2 ? (o.c2 || PAL.fleshD) : (o.c1 || PAL.flesh), r * (1 - i * .07), r * (1 - i * .07) * .85, r * (1 - i * .07)); if (i === 0) { for (const k of [-1, 1]) part(s, P_ICO(), EYE, .022, .022, .022, r * .7, r * .3, k * r * .4, 0, 0, 0, { glow: true }); if (o.mouth) part(s, P_TORUS(), '#2a0a10', r * .5, r * .5, r * .3, r * .9, 0, 0, 0, Math.PI / 2); } segs.push(s); }
  return { g, segs, kind: 'worm', r, h: r * 2 };
}
function blob(o) {
  const g = new THREE.Group(), body = pivot(g, 0, 0, 0), R = o.r || .45, balls = [];
  for (const [x, y, z, s, c] of o.parts || [[-.3, .5, -.25, .6, PAL.fleshD], [.35, .45, -.15, .55, PAL.flesh], [0, .65, .3, .65, PAL.flesh], [-.35, .3, .35, .45, PAL.fleshD], [.4, .35, .38, .4, PAL.fleshH], [.05, 1.0, -.1, .45, PAL.flesh]]) balls.push(part(body, P_SPH(7), c, R * s, R * s * .9, R * s, x * R * 1.4, y * R * 1.2, z * R * 1.4));
  if (o.faces) for (const [x, y, z] of [[.3, .7, -.3], [.55, .55, .3], [.25, 1.15, .05]]) { part(body, P_SPH(6), '#b8aa98', R * .17, R * .2, R * .14, x * R * 1.4 + R * .2, y * R * 1.2, z * R * 1.4); part(body, P_ICO(), '#1a0a10', R * .04, R * .04, R * .04, x * R * 1.4 + R * .34, y * R * 1.2 + R * .04, z * R * 1.4); }
  if (o.sac) part(body, P_SPH(8), '#96a03c', R * .7, R * .6, R * .6, -R * .3, R * 1.3, 0, 0, 0, 0, { emissive: 0x2a3008 });
  if (o.mouth) { part(body, P_CYL(10), PAL.flesh, R * .45, R * 2.4, R * .45, 0, 0, 0, 0, 0, 0); part(body, P_TORUS(), '#2a0a10', R * .35, R * .35, R * .3, R * .2, R * 2.3, 0, 0, 0, Math.PI / 2 - .6); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; part(body, P_CONE(3), PAL.bone, .025, .1, .025, R * .3 + Math.cos(a) * R * .1, R * 2.35, Math.sin(a) * R * .35, 0, 0, -.6); } }
  for (const k of [-1, 1]) if (!o.mouth) part(body, P_ICO(), EYE, .03, .03, .03, R * .9, R * .8, k * R * .25, 0, 0, 0, { glow: true });
  return { g, body, balls, kind: 'blob', h: R * 2 };
}
function bird(o) {
  const g = new THREE.Group(), body = pivot(g, 0, 0, 0), s = o.s || 1, c = o.c || '#2a2a30';
  part(body, P_SPH(7), c, .16 * s, .12 * s, .11 * s, 0, .22 * s);
  const head = pivot(body, .14 * s, .32 * s, 0); part(head, P_SPH(6), o.head || c, .08 * s, .08 * s, .07 * s); part(head, P_CONE(4), o.beak || '#c8a446', .025 * s, .09 * s, .025 * s, .1 * s, -.01 * s, 0, 0, 0, -Math.PI / 2);
  for (const k of [-1, 1]) part(head, P_ICO(), o.eye || '#1a1418', .015 * s, .015 * s, .015 * s, .05 * s, .02 * s, k * .045 * s, 0, 0, 0, o.eyeGlow ? { glow: true } : null);
  if (o.comb) part(head, P_BOXC(), '#c83a3a', .06 * s, .05 * s, .02 * s, .01 * s, .09 * s);
  const wings = [-1, 1].map(k => { const p = pivot(body, 0, .26 * s, k * .1 * s); part(p, P_BOXC(), o.wing || c, .18 * s, .02 * s, .16 * s, -.03 * s, 0, k * .08 * s); return p; });
  const legs = [-1, 1].map(k => { const p = pivot(body, 0, .12 * s, k * .05 * s); part(p, P_CYL(4), '#c8a446', .012 * s, .12 * s, .012 * s, 0, -.12 * s); return p; });
  part(body, P_BOXC(), o.tail || c, .12 * s, .04 * s, .1 * s, -.17 * s, .26 * s, 0, 0, 0, .4);
  return { g, body, head, wings, legs, kind: 'bird', h: .4 * s };
}
function brute(o) { const a = humanoid(Object.assign({ skin: PAL.flesh, shirt: PAL.fleshD, pants: PAL.fleshD, armSkin: PAL.fleshH, hair: PAL.fleshD, eyes: EYE, eyesGlow: true, style: 'raspado', thin: 1.6, arm: 1.6, hunch: .35 }, o)); for (let i = 0; i < 5; i++) part(a.torso, P_CONE(3), PAL.bone, .04, .25, .04, -.08, .5 * (o.scale || 1), (i - 2) * .1 * (o.scale || 1), 0, 0, -.4); if (o.crystal) part(a.torso, P_ICO(), '#aef4ff', .08, .08, .08, .1, .25, 0, 0, 0, 0, { glow: true }); return a; }
function arms(o) { // Mil-Braços: um tronco de carne com braços em volta
  const g = new THREE.Group(), body = pivot(g, 0, 0, 0), R = o.r || 1; part(body, P_SPH(10), PAL.flesh, R * .7, R * .9, R * .7, 0, R * .9); part(body, P_SPH(8), PAL.fleshD, R * .5, R * .5, R * .5, R * .1, R * 1.6);
  for (const [y, z] of [[1.75, .15], [1.75, -.15]]) part(body, P_ICO(), EYE, .07, .07, .07, R * .55, R * y, R * z, 0, 0, 0, { glow: true });
  const armsA = []; for (let i = 0; i < 14; i++) { const a = i / 14 * 6.28, p = pivot(body, Math.cos(a) * R * .55, R * (.7 + (i % 3) * .3), Math.sin(a) * R * .55); p.rotation.y = -a; part(p, P_CYL(4), i % 2 ? PAL.fleshH : PAL.flesh, .05, R * 1.3, .05, 0, 0, 0, 0, 0, -Math.PI / 2 + .4); armsA.push(p); }
  return { g, body, legs: [], armsA, kind: 'boss', h: R * 2 };
}
function mother(o) { // a Grande Mãe: um monte de carne com uma boca enorme e tentáculos
  const g = new THREE.Group(), body = pivot(g, 0, 0, 0), R = o.r || 1.6; part(body, P_SPH(12), PAL.flesh, R, R * .7, R * .9, 0, R * .4); part(body, P_SPH(10), PAL.fleshD, R * .7, R * .5, R * .6, -R * .3, R * .9);
  part(body, P_TORUS(), '#200608', R * .45, R * .45, R * .35, R * .85, R * .6, 0, 0, Math.PI / 2); part(body, P_SPH(8), '#100204', R * .38, R * .38, R * .2, R * .9, R * .6, 0);
  for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28; part(body, P_CONE(3), PAL.bone, .06, .35, .06, R * .9 + Math.cos(a) * R * .05, R * .6 + Math.sin(a) * R * .4, Math.cos(a) * R * .4, 0, 0, -Math.PI / 2); }
  for (let i = 0; i < 6; i++) part(body, P_ICO(), EYE, .1, .1, .1, R * .6, R * (1 + (i % 2) * .25), (i - 2.5) * R * .25, 0, 0, 0, { glow: true });
  const armsA = []; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28, p = pivot(body, Math.cos(a) * R * .8, R * .3, Math.sin(a) * R * .7); p.rotation.y = -a; part(p, P_CYL(5), PAL.fleshH, .12, R * 1.6, .12, 0, 0, 0, 0, 0, -Math.PI / 2 + .25); armsA.push(p); }
  return { g, body, legs: [], armsA, kind: 'boss', h: R * 1.6 };
}
// qual corpo cada criatura tem (o tamanho vem do raio do 2D)
const CREA = {
  larva: e => worm({ n: 4, r: U(e.r) * .9, mouth: true }), verme: e => worm({ n: 9, r: U(e.r) * 1.1, mouth: true }), escavador: e => worm({ n: 5, r: U(e.r) * 1.15, c1: '#7a2a30', c2: '#4a1a22', mouth: true }),
  rastejante: e => bug({ len: U(e.r) * 2.6, h: U(e.r) * .9, legs: 6, bands: true, jaws: true }), saltador: e => bug({ len: U(e.r) * 2.4, h: U(e.r), legs: 2, frog: true, body: '#9a9c90', head: '#b8aa98' }),
  tecelao: e => bug({ len: U(e.r) * 2.2, h: U(e.r) * .9, legs: 8, reach: U(e.r) * 2.6, body: '#4a3a44', leg: '#2a2026', jaws: true }),
  cuspidor: e => blob({ r: U(e.r) * 1.1, sac: true, parts: [[0, .45, 0, .8, PAL.flesh], [.2, .3, .3, .45, PAL.fleshD], [.2, .3, -.3, .45, PAL.fleshD]] }), aglomerado: e => blob({ r: U(e.r) * 1.0, faces: true }),
  gritador: e => blob({ r: U(e.r) * .8, mouth: true, parts: [[0, .3, 0, .9, PAL.flesh], [.3, .2, .3, .5, PAL.fleshD], [-.3, .2, -.3, .5, PAL.fleshD]] }), rasteira: e => blob({ r: U(e.r) * .7, parts: Array.from({ length: 10 }, (_, i) => [Math.cos(i * 2.4) * (.3 + (i % 3) * .3), .06, Math.sin(i * 2.4) * (.3 + (i % 3) * .3), .5 + (i % 2) * .2, i % 2 ? PAL.flesh : PAL.fleshD]) }),
  hospedeiro: e => humanoid({ skin: '#8a8c84', hair: '#2a2428', shirt: ['#4a4a44', '#5a4a44', '#3e4a52', '#4a5240'][(e.uid || 0) % 4], pants: '#2a2a2e', eyes: '#e8d8c8', eyesGlow: true, growth: true, arm: 1.1 }),
  selvagem: e => humanoid({ skin: '#8a6a4a', shirt: '#6a5a3a', pants: '#4a3a2a', mask: PAL.bone, spear: true, armor: '#5a4a32' }), xama: e => humanoid({ skin: '#7a5a3a', shirt: '#4a3a5a', pants: '#3a2a2a', mask: PAL.bone, feathers: true, scale: 1.1 }),
  imitador: e => humanoid({ skin: '#cfc8bc', shirt: '#cfc8bc', pants: '#bcb4a8', faceless: true, style: 'raspado', thin: .8, arm: 1.7, leg: 1.4, scale: 1.25 }),
  colhedor: e => humanoid({ skin: '#2a2428', shirt: '#1a1418', pants: '#1a1418', armSkin: '#d6ceb4', eyes: EYE, eyesGlow: true, style: 'raspado', thin: .8, arm: 2.0, leg: 1.6, scale: 1.7, hunch: .3 }),
  costurado: e => humanoid({ skin: '#a88878', shirt: '#6a5a5a', pants: '#3a3030', eyes: EYE, eyesGlow: true, thin: 1.5, scale: 1.4, growth: true }),
  pernalta: e => humanoid({ skin: '#8a7a70', shirt: '#5a4a44', pants: '#3a2a26', eyes: EYE, eyesGlow: true, leg: 2.6, thin: .8, scale: 1.1 }),
  uivador: e => quad({ len: U(e.r) * 2.6, h: U(e.r) * 1.6, body: '#d8dce4', head: '#c8ccd4', snout: '#a8acb4', teeth: true, ears: true, tail: '#c8ccd4' }),
  cao: e => quad({ len: U(e.r) * 2.6, h: U(e.r) * 1.5, body: PAL.flesh, head: PAL.fleshH, snout: PAL.fleshD, teeth: true, ears: true, tail: PAL.fleshD }), lebre: e => quad({ len: U(e.r) * 2.2, h: U(e.r) * 1.4, body: PAL.fleshH, ears: true }),
  corvo: e => bird({ s: 1.1, c: '#2a2228', eye: EYE, eyeGlow: true }), cervo_oco: e => quad({ len: U(e.r) * 2.4, h: U(e.r) * 2.4, legH: U(e.r) * 1.5, body: '#6a4a3a', head: '#7a5a4a', antlers: true, ribs: true, tail: '#6a4a3a' }),
  urso: e => quad({ len: U(e.r) * 2.4, h: U(e.r) * 1.9, body: '#4a3a32', head: '#5a4a3a', snout: '#3a2a22', open: true, teeth: true, ears: true }),
  bruto: e => brute({ scale: U(e.r) * 2.6 }), alfa: e => brute({ scale: U(e.r) * 2.4, crystal: true }), milbracos: e => arms({ r: U(e.r) * 1.6 }), mae: e => mother({ r: U(e.r) * 1.6 }),
};
const ANIM3 = {
  coelho: a => quad({ len: .32, h: .26, body: '#a89a8a', ears: true, eye: '#1a1418' }), cervo: a => quad({ len: .9, h: .8, legH: .55, body: '#8a6a4a', head: '#7a5a3a', antlers: true, tail: '#d8d0c0', eye: '#1a1418' }),
  galinha: a => bird({ s: .9, c: '#e8e0d0', head: '#e8e0d0', wing: '#d8d0c0', comb: true, beak: '#e0a83a', tail: '#d8d0c0' }), cachorro: a => quad({ len: .6, h: .45, body: '#8a6a4a', head: '#7a5a3a', snout: '#5a4a3a', ears: true, tail: '#8a6a4a', eye: '#1a1418' }),
  corvo: a => bird({ s: .9, c: '#1e1c22' }), urso: a => quad({ len: 1.2, h: .9, body: '#4a3a2e', head: '#5a4632', snout: '#3a2a22', ears: true, eye: '#1a1418' }),
};

// ---------------- gerente dos atores ----------------
function flashSet(a, on) { if (a.flashing === on) return; a.flashing = on; a.g.traverse(m => { if (!m.isMesh || (m.material && m.material.isMeshBasicMaterial)) return; if (on) { m.userData.m = m.material; m.material = FLASH; } else if (m.userData.m) m.material = m.userData.m; }); }
function textSprite(text, col = '#efe6d6') {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const x = cv.getContext('2d'); x.font = '800 34px Barlow, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 7; x.strokeStyle = 'rgba(8,6,10,.85)'; x.strokeText(text, 128, 32); x.fillStyle = col; x.fillText(text, 128, 32);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: true, transparent: true })); s.scale.set(1.1, .275, 1); return s;
}
const NPCLOOK = { tome: { skin: '#c8a288', hair: '#c8c8c8', shirt: '#3a5a8a', pants: '#3a3a44', hat: '#2a3a5a' }, dito: { skin: '#a87858', hair: '#a8a8a8', shirt: '#5a6a3a', pants: '#4a3a2a', hat: '#c8b490' }, nilo: { skin: '#86583a', hair: '#1e1a1a', shirt: '#4a5a3a', pants: '#3a4230', style: 'raspado' }, ramires: { skin: '#e8c4a8', hair: '#8a8a8a', shirt: '#7a5a3a', pants: '#4a4034' } };
export class Atores {
  constructor(scene) {
    this.scene = scene; this.map = new Map(); this.itemGeo = new Map(); this.items = new Map(); this.projs = []; this.flames = new Map(); this.t = 0;
    // partículas
    this.PN = 900; const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(this.PN * 3), 3)); pg.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(this.PN * 3), 3));
    this.parts = new THREE.Points(pg, new THREE.PointsMaterial({ size: .09, vertexColors: true, transparent: true, opacity: .9, depthWrite: false })); this.parts.frustumCulled = false; scene.add(this.parts);
    // sangue no chão
    this.DN = 300; this.decals = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 9).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x4a0c16, transparent: true, opacity: .75, depthWrite: false }), this.DN); this.decals.count = 0; this.decals.frustumCulled = false; scene.add(this.decals); this.decSig = '';
    // chuva
    const rg = new THREE.BufferGeometry(), RN = 900; this.RN = RN; rg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(RN * 6), 3)); this.rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xb4c8eb, transparent: true, opacity: .45 })); this.rain.frustumCulled = false; this.rain.visible = false; scene.add(this.rain); this.drops = Array.from({ length: RN }, () => [Math.random() * 40 - 20, Math.random() * 14, Math.random() * 40 - 20, .7 + Math.random() * .6]);
    // luzes do mundo (as N mais perto de você acendem)
    this.lights = []; this.colorCache = new Map();
  }
  setLights(n) { while (this.lights.length > n) { const l = this.lights.pop(); this.scene.remove(l); } while (this.lights.length < n) { const l = new THREE.PointLight(0xffa060, 0, 12, 1.6); l.castShadow = false; this.scene.add(l); this.lights.push(l); } }
  col(c) { let v = this.colorCache.get(c); if (!v) { const m = /rgba?\(([^)]+)\)/.exec(c); const cc = new THREE.Color(); if (m) { const p = m[1].split(',').map(Number); cc.setRGB(p[0] / 255, p[1] / 255, p[2] / 255); } else cc.set(c); v = cc; this.colorCache.set(c, v); } return v; }

  // um ator por criatura/animal/pessoa; some quando o objeto some
  get(key, make) { let a = this.map.get(key); if (!a) { a = make(); a.key = key; this.scene.add(a.g); a.g.traverse(m => { if (m.isMesh) m.castShadow = m.castShadow !== false; }); this.map.set(key, a); } a.seen = this.frame; return a; }
  update(dt, cam, q, darkK) {
    this.frame = (this.frame || 0) + 1; this.t += dt; const X0 = P.x / TILE, Z0 = P.y / TILE, R = q.actors;
    const far = (x, y) => Math.abs(x / TILE - X0) > R || Math.abs(y / TILE - Z0) > R;
    // criaturas
    for (const e of G.enemies) {
      if (e.dead || far(e.x, e.y)) continue; const mk = CREA[e.type] || (() => quad({ len: U(e.r) * 2.4, h: U(e.r) * 1.5 }));
      const a = this.get(e, () => mk(e)); this.pose(a, e, dt, true);
    }
    for (const e of G.animals) { if (e.dead || far(e.x, e.y)) continue; const mk = ANIM3[e.type] || (() => quad({ len: .6, h: .45, body: '#8a6a4a' })); const a = this.get(e, () => mk(e)); this.pose(a, e, dt, false); }
    // pessoas do vale (NPCs) e amigos do multijogador
    if (W.npcs) for (const k in W.npcs) { const o = W.npcs[k]; if (!o || o.dead || far(o.x, o.y)) continue; const a = this.get(o, () => { const h = humanoid(Object.assign({ shirt: '#5a5a54' }, NPCLOOK[o.npc] || { skin: '#c8a288', shirt: ['#6a4a3a', '#3a5a6a', '#5a6a3a'][(o.id || 0) % 3] })); const s = textSprite(typeof NPC_NAME !== 'undefined' && NPC_NAME[o.npc] ? NPC_NAME[o.npc] : ''); s.position.y = 1.45; h.g.add(s); return h; }); const d = Math.hypot(P.x - o.x, P.y - o.y); const ang = d < 160 ? Math.atan2(P.y - o.y, P.x - o.x) : (o.ang || 0); this.place(a, o.x, o.y, ang); animBiped(a, 0, false, this.t + (o.id || 0)); }
    if (typeof MP !== 'undefined' && MP.role && G.state !== 'title') for (const id in MP.peers) { const p = MP.peers[id]; if (far(p.x, p.y)) continue; const a = this.get(p, () => { const lk = p.look || {}; const h = humanoid({ skin: lk.skin, hair: lk.hair, shirt: lk.shirt || '#5a3a34', pants: lk.pants, style: lk.style }); const s = textSprite(p.name || 'Amigo', '#ffd23e'); s.position.y = 1.5; h.g.add(s); return h; }); const mv = Math.hypot(p.tx - p.x, p.ty - p.y) > 2; this.place(a, p.x, p.y, p.ang || 0); animBiped(a, (p.walk || 0) * 1.2, mv, this.t); a.g.rotation.x = p.down ? 0 : 0; if (p.down) { a.body.rotation.z = Math.PI / 2; a.body.position.y = .15; } else a.body.rotation.z = 0; }
    // caminhonete
    if (G.car && !far(G.car.x, G.car.y)) { const c = G.car, a = this.get(c, () => truck()); this.place(a, c.x, c.y, c.ang); a.armor.visible = !!(typeof v3 === 'function' && v3().armored); for (const w of a.wheels) w.rotation.z -= (c.spd || 0) / TILE * dt / .3; a.g.visible = true; }
    // sumir com quem não existe mais ou ficou longe
    for (const [k, a] of this.map) if (a.seen !== this.frame) { this.scene.remove(a.g); this.map.delete(k); }
    this.updateItems(dt, far); this.updateProjs(dt); this.updateParticles(); this.updateDecals(); this.updateFx(dt, far, darkK); this.updateRain(dt, cam);
  }
  place(a, x, y, ang) { const X = x / TILE, Z = y / TILE; a.g.position.set(X, groundY(X, Z), Z); a.g.rotation.y = -ang; }
  pose(a, e, dt, enemy) {
    this.place(a, e.x, e.y, e.ang || 0); const st = e.state || '', ph = (e.anim || 0) * 9;
    const mv = st === 'chase' || st === 'flee' || st === 'charge' || (e.flee > 0) || st === 'leap' || st === 'roam' || st === 'wander' || (e.vx || e.vy);
    flashSet(a, e.flash > 0);
    let sink = 0; if (st === 'burrow') sink = -a.h * 1.1; else if (st === 'surface') sink = -a.h * .9; else if (st === 'emerge') sink = -a.h * clamp((e.t || 0) / .8, 0, 1); else if (st === 'leave') sink = -a.h * (1 - clamp((e.t || 0) / .9, 0, 1));
    let lift = 0; if (st === 'leap') lift = Math.sin(clamp(1 - (e.t || 0) / .6, 0, 1) * Math.PI) * .8;
    if (a.kind === 'bird' && (e.def && e.def.fly || e.type === 'corvo')) lift = .9 + Math.sin(this.t * 2 + (e.uid || 0)) * .15;
    // nadando: só a metade de cima aparece
    const wy = groundY(e.x / TILE, e.y / TILE); if (wy < WATER_Y - .1 && a.kind !== 'bird') lift += WATER_Y - wy - a.h * .45;
    a.g.position.y += sink + lift;
    const wind = st === 'wind' || st === 'windc' || st === 'windl';
    if (a.kind === 'biped') { animBiped(a, ph, mv, this.t); if (wind) { a.arms[0].rotation.z = a.arms[1].rotation.z = 2.4; } else if (enemy && e.def && (e.def.mimic || e.def.reaper)) { a.arms[0].rotation.z = a.arms[1].rotation.z = .25 + Math.sin(this.t * 1.5) * .1; } a.torso.rotation.z = -(a.hunch || 0) + (wind ? .3 : 0); }
    else if (a.kind === 'quad') { const sw = mv ? Math.sin(ph) * .6 : 0; a.legs[0].rotation.z = a.legs[3].rotation.z = sw; a.legs[1].rotation.z = a.legs[2].rotation.z = -sw; a.body.rotation.z = wind ? .25 : 0; a.head.rotation.z = wind ? .3 : Math.sin(this.t * 1.3) * .05; }
    else if (a.kind === 'bug') { a.legs.forEach((p, i) => { p.rotation.y = (mv ? Math.sin(ph + i * 1.3) * .35 : 0); }); a.body.position.y = mv ? Math.abs(Math.sin(ph * 2)) * .02 : 0; if (wind) a.body.rotation.z = .3; else a.body.rotation.z = 0; }
    else if (a.kind === 'worm') { // segmentos atrás da cabeça, ondulando (o verme usa o rastro do 2D)
      const tr = e.trail; a.segs.forEach((s, i) => { if (tr && tr.length && i > 0) { const p = tr[Math.min(i - 1, tr.length - 1)]; const lx = (p[0] - e.x) / TILE, lz = (p[1] - e.y) / TILE, ca = Math.cos(e.ang), sa = Math.sin(e.ang); s.position.set(lx * ca + lz * sa, a.r * .8, -(-lx * sa + lz * ca)); } else s.position.set(-i * a.r * 1.4, a.r * .8 + Math.abs(Math.sin(ph + i)) * a.r * .2, Math.sin(ph * .7 + i * .9) * a.r * .5 * (i ? 1 : 0)); });
    }
    else if (a.kind === 'blob') { const b = 1 + Math.sin(this.t * 4 + (e.uid || 0)) * .05; a.body.scale.set(b, 2 - b, b); }
    else if (a.kind === 'bird') { const f = (lift > .5 ? Math.sin(this.t * 22) : 0) * .8; a.wings[0].rotation.x = f; a.wings[1].rotation.x = -f; a.body.rotation.z = lift > .5 ? 0 : (mv ? Math.sin(ph * 2) * .15 : Math.sin(this.t * 3) * .1); }
    else if (a.kind === 'boss') { a.armsA.forEach((p, i) => { p.rotation.z = Math.sin(this.t * 2 + i) * .4; }); a.body.scale.setScalar(1 + Math.sin(this.t * 1.5) * .02); }
  }

  // itens no chão: o modelo do item (ou a plaquinha com o ícone), girando devagar
  itemMesh(id) {
    let g = this.itemGeo.get(id);
    if (g === undefined) { const gb = new GB(); g = itemModel(gb, id) ? { lit: gb.geometry(), glow: gb.glow && gb.glow.geometry() } : null; this.itemGeo.set(id, g); }
    const grp = new THREE.Group();
    if (g && g.lit) { const m = new THREE.Mesh(g.lit, materials().lit); m.castShadow = true; grp.add(m); if (g.glow) grp.add(new THREE.Mesh(g.glow, materials().glow)); grp.scale.setScalar(1.6); }
    else { const tex = new THREE.CanvasTexture(IC(id)); tex.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex })); s.scale.set(.42, .42, 1); s.position.y = .25; grp.add(s); }
    const ring = new THREE.Mesh(new THREE.RingGeometry(.2, .25, 16).rotateX(-Math.PI / 2), mat('#d9b36c', { glow: true, opacity: .5 })); ring.position.y = .02; grp.add(ring); grp.userData.ring = ring;
    return grp;
  }
  updateItems(dt, far) {
    const seen = new Set();
    for (const it of G.items) { if (it.dead || far(it.x, it.y)) continue; seen.add(it); let m = this.items.get(it); if (!m) { m = this.itemMesh(it.id); this.scene.add(m); this.items.set(it, m); } const X = it.x / TILE, Z = it.y / TILE; m.position.set(X, groundY(X, Z) + .05 + Math.sin(this.t * 3 + X) * .03, Z); m.rotation.y += dt * .8; m.userData.ring.rotation.y = -m.rotation.y; }
    for (const [k, m] of this.items) if (!seen.has(k)) { this.scene.remove(m); this.items.delete(k); }
  }
  updateProjs(dt) {
    let n = 0;
    for (const p of G.projs) {
      let m = this.projs[n]; if (!m || m.userData.kind !== (p.kind + (p.item || ''))) { if (m) this.scene.remove(m); m = this.projMesh(p); this.projs[n] = m; this.scene.add(m); }
      const X = p.x / TILE, Z = p.y / TILE; let y = groundY(X, Z) + .9; if (p.kind === 'lob') { const k = 1 - p.life / p.max; y += Math.sin(k * Math.PI) * 1.2; m.rotation.z += dt * 12; } else m.rotation.set(0, -(p.ang || Math.atan2(p.vy, p.vx)), 0);
      m.position.set(X, y, Z); m.visible = true; n++;
    }
    for (let i = n; i < this.projs.length; i++) this.projs[i].visible = false;
  }
  projMesh(p) {
    const g = new THREE.Group(); g.userData.kind = p.kind + (p.item || '');
    if (p.kind === 'bullet') part(g, P_BOXC(), '#fff0b0', .5, .02, .02, -.25, 0, 0, 0, 0, 0, { glow: true });
    else if (p.kind === 'acid') part(g, P_SPH(6), '#a8c040', .08, .08, .08, 0, 0, 0, 0, 0, 0, { glow: true });
    else if (p.kind === 'stone') part(g, P_ICO(), '#8c898e', .05, .05, .05);
    else if (p.kind === 'lob') { const gb = new GB(); if (itemModel(gb, p.item)) { const m = new THREE.Mesh(gb.geometry(), materials().lit); m.scale.setScalar(1.5); g.add(m); } else part(g, P_ICO(), '#6a6670', .08, .08, .08); }
    else { const L = p.kind === 'spear' ? 1.0 : .5; part(g, P_CYL(4), p.bolt ? '#565a64' : '#6e5238', .012, L, .012, -L, 0, 0, 0, 0, -Math.PI / 2); part(g, P_OCT(), '#8a8e96', .04, .03, .02); }
    return g;
  }
  updateParticles() {
    const pos = this.parts.geometry.attributes.position, col = this.parts.geometry.attributes.color; let n = 0;
    for (const p of G.parts) { if (n >= this.PN) break; const X = p.x / TILE, Z = p.y / TILE, k = clamp(p.life / p.max, 0, 1); pos.setXYZ(n, X, groundY(X, Z) + .25 + (1 - k) * .5 + (p.s || 3) * .02, Z); const c = this.col(p.c || '#fff'); col.setXYZ(n, c.r, c.g, c.b); n++; }
    this.parts.geometry.setDrawRange(0, n); pos.needsUpdate = true; col.needsUpdate = true;
  }
  updateDecals() {
    const D = G.decals, sig = D.length + ':' + (D.length ? D[D.length - 1].x : 0); if (sig === this.decSig) return; this.decSig = sig;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(); let n = 0;
    for (let i = Math.max(0, D.length - this.DN); i < D.length; i++) { const d = D[i], X = d.x / TILE, Z = d.y / TILE, r = U(d.r || 8) * 1.1; q.setFromAxisAngle(v.set(0, 1, 0), d.a || 0); m.compose(v.set(X, groundY(X, Z) + .015 + n * .0001, Z), q, s.set(r, 1, r * .65)); this.decals.setMatrixAt(n++, m); }
    this.decals.count = n; this.decals.instanceMatrix.needsUpdate = true;
  }
  // fogo, sinalizadores, bombas, ondas de choque e as luzes que eles fazem
  updateFx(dt, far, darkK) {
    const live = new Set(), src = [];
    const flame = (key, x, y, s, col) => { let f = this.flames.get(key); if (!f) { f = new THREE.Group(); part(f, P_CONE(5), col || '#ff8a30', .16, .5, .16, 0, 0, 0, 0, 0, 0, { glow: true }); part(f, P_CONE(5), '#ffe080', .08, .32, .08, 0, 0, 0, 0, 0, 0, { glow: true }); this.scene.add(f); this.flames.set(key, f); } live.add(key); const X = x / TILE, Z = y / TILE; f.position.set(X, groundY(X, Z) + (s.y || 0), Z); const k = 1 + Math.sin(this.t * 17 + X * 3) * .12 + Math.sin(this.t * 7.3) * .08; f.scale.set(s.s * k, s.s * (2 - k), s.s * k); };
    // fogueiras, lampiões e fornalhas perto de você
    const X0 = P.x / TILE, Z0 = P.y / TILE;
    if (this.frame % 15 === 1 || !this.lightObjs) { this.lightObjs = []; queryObjs(P.x, P.y, 46 * TILE, o => { if (o.dead) return; if (o.type === 'fogueira' || o.type === 'lampiao' || o.type === 'fornalha' || o.type === 'poste' || (o.type === 'fissure' && !o.sealed) || o.type === 'bigfissure' || (o.type === 'crystal')) this.lightObjs.push(o); }); }
    for (const o of this.lightObjs) {
      const d = Math.hypot(o.x / TILE - X0, o.y / TILE - Z0);
      if (o.type === 'fogueira') { if (d < 40) flame(o, o.x, o.y, { s: 1, y: .05 }); src.push([o.x, o.y, .5, 14, 0xff9a40, 2.2, 1]); }
      else if (o.type === 'lampiao') src.push([o.x, o.y, 1.6, 11, 0xffc070, 1.6, .3]);
      else if (o.type === 'fornalha') src.push([o.x, o.y, .5, 7, 0xff7a30, 1.2, .5]);
      else if (o.type === 'poste') { if (G.flags.energia) src.push([o.x, o.y, 3.1, 10, 0xfff0c0, 1.2, 0]); }
      else if (o.type === 'fissure' || o.type === 'bigfissure') src.push([o.x, o.y, .3, o.type === 'bigfissure' ? 22 : 9, 0xe02040, o.type === 'bigfissure' ? 3 : 1.5, .2]);
      else if (o.type === 'crystal') src.push([o.x, o.y, .4, 3, 0xb070e0, .6, 0]);
    }
    let fi = 0; for (const f of G.fires) { if (far(f.x, f.y)) continue; if (f.acid) { flame('fa' + fi, f.x, f.y, { s: U(f.r) * 1.2 }, '#a8c040'); } else { flame('ff' + fi, f.x, f.y, { s: U(f.r) * 1.6 }); src.push([f.x, f.y, .5, 10, 0xff7a30, 2, 1]); } fi++; }
    let fl = 0; for (const f of G.flares) { flame('fl' + fl++, f.x, f.y, { s: .5, y: .1 }, '#ff5040'); src.push([f.x, f.y, .4, 16 * Math.min(1, f.t / 4), 0xff4040, 2.5, 1]); }
    let bi = 0; for (const b of G.bombs) { flame('bb' + bi++, b.x, b.y, { s: .25, y: .2 }, Math.sin(this.t * 14) > 0 ? '#ff2020' : '#401010'); }
    for (const [k, f] of this.flames) if (!live.has(k)) { this.scene.remove(f); this.flames.delete(k); }
    // acende as luzes mais perto (de dia quase não fazem diferença)
    src.sort((a, b) => Math.hypot(a[0] / TILE - X0, a[1] / TILE - Z0) - Math.hypot(b[0] / TILE - X0, b[1] / TILE - Z0));
    const vis = .25 + .75 * darkK;
    this.lights.forEach((l, i) => { const s = src[i]; if (!s) { l.intensity = 0; l.visible = false; return; } l.visible = true; const X = s[0] / TILE, Z = s[1] / TILE; l.position.set(X, groundY(X, Z) + s[2], Z); l.color.setHex(s[4]); l.distance = s[3]; l.intensity = s[5] * vis * (1 + (s[6] ? (Math.sin(this.t * 13 + i) * .08 + Math.sin(this.t * 5.7 + i * 2) * .06) * s[6] : 0)); });
  }
  updateRain(dt, cam) {
    const V2 = G.v2, on = !!(V2 && V2.weather === 'chuva' && V2.wk > .05 && G.state === 'play'); this.rain.visible = on; if (!on) return;
    const k = V2.wk, pos = this.rain.geometry.attributes.position, cx = cam.position.x, cy = cam.position.y, cz = cam.position.z, n = Math.floor(this.RN * k);
    for (let i = 0; i < this.RN; i++) { const d = this.drops[i]; d[1] -= dt * 16 * d[3]; if (d[1] < -1) { d[1] = 12 + Math.random() * 3; d[0] = Math.random() * 40 - 20; d[2] = Math.random() * 40 - 20; } const x = cx + d[0], y = cy - 2 + d[1], z = cz + d[2]; if (i < n) { pos.setXYZ(i * 2, x, y, z); pos.setXYZ(i * 2 + 1, x - .05, y - .45 * d[3], z); } else { pos.setXYZ(i * 2, 0, -99, 0); pos.setXYZ(i * 2 + 1, 0, -99, 0); } }
    pos.needsUpdate = true;
  }
}

// ---------------- a caminhonete ----------------
function truck() {
  const g = new THREE.Group(), body = pivot(g, 0, 0, 0), c = '#7a3a30';
  part(body, P_BOXC(), c, 1.55, .38, .82, 0, .52); part(body, P_BOXC(), c, .62, .42, .78, .1, .92); part(body, P_BOXC(), '#2a3440', .6, .32, .8, .12, .95); part(body, P_BOXC(), '#5a2a22', .7, .25, .8, -.48, .75);
  part(body, P_BOXC(), '#e8e0c0', .04, .08, .16, .78, .55, .26, 0, 0, 0, { glow: true }); part(body, P_BOXC(), '#e8e0c0', .04, .08, .16, .78, .55, -.26, 0, 0, 0, { glow: true });
  const wheels = []; for (const [x, z] of [[.5, .42], [.5, -.42], [-.5, .42], [-.5, -.42]]) { const w = pivot(body, x, .2, z); part(w, P_CYL(10), '#18161a', .2, .14, .2, 0, -.07, 0, Math.PI / 2); wheels.push(w); }
  const armor = new THREE.Group(); body.add(armor); part(armor, P_BOXC(), '#4a5240', 1.6, .2, .86, 0, .75); part(armor, P_BOXC(), '#3a4232', .3, .25, .3, -.4, 1.1); part(armor, P_CYL(5), '#2a2a2e', .03, .5, .03, -.15, 1.2, 0, 0, 0, -Math.PI / 2);
  return { g, body, wheels, armor, kind: 'car', h: 1.2 };
}
