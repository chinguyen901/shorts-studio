import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// ---------------------------------------------------------------------------------------------
// Film look: contact shadows (AO), depth of field, soft bloom, colour grading presets
// (lift/gamma/gain + split toning), vignette, gentle lens fringe, grain, optional motion blur.
// ---------------------------------------------------------------------------------------------
export const GRADES = {
  film:        { lift: [0.0, 0.0, 0.02], gamma: [1.0, 1.0, 1.0], gain: [1.03, 1.0, 0.96], sat: 1.08, contrast: 1.06, warm: 0.05 },
  teal_orange: { lift: [0.0, 0.02, 0.05], gamma: [0.98, 1.0, 1.02], gain: [1.08, 1.0, 0.9], sat: 1.12, contrast: 1.1, warm: 0.09 },
  warm:        { lift: [0.02, 0.01, 0.0], gamma: [0.97, 0.99, 1.04], gain: [1.08, 1.02, 0.92], sat: 1.05, contrast: 1.04, warm: 0.06 },
  vintage:     { lift: [0.06, 0.04, 0.02], gamma: [1.0, 1.0, 1.05], gain: [1.0, 0.97, 0.86], sat: 0.8, contrast: 0.95, warm: 0.04 },
  night:       { lift: [0.0, 0.01, 0.04], gamma: [1.05, 1.02, 0.96], gain: [0.9, 0.97, 1.1], sat: 0.95, contrast: 1.12, warm: -0.03 },
  bleach:      { lift: [0.02, 0.02, 0.02], gamma: [1.0, 1.0, 1.0], gain: [1.0, 1.0, 1.0], sat: 0.6, contrast: 1.18, warm: 0.0 },
  war:         { lift: [0.03, 0.03, 0.01], gamma: [1.02, 1.0, 1.04], gain: [0.98, 0.98, 0.86], sat: 0.7, contrast: 1.12, warm: 0.02 },
  fantasy:     { lift: [0.02, 0.0, 0.05], gamma: [0.96, 1.0, 0.98], gain: [1.06, 1.03, 1.0], sat: 1.2, contrast: 1.05, warm: 0.06 },
  // saturated and neutral: colours stay apart (blue sky, green lawn, red paint) instead of one warm wash
  vivid:       { lift: [0.0, 0.0, 0.012], gamma: [1.0, 1.0, 1.0], gain: [1.02, 1.01, 1.0], sat: 1.22, contrast: 1.13, warm: 0.005, bloom: 0.28 },
  vivid_night: { lift: [0.012, 0.018, 0.045], gamma: [0.95, 0.95, 0.93], gain: [1.05, 1.03, 1.08], sat: 1.16, contrast: 1.1, warm: 0.01, bloom: 0.26 },
  // measured looks (from the 3D-cutout kit's LIGHT.md): punchy daylight exterior, soft interior, readable night
  day:         { lift: [0.0, 0.0, 0.01], gamma: [1.0, 1.0, 1.0], gain: [1.03, 1.0, 0.97], sat: 1.12, contrast: 1.22, warm: 0.04, bloom: 0.42 },
  interior:    { lift: [0.01, 0.005, 0.0], gamma: [0.99, 1.0, 1.01], gain: [1.03, 1.0, 0.96], sat: 1.04, contrast: 1.06, warm: 0.05, bloom: 0.3 },
  night_lit:   { lift: [0.025, 0.035, 0.07], gamma: [0.92, 0.92, 0.9], gain: [1.06, 1.06, 1.14], sat: 1.1, contrast: 1.08, warm: -0.01, bloom: 0.55 },
};

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null }, uTime: { value: 0 }, uAspect: { value: 9 / 16 },
    uLift: { value: new THREE.Vector3() }, uGamma: { value: new THREE.Vector3(1, 1, 1) }, uGain: { value: new THREE.Vector3(1, 1, 1) },
    uSat: { value: 1 }, uContrast: { value: 1 }, uWarm: { value: 0 }, uVignette: { value: 0.35 }, uGrain: { value: 0.02 }, uFringe: { value: 0.0015 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uAspect, uSat, uContrast, uWarm, uVignette, uGrain, uFringe; uniform vec3 uLift, uGamma, uGain; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + uTime*37.1) * 43758.5453); }
    void main(){
      vec2 d = vUv - 0.5; float r2 = dot(d, d);
      vec3 col = vec3(texture2D(tDiffuse, vUv + d * uFringe * r2 * 4.0).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - d * uFringe * r2 * 4.0).b);
      col = pow(max(col * uGain + uLift * (1.0 - col), 0.0), 1.0 / uGamma);
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(l), col, uSat);
      col += uWarm * vec3(0.9, 0.35, -0.5) * smoothstep(0.45, 1.0, l) + uWarm * vec3(-0.35, -0.05, 0.55) * (1.0 - smoothstep(0.0, 0.45, l));
      col = (col - 0.5) * uContrast + 0.5;
      col = max(col, vec3(0.0)) + vec3(0.03, 0.022, 0.06) * (1.0 - smoothstep(0.0, 0.22, l));   // shadows stay cool violet, never pure black
      vec2 q = d; q.x *= uAspect * 1.6; col *= 1.0 - uVignette * smoothstep(0.25, 0.95, length(q) * 1.25);
      col += (h(vUv * 1000.0) - 0.5) * uGrain;
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }`,
};

// depth / normal passes that respect the characters' transparent cut-outs (uMap alpha) and instancing
const cutVS = `varying vec3 vN; varying vec2 vUv;
  void main(){ vUv = uv; vec3 n = normal; vec3 p = position;
    #ifdef USE_INSTANCING
      n = mat3(instanceMatrix) * n; p = (instanceMatrix * vec4(p, 1.0)).xyz;
    #endif
    vN = normalize(normalMatrix * n); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`;
function cutMaterial(fragBody) {
  const m = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: null }, uUseMap: { value: 0 } }, side: THREE.DoubleSide, blending: THREE.NoBlending, vertexShader: cutVS,
    fragmentShader: `#include <packing>
      uniform sampler2D uMap; uniform float uUseMap; varying vec3 vN; varying vec2 vUv;
      void main(){ if (uUseMap > 0.5 && texture2D(uMap, vUv).a < 0.5) discard; ${fragBody} }`,
  });
  m.userData.cutoutAware = true; return m;
}
// hide effects/glass from the AO and depth passes so they do not create halos
function wrapHidden(pass) {
  const orig = pass.render.bind(pass);
  pass.render = (...args) => {
    const hidden = []; pass.scene.traverse(o => { if (o.visible && (o.isSprite || o.isPoints || o.isLineSegments || o.userData.noAO || (o.material && o.material.transparent))) { o.visible = false; hidden.push(o); } });
    orig(...args); hidden.forEach(o => (o.visible = true));
  };
}

export function makePost(renderer, W, H, opts = {}) {
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: opts.msaa ?? 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(1); composer.setSize(W, H);
  const dummyScene = new THREE.Scene(), dummyCam = new THREE.PerspectiveCamera();
  const renderPass = new RenderPass(dummyScene, dummyCam); composer.addPass(renderPass);
  let gtao = null;
  if (opts.ao !== false) {
    gtao = new GTAOPass(dummyScene, dummyCam, Math.round(W * 0.5), Math.round(H * 0.5));
    gtao.output = GTAOPass.OUTPUT.Default; gtao.blendIntensity = opts.aoIntensity ?? 0.9;
    gtao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.5, thickness: 1.2, scale: 1.0, samples: 12, distanceFallOff: 1.0 });
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
    gtao.normalMaterial = cutMaterial(`vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; gl_FragColor = vec4(n * 0.5 + 0.5, 1.0);`);
    wrapHidden(gtao); composer.addPass(gtao);
  }
  const bloom = new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), opts.bloom ?? 0.32, 0.55, 1.0); composer.addPass(bloom);
  let bokeh = null;
  if (opts.dof !== false) {
    bokeh = new BokehPass(dummyScene, dummyCam, { focus: 6, aperture: 0.002, maxblur: 0.008 });
    bokeh.materialDepth = cutMaterial(`gl_FragColor = packDepthToRGBA(gl_FragCoord.z);`);
    wrapHidden(bokeh); composer.addPass(bokeh);
  }
  composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.uAspect.value = W / H; composer.addPass(grade);

  // motion blur: average several sub-frames inside the shutter
  const accRT = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType });
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quadScene = new THREE.Scene();
  // raw copy shaders (no colour-space conversion: the graded image is already display-ready)
  const raw = (extra = {}) => new THREE.ShaderMaterial({ uniforms: { tMap: { value: null }, uK: { value: 1 } }, depthTest: false, depthWrite: false, ...extra,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `uniform sampler2D tMap; uniform float uK; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(tMap, vUv).rgb * uK, 1.0); }` });
  const quadMat = raw({ transparent: true, blending: THREE.AdditiveBlending });
  quadScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), quadMat));
  const showMat = raw(); showMat.uniforms.tMap.value = accRT.texture; const showScene = new THREE.Scene();
  showScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), showMat));

  function setup(scene, camera, t, g) {
    renderPass.scene = scene; renderPass.camera = camera;
    if (gtao) { gtao.scene = scene; gtao.camera = camera; gtao.enabled = g.ao !== false; gtao.blendIntensity = g.aoIntensity ?? opts.aoIntensity ?? 0.9; }
    if (bokeh) {
      bokeh.scene = scene; bokeh.camera = camera; const on = !!g.dof && g.dof.aperture !== 0; bokeh.enabled = on;
      if (on) { const u = bokeh.uniforms; u.focus.value = g.dof.focus; u.aperture.value = (g.dof.aperture ?? 1) * 0.0022; u.maxblur.value = g.dof.maxblur ?? 0.008; }
    }
    const P = { ...GRADES.film, ...(GRADES[g.preset] || {}), ...g }, u = grade.uniforms;
    bloom.strength = g.bloom ?? GRADES[g.preset]?.bloom ?? opts.bloom ?? 0.32;
    u.uLift.value.set(...P.lift); u.uGamma.value.set(...P.gamma); u.uGain.value.set(...P.gain);
    u.uSat.value = g.saturation ?? P.sat; u.uContrast.value = P.contrast; u.uWarm.value = P.warm;
    u.uVignette.value = g.vignette ?? 0.35; u.uGrain.value = g.grain ?? 0.02; u.uFringe.value = g.fringe ?? 0.0015; u.uTime.value = t % 7.3;
  }
  return {
    composer, grade, bloom, gtao, bokeh,
    render(scene, camera, t, g = {}) { setup(scene, camera, t, g); composer.renderToScreen = true; composer.render(); },
    // colour-grade an already finished, display-ready image (used after path tracing)
    gradeOnly(tex, t, g = {}) {
      setup(renderPass.scene || quadScene, renderPass.camera || quadCam, t, g);
      grade.renderToScreen = true; grade.render(renderer, null, { texture: tex }, 0, false);
    },
    // renderSub(k): draws the scene state for sub-frame k (0..n-1); results are averaged
    renderBlur(n, renderSub, scene, camera, t, g = {}) {
      renderer.setRenderTarget(accRT); renderer.setClearColor(0x000000, 0); renderer.clear();
      for (let k = 0; k < n; k++) {
        renderSub(k); setup(scene, camera, t, g);
        composer.renderToScreen = false; composer.render();
        quadMat.uniforms.tMap.value = composer.readBuffer.texture; quadMat.uniforms.uK.value = 1 / n;
        renderer.setRenderTarget(accRT); renderer.autoClear = false; renderer.render(quadScene, quadCam); renderer.autoClear = true;
      }
      renderer.setRenderTarget(null); renderer.render(showScene, quadCam);
    },
  };
}

// ---------- transitions between shots: both shots are rendered, then blended by a shader ----------
// types: cut, dissolve, dip (through a colour), flash (white), whip (fast blurred pan), push (slide), zoom (punch-in),
// luma (bright parts first), wipe (soft diagonal), blur (defocus out/in)
const TYPES = { dissolve: 0, dip: 1, flash: 1, whip: 2, push: 3, zoom: 4, luma: 5, wipe: 6, blur: 7 };
export function makeTransition(renderer, W, H) {
  const texA = new THREE.FramebufferTexture(W, H), texB = new THREE.FramebufferTexture(W, H);
  const mat = new THREE.ShaderMaterial({
    uniforms: { tA: { value: texA }, tB: { value: texB }, p: { value: 0 }, type: { value: 0 }, dir: { value: new THREE.Vector2(-1, 0) }, col: { value: new THREE.Color(0, 0, 0) }, aspect: { value: W / H } },
    depthTest: false, depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `
      uniform sampler2D tA, tB; uniform float p, aspect; uniform int type; uniform vec2 dir; uniform vec3 col; varying vec2 vUv;
      vec3 tap(sampler2D t, vec2 uv){ return texture2D(t, clamp(uv, 0.001, 0.999)).rgb; }
      // per-pixel jitter turns the stepped ghost copies of a few taps into smooth film-like smear
      float jit(){ return fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453); }
      vec3 dblur(sampler2D t, vec2 uv, vec2 d, float amt){ vec3 s = vec3(0.0); float j = jit(); for (int i = 0; i < 32; i++){ float k = (float(i) + j) / 32.0 - 0.5; s += tap(t, uv + d * k * amt); } return s / 32.0; }
      vec3 rblur(sampler2D t, vec2 uv, float amt){ vec3 s = vec3(0.0); vec2 c = uv - 0.5; float j = jit(); for (int i = 0; i < 24; i++){ float k = (float(i) + j) / 24.0; s += tap(t, 0.5 + c * (1.0 - amt * k)); } return s / 24.0; }
      vec3 disc(sampler2D t, vec2 uv, float r){ vec3 s = vec3(0.0); float j = jit() * 6.2832; for (int i = 0; i < 24; i++){ float a = float(i) * 2.39996 + j; float rr = r * sqrt((float(i) + 0.5) / 24.0); s += tap(t, uv + vec2(cos(a), sin(a) * aspect) * rr); } return s / 24.0; }
      float sm(float x){ return x * x * (3.0 - 2.0 * x); }
      void main(){
        vec2 uv = vUv; float e = sm(clamp(p, 0.0, 1.0)); vec3 c;
        if (type == 0) c = mix(tap(tA, uv), tap(tB, uv), e);
        else if (type == 1) c = p < 0.5 ? mix(tap(tA, uv), col, sm(p * 2.0)) : mix(col, tap(tB, uv), sm(p * 2.0 - 1.0));
        else if (type == 2) { // whip pan: both frames slide along dir with a strong motion smear, swapped at the blurriest moment
          float q = e, b = pow(sin(3.14159 * p), 1.5) * 0.4; vec2 d = normalize(dir) * vec2(1.0, aspect);
          vec3 a = dblur(tA, uv - d * q * 0.7, d, b), bb = dblur(tB, uv - d * (q - 1.0) * 0.7, d, b);
          c = mix(a, bb, smoothstep(0.42, 0.58, p));
        } else if (type == 3) { // push: the new shot pushes the old one off screen
          vec2 d = normalize(dir); vec2 ua = uv - d * e, ub = uv - d * (e - 1.0); float b = sin(3.14159 * p) * 0.08;
          bool inA = all(greaterThanEqual(ua, vec2(0.0))) && all(lessThanEqual(ua, vec2(1.0)));
          c = inA ? dblur(tA, ua, d, b) : dblur(tB, ub, d, b);
        } else if (type == 4) { // zoom punch: rush into the old frame, land on the new one
          float za = 1.0 + 2.2 * p * p, zb = 1.0 + 0.6 * (1.0 - p) * (1.0 - p);
          vec3 a = rblur(tA, 0.5 + (uv - 0.5) / za, 0.35 * sin(3.14159 * p)), bb = rblur(tB, 0.5 + (uv - 0.5) / zb, 0.25 * sin(3.14159 * p));
          c = mix(a, bb, smoothstep(0.4, 0.6, p));
        } else if (type == 5) { // luma: brightest areas of the new shot appear first
          vec3 a = tap(tA, uv), bb = tap(tB, uv); float l = dot(bb, vec3(0.299, 0.587, 0.114));
          c = mix(a, bb, smoothstep(l - 0.2, l + 0.2, p * 1.4 - 0.2));
        } else if (type == 6) { // soft wipe across the frame
          vec2 d = normalize(dir); float x = dot(uv - 0.5, -d) + 0.5; c = mix(tap(tA, uv), tap(tB, uv), smoothstep(x - 0.15, x + 0.15, p * 1.3 - 0.15));
        } else { // defocus: old shot goes soft, new one racks into focus
          float r = sin(3.14159 * p) * 0.03; c = mix(disc(tA, uv, r), disc(tB, uv, r), smoothstep(0.35, 0.65, p));
        }
        gl_FragColor = vec4(c, 1.0);
      }` });
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
  return {
    grabA() { renderer.setRenderTarget(null); renderer.copyFramebufferToTexture(texA); },
    grabB() { renderer.setRenderTarget(null); renderer.copyFramebufferToTexture(texB); },
    draw(type, p, opts = {}) {
      const u = mat.uniforms; u.type.value = TYPES[type] ?? 0; u.p.value = p;
      if (opts.dir) u.dir.value.set(opts.dir[0], opts.dir[1]);
      u.col.value.set(opts.color || (type === 'flash' ? '#ffffff' : '#000000'));
      renderer.setRenderTarget(null); renderer.render(scene, cam);
    },
  };
}
