// OPERATION TITANIC — sackcloth paratroopers, firecrackers and a very busy enemy regiment.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/RoundedBoxGeometry.js";
import { V, clamp, lerp, seg, eio, eout, ein, rng, mat, M, ctex, makeToon, idle, gait, puffTex, ik, rifle, woodTex } from "./toon.js";
import { makeInk } from "./ink.js";
import * as WL from "./world.js";
const { W, DUR } = window.EP;
// ---------------- renderer ----------------
const canvas = document.getElementById("gl");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(1080, 1920, false);
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 0.95;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, 1080 / 1920, 0.05, 1200);
const colRT = new THREE.WebGLRenderTarget(1080, 1920, { samples: 4, type: THREE.HalfFloatType });
const ink = makeInk(renderer, 1080, 1920);
const hemi = new THREE.HemisphereLight("#e4efff", "#8a9a6a", 1.1); scene.add(hemi);
const sun = new THREE.DirectionalLight("#fff0dc", 2.5); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 1.5;
Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 120 });
scene.add(sun); scene.add(sun.target);
scene.fog = new THREE.Fog("#d7e5f0", 60, 260);
const skyG = new THREE.Group(); scene.add(skyG);
const dome = WL.skyDome(); skyG.add(dome);
const clouds = WL.clouds(); skyG.add(clouds);
const hills = WL.hills(320); skyG.add(hills);
const nightG = new THREE.Group(); skyG.add(nightG);
const stars = WL.stars(); nightG.add(stars);
const moonG = WL.moon(); moonG.position.set(-140, 190, -300); nightG.add(moonG);
// ---------------- shared fx ----------------
const PT = puffTex();
const PUFFS = Array.from({ length: 140 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: PT, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; scene.add(s); return s; });
let puffN = 0;
function puffAt(p, a, life, size, tint = "#ffffff", op = 0.9) {
  if (a < 0 || a > life || puffN >= PUFFS.length) return;
  const s = PUFFS[puffN++]; const k = a / life;
  s.visible = true; s.position.copy(p); s.scale.setScalar(size * (0.12 + eout(k) * 1.05));
  s.material.opacity = op * (k < 0.12 ? k / 0.12 : 1 - (k - 0.12) / 0.88); s.material.color.set(tint);
}
const flashTex = ctex(256, 256, (g) => { const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, "rgba(255,255,220,1)"); gr.addColorStop(0.25, "rgba(255,200,80,0.95)"); gr.addColorStop(0.6, "rgba(255,120,20,0.5)"); gr.addColorStop(1, "rgba(255,80,0,0)"); g.fillStyle = gr; g.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, r = i % 2 ? 50 : 128; g.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } g.fill(); });
const FLASHES = Array.from({ length: 12 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.visible = false; scene.add(s); return s; });
let flashN = 0;
function flashAt(p, size, rot = 0) { if (flashN >= FLASHES.length) return; const s = FLASHES[flashN++]; s.visible = true; s.position.copy(p); s.scale.setScalar(size); s.material.rotation = rot; }
const glowTex = ctex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, "rgba(255,246,200,1)"); gr.addColorStop(0.3, "rgba(255,230,150,0.6)"); gr.addColorStop(1, "rgba(255,220,120,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
const GLOWS = [0, 1].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.visible = false; scene.add(s); return s; });
// fireball + smoke + dirt clods
const CLODS = Array.from({ length: 40 }, (_, i) => { const m = M(new THREE.IcosahedronGeometry(0.12 + (i % 4) * 0.05, 0), mat(i % 3 ? "#5a4630" : "#4f7a34")); m.visible = false; scene.add(m); return m; });
let clodN = 0;
function boom(p, a, size = 1, seed = 1) {
  if (a < 0) return;
  if (a < 0.22) { flashAt(p.clone().add(V(0, 1.2 * size, 0)), (6 + 10 * eout(a / 0.22)) * size, seed); flashAt(p.clone().add(V(0.8 * size, 2.2 * size, 0.4)), (3 + 6 * eout(a / 0.22)) * size, seed + 1); }
  const r = rng(seed * 31);
  for (let i = 0; i < 9; i++) { const ang = r() * Math.PI * 2, sp = 1.5 + r() * 2.5; puffAt(p.clone().add(V(Math.cos(ang) * sp * Math.min(a, 0.6) * size, (0.6 + r() * 2.4 + a * 1.4) * size, Math.sin(ang) * sp * Math.min(a, 0.6) * size)), a - i * 0.015, 2.4, (2.2 + r() * 2.2) * size, i < 3 ? "#f2c27a" : "#8d8778", 0.95); }
  for (let i = 0; i < 8 && clodN < CLODS.length; i++) { const c = CLODS[clodN++]; const ang = r() * Math.PI * 2, v = 4 + r() * 5, vy = 6 + r() * 6, tt = Math.min(a, 1.6); c.visible = true; c.position.set(p.x + Math.cos(ang) * v * tt * size, Math.max(0.1, p.y + (vy * tt - 9.8 * tt * tt) * size), p.z + Math.sin(ang) * v * tt * size); c.rotation.set(tt * 9 + i, tt * 7, 0); }
}
// sound rings (engine noise visualised)
const ringGeo = new THREE.TorusGeometry(1, 0.06, 6, 48);
const RINGS = Array.from({ length: 30 }, () => { const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: "#fff2a8", transparent: true, depthWrite: false, fog: false })); m.userData.noGB = true; m.visible = false; scene.add(m); return m; });
let ringN = 0;
function ringsFrom(origin, dir, t, per = 0.28, speed = 7, maxR = 6, life = 1.6, col = "#fff2a8") {
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), dir.clone().normalize());
  const n0 = Math.floor(t / per);
  for (let n = n0 - 8; n <= n0; n++) { const a = t - n * per; if (a < 0 || a > life || ringN >= RINGS.length) continue; const m = RINGS[ringN++]; m.visible = true; m.quaternion.copy(q); m.position.copy(origin).addScaledVector(dir, a * speed); m.scale.setScalar(0.5 + (a / life) * maxR); m.material.opacity = 0.7 * (1 - a / life); m.material.color.set(col); }
}
// ---------------- characters ----------------
const hero = makeToon({ kit: "brit", hat: "beret", seed: 1 });
const sarge = makeToon({ kit: "brit", hat: "beret", stache: true, stripes: true, wide: 1.14, seed: 2 });
const cmdo = makeToon({ kit: "brit", hat: "beret", beretColor: "#c8b27e", seed: 3, body: "#7d7150" });
const g1 = makeToon({ kit: "ger", hat: "stahl", seed: 4 });
const off = makeToon({ kit: "ger", hat: "cap", stache: true, wide: 1.05, seed: 6 });
const g3 = makeToon({ kit: "ger", hat: "stahl", seed: 7, body: "#67705f" });
const gen = makeToon({ kit: "ger", hat: "cap", capColor: "#7a8070", stache: true, wide: 1.25, seed: 9, body: "#7b8273" });
const CH = [hero, sarge, cmdo, g1, off, g3, gen];
for (const c of CH) { scene.add(c.root); ink.tagParts(c.root); }
const usProto = [0, 1, 2].map((i) => makeToon({ kit: "us", hat: "m1", stache: i === 1, seed: 20 + i, body: ["#6f6a45", "#676340", "#74704a"][i] }));
for (const p of usProto) { const rf = rifle(false); rf.position.set(0.3, 1.55, -0.32); rf.rotation.set(-1.25, 0, 0.3); p.rig.add(rf); }
const gerProto = [0, 1].map((i) => makeToon({ kit: "ger", hat: "stahl", stache: i === 1, seed: 30 + i }));
for (const p of gerProto) { const rf = rifle(false); rf.position.set(0.3, 1.55, -0.32); rf.rotation.set(-1.25, 0, 0.3); p.rig.add(rf); }
const G1RIFLE = rifle(false); scene.add(G1RIFLE); ink.tagParts(G1RIFLE);
// ---------------- props ----------------
const DOLL = WL.rupert(1); scene.add(DOLL); ink.tagParts(DOLL);
const DOLL2 = WL.rupert(2); scene.add(DOLL2); ink.tagParts(DOLL2);
const PLANE = WL.transportPlane(1); scene.add(PLANE); ink.tagParts(PLANE);
const SPK = WL.speakerBox(); scene.add(SPK); ink.tagParts(SPK);
const HELM = (() => { const pr = []; for (let i = 0; i <= 14; i++) { const a = (i / 14) * Math.PI * 0.5; pr.push(new THREE.Vector2(Math.max(0.001, Math.sin(a) * 0.54), Math.cos(a) * 0.5 + 0.12)); } pr.push(new THREE.Vector2(0.56, 0.02), new THREE.Vector2(0.64, -0.04)); const h = M(new THREE.LatheGeometry(pr, 40), new THREE.MeshStandardMaterial({ color: "#717868", roughness: 0.6, metalness: 0.15, side: THREE.DoubleSide })); const g = new THREE.Group(); g.add(h); g.userData.prop = true; return g; })();
scene.add(HELM); ink.tagParts(HELM);
const ACT = [DOLL, DOLL2, PLANE, SPK, G1RIFLE, HELM];
// fire sprites (moustache, firecrackers)
const fireTex = ctex(128, 256, (c, w, h) => { const gr = c.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, "rgba(255,240,180,1)"); gr.addColorStop(0.35, "rgba(255,170,40,0.95)"); gr.addColorStop(0.75, "rgba(255,70,10,0.6)"); gr.addColorStop(1, "rgba(255,40,0,0)"); c.fillStyle = gr; c.beginPath(); c.moveTo(w / 2, 0); c.quadraticCurveTo(w, h * 0.55, w * 0.8, h); c.lineTo(w * 0.2, h); c.quadraticCurveTo(0, h * 0.55, w / 2, 0); c.fill(); });
const FIRES = Array.from({ length: 10 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: fireTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.center.set(0.5, 0.05); s.visible = false; scene.add(s); return s; });
let fireN = 0;
function flameAt(p, h, t, i) { if (fireN >= FIRES.length) return; const s = FIRES[fireN++]; s.visible = true; s.position.copy(p); const k = 0.85 + Math.sin(t * 19 + i * 2) * 0.15 + Math.sin(t * 31 + i) * 0.08; s.scale.set(h * 0.5 * k, h * k, 1); s.material.rotation = Math.sin(t * 7 + i) * 0.15; }
// doll helpers. a doll's "neck" is ~1.0 above its feet
function doll(D, p, ry = 0, flop = 0, t = 0, o = {}) {
  D.visible = true; D.position.copy(p); D.rotation.set(o.rx || 0, ry, o.rz || 0, "YXZ"); D.scale.setScalar(o.s || 1); D.userData.set(flop, t);
  const c = D.userData.canopy; c.visible = !!o.chute; if (o.chute) { const k = o.chute; c.scale.set(lerp(0.15, 1, k), lerp(0.4, 1, k), lerp(0.15, 1, k)); c.rotation.set(o.crx || 0, 0, o.crz || 0); }
  D.updateMatrixWorld(true);
}
const handW = (ch, i) => { ch.arms[i].userData.hand.updateMatrixWorld(true); return ch.arms[i].userData.hand.getWorldPosition(V(0, 0, 0)); };
function dollInHand(D, ch, i, ry, flop, t, o = {}) { const h = handW(ch, i); doll(D, h.clone().add(V(0, -1.0 * (o.s || 1), 0)), ry, flop, t, o); }
// firecracker pops on/around a point
function pops(p, t, rate = 7, size = 0.9, seed = 1) {
  const r = rng(seed); const n0 = Math.floor(t * rate);
  for (let n = n0 - 3; n <= n0; n++) { if (n < 0) continue; const a = t - n / rate; const rr = rng(seed * 97 + n); const q = p.clone().add(V((rr() - 0.5) * 0.7, rr() * 0.6, (rr() - 0.5) * 0.7)); if (a < 0.09) flashAt(q, size * (1 - a / 0.09) + 0.2, n); puffAt(q.clone().add(V(0, a * 0.8, 0)), a, 0.6, size * 0.9, "#c9c4b8", 0.8); }
}
// ---------------- sets ----------------
const SETS = {};
const SKX = 1000, WX = -1000, BX = 3000; // sky / woods / beach offsets (cabin at origin)
function tagProps(g) { g.traverse((o) => { if (o.userData.prop) ink.tagParts(o); }); }
const CAB = { R: 2.2, cy: 1.2, DX: 2.0, DW: 0.85, DY0: 0.05, DY1: 2.25 };
function buildCabin() {
  const g = new THREE.Group();
  const shellT = ctex(512, 512, (c, w, h) => { c.fillStyle = "#6a6d58"; c.fillRect(0, 0, w, h); const r = rng(5); for (let i = 0; i < 6000; i++) { c.fillStyle = `rgba(0,0,0,${r() * 0.06})`; c.fillRect(r() * w, r() * h, 3, 3); } c.strokeStyle = "rgba(30,30,22,0.45)"; c.lineWidth = 3; for (let y = 0; y < h; y += 64) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } c.fillStyle = "rgba(40,40,30,0.7)"; for (let y = 16; y < h; y += 64) for (let x = 8; x < w; x += 24) { c.beginPath(); c.arc(x, y, 2.5, 0, 7); c.fill(); } });
  shellT.wrapS = shellT.wrapT = THREE.RepeatWrapping; shellT.repeat.set(4, 2);
  const shellM = new THREE.MeshStandardMaterial({ map: shellT, roughness: 0.85, side: THREE.BackSide }); const capM = new THREE.MeshStandardMaterial({ map: shellT, roughness: 0.85 });
  // shell: cylinder around x, with the door opening cut out on the -z side
  const NX = 56, NT = 64, X0 = -7, X1 = 7, pos = [], uv = [], idx = [];
  for (let i = 0; i <= NX; i++) for (let j = 0; j <= NT; j++) { const x = lerp(X0, X1, i / NX), th = (j / NT) * Math.PI * 2; pos.push(x, CAB.cy + Math.sin(th) * CAB.R, Math.cos(th) * CAB.R); uv.push(i / NX, j / NT); }
  const at = (i, j) => i * (NT + 1) + j;
  for (let i = 0; i < NX; i++) for (let j = 0; j < NT; j++) {
    const xm = lerp(X0, X1, (i + 0.5) / NX), thm = ((j + 0.5) / NT) * Math.PI * 2, ym = CAB.cy + Math.sin(thm) * CAB.R, zm = Math.cos(thm) * CAB.R;
    if (ym < -0.05) continue; // below floor
    if (zm < 0 && Math.abs(xm - CAB.DX) < CAB.DW && ym > CAB.DY0 && ym < CAB.DY1) continue; // door
    idx.push(at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1));
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); sg.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); sg.setIndex(idx); sg.computeVertexNormals();
  const shell = M(sg, shellM); g.add(shell);
  for (const x of [X0, X1]) { const cap = M(new THREE.CircleGeometry(CAB.R, 48), capM); cap.position.set(x, CAB.cy, 0); cap.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2; g.add(cap); }
  const floorM = new THREE.MeshStandardMaterial({ map: woodTex("#5b4a35", 11), roughness: 0.85 });
  const floor = M(new THREE.BoxGeometry(14, 0.1, 3.7), floorM); floor.position.y = -0.05; g.add(floor);
  const ribM = mat("#55584a", { metalness: 0.3, roughness: 0.6 });
  for (let x = -6; x <= 6.01; x += 1.5) { if (Math.abs(x - CAB.DX) < 1.0) continue; const rg = new THREE.TorusGeometry(CAB.R - 0.05, 0.06, 6, 32, 2.55); rg.rotateZ(-0.6); const rb = M(rg, ribM); rb.rotation.y = Math.PI / 2; rb.position.set(x, CAB.cy, 0); g.add(rb); }
  // door frame
  for (const dx of [-1, 1]) { const fr = M(new RoundedBoxGeometry(0.14, CAB.DY1 - CAB.DY0, 0.3, 2, 0.04), mat("#3e4034", { metalness: 0.4 })); fr.position.set(CAB.DX + dx * (CAB.DW + 0.05), (CAB.DY0 + CAB.DY1) / 2, -Math.sqrt(CAB.R * CAB.R - 0.25) + 0.05); g.add(fr); }
  // benches (split around the door on the -z side)
  const benchM = new THREE.MeshStandardMaterial({ map: woodTex("#6b5a3e", 13), roughness: 0.8 });
  for (const [x0, x1, z] of [[-6.5, 6.5, 1.45], [-6.5, CAB.DX - 1.1, -1.45], [CAB.DX + 1.1, 6.5, -1.45]]) { const b = M(new RoundedBoxGeometry(x1 - x0, 0.1, 0.55, 2, 0.03), benchM); b.position.set((x0 + x1) / 2, 0.6, z); g.add(b); for (let x = x0 + 0.4; x < x1; x += 1.6) { const l = M(new THREE.CylinderGeometry(0.035, 0.035, 0.6, 6), ribM); l.position.set(x, 0.3, z); g.add(l); } }
  // static line + hooks, lamp
  const cab = M(new THREE.CylinderGeometry(0.03, 0.03, 13, 8), mat("#c9c3ad", { metalness: 0.6 })); cab.rotation.z = Math.PI / 2; cab.position.set(0, 2.95, -0.7); g.add(cab);
  const lamp = M(new THREE.SphereGeometry(0.11, 14, 10), new THREE.MeshBasicMaterial({ color: "#ff3b2a" })); lamp.position.set(CAB.DX + 1.25, 2.55, -1.55); g.add(lamp); g.userData.lamp = lamp;
  const L1 = new THREE.PointLight("#ff5a40", 3.2, 8, 1.5); L1.position.set(CAB.DX + 0.8, 2.4, -0.9); g.add(L1);
  const L2 = new THREE.PointLight("#c9d2ff", 7, 12, 1.4); L2.position.set(-1.5, 2.6, 0.9); g.add(L2); const L3 = new THREE.PointLight("#fff0d8", 4, 9, 1.4); L3.position.set(4.5, 2.5, 0.8); g.add(L3);
  // a pile of spare dummies near the door
  const proto = WL.rupert(5); const pile = [];
  [[3.6, -0.7, 0.4, 1.45], [4.3, -0.35, -0.6, 1.5], [3.9, 0.15, 2.2, 1.4], [4.8, -0.9, 0.9, 1.52], [4.4, 0.4, 2.8, 1.47], [4.0, -0.25, 1.4, 1.3]].forEach(([x, z, ry, rx], i) => { const d = proto.clone(true); d.position.set(x, 0.14 + (i > 3 ? 0.25 : 0), z); d.rotation.set(rx, ry, 0, "YXZ"); g.add(d); pile.push(d); });
  g.userData.prop = false; for (const d of pile) ink.tagParts(d);
  scene.add(g); return g;
}
const SWARM_SKY = [];
function buildSky() {
  const g = new THREE.Group(); g.position.set(SKX, 0, 0);
  const r = rng(31), list = [];
  for (let i = 0; i < 140; i++) list.push({ x: -10 - r() * 60, y: -6 - r() * 50, z: 10 - r() * 160, s: 1.1 + r() * 0.5, ph: r() * 6 });
  const sw = WL.chuteSwarm(list, 3); g.add(sw); g.userData.swarm = sw;
  // other planes in formation (simple silhouettes)
  const pl = []; for (const [x, y, z] of [[22, 6, -30], [-18, 9, -55], [40, 14, -80]]) { const p = WL.transportPlane(2); p.position.set(x, y, z); g.add(p); pl.push(p); }
  g.userData.planes = pl; tagProps(g); scene.add(g); return g;
}
const hWoods = (x, z) => WL.fbm(x * 0.03 + 9, z * 0.03, 3) * 1.6 * clamp((Math.hypot(x, z) - 13) / 25, 0, 1);
const TREE_HANG = [[-9, -14], [8, -15], [-15, -6], [15, -3]];
const GERS = [], ARMY = [];
function buildWoods() {
  const g = new THREE.Group(); g.position.set(WX, 0, 0);
  g.add(WL.terrainM(400, 160, hWoods, WL.grassMaterial(), (c, x, y, z) => { const n = WL.fbm(x * 0.06, z * 0.06, 2); c.setRGB(0.92 + n * 0.12, 0.95 + n * 0.08, 0.9 + n * 0.05); }));
  g.add(WL.tufts(2400, { x0: -25, x1: 25, z0: -25, z1: 20 }, hWoods, 5));
  const r = rng(44), list = [];
  for (let i = 0; i < 260; i++) { const x = (r() - 0.5) * 220, z = (r() - 0.5) * 220; const d = Math.hypot(x, z); if (d < 13 || (z > 0 && Math.abs(x) < 9 && z < 60)) continue; list.push({ x, z, s: 0.9 + r() * 0.7 }); }
  for (const [x, z] of TREE_HANG) list.push({ x, z, s: 1.05, ry: 0 });
  g.add(WL.leafTrees(list, hWoods, 6, 50, 8));
  const bl = []; for (let i = 0; i < 90; i++) { const a = r() * Math.PI * 2, d = 9 + r() * 14; bl.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, s: 0.7 + r() * 0.9 }); }
  bl.push({ x: -7.5, z: -3.2, s: 1.3 }, { x: -6.2, z: -4.4, s: 1.1 }, { x: 4.5, z: -5.5, s: 1.4 });
  g.add(WL.scatter(WL.greenBushGeo(7), bl, hWoods));
  // dummies caught in the trees (canopy draped over the crown)
  const proto = WL.rupert(7); proto.userData.canopy.visible = true; proto.userData.set(0.3, 1);
  TREE_HANG.forEach(([x, z], i) => { const d = proto.clone(true); d.position.set(x + 0.9, 3.4 + (i % 2) * 0.5, z + 0.8); d.rotation.set(0.15, i * 1.3, (i % 2 ? 1 : -1) * 0.25); const cn = d.children[d.children.length - 1]; cn.rotation.set(0.5, 0, 0.6); cn.position.y = 0.6; g.add(d); ink.tagParts(d); });
  // reserve camp: crates, a log, lantern glow
  const cr1 = WL.deSnow(WL.crate("", 3)); cr1.position.set(-2.2, 0, 1.8); cr1.scale.setScalar(0.7); g.add(cr1);
  const cr2 = WL.deSnow(WL.crate("", 4)); cr2.position.set(1.6, 0, 2.4); cr2.scale.setScalar(0.7); g.add(cr2);
  const lg = WL.log(3.2); lg.position.set(-0.2, 0.3, -1.2); lg.rotation.y = 0.2; g.add(lg);
  // HQ tent + map table
  const tent = WL.deSnow(WL.tent(5)); tent.position.set(13, 0, -6); tent.rotation.y = -0.9; g.add(tent);
  const tbl = WL.deSnow(WL.crate("", 8)); tbl.position.set(10.2, 0, -3.6); tbl.scale.set(1.3, 0.95, 0.9); tbl.rotation.y = -0.9; g.add(tbl);
  const mapT = ctex(256, 192, (c, w, h) => { c.fillStyle = "#efe4c4"; c.fillRect(0, 0, w, h); c.strokeStyle = "#5a7a9a"; c.lineWidth = 4; c.beginPath(); c.moveTo(0, h * 0.7); c.bezierCurveTo(w * 0.3, h * 0.6, w * 0.6, h * 0.8, w, h * 0.65); c.stroke(); c.fillStyle = "#c0392b"; c.font = "bold 40px sans-serif"; c.fillText("X", w * 0.45, h * 0.45); });
  const mp = M(new THREE.PlaneGeometry(1.3, 0.95), new THREE.MeshStandardMaterial({ map: mapT, roughness: 0.9 })); mp.rotation.x = -Math.PI / 2; mp.position.set(10.2, 0.97, -3.6); mp.rotation.z = -0.9; g.add(mp);
  // falling swarm high above the woods
  const sl = []; for (let i = 0; i < 170; i++) sl.push({ x: (r() - 0.5) * 90, y: 14 + r() * 50, z: -6 - r() * 60, s: 1.8 + r() * 0.9, ph: r() * 6 });
  const sw = WL.chuteSwarm(sl, 4); g.add(sw); g.userData.swarm = sw;
  for (let i = 0; i < 10; i++) { const c = gerProto[i % 2].root.clone(true); g.add(c); GERS.push({ root: c, i }); }
  tagProps(g); for (const G of GERS) ink.tagParts(G.root);
  scene.add(g); return g;
}
const hBeach = (x, z) => { let h = -0.035 * z; if (z > 6) h -= (z - 6) * 0.05; if (z < -24) h += (-24 - z) * 0.12 + WL.fbm(x * 0.06, z * 0.06, 3) * 1.2 * clamp((-24 - z) / 10, 0, 1); return h; };
const BUNK = [2, -36];
function buildBeach() {
  const g = new THREE.Group(); g.position.set(BX, 0, 0);
  g.add(WL.terrainM(400, 180, hBeach, new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 1 }), (c, x, y, z) => { const n = WL.fbm(x * 0.08, z * 0.08, 2); c.set(z < -30 ? "#7f9a55" : z > 4 ? "#b79f74" : "#dcc69a"); c.offsetHSL(0, 0, n * 0.05); }));
  const wat = WL.water(600, 300); wat.position.set(0, -0.45, 160); g.add(wat); g.userData.anim = [wat];
  wat.material.uniforms.deep.value.set("#3d6f86"); wat.material.uniforms.shallow.value.set("#6aa6b0");
  const r = rng(61);
  for (let i = 0; i < 16; i++) { const h = WL.hedgehog(i * 1.7); const x = -30 + r() * 60, z = -2 + r() * 12; h.position.set(x, hBeach(x, z) - 0.1, z); g.add(h); }
  const bk = WL.bunker(); bk.position.set(BUNK[0], hBeach(BUNK[0], BUNK[1]) - 0.3, BUNK[1]); g.add(bk); g.userData.bunker = bk;
  const ch = WL.deSnow(WL.crate("", 9)); ch.scale.setScalar(0.55); ch.position.set(BUNK[0] + 3.4, hBeach(BUNK[0] + 3.4, BUNK[1] + 2.6) - 0.05, BUNK[1] + 2.6); g.add(ch);
  const LC = [WL.landingCraft(1), WL.landingCraft(2), WL.landingCraft(3)]; LC.forEach((l, i) => { g.add(l); }); g.userData.lc = LC;
  const tl = []; for (let i = 0; i < 40; i++) { const x = (r() - 0.5) * 120, z = -30 - r() * 30; tl.push({ x, z, s: 0.8 + r() * 0.6 }); }
  g.add(WL.tufts(1500, { x0: -30, x1: 30, z0: -45, z1: -27 }, hBeach, 8));
  for (let i = 0; i < 14; i++) { const c = usProto[i % 3].root.clone(true); g.add(c); ARMY.push({ root: c, i }); }
  for (const p of [...usProto, ...gerProto]) p.root.visible = false;
  tagProps(g); for (const A of ARMY) ink.tagParts(A.root);
  scene.add(g); return g;
}
// ---------------- light presets ----------------
function light(preset, set) {
  scene.fog.color.set("#d7e5f0"); scene.fog.near = 70; scene.fog.far = 300;
  hemi.color.set("#e4efff"); hemi.groundColor.set("#8a9a6a"); hemi.intensity = 1.1; sun.color.set("#fff0dc"); sun.intensity = 2.5;
  renderer.toneMappingExposure = 0.95; nightG.visible = false; clouds.userData.tint("#ffffff", 1); hills.userData.tint("#ffffff"); hills.visible = set !== "sky" && set !== "cabin";
  WL.setSky(dome, preset === "cabin" ? "night" : preset, V(0.5, 0.35, -1));
  for (const s of Object.values(SETS)) for (const a of s.userData.anim || []) if (a.material?.uniforms?.night) a.material.uniforms.night.value = preset === "night" ? 1 : 0;
  if (preset === "dawn") { scene.fog.color.set("#f4d9c2"); sun.color.set("#ffc48a"); sun.intensity = 2.6; hemi.color.set("#ffe2c8"); clouds.userData.tint("#ffd9c0", 1); hills.userData.tint("#f0c8b4"); }
  if (preset === "night" || preset === "cabin") { scene.fog.color.set("#14204a"); scene.fog.near = 40; scene.fog.far = 260; hemi.color.set("#7a90d0"); hemi.groundColor.set("#2a3456"); hemi.intensity = 1.05; sun.color.set("#b8c8ff"); sun.intensity = 1.2; nightG.visible = true; clouds.userData.tint("#1c2748", 0.45); hills.userData.tint("#30406a"); renderer.toneMappingExposure = 1.15; }
  if (preset === "cabin") { hemi.intensity = 1.0; hemi.color.set("#b0b4d8"); sun.intensity = 0.9; scene.fog.near = 60; renderer.toneMappingExposure = 1.2; }
}
function sunAt(target, dir, R = 12) { sun.position.copy(target).addScaledVector(dir.clone().normalize(), 60); sun.target.position.copy(target); sun.target.updateMatrixWorld(); const c = sun.shadow.camera; if (c.right !== R) { c.left = -R; c.right = R; c.top = R; c.bottom = -R; c.updateProjectionMatrix(); } }
// ---------------- shot helpers ----------------
const SH = [];
function S(t, set, lp, fov, cam, fn, o = {}) { SH.push({ t, set, lp, fov, cam, fn, o }); }
const C = (p0, l0, p1, l1, e = eio) => (u) => ({ pos: p0.clone().lerp(p1 || p0, e(u)), look: l0.clone().lerp(l1 || l0, e(u)) });
const T = (w, x) => { const nm = (q) => q.replace(/[^a-z0-9']/gi, "").toLowerCase(); let best = null; for (const o of W) if (nm(o.w) === w && (best === null || Math.abs(o.s - (x ?? 0)) < Math.abs(best - (x ?? 0)))) { best = o.s; if (x === undefined) break; } if (best === null) throw new Error("cue " + w); return best; };
function put(ch, x, y, z, ry = 0) { ch.root.visible = true; ch.root.position.set(x, y, z); ch.root.rotation.y = ry; ch.root.updateMatrixWorld(true); }
const SV = (x, y, z) => V(x + SKX, y, z), WV = (x, y, z) => V(x + WX, y, z), BV = (x, y, z) => V(x + BX, y, z);
function sit(ch, h = 0.45, legOut = false) { ch.rig.position.y = -h; ch.legs.forEach((l) => { l.rotation.x = -1.45; l.userData.kn.rotation.x = legOut ? 0.15 : 1.4; }); }
const side = (ch) => V(1, 0, 0).applyQuaternion(ch.root.quaternion);
const local = (ch, x, y, z) => ch.root.localToWorld(V(x * ch.scale, y * ch.scale, z * ch.scale));
function handsOnHips(ch) { const sd = side(ch); ik(ch, 0, local(ch, -0.42, 1.05, 0.05), sd.clone().negate()); ik(ch, 1, local(ch, 0.42, 1.05, 0.05), sd); }
function FIT(pts, dir, fov, o = {}) {
  const m = o.m ?? 1.12, push = o.push ?? 0.05, dz = dir.clone().normalize();
  return (u) => {
    const P = typeof pts === "function" ? pts(u) : pts;
    const bb = new THREE.Box3().setFromPoints(P), c = bb.getCenter(V(0, 0, 0)); if (o.dy) c.y += o.dy;
    const fwd = dz.clone().negate(), right = new THREE.Vector3().crossVectors(fwd, V(0, 1, 0)).normalize(), up = new THREE.Vector3().crossVectors(right, fwd);
    const tv = Math.tan((fov * Math.PI) / 360), th = tv * (1080 / 1920);
    let D = 1;
    for (const p of P) { const r = p.clone().sub(c), x = Math.abs(r.dot(right)), y = Math.abs(r.dot(up)), z = r.dot(fwd); D = Math.max(D, (x * m) / th - z, (y * m) / tv - z); }
    D *= 1 + push * (1 - 2 * eio(u));
    return { pos: c.clone().addScaledVector(dz, D), look: c };
  };
}
const body = (x, z, y0 = 0, h = 2.45) => [V(x, y0, z), V(x, y0 + h, z), V(x + 0.45, y0 + h * 0.5, z), V(x - 0.45, y0 + h * 0.5, z)];
const bodyV = (p, h = 2.45) => body(p.x, p.z, p.y, h);
const headPts = (ch, below = 0.9) => { const h = ch.headWorld(); return [h.clone().add(V(0, 0.75, 0)), h.clone().add(V(0, -below, 0)), h.clone().add(V(0.55, 0, 0)), h.clone().add(V(-0.55, 0, 0))]; };
const dollPts = (D) => { const p = D.position; return [p.clone(), p.clone().add(V(0, 1.25 * D.scale.y, 0)), p.clone().add(V(0.35, 0.6, 0)), p.clone().add(V(-0.35, 0.6, 0))]; };
// cabin fx: night clouds rushing past the open door, red lamp flicker
function cabinFx(t) { for (let i = 0; i < 7; i++) { const x = 30 - ((t * 38 + i * 9.3) % 64), z = -6 - (i % 3) * 5, y = 1 + ((i * 37) % 5) - 2.5; puffAt(V(x, y, z), 0.5, 1.2, 6 + (i % 3) * 2, "#3a4775", 0.55); } }
// ================= SHOTS =================
const DOOR = V(CAB.DX, 1.1, -2.25);
const HERO_D = V(2.95, 0, -1.2); // hero's spot by the door
// throw path: from hand position H out through the door
function thrown(D, H, a, spin = 1, flop = 1) { const out = V(CAB.DX - 0.2, 1.0, -3.4), far = V(CAB.DX - 2.5, -3, -14); let p; if (a < 0.35) p = H.clone().lerp(out, eout(a / 0.35)); else { const b = (a - 0.35) / 0.65; p = out.clone().lerp(far, b).add(V(0, -2 * b * b, 0)); } doll(D, p, a * 6 * spin, flop, a * 3, { rx: a * 7 * spin }); }
// 1 0.00 "He threw a soldier" — the hero swings a dummy out through the door
S(0, "cabin", "cabin", 34, FIT([...bodyV(HERO_D), DOOR.clone().add(V(-0.8, 1.2, 0)), DOOR.clone().add(V(-0.9, -1.0, 0)), V(3.6, 0, -0.4)], V(0.25, 0.12, 1), 34), (t, d) => {
  put(hero, HERO_D.x, 0, HERO_D.z, 0.35); cabinFx(t);
  const sw = seg(t, 0.05, 0.4), rel = 0.42;
  const sd = side(hero), hp = local(hero, lerp(0.85, -0.6, eio(sw)), lerp(1.5, 1.85, eio(sw)), lerp(0.3, 0.45, eio(sw)));
  ik(hero, 1, hp, sd); ik(hero, 0, local(hero, -0.4, 1.1, 0.3), sd.clone().negate());
  if (t < rel) dollInHand(DOLL, hero, 1, -1.2, 0.6, t); else thrown(DOLL, handW(hero, 1), (t - rel) / 0.6);
  hero.rig.rotation.y = lerp(0.35, -0.5, eio(sw)); hero.setFace({ eyes: t < rel ? "squint" : "happy", mouth: t < rel ? "grit" : "grin", brows: "up" });
}, { sunDir: V(-0.3, 0.8, -1) });
// exterior plane helpers: plane at the sky-set origin flying +z
const PL0 = SV(0, 0, 0);
function planeFly(t) { PLANE.visible = true; PLANE.position.copy(PL0); PLANE.rotation.set(0, 0, Math.sin(t * 0.9) * 0.04); PLANE.userData.update(t); PLANE.updateMatrixWorld(true); const sw = SETS.sky.userData.swarm; sw.userData.update(t + 3, 1.4); for (const p of SETS.sky.userData.planes) p.userData.update(t); }
const DOORW = () => PLANE.localToWorld(PLANE.userData.door.clone());
function dropFromDoor(D, a, o = {}) { const p = DOORW().add(V(-1.2 * Math.min(a, 0.8) - a * 0.4, -3.2 * a * a - a * 0.5, -14 * a)); const ck = o.chute ? eout(seg(a, 0.35, 0.4)) : 0; doll(D, p, a * 3, 1 - ck * 0.6, a * 4, { rx: (1 - ck) * a * 5, chute: ck > 0 ? ck : 0 }); return p; }
function cloudsRush(t, n = 8, tint = "#2f3d68") { for (let i = 0; i < n; i++) { const z = 40 - ((t * 42 + i * 13) % 110), x = ((i * 53) % 60) - 40, y = ((i * 29) % 26) - 16; puffAt(SV(x, y, z), 0.55, 1.2, 14 + (i % 4) * 4, tint, 0.5); } }
// 2 0.71 "out of a plane" — outside: the dummy tumbles out of the door
S(T("out", 0.71), "sky", "night", 36, C(SV(-11, -2.2, -1.5), SV(-1.5, -0.6, -4.5), SV(-11.5, -2.6, -2.5), SV(-2.2, -1.6, -6)), (t, d) => {
  planeFly(t); cloudsRush(t); dropFromDoor(DOLL, t * 0.55);
}, { sunDir: V(-0.5, 0.7, -0.4), R: 20 });
// 3 1.34 "at one in the morning" — wide: transports against the moon, a canopy opens behind
S(T("at", 1.34), "sky", "night", 40, C(SV(-34, -6, 34), SV(-6, 2, -12), SV(-33, -5.5, 32), SV(-6, 2.5, -14)), (t, d) => {
  planeFly(t); cloudsRush(t, 6); dropFromDoor(DOLL, 0.55 + t * 0.4, { chute: true });
}, { sunDir: V(-0.5, 0.7, -0.4), R: 30 });
// 4 2.24 "and the soldier was" — close on the falling dummy, its canopy blossoms
S(T("and", 2.24), "sky", "night", 32, FIT(() => [DOLL.position.clone().add(V(0, -0.1, 0)), DOLL.position.clone().add(V(0, 2.4, 0)), DOLL.position.clone().add(V(1, 1.4, 0)), DOLL.position.clone().add(V(-1, 1.4, 0))], V(-0.9, -0.3, 0.6), 32, { push: 0.08 }), (t, d) => {
  planeFly(t + 2); cloudsRush(t + 2, 6); const k = eout(seg(t, 0.05, 0.4));
  doll(DOLL, SV(-20, -30, -40).add(V(0, -t * 1.2, 0)), 0.6 + t * 0.3, 0.9 - k * 0.5, t * 3, { chute: lerp(0.2, 1, k), rx: (1 - k) * 0.8 });
}, { sunDir: V(-0.5, 0.7, -0.4) });
// 5 3.00 "a stuffed sack" — back inside: hero holds the next one up by the scruff
S(T("stuffed"), "cabin", "cabin", 30, FIT(() => [...headPts(hero, 1.4), DOLL.position.clone(), DOLL.position.clone().add(V(0.5, 1.3, 0))], V(0.15, 0.1, 1), 30), (t, d) => {
  put(hero, HERO_D.x - 0.4, 0, HERO_D.z + 0.2, -0.25); cabinFx(t);
  const sd = side(hero); ik(hero, 1, local(hero, 0.55, 2.0 + Math.sin(t * 5) * 0.04, 0.45), sd); handsOnHips(hero); ik(hero, 1, local(hero, 0.55, 2.0 + Math.sin(t * 5) * 0.04, 0.45), sd);
  dollInHand(DOLL, hero, 1, 0.2, 0.5, t); hero.setFace({ eyes: "happy", mouth: "smile", look: [0.6, 0.1] }); hero.headG.rotation.y = 0.35;
}, { sunDir: V(-0.3, 0.8, -1) });
// 6 3.69 "half his size" — dummy stood next to him: it reaches his belt
S(T("half"), "cabin", "cabin", 32, FIT([...body(2.4, -0.6), V(3.3, 0, -0.6), V(3.3, 1.3, -0.6)], V(0, 0.15, 1), 32), (t, d) => {
  put(hero, 2.4, 0, -0.6, 0.2); cabinFx(t);
  doll(DOLL, V(3.25, 0, -0.55), -0.2, 0, 0); const sd = side(hero);
  ik(hero, 1, V(3.25, 1.32, -0.45), sd.clone().add(V(0, 1, 0))); ik(hero, 0, local(hero, -0.42, 1.05, 0.05), sd.clone().negate());
  hero.setFace({ eyes: "smug", mouth: "smirk", brows: "raise", look: [0.5, -0.3] });
}, { sunDir: V(-0.3, 0.8, -1) });
// 7 4.43 "His sergeant grabs him by the collar" — sarge yanks him up by the collar
S(T("his", 4.43), "cabin", "cabin", 32, FIT([...body(1.0, -0.4, 0, 2.6), ...body(2.2, -0.75, 0.2)], V(0.55, 0.15, 1), 32), (t, d) => {
  const k = eout(seg(t, 0.1, 0.25));
  put(sarge, 1.0, 0, -0.4, 1.9); put(hero, 2.25, k * 0.25, -0.75, -1.25); cabinFx(t);
  const nk = hero.headWorld().add(V(0, -0.55, 0)); const sd = side(sarge);
  ik(sarge, 1, lerp(0, 1, k) > 0.5 ? nk.clone().add(V(-0.25, 0, 0.12)) : local(sarge, 0.4, 1.3, 0.5), sd); ik(sarge, 0, nk.clone().add(V(-0.25, 0, -0.12)).lerp(local(sarge, -0.4, 1.1, 0.4), 1 - k), sd.clone().negate());
  hero.legs.forEach((l, i) => (l.rotation.x = Math.sin(t * 16 + i * 3) * 0.4 * k));
  sarge.setFace({ eyes: "angry", brows: "angry", mouth: "grit" }); sarge.tint("#7b3fb0", 0.25 * k);
  hero.setFace({ eyes: "wide", brows: "up", mouth: "o" });
}, { sunDir: V(-0.3, 0.8, -1) });
// 8 5.74 "goes, what are you doing?" — close shout
S(T("goes"), "cabin", "cabin", 28, FIT(() => headPts(sarge, 1.2), V(0.6, 0.06, 1), 28), (t, d) => {
  put(sarge, 1.0, 0, -0.4, 1.9); sarge.rig.rotation.x = 0.15; cabinFx(t);
  sarge.setFace({ eyes: "angry", brows: "angry", mouth: Math.sin(t * 18) > -0.2 ? "shout" : "grit" }); sarge.tint("#7b3fb0", 0.4 + 0.1 * Math.sin(t * 9));
  handsOnHips(sarge); ik(sarge, 1, local(sarge, 0.45, 1.8 + Math.sin(t * 14) * 0.08, 0.6), side(sarge));
  const m = sarge.mouthWorld(); const fw = V(0, 0, 1).applyQuaternion(sarge.root.quaternion);
  for (let i = 0; i < 4; i++) { const a = (t * 2 + i / 4) % 1; puffAt(m.clone().addScaledVector(fw, 0.15 + a * 0.6).add(V(0, -a * 0.3, 0)), a * 0.5, 0.5, 0.12, "#bfe4ff", 0.8); }
}, { sunDir: V(-0.3, 0.8, 1) });
// 9 7.14 "The biggest invasion in history" — map: a sea full of boats
S(T("the", 7.14), "cabin", "cabin", 30, C(V(0, 1, 0), V(0, 1, -1)), () => {}, { diagram: "invasion" });
// 10 8.37 "starts in a few hours" — taps his wristwatch
S(T("starts"), "cabin", "cabin", 28, FIT(() => [...headPts(sarge, 1.6), handW(sarge, 0)], V(0.2, 0.08, 1), 28), (t, d) => {
  put(sarge, 1.0, 0, -0.4, 0.3); cabinFx(t);
  const sd = side(sarge), wr = local(sarge, -0.15, 1.55, 0.55); ik(sarge, 0, wr, sd.clone().negate());
  ik(sarge, 1, wr.clone().add(V(0.12, 0.08 + Math.abs(Math.sin(t * 12)) * 0.12, 0.05)), sd);
  sarge.setFace({ eyes: "angry", brows: "angry", mouth: "shout", look: [-0.3, -0.3] }); sarge.tint("#7b3fb0", 0.3);
}, { sunDir: V(-0.3, 0.8, 1) });
// 11 9.17 "and you're chucking dolls out the door!" — points at the pile
S(T("and", 9.17), "cabin", "cabin", 36, FIT([...body(0.6, 0.2, 0, 2.6), ...bodyV(HERO_D), V(4.8, 0, -1), V(4.8, 0.6, 0.6), DOOR.clone().add(V(0, 1.2, 0))], V(0.1, 0.25, 1), 36), (t, d) => {
  put(sarge, 0.6, 0, 0.2, 1.3); put(hero, HERO_D.x, 0, HERO_D.z, 0.6); cabinFx(t);
  const sd = side(sarge); handsOnHips(sarge); ik(sarge, 1, local(sarge, 0.4, 1.75, 1.0), sd); sarge.setFace({ eyes: "angry", brows: "angry", mouth: "shout" }); sarge.tint("#7b3fb0", 0.3);
  dollInHand(DOLL, hero, 1, 0.5, 0.4, t); ik(hero, 1, local(hero, 0.45, 1.35, 0.3), side(hero)); dollInHand(DOLL, hero, 1, 0.5, 0.4, t);
  hero.setFace({ eyes: "round", mouth: "flat", brows: "up", look: [-0.6, 0] }); hero.headG.rotation.y = -0.6;
}, { sunDir: V(-0.3, 0.8, 1) });
// 12 10.54 "But he just tosses out another one" — casual flick over the shoulder
S(T("but"), "cabin", "cabin", 34, FIT([...bodyV(HERO_D), DOOR.clone().add(V(-0.9, 1.1, -0.2)), DOOR.clone().add(V(-0.9, -1.1, -0.2)), V(3.8, 1.5, -0.3)], V(0.45, 0.12, 1), 34), (t, d) => {
  put(hero, HERO_D.x, 0, HERO_D.z, 0.5); cabinFx(t);
  const sw = eio(seg(t, 0.15, 0.35)), rel = 0.45, sd = side(hero);
  ik(hero, 1, local(hero, lerp(0.45, 0.3, sw), lerp(1.35, 2.3, sw), lerp(0.3, -0.5, sw)), sd); ik(hero, 0, local(hero, -0.42, 1.05, 0.05), sd.clone().negate());
  if (t < rel) dollInHand(DOLL, hero, 1, 0.5, 0.4, t); else thrown(DOLL, handW(hero, 1), (t - rel) / 0.8, -1);
  hero.setFace({ eyes: "closed", mouth: "smile", brows: "raise" }); hero.headG.rotation.y = 0.25;
}, { sunDir: V(-0.3, 0.8, 1) });
// 13 11.86 "says, they're going to panic." — smug close-up, wind in his face
S(T("says"), "cabin", "cabin", 26, FIT(() => headPts(hero, 1.2), V(-0.25, 0.05, 1), 26), (t, d) => {
  put(hero, HERO_D.x, 0, HERO_D.z, 0.25); idle(hero, t); cabinFx(t);
  hero.setFace({ eyes: "smug", mouth: t > 0.5 ? "grin" : "smirk", brows: "raise" }); hero.headG.rotation.z = Math.sin(t * 3) * 0.04;
  const sd = side(hero); ik(hero, 1, local(hero, 0.35, 1.95, 0.45), sd); ik(hero, 0, local(hero, -0.42, 1.05, 0.05), sd.clone().negate());
}, { sunDir: V(-0.3, 0.8, 1) });
// ----- beach -----
function crafts(t, ramp = 0, z0 = 30, speed = 3) { SETS.beach.userData.lc.forEach((l, i) => { const x = [-6, 7, 20][i], z = Math.max([16, 19, 22][i], z0 + i * 6 - t * speed); l.position.set(x, -0.35 + Math.sin(t * 2 + i) * 0.05, z); l.rotation.set(Math.sin(t * 1.6 + i) * 0.02, 0, Math.sin(t * 1.3 + i) * 0.02); l.userData.ramp.rotation.x = -ramp * 1.25; l.updateMatrixWorld(true); }); }
function charge(t, n = 14, z0 = 12, speed = 4.5) { ARMY.forEach((A, i) => { const r = A.root; r.visible = i < n; const lane = i % 7, row = Math.floor(i / 7); const x = -10 + lane * 3.6 + (row % 2) * 1.4, z = z0 + row * 3.2 - t * speed + ((i * 37) % 10) * 0.12; r.position.set(x, hBeach(x, z), z); r.rotation.y = Math.PI + Math.sin(i) * 0.15; gait(r, t * speed + i * 0.41, { arms: 0.6, lean: 0.18 }); }); }
// 14 13.17 "You see, at dawn the army" — landing craft ploughing in at dawn
S(T("you", 13.17), "beach", "dawn", 38, C(BV(-11, 2.6, 2), BV(4, 0.8, 26), BV(-10, 2.4, 3), BV(4, 0.6, 24)), (t, d) => { crafts(t + 1, 0, 40, 4); }, { sunDir: V(0.6, 0.45, 1), R: 26 });
// 15 14.60 "lands on the beaches" — ramp slams down
S(T("lands"), "beach", "dawn", 34, C(BV(-3, 1.6, 5), BV(-6, 1.2, 16)), (t, d) => { crafts(0, eout(seg(t, 0.05, 0.35)), 0); if (t > 0.35) charge(t - 0.35, 7, 13.5, 4); }, { sunDir: V(0.6, 0.45, 1), R: 20, shake: () => T("lands") + 0.35 });
// 16 15.51 "and behind them" — map: the reserve regiment inland
S(T("and", 15.51), "cabin", "cabin", 30, C(V(0, 1, 0), V(0, 1, -1)), () => {}, { diagram: "map2" });
// ----- woods: the reserve camp at night -----
function campCrowd(t, n = 8) { GERS.forEach((G, i) => { const r = G.root; r.visible = i < n; const a = -0.6 + i * 0.38; r.position.set(Math.sin(a) * 6.5, 0, Math.cos(a) * 6.5 - 3); r.rotation.y = a + Math.PI + 0.3 * Math.sin(i * 2); }); }
function camp(t) {
  put(g1, -2.2, 0.42, 1.8, 2.6); g1.root.position.x += WX; sit(g1); g1.setFace({ eyes: "closed", mouth: "mumble" });
  put(g3, WX + 1.6, 0.42, 2.4, 3.6); sit(g3); g3.setFace({ eyes: "tired", mouth: "flat" });
  for (const ch of [g1, g3]) { const sd = side(ch); ik(ch, 0, local(ch, -0.3, 0.75, 0.5), sd.clone().negate()); ik(ch, 1, local(ch, 0.3, 0.75, 0.5), sd); }
}
// 17 16.51 "keeps a whole regiment" — wide: soldiers waiting around the clearing
S(T("keeps"), "woods", "night", 38, C(WV(0, 7, 16), WV(0, 0.8, -2), WV(1.5, 6.4, 14.5), WV(0, 0.8, -2)), (t, d) => { camp(t); campCrowd(t, 10); put(off, WX, 0, -4, 0); idle(off, t); off.setFace({ eyes: "smug", mouth: "smirk", brows: "angry" }); handsOnHips(off); }, { sunDir: V(-0.4, 1, 0.5), R: 18 });
// 18 17.63 "in reserve" — two of them dozing on crates
S(T("reserve"), "woods", "night", 32, FIT([...body(WX - 2.2, 1.8, 0, 2.0), ...body(WX + 1.6, 2.4, 0, 2.0)], V(0.2, 0.25, 1), 32), (t, d) => {
  camp(t); const z = g1.headWorld().add(V(0.3, 0.6, 0)); for (let i = 0; i < 3; i++) { const a = (t * 0.8 + i / 3) % 1; puffAt(z.clone().add(V(a * 0.5, a * 0.8, 0)), a * 0.7, 0.7, 0.25, "#dfe7ff", 0.7); }
}, { sunDir: V(-0.4, 1, 0.5) });
// 19 18.14 "ready to rush down" — map arrow
S(T("ready"), "cabin", "cabin", 30, C(V(0, 1, 0), V(0, 1, -1)), () => {}, { diagram: "map3" });
// 20 19.09 "and shove everyone back into the sea" — map: the push
S(T("shove"), "cabin", "cabin", 30, C(V(0, 1, 0), V(0, 1, -1)), () => {}, { diagram: "map4" });
// ----- sarge tests a dummy -----
const SG_D = V(3.2, 0, -0.2); // sarge stands by the pile
// 21 20.43 "So the sergeant grabs a doll" — snatches one off the pile
S(T("so", 20.43), "cabin", "cabin", 34, FIT([...bodyV(SG_D, 2.6), V(4.6, 0, -0.9), V(4.6, 0.5, 0.6), V(2.6, 2.6, -0.4)], V(0.25, 0.25, 1), 34), (t, d) => {
  const k = eio(seg(t, 0.1, 0.5)); put(sarge, SG_D.x, 0, SG_D.z, 1.3); cabinFx(t);
  sarge.rig.rotation.x = lerp(0.5, 0.05, k); const sd = side(sarge);
  const pick = V(4.2, 0.55, -0.4), up = local(sarge, 0.4, 1.8, 0.55); ik(sarge, 1, pick.clone().lerp(up, k), sd); ik(sarge, 0, local(sarge, -0.42, 1.05, 0.05), sd.clone().negate());
  dollInHand(DOLL, sarge, 1, 1.0, 0.7 * k, t, { rx: (1 - k) * 1.3 });
  sarge.setFace({ eyes: "squint", brows: "angry", mouth: "grit" });
}, { sunDir: V(-0.3, 0.8, 1) });
// 22 21.77 "to prove it's rubbish" — holds it up, sneering
S(T("prove"), "cabin", "cabin", 30, FIT(() => [...headPts(sarge, 1.5), DOLL.position.clone(), DOLL.position.clone().add(V(0, 1.3, 0))], V(-0.15, 0.1, 1), 30), (t, d) => {
  put(sarge, SG_D.x, 0, SG_D.z, 0.1); cabinFx(t); const sd = side(sarge);
  ik(sarge, 1, local(sarge, 0.75, 2.05, 0.5), sd); handsOnHips(sarge); ik(sarge, 1, local(sarge, 0.75, 2.05, 0.5), sd);
  dollInHand(DOLL, sarge, 1, 0.1, 0.5, t); sarge.setFace({ eyes: "smug", brows: "raise", mouth: "frown", look: [0.6, 0.2] }); sarge.headG.rotation.y = 0.3;
}, { sunDir: V(-0.3, 0.8, 1) });
// 23 22.63 "It's floppy." — shakes it: limbs flail
S(T("it's", 22.63), "cabin", "cabin", 28, FIT(() => [...dollPts(DOLL), handW(sarge, 1).add(V(0, 0.3, 0))], V(0.1, 0.05, 1), 28, { m: 1.25 }), (t, d) => {
  put(sarge, SG_D.x, 0, SG_D.z, 0.1); cabinFx(t); const sd = side(sarge);
  ik(sarge, 1, local(sarge, 0.6 + Math.sin(t * 18) * 0.18, 1.95, 0.6), sd); dollInHand(DOLL, sarge, 1, 0.1 + Math.sin(t * 18) * 0.3, 1, t * 2.5);
}, { sunDir: V(-0.3, 0.8, 1) });
// 24 23.26 "It's tiny." — dummy beside his big face
S(T("it's", 23.26), "cabin", "cabin", 28, FIT(() => [...headPts(sarge, 1.2), DOLL.position.clone().add(V(0, 0.4, 0)), DOLL.position.clone().add(V(0, 1.3, 0))], V(0.0, 0.05, 1), 28), (t, d) => {
  put(sarge, SG_D.x, 0, SG_D.z, 0.1); cabinFx(t); const sd = side(sarge);
  ik(sarge, 1, local(sarge, 0.85, 2.4, 0.4), sd); handsOnHips(sarge); ik(sarge, 1, local(sarge, 0.85, 2.4, 0.4), sd); dollInHand(DOLL, sarge, 1, -0.3, 0.2, t);
  sarge.setFace({ eyes: "squint", brows: "raise", mouth: "puff", look: [0.7, 0] }); sarge.headG.rotation.y = 0.4;
}, { sunDir: V(-0.3, 0.8, 1) });
// 25 24.17 "Then it starts going" — a fuse fizzes on its chest
S(T("then"), "cabin", "cabin", 28, FIT(() => [...dollPts(DOLL), ...headPts(sarge, 0.5)], V(0.25, 0.05, 1), 28), (t, d) => {
  put(sarge, SG_D.x, 0, SG_D.z, 0.1); cabinFx(t); const sd = side(sarge);
  ik(sarge, 1, local(sarge, 0.8, 2.3, 0.45), sd); handsOnHips(sarge); ik(sarge, 1, local(sarge, 0.8, 2.3, 0.45), sd); dollInHand(DOLL, sarge, 1, -0.3, 0.2, t);
  const f = DOLL.localToWorld(V(0, 0.68, 0.2)); for (let i = 0; i < 5; i++) { const a = (t * 3 + i / 5) % 1; puffAt(f.clone().add(V(Math.sin(i * 7) * a * 0.3, a * 0.4, 0.1)), a * 0.3, 0.3, 0.12, "#ffd27a", 1); } flashAt(f, 0.35 + Math.sin(t * 40) * 0.1, t * 9);
  sarge.setFace({ eyes: "wide", brows: "up", mouth: "o", look: [0.7, 0] }); sarge.headG.rotation.y = 0.4;
}, { sunDir: V(-0.3, 0.8, 1) });
// 26 24.80 "bang bang bang" — pops; he hops on the spot
S(T("bang", 24.80), "cabin", "cabin", 32, FIT(() => [...bodyV(SG_D, 2.9), DOLL.position.clone()], V(0.3, 0.15, 1), 32), (t, d) => {
  const hop = Math.abs(Math.sin(t * 9)) * 0.3; put(sarge, SG_D.x, hop, SG_D.z, 0.1); cabinFx(t); const sd = side(sarge);
  ik(sarge, 1, local(sarge, 0.95, 1.9, 0.6), sd); ik(sarge, 0, local(sarge, -0.6, 2.2, 0.2), sd.clone().negate()); dollInHand(DOLL, sarge, 1, 0, 0.8, t * 2);
  pops(DOLL.position.clone().add(V(0, 0.6, 0)), t, 7, 0.9, 3); sarge.legs.forEach((l, i) => (l.rotation.x = Math.sin(t * 18 + i * 3) * 0.5));
  sarge.setFace({ eyes: "wide", brows: "up", mouth: "wide" });
}, { sunDir: V(-0.3, 0.8, 1), shake: () => T("bang", 24.80) + 0.05 });
// 27 25.40 "like a machine gun" — the hero cowers, hands over his beret
S(T("like", 25.40), "cabin", "cabin", 40, FIT([...body(1.3, -1.0, -0.5, 2.0), ...body(3.2, -0.2, 0, 2.9)], V(-1, 0.2, 0.35), 40), (t, d) => {
  put(hero, 1.3, 0, -1.0, 1.4); hero.rig.position.y = -0.55; hero.rig.rotation.x = 0.45; cabinFx(t); hero.setFace({ eyes: "closed", brows: "sad", mouth: "grit" });
  const sd = side(hero); hero.head.updateMatrixWorld(true); ik(hero, 0, hero.head.localToWorld(V(-0.3, 0.45, 0.2)), sd.clone().negate()); ik(hero, 1, hero.head.localToWorld(V(0.3, 0.45, 0.2)), sd);
  put(sarge, SG_D.x, Math.abs(Math.sin(t * 9)) * 0.3, SG_D.z, -1.2); const s2 = side(sarge); ik(sarge, 1, local(sarge, 0.95, 1.9, 0.6), s2); ik(sarge, 0, local(sarge, -0.6, 2.2, 0.2), s2.clone().negate()); dollInHand(DOLL, sarge, 1, 0, 0.8, t * 2);
  pops(DOLL.position.clone().add(V(0, 0.6, 0)), t + 0.5, 8, 0.8, 4); sarge.setFace({ eyes: "wide", brows: "up", mouth: "wide" }); sarge.legs.forEach((l, i) => (l.rotation.x = Math.sin(t * 18 + i * 3) * 0.5));
}, { sunDir: V(-0.3, 0.8, 1) });
// 28 26.24 "and he flings it out the door" — hurls it
S(T("and", 26.24), "cabin", "cabin", 34, FIT([...body(2.6, -0.7, 0, 2.6), DOOR.clone().add(V(-0.9, 1.1, -0.2)), DOOR.clone().add(V(-0.9, -1.1, -0.2))], V(-1, 0.15, 0.15), 34), (t, d) => {
  put(sarge, 2.7, 0, -0.6, -2.6); cabinFx(t); const sw = eio(seg(t, 0.05, 0.3)), rel = 0.3, sd = side(sarge);
  ik(sarge, 1, local(sarge, 0.5, lerp(2.3, 1.4, sw), lerp(-0.5, 0.9, sw)), sd); ik(sarge, 0, local(sarge, -0.5, 2.1, 0.3), sd.clone().negate());
  if (t < rel) dollInHand(DOLL, sarge, 1, 0, 0.8, t * 2); else thrown(DOLL, handW(sarge, 1), (t - rel) / 0.5);
  pops(DOLL.position.clone().add(V(0, 0.6, 0)), t + 1, 7, 0.8, 5); sarge.rig.rotation.x = sw * 0.3; sarge.setFace({ eyes: "angry", brows: "angry", mouth: "wide" });
}, { sunDir: V(-0.3, 0.8, 1) });
// 29 27.09 "screaming" — outside: the dummy tumbles away still popping, sarge yelling from the door
S(T("door", 27.09), "sky", "night", 34, C(SV(-9, -1.2, 2), SV(-1.5, -0.2, -4.2), SV(-9.5, -1.5, 1.5), SV(-2.5, -1.4, -6)), (t, d) => {
  planeFly(t); cloudsRush(t); const p = dropFromDoor(DOLL, 0.1 + t * 0.45); pops(p.clone().add(V(0, 0.6, 0)), t, 9, 1.0, 6);
  sarge.root.scale.setScalar(0.85); put(sarge, 0, 0, 0, 0); const dp = DOORW(); sarge.root.position.copy(dp).add(V(0.55, -0.95, 0)); sarge.root.rotation.y = -Math.PI / 2; sarge.root.updateMatrixWorld(true);
  sarge.setFace({ eyes: "wide", brows: "up", mouth: "wide" }); const sd = side(sarge); ik(sarge, 0, local(sarge, -0.6, 2.4, 0.4), sd.clone().negate()); ik(sarge, 1, local(sarge, 0.6, 2.4, 0.4), sd);
}, { sunDir: V(-0.5, 0.7, -0.4), R: 16 });
// ----- down below: the officer -----
function woodsSwarm(t, fall = 1.1) { SETS.woods.userData.swarm.userData.update(t, fall); }
// 30 27.86 "Down below" — high over the dark woods, one canopy drifting down into frame
S(T("down", 27.86), "woods", "night", 40, C(WV(0, 26, 34), WV(0, 2, -6), WV(0, 22, 30), WV(0, 1, -6)), (t, d) => {
  woodsSwarm(t); put(off, WX, 0, -2, 0); off.setFace({ eyes: "round", mouth: "flat" }); handsOnHips(off);
  doll(DOLL, WV(-4, 14 - t * 2.2, 8), t, 0.3, t, { chute: 1 });
}, { sunDir: V(-0.4, 1, 0.5), R: 24 });
// 31 28.94 "an enemy officer looks up" — head tilts back
S(T("officer"), "woods", "night", 28, FIT(() => headPts(off, 1.6), V(0.35, -0.12, 1), 28), (t, d) => {
  put(off, WX, 0, -2, 0.2); handsOnHips(off); const k = eio(seg(t, 0.1, 0.4)); off.headG.rotation.x = -0.55 * k;
  off.setFace({ eyes: k > 0.5 ? "wide" : "round", brows: k > 0.5 ? "up" : "flat", mouth: k > 0.6 ? "o" : "flat", look: [0, 0.6 * k] });
}, { sunDir: V(-0.4, 1, 0.5) });
// 32 29.77 "and sees hundreds of parachutes" — his view: the sky is full of canopies
S(T("sees"), "woods", "night", 46, C(WV(0, 1.8, -2), WV(0, 60, -40), WV(0, 1.8, -2), WV(4, 62, -44)), (t, d) => { woodsSwarm(t + 2); }, { sunDir: V(-0.4, 1, 0.5), R: 30, vig: 1 });
// 33 31.00 "falling out of the dark" — wide: canopies over the treetops, tiny officer gawping
S(T("falling"), "woods", "night", 40, C(WV(-2, 3.5, 14), WV(0, 14, -20), WV(-2.5, 3.2, 13), WV(0, 13, -20)), (t, d) => {
  woodsSwarm(t + 3.5, 1.3); put(off, WX, 0, -2, 3.0); off.headG.rotation.x = -0.5; off.setFace({ eyes: "wide", brows: "up", mouth: "wide" }); const sd = side(off); ik(off, 0, local(off, -0.6, 2.4, 0.3), sd.clone().negate()); ik(off, 1, local(off, 0.6, 2.4, 0.3), sd);
}, { sunDir: V(-0.4, 1, 0.5), R: 24 });
// 34 31.91 "Ever looked at a plane in the night sky?" — one tiny plane crossing the moon
const MDIR = V(-140, 190, -300).normalize(), CAM34 = SV(0, -200, 0);
S(T("ever"), "sky", "night", 26, C(CAM34, CAM34.clone().add(MDIR)), (t, d) => { planeFly(t); PLANE.position.copy(CAM34).addScaledVector(MDIR, 95).add(V(-10 + t * 9, -3, 4)); PLANE.rotation.set(0.1, Math.PI / 2 + 0.25, 0.05); PLANE.updateMatrixWorld(true); for (const p of SETS.sky.userData.planes) p.visible = false; SETS.sky.userData.swarm.visible = false; }, { sunDir: V(-0.5, 0.7, -0.4), R: 30 });
// 35-37 the size puzzle (diagrams)
S(T("is", 33.69), "cabin", "cabin", 30, C(V(0, 1, 0), V(0, 1, -1)), () => {}, { diagram: "size1" });
S(T("or", 35.03), "cabin", "cabin", 30, C(V(0, 1, 0), V(0, 1, -1)), () => {}, { diagram: "size2" });
S(T("you", 36.20), "cabin", "cabin", 30, C(V(0, 1, 0), V(0, 1, -1)), () => {}, { diagram: "size3" });
// 38 37.06 "With nothing to compare" — a lone canopy in a black sky, nothing else in frame
S(T("with", 37.06), "woods", "night", 30, C(WV(0, 2, 0), WV(-3, 30, -26), WV(0, 2, 0), WV(-3, 29, -26)), (t, d) => { doll(DOLL, WV(-3, 30 - t * 1.0, -26), t * 0.4, 0.2, t, { chute: 1, s: 1.6 }); }, { sunDir: V(-0.4, 1, 0.5), R: 20 });
// 39 38.37 "your eyes can't judge size" — squinting, hand shading his eyes
S(T("can't", 38.37), "woods", "night", 28, FIT(() => headPts(off, 1.3), V(-0.3, -0.05, 1), 28), (t, d) => {
  put(off, WX, 0, -2, -0.2); off.headG.rotation.x = -0.35; const sd = side(off); off.head.updateMatrixWorld(true);
  ik(off, 1, off.head.localToWorld(V(0.05, 0.42, 0.62)), sd); ik(off, 0, local(off, -0.42, 1.05, 0.05), sd.clone().negate());
  off.setFace({ eyes: t % 0.5 < 0.25 ? "squint" : "line", brows: "angry", mouth: "grit", look: [0, 0.5] });
}, { sunDir: V(-0.4, 1, 0.5) });
// 40-41 dummy vs soldier (diagrams)
S(T("so", 39.46), "cabin", "cabin", 30, C(V(0, 1, 0), V(0, 1, -1)), () => {}, { diagram: "dummy1" });
S(T("exactly"), "cabin", "cabin", 30, C(V(0, 1, 0), V(0, 1, -1)), () => {}, { diagram: "dummy2" });
// 42 42.09 "Add firecrackers" — a landed dummy in the clearing, popping away
const LAND = WV(-3, 0, -6);
S(T("add"), "woods", "night", 30, FIT([LAND.clone().add(V(-1.2, 0, 0)), LAND.clone().add(V(1.2, 0, 0)), LAND.clone().add(V(0, 1.8, 0))], V(0.4, 0.3, 1), 30), (t, d) => {
  doll(DOLL, LAND.clone().add(V(0, 0.18, 0)), 0.5, 0.2, 1, { rx: -1.45 }); doll(DOLL2, LAND.clone().add(V(-2.6, 0, -1.4)), 0.3, 0, 0, { chute: 1, crx: 1.3, crz: 0.4 });
  pops(LAND.clone().add(V(0, 0.4, 0)), t, 8, 1.0, 7);
}, { sunDir: V(-0.4, 1, 0.5) });
// 43 43.17 "that sound like rifles" — a sentry hits the dirt
S(T("rifles"), "woods", "night", 32, FIT([...body(WX + 1, -3.5, 0, 1.4), LAND.clone().add(V(0, 0.5, 0)), V(WX + 2.4, 0, -3.5)], V(0.8, 0.3, 0.6), 32), (t, d) => {
  doll(DOLL, LAND.clone().add(V(0, 0.18, 0)), 0.5, 0.2, 1, { rx: -1.45 }); pops(LAND.clone().add(V(0, 0.4, 0)), t + 0.3, 8, 1.0, 8);
  const k = eout(seg(t, 0, 0.3)); put(g1, WX + 1, 0, -3.5, -1.6); g1.rig.rotation.x = 1.35 * k; g1.rig.position.y = -0.55 * k; g1.rig.position.z = -0.4 * k;
  const sd = side(g1); g1.head.updateMatrixWorld(true); ik(g1, 0, g1.head.localToWorld(V(-0.25, 0.5, 0)), sd.clone().negate()); ik(g1, 1, g1.head.localToWorld(V(0.25, 0.5, 0)), sd);
  g1.setFace({ eyes: "closed", brows: "sad", mouth: "grit" });
}, { sunDir: V(-0.4, 1, 0.5) });
// 44 43.77 "and a few real commandos" — a commando winks from the bushes with his loudspeaker
const CMD = WV(-7, 0, -1.6);
function commando(t) { put(cmdo, CMD.x, 0, CMD.z, 0.9); cmdo.rig.position.y = -0.45; cmdo.legs.forEach((l, i) => { l.rotation.x = -1.2; l.userData.kn.rotation.x = 2.1; }); SPK.visible = true; SPK.position.copy(CMD).add(V(0.9, 0, 0.5)); SPK.rotation.y = 1.2; SPK.updateMatrixWorld(true); const sd = side(cmdo); ik(cmdo, 1, SPK.localToWorld(V(0.18, 0.32, 0.3)), sd); ik(cmdo, 0, local(cmdo, -0.3, 0.9, 0.5), sd.clone().negate()); }
S(T("and", 43.77), "woods", "night", 30, FIT(() => [...headPts(cmdo, 1.1), SPK.localToWorld(V(0, 0, 0)), SPK.localToWorld(V(0, 0.75, 0.85))], V(0.55, 0.08, 1), 30), (t, d) => {
  commando(t); cmdo.setFace({ eyes: t > 0.4 && t < 0.75 ? "smug" : "happy", mouth: "grin", brows: "raise" });
}, { sunDir: V(-0.4, 1, 0.5) });
// 45 44.71 "blasting battle noise from speakers" — sound rings pour out of the horn
S(T("blasting"), "woods", "night", 30, FIT(() => [SPK.localToWorld(V(-0.5, 0, -0.3)), SPK.localToWorld(V(0.5, 1.2, 3.2)), ...headPts(cmdo, 0.9)], V(-0.36, 0.2, 0.93), 30, { m: 1.05 }), (t, d) => {
  commando(t); cmdo.setFace({ eyes: "closed", mouth: "laugh" }); const o = SPK.localToWorld(SPK.userData.mouth.clone()), dir = SPK.localToWorld(V(0, 0.75, 3)).sub(o).normalize(); ringsFrom(o, dir, t, 0.2, 3.5, 0.9, 0.8, "#ffd36a");
  const sh = Math.sin(t * 30) * 0.02; SPK.position.x += sh; SPK.updateMatrixWorld(true);
}, { sunDir: V(-0.4, 1, 0.5) });
// 46 46.29 "and it sounds like a whole army" — rings from every side, officer spinning round
S(T("and", 46.29), "woods", "night", 34, FIT(() => [...bodyV(V(WX, 0, -2), 2.6), WV(-2.5, 0.5, -2), WV(2.5, 0.5, -2)], V(0.1, 0.35, 1), 34), (t, d) => {
  put(off, WX, 0, -2, t * 5); off.setFace({ eyes: "wide", brows: "up", mouth: "wide" }); const sd = side(off); ik(off, 0, local(off, -0.6, 2.3, 0.3), sd.clone().negate()); ik(off, 1, local(off, 0.6, 2.3, 0.3), sd);
  for (const [x, z, k] of [[-12, -2, 0], [10, -6, 1], [-4, -14, 2], [6, 8, 3]]) { const o = WV(x, 1.5, z), dir = WV(0, 1.5, -2).sub(o).normalize(); ringsFrom(o, dir, t + k * 0.13, 0.3, 6, 1.6, 1.5, "#ffd36a"); }
}, { sunDir: V(-0.4, 1, 0.5) });
// 47 47.60 "has landed in the woods" — wide: dummies in the trees, pops all over
S(T("landed"), "woods", "night", 40, C(WV(0, 4, 18), WV(0, 3, -8), WV(0, 4.4, 16), WV(0, 3, -8)), (t, d) => {
  put(off, WX, 0, -2, 0.4); off.setFace({ eyes: "wide", mouth: "wide" }); doll(DOLL, LAND.clone().add(V(0, 0.18, 0)), 0.5, 0.2, 1, { rx: -1.45 });
  pops(LAND.clone().add(V(0, 0.4, 0)), t, 6, 1.0, 9); pops(WV(9, 3.6, -14), t + 0.2, 5, 1.3, 10); pops(WV(-15, 3.8, -6), t + 0.4, 5, 1.3, 11); pops(WV(15, 3.6, -3), t + 0.1, 4, 1.3, 12);
}, { sunDir: V(-0.4, 1, 0.5), R: 22 });
// 48 48.37 "So the enemy sends the reserve regiment" — map: the arrow swings to the woods
S(T("so", 48.37), "cabin", "cabin", 30, C(V(0, 1, 0), V(0, 1, -1)), () => {}, { diagram: "map5" });
// 49 49.86 "marching into the woods" — the column tramps off between the trees
function column(t, speed = 1.6, n = 10) { GERS.forEach((G, i) => { const r = G.root; r.visible = i < n; const k = Math.floor(i / 2), lane = i % 2; r.position.set((lane ? 0.8 : -0.8), 0, 4 - k * 1.8 - t * speed); r.rotation.y = Math.PI; gait(r, t * speed + i * 0.43, { arms: 0.5 }); }); }
S(T("marching"), "woods", "night", 36, C(WV(3.5, 2.2, 10), WV(0, 1.3, -4), WV(3, 2.2, 9), WV(0, 1.3, -6)), (t, d) => { column(t + 1); put(off, WX - 2.2, 0, 2.5, 3.6); handsOnHips(off); off.setFace({ eyes: "angry", brows: "angry", mouth: "shout" }); }, { sunDir: V(-0.4, 1, 0.5), R: 16 });
// 50 50.77 "to hunt them" — poking a bush with a rifle
S(T("hunt"), "woods", "night", 30, FIT(() => [...body(WX + 3.0, -4.3, 0, 2.3), WV(4.6, 0, -5.4), WV(4.6, 1.6, -5.4)], V(0.75, 0.25, -0.67), 30), (t, d) => {
  put(g3, WX + 3.0, 0, -4.3, 2.3); g3.rig.rotation.x = 0.35; const sd = side(g3), poke = Math.max(0, Math.sin(t * 8)) * 0.35;
  const a = local(g3, 0.25, 1.25, 0.5 + poke), b = local(g3, -0.1, 1.35, 0.15 + poke); G1RIFLE.visible = true; G1RIFLE.position.copy(a.clone().lerp(b, 0.5)); G1RIFLE.lookAt(local(g3, 0.25, 1.0, 3)); G1RIFLE.rotateY(Math.PI); G1RIFLE.updateMatrixWorld(true);
  ik(g3, 1, a, sd); ik(g3, 0, b, sd.clone().negate()); g3.setFace({ eyes: "squint", brows: "angry", mouth: "grit" });
}, { sunDir: V(-0.4, 1, 0.5) });
// 51 51.46 "All morning." — sunrise: the hunters slumped, exhausted
S(T("all", 51.46), "woods", "dawn", 34, FIT([...body(WX - 0.6, -1.0, 0, 2.0), ...body(WX + 1.6, -1.3, 0, 2.0), WV(-2.4, 0, -1.2), WV(2.8, 2.2, -1.2)], V(0.15, 0.25, 1), 34), (t, d) => {
  put(g1, WX - 0.6, 0.45, -1.0, 0.15); sit(g1); put(g3, WX + 1.6, 0.45, -1.3, -0.2); sit(g3); g1.setFace({ eyes: "tired", mouth: "frown", brows: "sad" }); g3.setFace({ eyes: "closed", mouth: t > 0.3 ? "wide" : "flat" });
  g1.rig.rotation.x = 0.3; g1.headG.rotation.x = 0.3; for (const ch of [g1, g3]) { const sd = side(ch); ik(ch, 0, local(ch, -0.35, 0.55, 0.55), sd.clone().negate()); ik(ch, 1, local(ch, 0.35, 0.55, 0.55), sd); }
  const sd = side(g3); ik(g3, 1, local(g3, 0.35, 2.3, 0.3), sd);
}, { sunDir: V(0.7, 0.35, 0.8) });
// 52 52.54 "And on the beach" — ramps down, troops pouring out
S(T("and", 52.54), "beach", "dawn", 36, C(BV(-12, 2.2, 4), BV(2, 0.8, 16), BV(-11, 2.0, 2.5), BV(2, 0.8, 14)), (t, d) => { crafts(0, 1, 0); charge(t + 0.2, 14, 15, 4); }, { sunDir: V(0.6, 0.45, 1), R: 22 });
// 53 53.40 "the real army storms ashore" — low: boots past the camera
S(T("real", 53.40), "beach", "dawn", 40, C(BV(-3, 0.6, -4), BV(-1, 1.4, 6), BV(-3.2, 0.6, -5), BV(-1, 1.4, 4)), (t, d) => { crafts(0, 1, 0); charge(t + 1.4, 14, 15, 4.5); }, { sunDir: V(0.6, 0.45, 1), R: 18 });
// 54 54.60 "with that regiment nowhere to be seen" — empty bunker, a lone helmet rocking
S(T("with", 54.60), "beach", "dawn", 34, FIT(() => { const by = hBeach(BUNK[0], BUNK[1]); return [BV(BUNK[0] - 3, by - 0.5, BUNK[1] - 2), BV(BUNK[0] + 3, by + 2.6, BUNK[1] + 2), HELM.position.clone(), BV(BUNK[0] + 4, by, BUNK[1] + 4)]; }, V(-0.35, 0.3, 1), 34, { push: 0.06 }), (t, d) => {
  const hx = BUNK[0] + 1.6, hz = BUNK[1] + 3.0, hy = hBeach(hx, hz); HELM.visible = true; HELM.position.set(BX + hx, hy + 0.05, hz); HELM.rotation.set(0.25 + Math.sin(t * 6) * 0.3 * Math.exp(-t * 1.5), 0.6, Math.sin(t * 6 + 1) * 0.2 * Math.exp(-t * 1.5));
}, { sunDir: V(0.6, 0.45, 1), R: 16 });
// 55 56.14 "They called it Operation Titanic." — title card
S(T("they", 56.14), "cabin", "cabin", 30, C(V(0, 1, 0), V(0, 1, -1)), () => {}, { diagram: "title" });
// ----- the officer's trophy -----
const TREE1 = WV(TREE_HANG[0][0] + 0.9, 0, TREE_HANG[0][1] + 0.8);
// 56 58.03 "And the officer?" — daylight: he spots a dummy he can actually reach
S(T("and", 58.03), "woods", "day", 32, FIT([...body(WX - 3, -7, 0, 2.6), WV(-3, 0, -9.4), WV(-3, 2.5, -9.4)], V(-0.45, 0.25, -1), 32), (t, d) => {
  put(off, WX - 3, 0, -7, Math.PI + 0.3); doll(DOLL, WV(-3, 1.2, -9.4), 0.4, 0.4, t, { chute: 1, crx: 0.2 }); off.setFace({ eyes: "smug", mouth: "smirk", brows: "raise" }); handsOnHips(off); off.headG.rotation.y = 0.2;
}, { sunDir: V(0.6, 0.8, 0.7) });
// 57 58.89 "He finally caught one," — grabs it in a bear hug, triumphant
S(T("he", 58.89), "woods", "day", 30, FIT(() => [...headPts(off, 1.7), DOLL.position.clone()], V(0.3, 0.1, 1), 30), (t, d) => {
  put(off, WX - 3, 0, -8, 0.3); const k = eout(seg(t, 0, 0.25)); const sd = side(off);
  const dp = local(off, 0, lerp(1.2, 0.95, k), 0.55); doll(DOLL, dp, 0.3, 0.5, t); ik(off, 0, local(off, -0.32, 1.55, 0.6), sd.clone().negate()); ik(off, 1, local(off, 0.32, 1.55, 0.6), sd);
  off.setFace({ eyes: "happy", mouth: "laugh", brows: "up" }); off.rig.position.y = Math.abs(Math.sin(t * 8)) * 0.1;
}, { sunDir: V(0.6, 0.8, 0.7) });
// 58 60.00 "proudly carried it back to his general" — marching to the tent
S(T("proudly"), "woods", "day", 36, FIT((u) => { const x = WX + 2 + u * 3.6; return [...body(x, -5.2, 0, 2.6), ...body(WX + 10.2, -2.6, 0, 2.6), WV(13, 2.2, -6)]; }, V(0.25, 0.25, 1), 36, { push: 0 }), (t, d) => {
  const sp = 3.6 / d; const x = WX + 2 + t * sp; put(off, x, 0, -5.2, Math.PI / 2 - 0.3); gait(off.root, t * sp, { noArms: true, lean: -0.08 }); const sd = side(off);
  doll(DOLL, local(off, 0, 1.0, 0.55), Math.PI / 2, 0.3, t); ik(off, 0, local(off, -0.32, 1.5, 0.6), sd.clone().negate()); ik(off, 1, local(off, 0.32, 1.5, 0.6), sd); off.setFace({ eyes: "smug", mouth: "grin", brows: "raise" });
  put(gen, WX + 10.2, 0, -2.6, -2.1); handsOnHips(gen); gen.setFace({ eyes: "squint", brows: "angry", mouth: "frown" });
}, { sunDir: V(0.6, 0.8, 0.7) });
// 59 61.00 "general," — he presents it under the general's nose
const GEN_P = WV(10.2, 0, -2.6), OFF_P = WV(8.6, 0, -1.4);
function present(t, raise = 1) {
  put(gen, GEN_P.x, 0, GEN_P.z, -2.2); put(off, OFF_P.x, 0, OFF_P.z, 0.95); const sd = side(off);
  const dp = local(off, 0.05, lerp(1.0, 1.35, raise), lerp(0.55, 0.95, raise)); doll(DOLL, dp, 0.9, 0.3, t);
  ik(off, 0, dp.clone().add(V(-0.1, 0.55, 0.25)), sd.clone().negate()); ik(off, 1, dp.clone().add(V(0.1, 0.55, -0.25)), sd);
}
S(T("general"), "woods", "day", 30, FIT(() => [...headPts(gen, 1.3), ...headPts(off, 0.6), DOLL.position.clone().add(V(0, 0.5, 0))], V(-0.45, 0.1, -0.9), 30), (t, d) => {
  present(t, eout(seg(t, 0, 0.3))); gen.setFace({ eyes: "squint", brows: "raise", mouth: "frown", look: [0.4, -0.3] }); gen.rig.rotation.x = 0.12 * seg(t, 0.2, 0.4); off.setFace({ eyes: "happy", mouth: "grin", brows: "up" });
}, { sunDir: V(0.6, 0.8, 0.7) });
// 60 61.60 "and it set his moustache on fire." — BANG
S(T("and", 61.60), "woods", "day", 30, FIT(() => [...headPts(gen, 1.0), ...headPts(off, 0.5)], V(-0.45, 0.08, -0.9), 30), (t, d) => {
  present(t); gen.rig.rotation.x = 0.12; const m = gen.mouthWorld();
  if (t < 0.1) flashAt(m.clone().add(V(0, -0.2, 0.3)), 3.5 * (1 - t / 0.1) + 1, 3); for (let i = 0; i < 8; i++) puffAt(m.clone().add(V(Math.sin(i * 2.4) * 0.5, 0.2 + t * 0.6 + i * 0.05, Math.cos(i * 2.4) * 0.4)), t - i * 0.02, 1.2, 0.9, "#59544c", 0.9);
  for (let i = 0; i < 3; i++) flameAt(m.clone().add(V((i - 1) * 0.17, -0.02, 0.05)), 0.45, t, i);
  gen.tint("#2a2622", 0.75 * seg(t, 0, 0.1)); off.tint("#2a2622", 0.4 * seg(t, 0, 0.1)); gen.setFace({ eyes: "wide", brows: "up", mouth: "o" }); off.setFace({ eyes: "wide", brows: "up", mouth: "o" }); gen.hat.position.y += eout(seg(t, 0, 0.3)) * 0.4;
}, { sunDir: V(0.6, 0.8, 0.7), shake: () => T("and", 61.60) + 0.02 });
// 61 62.46 "on fire." — close: blackened general, moustache ablaze
S(T("on", 62.46), "woods", "day", 26, FIT(() => headPts(gen, 0.9), V(-0.81, 0.05, -0.59), 26, { push: -0.06 }), (t, d) => {
  put(gen, GEN_P.x, 0, GEN_P.z, -2.2); gen.tint("#2a2622", 0.75); gen.hat.position.y += 0.4; gen.hat.rotation.z = 0.25;
  const m = gen.mouthWorld(); for (let i = 0; i < 3; i++) flameAt(m.clone().add(V((i - 1) * 0.17, -0.02, 0.05)), 0.45, t + 1, i);
  for (let i = 0; i < 4; i++) { const a = (t * 0.9 + i / 4) % 1; puffAt(m.clone().add(V(Math.sin(i * 3) * 0.2, 0.3 + a * 1.4, 0)), a * 1.2, 1.2, 0.5, "#4d4a44", 0.7); }
  gen.setFace({ eyes: "line", brows: "flat", mouth: "flat" });
}, { sunDir: V(0.6, 0.8, 0.7) });
// ---------------- DOM overlays ----------------
const capEl = document.getElementById("cap");
const flashEl = document.getElementById("flash");
const vfEl = document.getElementById("vf");
const diag = document.getElementById("diag"), dg = diag.getContext("2d");
const CH_ = [];
{ let i = 0; while (i < W.length) { let w = W[i].w, s = W[i].s, j = i + 1; const clean = (x) => x.replace(/[^a-z']/gi, ""); if (clean(W[i].w).length <= 3 && j < W.length && (clean(W[i].w) + clean(W[j].w)).length <= 9 && !/[.,?!]$/.test(W[i].w)) { w += " " + W[j].w; j++; } CH_.push({ w, s }); i = j; } }
for (let k = 0; k < CH_.length; k++) CH_[k].e = k + 1 < CH_.length ? CH_[k + 1].s : DUR;
function caption(t) { let txt = ""; for (const c of CH_) if (t >= c.s && t < c.e) { txt = c.w; break; } if (capEl.textContent !== txt) capEl.textContent = txt; }
// ---------------- diagrams (graph paper, ink, flat colours) ----------------
const INK = "#1b1720";
function paper(g) { g.fillStyle = "#f3ecd8"; g.fillRect(0, 0, 1080, 1920); g.strokeStyle = "rgba(120,150,190,0.35)"; g.lineWidth = 2; for (let x = 0; x < 1080; x += 60) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 1920); g.stroke(); } for (let y = 0; y < 1920; y += 60) { g.beginPath(); g.moveTo(0, y); g.lineTo(1080, y); g.stroke(); } g.lineCap = "round"; g.lineJoin = "round"; }
function label(g, txt, x, y, size = 64, col = INK) { g.font = `bold ${size}px 'Comic Sans MS'`; g.textAlign = "center"; g.textBaseline = "middle"; g.lineWidth = 10; g.strokeStyle = "#f3ecd8"; g.strokeText(txt, x, y); g.fillStyle = col; g.fillText(txt, x, y); }
function eye(g, x, y, s) { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = "#fff"; g.strokeStyle = INK; g.lineWidth = 9; g.beginPath(); g.moveTo(-110, 0); g.quadraticCurveTo(0, -90, 110, 0); g.quadraticCurveTo(0, 90, -110, 0); g.fill(); g.stroke(); g.fillStyle = "#3a6fb0"; g.beginPath(); g.arc(0, 0, 40, 0, 7); g.fill(); g.stroke(); g.fillStyle = INK; g.beginPath(); g.arc(0, 0, 18, 0, 7); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(-12, -14, 8, 0, 7); g.fill(); g.restore(); }
function dashed(g, x1, y1, x2, y2, col = INK, w = 8, k = 1) { g.strokeStyle = col; g.lineWidth = w; g.setLineDash([24, 18]); g.beginPath(); g.moveTo(x1, y1); g.lineTo(lerp(x1, x2, k), lerp(y1, y2, k)); g.stroke(); g.setLineDash([]); }
function planeSide(g, x, y, s, col = "#6b7150") { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = col; g.strokeStyle = INK; g.lineWidth = 8 / Math.max(s, 0.4); g.beginPath(); g.moveTo(-230, 0); g.quadraticCurveTo(-230, -40, -170, -42); g.lineTo(170, -30); g.lineTo(240, -95); g.lineTo(265, -95); g.lineTo(250, 0); g.quadraticCurveTo(0, 30, -230, 0); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.ellipse(-20, 5, 120, 18, 0.05, 0, 7); g.fillStyle = "#555a3e"; g.fill(); g.stroke(); g.fillStyle = "#a9d2e8"; g.beginPath(); g.roundRect(-205, -36, 40, 18, 6); g.fill(); g.stroke(); for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(-110 + i * 55, -14, 9, 0, 7); g.fill(); g.stroke(); } g.restore(); }
function para(g, x, y, s, body = "#a8895a", canopy = "#efe7cf", real = false) { g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = INK; g.lineWidth = 7 / Math.max(s, 0.35); g.fillStyle = canopy; g.beginPath(); g.moveTo(-130, -150); g.quadraticCurveTo(0, -300, 130, -150); g.quadraticCurveTo(100, -165, 65, -150); g.quadraticCurveTo(32, -165, 0, -150); g.quadraticCurveTo(-32, -165, -65, -150); g.quadraticCurveTo(-100, -165, -130, -150); g.closePath(); g.fill(); g.stroke(); g.lineWidth = 3 / Math.max(s, 0.35); for (const sx of [-130, -65, 65, 130]) { g.beginPath(); g.moveTo(sx, -150); g.lineTo(sx * 0.12, -40); g.stroke(); } g.lineWidth = 7 / Math.max(s, 0.35); g.fillStyle = body; g.beginPath(); g.arc(0, -45, 26, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.roundRect(-28, -20, 56, 80, 22); g.fill(); g.stroke(); g.beginPath(); g.roundRect(-24, 55, 18, 48, 9); g.fill(); g.stroke(); g.beginPath(); g.roundRect(6, 55, 18, 48, 9); g.fill(); g.stroke(); if (real) { g.fillStyle = "#8a1f3a"; g.beginPath(); g.ellipse(4, -66, 30, 10, -0.2, 0, 7); g.fill(); g.stroke(); } g.restore(); }
function boat(g, x, y, s) { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = "#8d9096"; g.strokeStyle = INK; g.lineWidth = 6; g.beginPath(); g.moveTo(-30, -40); g.lineTo(30, -40); g.lineTo(26, 40); g.quadraticCurveTo(0, 52, -26, 40); g.closePath(); g.fill(); g.stroke(); g.fillStyle = "#6b6e74"; g.fillRect(-18, -10, 36, 24); g.strokeRect(-18, -10, 36, 24); g.restore(); }
function helm(g, x, y, s) { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = "#717868"; g.strokeStyle = INK; g.lineWidth = 7; g.beginPath(); g.moveTo(-50, 10); g.quadraticCurveTo(-50, -55, 0, -58); g.quadraticCurveTo(50, -55, 52, 0); g.lineTo(70, 18); g.lineTo(-58, 18); g.closePath(); g.fill(); g.stroke(); g.restore(); }
function arrow(g, pts, k, col = "#d62b2b", w = 26) { const n = pts.length - 1, upto = k * n; g.strokeStyle = col; g.lineWidth = w; g.lineCap = "round"; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); let ex = pts[0][0], ey = pts[0][1], dx = 0, dy = 1; for (let i = 1; i <= n; i++) { const f = clamp(upto - (i - 1), 0, 1); if (f <= 0) break; const x = lerp(pts[i - 1][0], pts[i][0], f), y = lerp(pts[i - 1][1], pts[i][1], f); dx = x - ex; dy = y - ey; g.lineTo(x, y); ex = x; ey = y; } g.stroke(); if (k > 0.05) { const a = Math.atan2(dy, dx); g.fillStyle = col; g.beginPath(); g.moveTo(ex + Math.cos(a) * 40, ey + Math.sin(a) * 40); g.lineTo(ex + Math.cos(a + 2.4) * 50, ey + Math.sin(a + 2.4) * 50); g.lineTo(ex + Math.cos(a - 2.4) * 50, ey + Math.sin(a - 2.4) * 50); g.closePath(); g.fill(); } }
function mapBase(g, woods = false) {
  g.fillStyle = "#7fae6a"; g.fillRect(0, 0, 1080, 1260); g.strokeStyle = "rgba(60,90,50,0.35)"; g.lineWidth = 4; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(0, 120 + i * 120); g.bezierCurveTo(300, 80 + i * 125, 700, 160 + i * 115, 1080, 110 + i * 122); g.stroke(); }
  g.fillStyle = "#e6cf98"; g.strokeStyle = INK; g.lineWidth = 9; g.beginPath(); g.moveTo(0, 1200); for (let x = 0; x <= 1080; x += 60) g.lineTo(x, 1200 + Math.sin(x * 0.012) * 30); g.lineTo(1080, 1330); for (let x = 1080; x >= 0; x -= 60) g.lineTo(x, 1330 + Math.sin(x * 0.012 + 1) * 26); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = "#5c9cc4"; g.beginPath(); g.moveTo(0, 1330 + Math.sin(1) * 26); for (let x = 0; x <= 1080; x += 60) g.lineTo(x, 1330 + Math.sin(x * 0.012 + 1) * 26); g.lineTo(1080, 1920); g.lineTo(0, 1920); g.closePath(); g.fill(); g.stroke();
  g.strokeStyle = "rgba(255,255,255,0.5)"; g.lineWidth = 5; for (let i = 0; i < 6; i++) { g.beginPath(); for (let x = 40; x < 1040; x += 20) g.lineTo(x, 1420 + i * 80 + Math.sin(x * 0.04 + i) * 8); g.stroke(); }
  label(g, "BEACH", 540, 1265, 64);
  if (woods) { for (let i = 0; i < 14; i++) { const x = 150 + (i % 5) * 70 + (i > 9 ? 30 : 0), y = 170 + Math.floor(i / 5) * 80; g.fillStyle = "#2f6b33"; g.strokeStyle = INK; g.lineWidth = 6; g.beginPath(); g.arc(x, y, 52, 0, 7); g.fill(); g.stroke(); } label(g, "WOODS", 300, 460, 64); }
}
function reserve(g, x, y, k) { const s = eout(k); g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = "rgba(240,240,240,0.85)"; g.strokeStyle = INK; g.lineWidth = 8; g.beginPath(); g.roundRect(-210, -110, 420, 220, 30); g.fill(); g.stroke(); for (let i = 0; i < 6; i++) helm(g, -130 + (i % 3) * 130, -35 + Math.floor(i / 3) * 80, 0.75); g.restore(); if (k > 0.5) label(g, "RESERVE", x, y - 160, 70, "#d62b2b"); }
function drawDiagram(mode, t, d) {
  const g = dg; paper(g); const u = clamp(t / d, 0, 1);
  if (mode === "invasion" || mode === "map2" || mode === "map3" || mode === "map4" || mode === "map5") {
    mapBase(g, mode === "map5");
    const RX = 640, RY = 700;
    const push = mode === "map4" ? eout(seg(u, 0.25, 0.4)) : 0;
    const shore = mode === "invasion" ? eout(u) : 1;
    for (let i = 0; i < 18; i++) { const x = 70 + (i % 9) * 118 + (Math.floor(i / 9) % 2) * 50, row = Math.floor(i / 9); const y = lerp(1950 + row * 140, 1420 + row * 150, shore) + push * 260 + Math.sin(t * 3 + i) * 4; boat(g, x, y, 0.9); }
    if (mode === "invasion") { label(g, "D-DAY", 540, 330, 150, "#d62b2b"); label(g, "6 JUNE 1944", 540, 480, 70); return; }
    reserve(g, RX, RY, mode === "map2" ? seg(u, 0, 0.35) : 1);
    if (mode === "map3" || mode === "map4") arrow(g, [[RX, RY + 120], [RX - 20, 900], [RX - 40, 1180]], mode === "map3" ? eout(seg(u, 0.05, 0.6)) : 1);
    if (mode === "map4") { const p = eout(seg(u, 0.3, 0.3)); if (p > 0) { g.save(); g.translate(540, 1700); g.rotate(-0.08); g.scale(p, p); label(g, "SPLASH!", 0, 0, 120, "#ffffff"); g.restore(); } }
    if (mode === "map5") { const k = eout(seg(u, 0.05, 0.55)); arrow(g, [[RX - 120, RY - 60], [480, 520], [380, 380]], k); g.strokeStyle = "rgba(214,43,43,0.35)"; g.lineWidth = 16; g.setLineDash([30, 26]); g.beginPath(); g.moveTo(RX, RY + 120); g.lineTo(RX - 40, 1180); g.stroke(); g.setLineDash([]); for (let i = 0; i < 5; i++) para(g, 140 + i * 95, 110 + (i % 2) * 60 + Math.sin(t * 2 + i) * 8, 0.32); }
    return;
  }
  if (mode === "size1" || mode === "size2" || mode === "size3") {
    // night-sky panel with an eye at the bottom looking up through a narrow cone
    g.fillStyle = "#16224a"; g.fillRect(0, 0, 1080, 1920); const r = rng(5); g.fillStyle = "#e9eeff"; for (let i = 0; i < 90; i++) { g.beginPath(); g.arc(r() * 1080, r() * 1300, 1.5 + r() * 2.5, 0, 7); g.fill(); }
    const ex = 540, ey = 1640; g.fillStyle = "rgba(255,240,150,0.18)"; g.beginPath(); g.moveTo(ex, ey - 60); g.lineTo(ex - 330, 120); g.lineTo(ex + 330, 120); g.closePath(); g.fill();
    dashed(g, ex, ey - 60, ex - 330, 120, "#ffe9a0", 6, eout(seg(u, 0, 0.3))); dashed(g, ex, ey - 60, ex + 330, 120, "#ffe9a0", 6, eout(seg(u, 0, 0.3)));
    eye(g, ex, ey, 1.2);
    const a = mode === "size1" ? eout(seg(u, 0.1, 0.3)) : 1, b = mode === "size2" ? eout(seg(u, 0.1, 0.3)) : mode === "size3" ? 1 : 0;
    if (a > 0) { planeSide(g, ex, 330, 1.25 * a); g.globalAlpha = a; label(g, "BIG + FAR", ex, 470, 66, "#ffffff"); g.globalAlpha = 1; }
    if (b > 0) { planeSide(g, ex, 1120, 0.6 * b, "#8a6f4a"); label(g, "SMALL + CLOSE", ex, 1220, 66, "#ffffff"); }
    if (mode === "size3") { const p = eout(seg(u, 0.05, 0.3)); g.save(); g.translate(ex, 780); g.scale(p, p); g.rotate(-0.06); g.fillStyle = "#d62b2b"; g.strokeStyle = "#fff"; g.lineWidth = 10; g.beginPath(); g.roundRect(-330, -80, 660, 160, 30); g.fill(); g.stroke(); label(g, "CAN'T TELL!", 0, 4, 100, "#ffffff"); g.restore(); }
    return;
  }
  if (mode === "dummy1" || mode === "dummy2") {
    g.fillStyle = "#16224a"; g.fillRect(0, 0, 1080, 1920); const r = rng(6); g.fillStyle = "#e9eeff"; for (let i = 0; i < 90; i++) { g.beginPath(); g.arc(r() * 1080, r() * 1300, 1.5 + r() * 2.5, 0, 7); g.fill(); }
    const ex = 540, ey = 1640; g.fillStyle = "rgba(255,240,150,0.18)"; g.beginPath(); g.moveTo(ex, ey - 60); g.lineTo(ex - 330, 120); g.lineTo(ex + 330, 120); g.closePath(); g.fill(); eye(g, ex, ey, 1.2);
    const k = mode === "dummy1" ? u : 1;
    const a = eout(seg(k, 0.0, 0.3)), b = eout(seg(k, 0.3, 0.3));
    if (a > 0) { para(g, ex, 440, 1.25 * a, "#6f6a45", "#efe7cf", true); label(g, "REAL SOLDIER (far)", ex, 640, 58, "#ffffff"); }
    if (b > 0) { para(g, ex, 1180, 0.62 * b); label(g, "TINY DUMMY (close)", ex, 1290, 58, "#ffffff"); }
    if (mode === "dummy2") { const p = eout(seg(t, 0, 0.3)); g.save(); g.translate(ex, 860); g.scale(p, p); g.rotate(-0.08); g.fillStyle = "#d62b2b"; g.strokeStyle = "#fff"; g.lineWidth = 10; g.beginPath(); g.roundRect(-230, -85, 460, 170, 30); g.fill(); g.stroke(); label(g, "SAME!", 0, 4, 130, "#ffffff"); g.restore(); }
    return;
  }
  if (mode === "title") {
    g.fillStyle = "#16224a"; g.fillRect(0, 0, 1080, 1920); const r = rng(7); g.fillStyle = "#e9eeff"; for (let i = 0; i < 120; i++) { g.beginPath(); g.arc(r() * 1080, r() * 1920, 1.5 + r() * 2.5, 0, 7); g.fill(); }
    for (let i = 0; i < 7; i++) { const x = 120 + i * 140, y = ((i * 263) % 700) + 100 + t * 60; para(g, x, y, 0.35, "#a8895a", "#d8d0b8"); }
    const p = eout(seg(t, 0, 0.35)); g.save(); g.translate(540, 900); g.scale(0.6 + 0.4 * p, 0.6 + 0.4 * p); g.rotate(-0.04);
    g.font = "bold 120px 'Comic Sans MS'"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineWidth = 18; g.strokeStyle = INK; g.fillStyle = "#f4d35e"; g.strokeText("OPERATION", 0, -80); g.fillText("OPERATION", 0, -80); g.font = "bold 160px 'Comic Sans MS'"; g.strokeText("TITANIC", 0, 80); g.fillText("TITANIC", 0, 80); g.restore();
    if (t > 0.4) label(g, "D-DAY, 6 JUNE 1944", 540, 1100, 64, "#ffffff");
    para(g, 540, 1650 - 40 * Math.sin(t * 2), 0.9);
    return;
  }
}
// ---------------- render ----------------
let ready = false;
function renderAt(t) {
  if (!ready) return;
  t = clamp(t, 0, DUR - 0.001);
  let i = 0; while (i < SH.length - 1 && SH[i + 1].t <= t) i++;
  const sh = SH[i], lt0 = t - sh.t, d = (i < SH.length - 1 ? SH[i + 1].t : DUR) - sh.t;
  for (const k in SETS) SETS[k].visible = k === sh.set;
  for (const c of CH) { c.reset(); c.root.visible = false; c.root.scale.set(1, 1, 1); }
  for (const a of ACT) a.visible = false;
  for (const A of ARMY) A.root.visible = false; for (const G of GERS) G.root.visible = false;
  SETS.sky.userData.swarm.visible = true; for (const p of SETS.sky.userData.planes) p.visible = true; for (const c of CH) c.hat.scale.setScalar(1);
  for (const f of FIRES) f.visible = false; fireN = 0;
  for (const p of PUFFS) p.visible = false; puffN = 0; for (const f of FLASHES) f.visible = false; flashN = 0; for (const r of RINGS) r.visible = false; ringN = 0; for (const c of CLODS) c.visible = false; clodN = 0; GLOWS.forEach((s) => (s.visible = false));
  light(sh.lp, sh.set);
  for (const a of SETS[sh.set].userData.anim || []) a.userData.update(t);
  stars.userData.update && stars.userData.update(t);
  sh.fn(lt0, d);
  const u = clamp(lt0 / d, 0, 1);
  scene.updateMatrixWorld(true);
  const cm = sh.cam(u);
  camera.fov = sh.fov; camera.position.copy(cm.pos);
  if (sh.set === "cabin" && !sh.o.diagram) { // keep the camera inside the fuselage: slide it in along the view ray and widen the lens to keep the framing
    const ins = (q) => Math.hypot(q.y - CAB.cy, q.z) < CAB.R - 0.3 && q.y > 0.35 && Math.abs(q.x) < 6.6;
    if (!ins(cm.pos)) { let lo = 0, hi = 1; const dv = cm.pos.clone().sub(cm.look); for (let k = 0; k < 20; k++) { const m = (lo + hi) / 2; if (ins(cm.look.clone().addScaledVector(dv, m))) lo = m; else hi = m; } lo = Math.max(lo, 0.05); camera.position.copy(cm.look).addScaledVector(dv, lo); camera.fov = Math.min(82, (2 * Math.atan(Math.tan((sh.fov * Math.PI) / 360) / lo) * 180) / Math.PI); }
  }
  if (sh.o.K) camera.position.sub(cm.look).multiplyScalar(sh.o.K).add(cm.look);
  if (!sh.o.vf) { camera.position.x += Math.sin(t * 1.3) * 0.015; camera.position.y += Math.sin(t * 1.7 + 1) * 0.012; }
  if (sh.o.shake) { const a = t - sh.o.shake(); if (a > 0 && a < 0.5) { const k = (1 - a / 0.5) * 0.12; camera.position.x += Math.sin(a * 90) * k; camera.position.y += Math.cos(a * 77) * k; } }
  if (window.DBGCAM) { const D = window.DBGCAM; camera.position.set(D[0], D[1], D[2]); cm.look = V(D[3], D[4], D[5]); camera.fov = D[6] || 30; }
  camera.lookAt(cm.look); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); skyG.position.copy(camera.position);
  sunAt(cm.look, sh.o.sunDir || V(0.4, 1, 0.8), sh.o.R || 12);
  diag.style.opacity = sh.o.diagram ? 1 : 0;
  vfEl.style.opacity = sh.o.vf ? 1 : 0;
  if (sh.o.diagram) drawDiagram(sh.o.diagram, lt0, d);
  else { ink.renderGB(scene, camera); renderer.setRenderTarget(colRT); renderer.render(scene, camera); renderer.setRenderTarget(null); ink.composite(colRT.texture, null); }
  let fl = 0;
  if (sh.o.shake) { const a = t - sh.o.shake(); if (a >= 0 && a < 0.14) fl = 0.7 * (1 - a / 0.14); }
  if (sh.o.clicks) for (const c0 of sh.o.clicks) { const a = lt0 - c0; if (a >= 0 && a < 0.1) fl = Math.max(fl, 0.85 * (1 - a / 0.1)); }
  flashEl.style.opacity = fl;
  caption(t);
}
window.addEventListener("hf-seek", (e) => renderAt(e.detail.time));
window.__renderAt = renderAt;
(async () => {
  SETS.cabin = buildCabin(); SETS.sky = buildSky(); SETS.woods = buildWoods(); SETS.beach = buildBeach();
  await document.fonts.ready;
  ready = true;
  renderAt(window.__hfThreeTime || 0);
  window.__sceneReady && window.__sceneReady();
})();
window.EPDBG = { hero, sarge, camera, scene, SH };
window.sheet = (ts, w = 260, cams) => { const h = Math.round(w * 16 / 9); let c = document.getElementById("dbg"); if (c) c.remove(); c = document.createElement("canvas"); c.id = "dbg"; c.style.cssText = "position:fixed;left:0;top:0;z-index:99;background:#222"; document.body.appendChild(c); const cols = Math.floor(1080 / w); c.width = w * cols; c.height = h * Math.ceil(ts.length / cols); c.style.width = c.width + "px"; c.style.height = c.height + "px"; const g = c.getContext("2d"); ts.forEach((t, i) => { window.DBGCAM = cams ? cams[i] : null; renderAt(t); const src = diag.style.opacity == 1 ? diag : canvas; const x = (i % cols) * w, y = Math.floor(i / cols) * h; g.drawImage(src, 0, 0, 1080, 1920, x, y, w, h); if (vfEl.style.opacity == 1) { g.strokeStyle = "#fff"; g.lineWidth = 3; g.strokeRect(x + 20, y + 40, w - 40, h - 80); } g.fillStyle = "#ff0"; g.font = "bold 15px sans-serif"; g.fillText(t.toFixed(2) + " " + capEl.textContent, x + 3, y + 16); }); window.DBGCAM = null; return "ok"; };
