// GHOST ARMY — inflatable tanks, a sound lorry and a very confused enemy.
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
const hero = makeToon({ kit: "us", hat: "m1", seed: 1 });
const sarge = makeToon({ kit: "us", hat: "m1", stache: true, stripes: true, wide: 1.12, seed: 2 });
const mate1 = makeToon({ kit: "us", hat: "m1", seed: 3, body: "#6a6644" });
const mate2 = makeToon({ kit: "us", hat: "m1", seed: 5, body: "#726c48" });
const g1 = makeToon({ kit: "ger", hat: "stahl", seed: 4 });
const g2 = makeToon({ kit: "ger", hat: "stahl", stache: true, wide: 1.1, binos: true, seed: 6 });
const g3 = makeToon({ kit: "ger", hat: "stahl", seed: 7, body: "#67705f" });
const CH = [hero, sarge, mate1, mate2, g1, g2, g3];
for (const c of CH) { scene.add(c.root); ink.tagParts(c.root); }
// crowd protos (cloned)
const usProto = [0, 1, 2].map((i) => makeToon({ kit: "us", hat: "m1", stache: i === 1, seed: 20 + i, body: ["#6f6a45", "#676340", "#74704a"][i] }));
for (const p of usProto) { const rf = rifle(false); rf.position.set(0.3, 1.55, -0.32); rf.rotation.set(-1.25, 0, 0.3); p.rig.add(rf); }
const gerProto = [0, 1].map((i) => makeToon({ kit: "ger", hat: "stahl", stache: i === 1, seed: 30 + i }));
// ---------------- props ----------------
// rubber-tank wrapper: +x = gun direction, origin = centre bottom
function tankW(seed, steel = false) { const w = new THREE.Group(); const t = WL.rubberTank(seed, steel); t.rotation.y = Math.PI / 2; w.add(t); w.userData.t = t; return w; }
const TA = tankW(1); scene.add(TA); ink.tagParts(TA);
const TS = tankW(9, true); scene.add(TS); ink.tagParts(TS);
const MUG = WL.mug(); scene.add(MUG); ink.tagParts(MUG);
const PUMP = WL.handPump(); scene.add(PUMP); ink.tagParts(PUMP);
const hoseM = new THREE.MeshStandardMaterial({ color: "#26251f", roughness: 0.6 });
let hose = null;
const LORRY = WL.soundLorry(1); scene.add(LORRY); ink.tagParts(LORRY);
const PLANE = WL.reconPlane(1); scene.add(PLANE); ink.tagParts(PLANE);
const ACT = [TA, TS, MUG, PUMP, LORRY, PLANE];
// tank pose: centre (cx,cz) when flat, heading h, lift, tilt a about a pivot (local x) on the bottom edge
function tankPose(T, cx, cz, h, lift = 0, a = 0, P = 0) {
  const lx = P - P * Math.cos(a), ly = -P * Math.sin(a);
  T.visible = true; T.position.set(cx + Math.cos(h) * lx, lift + ly, cz - Math.sin(h) * lx); T.rotation.set(0, h, a, "YXZ"); T.updateMatrixWorld(true);
}
const TW = (T, x, y, z) => { T.updateMatrixWorld(true); return T.localToWorld(V(x, y, z)); };
function wobble(T, t, amt, k = 1, sag = 0) { // jelly wobble on the inner model
  const b = T.userData.t.userData.body; T.userData.t.userData.set(k, 0, sag);
  if (amt <= 0) return; const w = Math.sin(t * 22) * amt;
  b.scale.x *= 1 + w * 0.09; b.scale.y *= 1 - w * 0.1; b.scale.z *= 1 + w * 0.05; b.rotation.z += w * 0.04;
}
// ---------------- sets ----------------
const SETS = {};
const RX = -400; // river set offset
const flatAt = (x, z, pts) => { let k = 1; for (const [px, pz, r0, r1] of pts) k *= clamp((Math.hypot(x - px, z - pz) - r0) / r1, 0, 1); return k; };
const hField = (x, z) => WL.fbm(x * 0.02 + 3, z * 0.02, 3) * 2.2 * clamp((Math.hypot(x, z + 10) - 45) / 30, 0, 1);
const hRiverL = (x, z) => { const a = Math.abs(z); const bank = a < 9 ? -1.7 : a < 13 ? lerp(-1.7, 0, eio((a - 9) / 4)) : 0; return bank + WL.fbm(x * 0.03, z * 0.03 + 7, 3) * 1.6 * clamp((a - 30) / 20, 0, 1); };
const DECOYS = [];
const DECOY_POS = [];
for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) DECOY_POS.push([-22 + c * 11 + (r % 2) * 4, -14 - r * 10, 0.12 * ((c + r) % 3 - 1)]);
function tagProps(g) { g.traverse((o) => { if (o.userData.prop) ink.tagParts(o); }); }
const leafMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
function buildField() {
  const g = new THREE.Group();
  g.add(WL.terrainM(420, 200, hField, WL.grassMaterial(), (c, x, y, z) => { const n = WL.fbm(x * 0.05, z * 0.05, 2); c.setRGB(1 + n * 0.12, 1 + n * 0.08, 1 + n * 0.05); }));
  g.add(WL.tufts(2600, { x0: -30, x1: 40, z0: -45, z1: 20 }, hField, 3, (x, z) => DECOY_POS.some(([dx, dz]) => Math.abs(x - dx) < 2.6 && Math.abs(z - dz) < 2) || (Math.abs(x - 10) < 3 && Math.abs(z - 7) < 3)));
  // hedgerows + trees
  for (const [x, z, ry, len] of [[0, -50, 0, 90], [-48, -10, Math.PI / 2, 70], [50, -12, Math.PI / 2, 70], [-30, 26, 0.1, 40]]) { const h = new THREE.Mesh(WL.hedgeGeo(len, x + z), leafMat); h.position.set(x, hField(x, z), z); h.rotation.y = ry; h.castShadow = true; h.receiveShadow = true; g.add(h); }
  const r = rng(12), list = [];
  for (let i = 0; i < 140; i++) { const x = (r() - 0.5) * 360, z = (r() - 0.5) * 360; if (Math.abs(x) < 56 && z > -58 && z < 32) continue; list.push({ x, z, s: 0.8 + r() * 0.7 }); }
  for (const [x, z, s] of [[-40, -46, 1.3], [30, -54, 1.2], [56, 8, 1.1], [-52, 14, 1.25], [18, 30, 1.1], [-12, -58, 1.3]]) list.push({ x, z, s });
  g.add(WL.leafTrees(list, hField, 5, 10, 8));
  const bl = []; for (let i = 0; i < 70; i++) { const x = (r() - 0.5) * 110, z = -45 + r() * 70; if (DECOY_POS.some(([dx, dz]) => Math.hypot(x - dx, z - dz) < 5) || Math.hypot(x, z) < 9 || Math.hypot(x - 10, z - 7) < 6 || Math.hypot(x - 32, z - 10) < 9) continue; bl.push({ x, z, s: 0.7 + r() * 0.8 }); }
  g.add(WL.scatter(WL.greenBushGeo(3, true), bl, hField));
  const sl = []; for (let i = 0; i < 30; i++) { const x = (r() - 0.5) * 100, z = -40 + r() * 60; if (DECOY_POS.some(([dx, dz]) => Math.hypot(x - dx, z - dz) < 5) || Math.hypot(x, z) < 9) continue; sl.push({ x, z, s: 0.4 + r() * 0.7, dy: -0.1 }); }
  g.add(WL.scatter(WL.stoneGeo(4, 0.6), sl, hField));
  const f = WL.fence(40); f.position.set(-2, 0, 16); g.add(f);
  // HQ corner: tent + crate table + stool crate
  const tent = WL.deSnow(WL.tent(3)); tent.position.set(15, 0, 3); tent.rotation.y = -0.5; g.add(tent);
  const tbl = WL.deSnow(WL.crate("RATIONS", 3)); tbl.position.set(10.4, 0, 6.6); tbl.rotation.y = -0.2; g.add(tbl); g.userData.table = tbl;
  const stool = WL.deSnow(WL.crate("", 4)); stool.scale.setScalar(0.65); stool.position.set(9.2, 0, 7.4); g.add(stool);
  // decoy rows
  DECOY_POS.forEach(([x, z, ry], i) => { const w = tankW(10 + i); w.position.set(x, 0, z); w.rotation.y = ry; g.add(w); DECOYS.push(w); });
  // comparison spot: signs
  const s1 = WL.deSnow(WL.signBoard("RUBBER", 2.6, 0.9)); s1.position.set(28, 0, 16); s1.scale.setScalar(0.8); g.add(s1);
  const s2 = WL.deSnow(WL.signBoard("STEEL", 2.6, 0.9)); s2.position.set(36, 0, 16); s2.scale.setScalar(0.8); g.add(s2);
  g.userData.signs = [s1, s2];
  tagProps(g); for (const d of DECOYS) ink.tagParts(d);
  scene.add(g); return g;
}
const ARMY = [], GERS = [], GUNS = [];
function buildRiver() {
  const g = new THREE.Group(); g.position.set(RX, 0, 0);
  g.add(WL.terrainM(420, 220, hRiverL, WL.grassMaterial(), (c, x, y, z) => { const a = Math.abs(z); if (a < 13) { const k = clamp((13 - a) / 3, 0, 1); c.lerp(new THREE.Color("#8a7350"), k); } }));
  const wat = WL.water(420, 18); wat.position.y = -0.55; g.add(wat); g.userData.anim = [wat];
  const r = rng(21), list = [];
  for (let i = 0; i < 160; i++) { const x = (r() - 0.5) * 380, z = (r() - 0.5) * 380; if (Math.abs(z) < 34 || (Math.abs(x) < 40 && Math.abs(z) < 60)) continue; list.push({ x, z, s: 0.8 + r() * 0.7 }); }
  for (const [x, z] of [[-40, -30], [-25, -36], [22, -32], [40, -28], [-36, 30], [30, 34], [90, -30], [100, 30]]) list.push({ x, z, s: 1.1 });
  g.add(WL.leafTrees(list, hRiverL, 5, 40, 8));
  const bl = []; for (let i = 0; i < 80; i++) { const x = (r() - 0.5) * 160, z = (r() < 0.5 ? -1 : 1) * (14 + r() * 18); if (Math.abs(z) < 25 && x > -26 && x < 14) continue; bl.push({ x, z, s: 0.7 + r() * 0.8 }); }
  g.add(WL.scatter(WL.greenBushGeo(5), bl, hRiverL));
  g.add(WL.tufts(1800, { x0: -30, x1: 30, z0: 12, z1: 26 }, hRiverL, 7));
  g.add(WL.tufts(1200, { x0: -30, x1: 20, z0: -26, z1: -12 }, hRiverL, 9));
  // german gun line on the far bank, facing +z (towards us)
  for (let i = 0; i < 4; i++) { const gn = WL.fieldGun(i + 1); gn.position.set(-18 + i * 9, 0, -16); g.add(gn); GUNS.push(gn); }
  const cr = WL.deSnow(WL.crate("", 6)); cr.position.set(-13.5, 0, -13.9); cr.scale.setScalar(0.8); g.add(cr); g.userData.crate = cr;
  const cr2 = WL.deSnow(WL.crate("", 7)); cr2.position.set(-4.5, 0, -14.2); cr2.scale.setScalar(0.8); g.add(cr2);
  // pontoon bridge far downstream
  const br = WL.pontoonBridge(30); br.position.set(80, -0.45, 0); g.add(br); g.userData.bridge = br;
  // crowds
  for (let i = 0; i < 18; i++) { const c = usProto[i % 3].root.clone(true); g.add(c); ARMY.push({ root: c, i }); }
  for (let i = 0; i < 6; i++) { const c = gerProto[i % 2].root.clone(true); g.add(c); GERS.push({ root: c, i }); }
  for (const p of [...usProto, ...gerProto]) p.root.visible = false;
  tagProps(g); for (const a of [...ARMY, ...GERS]) ink.tagParts(a.root);
  scene.add(g); return g;
}
function buildDiag() { const g = new THREE.Group(); g.visible = false; scene.add(g); return g; }
// ---------------- light presets ----------------
function light(preset) {
  scene.fog.color.set("#d7e5f0"); scene.fog.near = 70; scene.fog.far = 300;
  hemi.color.set("#e4efff"); hemi.groundColor.set("#8a9a6a"); hemi.intensity = 1.1; sun.color.set("#fff0dc"); sun.intensity = 2.5;
  renderer.toneMappingExposure = 0.95; nightG.visible = false; clouds.userData.tint("#ffffff", 1); hills.userData.tint("#ffffff");
  WL.setSky(dome, preset, V(0.5, 0.35, -1));
  for (const s of Object.values(SETS)) for (const a of s.userData.anim || []) if (a.material?.uniforms?.night) a.material.uniforms.night.value = preset === "night" ? 1 : 0;
  if (preset === "dawn") { scene.fog.color.set("#f4d9c2"); sun.color.set("#ffc48a"); sun.intensity = 2.6; hemi.color.set("#ffe2c8"); clouds.userData.tint("#ffd9c0", 1); hills.userData.tint("#f0c8b4"); }
  if (preset === "night") { scene.fog.color.set("#14204a"); scene.fog.near = 40; scene.fog.far = 260; hemi.color.set("#7a90d0"); hemi.groundColor.set("#2a3456"); hemi.intensity = 1.0; sun.color.set("#b8c8ff"); sun.intensity = 1.1; nightG.visible = true; clouds.userData.tint("#1c2748", 0.45); hills.userData.tint("#30406a"); renderer.toneMappingExposure = 1.1; }
}
function sunAt(target, dir, R = 12) { sun.position.copy(target).addScaledVector(dir.clone().normalize(), 60); sun.target.position.copy(target); sun.target.updateMatrixWorld(); const c = sun.shadow.camera; if (c.right !== R) { c.left = -R; c.right = R; c.top = R; c.bottom = -R; c.updateProjectionMatrix(); } }
// ---------------- shot helpers ----------------
const SH = [];
function S(t, set, lp, fov, cam, fn, o = {}) { SH.push({ t, set, lp, fov, cam, fn, o }); }
const C = (p0, l0, p1, l1, e = eio) => (u) => ({ pos: p0.clone().lerp(p1 || p0, e(u)), look: l0.clone().lerp(l1 || l0, e(u)) });
const T = (w, x) => { const nm = (q) => q.replace(/[^a-z0-9']/gi, "").toLowerCase(); let best = null; for (const o of W) if (nm(o.w) === w && (best === null || Math.abs(o.s - (x ?? 0)) < Math.abs(best - (x ?? 0)))) { best = o.s; if (x === undefined) break; } if (best === null) throw new Error("cue " + w); return best; };
function put(ch, x, y, z, ry = 0) { ch.root.visible = true; ch.root.position.set(x, y, z); ch.root.rotation.y = ry; ch.root.updateMatrixWorld(true); }
const RV = (x, y, z) => V(x + RX, y, z); // river-set coordinates
function sit(ch, h = 0.45, legOut = false) { ch.rig.position.y = -h; ch.legs.forEach((l) => { l.rotation.x = -1.45; l.userData.kn.rotation.x = legOut ? 0.15 : 1.4; }); }
function handsOnHips(ch) { const sd = V(1, 0, 0).applyQuaternion(ch.root.quaternion); ik(ch, 0, ch.root.localToWorld(V(-0.42 * ch.scale, 1.05 * ch.scale, 0.05)), sd.clone().negate()); ik(ch, 1, ch.root.localToWorld(V(0.42 * ch.scale, 1.05 * ch.scale, 0.05)), sd); }
function holdMug(ch, i, P) { ik(ch, i, P, V(i ? 1 : -1, -1, 0)); const hnd = ch.arms[i].userData.hand; hnd.updateMatrixWorld(true); MUG.visible = true; MUG.position.copy(hnd.getWorldPosition(V(0, 0, 0))).add(V(0, -0.05, 0.05)); MUG.rotation.set(0, 0, 0); }
// carriers: hand points under the tank edge (wrapper-local coords)
function carry(ch, T, i, lx, lz, pole) { ik(ch, i, TW(T, lx, 0.04, lz), pole); }
const HEAD = Math.PI / 2; // carry heading: walk towards -z? (h=PI/2 => +x of wrapper points to -z)
// ================= SHOTS =================
// FIT: frame a set of world points for the 9:16 frustum. dir = from subject towards camera. pts may be a function (evaluated after the shot fn).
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
const headPts = (ch, below = 0.9) => { const h = ch.headWorld(); return [h.clone().add(V(0, 0.75, 0)), h.clone().add(V(0, -below, 0)), h.clone().add(V(0.55, 0, 0)), h.clone().add(V(-0.55, 0, 0))]; };
// 1 0.00 "He grabbed one end" — hero bends and grabs the back of the (rubber) tank
S(0, "field", "day", 32, FIT(() => [...body(-3.35, 0), V(-2.4, 0, 1.3), V(-2.4, 2.4, 1.3), V(-1.2, 2.3, 0)], V(0.0, 0.3, 1), 32), (t, d) => {
  const k = eio(seg(t, 0.2, 0.6));
  put(hero, -3.35, 0, 0, Math.PI / 2);
  hero.rig.rotation.x = lerp(0.55, 0.12, k); hero.rig.position.y = lerp(-0.25, 0, k);
  tankPose(TA, 0, 0, 0, 0, -0.18 * k, 2.55);
  carry(hero, TA, 0, -2.5, 0.55, V(0, -1, 1)); carry(hero, TA, 1, -2.5, -0.55, V(0, -1, -1));
  hero.setFace({ eyes: k < 0.5 ? "round" : "smug", mouth: k < 0.5 ? "smile" : "smirk", brows: "up" }); hero.headG.rotation.y = 0.6;
}, { sunDir: V(0.6, 1, 0.8) });
// 2 0.87 "thirty-ton tank" — low angle: the back of the "30-ton" tank goes up over his head, one hand
S(T("thirtyton"), "field", "day", 38, FIT(() => [...body(-3.35, 0), V(-2.4, 4.2, 0), V(-0.8, 3.0, 0), V(-3.4, 0, 0.8)], V(0.9, -0.12, 1), 38, { m: 1.05 }), (t, d) => {
  const k = eout(seg(t, 0, 0.35)), a = lerp(-0.18, -0.36, k);
  put(hero, 2.55 - 5.1 * Math.cos(a) - 0.75, 0, 0, Math.PI / 2);
  tankPose(TA, 0, 0, 0, 0, a, 2.55);
  wobble(TA, t, 0.5 * (1 - seg(t, 0.2, 0.4)));
  carry(hero, TA, 1, -2.45, -0.1, V(1, -0.6, -1));
  hero.setFace({ eyes: "smug", mouth: "smirk", brows: "flat" }); hero.headG.rotation.y = 0.5;
  const sd = V(1, 0, 0).applyQuaternion(hero.root.quaternion); ik(hero, 0, hero.root.localToWorld(V(-0.42, 1.05, 0.05)), sd.clone().negate());
}, { sunDir: V(0.6, 1, 0.8) });
// 3 1.83 "his mates grabbed the other" — mates take the gun end, the whole thing goes up
S(T("his", 1.83), "field", "day", 34, FIT([...body(-3.35, 0), ...body(1.9, 1.95), ...body(1.9, -1.95), V(0, 3.6, 0), V(3.4, 2.6, 0)], V(0.55, 0.3, 1), 34), (t, d) => {
  const k = eio(seg(t, 0.25, 0.45));
  put(hero, -3.35, 0, 0, Math.PI / 2); tankPose(TA, 0, 0, 0, k * 1.15, -0.42 * (1 - k), 2.55);
  carry(hero, TA, 0, -2.5, 0.55, V(0, -1, 1)); carry(hero, TA, 1, -2.5, -0.55, V(0, -1, -1));
  put(mate1, 1.9, 0, 1.95, Math.PI / 2 + 0.25); put(mate2, 1.9, 0, -1.95, Math.PI / 2 - 0.25);
  mate1.rig.rotation.x = lerp(0.35, 0.05, k); mate2.rig.rotation.x = lerp(0.35, 0.05, k);
  carry(mate1, TA, 0, 1.6, 1.4, V(0, -1, 1)); carry(mate1, TA, 1, 2.3, 1.4, V(0, -1, 1));
  carry(mate2, TA, 1, 1.6, -1.4, V(0, -1, -1)); carry(mate2, TA, 0, 2.3, -1.4, V(0, -1, -1));
  mate1.setFace({ eyes: "round", mouth: "grin" }); mate2.setFace({ eyes: "happy", mouth: "smile" }); hero.setFace({ eyes: "smug", mouth: "smile" });
}, { sunDir: V(0.6, 1, 0.8) });
// carrying helper: the trio walks along +x
function carryTrio(t, speed = 1.25) {
  const dx = t * speed, bob = Math.sin((t * speed / 1.55) * Math.PI * 4) * 0.04;
  tankPose(TA, dx, 0, 0, 1.15 + bob);
  wobble(TA, t, 0.25);
  put(hero, dx - 3.35, 0, 0, Math.PI / 2); gait(hero.root, t * speed, { noArms: true });
  put(mate1, dx + 1.9, 0, 1.95, Math.PI / 2); gait(mate1.root, t * speed + 0.4, { noArms: true });
  put(mate2, dx + 1.9, 0, -1.95, Math.PI / 2); gait(mate2.root, t * speed + 0.8, { noArms: true });
  carry(hero, TA, 0, -2.5, 0.55, V(0, -1, 1)); carry(hero, TA, 1, -2.5, -0.55, V(0, -1, -1));
  carry(mate1, TA, 0, 1.6, 1.4, V(0, -1, 1)); carry(mate1, TA, 1, 2.3, 1.4, V(0, -1, 1));
  carry(mate2, TA, 1, 1.6, -1.4, V(0, -1, -1)); carry(mate2, TA, 0, 2.3, -1.4, V(0, -1, -1));
  return dx;
}
// 4 2.89 "and they carried it across the field" — coming at us, diagonal, low
const D4 = T("field") - T("and", 2.89);
S(T("and", 2.89), "field", "day", 40, FIT((u) => { const x = 1.2 * u * D4; return [...body(x - 3.35, 0), ...body(x + 1.9, 1.95), V(x, 3.6, 0), V(x + 3.4, 2.6, 0), V(x + 2, 0, -2)]; }, V(1, 0.2, 0.75), 40, { push: 0 }), (t, d) => {
  carryTrio(t, 1.2);
  hero.setFace({ eyes: "happy", mouth: "smile" }); mate1.setFace({ eyes: "happy", mouth: "grin" }); mate2.setFace({ eyes: "round", mouth: "smile" });
}, { sunDir: V(0.6, 1, 0.8), R: 16 });
// 5 3.88 "like a sofa" — tracking the hero at the back, whistling, tank bouncing
S(T("field"), "field", "day", 32, FIT((u) => { const x = 1.2 * (D4 + u * 0.9); return [...body(x - 3.35, 0), V(x - 2.5, 3.5, 0), V(x - 0.8, 3.5, 0)]; }, V(-0.35, 0.2, 1), 32, { push: 0 }), (t, d) => {
  carryTrio(t + D4, 1.2);
  hero.setFace({ eyes: "closed", mouth: "o", brows: "up" }); mate1.setFace({ eyes: "happy", mouth: "grin" });
  const m = hero.mouthWorld(); for (let k = 0; k < 3; k++) { const a = (t * 1.3 + k / 3) % 1; puffAt(m.clone().add(V(0.3 + a * 0.5, 0.1 + a * 0.7, 0.3)), a * 0.7, 0.7, 0.16, "#ffffff", 0.7); }
}, { sunDir: V(0.6, 1, 0.8) });
// 6 4.78 "His sergeant spits out his tea" — side view: the spray arcs across the frame
const SGF = V(Math.sin(0.5), 0, Math.cos(0.5));
S(T("his", 4.78), "field", "day", 32, FIT([...body(9.2, 7.4, 0, 2.6), V(9.2, 1.3, 7.4).addScaledVector(SGF, -0.8), V(9.2, 1.3, 7.4).addScaledVector(SGF, 1.7)], V(-0.88, 0.12, 0.48), 30), (t, d) => {
  put(sarge, 9.2, 0.42, 7.4, 0.5); sit(sarge, 0.45);
  const sp = t - 0.42; // spit moment
  const raise = eio(seg(t, 0, 0.3));
  if (sp < 0.1) holdMug(sarge, 1, sarge.root.localToWorld(V(0.18, lerp(1.0, 1.5, raise), lerp(0.4, 0.38, raise))));
  else holdMug(sarge, 1, sarge.root.localToWorld(V(0.35, 1.1, 0.45)));
  sarge.headG.rotation.x = sp > 0 ? -0.15 : 0.15 * raise;
  sarge.setFace({ eyes: sp > 0 ? "wide" : "closed", brows: sp > 0 ? "up" : "flat", mouth: sp > 0 ? "o" : "flat" });
  if (sp > 0) { const m = sarge.mouthWorld(); for (let i = 0; i < 12; i++) puffAt(m.clone().addScaledVector(SGF, 0.15 + i * 0.1 + sp * 2.6).add(V(0, ((i % 3) - 1) * 0.06 - sp * sp * 2.2, 0)), sp - i * 0.012, 0.8, 0.8 + i * 0.06, "#9a6a3a", 0.95); }
}, { sunDir: V(-0.3, 1, 0.9) });
// 7 6.13 "goes, have you lost your mind?" — close shout, purple fury
S(T("goes"), "field", "day", 28, FIT(() => [...headPts(sarge, 1.1), sarge.arms[1].userData.hand.getWorldPosition(V(0, 0, 0))], V(0.75, 0.08, 1), 28), (t, d) => {
  put(sarge, 9.2, 0, 7.4, 0.5); sarge.rig.rotation.x = 0.12;
  sarge.setFace({ eyes: "angry", brows: "angry", mouth: Math.sin(t * 18) > -0.2 ? "shout" : "grit" }); sarge.tint("#7b3fb0", 0.35 + 0.1 * Math.sin(t * 9));
  const sd = V(1, 0, 0).applyQuaternion(sarge.root.quaternion);
  handsOnHips(sarge); ik(sarge, 1, sarge.root.localToWorld(V(0.45, 1.75 + Math.sin(t * 14) * 0.08, 0.6)), sd);
  const m = sarge.mouthWorld(); const fw = V(0, 0, 1).applyQuaternion(sarge.root.quaternion);
  for (let i = 0; i < 4; i++) { const a = (t * 2 + i / 4) % 1; puffAt(m.clone().addScaledVector(fw, 0.15 + a * 0.6).add(V(0, -a * 0.3, 0)), a * 0.5, 0.5, 0.12, "#bfe4ff", 0.8); }
}, { sunDir: V(0.6, 1, 0.9) });
// 8 7.79 "The whole enemy army is sitting" — across the river: Germans lounging by their guns
const G1S = V(RX - 13.5, 0, -13.9), G2S = V(RX - 4.5, 0, -14.2);
function germansSitting(t) {
  put(g1, G1S.x, 0.5, G1S.z + 0.1, 0.25); sit(g1); g1.setFace({ eyes: "closed", mouth: "mumble" });
  put(g2, G2S.x, 0.5, G2S.z + 0.1, -0.2); sit(g2); g2.setFace({ eyes: "smug", mouth: "smirk", brows: "angry" });
  put(g3, RX + 4.5, 0, -14.6, -0.3); idle(g3, t); g3.setFace({ eyes: "round", mouth: "smile" });
  for (const ch of [g1, g2]) { const sd = V(1, 0, 0).applyQuaternion(ch.root.quaternion); ik(ch, 0, ch.root.localToWorld(V(-0.3, 0.75, 0.5)), sd.clone().negate()); ik(ch, 1, ch.root.localToWorld(V(0.3, 0.75, 0.5)), sd); }
  GERS.forEach((G, i) => { const r = G.root; r.visible = i < 4; r.position.set(-18 + i * 9 + 1.3, 0, -18.2); r.rotation.y = 0.15 * (i % 2 ? 1 : -1); });
}
S(T("the", 7.79), "river", "day", 34, FIT([RV(-20, 0, -16), RV(-20, 2, -16), RV(1, 0, -16), RV(1, 2.2, -16), RV(-13.5, 0, -13.9), RV(-4.5, 2, -14)], V(-0.75, 0.3, 1), 26), (t, d) => { germansSitting(t); }, { sunDir: V(0.3, 1, 0.9), R: 18 });
// 9 8.72 "sitting across that river" — closer on a lounging gunner
S(T("sitting"), "river", "day", 30, FIT([...body(RX - 4.5, -14.2, 0, 2.2), RV(-8.5, 1.9, -16), RV(-1, 0.2, -14)], V(0.45, 0.22, 1), 30), (t, d) => {
  germansSitting(t);
}, { sunDir: V(0.3, 1, 0.9) });
// 10 9.65 "and you lot are playing with balloons!" — hero pumping, sarge pointing
const PUMP_P = V(-1.2, 0, 4.2);
S(T("and", 9.65), "field", "day", 36, FIT([...body(-1.25, 3.55), ...body(1.4, 4.0), V(1.5, 2.2, -0.5), V(3.5, 0, -0.5), V(-1.0, 0, -0.5)], V(0.3, 0.3, 1), 36), (t, d) => {
  tankPose(TA, 1.5, -0.5, 0.35); TA.userData.t.userData.set(lerp(0.45, 0.62, t / d), 0, 0.4);
  PUMP.visible = true; PUMP.position.copy(PUMP_P); PUMP.rotation.y = 0;
  const ph = Math.sin(t * 13); PUMP.userData.rod.position.y = 0.6 + ph * 0.18;
  put(hero, PUMP_P.x - 0.05, 0, PUMP_P.z - 0.65, 0); hero.rig.rotation.x = 0.3 + ph * 0.1; hero.rig.position.y = -0.12 + ph * 0.06;
  PUMP.updateMatrixWorld(true); const hd = PUMP.userData.rod.localToWorld(V(0, 0.5, 0));
  ik(hero, 0, hd.clone().add(V(-0.16, 0.02, 0)), V(-1, 0.3, 0)); ik(hero, 1, hd.clone().add(V(0.16, 0.02, 0)), V(1, 0.3, 0));
  hero.setFace({ eyes: "happy", mouth: "smile" });
  put(sarge, 1.4, 0, 4.0, -Math.PI / 2 + 0.15); sarge.setFace({ eyes: "angry", brows: "angry", mouth: "shout" }); sarge.tint("#7b3fb0", 0.25);
  const sd = V(1, 0, 0).applyQuaternion(sarge.root.quaternion); handsOnHips(sarge); ik(sarge, 1, sarge.root.localToWorld(V(0.3, 1.5, 1.05)), sd);
  for (let i = 0; i < 4; i++) { const a = (t * 1.6 + i / 4) % 1; puffAt(TW(TA, -2.0, 1.0, 1.4).add(V(0, a * 0.3, a * 0.8)), a * 0.6, 0.6, 0.25, "#ffffff", 0.5); }
}, { sunDir: V(0.4, 1, 0.8) });
// 11 11.16 "But he just pats the tank" — pat, jelly wobble
S(T("but"), "field", "day", 32, FIT(() => [...body(-1.1, 1.9), TW(TA, -0.6, 2.4, 1.05), TW(TA, -2.4, 0, 1.2), TW(TA, 0.6, 1.2, 1.3)], V(0.55, 0.25, 1), 32), (t, d) => {
  tankPose(TA, 1.5, -0.5, 0.35);
  let wob = 0; for (const p0 of [0.25, 0.65]) { const a = t - p0; if (a > 0) wob += Math.exp(-a * 4) * 1.3; }
  wobble(TA, t, wob);
  put(hero, -1.1, 0, 1.9, Math.PI * 0.62);
  const sd = V(1, 0, 0).applyQuaternion(hero.root.quaternion);
  const lift = Math.max(0, Math.sin((t - 0.05) * Math.PI / 0.4)) * 0.35;
  ik(hero, 0, TW(TA, -0.6, 1.55 + lift, 1.05), sd.clone().negate().add(V(0, -1, 0)));
  hero.setFace({ eyes: "happy", mouth: "smile", look: [0.6, 0] }); idle(hero, t);
}, { sunDir: V(0.4, 1, 0.8) });
// 12 12.42 "says, they're going to love it." — smug close-up
S(T("says"), "field", "day", 26, FIT(() => headPts(hero, 1.2), V(-0.12, 0.06, 1), 26), (t, d) => {
  tankPose(TA, 1.5, -0.5, 0.35); wobble(TA, t + 1.2, 0.08);
  put(hero, -1.1, 0, 1.9, -0.35); idle(hero, t);
  hero.setFace({ eyes: "smug", mouth: t > 0.5 ? "grin" : "smirk", brows: "raise" });
  const sd = V(1, 0, 0).applyQuaternion(hero.root.quaternion); ik(hero, 1, hero.root.localToWorld(V(0.3, 1.8, 0.5)), sd);
}, { sunDir: V(0.3, 1, 1) });
// 13 13.87 "You see, the army has to cross" — the army on the near bank, river in the foreground
function armyOnBank(t) { ARMY.forEach((A, i) => { const r = A.root; r.visible = true; const row = Math.floor(i / 6), col = i % 6; r.position.set(-14 + col * 2.2 + (row % 2) * 1.1, 0, 15 + row * 1.8); r.rotation.y = Math.PI + (col - 2.5) * 0.04; }); }
S(T("you", 13.87), "river", "day", 36, FIT([RV(-14, 0, 15), RV(-1.9, 0, 15), RV(-8, 2.4, 18.6), RV(-8, 0, 12), RV(-14, 2.4, 18.6), RV(-1, 2.4, 18.6)], V(0.25, 0.45, -1), 30), (t, d) => { armyOnBank(t); put(sarge, RX - 7.3, 0, 13.2, Math.PI); sarge.setFace({ eyes: "round", mouth: "frown" }); }, { sunDir: V(0.3, 1, -0.9), R: 16 });
// 14 15.01 "cross a massive river" — high and wide over the water
S(T("cross"), "river", "day", 44, C(RV(-34, 12, 20), RV(-6, -0.5, -2), RV(-28, 11, 18), RV(-2, -0.5, -2)), (t, d) => { armyOnBank(t); germansSitting(t); }, { sunDir: V(0.3, 1, 0.9), R: 30 });
// 15 16.33 "and the enemy has every single gun" — slide along the gun line
const crewLine = () => GERS.forEach((G, i) => { const r = G.root; r.visible = i < 4; r.position.set(-18 + i * 9 + 1.3, 0, -18.0); r.rotation.y = 0; });
S(T("and", 16.33), "river", "day", 32, FIT((u) => { const x = lerp(-22, -6, eio(u)); return [RV(x - 3, 0, -16), RV(x + 3, 0, -16), RV(x, 2.4, -18)]; }, V(0.3, 0.25, 1), 32, { push: 0 }), (t, d) => {
  GUNS.forEach((g) => g.userData.aim(0.05)); crewLine();
  put(g2, RX - 13.2, 0, -18.4, 0.1); g2.setFace({ eyes: "angry", brows: "angry", mouth: "grit" });
}, { sunDir: V(0.3, 1, 0.9) });
// 16 17.95 "pointed at the water." — over the breech, barrel dips at the water
S(T("pointed"), "river", "day", 34, FIT([RV(-19, 0, -16), RV(-17, 2.0, -16.5), RV(-18, 1.0, -12.8), RV(-18, -0.5, -10.5)], V(-1, 0.25, 0.5), 32), (t, d) => {
  GUNS.forEach((g) => g.userData.aim(lerp(0.12, -0.04, eio(seg(t, 0.1, 0.5))))); crewLine(); GERS[0].root.visible = false;
}, { sunDir: V(0.3, 1, 0.9) });
// 17 19.10 "Whoever crosses first" — a happy GI wades in
const WADER = V(RX - 6, -0.1, 9.8);
S(T("whoever"), "river", "day", 32, FIT([...body(RX - 6, 10.8), ...body(RX - 6, 12), V(RX - 6, 0, 8.6)], V(0.35, 0.25, -1), 32), (t, d) => {
  const k = seg(t, 0, 0.9);
  put(mate1, WADER.x, lerp(0, -0.35, k), lerp(12, 9.8, k), Math.PI); gait(mate1.root, t * 1.4, { arms: 0.7 });
  mate1.setFace({ eyes: "happy", mouth: "smile" });
}, { sunDir: V(0.3, 1, -0.9) });
// 18 19.64 "gets flattened." — splash, helmet flies, pancake GI
S(T("first"), "river", "day", 34, FIT([...body(RX - 6, 9.8, -0.35), V(RX - 6, 4.5, 9.0), V(RX - 7.5, 0, 9.8), V(RX - 4.5, 0, 9.8)], V(0.35, 0.25, -1), 34), (t, d) => {
  const hit = t - 0.25;
  put(mate1, WADER.x, -0.35, WADER.z, Math.PI);
  if (hit > 0) {
    const sq = eout(clamp(hit / 0.12, 0, 1)); mate1.root.scale.set(lerp(1, 1.7, sq), lerp(1, 0.22, sq), lerp(1, 1.7, sq));
    mate1.setFace({ eyes: "x", mouth: "o" }); mate1.hat.visible = false;
    for (let i = 0; i < 14; i++) { const ang = i * 0.45; puffAt(WADER.clone().add(V(Math.cos(ang) * (0.6 + hit * 2.2), 0.3 + hit * 6 - hit * hit * 8 + (i % 3) * 0.4, Math.sin(ang) * 0.8 - 0.6)), hit - i * 0.01, 1.6, 1.2 + (i % 4) * 0.3, "#d6eef8", 0.95); }
    if (hit < 0.15) flashAt(WADER.clone().add(V(0, 1.0, -1)), 3 * (1 - hit / 0.15) + 0.8);
  } else mate1.setFace({ eyes: "round", mouth: "o", brows: "up", look: [0, -0.6] });
}, { sunDir: V(0.3, 1, -0.9), shake: () => T("first") + 0.25 });
// 19 20.90 "So the sergeant kicks the tank" — he marches up
const KT = V(0, 0, -1.2);
S(T("so", 20.9), "field", "day", 34, FIT([...body(5.6, 3.0), ...body(4.0, 1.8), V(1.0, 2.4, -0.5), V(2.0, 0, 0.2)], V(0.45, 0.25, 1), 34), (t, d) => {
  tankPose(TA, KT.x, KT.z, 0.15);
  const w = Math.min(t * 1.6, 2.0);
  put(sarge, 5.6 - w * 0.8, 0, 3.0 - w * 0.6, -2.2); if (t * 1.6 < 2.0) gait(sarge.root, t * 1.6, { arms: 0.7, lean: 0.12 });
  else { const k = seg(t, 1.25, 0.12); sarge.legs[1].rotation.x = lerp(0, -1.1, eout(k)); }
  sarge.setFace({ eyes: "angry", brows: "angry", mouth: "grit" });
}, { sunDir: V(0.4, 1, 0.8) });
// 20 22.26 "to prove it's a toy." — boot sinks into the rubber
S(T("prove"), "field", "day", 30, FIT(() => [...body(4.0, 1.8), sarge.legs[1].userData.kn.getWorldPosition(V(0, 0, 0)), TW(TA, 1.5, 2.0, 1.3)], V(-0.59, 0.15, 0.81), 30), (t, d) => {
  tankPose(TA, KT.x, KT.z, 0.15);
  put(sarge, 4.0, 0, 1.8, -2.2);
  const k = eout(seg(t, 0, 0.2)) * (1 - eio(seg(t, 0.25, 0.08)) * 0.15);
  sarge.legs[1].rotation.x = lerp(-0.3, -1.25, k); sarge.rig.rotation.x = -0.1;
  const b = TA.userData.t.userData.body; TA.userData.t.userData.set(1);
  b.scale.z *= 1 - 0.07 * k; b.scale.x *= 1 + 0.03 * k;
  sarge.setFace({ eyes: "angry", brows: "angry", mouth: "grit" });
}, { sunDir: V(0.4, 1, 0.8) });
// 21 23.19 "It wobbles." — big jelly wobble
S(T("it", 23.19), "field", "day", 34, FIT(() => [TW(TA, -2.8, 0, 1.6), TW(TA, 3.3, 0, -1.6), TW(TA, 0, 2.6, 0), ...body(4.0, 1.8)], V(0.45, 0.35, 1), 34), (t, d) => {
  tankPose(TA, KT.x, KT.z, 0.15); wobble(TA, t, 1.6 * Math.exp(-t * 2.2));
  put(sarge, 4.0, 0, 1.8, -2.2); sarge.setFace({ eyes: "wide", brows: "up", mouth: "o", look: [-0.5, 0] });
}, { sunDir: V(0.4, 1, 0.8) });
// 22 23.97 "He kicks it harder" — wind-up and kick
S(T("he", 23.97), "field", "day", 30, FIT(() => [...body(4.3, 2.0), TW(TA, 2.0, 1.4, 1.3), TW(TA, 1.0, 0, 1.4)], V(-0.59, 0.15, 0.81), 30), (t, d) => {
  tankPose(TA, KT.x, KT.z, 0.15); TA.userData.t.userData.set(1);
  put(sarge, 4.3, 0, 2.0, -2.2);
  const wind = eio(seg(t, 0, 0.4)), kick = eout(seg(t, 0.55, 0.1));
  sarge.legs[1].rotation.x = lerp(lerp(0, 0.9, wind), -1.35, kick); sarge.legs[1].userData.kn.rotation.x = lerp(lerp(0, 1.0, wind), 0, kick);
  sarge.rig.rotation.x = lerp(lerp(0, 0.2, wind), -0.25, kick);
  sarge.arms.forEach((a, i) => (a.rotation.z = (i ? 1 : -1) * lerp(0.2, 1.0, wind)));
  sarge.setFace({ eyes: "angry", brows: "angry", mouth: kick > 0 ? "shout" : "grit" }); sarge.tint("#c0392b", 0.25 * wind);
  if (kick > 0) { const b = TA.userData.t.userData.body; b.scale.x *= 1 - 0.1 * kick; }
}, { sunDir: V(0.4, 1, 0.8) });
// 23 24.75 "and bounces straight onto his backside" — boing! flies back, lands sitting
S(T("and", 24.75), "field", "day", 38, FIT([...body(4.3, 2.0), V(6.3, 5.0, 3.5), ...body(8.3, 5.0, 0, 1.6)], V(-0.55, 0.2, 0.85), 34), (t, d) => {
  tankPose(TA, KT.x, KT.z, 0.15); wobble(TA, t, 1.3 * Math.exp(-t * 3));
  const fl = clamp(t / 0.75, 0, 1);
  const x = lerp(4.3, 8.3, fl), z = lerp(2.0, 5.0, fl), y = fl < 1 ? Math.max(0, 2.6 * Math.sin(fl * Math.PI)) : 0;
  put(sarge, x, y, z, -2.2);
  if (fl < 1) { sarge.rig.rotation.x = -fl * 2.2; sarge.legs.forEach((l) => (l.rotation.x = -1.2)); sarge.arms.forEach((a, i) => (a.rotation.z = (i ? 1 : -1) * 1.6)); sarge.setFace({ eyes: "wide", brows: "up", mouth: "o" }); }
  else { sit(sarge, 0.5, true); const b = Math.exp(-(t - 0.75) * 7) * Math.abs(Math.sin((t - 0.75) * 20)) * 0.35; sarge.root.position.y = b; sarge.setFace({ eyes: "x", brows: "flat", mouth: "line" }); sarge.arms.forEach((a, i) => (a.rotation.z = (i ? 1 : -1) * 0.5)); }
  if (fl >= 1) for (let i = 0; i < 6; i++) puffAt(V(8.3 + Math.cos(i) * (0.4 + (t - 0.75)), 0.15, 5.0 + Math.sin(i) * 0.4), t - 0.75 - i * 0.01, 0.9, 0.7, "#d9cfb2", 0.85);
}, { sunDir: V(0.4, 1, 0.8) });
// 24 26.74 "Lovely tank, that." — hero leans on the tank, smug
S(T("lovely"), "field", "day", 30, FIT(() => [...body(1.0, 1.7), TW(TA, 0, 2.5, 0), TW(TA, -1.5, 0, 1.4)], V(-0.25, 0.2, 1), 30), (t, d) => {
  tankPose(TA, KT.x, KT.z, 0.15); wobble(TA, t + 3, 0.05);
  put(hero, 1.0, 0, 1.7, 0.4); idle(hero, t); hero.rig.rotation.z = -0.08;
  const sd = V(1, 0, 0).applyQuaternion(hero.root.quaternion); ik(hero, 0, TW(TA, 0.6, 1.5, 1.25), sd.clone().negate()); ik(hero, 1, hero.root.localToWorld(V(0.42, 1.05, 0.05)), sd);
  hero.setFace({ eyes: "smug", mouth: "grin", brows: "raise" });
  put(sarge, 8.3, 0, 5.0, -2.2); sit(sarge, 0.5, true); sarge.setFace({ eyes: "x", mouth: "line" });
}, { sunDir: V(0.5, 1, 0.9) });
// 25 27.58 "Then an enemy plane comes" — over the shoulder, the plane crosses the sky
const planePos = (t, x0, speed, z, y) => V(x0 + t * speed, y + Math.sin(t * 1.3) * 0.5, z);
function planeAt(t, x0, speed, z, y) { PLANE.visible = true; PLANE.position.copy(planePos(t, x0, speed, z, y)); PLANE.rotation.set(0, Math.PI / 2, Math.sin(t * 1.1) * 0.08, "YXZ"); PLANE.userData.update(t); }
S(T("then"), "field", "day", 50, (u) => { const t = u * (T("buzzing") - T("then")); const pp = planePos(t, -34, 18, -30, 20); return { pos: V(-3.0, 0.9, 14.4), look: V(-6.4, 2.0, 11.6).lerp(pp, 0.86) }; }, (t, d) => {
  planeAt(t, -34, 18, -30, 20);
  put(hero, -6.6, 0, 11.6, Math.PI + 0.35); hero.headG.rotation.x = -0.55; hero.setFace({ eyes: "round", mouth: "o", look: [0, -0.6] });
}, { sunDir: V(0.4, 1, 0.8), R: 20 });
// 26 28.90 "buzzing over the field" — from the grass: the lads look up as it roars overhead
S(T("buzzing"), "field", "day", 52, C(V(0.3, 0.4, 7.2), V(0.2, 6.5, -2), V(0.3, 0.4, 7.2), V(0.4, 7.5, -3)), (t, d) => {
  planeAt(t, -12, 18, -6, 14);
  for (const [ch, x, z] of [[hero, -1.0, 3.6], [mate1, 1.1, 3.2], [mate2, 0.1, 1.8]]) { put(ch, x, 0, z, Math.PI); ch.headG.rotation.x = -0.6; ch.setFace({ eyes: "wide", mouth: "o", brows: "up", look: [0, -0.8] }); }
}, { sunDir: V(0.4, 1, 0.8), R: 16 });
// 27 29.86 "snapping photos." — POV through the camera viewfinder
S(T("snapping"), "field", "day", 34, C(V(-6, 34, 4), V(-2, 0, -22), V(-2, 34, 2), V(2, 0, -22), (u) => u), (t, d) => {
  for (const [ch, x, z] of [[hero, 6, 4], [mate1, 7.5, 3.5]]) { put(ch, x, 0, z, Math.PI); ch.headG.rotation.x = -0.6; }
}, { sunDir: V(0.4, 1, 0.8), R: 40, vf: true, clicks: [0.2, 0.75] });
// 28-33 diagram pages
S(T("ever"), "diag", "day", 30, C(V(0, 2, 6), V(0, 1, 0)), () => {}, { diagram: "park" });
S(T("car", 32.03), "diag", "day", 30, C(V(0, 2, 6), V(0, 1, 0)), () => {}, { diagram: "park2" });
S(T("every", 32.93), "diag", "day", 30, C(V(0, 2, 6), V(0, 1, 0)), () => {}, { diagram: "toy" });
S(T("tiny"), "diag", "day", 30, C(V(0, 2, 6), V(0, 1, 0)), () => {}, { diagram: "toy2" });
S(T("from", 34.98), "diag", "day", 30, C(V(0, 2, 6), V(0, 1, 0)), () => {}, { diagram: "weight" });
S(T("only"), "diag", "day", 30, C(V(0, 2, 6), V(0, 1, 0)), () => {}, { diagram: "shadow" });
// 34 37.77 "And a rubber tank throws exactly the same shadow" — rubber in front, steel behind, long shadows to the side
const CMP = V(32, 0, 9);
const CMP_SUN = V(1, 0.85, 0.15);
function compareTanks() { tankPose(TA, CMP.x, CMP.z + 3.6, 0); TA.userData.t.userData.set(1); tankPose(TS, CMP.x, CMP.z - 3.6, 0); }
S(T("and", 37.77), "field", "day", 34, FIT([V(CMP.x - 4.5, 0, CMP.z + 5), V(CMP.x + 4, 0, CMP.z + 5), V(CMP.x - 4.5, 0, CMP.z - 5), V(CMP.x + 4, 2.6, CMP.z - 5)], V(0.05, 0.65, 1), 34, { m: 1.02 }), (t, d) => {
  compareTanks(); put(hero, CMP.x + 3.4, 0, CMP.z + 0.2, -0.4); idle(hero, t);
  const sd = V(1, 0, 0).applyQuaternion(hero.root.quaternion); ik(hero, 0, hero.root.localToWorld(V(-0.9, 1.7, 0.4)), sd.clone().negate()); ik(hero, 1, hero.root.localToWorld(V(0.9, 1.7, 0.4)), sd);
  hero.setFace({ eyes: "smug", mouth: "smile" });
}, { sunDir: CMP_SUN, R: 14 });
// 35 39.37 "same shadow as a steel one" — straight down: two identical shadows
S(T("shadow", 39.37), "field", "day", 40, FIT([V(CMP.x - 7, 0, CMP.z + 5.2), V(CMP.x + 3.5, 0, CMP.z - 5.2)], V(0.0, 1, 0.02), 40, { m: 1.05 }), (t, d) => { compareTanks(); }, { sunDir: CMP_SUN, R: 14 });
// 36 40.69 "Add a lorry blasting engine noise" — night, the lorry rolls in
function lorryAt(x, z, ry) { LORRY.visible = true; LORRY.position.set(x, 0, z); LORRY.rotation.y = ry; LORRY.updateMatrixWorld(true); for (const [i, s] of [[0, -1], [1, 1]]) { GLOWS[i].visible = true; GLOWS[i].position.copy(LORRY.localToWorld(V(s * 0.62, 1.95, 3.25))); GLOWS[i].scale.setScalar(0.7); } }
function lorryRings(t, n = 3) { const hs = LORRY.userData.horns; for (let k = 0; k < Math.min(n, hs.length); k++) { const h = hs[k]; h.updateMatrixWorld(true); const o = h.localToWorld(V(0, 0, 1.4)), dir = h.localToWorld(V(0, 0, 3)).sub(o).normalize(); ringsFrom(o, dir, t + k * 0.09, 0.3, 5, 2.2, 1.0); } }
const LRY = Math.PI / 2 - 0.25;
S(T("add"), "field", "night", 36, FIT((u) => { const x = lerp(-30, -14, eout(clamp(u * 1.0, 0, 1))); return [V(x - 3.5, 0, -4), V(x + 3.5, 0, -4), V(x, 4.6, -4), V(x - 4, 3, -2)]; }, V(0.7, 0.3, 1), 36, { push: 0 }), (t, d) => {
  const k = eout(seg(t, 0, d)); lorryAt(lerp(-30, -14, k), -4, LRY); lorryRings(t);
}, { sunDir: V(-0.5, 1, 0.6), R: 16 });
// 37 42.29 "through giant speakers" — horns close, rings pumping
S(T("giant"), "field", "night", 32, FIT(() => { const hs = LORRY.userData.horns; return hs.flatMap((h) => [h.localToWorld(V(0, 0, 1.5)), h.localToWorld(V(0, 0, -0.3))]).concat([LORRY.localToWorld(V(0, 1.4, -1.3))]); }, V(-0.2, 0.25, 1), 32), (t, d) => {
  lorryAt(-14, -4, LRY); lorryRings(t);
  LORRY.userData.horns.forEach((h, i) => h.scale.setScalar(1 + Math.max(0, Math.sin(t * 22 + i)) * 0.06));
}, { sunDir: V(-0.5, 1, 0.6) });
// 38 43.49 "and the enemy hears" — across the river at night, hand cupped to the ear
S(T("and", 43.49), "river", "night", 28, FIT(() => [...body(RX - 6, -17.8), ...body(RX - 8.4, -18.6)], V(0.45, 0.15, 1), 28), (t, d) => {
  put(g2, RX - 6, 0, -17.8, 0.35); idle(g2, t);
  const sd = V(1, 0, 0).applyQuaternion(g2.root.quaternion); g2.head.updateMatrixWorld(true);
  ik(g2, 1, g2.head.localToWorld(V(-0.62, 0.05, 0.05)), sd.clone().add(V(0, -0.4, 0)));
  g2.headG.rotation.z = 0.15; g2.setFace({ eyes: "wide", brows: "up", mouth: "o", look: [0.6, 0] });
  put(g1, RX - 8.4, 0, -18.6, 0.6); g1.setFace({ eyes: "wide", mouth: "frown", brows: "sad", sweat: true });
  ringsFrom(RV(-1, 2.2, 4), V(-0.25, 0, -1), t, 0.3, 8, 6, 1.6);
}, { sunDir: V(-0.5, 1, 0.6) });
// 39 44.57 "a whole army that simply isn't there" — moonlit rows of rubber tanks, nobody home
S(T("army", 44.57), "field", "night", 40, FIT([V(-20, 0, -10), V(16, 0, -10), V(-20, 0, -30), V(16, 0, -30), V(-14, 4.5, -4)], V(0.1, 0.5, 1), 50, { m: 1.0 }), (t, d) => {
  lorryAt(-14, -4, LRY); lorryRings(t, 2);
}, { sunDir: V(-0.5, 1, 0.6), R: 34 });
// 40 45.87 "So the enemy points every gun" — gunners crank the guns round (upstream, away from the real crossing)
const AIM_Y = -0.75;
S(T("so", 45.87), "river", "day", 32, FIT([RV(-20, 0, -16), RV(-16, 2.0, -16), ...body(RX - 19.2, -17.8), ...body(RX - 14, -18.4)], V(0.55, 0.25, 1), 32), (t, d) => {
  const k = eio(seg(t, 0.1, 1.0));
  GUNS.forEach((g) => { g.rotation.y = lerp(0, AIM_Y, k); g.userData.aim(lerp(0.05, 0.3, k)); });
  put(g1, RX - 19.6, 0, -17.6, 0.3 - 0.6 * k); g1.rig.rotation.x = 0.3; g1.setFace({ eyes: "angry", brows: "angry", mouth: "grit" });
  const sd = V(1, 0, 0).applyQuaternion(g1.root.quaternion); const cr = Math.sin(t * 12) * 0.12; ik(g1, 1, g1.root.localToWorld(V(0.25, 1.05 + cr, 0.55)), sd); ik(g1, 0, g1.root.localToWorld(V(-0.1, 1.05 - cr, 0.55)), sd.clone().negate());
  put(g2, RX - 14, 0, -18.4, -0.6); g2.setFace({ eyes: "angry", brows: "angry", mouth: "shout" });
  const sd2 = V(1, 0, 0).applyQuaternion(g2.root.quaternion); ik(g2, 1, g2.root.localToWorld(V(0.7, 1.85, 0.6)), sd2);
}, { sunDir: V(0.3, 1, 0.9) });
// 41 47.40 "they've got at the rubber field." — the whole line aimed, fingers in ears
const crewAim = () => GERS.forEach((G, i) => { const r = G.root; r.visible = i < 4; r.position.set(-18 + i * 9 + 1.4, 0, -17.6); r.rotation.y = AIM_Y; });
function earsShut(ch) { const sd = V(1, 0, 0).applyQuaternion(ch.root.quaternion); ch.head.updateMatrixWorld(true); ik(ch, 0, ch.head.localToWorld(V(-0.58, 0, 0)), sd.clone().negate()); ik(ch, 1, ch.head.localToWorld(V(0.58, 0, 0)), sd); }
S(T("got"), "river", "day", 36, FIT([RV(-21, 0, -16), RV(12, 0, -16), RV(12, 2, -18), RV(-21, 2, -18)], V(-1, 0.4, 0.55), 36), (t, d) => {
  GUNS.forEach((g) => { g.rotation.y = AIM_Y; g.userData.aim(0.3); }); crewAim();
  put(g2, RX - 14, 0, -18.4, AIM_Y); g2.setFace({ eyes: "closed", brows: "angry", mouth: "grit" }); earsShut(g2);
}, { sunDir: V(0.3, 1, 0.9), R: 20 });
// 42-44 BOOM x3 — rubber tanks blown sky-high
function decoyFly(i, a, vx, vz, spin) {
  const w = DECOYS[i]; const [x, z, ry] = DECOY_POS[i]; if (a < 0) return;
  const tt = Math.min(a, 2.5); w.position.set(x + vx * tt, Math.max(0, 14 * tt - 6 * tt * tt), z + vz * tt); w.rotation.set(spin * tt * 0.7, ry + spin * tt, spin * tt * 1.3);
  w.userData.t.userData.set(clamp(1 - tt * 0.35, 0.3, 1), 0, 0.6);
}
S(T("boom", 48.45), "field", "day", 38, FIT([V(-15, 0, -14), V(-7, 0, -14), V(-11, 7, -14)], V(0.35, 0.2, 1), 38, { push: 0.1 }), (t, d) => {
  boom(V(-11, 0, -14), t - 0.03, 1, 1); decoyFly(1, t - 0.03, -0.5, 1.0, 2.2);
}, { shake: () => T("boom", 48.45), R: 20 });
S(T("boom", 48.93), "field", "day", 38, FIT([V(-4, 0, -14), V(4, 0, -14), V(1, 6.5, -12)], V(-0.5, 0.15, 1), 38, { push: 0.1 }), (t, d) => {
  boom(V(0, 0, -14), t - 0.03, 1, 2); decoyFly(2, t - 0.03, 2.5, 4.0, -3.0);
}, { shake: () => T("boom", 48.93), R: 20 });
S(T("boom", 49.56), "field", "day", 42, FIT([V(-16, 0, -22), V(20, 0, -22), V(-16, 0, -34), V(20, 7, -34)], V(0, 0.55, 1), 52, { push: 0.08, m: 1.0 }), (t, d) => {
  const hits = [[5, 0.0], [8, 0.12], [11, 0.2], [13, 0.3], [6, 0.38], [9, 0.45]];
  hits.forEach(([i, t0], k) => { const [x, z] = DECOY_POS[i]; boom(V(x, 0, z), t - t0, 0.9, 10 + k); decoyFly(i, t - t0, (k % 2 ? 1 : -1) * 1.5, 1.5, (k % 2 ? 1 : -1) * 2.5); });
  [1, 2].forEach((i) => { DECOYS[i].visible = false; });
}, { shake: () => T("boom", 49.56), R: 34 });
// 45 50.13 "And ten miles down the river" — the pontoon bridge, troops filing on
function bridgeTroops(t, n, z0, speed) { ARMY.forEach((A, i) => { const r = A.root; r.visible = i < n; const lane = i % 2, k = Math.floor(i / 2); const zz = z0 - k * 2.1 - t * speed + (lane ? 1.0 : 0); r.position.set(80 + (lane ? 0.8 : -0.8), zz > 13 ? 0 : -0.04, zz); r.rotation.y = Math.PI; gait(r, t * speed + i * 0.37, { arms: 0.45 }); }); }
S(T("and", 50.13), "river", "day", 40, FIT([RV(77, 0, -15), RV(83, 0, -15), RV(77, 0, 15), RV(83, 2.4, 22)], V(0.25, 0.75, 1), 40), (t, d) => {
  bridgeTroops(t, 16, 26, 1.2);
}, { sunDir: V(0.3, 1, 0.9), R: 30 });
// 46 51.70 "the real army just strolls across" — low on the deck, they stroll towards us; hero whistles
S(T("army", 51.7), "river", "day", 30, C(RV(80.4, 1.9, -15), RV(80, 1.4, -2), RV(80.3, 1.85, -14.2), RV(80, 1.4, -1.5)), (t, d) => {
  bridgeTroops(t, 10, 6, 1.1);
  put(hero, 79.2 + RX, -0.04, -2.2 - t * 1.1, Math.PI); gait(hero.root, t * 1.1, { arms: 0.3 }); hero.setFace({ eyes: "closed", mouth: "o", brows: "up" });
  for (let k = 0; k < 3; k++) { const a = (t * 1.2 + k / 3) % 1; puffAt(hero.mouthWorld().add(V(0.2 + a * 0.5, 0.1 + a * 0.6, -0.3)), a * 0.7, 0.7, 0.16, "#ffffff", 0.7); }
}, { sunDir: V(-0.3, 1, -0.9) });
// 47 52.90 "with almost nobody shooting at it." — gunners blasting upstream, the bridge tiny behind them
S(T("almost"), "river", "day", 30, C(RV(86, 2.6, 9), RV(10, 2, -14), RV(85.5, 2.5, 8.2), RV(10, 2, -14)), (t, d) => {
  GUNS.forEach((g, i) => { g.rotation.y = AIM_Y; const a = (t + i * 0.27) % 0.8; g.userData.aim(0.3, a < 0.15 ? 1 - a / 0.15 : 0); g.updateMatrixWorld(true); const mz = g.userData.pivot.localToWorld(V(0, 0, 3.0)); if (a < 0.1) flashAt(mz, 7, i); for (let k = 0; k < 3; k++) puffAt(mz.clone().add(V(k * 0.8, a * 1.5, 0)), a - k * 0.03, 0.8, 4 + k * 1.2, "#d8d8d8", 0.8); });
  crewAim();
  bridgeTroops(t + 2, 16, 8, 1.1);
  put(hero, 80.8 + RX, -0.04, 3.2 - t * 1.1, Math.PI); gait(hero.root, t * 1.1, { arms: 0.3 }); hero.setFace({ eyes: "happy", mouth: "smile" });
}, { sunDir: V(0.3, 1, 0.9), R: 18 });
// 48 54.16 "They called them the Ghost Army." — heroic low angle at dawn in front of the decoys
S(T("they", 54.16), "field", "dawn", 30, C(V(0.3, 0.55, 10.2), V(0, 2.1, 1.2), V(0.25, 0.5, 9.4), V(0, 2.2, 1.2)), (t, d) => {
  tankPose(TA, 0, -3.2, 0.25);
  for (const [ch, x, z, ry] of [[hero, 0, 1.6, 0], [mate1, -1.6, 1.0, 0.25], [mate2, 1.6, 1.0, -0.25]]) { put(ch, x, 0, z, ry); idle(ch, t, 0.6); handsOnHips(ch); ch.setFace({ eyes: "smug", mouth: "smirk", brows: "flat" }); }
}, { sunDir: V(0.4, 0.55, 0.6), R: 14 });
// 49 55.79 "And the sergeant?" — sarge, bruised pride, rubbing his backside
S(T("and", 55.79), "field", "dawn", 28, FIT(() => headPts(sarge, 1.3), V(0.5, 0.06, 1), 28), (t, d) => {
  put(sarge, 9.5, 0, 8.0, 0.45); idle(sarge, t, 0.5); sarge.rig.rotation.x = 0.08;
  const sd = V(1, 0, 0).applyQuaternion(sarge.root.quaternion); ik(sarge, 0, sarge.root.localToWorld(V(-0.35, 0.95, -0.3)), sd.clone().negate()); ik(sarge, 1, sarge.root.localToWorld(V(0.35, 0.95, -0.3)), sd);
  sarge.setFace({ eyes: "tired", brows: "sad", mouth: "frown" });
}, { sunDir: V(0.4, 0.55, 0.8) });
// 50 56.75 "He finally sat down on one of the tanks" — sits on the hull
const ST = V(3, 0, -2);
function sargeOnTank(t, k, deflate = 1) {
  tankPose(TA, ST.x, ST.z, 0.25); TA.userData.t.userData.set(deflate, 0, 1 - deflate);
  const seatY = lerp(0.22, 1.5, clamp((deflate - 0.12) / 0.88, 0, 1));
  const p = TW(TA, -0.2, 0, 1.4); put(sarge, p.x, lerp(0, seatY, k), p.z + lerp(0.8, 0, k), 0.25);
  if (k > 0.5) sit(sarge, 0.45, deflate < 0.5);
}
S(T("he", 56.75), "field", "dawn", 34, FIT(() => [TW(TA, -2.8, 0, 1.6), TW(TA, 2.8, 2.6, -1.6), ...headPts(sarge, 1.6)], V(0.55, 0.25, 1), 34), (t, d) => {
  const k = eio(seg(t, 0.2, 0.6)); sargeOnTank(t, k);
  sarge.setFace({ eyes: k > 0.9 ? "closed" : "tired", brows: "flat", mouth: k > 0.9 ? "smile" : "frown" });
  if (k > 0.95) wobble(TA, t - 0.8, 0.4 * Math.exp(-(t - 0.8) * 3));
}, { sunDir: V(0.4, 0.55, 0.8) });
// 51 58.44 "for a rest" — hands behind head, bliss
S(T("rest"), "field", "dawn", 28, FIT(() => [...headPts(sarge, 1.4), sarge.root.position.clone().add(V(0, -0.2, 0.6))], V(0.45, 0.15, 1), 28), (t, d) => {
  sargeOnTank(t, 1); sarge.setFace({ eyes: "closed", brows: "flat", mouth: "smile" });
  sarge.head.updateMatrixWorld(true); const sd = V(1, 0, 0).applyQuaternion(sarge.root.quaternion);
  ik(sarge, 0, sarge.head.localToWorld(V(-0.25, 0.1, -0.45)), sd.clone().negate().add(V(0, 0.6, 0))); ik(sarge, 1, sarge.head.localToWorld(V(0.25, 0.1, -0.45)), sd.clone().add(V(0, 0.6, 0)));
}, { sunDir: V(0.4, 0.55, 0.8) });
// 52 59.01 "and it went down" — hiss... tank sags, eyes pop open
S(T("and", 59.01), "field", "dawn", 32, FIT(() => [TW(TA, -2.8, 0, 1.6), TW(TA, 2.8, 0, -1.6), ...headPts(sarge, 1.4)], V(0.55, 0.3, 1), 32, { push: -0.08 }), (t, d) => {
  const df = lerp(1, 0.45, eio(seg(t, 0.05, 0.85))); sargeOnTank(t, 1, df);
  sarge.setFace({ eyes: "wide", brows: "up", mouth: "o" });
  const v = TW(TA, -1.8, 1.6 * df, 0.9); for (let i = 0; i < 4; i++) { const a = (t * 2 + i / 4) % 1; puffAt(v.clone().add(V(-a * 0.9, a * 0.4, a * 0.4)), a * 0.6, 0.6, 0.25, "#ffffff", 0.7); }
}, { sunDir: V(0.4, 0.55, 0.8) });
// 53 59.88 "with a long, sad whistle." — flat as a pancake, sad sergeant
S(T("long"), "field", "dawn", 32, FIT(() => [TW(TA, -3, 0, 2), TW(TA, 3, 0, -2), ...headPts(sarge, 1.0)], V(0.5, 0.6, 1), 32, { push: -0.1 }), (t, d) => {
  const df = lerp(0.45, 0.12, eout(seg(t, 0, 0.9))); sargeOnTank(t, 1, df);
  sarge.setFace({ eyes: "sad", brows: "sad", mouth: "frown" }); sarge.hat.rotation.z = 0.25 * seg(t, 0.6, 0.3);
  const v = TW(TA, -1.8, 1.6 * df, 0.9); for (let i = 0; i < 3; i++) { const a = (t * 1.2 + i / 3) % 1; puffAt(v.clone().add(V(-a * 0.7, a * 0.3, a * 0.3)), a * 0.6, 0.6, 0.2, "#ffffff", 0.55); }
}, { sunDir: V(0.4, 0.55, 0.8) });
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
function carTop(g, x, y, s, col, rot = 0) { g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s); g.fillStyle = col; g.strokeStyle = INK; g.lineWidth = 7 / s * Math.min(1, s * 1.2); g.beginPath(); g.roundRect(-40, -75, 80, 150, 28); g.fill(); g.stroke(); g.fillStyle = "#a9d2e8"; g.beginPath(); g.roundRect(-30, -42, 60, 26, 8); g.fill(); g.stroke(); g.beginPath(); g.roundRect(-30, 30, 60, 20, 8); g.fill(); g.stroke(); g.restore(); }
function carSide(g, x, y, s, col, key = false) { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = col; g.strokeStyle = INK; g.lineWidth = 8; g.beginPath(); g.moveTo(-150, 20); g.lineTo(-150, -30); g.quadraticCurveTo(-140, -50, -100, -55); g.lineTo(-60, -110); g.lineTo(60, -110); g.lineTo(100, -55); g.quadraticCurveTo(150, -50, 150, -20); g.lineTo(150, 20); g.closePath(); g.fill(); g.stroke(); g.fillStyle = "#a9d2e8"; g.beginPath(); g.moveTo(-48, -98); g.lineTo(-5, -98); g.lineTo(-5, -58); g.lineTo(-80, -58); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(5, -98); g.lineTo(50, -98); g.lineTo(82, -58); g.lineTo(5, -58); g.closePath(); g.fill(); g.stroke(); for (const wx of [-90, 90]) { g.fillStyle = "#2b2b2b"; g.beginPath(); g.arc(wx, 20, 36, 0, 7); g.fill(); g.stroke(); g.fillStyle = "#cfcfcf"; g.beginPath(); g.arc(wx, 20, 14, 0, 7); g.fill(); } if (key) { g.strokeStyle = INK; g.lineWidth = 8; g.beginPath(); g.moveTo(-150, -20); g.lineTo(-200, -20); g.stroke(); g.fillStyle = "#e0b33a"; for (const dy of [-1, 1]) { g.beginPath(); g.ellipse(-215, -20 + dy * 26, 18, 26, 0, 0, 7); g.fill(); g.stroke(); } } g.restore(); }
function tankSide(g, x, y, s, col, fill = true) { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = col; g.strokeStyle = INK; g.lineWidth = 8; g.beginPath(); g.roundRect(-170, -20, 340, 70, 35); if (fill) g.fill(); g.stroke(); g.beginPath(); g.moveTo(-150, -20); g.lineTo(-120, -80); g.lineTo(130, -80); g.lineTo(170, -20); g.closePath(); if (fill) g.fill(); g.stroke(); g.beginPath(); g.ellipse(-10, -100, 80, 40, 0, Math.PI, 0); g.closePath(); if (fill) g.fill(); g.stroke(); g.beginPath(); g.roundRect(60, -118, 190, 22, 10); if (fill) g.fill(); g.stroke(); if (fill) for (let i = 0; i < 5; i++) { g.fillStyle = "#3a3c2a"; g.beginPath(); g.arc(-120 + i * 60, 15, 22, 0, 7); g.fill(); g.stroke(); } g.restore(); }
function planeTop(g, x, y, s) { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = "#8c9686"; g.strokeStyle = INK; g.lineWidth = 7; g.beginPath(); g.roundRect(-260, -24, 520, 48, 20); g.fill(); g.stroke(); g.beginPath(); g.roundRect(-30, -90, 60, 250, 30); g.fill(); g.stroke(); g.beginPath(); g.roundRect(-110, 130, 220, 30, 12); g.fill(); g.stroke(); g.restore(); }
function eye(g, x, y, s) { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = "#fff"; g.strokeStyle = INK; g.lineWidth = 9; g.beginPath(); g.moveTo(-110, 0); g.quadraticCurveTo(0, -90, 110, 0); g.quadraticCurveTo(0, 90, -110, 0); g.fill(); g.stroke(); g.fillStyle = "#3a6fb0"; g.beginPath(); g.arc(0, 0, 40, 0, 7); g.fill(); g.stroke(); g.fillStyle = INK; g.beginPath(); g.arc(0, 0, 18, 0, 7); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(-12, -14, 8, 0, 7); g.fill(); g.restore(); }
function dashed(g, x1, y1, x2, y2, col = INK, w = 8, k = 1) { g.strokeStyle = col; g.lineWidth = w; g.setLineDash([24, 18]); g.beginPath(); g.moveTo(x1, y1); g.lineTo(lerp(x1, x2, k), lerp(y1, y2, k)); g.stroke(); g.setLineDash([]); }
const CARCOL = ["#d64541", "#3b7dd8", "#f2c94c", "#5aa469", "#e67e22", "#9b59b6", "#ecf0f1", "#2c3e50"];
function drawDiagram(mode, t, d) {
  const g = dg; paper(g); const u = clamp(t / d, 0, 1);
  if (mode === "park" || mode === "park2") {
    const k = mode === "park" ? u : 1;
    planeTop(g, 540, 300, 0.85);
    g.fillStyle = "rgba(255,240,150,0.45)"; g.beginPath(); g.moveTo(540, 420); g.lineTo(140, 1700); g.lineTo(940, 1700); g.closePath(); g.fill();
    dashed(g, 540, 420, 140, 1700, INK, 6, eout(seg(k, 0, 0.35))); dashed(g, 540, 420, 940, 1700, INK, 6, eout(seg(k, 0, 0.35)));
    g.fillStyle = "#8b8f94"; g.strokeStyle = INK; g.lineWidth = 9; g.beginPath(); g.roundRect(170, 950, 740, 700, 24); g.fill(); g.stroke();
    g.strokeStyle = "#ffffff"; g.lineWidth = 6; for (let r = 0; r < 3; r++) for (let c = 0; c <= 6; c++) { const x = 230 + c * 103, y = 1000 + r * 220; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 170); g.stroke(); }
    let n = 0; for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) { n++; if ((r * 6 + c) % 5 === 3) continue; const show = seg(k, 0.2 + n * 0.025, 0.08); if (show <= 0) continue; carTop(g, 281 + c * 103, 1085 + r * 220, 0.75 * eout(show), CARCOL[(r * 6 + c) % 8]); }
    if (mode === "park2") { const p = 0.5 + 0.5 * Math.sin(t * 9); g.strokeStyle = "#d62b2b"; g.lineWidth = 10; g.beginPath(); g.arc(487, 1085, 80 + p * 8, 0, 7); g.stroke(); label(g, "CAR PARK", 540, 1760, 78, "#d62b2b"); }
    return;
  }
  if (mode === "toy" || mode === "toy2") {
    const k = mode === "toy" ? u : 1;
    eye(g, 540, 330, 1.6);
    dashed(g, 450, 430, 280, 840, INK, 8, eout(seg(k, 0, 0.3))); dashed(g, 630, 430, 830, 840, INK, 8, eout(seg(k, 0, 0.3)));
    // left: a REAL car far away (small), right: a TOY car close up (small) => look the same
    const a = eout(seg(k, 0.15, 0.3)), b = eout(seg(k, 0.35, 0.3));
    if (a > 0) { carSide(g, 280, 1000, 1.05 * a, "#d64541"); label(g, "REAL CAR", 280, 1200, 70); }
    if (b > 0) { carSide(g, 830, 1000, 1.05 * b, "#d64541", true); label(g, "TOY CAR", 800, 1200, 70); }
    if (mode === "toy2") { const p = eout(seg(t, 0, 0.3)); g.fillStyle = INK; g.font = "bold 200px 'Comic Sans MS'"; g.textAlign = "center"; g.textBaseline = "middle"; g.save(); g.translate(540, 1000); g.scale(p, p); g.fillText("=", 0, 0); g.restore(); label(g, "SAME!", 540, 1450, 120 * (0.6 + 0.4 * p), "#d62b2b"); }
    return;
  }
  if (mode === "weight") {
    eye(g, 540, 330, 1.6);
    dashed(g, 540, 460, 540, 790, INK, 9, eout(seg(u, 0, 0.3)));
    tankSide(g, 500, 1010, 1.5, "#5d6140");
    // scale under the tank
    g.fillStyle = "#c9ccd1"; g.strokeStyle = INK; g.lineWidth = 10; g.beginPath(); g.roundRect(200, 1095, 680, 90, 18); g.fill(); g.stroke(); g.fillStyle = "#8d9096"; g.beginPath(); g.roundRect(500, 1185, 80, 70, 8); g.fill(); g.stroke(); g.fillStyle = "#fff"; g.beginPath(); g.roundRect(380, 1255, 320, 200, 24); g.fill(); g.stroke();
    const q = eout(seg(u, 0.3, 0.25)); g.save(); g.translate(540, 1360); g.scale(q, q); g.fillStyle = "#d62b2b"; g.font = "bold 170px 'Comic Sans MS'"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("?", 0, 0); g.restore();
    if (u > 0.55) { const p = eout(seg(u, 0.55, 0.2)); g.save(); g.translate(540, 1660); g.scale(p, p); g.strokeStyle = "#d62b2b"; g.lineWidth = 16; g.beginPath(); g.arc(0, 0, 120, 0, 7); g.stroke(); g.beginPath(); g.moveTo(-85, -85); g.lineTo(85, 85); g.stroke(); label(g, "KG", 0, 0, 96, "#d62b2b"); g.restore(); }
    return;
  }
  if (mode === "shadow") {
    // sun top-left, tank outline, long shadow on the ground
    g.fillStyle = "#f6c945"; g.strokeStyle = INK; g.lineWidth = 8; g.beginPath(); g.arc(170, 360, 80, 0, 7); g.fill(); g.stroke();
    for (let i = 0; i < 10; i++) { const a = i * 0.628; g.beginPath(); g.moveTo(170 + Math.cos(a) * 105, 360 + Math.sin(a) * 105); g.lineTo(170 + Math.cos(a) * 140, 360 + Math.sin(a) * 140); g.stroke(); }
    g.strokeStyle = INK; g.lineWidth = 10; g.beginPath(); g.moveTo(30, 1160); g.lineTo(1050, 1160); g.stroke();
    const a = eout(seg(u, 0.0, 0.35)), b = eout(seg(u, 0.35, 0.4));
    if (b > 0) { g.save(); g.globalAlpha = 0.75; g.translate(560, 1160); g.transform(1, 0, -0.9, 0.35, 0, 0); g.translate(-560, -1160); tankSide(g, 560, 1160 - 70, 1.35, "#2b2b33"); g.restore(); }
    tankSide(g, 470, 1090, 1.35, a > 0 ? "rgba(93,97,64," + a + ")" : "rgba(0,0,0,0)");
    if (a > 0) label(g, "SHAPE", 470, 800, 96 * (0.7 + 0.3 * a), "#2a7fd6");
    if (b > 0) label(g, "SHADOW", 640, 1400, 96 * (0.7 + 0.3 * b), "#d62b2b");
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
  TA.userData.t.userData.set(1); TA.userData.t.rotation.set(0, Math.PI / 2, 0); TS.userData.t.userData.set(1);
  LORRY.userData.horns.forEach((h) => h.scale.setScalar(1));
  DECOY_POS.forEach(([x, z, ry], k) => { const w = DECOYS[k]; w.visible = true; w.position.set(x, 0, z); w.rotation.set(0, ry, 0); w.userData.t.userData.set(1); });
  for (const A of ARMY) A.root.visible = false; for (const G of GERS) G.root.visible = false;
  GUNS.forEach((g) => { g.rotation.y = 0; g.userData.aim(0.05); });
  for (const p of PUFFS) p.visible = false; puffN = 0; for (const f of FLASHES) f.visible = false; flashN = 0; for (const r of RINGS) r.visible = false; ringN = 0; for (const c of CLODS) c.visible = false; clodN = 0; GLOWS.forEach((s) => (s.visible = false));
  light(sh.lp);
  for (const a of SETS[sh.set].userData.anim || []) a.userData.update(t);
  stars.userData.update && stars.userData.update(t);
  sh.fn(lt0, d);
  const u = clamp(lt0 / d, 0, 1);
  scene.updateMatrixWorld(true);
  const cm = sh.cam(u);
  camera.fov = sh.fov; camera.position.copy(cm.pos);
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
  SETS.field = buildField(); SETS.river = buildRiver(); SETS.diag = buildDiag();
  await document.fonts.ready;
  ready = true;
  renderAt(window.__hfThreeTime || 0);
  window.__sceneReady && window.__sceneReady();
})();
window.EPDBG = { hero, sarge, camera, scene, TA, SH };
window.sheet = (ts, w = 260, cams) => { const h = Math.round(w * 16 / 9); let c = document.getElementById("dbg"); if (c) c.remove(); c = document.createElement("canvas"); c.id = "dbg"; c.style.cssText = "position:fixed;left:0;top:0;z-index:99;background:#222"; document.body.appendChild(c); const cols = Math.floor(1080 / w); c.width = w * cols; c.height = h * Math.ceil(ts.length / cols); c.style.width = c.width + "px"; c.style.height = c.height + "px"; const g = c.getContext("2d"); ts.forEach((t, i) => { window.DBGCAM = cams ? cams[i] : null; renderAt(t); const src = diag.style.opacity == 1 ? diag : canvas; const x = (i % cols) * w, y = Math.floor(i / cols) * h; g.drawImage(src, 0, 0, 1080, 1920, x, y, w, h); if (vfEl.style.opacity == 1) { g.strokeStyle = "#fff"; g.lineWidth = 3; g.strokeRect(x + 20, y + 40, w - 40, h - 80); } g.fillStyle = "#ff0"; g.font = "bold 15px sans-serif"; g.fillText(t.toFixed(2) + " " + capEl.textContent, x + 3, y + 16); }); window.DBGCAM = null; return "ok"; };
