// ============================================================================
// SERRA SANGRENTA 3D · VISUAL
// O que deixa o vale bonito e sombrio sem pesar:
//  · neblina rasteira que se junta perto do chão e nos vales;
//  · textura feita na placa de vídeo: tábua e casca na madeira, rachaduras na
//    pedra, telhas, terra e musgo no chão (nada de cor chapada);
//  · folhas, grama, flores e samambaias balançando com o vento;
//  · água com ondas e reflexo do céu; cinzas e vagalumes no ar;
//  · acabamento da imagem: sombra de contato (oclusão), raios de sol, brilho no
//    fogo e nos olhos, tom de cinema, cores frias, vinheta, granulado e o susto
//    na tela quando você apanha ou perde a sanidade.
// ============================================================================
import * as THREE from '../vendor/three.module.min.js';
import { EffectComposer } from '../vendor/addons/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../vendor/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../vendor/addons/postprocessing/OutputPass.js';
import { ShaderPass } from '../vendor/addons/postprocessing/ShaderPass.js';
import { GTAOPass } from '../vendor/addons/postprocessing/GTAOPass.js';
import { SMAAPass } from '../vendor/addons/postprocessing/SMAAPass.js';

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
// neblina rasteira: vale para todos os materiais do jogo (troca o pedaço de
// shader de neblina do Three.js antes de qualquer coisa ser desenhada)
// ---------------------------------------------------------------------------
THREE.ShaderChunk.fog_pars_vertex = `#ifdef USE_FOG
  varying float vFogDepth; varying vec3 vFogW;
#endif`;
THREE.ShaderChunk.fog_vertex = `#ifdef USE_FOG
  vFogDepth = - mvPosition.z; vFogW = transpose(mat3(viewMatrix)) * (mvPosition.xyz - viewMatrix[3].xyz);
#endif`;
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
  uniform vec3 fogColor; varying float vFogDepth; varying vec3 vFogW;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear; uniform float fogFar;
  #endif
#endif`;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
  #else
    float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
    // perto do chão a neblina engrossa mais cedo e em faixas (ondula com a posição)
    float lowK = 1. - smoothstep( -.4, 1.7, vFogW.y ), band = .72 + .28 * sin( vFogW.x * .13 + vFogW.z * .09 ) * sin( vFogW.z * .17 - vFogW.x * .05 );
    float mist = lowK * band * smoothstep( fogNear * .15, fogFar * .8, vFogDepth ) * .62;
    fogFactor = 1. - ( 1. - fogFactor ) * ( 1. - mist );
  #endif
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`;

// ---------------------------------------------------------------------------
// materiais do mundo: textura por tipo de superfície e vento nas folhas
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
    let det;
    if (kind === 'ground') det = `
      vec2 q = vWP.xz; float g1 = vn(q * 5.3), g2 = vn(q * 1.15 + 3.1), g3 = vn(q * .19 + 9.7), g4 = vn(q * 13.7 + 1.9), g5 = vn(q * 31. + 4.2);
      vec3 base = diffuseColor.rgb; float green = smoothstep(.0, .06, base.g - max(base.r, base.b));
      // manchas de terra no mato, musgo escuro, pedrisco miúdo
      vec3 dirt = base * vec3(1.12, .92, .72); vec3 moss = base * vec3(.7, .9, .62);
      vec3 c = mix(base, dirt, smoothstep(.62, .82, g2 * .7 + g3 * .5) * green * .75);
      c = mix(c, moss, smoothstep(.55, .75, g1) * green * .5);
      c *= mix(.8, 1.1, g1) * mix(.86, 1.08, g3) * mix(.9, 1.06, g4) * mix(.9, 1.04, g5);
      diffuseColor.rgb = mix(base, c, uDetail);`;
    else if (kind === 'roof') det = `
      vec3 base = diffuseColor.rgb; float row = fract(vWP.y * 6.5), colI = fract((vWP.x + vWP.z) * 3.2 + floor(vWP.y * 6.5) * .5);
      float edge = 1. - .32 * (1. - smoothstep(.0, .14, row)) - .18 * (1. - smoothstep(.0, .06, min(colI, 1. - colI)));
      float tint = mix(.82, 1.12, h21(vec2(floor(vWP.y * 6.5), floor((vWP.x + vWP.z) * 3.2 + floor(vWP.y * 6.5) * .5))));
      float moss = smoothstep(.6, .85, vn(vWP.xz * 1.3 + vWP.y));
      vec3 c = base * edge * tint * mix(.9, 1.06, vn(vWP.xz * 7. + vWP.y * 9.)); c = mix(c, c * vec3(.72, .86, .62), moss * .5);
      diffuseColor.rgb = mix(base, c, uDetail);`;
    else det = `
      vec3 base = diffuseColor.rgb; float lum = dot(base, vec3(.3, .59, .11));
      vec3 fn = normalize(cross(dFdx(vWP), dFdy(vWP))); float vert = 1. - abs(fn.y);
      float wood = step(base.b * 1.2, base.r) * step(base.g * .98, base.r) * step(lum, .55) * (1. - vLeaf);
      float sat = max(max(base.r, base.g), base.b) - min(min(base.r, base.g), base.b), stone = (1. - smoothstep(.03, .1, sat)) * (1. - vLeaf);
      float along = (vWP.x + vWP.z);
      // madeira: veios verticais e frestas entre tábuas (nos troncos, vira casca)
      float grain = vn(vec2(along * 16., vWP.y * 1.1)) * .6 + vn(vec2(along * 41., vWP.y * 3.)) * .4;
      float seam = 1. - smoothstep(.0, .05, min(fract(along * 2.4), 1. - fract(along * 2.4))) * vert;
      float plank = mix(.86, 1.1, h21(vec2(floor(along * 2.4), 3.)));
      vec3 cw = base * mix(.78, 1.12, grain) * plank * (1. - .35 * seam);
      // pedra e concreto: pintas e rachaduras
      float sp = vn(vWP.xz * 9. + vWP.y * 7.), cr = vn(vec2(along * 3.1, vWP.y * 3.1) + vWP.xz * .7);
      vec3 cs = base * mix(.8, 1.12, sp) * (1. - .3 * smoothstep(.04, .0, abs(cr - .5)));
      // folhas: tufos mais claros e mais escuros
      float lv = vn(vWP.xz * 4.1 + vWP.y * 3.7) * .7 + vn(vWP.xz * 11. + vWP.y * 9.) * .3;
      vec3 cl = base * mix(.74, 1.16, lv) * mix(vec3(1.), vec3(1.1, 1.04, .8), smoothstep(.6, .9, vn(vWP.xz * .6)) * .6);
      float n1 = vn(vWP.xz * 3.1 + vWP.y * 2.3), n2 = vn(vWP.zx * .37 + vWP.y * .2 + 11.);
      vec3 cg = base * mix(.86, 1.07, n1) * mix(.9, 1.06, n2);
      vec3 c = mix(mix(mix(cg, cs, stone), cw, wood), cl, vLeaf);
      diffuseColor.rgb = mix(base, c, uDetail);`;
    // folhas encostadas na câmera somem em pontilhado (não dá para enfiar a cabeça na copa)
    const fade = kind === 'lit' ? 'if (vLeaf > .5 && h21(floor(gl_FragCoord.xy)) > smoothstep(1.05, 1.5, length(vWP - cameraPosition))) discard;' : '';
    sh.uniforms.uSky = U3.uSky;
    sh.fragmentShader = 'uniform float uDetail; uniform vec3 uSky; varying vec3 vWP; varying float vLeaf;\n' + NOISE + sh.fragmentShader.replace('#include <color_fragment>', `${fade}
      #include <color_fragment>
      { ${det} }`).replace('#include <opaque_fragment>', `${kind === 'lit' ? 'outgoingLight += diffuseColor.rgb * uSky * mix(.75, 1.5, vLeaf); // claridade do céu nublado (nas folhas, ela atravessa)' : 'outgoingLight += diffuseColor.rgb * uSky * .55;'}
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'ss3b-' + kind;
  return mat;
}

// água: ondas que andam, brilho do sol e da lua, reflexo do céu nas bordas
export function waterMaterial() {
  const m = new THREE.MeshPhongMaterial({ color: 0x18323c, specular: 0x8a9ca8, shininess: 80, transparent: true, opacity: .86, depthWrite: false, emissive: 0x05101a });
  m.onBeforeCompile = sh => {
    sh.uniforms.uTime = U3.uTime; sh.uniforms.uSky = U3.uSky;
    sh.vertexShader = 'varying vec3 vWP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'uniform float uTime; uniform vec3 uSky; varying vec3 vWP; float frW;\n' + NOISE + sh.fragmentShader
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec2 q = vWP.xz; float t = uTime;
          float a = vn(q * 1.7 + vec2(t * .35, t * .2)) - vn(q * 1.7 + vec2(-t * .25, t * .31) + 5.);
          float b = vn(q * 3.4 + vec2(t * .5, -t * .4) + 9.) - vn(q * 2.9 + vec2(t * .3, t * .45) + 2.);
          float c = vn(q * 7.1 + vec2(-t * .7, t * .6)) - .5;
          vec3 nw = normalize(vec3(a * .5 + b * .28 + c * .12, 1., b * .5 - a * .22 + c * .1));
          normal = normalize((viewMatrix * vec4(nw, 0.)).xyz);
          frW = pow(1. - abs(dot(normalize(vViewPosition), normal)), 4.);
          diffuseColor.a = mix(diffuseColor.a, 1., frW * .7); }`)
      .replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, uSky, frW * .6);\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'ss3b-water';
  return m;
}

// ---------------------------------------------------------------------------
// vegetação miúda perto de você: grama, flores e samambaias (instâncias)
// ---------------------------------------------------------------------------
const NOFLIP = () => THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''); // os dois lados recebem a mesma luz
function plantMaterial(key, bendK, tinted) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => {
    sh.uniforms.uTime = U3.uTime; sh.uniforms.uWind = U3.uWind;
    sh.vertexShader = 'uniform float uTime; uniform float uWind;' + (tinted ? ' attribute vec3 tint;' : '') + '\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]); float ph = uTime * 2.1 + ip.x * .7 + ip.z * .5;
        float bend = position.y * position.y * ${bendK.toFixed(2)}; vec3 wo = vec3((sin(ph) * .5 + sin(ph * 2.3 + ip.z) * .25 + .3) * .1, 0., cos(ph * .8) * .05) * bend * uWind;
        mat3 im = mat3(instanceMatrix); transformed += (transpose(im) * wo) / max(.0001, dot(im[0], im[0])); }`)
      .replace('#include <color_vertex>', '#include <color_vertex>' + (tinted ? '\n vColor.rgb *= mix(vec3(1.), tint, step(.8, color.r));' : ''));
    sh.uniforms.uSky = U3.uSky;
    sh.fragmentShader = 'uniform vec3 uSky;\n' + sh.fragmentShader.replace('#include <normal_fragment_begin>', NOFLIP()).replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * uSky * 1.2;\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'ss3b-plant-' + key;
  return m;
}
function geo(pos, col) { const g = new THREE.BufferGeometry(), nrm = []; for (let i = 0; i < pos.length; i += 3) nrm.push(0, 1, 0); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); return g; }
function bladeGeo() { const w = .06, pos = [-w, 0, 0, w, 0, 0, -w * .55, .55, 0, w, 0, 0, w * .55, .55, 0, -w * .55, .55, 0, -w * .55, .55, 0, w * .55, .55, 0, 0, 1, 0], col = []; for (let i = 0; i < pos.length; i += 3) { const k = pos[i + 1]; col.push(.2 + .34 * k, .28 + .38 * k, .17 + .2 * k); } return geo(pos, col); }
function flowerGeo() {
  // haste fina e uma flor de cinco pétalas (branca: a cor vem de cada instância)
  const pos = [], col = [], P = (x, y, z, r, g, b) => { pos.push(x, y, z); col.push(r, g, b); };
  P(-.012, 0, 0, .16, .26, .12); P(.012, 0, 0, .16, .26, .12); P(0, .62, 0, .22, .36, .16);
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283, b = a + .63; P(0, .64, 0, 1, 1, 1); P(Math.cos(a) * .11, .6, Math.sin(a) * .11, 1, 1, 1); P(Math.cos(b) * .11, .6, Math.sin(b) * .11, 1, 1, 1); }
  P(-.02, .63, -.02, .95, .8, .25); P(.02, .63, -.02, .95, .8, .25); P(0, .67, .025, .95, .8, .25);
  return geo(pos, col);
}
function fernGeo() {
  // sete folhas que saem do pé, sobem e caem para fora
  const pos = [], col = [], P = (x, y, z, k) => { pos.push(x, y, z); col.push(.12 + .2 * k, .22 + .3 * k, .1 + .12 * k); };
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * 6.283 + (i % 2) * .3, ca = Math.cos(a), sa = Math.sin(a), px = -sa, pz = ca, L = .55 + (i % 3) * .1;
    const pts = [[0, 0, 0, .02], [.3 * L, .32, 0, .07], [.65 * L, .34, 0, .06], [L, .12, 0, .0]];
    for (let j = 0; j < 3; j++) { const [r0, y0, , w0] = pts[j], [r1, y1, , w1] = pts[j + 1], k0 = j / 3, k1 = (j + 1) / 3;
      P(ca * r0 - px * w0, y0, sa * r0 - pz * w0, k0); P(ca * r0 + px * w0, y0, sa * r0 + pz * w0, k0); P(ca * r1 + px * w1, y1, sa * r1 + pz * w1, k1);
      P(ca * r0 - px * w0, y0, sa * r0 - pz * w0, k0); P(ca * r1 + px * w1, y1, sa * r1 + pz * w1, k1); P(ca * r1 - px * w1, y1, sa * r1 - pz * w1, k1); }
  }
  return geo(pos, col);
}
const FLOWER_TINTS = [[.95, .9, .82], [.82, .24, .22], [.95, .78, .3], [.6, .45, .82], [.9, .5, .62]];
export class Grama {
  constructor(scene) {
    this.scene = scene; this.q = null; this.cx = -999; this.cz = -999; this.key = '';
    this.layers = [
      { name: 'grama', geo: bladeGeo(), mat: plantMaterial('grama', 1, false), max: 0, mesh: null },
      { name: 'flor', geo: flowerGeo(), mat: plantMaterial('flor', .6, true), max: 0, mesh: null, tint: true },
      { name: 'samambaia', geo: fernGeo(), mat: plantMaterial('samambaia', .5, false), max: 0, mesh: null },
    ];
  }
  setQuality(q) {
    const want = [q.grass || 0, Math.round((q.grass || 0) * .06), Math.round((q.grass || 0) * .05)];
    this.q = q; this.key = '';
    this.layers.forEach((L, i) => {
      if (L.max === want[i]) return; L.max = want[i];
      if (L.mesh) { this.scene.remove(L.mesh); L.mesh.dispose(); L.mesh = null; } if (!L.max) return;
      L.mesh = new THREE.InstancedMesh(L.geo, L.mat, L.max); L.mesh.frustumCulled = false; L.mesh.count = 0; L.mesh.receiveShadow = true;
      if (L.tint) { L.tintA = new THREE.InstancedBufferAttribute(new Float32Array(L.max * 3), 3); L.geo.setAttribute('tint', L.tintA); }
      else L.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(L.max * 3), 3);
      this.scene.add(L.mesh);
    });
  }
  update(X, Z, q, groundY) {
    const [G0, F0, S0] = this.layers; if (!G0.mesh) return; const R = q.grassR, per = q.grassN;
    if (Math.hypot(X - this.cx, Z - this.cz) < 1.6 && this.key === tilesSig()) return;
    this.cx = X; this.cz = Z; this.key = tilesSig();
    const cnt = [0, 0, 0], x0 = Math.max(0, Math.floor(X - R)), x1 = Math.min(MW - 1, Math.ceil(X + R)), z0 = Math.max(0, Math.floor(Z - R)), z1 = Math.min(MH - 1, Math.ceil(Z + R));
    const put = (L, li, x, z, s, sy, a, r, g, b) => {
      if (cnt[li] >= L.max) return; const y = groundY(x, z); if (y < -.1) return; const m = L.mesh.instanceMatrix.array, o = cnt[li] * 16, ca = Math.cos(a), sa = Math.sin(a);
      m[o] = ca * s; m[o + 1] = 0; m[o + 2] = -sa * s; m[o + 3] = 0; m[o + 4] = 0; m[o + 5] = sy; m[o + 6] = 0; m[o + 7] = 0; m[o + 8] = sa * s; m[o + 9] = 0; m[o + 10] = ca * s; m[o + 11] = 0; m[o + 12] = x; m[o + 13] = y; m[o + 14] = z; m[o + 15] = 1;
      const c = L.tint ? L.tintA.array : L.mesh.instanceColor.array, j = cnt[li] * 3; c[j] = r; c[j + 1] = g; c[j + 2] = b; cnt[li]++;
    };
    for (let tz = z0; tz <= z1; tz++) for (let tx = x0; tx <= x1; tx++) {
      const t = W.tiles[tz * MW + tx]; if ((t !== T.GRASS && t !== T.FOREST) || W.bst[tz * MW + tx]) continue;
      const d = Math.hypot(tx + .5 - X, tz + .5 - Z); if (d > R) continue; const fade = clamp((R - d) / 4, 0, 1), forest = t === T.FOREST;
      const n = forest ? per - 2 : per;
      for (let i = 0; i < n; i++) {
        const r1 = hash2(tx * 7 + i, tz * 3 - i, 11), r2 = hash2(tx - i * 5, tz + i * 13, 23), r3 = hash2(tx + i, tz + i, 37), s = (.17 + r3 * .19) * fade * (forest ? .85 : 1);
        const k = .75 + r2 * .35, dry = r1 > .82; put(G0, 0, tx + r1, tz + r2, s, s * (.9 + r1 * .75), r3 * 6.283, (dry ? 1.05 : .62) * k, (dry ? .95 : .78) * k, (dry ? .6 : .52) * k);
      }
      // flores no campo aberto, samambaias na mata
      const f1 = hash2(tx, tz, 71), f2 = hash2(tz, tx, 73);
      if (F0.mesh && !forest && f1 < .32) { const tn = FLOWER_TINTS[(f2 * FLOWER_TINTS.length) | 0], s = (.5 + f2 * .4) * fade; put(F0, 1, tx + f2, tz + f1 * 3 % 1, s, s * (.8 + f1), f1 * 40, tn[0], tn[1], tn[2]); if (f1 < .1) put(F0, 1, tx + (f2 * 7) % 1, tz + (f1 * 13) % 1, s * .9, s * .85, f2 * 30, tn[0], tn[1], tn[2]); }
      if (S0.mesh && forest && f1 < .5) { const s = (.42 + f2 * .38) * fade, k = .8 + f1 * .4; put(S0, 2, tx + .2 + f2 * .6, tz + .2 + (f1 * 5) % .6, s, s * (.8 + f2 * .4), f2 * 9, .7 * k, .95 * k, .62 * k); }
    }
    this.layers.forEach((L, i) => { if (!L.mesh) return; L.mesh.count = cnt[i]; L.mesh.instanceMatrix.needsUpdate = true; if (L.tint) L.tintA.needsUpdate = true; else L.mesh.instanceColor.needsUpdate = true; });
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
// acabamento da imagem
// ---------------------------------------------------------------------------
// raios de sol: o que é claro em volta do sol escorre em raios na direção da câmera
const ShaftShader = {
  uniforms: { tDiffuse: { value: null }, uSun: { value: new THREE.Vector2(.5, .5) }, uStr: { value: 0 }, uCol: { value: new THREE.Color(1, .9, .75) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uSun; uniform float uStr; uniform vec3 uCol; varying vec2 vUv;
    void main(){
      vec4 base = texture2D(tDiffuse, vUv); if (uStr < .001) { gl_FragColor = base; return; }
      vec2 dir = (vUv - uSun) / 30. * .92; vec2 uv = vUv; float w = 1., acc = 0.;
      for (int i = 0; i < 30; i++) { uv -= dir; vec3 s = texture2D(tDiffuse, uv).rgb; float l = max(0., dot(s, vec3(.3, .59, .11)) - .62); acc += l * w * (1. - clamp(length(uv - uSun) * 1.6, 0., 1.)); w *= .95; }
      gl_FragColor = vec4(base.rgb + uCol * acc * uStr / 30., base.a);
    }`,
};
// o filtro sombrio: cores apagadas e frias, contraste, vinheta, granulado, borda de cor
// (aberração) que cresce com o medo, e o vermelho pulsando quando você apanha
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uVig: { value: .5 }, uGrain: { value: .045 }, uDesat: { value: .28 }, uRed: { value: 0 }, uCA: { value: .0012 }, uHurt: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uVig, uGrain, uDesat, uRed, uCA, uHurt; varying vec2 vUv;
    void main(){
      vec2 d = vUv - .5; float r2 = dot(d, d);
      vec2 off = d * (uCA + uRed * .012) * (1. + r2 * 4.) + vec2(sin(vUv.y * 40. + uTime * 3.) * uRed * .0015, 0.);
      vec3 col = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
      float l = dot(col, vec3(.299, .587, .114));
      col = mix(col, vec3(l), uDesat + uRed * .35);                      // cores apagadas (mais ainda com medo)
      col = mix(col * vec3(.88, .98, 1.02) + vec3(.0, .012, .022), col * vec3(1.04, .98, .9), smoothstep(.25, .85, l)); // sombras frias, luzes âmbar
      col = (col - .45) * 1.08 + .45;                                     // contraste
      col = mix(col, col * vec3(1.15, .7, .7), uRed);                    // medo: puxa para o vermelho
      float v = smoothstep(.9, .28, length(d * vec2(1.15, 1.))); col *= mix(1. - uVig - uRed * .25, 1., v);
      col = mix(col, vec3(.55, .02, .03), uHurt * (1. - v) * .75);        // apanhou: vermelho nas bordas
      float g = fract(sin(dot(vUv * vec2(1234.5, 987.6) + fract(uTime * 7.31) * 113., vec2(12.9898, 78.233))) * 43758.5453);
      col += (g - .5) * (uGrain + uRed * .05) * (1.2 - l);
      gl_FragColor = vec4(max(col, 0.), 1.);
    }`,
};
export class Acabamento {
  constructor(renderer, scene, camera) { this.renderer = renderer; this.scene = scene; this.camera = camera; this.comp = null; this.mode = ''; this.sun = { x: .5, y: .5, s: 0 }; }
  setup(q, handsScene, handsCam) {
    const mode = [q.post || 0, q.aa ? 1 : 0, q.ao || 0].join(':'); if (mode === this.mode) return; this.mode = mode;
    if (this.comp) { for (const p of this.comp.passes) if (p.dispose) p.dispose(); this.comp.dispose(); this.comp = null; } this.ao = this.shafts = this.bloom = this.smaa = null; if (!q.post) return;
    const r = this.renderer, sz = r.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(sz.x, sz.y, { type: THREE.HalfFloatType, samples: q.aa ? 4 : 0 });
    const comp = new EffectComposer(r, rt); comp.setPixelRatio(r.getPixelRatio()); comp.setSize(r.domElement.clientWidth || innerWidth, r.domElement.clientHeight || innerHeight);
    comp.addPass(new RenderPass(this.scene, this.camera));
    // sombra de contato (oclusão de ambiente): cantos, pés das árvores, debaixo das coisas
    if (q.ao) {
      const ao = new GTAOPass(this.scene, this.camera, sz.x, sz.y, undefined, { radius: .6, distanceExponent: 1.3, thickness: 1.4, scale: 1.15, samples: q.ao > 1 ? 16 : 10, distanceFallOff: 1, screenSpaceRadius: false }, { lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, radiusExponent: 1, rings: 2, samples: 16 });
      ao.blendIntensity = .95; const k = q.ao > 1 ? 1 : .5, ss = ao.setSize.bind(ao); ao.setSize = (w, h) => ss(Math.max(2, Math.ceil(w * k)), Math.max(2, Math.ceil(h * k))); ao.setSize(sz.x, sz.y);
      // no desenho que a oclusão faz, as folhas encostadas na câmera também somem (senão fica uma mancha escura)
      const nm = ao.normalMaterial; nm.onBeforeCompile = sh => {
        sh.vertexShader = 'attribute vec3 color; varying vec3 vWPn; varying float vLf;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vec4 wpn = modelMatrix * vec4(transformed, 1.); vWPn = wpn.xyz; vLf = step(color.r * 1.12, color.g) * step(color.b * 1.02, color.g) * step(.01, color.g);');
        sh.fragmentShader = 'varying vec3 vWPn; varying float vLf;\n' + NOISE + sh.fragmentShader.replace('void main() {', 'void main() {\n if (vLf > .5 && h21(floor(gl_FragCoord.xy)) > smoothstep(1.05, 1.5, length(vWPn - cameraPosition))) discard;');
      }; nm.customProgramCacheKey = () => 'ss3b-aonormal'; nm.needsUpdate = true;
      comp.addPass(ao); this.ao = ao;
    }
    this.hands = new RenderPass(handsScene, handsCam); this.hands.clear = false; this.hands.clearDepth = true; comp.addPass(this.hands);
    if (q.post > 1) { this.shafts = new ShaderPass(ShaftShader); comp.addPass(this.shafts); this.bloom = new UnrealBloomPass(new THREE.Vector2(sz.x / 2, sz.y / 2), .7, .45, .82); comp.addPass(this.bloom); }
    comp.addPass(new OutputPass());
    if (!q.aa) { this.smaa = new SMAAPass(sz.x, sz.y); comp.addPass(this.smaa); } // sem MSAA: suaviza as bordas depois
    this.grade = new ShaderPass(GradeShader); comp.addPass(this.grade); this.comp = comp;
  }
  resize(w, h) { if (this.comp) { this.comp.setPixelRatio(this.renderer.getPixelRatio()); this.comp.setSize(w, h); } }
  setSun(x, y, s, col) { this.sun.x = x; this.sun.y = y; this.sun.s = s; if (this.shafts) { this.shafts.uniforms.uSun.value.set(x, y); this.shafts.uniforms.uStr.value = s; if (col) this.shafts.uniforms.uCol.value.copy(col); } }
  render(dt, showHands, fear, hurt) {
    const u = this.grade.uniforms; u.uTime.value += dt; u.uRed.value = fear; u.uHurt.value = hurt || 0; this.hands.enabled = showHands; this.comp.render(dt);
  }
}
