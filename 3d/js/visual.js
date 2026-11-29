// ============================================================================
// SERRA SANGRENTA 3D · VISUAL
// O que deixa o vale bonito e sombrio sem pesar: textura de ruído no chão e nas
// coisas (nada de cor chapada), folhas e grama balançando com o vento, água com
// ondas e reflexo do céu, grama de verdade perto de você, cinzas e vagalumes no
// ar, e o acabamento da imagem (brilho no fogo e nos olhos, cores frias e
// apagadas, vinheta e granulado de filme).
// ============================================================================
import * as THREE from '../vendor/three.module.min.js';
import { EffectComposer } from '../vendor/addons/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../vendor/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../vendor/addons/postprocessing/OutputPass.js';
import { ShaderPass } from '../vendor/addons/postprocessing/ShaderPass.js';

// valores que mudam a cada quadro, divididos por todos os materiais
export const U3 = { uTime: { value: 0 }, uWind: { value: 1 }, uDetail: { value: 1 }, uSky: { value: new THREE.Color() } };

// coisas que brilham (olhos, fogo, fendas): mais fortes quando há bloom, para o brilho vazar
const GLOWS = []; let glowK = 1;
export function regGlow(m) { m.userData.base = m.color.clone(); m.color.copy(m.userData.base).multiplyScalar(glowK); GLOWS.push(m); return m; }
export function setGlowK(k) { glowK = k; for (const m of GLOWS) m.color.copy(m.userData.base).multiplyScalar(k); }

export const NOISE = `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
`;

// ---------------------------------------------------------------------------
// materiais do mundo: ruído de detalhe (chão, paredes, troncos) e vento nas folhas
// ---------------------------------------------------------------------------
export function patchWorld(mat, kind) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = U3.uTime; sh.uniforms.uWind = U3.uWind; sh.uniforms.uDetail = U3.uDetail;
    const wind = kind === 'lit' ? `
      #ifdef USE_COLOR
      { float leaf = step(color.r * 1.12, color.g) * step(color.b * 1.02, color.g); vLeaf = leaf;
        float ph = uTime * 1.7 + wp0.x * .55 + wp0.z * .43;
        transformed.x += (sin(ph) + .45 * sin(ph * 2.7 + 1.3)) * .028 * leaf * uWind;
        transformed.z += cos(ph * .83 + .7) * .022 * leaf * uWind; }
      #endif` : '';
    sh.vertexShader = 'uniform float uTime; uniform float uWind; varying vec3 vWP; varying float vLeaf;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 wp0 = modelMatrix * vec4(transformed, 1.0); vWP = wp0.xyz; vLeaf = 0.;${wind}`);
    const det = kind === 'ground'
      ? `float g1 = vn(vWP.xz * 5.3), g2 = vn(vWP.xz * 1.15 + 3.1), g3 = vn(vWP.xz * .19 + 9.7), g4 = vn(vWP.xz * 13.7 + 1.9);
         diffuseColor.rgb *= mix(1., mix(.8, 1.1, g1) * mix(.84, 1.1, g2) * mix(.86, 1.08, g3) * mix(.92, 1.05, g4), uDetail);`
      : `float n1 = vn(vWP.xz * 3.1 + vWP.y * 2.3), n2 = vn(vWP.zx * .37 + vWP.y * .2 + 11.), n3 = vn(vec2(vWP.x + vWP.z, vWP.y) * 7.3);
         diffuseColor.rgb *= mix(1., mix(.84, 1.08, n1) * mix(.9, 1.06, n2) * mix(.93, 1.04, n3), uDetail);`;
    // folhas encostadas na câmera somem em pontilhado (não dá para enfiar a cabeça na copa)
    const fade = kind === 'lit' ? 'if (vLeaf > .5 && h21(floor(gl_FragCoord.xy)) > smoothstep(1.05, 1.5, length(vWP - cameraPosition))) discard;' : '';
    sh.fragmentShader = 'uniform float uDetail; varying vec3 vWP; varying float vLeaf;\n' + NOISE + sh.fragmentShader.replace('#include <color_fragment>', `${fade}
      #include <color_fragment>
      { ${det} }`);
  };
  mat.customProgramCacheKey = () => 'ss3-' + kind;
  return mat;
}

// água: ondas que andam, brilho do sol e da lua, reflexo do céu nas bordas
export function waterMaterial() {
  const m = new THREE.MeshPhongMaterial({ color: 0x1b3640, specular: 0x7a8c98, shininess: 70, transparent: true, opacity: .84, depthWrite: false, emissive: 0x05101a });
  m.onBeforeCompile = sh => {
    sh.uniforms.uTime = U3.uTime; sh.uniforms.uSky = U3.uSky;
    sh.vertexShader = 'varying vec3 vWP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'uniform float uTime; uniform vec3 uSky; varying vec3 vWP; float frW;\n' + NOISE + sh.fragmentShader
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec2 q = vWP.xz; float t = uTime;
          float a = vn(q * 1.7 + vec2(t * .35, t * .2)) - vn(q * 1.7 + vec2(-t * .25, t * .31) + 5.);
          float b = vn(q * 3.4 + vec2(t * .5, -t * .4) + 9.) - vn(q * 2.9 + vec2(t * .3, t * .45) + 2.);
          vec3 nw = normalize(vec3(a * .5 + b * .28, 1., b * .5 - a * .22));
          normal = normalize((viewMatrix * vec4(nw, 0.)).xyz);
          frW = pow(1. - abs(dot(normalize(vViewPosition), normal)), 4.);
          diffuseColor.a = mix(diffuseColor.a, 1., frW * .7); }`)
      .replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, uSky, frW * .55);\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'ss3-water';
  return m;
}

// ---------------------------------------------------------------------------
// grama de verdade perto de você (folhas finas que balançam), só nos níveis altos
// ---------------------------------------------------------------------------
const GRASSY = () => new Set([T.GRASS, T.FOREST]);
export class Grama {
  constructor(scene) {
    this.scene = scene; this.max = 0; this.mesh = null; this.cx = -999; this.cz = -999; this.key = '';
    // uma folha: três triângulos que afinam até a ponta; a cor vai do pé escuro à ponta clara
    const w = .06, h = 1;
    const pos = [-w, 0, 0, w, 0, 0, -w * .55, h * .55, 0, w, 0, 0, w * .55, h * .55, 0, -w * .55, h * .55, 0, -w * .55, h * .55, 0, w * .55, h * .55, 0, 0, h, 0];
    const col = [], nrm = []; for (let i = 0; i < pos.length; i += 3) { const k = pos[i + 1]; col.push(.2 + .34 * k, .28 + .38 * k, .17 + .2 * k); nrm.push(0, 1, 0); }
    this.geo = new THREE.BufferGeometry(); this.geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); this.geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); this.geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    this.mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.mat.onBeforeCompile = sh => {
      sh.uniforms.uTime = U3.uTime; sh.uniforms.uWind = U3.uWind;
      sh.vertexShader = 'uniform float uTime; uniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]); float ph = uTime * 2.1 + ip.x * .7 + ip.z * .5;
          float bend = position.y * position.y; vec3 wo = vec3((sin(ph) * .5 + sin(ph * 2.3 + ip.z) * .25 + .3) * .1, 0., cos(ph * .8) * .05) * bend * uWind;
          mat3 im = mat3(instanceMatrix); transformed += (transpose(im) * wo) / max(.0001, dot(im[0], im[0])); }`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', this.chunk);
    };
    this.mat.customProgramCacheKey = () => 'ss3-grass';
    this.chunk = THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''); // os dois lados da folha recebem a mesma luz
  }
  setQuality(q) {
    const max = q.grass || 0; if (max === this.max) return; this.max = max; this.key = '';
    if (this.mesh) { this.scene.remove(this.mesh); this.mesh.dispose(); this.mesh = null; }
    if (!max) return;
    this.mesh = new THREE.InstancedMesh(this.geo, this.mat, max); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.receiveShadow = true;
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); this.scene.add(this.mesh);
  }
  update(X, Z, q, groundY) {
    if (!this.mesh) return; const R = q.grassR, per = q.grassN;
    if (Math.hypot(X - this.cx, Z - this.cz) < 1.6 && this.key === tilesSig()) return;
    this.cx = X; this.cz = Z; this.key = tilesSig();
    const m = this.mesh.instanceMatrix.array, c = this.mesh.instanceColor.array, gs = GRASSY(); let n = 0;
    const x0 = Math.max(0, Math.floor(X - R)), x1 = Math.min(MW - 1, Math.ceil(X + R)), z0 = Math.max(0, Math.floor(Z - R)), z1 = Math.min(MH - 1, Math.ceil(Z + R));
    outer: for (let tz = z0; tz <= z1; tz++) for (let tx = x0; tx <= x1; tx++) {
      const t = W.tiles[tz * MW + tx]; if (!gs.has(t) || W.bst[tz * MW + tx]) continue;
      const d = Math.hypot(tx + .5 - X, tz + .5 - Z); if (d > R) continue; const fade = clamp((R - d) / 4, 0, 1);
      const cnt = t === T.FOREST ? per - 1 : per;
      for (let i = 0; i < cnt; i++) {
        if (n >= this.max) break outer;
        const r1 = hash2(tx * 7 + i, tz * 3 - i, 11), r2 = hash2(tx - i * 5, tz + i * 13, 23), r3 = hash2(tx + i, tz + i, 37), x = tx + r1, z = tz + r2;
        const s = (.17 + r3 * .19) * fade * (t === T.FOREST ? .85 : 1), a = r3 * 6.283, ca = Math.cos(a), sa = Math.sin(a), y = groundY(x, z);
        if (y < -.1) continue; const o = n * 16;
        m[o] = ca * s; m[o + 1] = 0; m[o + 2] = -sa * s; m[o + 3] = 0; m[o + 4] = 0; m[o + 5] = s * (.9 + r1 * .75); m[o + 6] = 0; m[o + 7] = 0; m[o + 8] = sa * s; m[o + 9] = 0; m[o + 10] = ca * s; m[o + 11] = 0; m[o + 12] = x; m[o + 13] = y; m[o + 14] = z; m[o + 15] = 1;
        const k = .75 + r2 * .35, dry = r1 > .82 ? 1 : 0; c[n * 3] = (dry ? 1.05 : .62) * k; c[n * 3 + 1] = (dry ? .95 : .78) * k; c[n * 3 + 2] = (dry ? .6 : .52) * k; n++;
      }
    }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true;
  }
}
let tsig = '', tsigT = 0; function tilesSig() { const now = performance.now(); if (now - tsigT > 1500) { tsigT = now; tsig = (W.tiles ? W.tiles.length : 0) + ':' + Object.keys(G.builds || {}).length; } return tsig; }

// ---------------------------------------------------------------------------
// coisas no ar: cinzas e esporos de dia, vagalumes à noite
// ---------------------------------------------------------------------------
export class Ar {
  constructor(scene) {
    this.n = 160; const pos = new Float32Array(this.n * 3), col = new Float32Array(this.n * 3); this.v = [];
    for (let i = 0; i < this.n; i++) { pos[i * 3] = (Math.random() - .5) * 18; pos[i * 3 + 1] = Math.random() * 5; pos[i * 3 + 2] = (Math.random() - .5) * 18; this.v.push({ ph: Math.random() * 6.28, sp: .3 + Math.random() * .7, fly: Math.random() < .35 }); }
    this.geo = new THREE.BufferGeometry(); this.geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); this.geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const dot = document.createElement('canvas'); dot.width = dot.height = 32; const x = dot.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32);
    this.mat = new THREE.PointsMaterial({ size: .045, map: new THREE.CanvasTexture(dot), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: true });
    this.pts = new THREE.Points(this.geo, this.mat); this.pts.frustumCulled = false; scene.add(this.pts); this.t = 0;
  }
  update(dt, cam, dk, indoor, on) {
    this.pts.visible = on && indoor < .5; if (!this.pts.visible) return; this.t += dt;
    const p = this.geo.attributes.position.array, c = this.geo.attributes.color.array, cx = cam.position.x, cy = cam.position.y, cz = cam.position.z, night = dk > .55;
    for (let i = 0; i < this.n; i++) {
      const v = this.v[i], j = i * 3; let x = p[j], y = p[j + 1], z = p[j + 2];
      if (night && v.fly) { x += Math.sin(this.t * v.sp * 1.3 + v.ph) * dt * .6; y += Math.sin(this.t * v.sp * 2.1 + v.ph * 2) * dt * .35; z += Math.cos(this.t * v.sp + v.ph) * dt * .6; }
      else { x += (Math.sin(this.t * .3 + v.ph) * .15 + .12) * dt; y -= (.06 + v.sp * .08) * dt; z += Math.cos(this.t * .27 + v.ph) * .12 * dt; }
      // fica sempre numa caixa em volta da câmera
      if (x - cx > 9) x -= 18; else if (x - cx < -9) x += 18; if (z - cz > 9) z -= 18; else if (z - cz < -9) z += 18; if (y < cy - 1.4) y += 4.6; else if (y > cy + 3.2) y -= 4.6;
      p[j] = x; p[j + 1] = y; p[j + 2] = z;
      if (night && v.fly) { const b = Math.max(0, Math.sin(this.t * v.sp * 2.4 + v.ph * 3)) * 2.4; c[j] = .75 * b; c[j + 1] = 1.0 * b; c[j + 2] = .35 * b; }
      else { const b = night ? .04 : .15; c[j] = b; c[j + 1] = b * .96; c[j + 2] = b * .92; }
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.color.needsUpdate = true;
  }
}

// ---------------------------------------------------------------------------
// acabamento da imagem: brilho (bloom), tom de cinema e o filtro sombrio
// ---------------------------------------------------------------------------
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uVig: { value: .5 }, uGrain: { value: .045 }, uDesat: { value: .28 }, uRed: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uVig, uGrain, uDesat, uRed; varying vec2 vUv;
    void main(){
      vec3 col = texture2D(tDiffuse, vUv).rgb; float l = dot(col, vec3(.299, .587, .114));
      col = mix(col, vec3(l), uDesat);                                   // cores apagadas
      col = mix(col * vec3(.88, .98, 1.02) + vec3(.0, .012, .022), col * vec3(1.04, .98, .9), smoothstep(.25, .85, l)); // sombras frias, luzes âmbar
      col = (col - .45) * 1.08 + .45;                                     // contraste
      col = mix(col, col * vec3(1.15, .7, .7), uRed);                    // medo: puxa para o vermelho
      vec2 d = vUv - .5; float v = smoothstep(.9, .28, length(d * vec2(1.15, 1.))); col *= mix(1. - uVig, 1., v);
      float g = fract(sin(dot(vUv * vec2(1234.5, 987.6) + fract(uTime * 7.31) * 113., vec2(12.9898, 78.233))) * 43758.5453);
      col += (g - .5) * uGrain * (1.2 - l);
      gl_FragColor = vec4(max(col, 0.), 1.);
    }`,
};
export class Acabamento {
  constructor(renderer, scene, camera) { this.renderer = renderer; this.scene = scene; this.camera = camera; this.comp = null; this.mode = ''; }
  setup(q, handsScene, handsCam) {
    const mode = (q.post || 0) + ':' + (q.aa ? 1 : 0); if (mode === this.mode) return; this.mode = mode;
    if (this.comp) { this.comp.dispose(); this.comp = null; } if (!q.post) return;
    const r = this.renderer, sz = r.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(sz.x, sz.y, { type: THREE.HalfFloatType, samples: q.aa ? 4 : 0 });
    const comp = new EffectComposer(r, rt); comp.setPixelRatio(r.getPixelRatio()); comp.setSize(r.domElement.clientWidth || innerWidth, r.domElement.clientHeight || innerHeight);
    comp.addPass(new RenderPass(this.scene, this.camera));
    this.hands = new RenderPass(handsScene, handsCam); this.hands.clear = false; this.hands.clearDepth = true; comp.addPass(this.hands);
    this.bloom = null; if (q.post > 1) { this.bloom = new UnrealBloomPass(new THREE.Vector2(sz.x / 2, sz.y / 2), .7, .45, .82); comp.addPass(this.bloom); }
    comp.addPass(new OutputPass()); this.grade = new ShaderPass(GradeShader); comp.addPass(this.grade); this.comp = comp;
  }
  resize(w, h) { if (this.comp) { this.comp.setPixelRatio(this.renderer.getPixelRatio()); this.comp.setSize(w, h); } }
  render(dt, showHands, fear) {
    const gr = this.grade; gr.uniforms.uTime.value += dt; gr.uniforms.uRed.value = fear; this.hands.enabled = showHands; this.comp.render(dt);
  }
}
