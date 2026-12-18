import * as THREE from 'three';
import { clamp, lerp, damp, smooth, easeIO, scrollTrack, pointer, loop } from './common.js';
import { VERT, HOLE, TUNNEL, GALAXY, POST, BLUR } from './shaders.js';
const canvas = document.getElementById('c'), renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
const U = { uT: { value: 0 }, uAs: { value: 1 }, uFov: { value: .6 }, uSeed: { value: 0 }, uRo: { value: new THREE.Vector3() }, uCam: { value: new THREE.Matrix3() }, uR: { value: new THREE.Vector2() }, uZ: { value: 0 }, uBri: { value: 1 } };
const PU = { t: { value: null }, b1: { value: null }, b2: { value: null }, b3: { value: null }, uR: U.uR, uT: U.uT, uAb: { value: .02 }, uFlash: { value: 0 }, uSq: { value: 0 }, uFade: { value: 0 }, uPulse: { value: new THREE.Vector3() } };
const BU = { t: { value: null }, uD: { value: new THREE.Vector2() }, uTh: { value: 0 } };
const mat = (f, u) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: f, depthTest: false, depthWrite: false });
const M = { hole: mat(HOLE, U), tun: mat(TUNNEL, U), gal: mat(GALAXY, U), post: mat(POST, PU), blur: mat(BLUR, BU) };
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), M.hole); quad.frustumCulled = false; const sc = new THREE.Scene(), cam = new THREE.Camera(); sc.add(quad);
for (const k in M) { quad.material = M[k]; renderer.compile(sc, cam); }
const pass = (m, rt) => { quad.material = m; renderer.setRenderTarget(rt); renderer.render(sc, cam); };
let rt, bl = [], q = 1; const opt = { type: THREE.HalfFloatType, depthBuffer: false };
function resize() { const W = innerWidth, H = innerHeight, d = Math.min(devicePixelRatio, 1.5); renderer.setSize(Math.round(W * d), Math.round(H * d), false);
  const s = Math.min(1, Math.sqrt(1.15e6 / (W * H))) * q, w = Math.round(W * s), h = Math.round(H * s); rt?.dispose(); bl.flat().forEach(r => r.dispose()); rt = new THREE.WebGLRenderTarget(w, h, opt); bl = [4, 10, 26].map(k => [0, 1].map(() => new THREE.WebGLRenderTarget(Math.ceil(w / k), Math.ceil(h / k), opt))); U.uAs.value = W / H; U.uR.value.set(W * d, H * d); }
addEventListener('resize', resize); resize();
const S = scrollTrack(11500); const el = [...Array(6)].map((_, i) => document.getElementById('s' + i)), hud = document.getElementById('hud'), h1 = document.getElementById('h1'), h2 = document.getElementById('h2');
// 镜头关键帧：进度 p → 距离 r（史瓦西半径）、倾角、环绕角、视线偏移
const K = [[0, 24, 8.5, 0, 0, .0], [.16, 17, 7, .5, .10, .0], [.30, 10.5, 15, 1.3, -.16, 0], [.44, 7.2, 4.2, 2.3, .22, .03], [.54, 4.9, 12, 3.2, .06, .0], [.61, 2.5, 26, 3.9, 0, .0], [.67, 1.06, 40, 4.2, 0, 0]];
function key(p) { let i = 0; while (i < K.length - 2 && p > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], a0 = K[Math.max(0, i - 1)], b1 = K[Math.min(K.length - 1, i + 2)], t = clamp((p - a[0]) / (b[0] - a[0])); return a.map((v, k) => { const h = b[0] - a[0], m0 = i ? (b[k] - a0[k]) / (b[0] - a0[0]) * h : (b[k] - v), m1 = (b1[k] - v) / (b1[0] - a[0]) * h; const t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * v + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * b[k] + (t3 - t2) * m1; }); }
const seg = (p, a, b, c, d) => smooth(a, b, p) * (1 - smooth(c, d, p));
let pulse = 0, pt = 0, zoom = 0, drift = 0; addEventListener('pointerdown', e => { if (e.target.id === 'again') return; PU.uPulse.value.set(e.clientX / innerWidth, 1 - e.clientY / innerHeight, .001); pulse = 1; pt = 0; });
const f = new THREE.Vector3(), r = new THREE.Vector3(), u = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0); let lastHud = 0;
function look(ro, tx, ty, tz, roll, ox, oy) { f.set(tx, ty, tz).sub(ro).normalize(); r.crossVectors(f, up).normalize(); u.crossVectors(r, f); f.addScaledVector(r, ox).addScaledVector(u, oy).normalize(); r.crossVectors(f, u).normalize(); u.crossVectors(r, f); const c = Math.cos(roll), s = Math.sin(roll); const R = r.clone().multiplyScalar(c).addScaledVector(u, s), P = u.clone().multiplyScalar(c).addScaledVector(r, -s); U.uCam.value.set(R.x, P.x, -f.x, R.y, P.y, -f.y, R.z, P.z, -f.z); U.uRo.value.copy(ro); }
// 绕相机的竖轴转身：坠入时回望身后越缩越小的宇宙
function turn(a) { const e = U.uCam.value.elements, c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < 3; i++) { const x = e[i], z = e[6 + i]; e[i] = x * c + z * s; e[6 + i] = z * c - x * s; } }
document.addEventListener('click', e => { if (e.target.id === 'again') { S.target = S.value = 0; } });
const ro = new THREE.Vector3(); let on = -1;
loop((T, dt) => {
  S.update(dt); const p = S.value; U.uT.value = T; drift += dt * .012; PU.uFade.value = smooth(0, 2.4, T); const port = innerWidth < innerHeight;
  if (pulse) { pt += dt * .85; PU.uPulse.value.z = pt; if (pt > 2.6) { pulse = 0; PU.uPulse.value.z = 0; } }
  const fl = Math.max(seg(p, .655, .69, .69, .72) * 0, seg(p, .885, .915, .925, .965)); PU.uFlash.value = fl; PU.uAb.value = .014 + Math.abs(S.vel) * .25 + seg(p, .55, .7, .88, .95) * .02; PU.uSq.value = seg(p, .56, .665, .69, .74) * .55 + clamp(Math.abs(S.vel) * .5, 0, .12); U.uBri.value = 1;
  let m;
  if (p < .69) { m = M.hole; const k = key(Math.min(p, .67)); const intro = (1 - easeIO(clamp(T / 4.5))) * 22; const R = Math.max(k[1] + intro, 1.03), inc = (k[2] + pointer.sy * 4 + Math.sin(T * .13) * .8) * Math.PI / 180, az = k[3] + drift * 2 + pointer.sx * .16; ro.set(Math.sin(az) * Math.cos(inc) * R, Math.sin(inc) * R, Math.cos(az) * Math.cos(inc) * R); U.uFov.value = (port ? 1.15 : .56) + smooth(.4, .66, p) * .5; U.uSeed.value = 0;
    const side = port ? 0 : 1; look(ro, 0, 0, 0, -.22 + p * .9 + Math.sin(T * .1) * .02, k[4] * -side * U.uFov.value * 1.5, port ? -.06 : -.05 * (1 - smooth(0, .2, p)) - k[5]); const tn = easeIO(clamp((p - .555) / .06)) * 3.0; if (tn > 0) turn(tn); U.uBri.value = (1 - smooth(.665, .69, p)) * (1 - smooth(.27, .42, p) * .42 - smooth(.46, .56, p) * .30) * (1 + smooth(.565, .6, p) * 4.5); }
  else if (p < .915) { m = M.tun; U.uZ.value += dt * (1.6 + Math.abs(S.vel) * 70) ; U.uBri.value = smooth(.69, .74, p) * (1 + smooth(.86, .915, p) * 2.5); U.uZ.value += 0; }
  else { m = M.gal; const g = smooth(.915, 1, p); U.uSeed.value = 5; U.uFov.value = port ? 1.1 : .62; const a = T * .02 + pointer.sx * .25, R = lerp(3.2, 10.5, easeIO(g)), inc = (44 + pointer.sy * 8) * Math.PI / 180; ro.set(Math.sin(a) * Math.cos(inc) * R, Math.sin(inc) * R, Math.cos(a) * Math.cos(inc) * R); look(ro, 0, 0, 0, -.28, 0, port ? 0 : .13); }
  pass(m, rt); let src = rt; bl.forEach((b, i) => { BU.uTh.value = i ? 0 : .75; BU.t.value = src.texture; BU.uD.value.set(1 / b[0].width, 0); pass(M.blur, b[0]); BU.uTh.value = 0; BU.t.value = b[0].texture; BU.uD.value.set(0, 1 / b[0].height); pass(M.blur, b[1]); src = b[1]; });
  PU.t.value = rt.texture; PU.b1.value = bl[0][1].texture; PU.b2.value = bl[1][1].texture; PU.b3.value = bl[2][1].texture; pass(M.post, null);
  const A = [(1 - smooth(.03, .09, p)) * smooth(2.2, 4, T), seg(p, .13, .18, .25, .30), seg(p, .37, .42, .49, .53), seg(p, .672, .69, .715, .735), seg(p, .77, .80, .86, .885), smooth(.955, .985, p)];
  A.forEach((a, i) => { const e = el[i]; e.style.opacity = a; e.style.visibility = a < .004 ? 'hidden' : 'visible'; e.style.filter = a > .995 ? 'none' : `blur(${(1 - a) * 12}px)`; });
  hud.classList.toggle('on', T > 4); if (T - lastHud > .08) { lastHud = T; const R = ro.length();
    if (p < .655) { on = 0; h1.innerHTML = `距离视界<b>${((R - 1) * 29.5).toFixed(0)}</b>万公里`; h2.innerHTML = `你的 1 小时，外面过去了<b>${(1 / Math.sqrt(1 - 1 / R)).toFixed(2)}</b>小时`; }
    else if (p < .915) { if (on !== 1) { on = 1; h1.textContent = '已越过视界'; h2.textContent = '外面的时间，不再有意义'; } }
    else if (on !== 2) { on = 2; h1.textContent = ''; h2.innerHTML = '<button id="again">再坠落一次</button>'; } }
}, { onQuality: v => { q = v; resize(); } });
window.__app = { to(v) { S.target = S.value = v; }, get q() { return q; } };
