// ============================================================================
// SERRA SANGRENTA 3D · MUNDO
// O mapa do 2D (tiles de 400 x 320) vira terreno em pedaços de 20 x 20 tiles:
// relevo (serras sobem, rios e lagos afundam), cores do chão, água, paredes dos
// prédios com janelas e portas, cercas, construções da base e os objetos do
// pedaço juntados num bloco só. Os pedaços longe usam modelos simples, os miúdos
// (grama, gravetos, pedrinhas) só aparecem de perto, e tudo que mexe no mapa
// (construir, derrubar árvore, saquear) refaz só o pedaço afetado.
// ============================================================================
import * as THREE from '../vendor/three.module.min.js';
import { GB, OBJ3, SMALL, genericObj, U, P_BOX } from './modelos.js';
import { patchWorld, waterMaterial, regGlow } from './visual.js';

export const CH = 20;           // tiles por pedaço
export const WALL_H = 2.3;      // altura das paredes dos prédios
export const WATER_Y = -.14;    // nível da água
const NPCS = new Set(['npc']);  // desenhados como atores (com animação)

const MAT = {};
export function materials() {
  if (MAT.lit) return MAT;
  MAT.lit = patchWorld(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), 'lit');
  MAT.plain = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }); // itens na mão: sem vento nem esmaecer
  MAT.ground = patchWorld(new THREE.MeshLambertMaterial({ vertexColors: true }), 'ground'); // chão liso (normais do relevo)
  MAT.glow = regGlow(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  MAT.water = waterMaterial();
  MAT.roof = patchWorld(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }), 'roof');
  return MAT;
}

// --------------------------------------------------------------------------
// relevo: altura nos cantos dos tiles
// --------------------------------------------------------------------------
let HG = null, HW = 0, mountDist = null, tilesRef = null, openD = null;
function buildHeights() {
  HW = MW + 1; HG = new Float32Array((MW + 1) * (MH + 1));
  // distância de cada tile de serra até a borda (serras ficam altas no meio)
  mountDist = new Uint8Array(MW * MH); const q = [];
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) { const i = y * MW + x; if (W.tiles[i] !== T.MOUNT) { mountDist[i] = 0; } else { mountDist[i] = 255; } }
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) { const i = y * MW + x; if (mountDist[i] !== 255) continue; if ((x > 0 && mountDist[i - 1] === 0) || (x < MW - 1 && mountDist[i + 1] === 0) || (y > 0 && mountDist[i - MW] === 0) || (y < MH - 1 && mountDist[i + MW] === 0)) { mountDist[i] = 1; q.push(i); } }
  for (let h = 0; h < q.length; h++) { const i = q[h], x = i % MW, y = (i / MW) | 0, d = mountDist[i] + 1; for (const j of [x > 0 ? i - 1 : -1, x < MW - 1 ? i + 1 : -1, y > 0 ? i - MW : -1, y < MH - 1 ? i + MW : -1]) if (j >= 0 && mountDist[j] === 255) { mountDist[j] = Math.min(254, d); q.push(j); } }
  for (let i = 0; i < mountDist.length; i++) if (mountDist[i] === 255) mountDist[i] = 30;
  // distância de cada tile de mato até a coisa feita por gente (ou água) mais perto: os morros só crescem longe delas
  const NAT = new Set([T.GRASS, T.FOREST, T.DIRT, T.SAND, T.MUD, T.ASH, T.SNOW, T.ROCK]); openD = new Uint8Array(MW * MH).fill(255); const q2 = [];
  for (let i = 0; i < MW * MH; i++) if (!NAT.has(W.tiles[i]) || W.bst[i]) { openD[i] = 0; q2.push(i); }
  for (let h = 0; h < q2.length; h++) { const i = q2[h], x = i % MW, y = (i / MW) | 0, d = openD[i] + 1; if (d > 8) continue; for (const j of [x > 0 ? i - 1 : -1, x < MW - 1 ? i + 1 : -1, y > 0 ? i - MW : -1, y < MH - 1 ? i + MW : -1]) if (j >= 0 && openD[j] === 255) { openD[j] = d; q2.push(j); } }
  for (let y = 0; y <= MH; y++) for (let x = 0; x <= MW; x++) HG[y * HW + x] = vertexHeight(x, y);
}
function tileH(tx, ty) {
  const t = tileAt(tx, ty);
  if (t === T.MOUNT) { const d = tx < 0 || ty < 0 || tx >= MW || ty >= MH ? 12 : mountDist[ty * MW + tx]; const n = fbm(tx * .11, ty * .11, 61); return 1.3 + Math.min(d, 12) * (1.05 + n * .6) + n * 1.4; }
  if (t === T.DEEP) return -1.35; if (t === T.WATER) return -.5;
  return 0;
}
function vertexHeight(x, y) {
  let s = 0, m = 0, wet = 0;
  for (const [dx, dy] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) { const tx = x + dx, ty = y + dy, t = tileAt(tx, ty), h = tileH(tx, ty); s += h; if (t === T.MOUNT) m++; if (t === T.WATER || t === T.DEEP) wet++; }
  let h = s / 4;
  if (m > 0 && m < 4) h *= .75; // pé da serra mais suave
  if (wet && wet < 4) h = Math.min(h, -.12);
  if (!m && !wet) { const t = tileAt(x, y); if (!INDOOR[t] && t !== T.ROAD && t !== T.FLOOR && t !== T.CONC && t !== T.BRIDGE && t !== T.RAIL && t !== T.ICE && !W.bst[Math.min(MH - 1, y) * MW + Math.min(MW - 1, x)]) h += (hash2(x, y, 5) - .5) * .06; }
  // morros e baixadas suaves no mato aberto (achatam perto de casas, estradas, água e serra)
  if (!m && !wet && openD) {
    let od = 255; for (const [dx, dy] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) { const tx = x + dx, ty = y + dy; od = Math.min(od, tx < 0 || ty < 0 || tx >= MW || ty >= MH ? 0 : openD[ty * MW + tx]); }
    const k = clamp((od - 1.5) / 4.5, 0, 1); if (k > 0) { const hill = (fbm(x * .055, y * .055, 91) - .46) * 2.6 + (fbm(x * .16, y * .16, 37) - .5) * .55; h += Math.max(-.3, hill) * k * k * (3 - 2 * k); }
  }
  return h;
}
// altura do chão em qualquer ponto (unidades 3D), interpolada
export function groundY(X, Z) {
  if (!HG) return 0; const x = clamp(X, 0, MW - .001), z = clamp(Z, 0, MH - .001), ix = x | 0, iz = z | 0, fx = x - ix, fz = z - iz, i = iz * HW + ix;
  const a = HG[i], b = HG[i + 1], c = HG[i + HW], d = HG[i + HW + 1];
  return (a * (1 - fx) + b * fx) * (1 - fz) + (c * (1 - fx) + d * fx) * fz;
}

// --------------------------------------------------------------------------
// cores do chão
// --------------------------------------------------------------------------
const CC = new THREE.Color(), TMP = new THREE.Color();
function tileRGB(tx, ty, out) {
  const t = tileAt(tx, ty), st = (tx >= 0 && ty >= 0 && tx < MW && ty < MH) ? W.bst[ty * MW + tx] : 0;
  if ((t === T.FLOOR || t === T.TILED) && st && BSTYLES[st] && BSTYLES[st].fc) { out.set(BSTYLES[st].fc); if (t === T.TILED && (tx + ty) % 2 && BSTYLES[st].fc2) out.set(BSTYLES[st].fc2); return out; }
  const c = TCOL[t] || TCOL[0], k = vnoise(tx * .35, ty * .35, 77 + t);
  out.setRGB((c[0][0] + (c[1][0] - c[0][0]) * k) / 255, (c[0][1] + (c[1][1] - c[0][1]) * k) / 255, (c[0][2] + (c[1][2] - c[0][2]) * k) / 255, THREE.SRGBColorSpace);
  if (t === T.MOUNT) out.lerp(TMP.set('#5e5a5c'), .35);
  return out;
}
function vertexRGB(x, y, out) {
  let r = 0, g = 0, b = 0;
  for (const [dx, dy] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) { tileRGB(x + dx, y + dy, CC); r += CC.r; g += CC.g; b += CC.b; }
  out.setRGB(r / 4, g / 4, b / 4);
  // neve no alto das serras
  const h = HG[y * HW + x]; if (h > 5.5) out.lerp(TMP.set('#e4e8ee'), clamp((h - 5.5) / 3, 0, .85));
  return out;
}

// --------------------------------------------------------------------------
// pedaços
// --------------------------------------------------------------------------
const WALLS = new Set([T.WALL, T.WWALL, T.SWALL, T.FENCE, T.DOOR, T.MWALL, T.GATE, T.SLIT]);
export class Mundo {
  constructor(scene) { this.scene = scene; this.chunks = new Map(); this.objs = new Map(); this.roofs = new Map(); this.queue = []; this.dirtyT = new Set(); this.dirtyO = new Set(); this.sigT = 0; this.quality = null; materials(); }
  // mundo novo (jogo novo ou save carregado): joga tudo fora e recomeça
  reset() {
    for (const c of this.chunks.values()) this.disposeChunk(c); this.chunks.clear();
    for (const r of this.roofs.values()) { this.scene.remove(r); r.traverse(o => o.geometry && o.geometry.dispose()); } this.roofs.clear();
    tilesRef = W.tiles; buildHeights(); this.objs.clear();
    for (const o of W.objs) this.addObj(o);
  }
  key(cx, cy) { return cx + cy * 1000; }
  addObj(o) { if (!o || o.x === undefined) return; const k = this.key(Math.floor(o.x / TILE / CH), Math.floor(o.y / TILE / CH)); let a = this.objs.get(k); if (!a) this.objs.set(k, a = []); if (!a.includes(o)) a.push(o); o._ck = k; this.dirtyO.add(k); }
  removeObj(o) { const a = this.objs.get(o._ck); if (a) { const i = a.indexOf(o); if (i >= 0) a.splice(i, 1); } this.dirtyO.add(o._ck); }
  markTile(tx, ty) { const cx = Math.floor(tx / CH), cy = Math.floor(ty / CH); this.dirtyT.add(this.key(cx, cy)); const lx = tx - cx * CH, ly = ty - cy * CH; if (lx === 0) this.dirtyT.add(this.key(cx - 1, cy)); if (lx === CH - 1) this.dirtyT.add(this.key(cx + 1, cy)); if (ly === 0) this.dirtyT.add(this.key(cx, cy - 1)); if (ly === CH - 1) this.dirtyT.add(this.key(cx, cy + 1)); }
  disposeChunk(c) { for (const m of c.meshes) { this.scene.remove(m); m.geometry.dispose(); } for (const m of c.omeshes || []) { this.scene.remove(m); m.geometry.dispose(); } c.meshes = []; c.omeshes = []; }

  // a cada quadro: pede os pedaços perto, solta os longe e constrói alguns por vez
  update(X, Z, q, budgetMs) {
    if (W.tiles !== tilesRef) this.reset();
    const R = q.view, Rn = q.near, pcx = X / CH, pcz = Z / CH, need = [];
    const r = Math.ceil(R / CH) + 1;
    for (let cy = Math.floor(pcz) - r; cy <= Math.floor(pcz) + r; cy++) for (let cx = Math.floor(pcx) - r; cx <= Math.floor(pcx) + r; cx++) {
      if (cx < 0 || cy < 0 || cx * CH >= MW || cy * CH >= MH) continue;
      const dx = Math.max(0, Math.abs(cx + .5 - pcx) * CH - CH / 2), dz = Math.max(0, Math.abs(cy + .5 - pcz) * CH - CH / 2), d = Math.hypot(dx, dz);
      if (d > R) continue; const k = this.key(cx, cy), near = d < Rn; let c = this.chunks.get(k);
      if (!c) { c = { cx, cy, k, meshes: [], omeshes: [], built: false, near: null, sig: -1 }; this.chunks.set(k, c); }
      c.seen = performance.now(); c.dist = d;
      if (!c.built || this.dirtyT.has(k)) need.push([d, c, 'T']);
      else if (c.near !== near || this.dirtyO.has(k)) need.push([d + (c.near === near ? 0 : 6), c, 'O', near]);
    }
    // soltar os pedaços que ficaram para trás
    const now = performance.now(); for (const [k, c] of this.chunks) if (now - (c.seen || 0) > 2500) { this.disposeChunk(c); this.chunks.delete(k); }
    need.sort((a, b) => a[0] - b[0]); const t0 = performance.now();
    for (const [d, c, what, near] of need) {
      if (performance.now() - t0 > budgetMs && c.built) break;
      if (what === 'T') { this.buildGround(c); this.dirtyT.delete(c.k); this.buildObjects(c, d < Rn, q); this.dirtyO.delete(c.k); }
      else { this.buildObjects(c, near, q); this.dirtyO.delete(c.k); }
    }
    this.checkStates(X, Z);
    this.updateRoofs(X, Z, R);
  }
  // árvore cortada, baú saqueado, fenda selada: confere os pedaços mais perto de tempos em tempos
  checkStates(X, Z) {
    const now = performance.now(); if (now - this.sigT < 280) return; this.sigT = now;
    const pcx = Math.floor(X / CH), pcz = Math.floor(Z / CH);
    for (let cy = pcz - 1; cy <= pcz + 1; cy++) for (let cx = pcx - 1; cx <= pcx + 1; cx++) {
      const k = this.key(cx, cy), c = this.chunks.get(k); if (!c || !c.built) continue; const a = this.objs.get(k) || [];
      let s = a.length; for (const o of a) { if (o.dead) s += o.id * 7 + 1; if (o.sealed) s += o.id * 13; if (G.looted[o.id]) s += o.id * 3; if (o.hp !== undefined && o.type === 'horta') s += 1; }
      if (c.sig !== -1 && c.sig !== s) this.dirtyO.add(k); c.sig = s;
    }
  }

  buildGround(c) {
    for (const m of c.meshes) { this.scene.remove(m); m.geometry.dispose(); } c.meshes = [];
    const x0 = c.cx * CH, y0 = c.cy * CH, x1 = Math.min(MW, x0 + CH), y1 = Math.min(MH, y0 + CH);
    const pos = [], col = [], nrm = [], wpos = [], cache = new Map(), vc = (x, y) => { const k = y * HW + x; let v = cache.get(k); if (!v) { vertexRGB(x, y, CC); v = [CC.r, CC.g, CC.b]; cache.set(k, v); } return v; };
    const hv = (x, y) => HG[clamp(y, 0, MH) * HW + clamp(x, 0, MW)], nc = new Map(), vn3 = (x, y) => { const k = y * HW + x; let v = nc.get(k); if (!v) { const nx = hv(x - 1, y) - hv(x + 1, y), nz = hv(x, y - 1) - hv(x, y + 1), l = Math.hypot(nx, 2, nz); v = [nx / l, 2 / l, nz / l]; nc.set(k, v); } return v; };
    const caveG = new GB(), wallG = new GB();
    for (let ty = y0; ty < y1; ty++) for (let tx = x0; tx < x1; tx++) {
      const t = tileAt(tx, ty), h00 = HG[ty * HW + tx], h10 = HG[ty * HW + tx + 1], h01 = HG[(ty + 1) * HW + tx], h11 = HG[(ty + 1) * HW + tx + 1];
      const c00 = vc(tx, ty), c10 = vc(tx + 1, ty), c01 = vc(tx, ty + 1), c11 = vc(tx + 1, ty + 1);
      // diagonal escolhida pelo relevo (fica mais natural nas encostas)
      const n00 = vn3(tx, ty), n10 = vn3(tx + 1, ty), n01 = vn3(tx, ty + 1), n11 = vn3(tx + 1, ty + 1);
      if (Math.abs(h00 - h11) < Math.abs(h10 - h01)) { pos.push(tx, h00, ty, tx, h01, ty + 1, tx + 1, h11, ty + 1, tx, h00, ty, tx + 1, h11, ty + 1, tx + 1, h10, ty); col.push(...c00, ...c01, ...c11, ...c00, ...c11, ...c10); nrm.push(...n00, ...n01, ...n11, ...n00, ...n11, ...n10); }
      else { pos.push(tx, h00, ty, tx, h01, ty + 1, tx + 1, h10, ty, tx + 1, h10, ty, tx, h01, ty + 1, tx + 1, h11, ty + 1); col.push(...c00, ...c01, ...c10, ...c10, ...c01, ...c11); nrm.push(...n00, ...n01, ...n10, ...n10, ...n01, ...n11); }
      if (t === T.WATER || t === T.DEEP) wpos.push(tx, WATER_Y, ty, tx, WATER_Y, ty + 1, tx + 1, WATER_Y, ty + 1, tx, WATER_Y, ty, tx + 1, WATER_Y, ty + 1, tx + 1, WATER_Y, ty);
      if (t === T.CAVE) caveG.box(1, .4, 1, '#2a2628', tx + .5, 2.7, ty + .5);
      if (WALLS.has(t)) { wallG.push(0, Math.min(h00, h10, h01, h11), 0, 0, 1); this.wallTile(wallG, tx, ty, t); wallG.pop(); } // parede sentada no chão, mesmo num morro
      if (t === T.BRIDGE) this.bridgeTile(wallG, tx, ty);
      if (t === T.RAIL) { wallG.box(1, .05, .12, '#5a4a3a', tx + .5, .01, ty + .3); wallG.box(1, .05, .12, '#5a4a3a', tx + .5, .01, ty + .7); for (let i = 0; i < 3; i++) wallG.box(.12, .04, .7, '#4a3a2a', tx + .2 + i * .33, 0, ty + .5); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, MAT.ground); m.receiveShadow = true; m.matrixAutoUpdate = false; this.scene.add(m); c.meshes.push(m);
    if (wpos.length) { const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wpos, 3)); wg.computeVertexNormals(); wg.computeBoundingSphere(); const wm = new THREE.Mesh(wg, MAT.water); wm.renderOrder = 2; wm.matrixAutoUpdate = false; this.scene.add(wm); c.meshes.push(wm); }
    for (const gb of [caveG, wallG]) { const gg = gb.geometry(); if (gg) { const mm = new THREE.Mesh(gg, MAT.lit); mm.castShadow = mm.receiveShadow = true; mm.matrixAutoUpdate = false; this.scene.add(mm); c.meshes.push(mm); } const gl = gb.glow && gb.glow.geometry(); if (gl) { const mm = new THREE.Mesh(gl, MAT.glow); mm.matrixAutoUpdate = false; this.scene.add(mm); c.meshes.push(mm); } }
    c.built = true;
  }
  wallTile(gb, tx, ty, t) {
    const cx = tx + .5, cz = ty + .5, st = W.bst[ty * MW + tx], sty = st && BSTYLES[st], gy = 0;
    const nb = (dx, dy) => tileAt(tx + dx, ty + dy), isW = tt => WALLS.has(tt) || tt === T.MOUNT;
    if (t === T.FENCE) { gb.box(.1, .9, .1, '#6e5238', cx, gy, cz); for (const [dx, dy] of [[1, 0], [0, 1]]) if (nb(dx, dy) === T.FENCE) for (const y of [.35, .7]) dx ? gb.box(1, .07, .05, '#86683f', cx + .5, y, cz) : gb.box(.05, .07, 1, '#86683f', cx, y, cz + .5); return; }
    if (t === T.GATE) { const hz = isW(nb(-1, 0)) || isW(nb(1, 0)); gb.box(hz ? .1 : .14, 2.2, hz ? .14 : .1, '#4a4e56', hz ? tx + .05 : cx, gy, hz ? cz : ty + .05); gb.box(hz ? .1 : .14, 2.2, hz ? .14 : .1, '#4a4e56', hz ? tx + .95 : cx, gy, hz ? cz : ty + .95); gb.box(hz ? 1 : .14, .14, hz ? .14 : 1, '#5a5e66', cx, 2.06, cz); for (let i = 0; i < 5; i++) hz ? gb.box(.03, .55, .03, '#6a6e76', tx + .15 + i * .17, 1.5, cz) : gb.box(.03, .55, .03, '#6a6e76', cx, 1.5, ty + .15 + i * .17); return; }
    if (t === T.DOOR) {
      const hz = isW(nb(-1, 0)) || isW(nb(1, 0)), wc = sty ? sty.wc : '#6e5238', H = sty ? WALL_H : 2.0;
      if (hz) { gb.box(1, H - 1.9, .3, wc, cx, 1.9, cz); gb.box(.08, 1.9, .3, '#3a2a1e', tx + .04, gy, cz); gb.box(.08, 1.9, .3, '#3a2a1e', tx + .96, gy, cz); gb.box(.06, 1.85, .8, '#7a5638', tx + .1, gy, cz + .42); }
      else { gb.box(.3, H - 1.9, 1, wc, cx, 1.9, cz); gb.box(.3, 1.9, .08, '#3a2a1e', cx, gy, ty + .04); gb.box(.3, 1.9, .08, '#3a2a1e', cx, gy, ty + .96); gb.box(.8, 1.85, .06, '#7a5638', cx + .42, gy, ty + .1); }
      return;
    }
    let H = WALL_H, col = sty ? sty.wc : '#8a8478';
    if (t === T.WWALL) { H = 2.0; col = '#7a5a3a'; } else if (t === T.SWALL || t === T.SLIT) { H = 2.0; col = '#7a7880'; } else if (t === T.MWALL) { H = 2.2; col = '#6a7078'; }
    gb.jit = .06; gb.box(1, H, 1, col, cx, gy, cz); gb.jit = 0;
    if (t === T.WWALL) for (let i = 1; i < 5; i++) gb.box(1.01, .03, 1.01, '#4a3422', cx, i * .4, cz);
    else if (t === T.SWALL) for (let i = 1; i < 4; i++) gb.box(1.01, .025, 1.01, '#5a5860', cx, i * .5, cz);
    else if (t === T.SLIT) { gb.box(1.02, .14, .4, '#141018', cx, 1.15, cz); }
    else if (t === T.MWALL) for (let i = 0; i < 4; i++) gb.box(.04, H, 1.02, '#4e545c', tx + .12 + i * .25, gy, cz);
    else if (sty) {
      // janelas e rodapé no lado de fora das paredes dos prédios
      gb.box(1.02, .15, 1.02, '#3a3430', cx, gy, cz);
      for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
        const o = nb(dx, dy); if (INDOOR[o] || isW(o) || o === T.DOOR) continue; if (hash2(tx, ty, 31) < .45) continue;
        const inside = nb(-dx, -dy); if (!INDOOR[inside]) continue;
        const ox = cx + dx * .51, oz = cz + dy * .51; dx ? gb.box(.04, .7, .5, '#2a3a48', ox, 1.0, oz) : gb.box(.5, .7, .04, '#2a3a48', ox, 1.0, oz);
        dx ? gb.box(.06, .06, .58, '#d8d0c0', ox, 1.7, oz) : gb.box(.58, .06, .06, '#d8d0c0', ox, 1.7, oz);
      }
    }
  }
  bridgeTile(gb, tx, ty) { gb.box(1, .12, 1, '#7a5a3a', tx + .5, -.05, ty + .5); const w = (dx, dy) => { const t = tileAt(tx + dx, ty + dy); return t === T.WATER || t === T.DEEP; }; if (w(-1, 0) && w(1, 0)) { gb.box(.06, .8, 1, '#5a3e28', tx + .05, 0, ty + .5); gb.box(.06, .8, 1, '#5a3e28', tx + .95, 0, ty + .5); } else if (w(0, -1) && w(0, 1)) { gb.box(1, .8, .06, '#5a3e28', tx + .5, 0, ty + .05); gb.box(1, .8, .06, '#5a3e28', tx + .5, 0, ty + .95); } }

  buildObjects(c, near, q) {
    for (const m of c.omeshes) { this.scene.remove(m); m.geometry.dispose(); } c.omeshes = []; c.near = near;
    const gb = new GB(); gb.far = !near; const a = this.objs.get(c.k) || [];
    for (const o of a) {
      if (NPCS.has(o.type) || (o.dead && o.type !== 'tree' && o.type !== 'bush' && o.type !== 'corn')) continue;
      if (!near && SMALL.has(o.type)) continue;
      if (near && SMALL.has(o.type) && o.type === 'grass' && q.grass === 0) continue;
      const X = o.x / TILE, Z = o.y / TILE, f = OBJ3[o.type]; gb.push(X, groundY(X, Z), Z);
      try { if (f) f(gb, o); else genericObj(gb, o); } catch (e) { console.warn('modelo', o.type, e); }
      gb.pop();
    }
    const g = gb.geometry(); if (g) { const m = new THREE.Mesh(g, MAT.lit); m.castShadow = q.shadows > 0 && near; m.receiveShadow = true; m.matrixAutoUpdate = false; this.scene.add(m); c.omeshes.push(m); }
    const gl = gb.glow && gb.glow.geometry(); if (gl) { const m = new THREE.Mesh(gl, MAT.glow); m.matrixAutoUpdate = false; this.scene.add(m); c.omeshes.push(m); }
    c.sig = -1;
  }

  // telhados (um por prédio), criados quando o prédio chega perto
  updateRoofs(X, Z, R) {
    if (!W.buildings) return;
    for (const b of W.buildings) {
      const d = Math.hypot(b.x + b.w / 2 - X, b.y + b.h / 2 - Z); let r = this.roofs.get(b.i);
      if (d < R + 10) { if (!r) { r = this.makeRoof(b); this.roofs.set(b.i, r); this.scene.add(r); } }
      else if (r) { this.scene.remove(r); r.traverse(o => o.geometry && o.geometry.dispose()); this.roofs.delete(b.i); }
    }
  }
  makeRoof(b) {
    const st = b.st || {}, gb = new GB(), x0 = b.x, z0 = b.y, w = b.w, h = b.h, cx = x0 + w / 2, cz = z0 + h / 2, rc = st.rc || '#7a3a32', roof = st.roof || 'tile', top = WALL_H;
    gb.box(w + .1, .12, h + .1, '#3a3430', cx, top, cz); // forro / laje
    if (roof === 'flat') { gb.box(w + .3, .2, h + .3, rc, cx, top + .1, cz); for (const [px, pz, sw, sd] of [[cx, z0 - .1, w + .3, .12], [cx, z0 + h + .1, w + .3, .12], [x0 - .1, cz, .12, h + .3], [x0 + w + .1, cz, .12, h + .3]]) gb.box(sw, .35, sd, '#5a5658', px, top + .3, pz); if (st.ac) gb.box(.8, .5, .6, '#9aa0a8', cx + w * .2, top + .3, cz); if (st.antenna) gb.rod(cx - w * .25, top + .3, cz, cx - w * .25, top + 2.4, cz, .03, '#8a8e96'); }
    else if (roof === 'dome') { gb.box(w + .3, .2, h + .3, '#c8ccd0', cx, top + .1, cz); gb.sph(Math.min(w, h) * .42, rc, cx, top + .3, cz, .9); }
    else {
      // telhado de duas águas ao longo do lado maior
      const along = w >= h, L = (along ? w : h) + .5, S2 = (along ? h : w) / 2 + .35, rise = Math.min(2.2, S2 * (roof === 'barn' ? .95 : .65)), ang = Math.atan2(rise, S2), slab = Math.hypot(rise, S2);
      gb.push(cx, top + .1, cz, along ? 0 : Math.PI / 2);
      for (const s of [-1, 1]) gb.boxc(L, .14, slab, rc, 0, rise / 2, s * S2 / 2, s * ang);
      gb.boxc(L + .05, .1, .22, shade(rc, .7), 0, rise + .05, 0);
      // empenas (o triângulo de parede embaixo do telhado), em degraus
      const wc = st.wc || '#d8cfb8'; for (const e of [-1, 1]) for (let k = 0; k < 6; k++) { const f = k / 6, wd = 2 * (S2 - .35) * (1 - f - 1 / 12); if (wd > .05) gb.box(.12, rise / 6 + .01, wd, wc, e * (L / 2 - .25), f * rise, 0); }
      if (st.church) { gb.box(1, 3.2, 1, st.wc || '#8a8478', -L / 2 + .8, 0, 0); gb.add(P_BOX(), '#3a3a46', -L / 2 + .8, 3.2, 0, 1.1, 1.2, 1.1); gb.box(.08, .9, .08, '#c4a446', -L / 2 + .8, 4.3, 0); gb.box(.45, .08, .08, '#c4a446', -L / 2 + .8, 4.9, 0); }
      gb.pop();
      if ((b.kind === 'casa' || b.kind === 'cabana') && hash2(b.x, b.y, 3) < .6) gb.box(.4, 1.6, .4, '#6a5048', x0 + w * .75, top, z0 + h * .3);
    }
    const g = gb.geometry(), m = new THREE.Mesh(g, MAT.roof); m.castShadow = true; m.receiveShadow = true;
    const grp = new THREE.Group(); grp.add(m);
    if (st.sign) grp.add(signMesh(st.sign, b));
    return grp;
  }
}
function shade(hex, k) { const c = new THREE.Color(hex); c.multiplyScalar(k); return c.getHex(); }
// placa com o nome do lugar, em cima da porta
function signMesh(text, b) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 96; const x = cv.getContext('2d');
  x.fillStyle = '#1a1614'; x.fillRect(0, 0, 512, 96); x.strokeStyle = '#d9b36c'; x.lineWidth = 6; x.strokeRect(3, 3, 506, 90);
  x.fillStyle = '#efe6d6'; x.font = '700 44px Barlow, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; let fs = 44; while (x.measureText(text).width > 480 && fs > 16) { fs -= 2; x.font = `700 ${fs}px Barlow, sans-serif`; } x.fillText(text, 256, 50);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const L = Math.min(b.w - .4, Math.max(2, text.length * .18)), m = new THREE.Mesh(new THREE.PlaneGeometry(L, L * 96 / 512), new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }));
  // na fachada da porta (b.door é o lado: n, s, l/e ou o/w)
  const side = String(b.door || 's')[0];
  if (side === 's' || side === 'n') { const front = side === 's'; m.position.set(b.x + b.w / 2, WALL_H - .25, front ? b.y + b.h + .03 : b.y - .03); m.rotation.y = front ? 0 : Math.PI; }
  else { const right = side === 'e' || side === 'l'; m.position.set(right ? b.x + b.w + .03 : b.x - .03, WALL_H - .25, b.y + b.h / 2); m.rotation.y = right ? Math.PI / 2 : -Math.PI / 2; }
  return m;
}
