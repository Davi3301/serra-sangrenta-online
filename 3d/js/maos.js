// ============================================================================
// SERRA SANGRENTA 3D · MÃOS (primeira pessoa)
// Uma cena pequena desenhada por cima do mundo: os braços do seu personagem e o
// item da barra. Os movimentos leem o estado da simulação: golpe (P.swing),
// arco (P.draw), tiro (P.flash), recarga (P.reload), bloqueio, ações.
// ============================================================================
import * as THREE from '../vendor/three.module.min.js';
import { GB, itemModel, itemShape, P_BOXC, P_ICO } from './modelos.js';
import { materials } from './mundo.js';

const mk = (geo, col, sx, sy, sz, x, y, z) => { const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: col, flatShading: true })); m.scale.set(sx, sy, sz); m.position.set(x, y, z); return m; };
export class Maos {
  constructor() {
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(55, 1, .01, 10);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x404040, 1); this.dir = new THREE.DirectionalLight(0xffffff, .8); this.dir.position.set(-.5, 1, .6); this.pt = new THREE.PointLight(0xffa860, 0, 3, 1); this.pt.position.set(.3, .1, -.4);
    this.scene.add(this.hemi, this.dir, this.pt);
    this.R = new THREE.Group(); this.L = new THREE.Group(); this.scene.add(this.R, this.L);
    this.armR = this.arm(); this.armL = this.arm(); this.R.add(this.armR.g); this.L.add(this.armL.g);
    this.hold = new THREE.Group(); this.armR.hand.add(this.hold); this.holdL = new THREE.Group(); this.armL.hand.add(this.holdL);
    this.cur = null; this.geo = new Map(); this.t = 0; this.lookSkin = ''; this.recoil = 0; this.swayX = 0; this.swayY = 0; this.lastYaw = 0; this.lastPitch = 0;
  }
  arm() { const g = new THREE.Group(), sleeve = mk(P_BOXC(), '#5a3a34', .07, .07, .2, 0, 0, .1), fore = mk(P_BOXC(), '#c8a288', .055, .055, .16, 0, 0, -.08), hand = new THREE.Group(); hand.position.set(0, 0, -.18); const fist = mk(P_ICO(), '#c8a288', .04, .036, .045, 0, 0, 0); hand.add(fist); g.add(sleeve, fore, hand); return { g, sleeve, fore, hand, fist }; }
  skin() { const lk = P.look || {}, s = lk.skin || '#c8a288', sh = lk.shirt || '#5a3a34', key = s + sh + (P.armor || ''); if (key === this.lookSkin) return; this.lookSkin = key; const arm = P.armor && ITEMS[P.armor] ? ITEMS[P.armor].ic.split('|')[1] : sh; for (const a of [this.armR, this.armL]) { a.fore.material.color.set(s); a.fist.material.color.set(s); a.sleeve.material.color.set(arm || sh); } }
  setItem(id) {
    if (id === this.cur) return; this.cur = id; this.hold.clear(); this.holdL.clear(); if (!id) return;
    let g = this.geo.get(id); if (g === undefined) { const gb = new GB(); g = itemModel(gb, id) ? { lit: gb.geometry(), glow: gb.glow && gb.glow.geometry() } : null; this.geo.set(id, g); }
    const grp = new THREE.Group(); if (g && g.lit) { grp.add(new THREE.Mesh(g.lit, materials().plain)); if (g.glow) grp.add(new THREE.Mesh(g.glow, materials().glow)); }
    else { const tex = new THREE.CanvasTexture(IC(id)); tex.colorSpace = THREE.SRGBColorSpace; const pl = new THREE.Mesh(new THREE.PlaneGeometry(.16, .16), new THREE.MeshBasicMaterial({ map: tex, transparent: true })); pl.position.set(0, .06, 0); grp.add(pl); }
    const it = ITEMS[id], sh = itemShape(id);
    // como cada tipo fica na mão (os modelos nascem "em pé", com o cabo para baixo)
    if (it.kind === 'gun' || sh === 'crossbow') { grp.rotation.set(0, Math.PI, 0); grp.position.set(0, -.04, 0); grp.scale.setScalar(sh === 'crossbow' ? 1 : 1.1); }
    else if (it.kind === 'bow') { this.holdL.add(grp); grp.rotation.set(0, Math.PI / 2, 0); grp.scale.setScalar(.75); return; }
    else if (it.t === 'melee' || sh === 'torch' || sh === 'axe' || sh === 'pick') { grp.rotation.set(-.55, 0, .15); grp.position.set(0, -.05, .02); grp.scale.setScalar(sh === 'spear' ? .55 : .62); }
    else { grp.rotation.set(-.4, .3, 0); grp.position.set(0, .02, -.03); grp.scale.setScalar(1.3); }
    this.hold.add(grp);
  }
  render(renderer, dt, mainCam, hemi, sun, torchK, tcol) { this.pose(renderer, dt, mainCam, hemi, sun, torchK, tcol); renderer.clearDepth(); renderer.render(this.scene, this.cam); }
  pose(renderer, dt, mainCam, hemi, sun, torchK, tcol) {
    this.t += dt; this.skin();
    const it = P.driving || P.manning ? null : curItem(); this.setItem(it ? it.id : null);
    const W2 = renderer.domElement.clientWidth, H2 = renderer.domElement.clientHeight; this.cam.aspect = W2 / Math.max(1, H2); this.cam.updateProjectionMatrix();
    this.hemi.color.copy(hemi.color); this.hemi.groundColor.copy(hemi.groundColor); this.hemi.intensity = hemi.intensity * 1.1 + .05; this.dir.color.copy(sun.color); this.dir.intensity = sun.intensity * .6; this.pt.intensity = torchK * .6; if (tcol) this.pt.color.copy(tcol);
    // balanço: andar, respirar e um atraso leve ao virar a câmera
    const yaw = mainCam.rotation.y, pitch = mainCam.rotation.x; this.swayX += ((this.lastYaw - yaw) * 2 - this.swayX) * Math.min(1, dt * 10); this.swayY += ((pitch - this.lastPitch) * 2 - this.swayY) * Math.min(1, dt * 10); this.lastYaw = yaw; this.lastPitch = pitch;
    const walk = P.moving ? (P.walkT || 0) : 0, bx = Math.cos(walk * .5) * .012 + clamp(this.swayX, -.05, .05), by = Math.abs(Math.sin(walk * .5)) * -.014 + Math.sin(this.t * 1.6) * .004 + clamp(this.swayY, -.05, .05);
    if (P.flash > 0) this.recoil = 1; this.recoil = Math.max(0, this.recoil - dt * 6);
    // braço direito
    const R = this.R, L = this.L; R.position.set(.3 + bx, -.3 + by, -.46); R.rotation.set(.12, .28, 0); L.position.set(-.3 + bx, -.34 + by, -.46); L.rotation.set(.1, -.28, 0); L.visible = false;
    const sw = P.swing, kind = it ? (it.kind || it.t) : 'fist';
    if (!it) { L.visible = true; R.position.y += -.04; L.position.set(-.26 + bx, -.31 + by, -.42); if (sw) { const k = sw.t / sw.dur, p = k < .35 ? -k / .35 : Math.sin((k - .35) / .65 * Math.PI); R.position.z += -p * .2; R.position.x -= p * .08; } }
    else if (it.kind === 'gun') { R.position.set(.2 + bx, -.2 + by, -.38); R.rotation.set(this.recoil * .25, 0, 0); R.position.z += this.recoil * .06; L.visible = true; L.position.set(.04 + bx, -.24 + by, -.5); L.rotation.set(.2, .5, 0); }
    else if (it.kind === 'bow') { L.visible = true; L.position.set(-.05 + bx, -.18 + by, -.5); L.rotation.set(0, 0, 0); const d = P.draw || 0; R.position.set(.02 + bx, -.17 + by, -.45 + d * .16); R.rotation.set(0, 0, 0); }
    else if (P.blocking) { R.position.set(.1 + bx, -.18 + by, -.42); R.rotation.set(.2, .2, 1.35); }
    else if (sw && it.t === 'melee') { const k = clamp(sw.t / sw.dur, 0, 1), wind = k < .3 ? k / .3 : 1, hit = k < .3 ? 0 : (k - .3) / .7, e = hit * hit * (3 - 2 * hit); R.rotation.set(-.6 * wind + 1.9 * e, .2 - .9 * e, -.3 * wind + .9 * e); R.position.x += .05 * wind - .22 * e; R.position.y += .08 * wind - .05 * e; }
    else if (it.light) { R.position.y += .05; R.rotation.set(-.1, 0, -.1); }
    if (P.reload) { const k = P.reload.t / P.reload.dur; R.position.y -= Math.sin(k * Math.PI) * .12; R.rotation.x -= Math.sin(k * Math.PI) * .6; }
    if (P.action) { R.position.y += Math.sin(this.t * 8) * .015 - .04; }
  }
}
