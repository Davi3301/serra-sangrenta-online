// ============================================================================
// SERRA SANGRENTA 3D · CRIAÇÃO
// Uma bancada de madeira à luz de um lampião. À esquerda, o caderno de receitas
// (feito à mão ou a estação perto de você). Escolha uma receita: os ingredientes
// aparecem em arco sobre a bancada (verdes se você tem, fantasmas vermelhos se
// falta) e o resultado flutua girando sobre um círculo de luz. Ao criar, os
// ingredientes voam para o centro, sai um clarão com faíscas e o item novo nasce.
// ============================================================================
import * as THREE from '../vendor/three.module.min.js';
import { GB, itemModel, OBJ3, LONG_ITEMS, itemShape } from './modelos.js';
import { materials } from './mundo.js';

function woodTex() {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const x = cv.getContext('2d');
  x.fillStyle = '#5a3c24'; x.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 7; i++) { const y = i * 512 / 7; x.fillStyle = i % 2 ? '#5f4028' : '#553820'; x.fillRect(0, y, 1024, 512 / 7 - 3); x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(0, y + 512 / 7 - 3, 1024, 3); for (let k = 0; k < 60; k++) { x.strokeStyle = `rgba(${Math.random() < .5 ? '30,18,8' : '120,84,50'},${.15 + Math.random() * .2})`; x.lineWidth = 1 + Math.random() * 1.5; x.beginPath(); const yy = y + Math.random() * (512 / 7); x.moveTo(0, yy); x.bezierCurveTo(300, yy + (Math.random() - .5) * 8, 700, yy + (Math.random() - .5) * 8, 1024, yy + (Math.random() - .5) * 6); x.stroke(); } }
  for (let k = 0; k < 18; k++) { const gx = Math.random() * 1024, gy = Math.random() * 512, gr = x.createRadialGradient(gx, gy, 0, gx, gy, 30 + Math.random() * 60); gr.addColorStop(0, 'rgba(10,6,2,.35)'); gr.addColorStop(1, 'rgba(10,6,2,0)'); x.fillStyle = gr; x.fillRect(gx - 90, gy - 90, 180, 180); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function badge(text, ok) {
  const cv = document.createElement('canvas'); cv.width = 160; cv.height = 64; const x = cv.getContext('2d'); x.fillStyle = ok ? 'rgba(20,40,22,.92)' : 'rgba(60,14,18,.92)'; x.beginPath(); x.roundRect(4, 8, 152, 48, 24); x.fill(); x.strokeStyle = ok ? '#6fae72' : '#d0584e'; x.lineWidth = 3; x.stroke();
  x.font = '800 30px Barlow, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = ok ? '#c8f0c8' : '#ffc0b8'; x.fillText(text, 80, 33);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false })); s.scale.set(.62, .25, 1); s.renderOrder = 5; return s;
}

export class Criacao {
  constructor(renderer) {
    this.renderer = renderer; this.on = false; this.t = 0; this.geo = new Map(); this.ings = []; this.fx = []; this.anim = null;
    const s = this.scene = new THREE.Scene(); s.background = new THREE.Color('#09070a'); s.fog = new THREE.Fog(0x09070a, 9, 20);
    this.cam = new THREE.PerspectiveCamera(38, 1, .1, 50); this.cam.position.set(.9, 4.2, 6.4); this.cam.lookAt(.9, .9, 0);
    s.add(new THREE.HemisphereLight(0x8a7a6a, 0x100808, .55));
    this.lamp = new THREE.PointLight(0xffb870, 30, 16, 1.5); this.lamp.position.set(-1.6, 3.4, .6); this.lamp.castShadow = true; s.add(this.lamp);
    this.spot = new THREE.SpotLight(0xfff0d8, 40, 12, .5, .6, 1.3); this.spot.position.set(1.5, 6, 2); this.spot.target.position.set(.9, 1, 0); s.add(this.spot, this.spot.target);
    // a bancada
    const top = new THREE.Mesh(new THREE.BoxGeometry(7.4, .3, 3.6), [0, 0, 1, 0, 0, 0].map(i => i ? new THREE.MeshLambertMaterial({ map: woodTex() }) : new THREE.MeshLambertMaterial({ color: 0x3e2818 }))); top.position.set(.9, .55, 0); top.receiveShadow = true; s.add(top);
    for (const [x, z] of [[-2.5, -1.5], [4.3, -1.5], [-2.5, 1.5], [4.3, 1.5]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(.28, 2.4, .28), new THREE.MeshLambertMaterial({ color: 0x2e1e12 })); l.position.set(x, -.8, z); s.add(l); }
    // coisas da bancada: lampião, ferramentas penduradas, chão
    const gb = new GB(); gb.push(-2.0, .7, -.9); OBJ3.lampiao(gb); gb.pop(); gb.push(3.6, .7, -1.1, .4); OBJ3.estante(gb); gb.pop();
    gb.rod(-1.2, .72, -1.3, -.2, .74, -1.1, .03, '#6e5238'); gb.box(.3, .12, .14, '#77747a', -.15, .7, -1.12); gb.box(.6, .02, .4, '#e8e0d0', 3.2, .71, 1.0, 0, .3); gb.box(.55, .02, .35, '#d8ccb0', 3.25, .73, 1.05, 0, .1);
    const deco = new THREE.Mesh(gb.geometry(), materials().lit); s.add(deco); if (gb.glow) s.add(new THREE.Mesh(gb.glow.geometry(), materials().glow));
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(20, 10), new THREE.MeshLambertMaterial({ color: 0x1a1410 })); wall.position.set(.9, 2, -2.2); s.add(wall);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 12).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x14100c })); floor.position.y = -2; s.add(floor);
    // círculo de luz onde o resultado flutua
    this.halo = new THREE.Mesh(new THREE.RingGeometry(.55, .9, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xd9b36c, transparent: true, opacity: .45, depthWrite: false })); this.halo.position.set(.9, .72, -.2); s.add(this.halo);
    this.halo2 = new THREE.Mesh(new THREE.CircleGeometry(.55, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd890, transparent: true, opacity: .12, depthWrite: false })); this.halo2.position.copy(this.halo.position); s.add(this.halo2);
    this.result = new THREE.Group(); this.result.position.set(.9, 1.7, -.2); s.add(this.result); this.ingG = new THREE.Group(); s.add(this.ingG);
    // poeira no ar
    const N = 140, pg = new THREE.BufferGeometry(), pp = new Float32Array(N * 3); for (let i = 0; i < N; i++) { pp[i * 3] = Math.random() * 8 - 3; pp[i * 3 + 1] = Math.random() * 4; pp[i * 3 + 2] = Math.random() * 4 - 2; } pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); this.dust = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xffe0b0, size: .025, transparent: true, opacity: .5 })); s.add(this.dust);
    // faíscas do clarão
    const sg = new THREE.BufferGeometry(); this.SN = 120; sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.SN * 3), 3)); this.sparks = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffd070, size: .07, transparent: true, depthWrite: false })); this.sparks.visible = false; s.add(this.sparks); this.sv = [];
    // caderno de receitas e cartão da receita (DOM)
    this.ui = document.createElement('div'); this.ui.id = 'cria'; this.ui.hidden = true;
    this.ui.innerHTML = `<div class="book card"><div class="bh"><b>Receitas</b><button class="x" data-c="close">✕</button></div><div class="st"></div><input class="search" placeholder="Buscar receita..." autocomplete="off"><div class="rl"></div></div><div class="rc card"></div><div class="ck">C fecha · Enter cria · Shift+Enter cria tudo que der</div>`;
    document.getElementById('game').appendChild(this.ui);
    this.ui.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b || b.disabled) return; const a = b.dataset.c, v = b.dataset.v; if (a === 'close') return closePanel(); if (a === 'st') { UI.station = v; UI.rq = ''; this.ui.querySelector('.search').value = ''; } if (a === 'r') { UI.rsel = +v; sfx('ui'); } if (a === 'make') return this.make(+v); if (a === 'pin') panelAct('pin'); this.refresh(true); });
    this.ui.querySelector('.search').addEventListener('input', e => { UI.rq = e.target.value; this.refresh(true); });
    addEventListener('keydown', e => { if (!this.on || e.target.tagName === 'INPUT') return; if (e.key === 'Enter') { e.preventDefault(); this.make(e.shiftKey ? 99 : 1); } }, true);
  }
  resize(w, h) { this.cam.aspect = w / Math.max(1, h); this.cam.updateProjectionMatrix(); }
  open() { this.on = true; this.ui.hidden = false; $('shade').hidden = true; this.sig = ''; this.refresh(true); this.openT = 0; }
  close() { if (!this.on) return; this.on = false; this.ui.hidden = true; }
  model(id, ghost) {
    let g = this.geo.get(id); if (g === undefined) { const gb = new GB(); g = itemModel(gb, id) ? { lit: gb.geometry(), glow: gb.glow && gb.glow.geometry() } : null; if (g) { g.lit.computeBoundingSphere(); g.r = g.lit.boundingSphere.radius; g.c = g.lit.boundingSphere.center; } this.geo.set(id, g); }
    const grp = new THREE.Group(), inner = new THREE.Group(); grp.add(inner);
    if (g) { const m = ghost ? new THREE.MeshBasicMaterial({ color: 0xd0584e, transparent: true, opacity: .28, depthWrite: false }) : materials().lit; inner.add(new THREE.Mesh(g.lit, m)); if (g.glow && !ghost) inner.add(new THREE.Mesh(g.glow, materials().glow)); inner.position.set(-g.c.x, -g.c.y, -g.c.z); grp.userData.r = g.r; if (LONG_ITEMS.has(itemShape(id))) inner.rotation.z = Math.PI / 2 * 0; }
    else { const tex = new THREE.CanvasTexture(IC(id)); tex.colorSpace = THREE.SRGBColorSpace; const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: ghost ? .35 : 1 })); sp.scale.set(.7, .7, 1); grp.add(sp); grp.userData.r = .35; }
    return grp;
  }
  list() {
    let st = UI.station || ''; if (st && !nearStation(st)) st = UI.station = '';
    const q = (UI.rq || '').toLowerCase();
    return RECIPES.map((r, i) => [r, i, canCraft(r)]).filter(x => x[0].st === st && (!x[0].flag || G.flags[x[0].flag]) && (typeof recipeKnown !== 'function' || recipeKnown(x[0])) && (!q || ITEMS[x[0].out].n.toLowerCase().includes(q))).sort((a, b) => b[2].ok - a[2].ok);
  }
  refresh(force) {
    if (!this.on) return; const list = this.list(); if (!list.some(x => x[1] === UI.rsel)) UI.rsel = list.length ? list[0][1] : -1;
    const near = STATIONS.filter(nearStation), st = UI.station || '';
    const sig = st + '|' + UI.rq + '|' + UI.rsel + '|' + JSON.stringify(P.inv.map(s => [s.id, s.n])) + '|' + G.pins.join();
    if (!force && sig === this.sig) return; this.sig = sig;
    this.ui.querySelector('.st').innerHTML = [''].concat(STATIONS).map(s => { const ok = !s || near.includes(s); return `<button class="sttab ${s === st ? 'on' : ''}" ${ok ? '' : 'disabled'} data-c="st" data-v="${s}" title="${s ? ITEMS[s].n + (ok ? '' : ': chegue perto de uma para usar') : 'Feito à mão'}">${ih(s || 'u_hand')}</button>`; }).join('');
    this.ui.querySelector('.rl').innerHTML = `<div class="sh">${st ? ITEMS[st].n : 'Feito à mão'} · ${list.filter(x => x[2].ok).length} de ${list.length} prontas</div>` + list.map(([r, i, c]) => { const it = ITEMS[r.out], miss = Object.keys(r.in).filter(k => invCount(k) < r.in[k]).length; return `<button class="rr ${c.ok ? 'can' : ''} ${i === UI.rsel ? 'on' : ''}" data-c="r" data-v="${i}">${ih(r.out)}<span><b>${it.n}${r.n > 1 ? ' ×' + r.n : ''}</b><small>${c.ok ? 'Pronto para criar' : !c.eng ? 'Requer Engenharia ' + r.eng : miss ? `Falta${miss > 1 ? 'm' : ''} ${miss} ingrediente${miss > 1 ? 's' : ''}` : 'Chegue perto da estação'}</small></span>${G.pins.includes(i) ? '<em>📌</em>' : ''}</button>`; }).join('') || '<p class="hint">Nenhuma receita aqui ainda. Leia livros e repare nos materiais novos para descobrir mais.</p>';
    const on = this.ui.querySelector('.rr.on'); if (on && force) on.scrollIntoView({ block: 'nearest' });
    // cartão da receita
    const r = RECIPES[UI.rsel], rc = this.ui.querySelector('.rc');
    if (!r) { rc.innerHTML = '<p class="hint">Escolha uma receita no caderno.</p>'; this.setRecipe(null); return; }
    const it = ITEMS[r.out], c = canCraft(r), mx = maxCraft(r), pin = G.pins.includes(UI.rsel);
    rc.innerHTML = `<h3>${ih(r.out)} ${it.n}${r.n > 1 ? ' <small>×' + r.n + '</small>' : ''}</h3><p>${it.d || ''}</p>
      <div class="ing">${Object.keys(r.in).map(k => { const have = invCount(k), ok = have >= r.in[k]; return `<span class="${ok ? 'ok' : 'no'}">${ih(k)} ${ITEMS[k].n} <b>${have}/${r.in[k]}</b></span>`; }).join('')}</div>
      ${r.st ? `<p class="need ${c.st ? 'ok' : 'no'}">${ih(r.st)} ${ITEMS[r.st].n}${c.st ? ' por perto' : ': chegue perto de uma'}</p>` : ''}${r.eng ? `<p class="need ${c.eng ? 'ok' : 'no'}">Requer Engenharia ${r.eng}</p>` : ''}
      <div class="bt"><button class="btn" data-c="make" data-v="1" ${c.ok ? '' : 'disabled'}>Criar</button><button class="btn sec" data-c="make" data-v="99" ${mx > 1 ? '' : 'disabled'}>Criar ${mx > 1 ? '×' + mx : 'tudo'}</button><button class="btn sec sm" data-c="pin">${pin ? 'Desafixar' : 'Fixar'}</button></div>`;
    this.setRecipe(r);
  }
  // monta a receita na bancada
  setRecipe(r) {
    const key = r ? RECIPES.indexOf(r) + ':' + JSON.stringify(Object.keys(r.in).map(k => invCount(k) >= r.in[k])) : ''; if (key === this.rkey && !this.anim) return; this.rkey = key;
    this.result.clear(); this.ingG.clear(); this.ings = []; if (!r) return;
    const res = this.model(r.out); res.scale.setScalar(.55 / Math.max(.05, res.userData.r)); this.result.add(res); this.result.userData.base = res.scale.x;
    const ks = Object.keys(r.in), n = ks.length;
    ks.forEach((k, i) => {
      const ok = invCount(k) >= r.in[k], a = n === 1 ? 0 : (i / (n - 1) - .5) * 2.1, x = .9 + Math.sin(a) * 2.2, z = -.2 + Math.cos(a) * 1.25, m = this.model(k, !ok);
      m.scale.setScalar(.3 / Math.max(.05, m.userData.r)); const holder = new THREE.Group(); holder.position.set(x, .95, z); holder.add(m); const b = badge(`${invCount(k)}/${r.in[k]}`, ok); b.position.set(0, .48, .1); holder.add(b);
      holder.userData = { home: holder.position.clone(), ph: i * 1.3 }; this.ingG.add(holder); this.ings.push(holder);
    });
  }
  make(times) {
    const r = RECIPES[UI.rsel]; if (!r || this.anim) return; if (!canCraft(r).ok) { sfx('ui'); toast('Faltam ingredientes ou a estação.', 'u_x'); return; }
    this.anim = { t: 0, times, i: UI.rsel }; sfx('pick');
  }
  burst() { this.sparks.visible = true; this.sv = []; const p = this.sparks.geometry.attributes.position; for (let i = 0; i < this.SN; i++) { const a = Math.random() * 6.28, e = Math.random() * 1.4, sp = 1.5 + Math.random() * 3; this.sv.push([Math.cos(a) * Math.cos(e) * sp, Math.sin(e) * sp + 1, Math.sin(a) * Math.cos(e) * sp]); p.setXYZ(i, .9, 1.4, -.2); } p.needsUpdate = true; this.sparkT = 0; }
  render(dt) {
    this.t += dt; this.openT = Math.min(1, (this.openT || 0) + dt * 2.5);
    if (performance.now() - (this.lastSig || 0) > 300) { this.lastSig = performance.now(); this.refresh(false); }
    const e = 1 - Math.pow(1 - this.openT, 3); this.cam.position.set(.9 + (1 - e) * 1.5, 4.2 + (1 - e) * 1.2, 6.4 + (1 - e) * 1.5); this.cam.lookAt(.9, .9, 0);
    // resultado flutuando e girando; ingredientes respirando
    const A = this.anim; let pull = 0;
    if (A) { A.t += dt; pull = clamp(A.t / .55, 0, 1); if (A.t > .55 && !A.done) { A.done = true; craft(A.i, A.times); this.burst(); this.flashT = 1; } if (A.t > 1.1) { this.anim = null; this.rkey = ''; G.uiDirty = true; this.refresh(true); } }
    const rb = this.result.userData.base || 1, pop = A && A.done ? 1 + Math.sin(clamp((A.t - .55) / .5, 0, 1) * Math.PI) * .45 : 1;
    this.result.position.y = 1.7 + Math.sin(this.t * 1.8) * .08; this.result.rotation.y += dt * .9; this.result.children.forEach(c => c.scale.setScalar(rb * pop));
    this.ings.forEach((h, i) => { const u = h.userData, k = pull * pull; h.position.lerpVectors(u.home, new THREE.Vector3(.9, 1.6, -.2), k); h.position.y += Math.sin(this.t * 2 + u.ph) * .04 * (1 - k) + Math.sin(k * Math.PI) * .6; h.rotation.y += dt * (.6 + k * 8); h.scale.setScalar(1 - k * .85); });
    this.halo.material.opacity = .35 + Math.sin(this.t * 2.4) * .1 + (this.flashT || 0) * .5; this.halo.rotation.y += dt * .3; this.halo2.material.opacity = .1 + (this.flashT || 0) * .5;
    this.flashT = Math.max(0, (this.flashT || 0) - dt * 1.6); this.spot.intensity = 40 + (this.flashT || 0) * 120;
    if (this.sparks.visible) { this.sparkT += dt; const p = this.sparks.geometry.attributes.position; for (let i = 0; i < this.SN; i++) { const v = this.sv[i]; v[1] -= dt * 5; p.setXYZ(i, p.getX(i) + v[0] * dt, Math.max(.72, p.getY(i) + v[1] * dt), p.getZ(i) + v[2] * dt); } p.needsUpdate = true; this.sparks.material.opacity = Math.max(0, 1 - this.sparkT / .9); if (this.sparkT > .9) this.sparks.visible = false; }
    const dp = this.dust.geometry.attributes.position; for (let i = 0; i < dp.count; i++) { let y = dp.getY(i) + dt * .06; if (y > 4) y = 0; dp.setY(i, y); dp.setX(i, dp.getX(i) + Math.sin(this.t + i) * dt * .02); } dp.needsUpdate = true;
    this.lamp.intensity = 28 + Math.sin(this.t * 9) * 1.2 + Math.sin(this.t * 3.7) * .8;
    this.renderer.clear(); this.renderer.render(this.scene, this.cam);
  }
}
