// ============================================================================
// SERRA SANGRENTA 3D · MODELOS
// Tudo é feito de peças simples (caixas, cilindros, cones, pedras facetadas) com
// cor por vértice e juntado num só bloco de geometria. Assim um pedaço inteiro do
// mapa (chão, árvores, pedras, móveis) vira 2 ou 3 chamadas de desenho: leve até
// em PC fraco, e com o visual low-poly que combina com o traço do 2D.
// Unidade: 1 = 1 tile do 2D (uns 1,6 m). Y para cima. (x, y) do 2D viram (x, z).
// ============================================================================
import * as THREE from '../vendor/three.module.min.js';

export const U = px => px / TILE; // pixels do 2D -> unidades 3D
const C = new THREE.Color();
const colorOf = c => (typeof c === 'number' ? C.setHex(c) : C.set(c || '#888'));

// ---------------- peças base (sem índice, normais por face = facetado) ----------------
function prep(g) { g = g.index ? g.toNonIndexed() : g; g.computeVertexNormals(); g.deleteAttribute('uv'); return g; }
const PROTO = {};
function proto(key, make) { return PROTO[key] || (PROTO[key] = prep(make())); }
export const P_BOX = () => proto('box', () => new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0));
export const P_BOXC = () => proto('boxc', () => new THREE.BoxGeometry(1, 1, 1));
export const P_CYL = (n = 7) => proto('cyl' + n, () => new THREE.CylinderGeometry(1, 1, 1, n).translate(0, .5, 0));
// cilindro afinando para cima (troncos, cabos): topo = k * base
export const P_CYLT = (n, k) => proto('cylt' + n + '_' + k.toFixed(2), () => new THREE.CylinderGeometry(k, 1, 1, n).translate(0, .5, 0));
export const P_CONE = (n = 7) => proto('cone' + n, () => new THREE.ConeGeometry(1, 1, n).translate(0, .5, 0));
export const P_ICO = (d = 0) => proto('ico' + d, () => new THREE.IcosahedronGeometry(1, d));
export const P_DOD = () => proto('dod', () => new THREE.DodecahedronGeometry(1, 0));
export const P_OCT = () => proto('oct', () => new THREE.OctahedronGeometry(1, 0));
export const P_SPH = (n = 8) => proto('sph' + n, () => new THREE.SphereGeometry(1, n, Math.max(4, n * .6 | 0)));
export const P_TORUS = () => proto('torus', () => new THREE.TorusGeometry(1, .28, 5, 10));
// pedras: icosaedro amassado (6 variações prontas)
const ROCKS = [];
export function P_ROCK(i) {
  i = Math.abs(i | 0) % 6; if (ROCKS[i]) return ROCKS[i];
  const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, rnd = mulberry32(900 + i);
  const seen = new Map();
  for (let k = 0; k < p.count; k++) { const key = p.getX(k).toFixed(3) + ',' + p.getY(k).toFixed(3) + ',' + p.getZ(k).toFixed(3); let f = seen.get(key); if (f === undefined) { f = .72 + rnd() * .5; seen.set(key, f); } p.setXYZ(k, p.getX(k) * f, p.getY(k) * f * .78, p.getZ(k) * f); }
  return (ROCKS[i] = prep(g));
}

// ---------------- construtor de geometria juntada ----------------
// gb.add(peça, cor, matriz local) acumula; gb.push/pop empilham transformações.
const UP = new THREE.Vector3(0, 1, 0), M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), NM = new THREE.Matrix3(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3();
export class GB {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.stack = [new THREE.Matrix4()]; this.glow = null; this.jit = 0; }
  get top() { return this.stack[this.stack.length - 1]; }
  push(x = 0, y = 0, z = 0, ry = 0, s = 1, rx = 0, rz = 0) { const m = new THREE.Matrix4().compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(s, s, s)); this.stack.push(this.top.clone().multiply(m)); return this; }
  pushM(m) { this.stack.push(this.top.clone().multiply(m)); return this; }
  pop() { this.stack.pop(); return this; }
  // peça genérica: geometria protótipo + cor + posição, escala (sx,sy,sz) e rotação (rx,ry,rz)
  add(g, col, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0, glow = false) {
    const tgt = glow ? (this.glow || (this.glow = new GB())) : this;
    M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz)); M2.multiplyMatrices(this.top, M); NM.getNormalMatrix(M2);
    const p = g.attributes.position.array, n = g.attributes.normal.array; colorOf(col);
    let r = C.r, gg = C.g, b = C.b; if (this.jit) { const j = 1 + (Math.random() - .5) * this.jit; r *= j; gg *= j; b *= j; }
    const e = M2.elements, ne = NM.elements;
    for (let i = 0; i < p.length; i += 3) {
      const X = p[i], Y = p[i + 1], Z = p[i + 2];
      tgt.pos.push(e[0] * X + e[4] * Y + e[8] * Z + e[12], e[1] * X + e[5] * Y + e[9] * Z + e[13], e[2] * X + e[6] * Y + e[10] * Z + e[14]);
      const a = n[i], bb = n[i + 1], c = n[i + 2]; let nx = ne[0] * a + ne[3] * bb + ne[6] * c, ny = ne[1] * a + ne[4] * bb + ne[7] * c, nz = ne[2] * a + ne[5] * bb + ne[8] * c; const l = Math.hypot(nx, ny, nz) || 1;
      tgt.nor.push(nx / l, ny / l, nz / l); tgt.col.push(r, gg, b);
    }
    return this;
  }
  box(w, h, d, col, x, y, z, rx, ry, rz, glow) { return this.add(P_BOX(), col, x, y, z, w, h, d, rx, ry, rz, glow); }
  boxc(w, h, d, col, x, y, z, rx, ry, rz, glow) { return this.add(P_BOXC(), col, x, y, z, w, h, d, rx, ry, rz, glow); }
  cyl(r, h, col, x, y, z, n, rx, ry, rz, r2, glow) { const g = r2 === undefined || r2 === null ? P_CYL(n || 7) : P_CYLT(n || 7, Math.round(r2 / r * 20) / 20); return this.add(g, col, x, y, z, r, h, r, rx, ry, rz, glow); }
  cone(r, h, col, x, y, z, n, rx, ry, rz, glow) { return this.add(P_CONE(n || 7), col, x, y, z, r, h, r, rx, ry, rz, glow); }
  ball(r, col, x, y, z, sy, glow, d) { return this.add(P_ICO(d || 0), col, x, y, z, r, r * (sy || 1), r, 0, 0, 0, glow); }
  sph(r, col, x, y, z, sy, glow) { return this.add(P_SPH(8), col, x, y, z, r, r * (sy || 1), r, 0, 0, 0, glow); }
  rock(i, r, col, x, y, z, ry, sy) { return this.add(P_ROCK(i), col, x, y, z, r, r * (sy || 1), r, 0, ry || 0, 0); }
  // barra entre dois pontos (galhos, pernas, varas)
  rod(x1, y1, z1, x2, y2, z2, r, col, n, glow) {
    const dx = x2 - x1, dy = y2 - y1, dz = z2 - z1, L = Math.hypot(dx, dy, dz) || 1e-4;
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x1, y1, z1), new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(dx / L, dy / L, dz / L)), new THREE.Vector3(r, L, r));
    this.stack.push(this.top.clone().multiply(m)); this.add(P_CYL(n || 5), col, 0, 0, 0, 1, 1, 1, 0, 0, 0, glow); this.stack.pop(); return this;
  }
  get count() { return this.pos.length / 3; }
  geometry() {
    if (!this.pos.length) return null; const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere(); return g;
  }
}

// ---------------- paleta ----------------
export const PAL = { bark: '#5e4834', bark2: '#523e2c', leaf: '#2e5a40', leaf2: '#3c6e4a', leaf3: '#4e8258', pine: '#24503a', pine2: '#2e6046', dead: '#4a3a34', rock: '#6c6a70', rock2: '#8c8a90', wood: '#7a5a3a', wood2: '#5a3e28', metal: '#6a6e76', metal2: '#9aa0a8', rust: '#8a4a2a', flesh: '#8a2c36', fleshD: '#4a141e', fleshH: '#b85a62', bone: '#d6ceb4', boneD: '#8a8068', cloth: '#5a5a54', snow: '#e8eef4' };
const hashS = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };

// ============================================================================
// OBJETOS DO MAPA (W.objs). Cada um desenha em coordenadas locais (base no chão).
// ============================================================================
export const OBJ3 = {};
const rnd01 = (o, k) => hash2(Math.floor(o.x), Math.floor(o.y), k || 1);

function leafy(gb, s, c1, c2, c3, fruit) {
  // tronco alto com raízes aparentes e galhos; a copa fica lá em cima, em camadas, com um miolo escuro
  gb.cyl(.15, 2.7, PAL.bark, 0, 0, 0, 7, 0, 0, 0, .1);
  for (let i = 0; i < 4; i++) { const a = i * 1.57 + .4; gb.rod(0, .32, 0, Math.cos(a) * .38, -.02, Math.sin(a) * .38, .055, PAL.bark2); }
  gb.rod(0, 1.9, 0, .55, 2.65, .15, .06, PAL.bark2); gb.rod(0, 2.2, 0, -.5, 2.95, -.2, .05, PAL.bark2); gb.rod(0, 2.45, 0, .1, 3.1, .55, .045, PAL.bark2); gb.rod(.3, 2.4, .1, .75, 2.75, .45, .03, PAL.bark2);
  gb.ball(1.0, c2, 0, 3.35, 0, .82); // miolo escuro
  const B = [[0, 3.6, 0, 1.0, 0], [.75, 3.15, .25, .74, 1], [-.72, 3.2, -.3, .78, 2], [.2, 3.05, .78, .7, 0], [-.3, 3.1, .7, .62, 2], [.45, 3.0, -.72, .66, 1],
    [-.3, 4.05, .15, .7, 0], [.4, 3.85, -.35, .62, 2], [-.6, 3.65, .55, .56, 1], [.62, 3.7, .5, .55, 0], [0, 2.85, -.2, .62, 1], [.05, 4.35, -.05, .48, 2]];
  B.forEach(([x, y, z, r, c]) => gb.ball(r, c === 0 ? c1 : c === 1 ? c2 : c3, x, y, z, .84, undefined, r >= .74 ? 1 : 0)); // as maiores mais redondas
  if (fruit) for (let i = 0; i < 9; i++) { const a = i * 2.4, r = .85 + (i % 3) * .12; gb.ball(.08, '#a8302a', Math.cos(a) * r, 2.85 + (i % 4) * .25, Math.sin(a) * r); }
}
function pine(gb, snow) {
  // camadas desencontradas (uma clara, outra escura, giradas) dão volume de agulhas
  gb.cyl(.13, 2.9, PAL.bark2, 0, 0, 0, 6, 0, 0, 0, .08);
  for (let i = 0; i < 3; i++) { const a = i * 2.1 + .3; gb.rod(0, .25, 0, Math.cos(a) * .3, -.02, Math.sin(a) * .3, .045, PAL.bark2); }
  [[1.0, 2.25, 1.45], [.9, 2.85, 1.4], [.76, 3.45, 1.3], [.6, 4.0, 1.15], [.43, 4.5, .95], [.25, 4.95, .8]].forEach(([r, y, h], i) => {
    gb.cone(r, h, i % 2 ? PAL.pine2 : PAL.pine, 0, y, 0, 8);
    gb.push(0, y - .08, 0, .39 + i * .7, 1); gb.cone(r * .9, h * .8, i % 2 ? PAL.pine : PAL.pine2, 0, 0, 0, 7); gb.pop();
    if (snow) gb.cone(r * .55, h * .35, PAL.snow, 0, y + h * .62, 0, 8);
  });
}
function deadTree(gb) {
  gb.cyl(.14, 3.7, PAL.dead, 0, 0, 0, 6, 0, 0, 0, .06);
  gb.rod(0, 2.1, 0, -.8, 3.1, .2, .06, PAL.dead); gb.rod(0, 2.6, 0, .7, 3.6, -.3, .05, PAL.dead); gb.rod(-.35, 2.7, .1, -.85, 3.4, .55, .035, PAL.dead); gb.rod(0, 3.3, 0, .25, 4.3, .2, .04, PAL.dead); gb.rod(0, 1.6, 0, .45, 2.1, .4, .04, PAL.dead);
}
OBJ3.tree = (gb, o) => {
  const s = (o.s || 1) * 1.15, k = o.k || 0, snow = tileAt(Math.floor(o.x / TILE), Math.floor(o.y / TILE)) === T.SNOW;
  if (o.dead) { gb.cyl(.16, .25, PAL.bark, 0, 0, 0, 6); gb.cyl(.13, .02, '#c8a878', 0, .25, 0, 6); return; }
  gb.push(0, 0, 0, rnd01(o) * 6.28, s);
  if (gb.far) { // longe: tronco + copa única
    if (k === 1 || snow) { gb.cyl(.13, 2.9, PAL.bark2, 0, 0, 0, 4); gb.cone(.95, 3.6, snow ? '#c8d4dc' : PAL.pine, 0, 2.25, 0, 6); }
    else if (k === 3) { gb.cyl(.13, 3.7, PAL.dead, 0, 0, 0, 4, 0, 0, 0, .06); }
    else { gb.cyl(.14, 2.7, PAL.bark, 0, 0, 0, 4); gb.ball(1.25, k === 2 ? '#4a5a32' : PAL.leaf, 0, 3.4, 0, .9); }
  } else if (k === 1 || snow) pine(gb, snow); else if (k === 3) deadTree(gb); else leafy(gb, s, k === 2 ? '#4a5a32' : PAL.leaf, k === 2 ? '#3a4a2a' : PAL.leaf2, k === 2 ? '#5c6e3a' : PAL.leaf3, k === 2);
  gb.pop();
};
const rockish = (base, spots) => (gb, o) => {
  const r = U(o.r) * 1.35 * (o.s || 1), i = (o.id || 0) % 6;
  gb.rock(i, r, base, 0, r * .45, 0, rnd01(o) * 6, .85); gb.rock(i + 1, r * .55, PAL.rock2, r * .45, r * .3, r * .2, 1.3, .8);
  if (spots) for (let k = 0; k < 6; k++) { const a = k * 1.9 + i, rr = r * .8; gb.ball(r * .14, spots[k % 2], Math.cos(a) * rr * .8, r * (.35 + (k % 3) * .18), Math.sin(a) * rr * .8); }
};
OBJ3.rock = (gb, o) => { if (o.dead) return; rockish(PAL.rock)(gb, o); };
OBJ3.iron = (gb, o) => { if (o.dead) return; rockish(PAL.rock, ['#a8623a', '#d89a6a'])(gb, o); };
OBJ3.coal = (gb, o) => { if (o.dead) return; rockish('#5a585e', ['#1e1e24', '#34343c'])(gb, o); };
const shards = (c1, c2, glow) => (gb, o) => { if (o.dead) return; const r = U(o.r) * 1.2; gb.rock(2, r * .7, '#5a5458', 0, .05, 0, 0, .5); for (const [x, z, h, a] of [[-.12, 0, .55, -.3], [0, .05, .8, 0], [.14, -.04, .6, .35], [.05, .15, .45, .2]]) gb.add(P_OCT(), glow ? c2 : c1, x * r * 3, h * r, z * r * 3, r * .3, h * r * 1.1, r * .3, a, 0, a * .5, !!glow); };
OBJ3.sulfur = shards('#a8922e', '#d8c85c');
OBJ3.crystal = shards('#6e3684', '#b890d0', true);
OBJ3.bush = (gb, o) => { const B = [[-.25, .3, 0, .32], [.25, .3, .05, .3], [0, .45, -.1, .36], [0, .3, .25, .28]]; B.forEach(([x, y, z, r], i) => gb.ball(r, i === 2 ? '#467050' : i ? '#33583e' : '#284a34', x, y, z, .8)); if (!o.dead) for (let i = 0; i < 9; i++) { const a = i * 2.2; gb.ball(.05, '#3a3a8a', Math.cos(a) * .38, .3 + (i % 3) * .12, Math.sin(a) * .38); } };
OBJ3.grass = gb => { for (let i = -2; i <= 2; i++) gb.add(P_CONE(3), i % 2 ? '#5a7a44' : '#486a3c', i * .07, 0, (i % 2) * .05, .04, .32 + (2 - Math.abs(i)) * .06, .04, i * .18, 0, i * .12); };
OBJ3.stick = gb => { gb.rod(-.22, .04, .05, .22, .04, -.06, .025, '#86683f'); gb.rod(-.12, .06, -.12, .18, .05, .14, .022, '#6e5238'); };
OBJ3.stone = (gb, o) => gb.rock((o.id || 0) % 6, .13, '#77747a', 0, .06, 0, rnd01(o) * 6, .8);
OBJ3.flint = (gb, o) => { gb.add(P_OCT(), '#383c48', 0, .07, 0, .13, .08, .1, 0, rnd01(o) * 6, 0); gb.add(P_OCT(), '#687084', .02, .1, .01, .06, .04, .05); };
OBJ3.herb = gb => { gb.rod(0, 0, 0, 0, .3, 0, .015, '#3a6a34'); for (let i = 0; i < 4; i++) { const a = i * 1.6; gb.add(P_SPH(5), '#487838', Math.cos(a) * .09, .14 + i * .04, Math.sin(a) * .09, .09, .025, .05, 0, -a, .4); } gb.ball(.05, '#c8c0d0', 0, .33, 0); };
OBJ3.mushroom = gb => { gb.cyl(.03, .12, '#e0d8c8', 0, 0, 0, 5); gb.add(P_SPH(7), '#b83a34', 0, .13, 0, .1, .06, .1); gb.cyl(.025, .08, '#e0d8c8', .1, 0, .05, 5); gb.add(P_SPH(7), '#a8442e', .1, .08, .05, .06, .04, .06); };
OBJ3.corn = (gb, o) => { if (o.dead) { gb.rod(0, 0, 0, .05, .3, 0, .02, '#8a7a3a'); return; } gb.rod(0, 0, 0, 0, 1.4, 0, .025, '#6a8a3a'); for (let i = 0; i < 5; i++) gb.add(P_BOX(), '#5a8a3a', 0, .4 + i * .2, 0, .5, .02, .06, 0, i * 1.3, .5); gb.add(P_SPH(5), '#e0c040', .06, 1.0, 0, .05, .14, .05); };
OBJ3.logpile = gb => { for (let r = 0; r < 3; r++) for (let i = 0; i < 3 - r; i++) gb.cyl(.13, 1.0, i % 2 ? '#6e5238' : '#86683f', -.15 + i * .26 + r * .13, .13 + r * .22, -.5, 7, Math.PI / 2, 0, 0); };
// recipientes de saque: tampa aberta depois de vasculhados
const lootBox = (col, w, h, d, lid) => (gb, o) => { const open = G.looted && G.looted[o.id]; gb.push(0, 0, 0, rnd01(o) * .6 - .3); gb.box(w, h, d, col, 0, 0, 0); gb.box(w * 1.02, .03, d * 1.02, '#2a2420', 0, h * .5, 0); if (lid) open ? gb.box(w, .05, d, col, 0, h + d * .45, -d * .5, -1.2) : gb.box(w * 1.04, .06, d * 1.04, col, 0, h, 0); gb.pop(); };
OBJ3.crate = lootBox('#86683f', .62, .5, .5, true);
OBJ3.cabinet = (gb, o) => { gb.push(0, 0, 0, rnd01(o) * 6.28); gb.box(.55, 1.05, .4, '#7a7e86', 0, 0, 0); gb.box(.5, .01, .02, '#3a3c42', 0, .5, .21); gb.box(.5, .01, .02, '#3a3c42', 0, .78, .21); gb.pop(); };
OBJ3.locker = (gb, o) => { gb.push(0, 0, 0, rnd01(o) * 6.28); gb.box(.45, 1.5, .4, '#4a5a4a', 0, 0, 0); for (let i = 0; i < 3; i++) gb.box(.3, .015, .02, '#2a302a', 0, 1.2 + i * .05, .21); gb.pop(); };
OBJ3.mala = gb => { gb.box(.5, .14, .34, '#5a3a2a', 0, 0, 0); gb.box(.12, .04, .02, '#2a2420', 0, .14, 0); };
OBJ3.car = (gb, o) => { const c = ['#7a3a30', '#3a5a7a', '#5a6a4a', '#8a8070', '#4a4a52'][(o.id || 0) % 5]; gb.push(0, 0, 0, -(o.rot || rnd01(o) * 6.28)); gb.box(2.2, .55, 1.05, c, 0, .22, 0); gb.box(1.1, .45, .95, c, -.15, .77, 0); gb.box(1.0, .38, .97, '#2a3440', -.15, .8, 0); for (const [x, z] of [[-.7, .5], [.7, .5], [-.7, -.5], [.7, -.5]]) gb.cyl(.2, .14, '#18161a', x, .2, z, 8, Math.PI / 2); gb.box(.05, .12, .9, '#c8c0a0', 1.1, .45, 0); gb.pop(); };
OBJ3.wagon = (gb, o) => { gb.push(0, 0, 0, -(o.rot || 0)); gb.box(3.2, 1.3, 1.2, '#6a4a3a', 0, .35, 0); gb.box(3.25, .1, 1.25, '#3a2a22', 0, 1.65, 0); for (const x of [-1.1, 1.1]) for (const z of [-.5, .5]) gb.cyl(.22, .12, '#2a2a2e', x, .22, z, 8, Math.PI / 2); gb.pop(); };
OBJ3.onibus = (gb, o) => { gb.push(0, 0, 0, -(o.rot || 0)); gb.box(4.6, 1.5, 1.5, '#c8a83a', 0, .3, 0); gb.box(4.62, .4, 1.52, '#2a3440', 0, 1.15, 0); gb.box(4.6, .1, 1.5, '#a88a2a', 0, 1.8, 0); for (const x of [-1.5, 1.5]) for (const z of [-.7, .7]) gb.cyl(.3, .14, '#18161a', x, .3, z, 8, Math.PI / 2); gb.pop(); };
OBJ3.caminhao = (gb, o) => { gb.push(0, 0, 0, -(o.rot || 0)); gb.box(3.4, 1.3, 1.4, '#b83030', -.4, .35, 0); gb.box(1.0, 1.2, 1.35, '#c84040', 1.6, .35, 0); gb.box(.4, .5, 1.3, '#2a3440', 1.85, .9, 0); for (let i = 0; i < 6; i++) gb.rod(-1.9 + i * .6, 1.7, -.6, -1.9 + i * .6, 1.7, .6, .03, '#b0b4c0'); for (const x of [-1.4, 1.5]) for (const z of [-.65, .65]) gb.cyl(.3, .16, '#18161a', x, .3, z, 8, Math.PI / 2); gb.pop(); };
OBJ3.pump = gb => { gb.box(.4, 1.0, .3, '#c83a3a', 0, 0, 0); gb.box(.3, .25, .05, '#e8e0d0', 0, .6, .16); gb.rod(.2, .7, 0, .35, .4, .1, .03, '#2a2a2e'); };
OBJ3.well = gb => { gb.cyl(.55, .55, '#77747a', 0, 0, 0, 10); gb.cyl(.45, .56, '#1a2430', 0, .01, 0, 10); gb.rod(-.5, 0, 0, -.5, 1.5, 0, .05, PAL.wood); gb.rod(.5, 0, 0, .5, 1.5, 0, .05, PAL.wood); gb.add(P_CONE(4), '#6a3a2a', 0, 1.45, 0, .85, .5, .6, 0, Math.PI / 4); gb.rod(-.5, 1.2, 0, .5, 1.2, 0, .03, PAL.wood2); };
OBJ3.tower = gb => { const H = 9; for (const [x, z] of [[-.6, -.6], [.6, -.6], [.6, .6], [-.6, .6]]) gb.rod(x, 0, z, x * .15, H, z * .15, .05, '#868a94'); for (let i = 1; i < 9; i++) { const y = i * H / 9, k = 1 - y / H * .85; gb.box(1.2 * k, .04, .04, '#a0a4ac', 0, y, .6 * k); gb.box(1.2 * k, .04, .04, '#a0a4ac', 0, y, -.6 * k); gb.box(.04, .04, 1.2 * k, '#a0a4ac', .6 * k, y, 0); gb.box(.04, .04, 1.2 * k, '#a0a4ac', -.6 * k, y, 0); } gb.ball(.15, '#c83a3a', 0, H + .1, 0, 1, true); };
OBJ3.tv = gb => { gb.box(.6, .45, .4, '#34363e', 0, .3, 0); gb.box(.45, .32, .02, '#3a5a5a', 0, .36, .2, 0, 0, 0, true); gb.box(.7, .3, .45, '#5a3e28', 0, 0, 0); };
OBJ3.gerador = gb => { gb.box(1.1, .8, .7, '#c8a83a', 0, 0, 0); gb.box(.6, .3, .02, '#2a2a2e', .1, .4, .36); gb.cyl(.08, .4, '#3a3a3e', -.4, .8, 0, 6); };
OBJ3.heli = (gb, o) => { gb.push(0, 0, 0, -(o.rot || .4)); gb.add(P_SPH(8), '#4a5a3a', 0, .9, 0, 1.6, .8, .8); gb.box(2.6, .3, .3, '#4a5a3a', -2.2, 1.0, 0); gb.box(.1, .7, .5, '#4a5a3a', -3.4, 1.2, 0); gb.add(P_SPH(8), '#2a3440', .9, 1.05, 0, .6, .45, .62); gb.rod(0, 1.7, 0, 0, 2.0, 0, .05, '#2a2a2e'); gb.box(5.2, .04, .18, '#2a2a2e', 0, 2.0, 0, 0, .5); gb.box(5.2, .04, .18, '#2a2a2e', 0, 2.0, 0, 0, -1.07); for (const z of [-.6, .6]) gb.box(2.2, .06, .06, '#2a2a2e', 0, .1, z); gb.pop(); };
OBJ3.asa = (gb, o) => { gb.push(0, 0, 0, -(o.rot || 0)); gb.box(4.5, .12, 1.2, '#c8ccd0', 0, .3, 0, 0, 0, .08); gb.box(.6, .14, 1.22, '#a83030', 1.9, .35, 0, 0, 0, .08); gb.pop(); };
OBJ3.aviao = (gb, o) => { gb.push(0, 0, 0, -(o.rot || 0)); gb.cyl(.9, 8, '#c8ccd0', -4, .9, 0, 10, 0, 0, Math.PI / 2); gb.box(8, .15, .1, '#a83030', 0, 1.3, .86); gb.box(2.2, 1.6, .1, '#c8ccd0', -3.6, 1.2, 0); gb.box(8.5, .1, 1.6, '#c8ccd0', .4, .5, 0, 0, 0, -.05); for (let i = 0; i < 10; i++) gb.box(.2, .18, .02, '#2a3440', -3 + i * .7, 1.35, .91); gb.pop(); };
OBJ3.muro = gb => { gb.box(1.0, 1.3, .35, '#8a8478', 0, 0, 0); gb.box(1.05, .1, .4, '#6a645a', 0, 1.3, 0); };
OBJ3.grave = (gb, o) => { gb.push(0, 0, 0, rnd01(o) * .4 - .2); gb.box(.4, .6, .1, '#8a8890', 0, 0, 0); gb.add(P_CYL(10), '#8a8890', 0, .6, 0, .2, .1, .05, Math.PI / 2); gb.box(.45, .03, .9, '#4a3a2a', 0, 0, .5); gb.pop(); };
OBJ3.poste = gb => { gb.cyl(.06, 3.2, '#5a5a60', 0, 0, 0, 6); gb.rod(0, 3.1, 0, .5, 3.2, 0, .03, '#5a5a60'); gb.box(.25, .08, .15, '#e8e0c0', .5, 3.1, 0, 0, 0, 0, true); };
OBJ3.pesquisa = gb => { gb.box(1.1, .75, .6, PAL.wood2, 0, 0, 0); for (let i = 0; i < 4; i++) gb.box(.22, .01, .3, '#e8e0d0', -.3 + i * .2, .76, (i % 2) * .08 - .04, 0, i * .3); gb.box(.15, .2, .15, '#3a5a8a', .4, .76, .1); };
OBJ3.barraca = gb => { gb.add(P_CONE(4), '#4a6a34', 0, 0, 0, 1.1, 1.3, 1.0, 0, Math.PI / 4); gb.add(P_CONE(4), '#1a2416', 0, 0, .25, .35, .7, .3, 0, Math.PI / 4); };
OBJ3.tanque = gb => { gb.cyl(1.0, 1.0, '#86868e', 0, 0, 0, 12); gb.cyl(.9, 1.01, '#3a5a66', 0, 0, 0, 12); };
OBJ3.estante = gb => { gb.box(.9, 1.6, .35, '#5a3a22', 0, 0, 0); const cols = ['#8a3a3a', '#3a5a76', '#c4a446', '#4a6a34', '#a0587a']; for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) gb.box(.1, .3 - (i % 3) * .03, .25, cols[(i + r) % 5], -.32 + i * .13, .15 + r * .5, .02); };
OBJ3.radio2 = gb => { gb.box(.9, .4, .5, '#5a4a3a', 0, 0, 0); gb.box(.6, .4, .4, '#34363e', 0, .4, 0); gb.rod(.25, .8, 0, .35, 1.5, 0, .015, '#141018'); gb.ball(.04, G.flags.radio2 ? '#6fe07a' : '#6a1c1c', .35, 1.52, 0, 1, true); };
OBJ3.oca = gb => { gb.cyl(1.6, .9, '#6a5a3a', 0, 0, 0, 10); gb.add(P_SPH(10), '#8a7a4a', 0, .9, 0, 1.65, 1.4, 1.65); gb.box(.5, .8, .2, '#1a140e', 0, 0, 1.58); };
OBJ3.efigie_s = gb => { gb.rod(0, 0, 0, 0, 2.2, 0, .06, PAL.bone); gb.rod(-.6, 1.7, 0, .6, 1.7, 0, .05, PAL.bone); gb.ball(.28, PAL.bone, 0, 2.25, 0, 1.1); gb.ball(.06, '#1a0a10', -.1, 2.3, .22); gb.ball(.06, '#1a0a10', .1, 2.3, .22); for (let i = 0; i < 5; i++) gb.rod(-.5 + i * .25, 1.7, 0, -.55 + i * .27, 1.2, .1, .02, '#8a2c36'); };
// fendas: cratera escura com brilho vermelho por dentro
OBJ3.fissure = (gb, o) => { const R = U(o.r) * 1.15, sealed = o.sealed; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28; gb.rock(i, R * .3, sealed ? '#6a6670' : '#3a2a30', Math.cos(a) * R, R * .06, Math.sin(a) * R * .7, a, .4); } gb.add(P_CYL(12), sealed ? '#4a4850' : '#100608', 0, -.02, 0, R * .95, .05, R * .65); if (!sealed) gb.add(P_CYL(12), '#c8304a', 0, .0, 0, R * .5, .04, R * .3, 0, 0, 0, true); };
OBJ3.bigfissure = (gb, o) => { const R = U(o.r) * 1.2, sealed = G.flags && G.flags.won; for (let i = 0; i < 22; i++) { const a = i / 22 * 6.28; gb.rock(i, R * .22, '#3a2a30', Math.cos(a) * R, 0, Math.sin(a) * R * .75, a, .6); } gb.add(P_CYL(16), '#080305', 0, -.02, 0, R, .05, R * .75); if (!sealed) gb.add(P_CYL(16), '#d02848', 0, 0, 0, R * .55, .04, R * .4, 0, 0, 0, true); };
// construções da base (itens de colocar)
OBJ3.fogueira = gb => { for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; gb.rock(i, .09, '#6a6670', Math.cos(a) * .32, .04, Math.sin(a) * .32, a); } for (let i = 0; i < 4; i++) { const a = i * 1.57 + .4; gb.rod(Math.cos(a) * .25, .02, Math.sin(a) * .25, 0, .28, 0, .04, '#5a3e28'); } };
OBJ3.cama = gb => { gb.box(.75, .18, 1.5, PAL.wood2, 0, 0, 0); gb.box(.7, .1, 1.45, '#8a7a6a', 0, .18, 0); gb.box(.55, .08, .3, '#d8d0c0', 0, .28, -.5); gb.box(.72, .06, .8, '#5a3a4a', 0, .27, .3); };
const stationBase = (gb, top) => { gb.box(1.1, .7, .65, PAL.wood2, 0, 0, 0); gb.box(1.15, .06, .7, top || PAL.wood, 0, .7, 0); for (const [x, z] of [[-.5, -.28], [.5, -.28], [-.5, .28], [.5, .28]]) gb.box(.07, .7, .07, '#3a2a1e', x, 0, z); };
OBJ3.bancada = gb => { stationBase(gb); gb.box(.3, .12, .15, '#77747a', -.25, .76, 0); gb.rod(.2, .78, -.1, .45, .8, .15, .02, PAL.wood); gb.box(.1, .06, .2, '#8a8e96', .3, .78, .1); };
OBJ3.fornalha = gb => { gb.box(1.0, 1.1, .9, '#6a6670', 0, 0, 0); gb.box(.4, .35, .02, '#1a0a08', 0, .25, .46); gb.box(.32, .2, .02, '#ff7a2a', 0, .27, .47, 0, 0, 0, true); gb.cyl(.15, .9, '#4a4850', .25, 1.1, -.2, 7); };
OBJ3.costura = gb => { stationBase(gb, '#8a6a4a'); gb.box(.4, .25, .2, '#2a2a30', 0, .76, 0); gb.cyl(.03, .25, '#c8c0a0', .15, .76, 0, 5); gb.box(.35, .02, .3, '#8a3a3a', -.35, .77, .05); };
OBJ3.quimica = gb => { stationBase(gb, '#7a7e86'); for (let i = 0; i < 4; i++) gb.cyl(.06, .2 + i * .04, ['#5a9a5a', '#c8a83a', '#5a7ab8', '#b85a62'][i], -.35 + i * .22, .76, 0, 6, 0, 0, 0, undefined, true); };
OBJ3.armeiro = gb => { stationBase(gb, '#5a5e66'); gb.box(.6, .06, .12, '#3a3a40', 0, .78, 0); gb.box(.15, .15, .1, '#3a3a40', -.3, .76, .15); gb.box(.6, .6, .05, '#4a4a50', 0, .7, -.33); };
OBJ3.bau = gb => { gb.box(.7, .4, .45, '#6a4630', 0, 0, 0); gb.box(.72, .12, .47, '#7a5638', 0, .4, 0); gb.box(.73, .04, .04, '#c4a446', 0, .3, .23); gb.box(.08, .1, .02, '#c4a446', 0, .38, .24); };
OBJ3.lampiao = gb => { gb.rod(0, 0, 0, 0, 1.5, 0, .03, '#3a3a40'); gb.box(.16, .22, .16, '#3a3a40', 0, 1.5, 0); gb.box(.12, .16, .12, '#ffd080', 0, 1.53, 0, 0, 0, 0, true); };
OBJ3.coletor = gb => { gb.cyl(.3, .7, '#4a6a8a', 0, 0, 0, 10); gb.cone(.45, .35, '#6a8aaa', 0, .7, 0, 10, Math.PI); gb.cyl(.27, .02, '#3a7ab8', 0, .55, 0, 10, 0, 0, 0, undefined, true); };
OBJ3.espinhos = gb => { for (let i = 0; i < 9; i++) { const x = (i % 3 - 1) * .3, z = ((i / 3 | 0) - 1) * .3; gb.cone(.05, .45, '#8a8070', x, 0, z, 4, (i % 2 - .5) * .4, 0, (i % 3 - 1) * .3); } gb.box(1.0, .04, .2, PAL.wood2, 0, .05, 0); };
OBJ3.armadilha_urso = gb => { gb.cyl(.3, .03, '#5a5a60', 0, 0, 0, 10); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28; gb.cone(.03, .12, '#8a8a92', Math.cos(a) * .27, .03, Math.sin(a) * .27, 4); } };
OBJ3.barricada = gb => { for (let i = 0; i < 3; i++) gb.rod(-.6, .2 + i * .3, -.2 + i * .1, .6, .3 + i * .28, .15 - i * .08, .07, i % 2 ? '#6e5238' : '#86683f'); gb.box(1.3, .1, .5, '#5a3e28', 0, 0, 0); };
OBJ3.torreta = gb => { gb.cyl(.35, .4, '#4a5240', 0, 0, 0, 8); gb.box(.4, .3, .4, '#3a4a34', 0, .4, 0); gb.rod(.1, .55, 0, .75, .55, 0, .04, '#2a2a2e'); gb.box(.15, .15, .3, '#c4a446', -.15, .55, 0); };
OBJ3.ninho = gb => { for (let i = 0; i < 9; i++) { const a = -1.4 + i * .35; gb.sph(.22, '#a8987a', Math.cos(a) * .7, .15, Math.sin(a) * .7, .7); } gb.box(.2, .5, .2, '#3a3a40', 0, 0, 0); gb.rod(0, .55, 0, .8, .6, 0, .05, '#2a2a2e'); gb.box(.3, .25, .35, '#3a4a34', 0, .45, 0); };
OBJ3.horta = (gb, o) => { gb.box(1.0, .2, .65, '#4a3020', 0, 0, 0); gb.box(.92, .02, .58, '#3a2a1a', 0, .2, 0); for (let i = 0; i < 8; i++) { const x = -.35 + (i % 4) * .23, z = i < 4 ? -.13 : .13; gb.cone(.06, .25, '#5a9a3a', x, .2, z, 4); } };
// móveis dentro dos prédios (o.k diz qual)
const FURN = {
  cama_m: gb => OBJ3.cama(gb), beliche: gb => { OBJ3.cama(gb); gb.push(0, .85, 0); OBJ3.cama(gb); gb.pop(); for (const [x, z] of [[-.35, -.7], [.35, -.7], [-.35, .7], [.35, .7]]) gb.box(.06, 1.3, .06, '#4a4a50', x, 0, z); },
  mesa: gb => { gb.box(.9, .05, .6, PAL.wood, 0, .65, 0); for (const [x, z] of [[-.4, -.25], [.4, -.25], [-.4, .25], [.4, .25]]) gb.box(.05, .65, .05, PAL.wood2, x, 0, z); },
  mesa_escr: gb => { FURN.mesa(gb); gb.box(.3, .02, .22, '#e8e0d0', -.2, .7, 0); gb.box(.12, .1, .12, '#3a5a8a', .25, .7, 0); },
  carteira: gb => { gb.box(.5, .04, .35, '#c8a870', 0, .6, 0); gb.box(.04, .6, .3, '#5a5a60', 0, 0, 0); },
  tapete: gb => gb.box(1.2, .02, .8, '#7a3a3a', 0, 0, 0), fogao: gb => { gb.box(.6, .8, .55, '#e0dcd4', 0, 0, 0); for (const [x, z] of [[-.15, -.12], [.15, -.12], [-.15, .12], [.15, .12]]) gb.cyl(.08, .02, '#2a2a2e', x, .8, z, 8); },
  sofa: gb => { gb.box(1.3, .4, .6, '#5a4a6a', 0, 0, 0); gb.box(1.3, .4, .15, '#4a3a5a', 0, .4, -.22); gb.box(.15, .25, .6, '#4a3a5a', -.6, .4, 0); gb.box(.15, .25, .6, '#4a3a5a', .6, .4, 0); },
  geladeira: gb => { gb.box(.6, 1.6, .55, '#e8e8e4', 0, 0, 0); gb.box(.04, .3, .03, '#9aa0a8', .2, 1.1, .29); }, vaso: gb => { gb.cyl(.15, .3, '#a8583a', 0, 0, 0, 8); gb.ball(.25, '#4a7a3a', 0, .45, 0); },
  feno: gb => gb.box(.8, .45, .5, '#c8a85a', 0, 0, 0), barril: gb => { gb.cyl(.28, .8, '#5a6a7a', 0, 0, 0, 10); gb.cyl(.29, .04, '#3a3a40', 0, .2, 0, 10); gb.cyl(.29, .04, '#3a3a40', 0, .6, 0, 10); },
  caixotes: gb => { gb.box(.55, .45, .5, '#86683f', 0, 0, 0); gb.box(.45, .4, .45, '#7a5a3a', .1, .45, .05, 0, .3); }, pneus: gb => { for (let i = 0; i < 3; i++) gb.add(P_TORUS(), '#1e1c20', 0, .1 + i * .18, 0, .3, .3, .3, Math.PI / 2); },
  gondola: gb => { gb.box(1.4, 1.3, .5, '#c8c4b8', 0, 0, 0); const cols = ['#c83a3a', '#e0c040', '#3a7ab8', '#4a8a3a']; for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) gb.box(.15, .22, .15, cols[(i + r) % 4], -.55 + i * .22, .2 + r * .4, .2); },
  caixa_reg: gb => { gb.box(.9, .85, .5, '#8a8e96', 0, 0, 0); gb.box(.3, .2, .25, '#2a2a30', .2, .85, 0); }, bancada_ferr: gb => OBJ3.bancada(gb),
  prateleira: gb => OBJ3.estante(gb), computador: gb => { FURN.mesa(gb); gb.box(.4, .3, .05, '#1a1a20', 0, .7, -.1); gb.box(.36, .25, .02, '#3a7a8a', 0, .72, -.07, 0, 0, 0, true); },
  arquivo: gb => OBJ3.cabinet(gb, { x: 0, y: 0 }), cela: gb => { for (let i = 0; i < 7; i++) gb.rod(-.9 + i * .3, 0, 0, -.9 + i * .3, 2.1, 0, .025, '#5a5a62'); },
  maca: gb => { gb.box(.7, .08, 1.6, '#c8ccd0', 0, .7, 0); gb.box(.6, .06, 1.5, '#e8eef0', 0, .78, 0); for (const [x, z] of [[-.3, -.7], [.3, -.7], [-.3, .7], [.3, .7]]) gb.rod(x, 0, z, x, .7, z, .02, '#9aa0a8'); },
  banco_igreja: gb => { gb.box(1.6, .08, .4, PAL.wood2, 0, .45, 0); gb.box(1.6, .5, .06, PAL.wood2, 0, .45, -.2); gb.box(.06, .45, .38, PAL.wood2, -.75, 0, 0); gb.box(.06, .45, .38, PAL.wood2, .75, 0, 0); },
  altar: gb => { gb.box(1.3, .9, .6, '#d8d0c0', 0, 0, 0); gb.box(1.35, .04, .65, '#8a2a2a', 0, .9, 0); gb.box(.05, .5, .05, '#c4a446', 0, .92, 0); gb.box(.3, .05, .05, '#c4a446', 0, 1.25, 0); },
};
OBJ3.movel = (gb, o) => { const f = FURN[o.k]; gb.push(0, 0, 0, ((o.id || 0) % 4) * Math.PI / 2); if (f) f(gb, o); else gb.box(.6, .5, .5, '#6a5a4a', 0, 0, 0); gb.pop(); };
// qualquer tipo sem modelo próprio: caixa discreta do tamanho do objeto
export function genericObj(gb, o) { const r = U(o.r || 12), h = Math.min(1.4, .3 + r), c = '#' + (((hashS(o.type) * 0xffffff) | 0) & 0x7f7f7f).toString(16).padStart(6, '0'); gb.box(r * 1.4, h, r * 1.4, c, 0, 0, 0); }

// ============================================================================
// ITENS (mochila, criação, mão, chão). Modelos pelo formato do ícone do 2D.
// ============================================================================
export const ITEM3 = {};
const ic = id => { const it = ITEMS[id]; if (!it || !it.ic) return ['', '#888', '#666']; const p = it.ic.split('|'); return [p[0], p[1] || '#888', p[2] || p[1] || '#666']; };
const handle = (gb, L, col) => gb.cyl(.025, L, col || '#6e5238', 0, 0, 0, 6);
const S3 = {
  axe: (gb, a, b) => { handle(gb, .7, '#6e5238'); gb.box(.22, .14, .04, b, .07, .55, 0); gb.box(.05, .16, .045, a, .17, .54, 0); },
  pick: (gb, a, b) => { handle(gb, .7); gb.add(P_CONE(4), b, .0, .6, 0, .04, .4, .04, 0, 0, Math.PI / 2); gb.add(P_CONE(4), b, .0, .6, 0, .04, .4, .04, 0, 0, -Math.PI / 2); },
  sledge: (gb, a, b) => { handle(gb, .8); gb.box(.28, .14, .14, b, 0, .66, 0); },
  machete: (gb, a, b) => { gb.box(.05, .15, .035, '#2a2420', 0, 0, 0); gb.box(.08, .6, .012, b || '#c8ced8', .01, .15, 0); },
  knife: (gb, a, b) => { gb.box(.035, .12, .035, b || '#6e5238', 0, 0, 0); gb.box(.06, .015, .045, '#3a3238', 0, .12, 0); gb.boxc(.045, .19, .012, a || '#c8ced8', 0, .23, 0); gb.boxc(.022, .04, .012, a || '#c8ced8', .01, .34, 0, 0, 0, .5); },
  sickle: (gb, a, b) => { gb.box(.04, .18, .03, a, 0, 0, 0); gb.add(P_TORUS(), b || '#c8ced8', .12, .3, 0, .13, .13, .06, 0, 0, 0); },
  club: (gb, a, b) => { gb.cyl(.03, .7, a, 0, 0, 0, 6, 0, 0, 0, .06); }, bat: (gb, a) => gb.cyl(.025, .75, a, 0, 0, 0, 7, 0, 0, 0, .055),
  crowbar: (gb, a) => { gb.cyl(.018, .7, a, 0, 0, 0, 6); gb.rod(0, .7, 0, .08, .76, 0, .018, a); }, wrench: (gb, a) => { gb.box(.05, .4, .02, a, 0, 0, 0); gb.add(P_TORUS(), a, 0, .44, 0, .05, .05, .05); },
  fork: (gb, a, b) => { handle(gb, .8, a); for (const x of [-.04, 0, .04]) gb.cyl(.008, .18, b || '#9aa0a8', x, .8, 0, 4); },
  spear: (gb, a, b) => { handle(gb, 1.3, a); gb.add(P_OCT(), b || '#8a8e96', 0, 1.4, 0, .04, .12, .02); },
  rod: (gb, a) => { gb.cyl(.012, 1.2, a, 0, 0, 0, 5, 0, 0, 0, .02); gb.add(P_TORUS(), '#3a3a40', 0, .2, .04, .04, .04, .02, 0, Math.PI / 2); },
  torch: (gb, a, b) => { gb.cyl(.03, .45, '#5a3e28', 0, 0, 0, 6); gb.cyl(.045, .1, '#3a2a22', 0, .42, 0, 6); gb.ball(.07, '#ffb040', 0, .56, 0, 1.4, true); gb.ball(.045, '#fff0b0', 0, .55, 0, 1.3, true); },
  chainsaw: (gb, a, b) => { gb.box(.12, .18, .3, a, 0, 0, 0); gb.box(.05, .03, .5, b || '#9aa0a8', 0, .06, .35); },
  pistol: (gb, a, b) => { gb.box(.04, .07, .2, a, 0, .08, .02); gb.box(.035, .12, .05, a, 0, 0, -.05, -.25); }, revolver: (gb, a, b) => { S3.pistol(gb, a, b); gb.cyl(.035, .06, b || '#5a5a62', 0, .085, -.01, 6, Math.PI / 2); },
  smg: (gb, a, b) => { gb.box(.05, .08, .32, a, 0, .08, 0); gb.box(.035, .13, .05, a, 0, 0, -.04, -.2); gb.box(.03, .14, .04, b || '#3a3a40', 0, -.02, .06); },
  shotgun: (gb, a, b) => { gb.box(.05, .07, .55, a, 0, .08, .1); gb.box(.05, .1, .25, b || '#6e5238', 0, .03, -.25, -.15); }, rifle: (gb, a, b) => { S3.shotgun(gb, a, b); gb.cyl(.025, .12, '#2a2a2e', 0, .14, .05, 6, Math.PI / 2); },
  crossbow: (gb, a, b) => { gb.box(.04, .05, .45, a, 0, 0, 0); gb.box(.5, .03, .04, b || '#5a5a62', 0, .02, .18); }, bow: (gb, a, b) => { gb.add(P_TORUS(), a, 0, 0, 0, .45, .45, .25, 0, 0, Math.PI / 2); gb.rod(0, .45, 0, 0, -.45, 0, .004, '#e8e0d0'); },
  sling: (gb, a) => { gb.rod(0, 0, 0, .1, .3, 0, .01, a); gb.rod(0, 0, 0, -.1, .3, 0, .01, a); },
  arrow: (gb, a, b) => { gb.cyl(.008, .6, a, 0, 0, 0, 4); gb.add(P_OCT(), b || '#687084', 0, .62, 0, .015, .04, .01); gb.box(.04, .06, .003, '#c4c0b2', 0, .03, 0); },
  bullets: (gb, a, b) => { for (let i = 0; i < 5; i++) { gb.cyl(.015, .05, a || '#c4a446', -.06 + i * .03, 0, 0, 6); gb.cone(.015, .025, '#b07a3a', -.06 + i * .03, .05, 0, 6); } }, shells: (gb, a) => { for (let i = 0; i < 4; i++) gb.cyl(.025, .07, a || '#b83a34', -.05 + i * .035, 0, 0, 6); },
  flare: (gb, a) => { gb.cyl(.025, .2, a || '#c83a3a', 0, 0, 0, 6); gb.cyl(.027, .03, '#e8e0d0', 0, .2, 0, 6); },
  bottle: (gb, a, b) => { gb.cyl(.06, .2, a, 0, 0, 0, 8); gb.cyl(.025, .08, a, 0, .2, 0, 6); gb.cyl(.028, .02, b || '#3a3a40', 0, .28, 0, 6); },
  can: (gb, a, b) => { gb.cyl(.05, .13, a, 0, 0, 0, 10); gb.cyl(.051, .05, b || '#e8e0d0', 0, .04, 0, 10); }, tin: (gb, a, b) => { gb.cyl(.06, .08, a, 0, 0, 0, 10); gb.cyl(.061, .02, b || '#c8c0a0', 0, .04, 0, 10); },
  cup: (gb, a) => { gb.cyl(.045, .1, a, 0, 0, 0, 8, 0, 0, 0, .04); gb.add(P_TORUS(), a, .055, .05, 0, .03, .03, .03); }, bowl: (gb, a, b) => { gb.cyl(.09, .05, a, 0, 0, 0, 10, 0, 0, 0, .06); gb.cyl(.08, .01, b || '#8a6a3a', 0, .045, 0, 10); },
  jerry: (gb, a) => { gb.box(.25, .3, .12, a, 0, 0, 0); gb.box(.08, .05, .04, '#2a2a2e', .07, .3, 0); }, barrel: gb => FURN.barril(gb), chest: gb => OBJ3.bau(gb),
  meat: (gb, a, b) => { gb.add(P_SPH(7), a || '#b84a4a', 0, .05, 0, .14, .06, .1); gb.cyl(.015, .12, b || '#e8e0d0', .12, .05, 0, 5, 0, 0, Math.PI / 2); },
  fish: (gb, a, b) => { gb.add(P_SPH(7), a || '#6a8aa8', 0, .05, 0, .16, .05, .05); gb.add(P_CONE(3), b || '#4a6a88', -.18, .05, 0, .05, .08, .02, 0, 0, Math.PI / 2); },
  fruit: (gb, a, b) => { gb.ball(.06, a || '#c83a3a', 0, .06, 0, 1, false, 1); gb.rod(0, .11, 0, .01, .15, 0, .006, '#4a3a20'); }, berries: (gb, a) => { for (let i = 0; i < 6; i++) gb.ball(.025, a || '#3a3a8a', Math.cos(i) * .04, .03 + (i % 2) * .03, Math.sin(i) * .04); },
  corn: (gb, a, b) => { gb.add(P_SPH(6), a || '#e0c040', 0, .05, 0, .04, .12, .04, 0, 0, Math.PI / 2); gb.add(P_CONE(4), b || '#5a8a3a', -.12, .05, 0, .05, .14, .03, 0, 0, Math.PI / 2); },
  honey: (gb, a) => { gb.cyl(.05, .1, a || '#d8a030', 0, 0, 0, 8); gb.cyl(.052, .02, '#6e5238', 0, .1, 0, 8); }, jerky: (gb, a) => { gb.box(.14, .015, .05, a || '#6a3a2a', 0, 0, 0, 0, .3); gb.box(.12, .015, .04, a || '#6a3a2a', 0, .02, .03, 0, -.2); },
  mush: (gb, a, b) => OBJ3.mushroom(gb), bar: (gb, a, b) => { gb.box(.16, .025, .06, a || '#7a4a2a', 0, 0, 0); gb.box(.1, .027, .062, b || '#c8a446', -.02, 0, 0); },
  seed: (gb, a) => { for (let i = 0; i < 5; i++) gb.ball(.015, a || '#b8a070', Math.cos(i * 1.3) * .03, .01, Math.sin(i * 1.3) * .03); }, sprout: (gb, a) => { gb.rod(0, 0, 0, 0, .1, 0, .006, a || '#5a9a3a'); gb.add(P_SPH(5), a || '#5a9a3a', .03, .1, 0, .03, .008, .02); },
  leaf: (gb, a) => gb.add(P_SPH(6), a || '#4a7a3a', 0, .01, 0, .1, .01, .05),
  log: (gb, a, b) => { gb.cyl(.06, .4, a || '#86683f', 0, .06, 0, 7, 0, 0, Math.PI / 2); gb.cyl(.055, .41, b || '#c8a878', 0, .06, 0, 7, 0, 0, Math.PI / 2); },
  sticks: (gb, a) => OBJ3.stick(gb), rock: (gb, a) => gb.rock(1, .08, a || '#77747a', 0, .04, 0, 0, .8), flint: gb => OBJ3.flint(gb, { x: 0, y: 0 }),
  ore: (gb, a, b) => { gb.rock(3, .08, '#6c6a70', 0, .04, 0); gb.ball(.025, a || '#a8623a', .03, .07, .02); gb.ball(.02, a || '#a8623a', -.04, .05, .03); },
  ingot: (gb, a) => gb.add(P_CYL(4), a || '#8a8e96', 0, 0, 0, .1, .05, .05, 0, Math.PI / 4), crystal: (gb, a, b) => gb.add(P_OCT(), a || '#9a6ab8', 0, .08, 0, .04, .1, .04, 0, 0, 0, true),
  core: (gb, a, b) => { gb.ball(.06, a || '#c83a5a', 0, .06, 0, 1, true, 1); gb.add(P_TORUS(), b || '#5a5a62', 0, .06, 0, .07, .07, .07, Math.PI / 2); },
  bone: (gb, a) => { gb.cyl(.015, .2, a || '#d6ceb4', 0, .02, 0, 5, 0, 0, Math.PI / 2); for (const x of [-.1, .1]) gb.ball(.025, a || '#d6ceb4', x, .02, 0); },
  hide: (gb, a) => gb.add(P_BOX(), a || '#8a6a4a', 0, 0, 0, .3, .015, .22, 0, .2, 0), cloth: (gb, a, b) => { gb.box(.25, .02, .2, a || '#8a8478', 0, 0, 0); gb.box(.25, .02, .2, b || a || '#6a6458', .02, .02, .02, 0, .2); },
  rope: (gb, a) => gb.add(P_TORUS(), a || '#a8906a', 0, .04, 0, .08, .08, .1, Math.PI / 2), fiber: (gb, a) => { for (let i = 0; i < 5; i++) gb.rod(-.1, .01, -.04 + i * .02, .1, .01, -.03 + i * .02, .004, a || '#8a9a5a'); },
  feather: (gb, a) => { gb.add(P_SPH(5), a || '#c4c0b2', 0, .01, 0, .03, .008, .12); gb.rod(0, .01, -.13, 0, .01, .13, .003, '#8a8070'); }, wire: (gb, a) => gb.add(P_TORUS(), a || '#b87a3a', 0, .02, 0, .07, .07, .05, Math.PI / 2),
  parts: (gb, a, b) => { gb.add(P_TORUS(), a || '#8a8e96', -.04, .02, 0, .04, .04, .04, Math.PI / 2); gb.box(.06, .03, .06, b || '#6a6e76', .05, 0, 0); gb.cyl(.01, .08, '#5a5a62', 0, 0, .05, 5, Math.PI / 2); },
  gear: (gb, a) => { gb.cyl(.07, .03, a || '#8a8e96', 0, 0, 0, 12); for (let i = 0; i < 8; i++) { const r = i / 8 * 6.28; gb.box(.03, .03, .03, a || '#8a8e96', Math.cos(r) * .08, 0, Math.sin(r) * .08, 0, -r); } },
  chip: (gb, a) => { gb.box(.1, .01, .08, a || '#2a6a3a', 0, 0, 0); gb.box(.04, .012, .03, '#1a1a20', 0, .005, 0); }, cell: (gb, a, b) => { gb.cyl(.025, .1, a || '#c4a446', 0, 0, 0, 8); gb.cyl(.012, .015, '#9aa0a8', 0, .1, 0, 6); }, battery: (gb, a, b) => { gb.box(.12, .1, .08, a || '#3a3a40', 0, 0, 0); gb.box(.02, .02, .02, '#c83a3a', -.03, .1, 0); gb.box(.02, .02, .02, '#2a2a30', .03, .1, 0); },
  tape: (gb, a) => gb.add(P_TORUS(), a || '#8a8e96', 0, .02, 0, .045, .045, .07, Math.PI / 2), flesh: (gb, a) => gb.add(P_ICO(1), a || PAL.flesh, 0, .05, 0, .09, .05, .07), gland: (gb, a) => gb.add(P_SPH(7), a || '#9aaa4a', 0, .05, 0, .06, .05, .06, 0, 0, 0, true), sample: (gb, a) => { gb.cyl(.02, .12, '#c8d0d0', 0, 0, 0, 6); gb.cyl(.018, .07, a || '#7aa83a', 0, .005, 0, 6, 0, 0, 0, undefined, true); },
  shell: (gb, a) => gb.add(P_SPH(6), a || '#c8b8a0', 0, .02, 0, .06, .03, .05), pills: (gb, a, b) => { gb.cyl(.035, .08, a || '#e8e0d0', 0, 0, 0, 8); gb.cyl(.036, .025, b || '#c83a3a', 0, .08, 0, 8); },
  syringe: (gb, a, b) => { gb.cyl(.012, .1, '#e0e8e8', 0, 0, 0, 6, 0, 0, Math.PI / 2); gb.cyl(.01, .06, a || '#5ab87a', 0, 0, 0, 6, 0, 0, Math.PI / 2); gb.cyl(.002, .05, '#9aa0a8', .07, 0, 0, 4, 0, 0, Math.PI / 2); },
  bandage: (gb, a) => gb.cyl(.04, .06, a || '#e8e0d0', 0, 0, 0, 10), medkit: (gb, a, b) => { gb.box(.24, .15, .1, a || '#e8e0d0', 0, 0, 0); gb.box(.08, .02, .102, b || '#c83a3a', 0, .065, 0); gb.box(.02, .08, .102, b || '#c83a3a', 0, .035, 0); },
  vest: (gb, a, b) => { gb.box(.135, .32, .09, a, -.075, 0, 0); gb.box(.135, .32, .09, a, .075, 0, 0); gb.box(.07, .07, .09, a, -.11, .32, 0); gb.box(.07, .07, .09, a, .11, .32, 0); gb.box(.06, .05, .096, b || a, -.07, .1, 0); gb.box(.06, .05, .096, b || a, .07, .1, 0); gb.box(.29, .03, .096, b || a, 0, .02, 0); }, armor: (gb, a, b) => { gb.box(.32, .38, .12, a, 0, 0, 0); for (let i = 0; i < 3; i++) gb.box(.3, .03, .122, b || '#5a5a62', 0, .08 + i * .1, 0); }, suit: (gb, a) => { gb.box(.3, .35, .1, a, 0, .3, 0); gb.box(.12, .3, .1, a, -.08, 0, 0); gb.box(.12, .3, .1, a, .08, 0, 0); },
  pack: (gb, a, b) => { gb.box(.3, .36, .16, a || '#6a4630', 0, 0, 0); gb.box(.26, .14, .05, b || '#4a3020', 0, .06, .1); gb.add(P_TORUS(), b || '#4a3020', 0, .36, 0, .08, .04, .05); },
  book: (gb, a, b) => { gb.box(.2, .04, .26, a || '#aaa294', 0, 0, 0); gb.box(.19, .035, .25, b || '#e8e0d0', .006, .002, 0); }, card: (gb, a) => gb.box(.14, .006, .09, a || '#c8c0a0', 0, 0, 0), mapa: (gb, a) => { gb.box(.26, .005, .2, a || '#d8c8a0', 0, 0, 0); gb.box(.06, .006, .05, '#c83a3a', .05, 0, .03); }, plate: (gb, a) => gb.box(.25, .015, .18, a || '#8a8e96', 0, 0, 0),
  molotov: (gb, a, b) => { S3.bottle(gb, a || '#3a6a3a', '#c8c0a0'); gb.box(.03, .07, .01, '#e8e0d0', 0, .3, 0); }, dynamite: (gb, a) => { for (let i = 0; i < 3; i++) gb.cyl(.025, .2, a || '#c83a3a', -.03 + i * .03, 0, 0, 7); gb.rod(0, .2, 0, .02, .28, 0, .004, '#2a2420'); },
  bomb: (gb, a, b) => { gb.box(.18, .12, .12, a || '#4a5a3a', 0, 0, 0); gb.box(.06, .03, .02, '#c83a3a', 0, .08, .06, 0, 0, 0, true); }, grenade: (gb, a) => { gb.ball(.05, a || '#4a5a3a', 0, .05, 0, 1.2); gb.box(.02, .03, .02, '#8a8e96', 0, .1, 0); },
  bench: gb => OBJ3.bancada(gb), furnace: gb => OBJ3.fornalha(gb), bed: gb => OBJ3.cama(gb), wall: (gb, a, b) => { gb.box(.4, .4, .08, a, 0, 0, 0); for (let i = 0; i < 3; i++) gb.box(.4, .02, .085, b || '#3a2a1e', 0, .1 + i * .12, 0); },
  barricade: gb => OBJ3.barricada(gb), spikes: gb => OBJ3.espinhos(gb), beartrap: gb => OBJ3.armadilha_urso(gb), lamp: gb => OBJ3.lampiao(gb), fire: gb => OBJ3.fogueira(gb),
  flashlight: (gb, a) => { gb.cyl(.025, .18, a || '#3a3a40', 0, 0, 0, 8, 0, 0, Math.PI / 2); gb.cyl(.035, .04, a || '#3a3a40', .1, 0, 0, 8, 0, 0, Math.PI / 2); gb.cyl(.03, .005, '#fff0c0', .12, 0, 0, 8, 0, 0, Math.PI / 2, undefined, true); },
  radio: (gb, a) => { gb.box(.12, .2, .06, a || '#34363e', 0, 0, 0); gb.rod(.04, .2, 0, .04, .35, 0, .006, '#141018'); }, binoc: (gb, a) => { for (const x of [-.04, .04]) gb.cyl(.03, .12, a || '#2a2a30', x, 0, 0, 8, Math.PI / 2); },
  locket: (gb, a) => { gb.add(P_SPH(8), a || '#c4a446', 0, .01, 0, .04, .015, .05); gb.add(P_TORUS(), a || '#c4a446', 0, .01, -.09, .04, .04, .015, Math.PI / 2); }, bait: (gb, a) => gb.add(P_ICO(1), a || '#8a9a3a', 0, .04, 0, .06, .04, .06), drop: (gb, a) => gb.add(P_SPH(7), a || '#4886ac', 0, .05, 0, .04, .06, .04),
  forma: (gb, a) => gb.box(.18, .04, .1, a || '#5a5a62', 0, 0, 0), pile: (gb, a) => { for (let i = 0; i < 6; i++) gb.ball(.04, a || '#8a8478', Math.cos(i * 2) * .05, .03 + (i % 2) * .03, Math.sin(i * 2) * .05); },
};
// modelo de um item (para mochila, criação e chão); 'hand' devolve também onde segurar
export function itemModel(gb, id) {
  const [shape, a, b] = ic(id), f = S3[shape] || S3[id];
  if (f) { f(gb, a, b); return true; }
  return false; // sem modelo: quem chama usa a plaquinha com o ícone
}
export function hasItemModel(id) { const [shape] = ic(id); return !!(S3[shape] || S3[id]); }
export const LONG_ITEMS = new Set(['axe', 'pick', 'sledge', 'machete', 'spear', 'fork', 'rod', 'club', 'bat', 'crowbar', 'torch', 'bow', 'shotgun', 'rifle', 'smg', 'crossbow', 'chainsaw']);
export const itemShape = id => ic(id)[0];

// objetos miúdos: só aparecem de perto (economiza muito em mata fechada)
export const SMALL = new Set(['grass', 'stick', 'stone', 'flint', 'herb', 'mushroom', 'movel', 'mala']);
