// ============================================================================
// SERRA SANGRENTA 3D · MOCHILA
// A mochila se abre no chão: um pano de lona estendido, com a luz do lampião,
// e tudo o que você carrega deitado em cima, separado em três áreas (armas e
// ferramentas · comida e cura · materiais). Passe o mouse para ver o item,
// clique para as ações, teclas 1 a 6 põem na barra. Com um baú aberto, o baú
// aparece num segundo pano ao lado.
// ============================================================================
import * as THREE from '../vendor/three.module.min.js';
import { GB, itemModel, LONG_ITEMS, itemShape } from './modelos.js';
import { materials } from './mundo.js';

const ZONES = [['ARMAS E FERRAMENTAS', it => ['melee', 'ranged', 'ammo', 'throw', 'tool'].includes(it.t) || it.kind === 'gun' || it.kind === 'bow' || !!it.light],
  ['COMIDA E CURA', it => it.t === 'food' || it.t === 'med'], ['MATERIAIS E O RESTO', () => true]];
function clothTexture(w, h, title, zones, pads) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d');
  x.fillStyle = '#3e4232'; x.fillRect(0, 0, w, h);
  // trama da lona
  for (let i = 0; i < w; i += 4) { x.fillStyle = `rgba(0,0,0,${.05 + (i % 8 ? 0 : .04)})`; x.fillRect(i, 0, 2, h); } for (let j = 0; j < h; j += 4) { x.fillStyle = `rgba(255,255,255,${.025 + (j % 8 ? 0 : .02)})`; x.fillRect(0, j, w, 2); }
  for (let k = 0; k < 40; k++) { const gx = Math.random() * w, gy = Math.random() * h, r = 20 + Math.random() * 90, gr = x.createRadialGradient(gx, gy, 0, gx, gy, r); gr.addColorStop(0, `rgba(${Math.random() < .3 ? '60,30,20' : '0,0,0'},${.06 + Math.random() * .08})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(gx - r, gy - r, r * 2, r * 2); }
  // costura na borda
  x.strokeStyle = 'rgba(214,206,180,.55)'; x.lineWidth = 3; x.setLineDash([14, 10]); x.strokeRect(22, 22, w - 44, h - 44); x.setLineDash([]);
  x.strokeStyle = 'rgba(0,0,0,.4)'; x.lineWidth = 10; x.strokeRect(5, 5, w - 10, h - 10);
  x.font = '400 44px "Special Elite", monospace'; x.textAlign = 'center'; x.fillStyle = 'rgba(232,224,208,.5)';
  if (title) x.fillText(title, w / 2, 74);
  for (const [t, cx] of zones || []) { x.font = '700 30px Barlow, sans-serif'; x.fillStyle = 'rgba(217,179,108,.62)'; x.fillText(t, cx * w, 128); x.fillRect(cx * w - 60, 140, 120, 2); }
  // lugares bordados para o que você está vestindo
  for (const [px, py, pr, t] of pads || []) { x.save(); x.strokeStyle = 'rgba(214,206,180,.4)'; x.lineWidth = 3; x.setLineDash([9, 7]); x.beginPath(); x.arc(px * w, py * h, pr * w, 0, 6.283); x.stroke(); x.restore(); x.font = '700 22px Barlow, sans-serif'; x.fillStyle = 'rgba(214,206,180,.5)'; x.fillText(t, px * w, py * h + pr * w + 28); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; return tex;
}
function label(text, col = '#efe6d6', size = 34) {
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; const x = cv.getContext('2d'); x.font = `800 ${size}px Barlow, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 7; x.strokeStyle = 'rgba(8,6,10,.9)'; x.strokeText(text, 64, 32); x.fillStyle = col; x.fillText(text, 64, 32);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false })); s.scale.set(.6, .3, 1); s.renderOrder = 5; return s;
}

export class Mochila {
  constructor(renderer) {
    this.renderer = renderer; this.on = false; this.scene = new THREE.Scene(); this.scene.background = new THREE.Color('#0c0a0c');
    this.cam = new THREE.PerspectiveCamera(42, 1, .1, 60); this.cam.position.set(0, 8.8, 5.6); this.cam.lookAt(0, 0, .75);
    this.scene.add(new THREE.HemisphereLight(0xd8c8b0, 0x201810, .95)); this.lamp = new THREE.PointLight(0xffc888, 26, 22, 1.4); this.lamp.position.set(-2.5, 5, 1.5); this.scene.add(this.lamp);
    const key = new THREE.DirectionalLight(0xfff0dc, .8); key.position.set(3, 8, 4); this.scene.add(key);
    // chão de terra em volta do pano
    const dirt = new THREE.Mesh(new THREE.PlaneGeometry(40, 30).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x2a2219 })); dirt.position.y = -.03; this.scene.add(dirt);
    for (let i = 0; i < 70; i++) { const s = new THREE.Mesh(new THREE.DodecahedronGeometry(.08 + Math.random() * .15), new THREE.MeshLambertMaterial({ color: 0x4a4440, flatShading: true })); let x, z; do { x = (Math.random() - .5) * 26; z = (Math.random() - .5) * 18 + .4; } while (Math.abs(x) < 6.4 && Math.abs(z - .4) < 3.9); s.position.set(x, 0, z); this.scene.add(s); }
    this.items = new THREE.Group(); this.scene.add(this.items); this.mats = []; this.geo = new Map(); this.hover = null; this.sig = ''; this.mouse = new THREE.Vector2(-9, -9); this.ray = new THREE.Raycaster(); this.t = 0;
    // interface por cima: cabeçalho, dica e o cartão do item
    this.ui = document.createElement('div'); this.ui.id = 'moch'; this.ui.hidden = true; this.ui.innerHTML = `<div class="mh"><b>Mochila</b><span class="wb"></span><span class="sb"></span><span class="mk">Tab fecha · clique num item para ver as ações · 1 a 6 põe na barra</span><button class="x" data-m="close">✕</button></div><div class="tip" hidden></div><div class="card det" hidden></div>`;
    document.getElementById('game').appendChild(this.ui);
    this.tip = this.ui.querySelector('.tip'); this.det = this.ui.querySelector('.det');
    this.ui.addEventListener('click', e => { const b = e.target.closest('[data-a],[data-m]'); if (!b) return; if (b.dataset.m === 'close') return closePanel(); if (b.disabled) return; panelAct(b.dataset.a, b.dataset.v); });
    const at = e => { const r = renderer.domElement.getBoundingClientRect(); this.mouse.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); this.mx = e.clientX; this.my = e.clientY; };
    addEventListener('mousemove', e => { if (this.on) at(e); });
    cv.addEventListener('mousedown', e => { if (!this.on || e.button !== 0) return; at(e); this.hover = this.pick(); this.click(); });
    addEventListener('keydown', e => { if (!this.on || !this.hover || this.hover.chest) return; const k = e.key; if (k >= '1' && k <= '6') { const s = P.inv[this.hover.idx]; if (s) { setHot(+k - 1, s.id); sfx('equip'); G.uiDirty = true; toast(`${ITEMS[s.id].n} na barra (${k})`, s.id); this.refresh(true); } } }, true);
  }
  resize(w, h) { this.cam.aspect = w / Math.max(1, h); this.cam.fov = this.cam.aspect < 1.25 ? 58 : this.cam.aspect < 1.6 ? 48 : 42; this.cam.updateProjectionMatrix(); }
  open(chest) { this.on = true; this.chest = chest || UI.chest || null; UI.chest = this.chest; this.ui.hidden = false; $('shade').hidden = true; this.sig = ''; this.refresh(true); this.anim = 0; }
  close() { if (!this.on) return; this.on = false; this.ui.hidden = true; this.tip.hidden = true; this.det.hidden = true; this.hover = null; }
  model(id) {
    let g = this.geo.get(id); if (g === undefined) { const gb = new GB(); g = itemModel(gb, id) ? { lit: gb.geometry(), glow: gb.glow && gb.glow.geometry() } : null; if (g && g.lit) { g.lit.computeBoundingSphere(); g.r = g.lit.boundingSphere.radius; g.c = g.lit.boundingSphere.center; } this.geo.set(id, g); }
    const grp = new THREE.Group(), inner = new THREE.Group(); grp.add(inner);
    if (g && g.lit) {
      inner.add(new THREE.Mesh(g.lit, materials().lit)); if (g.glow) inner.add(new THREE.Mesh(g.glow, materials().glow));
      const sh = itemShape(id), long = LONG_ITEMS.has(sh) || (g.r > .3); inner.position.set(-g.c.x, -g.c.y, -g.c.z); if (long) { grp.rotation.set(0, .5, Math.PI / 2); }
      grp.userData.base = .5 / Math.max(.06, g.r) * (long ? 1.15 : 1); grp.scale.setScalar(grp.userData.base);
    } else { const tex = new THREE.CanvasTexture(IC(id)); tex.colorSpace = THREE.SRGBColorSpace; const card = new THREE.Mesh(new THREE.BoxGeometry(.66, .03, .66), [0, 0, new THREE.MeshLambertMaterial({ map: tex, color: 0xffffff }), 0, 0, 0].map(m => m || new THREE.MeshLambertMaterial({ color: 0xd8ccb0 }))); grp.add(card); grp.userData.base = 1; grp.userData.card = true; }
    return grp;
  }
  // monta o pano com os itens (só quando o que você carrega muda)
  refresh(force) {
    if (!this.on) return; const inv = P.inv, ch = this.chest, sig = JSON.stringify(inv.map(s => [s.id, s.n, s.dur | 0])) + '|' + (ch ? JSON.stringify(ch.inv.map(s => [s.id, s.n])) : '') + '|' + UI.sel + '|' + P.hot.join() + P.armor + P.pack;
    this.header(); this.detail(); if (!force && sig === this.sig) return; this.sig = sig;
    for (const m of this.mats) { this.scene.remove(m); } this.mats = []; this.items.clear();
    const MW2 = ch ? 7.0 : 11.2, MH2 = 6.6, mx = ch ? -2.35 : 0;
    const zx = ch ? [.2, .5, .8] : [1 / 6, .5, 5 / 6];
    // lugares do que está vestido: canto de baixo, à esquerda
    const padAt = i => [mx - MW2 / 2 + .85 + i * 1.25, .4 + MH2 / 2 - 1.05], padTex = ['armor', 'pack'].map((sl, i) => { const [px, pz] = padAt(i); return [(px - (mx - MW2 / 2)) / MW2, (pz - (.4 - MH2 / 2)) / MH2, .45 / MW2, sl === 'armor' ? 'ROUPA' : 'BOLSA']; });
    const mat = new THREE.Mesh(new THREE.PlaneGeometry(MW2, MH2).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: clothTexture(1400, 820, 'MOCHILA', ZONES.map((z, i) => [z[0], zx[i]]), padTex) })); mat.position.set(mx, 0, .4); this.scene.add(mat); this.mats.push(mat);
    // o que vai em cada área
    const zone = [[], [], []]; inv.forEach((s, i) => { const it = ITEMS[s.id]; if (!it) return; const z = ZONES.findIndex(zz => zz[1](it)); zone[z].push(i); });
    zone.forEach((list, z) => {
      const x0 = mx - MW2 / 2 + MW2 * zx[z], cols = ch ? 2 : 3, cell = Math.min(1.16, (MW2 / 3 - .35) / cols), rows = Math.ceil(list.length / cols), cz = Math.min(cell, (MH2 - 2.3 - (z === 0 ? 1.4 : .3)) / Math.max(1, rows));
      list.forEach((idx, k) => { const s = inv[idx], c = k % cols, r = (k / cols) | 0, x = x0 + (c - (cols - 1) / 2) * cell, zz = -MH2 / 2 + 1.95 + r * cz + .4; this.place(s, x, zz, { idx, k: Math.min(1, cell / 1.1, cz / 1.0) }); });
    });
    // equipados: bordados no canto de cima
    ['armor', 'pack'].forEach((slot, i) => { const id = P[slot], [px, pz] = padAt(i); if (id) this.place({ id, n: 1 }, px, pz, { slot }); });
    // baú ou porta-malas, no pano da direita
    if (ch) {
      const cm = new THREE.Mesh(new THREE.PlaneGeometry(4.0, MH2).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: clothTexture(820, 1340, ch === G.car ? 'PORTA-MALAS' : 'BAÚ'), color: 0xc8b8a0 })); cm.position.set(3.55, 0, .4); this.scene.add(cm); this.mats.push(cm);
      ch.inv.forEach((s, k) => { const c = k % 3, r = (k / 3) | 0; this.place(s, 3.55 + (c - 1) * 1.1, -MH2 / 2 + 1.6 + r * Math.min(1.05, (MH2 - 2.1) / Math.max(1, Math.ceil(ch.inv.length / 3))) + .4, { idx: k, chest: true }); });
    }
  }
  place(s, x, z, info) {
    const it = ITEMS[s.id], g = this.model(s.id), grp = new THREE.Group(); grp.position.set(x, 0, z); grp.add(g); if (info.k && info.k < 1) grp.scale.setScalar(Math.max(.55, info.k)); g.position.y = g.userData.card ? .02 : .12;
    // pilhas maiores aparecem com mais de um exemplar
    if (s.n > 1 && !g.userData.card) for (let i = 1; i < Math.min(3, s.n); i++) { const c = this.model(s.id); c.position.set(.12 * i, .1, -.1 * i); c.rotation.y += i * .4; grp.add(c); }
    if (s.n > 1) { const l = label('×' + s.n); l.position.set(.32, .3, .3); grp.add(l); }
    const hk = P.hot.indexOf(s.id); if (!info.chest && hk >= 0 && !info.slot) { const l = label(String(hk + 1), '#ffd23e', 30); l.scale.set(.42, .21, 1); l.position.set(-.34, .3, -.3); grp.add(l); }
    if (it && it.dur && s.dur !== undefined) { const k = clamp(s.dur / it.dur, 0, 1), bar = new THREE.Mesh(new THREE.PlaneGeometry(.6 * k, .06).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: k > .5 ? 0x6fae72 : k > .2 ? 0xd9b36c : 0xd0584e })); bar.position.set(-.3 + .3 * k, .01, .42); grp.add(bar); }
    const sel = !info.chest && !info.slot && info.idx === UI.sel;
    const ring = new THREE.Mesh(new THREE.RingGeometry(.4, .47, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: sel ? 0xffd23e : 0xd9b36c, transparent: true, opacity: sel ? .9 : 0 })); ring.position.y = .012; grp.add(ring);
    grp.userData = Object.assign({ ring, g, s, sel }, info); this.items.add(grp);
  }
  header() {
    const w = invWeight(), cap = capacity(), sl = packSlots(), used = P.inv.length;
    this.ui.querySelector('.wb').innerHTML = `${ih('u_weight')} ${w.toFixed(1)} / ${cap} kg${w > cap ? ' <em>pesada demais</em>' : ''}`; this.ui.querySelector('.sb').innerHTML = `${ih('u_bag')} ${used} / ${sl} espaços${used >= sl ? ' <em>cheia</em>' : ''}`;
    this.ui.querySelector('.mh b').textContent = this.chest ? (this.chest === G.car ? 'Mochila e porta-malas' : 'Mochila e baú') : 'Mochila';
  }
  detail() { const s = P.inv[UI.sel]; if (!s || this.chest) { this.det.hidden = true; return; } this.det.hidden = false; this.det.innerHTML = itemDetail(s); }
  pick() { this.ray.setFromCamera(this.mouse, this.cam); const hits = this.ray.intersectObjects(this.items.children, true); for (const h of hits) { let o = h.object; while (o && o.parent !== this.items) o = o.parent; if (o) return o; } return null; }
  click() {
    const o = this.hover; if (!o) { if (UI.sel >= 0) { UI.sel = -1; this.refresh(true); } return; } const u = o.userData;
    if (u.slot) { panelAct('uneq', u.slot); return; }
    if (this.chest) { panelAct(u.chest ? 'fromchest' : 'tochest', String(u.idx)); return; }
    panelAct('sel', String(u.idx)); sfx('ui');
  }
  render(dt) {
    this.t += dt; this.anim = Math.min(1, (this.anim || 0) + dt * 3.5);
    if (performance.now() - (this.lastSig || 0) > 300) { this.lastSig = performance.now(); this.refresh(false); }
    // passar o mouse levanta o item
    const o = this.pick(); if (o !== this.hover) { this.hover = o; if (o) sfx('ui'); }
    for (const c of this.items.children) { const u = c.userData, on = c === o, k = on ? 1 : 0; u.lift = (u.lift || 0) + (k - (u.lift || 0)) * Math.min(1, dt * 12); u.g.position.y = (u.g.userData.card ? .02 : .12) + u.lift * .32 + (u.sel ? .06 : 0); if (on || u.sel) u.g.rotation.y += dt * 1.2; u.ring.material.opacity = Math.max(u.sel ? .9 : 0, u.lift * .8); }
    if (o) { const u = o.userData, it = ITEMS[u.s.id]; this.tip.hidden = false; this.tip.style.left = (this.mx + 18) + 'px'; this.tip.style.top = (this.my + 12) + 'px'; const txt = `<b>${it.n}</b>${u.s.n > 1 ? ' ×' + u.s.n : ''}<small>${u.slot ? 'Equipado · clique para tirar' : this.chest ? (u.chest ? 'Clique para pegar' : 'Clique para guardar') : (it.d || '')}</small>`; if (this.tip._t !== txt) { this.tip._t = txt; this.tip.innerHTML = txt; } } else this.tip.hidden = true;
    // a câmera desce sobre o pano ao abrir
    const e = 1 - Math.pow(1 - this.anim, 3);
    // com o cartão do item aberto à direita, o pano recua e escorrega para a esquerda
    const W = this.renderer.domElement.clientWidth, H = this.renderer.domElement.clientHeight, want = this.det.hidden ? 0 : Math.min(W * .32, 340); this.side = (this.side || 0) + (want - (this.side || 0)) * Math.min(1, dt * 9); const k = W / Math.max(200, W - this.side);
    this.cam.position.set(0, (8.8 + (1 - e) * 3) * k, .75 + (4.85 + (1 - e) * 2) * k); this.cam.lookAt(0, 0, .75); if (this.side > .5) this.cam.setViewOffset(W, H, this.side / 2, 0, W, H); else if (this.cam.view && this.cam.view.enabled) this.cam.clearViewOffset();
    this.lamp.intensity = 24 + Math.sin(this.t * 9) * .8 + Math.sin(this.t * 3.1) * .6;
    this.renderer.clear(); this.renderer.render(this.scene, this.cam);
  }
}
