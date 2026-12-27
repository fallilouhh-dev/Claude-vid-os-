// THE WOMEN OF WEINSBERG (1140) — the king said "whatever they can carry". So they carried their husbands.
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
const wife = makeToon({ kit: "woman", hat: "kerchief", body: "#b8483a", hair: "#7a4a22", seed: 1 });
const hub = makeToon({ kit: "peasant", hat: "felt", beard: "#6a4a2a", wide: 0.92, seed: 3, scale: 0.86 });
const neigh = makeToon({ kit: "woman", hat: "kerchief", body: "#3f6aa8", kerchief: "#e8d28a", hair: "#2a1c14", wide: 1.1, seed: 2 });
const nhub = makeToon({ kit: "peasant", hat: "felt", feltColor: "#5a5a5a", beard: "#2a1c14", body: "#6a7a5a", wide: 0.82, seed: 8, scale: 0.86 });
const wrong = makeToon({ kit: "peasant", body: "#9a8a6a", hairTop: "#3a2a1a", stache: true, wide: 1.32, seed: 4, scale: 0.9 });
const king = makeToon({ kit: "royal", hat: "crown", beard: "#d8d2c0", wide: 1.18, seed: 7 });
const cmd1 = makeToon({ kit: "mail", hat: "kettle", tabard: "#8a1f2a", stache: true, wide: 1.1, seed: 5 });
const cmd2 = makeToon({ kit: "mail", hat: "nasal", tabard: "#2f4a8a", seed: 6 });
const CH = [wife, hub, neigh, nhub, wrong, king, cmd1, cmd2];
for (const c of CH) { scene.add(c.root); ink.tagParts(c.root); c.root.visible = false; }
const FEM = new Set([wife, neigh]);
// clone protos for crowds
const solProto = [0, 1, 2].map((i) => makeToon({ kit: "mail", hat: i === 1 ? "nasal" : "kettle", tabard: ["#8a1f2a", "#2f4a8a", "#8a1f2a"][i], stache: i === 2, seed: 20 + i }));
const womProto = [0, 1, 2].map((i) => makeToon({ kit: "woman", hat: "kerchief", body: ["#4f8a4a", "#c07a2a", "#7a4a8a"][i], kerchief: ["#efe6d2", "#d8e2ef", "#efe6d2"][i], hair: ["#3a2414", "#c9a24a", "#7a3a1a"][i], seed: 30 + i }));
const manProto = [0, 1, 2].map((i) => makeToon({ kit: "peasant", hat: i === 2 ? undefined : "felt", hairTop: i === 2 ? "#5a3a1a" : undefined, beard: ["#4a3020", undefined, "#8a6a3a"][i], body: ["#7a6a4a", "#5a6a7a", "#8a5a3a"][i], stache: i === 1, wide: [0.95, 1.05, 0.9][i], seed: 40 + i, scale: 0.86 }));
for (const p of womProto) p.setFace({ eyes: "round", mouth: "grit", lashes: true, brows: "flat" });
for (const p of manProto) p.setFace({ eyes: "round", mouth: "smile" });
for (const p of solProto) p.setFace({ eyes: "wide", mouth: "o" });
// ---------------- props ----------------
const POT = WL.cookPot(); scene.add(POT); ink.tagParts(POT);
const CHEST = WL.jewelChest(); scene.add(CHEST); ink.tagParts(CHEST);
const SWORD = (() => { const g = new THREE.Group(); const bl = M(new RoundedBoxGeometry(0.09, 1.1, 0.02, 2, 0.01), mat("#d8dde2", { metalness: 0.8, roughness: 0.25 })); bl.position.y = 0.65; g.add(bl); const gd = M(new RoundedBoxGeometry(0.42, 0.06, 0.06, 2, 0.02), mat("#e2b83c", { metalness: 0.8, roughness: 0.3 })); gd.position.y = 0.1; g.add(gd); const hd = M(new THREE.CylinderGeometry(0.03, 0.03, 0.22, 8), mat("#5a3a22")); g.add(hd); const pm = M(new THREE.SphereGeometry(0.05, 10, 8), mat("#e2b83c", { metalness: 0.8 })); pm.position.y = -0.12; g.add(pm); g.userData.prop = true; return g; })();
scene.add(SWORD); ink.tagParts(SWORD);
const ACT = [POT, CHEST, SWORD];
// stones knocked off the wall
const STONES = Array.from({ length: 24 }, (_, i) => { const m = M(new THREE.DodecahedronGeometry(0.22 + (i % 3) * 0.1, 0), mat(i % 2 ? "#b4a993" : "#9d958a")); m.visible = false; scene.add(m); return m; });
let stoneN = 0;
function stonesFly(p, a, dir = V(0, 0, 1), seed = 1) { const r = rng(seed); for (let i = 0; i < 12 && stoneN < STONES.length; i++) { const s = STONES[stoneN++]; const tt = Math.max(0, a - r() * 0.2), vx = (r() - 0.5) * 3 + dir.x * 3, vz = (r() - 0.5) * 3 + dir.z * 3, vy = 1 + r() * 3; s.visible = tt > 0; s.position.set(p.x + vx * tt + (r() - 0.5), p.y + (r() - 0.5) * 1.5 + vy * tt - 4.9 * tt * tt, p.z + vz * tt); s.rotation.set(tt * 5 + i, tt * 4, 0); } }
// ---------------- the town set ----------------
const SETS = {};
const HT = 7, RW = 11;
const hT = (x, z) => { const r = Math.hypot(x, z); const s = clamp((r - 13.5) / 30, 0, 1); const sm = 1 - s * s * (3 - 2 * s); return HT * sm + WL.fbm(x * 0.04 + 3, z * 0.04, 3) * 1.4 * clamp((r - 15) / 15, 0, 1); };
const roadX = (z) => (z < 12 ? 0 : 2.4 * Math.sin((z - 12) * 0.075));
const GY = (x, z) => (Math.hypot(x, z) < 13.4 ? HT : hT(x, z));
const roadPt = (z) => V(roadX(z), GY(roadX(z), z), z);
const roadRy = (z) => Math.atan2(roadX(z + 0.5) - roadX(z - 0.5), 1);
const SOLS = [], PAIRS = [], TENTS = [];
const KING_T = { x: 7.2, z: 27.6, ry: -2.2 };
function tagProps(g) { g.traverse((o) => { if (o.userData.prop) ink.tagParts(o); }); }
function buildTown() {
  const g = new THREE.Group();
  g.add(WL.terrainM(420, 210, (x, z) => (Math.hypot(x, z) < 13.4 ? HT : hT(x, z)), WL.grassMaterial(), (c, x, y, z) => {
    const n = WL.fbm(x * 0.06, z * 0.06, 2); c.setRGB(0.92 + n * 0.12, 0.95 + n * 0.08, 0.88 + n * 0.05);
    const dr = Math.abs(x - roadX(z)); if (z > 9 && dr < 1.7) c.set("#c9a777").offsetHSL(0, 0, n * 0.05);
    if (Math.hypot(x, z) < 12.5) c.set("#b49a76").offsetHSL(0, 0, n * 0.05);
  }));
  const cas = WL.castle({ RW }); cas.position.y = HT; g.add(cas); g.userData.castle = cas;
  const ru = WL.castle({ RW, ruin: true }); ru.position.y = HT; ru.visible = false; g.add(ru); g.userData.ruin = ru;
  const r = rng(91), tl = [];
  for (let i = 0; i < 300; i++) { const x = (r() - 0.5) * 260, z = (r() - 0.5) * 260; const d = Math.hypot(x, z); if (d < 17) continue; if (Math.abs(x - roadX(z)) < 7 && z > 0 && z < 70) continue; if (z > 20 && z < 75 && Math.abs(x) < 34) continue; tl.push({ x, z, s: 0.8 + r() * 0.6 }); }
  g.add(WL.leafTrees(tl, hT, 6, 61, 7));
  g.add(WL.tufts(2600, { x0: -30, x1: 30, z0: 10, z1: 50 }, hT, 9, (x, z) => Math.abs(x - roadX(z)) < 1.9 || Math.hypot(x, z) < 13.5));
  // the king's camp: striped pavilions + banners
  const camp = new THREE.Group(); g.add(camp); g.userData.camp = camp; g.userData.anim = [];
  const tp = [[-12, 36, "#b5222a"], [-20, 44, "#2f4a8a"], [-9, 50, "#2f6a3a"], [15, 44, "#2f4a8a"], [22, 36, "#b5222a"], [-25, 30, "#c07a2a"], [26, 52, "#2f6a3a"], [-16, 60, "#b5222a"], [12, 60, "#c07a2a"]];
  for (const [x, z, col] of tp) { const pv = WL.pavilion(col, "#f1e6cf", 2.2 + r() * 0.6); pv.position.set(x, hT(x, z), z); pv.rotation.y = r() * 6; camp.add(pv); g.userData.anim.push(pv.userData.flag); TENTS.push(pv); }
  const kp = WL.pavilion("#6a2a6a", "#e2b83c", 3.4); kp.position.set(10, hT(10, 30), 30); kp.rotation.y = -1.2; camp.add(kp); g.userData.anim.push(kp.userData.flag);
  const th = WL.throne(); th.position.set(KING_T.x, hT(KING_T.x, KING_T.z), KING_T.z); th.rotation.y = KING_T.ry; camp.add(th);
  for (const [x, z, c] of [[5, 24, "#6a2a6a"], [-5, 22, "#b5222a"], [6.2, 31, "#e2b83c"], [-4.5, 30, "#2f4a8a"]]) { const b = WL.banner(c); b.position.set(x, hT(x, z), z); camp.add(b); g.userData.anim.push(b); }
  for (const f of cas.userData.flags || []) g.userData.anim.push(f);
  // soldiers lining the road (spears), clones
  const spearGeo = new THREE.CylinderGeometry(0.035, 0.035, 2.9, 6), spearM = new THREE.MeshStandardMaterial({ map: woodTex("#7a5a32", 17), roughness: 0.8 }), tipM = mat("#c9ced3", { metalness: 0.8, roughness: 0.3 });
  for (let i = 0; i < 22; i++) { const c = solProto[i % 3].root.clone(true); const sp = new THREE.Group(); const sh = M(spearGeo, spearM); sh.position.y = 1.45; sp.add(sh); const tip = M(new THREE.ConeGeometry(0.07, 0.3, 4), tipM); tip.position.y = 3.0; sp.add(tip); sp.position.set(0.62, 0, 0.12); c.add(sp); const aR = c.getObjectByName("armR"); aR.rotation.set(-0.15, 0, 0.55); c.getObjectByName("armR_el").rotation.set(-0.9, 0, 0); camp.add(c); SOLS.push({ root: c, i }); }
  // procession pairs (woman + husband clones)
  for (let i = 0; i < 9; i++) { const w = womProto[i % 3].root.clone(true), m = manProto[(i + 1) % 3].root.clone(true); g.add(w); g.add(m); PAIRS.push({ w, m, i }); }
  for (const p of [...solProto, ...womProto, ...manProto]) p.root.visible = false;
  tagProps(g); for (const s of SOLS) ink.tagParts(s.root); for (const p of PAIRS) { ink.tagParts(p.w); ink.tagParts(p.m); }
  scene.add(g); return g;
}
// soldiers stand in two ranks along the road, facing it
function lineRoad(t, o = {}) { const look = o.look ?? 0; SOLS.forEach((S0, i) => { const sdx = i % 2 ? 1 : -1, k = Math.floor(i / 2), z = 17 + k * 1.9; const x = roadX(z) + sdx * (3.0 + (k % 2) * 0.25); const r = S0.root; r.visible = true; r.position.set(x, GY(x, z), z); r.rotation.y = sdx > 0 ? -Math.PI / 2 : Math.PI / 2; const hd = r.getObjectByName("headG"); if (hd) hd.rotation.set(0, sdx * look * 0.8, 0); }); }
// ---------------- carrying ----------------
const PARTS = (root) => root.userData._p || (root.userData._p = { rig: root.getObjectByName("rig"), head: root.getObjectByName("headG"), L: root.getObjectByName("legL"), R: root.getObjectByName("legR"), Lk: root.getObjectByName("legL_kn"), Rk: root.getObjectByName("legR_kn"), aL: root.getObjectByName("armL"), aR: root.getObjectByName("armR"), eL: root.getObjectByName("armL_el"), eR: root.getObjectByName("armR_el") });
const LEGH = 0.95;
function bend(root, lean) { const p = PARTS(root); p.rig.rotation.x += lean; p.rig.position.z += -LEGH * Math.sin(lean); p.rig.position.y += LEGH * (1 - Math.cos(lean)); p.L.rotation.x -= lean; p.R.rotation.x -= lean; if (p.head) p.head.rotation.x -= lean * 0.75; }
// woman root `wr` carries man root `mr` piggyback; lean = bend forward; bob = bounce
function carry(wr, mr, lean = 0.35, o = {}) {
  bend(wr, lean); const wp = PARTS(wr);
  wp.aL.rotation.set(0.75, 0, -0.42); wp.aR.rotation.set(0.75, 0, 0.42); wp.eL.rotation.set(0.45, 0, 0); wp.eR.rotation.set(0.45, 0, 0);
  wr.updateMatrixWorld(true);
  const s = mr.scale.x, hop = o.hop || 0;
  mr.visible = true; mr.position.copy(wp.rig.localToWorld(V(0, 1.55 - LEGH * s + hop, -(o.back || 0.72)))); mr.quaternion.copy(wp.rig.getWorldQuaternion(new THREE.Quaternion()));
  const mp = PARTS(mr); mp.rig.position.set(0, 0, 0); mp.rig.rotation.set(-0.12, 0, 0);
  for (const [L, K, sx] of [[mp.L, mp.Lk, -1], [mp.R, mp.Rk, 1]]) { L.rotation.set(-1.45, 0, sx * 0.62 + (o.kick ? Math.sin(o.kick + sx) * 0.2 : 0)); K.rotation.set(1.3 + (o.kick ? Math.sin(o.kick * 1.3 + sx) * 0.3 : 0), 0, 0); }
  if (!o.freeArms) { mp.aL.rotation.set(-2.05, 0, 0.42); mp.aR.rotation.set(-2.05, 0, -0.42); mp.eL.rotation.set(-0.85, 0, 0); mp.eR.rotation.set(-0.85, 0, 0); }
  if (mp.head) mp.head.rotation.set(0.12, o.headY || 0, 0);
  mr.updateMatrixWorld(true);
}
// ---------------- light presets ----------------
function light(preset) {
  scene.fog.color.set("#d7e5f0"); scene.fog.near = 90; scene.fog.far = 360;
  hemi.color.set("#e4efff"); hemi.groundColor.set("#8a9a6a"); hemi.intensity = 1.15; sun.color.set("#fff0dc"); sun.intensity = 2.5;
  renderer.toneMappingExposure = 0.95; nightG.visible = false; clouds.userData.tint("#ffffff", 1); hills.userData.tint("#ffffff"); hills.visible = true;
  WL.setSky(dome, preset === "today" ? "day" : preset, V(0.5, 0.35, -1));
  if (preset === "dawn") { scene.fog.color.set("#f4d9c2"); sun.color.set("#ffc48a"); sun.intensity = 2.6; hemi.color.set("#ffe2c8"); clouds.userData.tint("#ffd9c0", 1); hills.userData.tint("#f0c8b4"); }
  if (preset === "today") { sun.color.set("#ffffff"); hemi.color.set("#dfefff"); }
}
function sunAt(target, dir, R = 12) { sun.position.copy(target).addScaledVector(dir.clone().normalize(), 60); sun.target.position.copy(target); sun.target.updateMatrixWorld(); const c = sun.shadow.camera; if (c.right !== R) { c.left = -R; c.right = R; c.top = R; c.bottom = -R; c.updateProjectionMatrix(); } }
// ---------------- shot helpers ----------------
const SH = [];
function S(t, set, lp, fov, cam, fn, o = {}) { SH.push({ t, set, lp, fov, cam, fn, o }); }
const C = (p0, l0, p1, l1, e = eio) => (u) => ({ pos: p0.clone().lerp(p1 || p0, e(u)), look: l0.clone().lerp(l1 || l0, e(u)) });
const T = (w, x) => { const nm = (q) => q.replace(/[^a-z0-9']/gi, "").toLowerCase(); let best = null; for (const o of W) if (nm(o.w) === w && (best === null || Math.abs(o.s - (x ?? 0)) < Math.abs(best - (x ?? 0)))) { best = o.s; if (x === undefined) break; } if (best === null) throw new Error("cue " + w); return best; };
function put(ch, x, y, z, ry = 0) { ch.root.visible = true; ch.root.position.set(x, y, z); ch.root.rotation.set(0, ry, 0); ch.root.updateMatrixWorld(true); }
const putR = (ch, z, dx = 0, ry) => { const x = roadX(z) + dx; put(ch, x, GY(x, z), z, ry ?? roadRy(z)); };
function sit(ch, h = 0.45) { ch.rig.position.y = -h; ch.legs.forEach((l) => { l.rotation.x = -1.45; l.userData.kn.rotation.x = 1.4; }); }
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
const headPts = (ch, below = 0.9, s = 1) => { const h = ch.headWorld(); return [h.clone().add(V(0, 0.75 * s, 0)), h.clone().add(V(0, -below, 0)), h.clone().add(V(0.55 * s, 0, 0)), h.clone().add(V(-0.55 * s, 0, 0))]; };
const rootPts = (ch, h = 2.5) => { const p = ch.root.position; return [p.clone(), p.clone().add(V(0, h, 0)), p.clone().add(V(0.5, h * 0.5, 0)), p.clone().add(V(-0.5, h * 0.5, 0))]; };
const pairPts = (w, m) => [...rootPts(w, 2.4), m.headWorld().add(V(0, 0.6, 0))];
const GATE_IN = V(0, HT, 9.2), GATE_OUT = V(0, HT, 13.2);
const CAS = () => SETS.town.userData.castle;
// main couple walking out of the gate along the road: z from z0 at speed v
function couple(t, z0, v = 1.05, o = {}) { const z = z0 + t * v; putR(wife, z, o.dx || 0); gait(wife.root, t * v, { amp: 0.32, arms: 0, lean: 0 }); put(hub, 0, 0, 0); carry(wife.root, hub.root, o.lean ?? 0.32, { hop: Math.abs(Math.sin(t * v / 1.55 * Math.PI * 2)) * 0.04, kick: o.kick ? t * 8 : 0, headY: o.headY }); return z; }
// ================= SHOTS =================
const KP = () => V(KING_T.x, GY(KING_T.x, KING_T.z), KING_T.z);
function kingOnThrone(t, o = {}) { const p = KP(); put(king, p.x + Math.sin(KING_T.ry) * 0.12, p.y + 0.12, p.z + Math.cos(KING_T.ry) * 0.12, KING_T.ry); sit(king, 0.3); return p; }
const fwdOf = (ry, y = 0.08, s = 0) => V(Math.sin(ry) + Math.cos(ry) * s, y, Math.cos(ry) - Math.sin(ry) * s);
const wf = (o = {}) => ({ lashes: true, ...o });
function pairs(t, z0, sp = 2.4, v = 1.0, o = {}) { PAIRS.forEach((P0, i) => { const z = z0 - i * sp + t * v; const show = z > (o.zmin ?? 6.5) && z < (o.zmax ?? 60); P0.w.visible = show; P0.m.visible = show; if (!show) return; const dx = (i % 2 ? 0.35 : -0.35); const x = roadX(z) + dx; P0.w.position.set(x, GY(x, z), z); P0.w.rotation.set(0, roadRy(z), 0); gait(P0.w, t * v + i * 0.6, { amp: 0.3, arms: 0, lean: 0 }); P0.m.scale.setScalar(0.86); carry(P0.w, P0.m, (o.lean ?? 0.34) + Math.sin(t * 6 + i) * (o.wob ?? 0.02), { hop: Math.abs(Math.sin((t * v + i * 0.6) / 1.55 * Math.PI * 2)) * 0.04, kick: o.kick ? t * 7 + i : 0 }); }); }
// 1 0.00 "She walked out of the castle gate" — she strides out through the arch, husband on her back
S(0, "town", "day", 34, FIT(() => [...pairPts(wife, hub), V(-1.6, HT, 12.3), V(1.6, HT + 3.8, 12.3)], V(0.28, 0.12, 1), 34, { push: 0.06 }), (t, d) => {
  CAS().userData.openGate(1); couple(t, 10.3, 1.05); wife.setFace(wf({ eyes: "squint", mouth: "grit", brows: "flat" })); hub.setFace({ eyes: "round", mouth: "smile" });
}, { sunDir: V(0.6, 0.8, 1) });
// 2 1.26 "with her husband" — close: her face, strained but determined
S(T("with", 1.26), "town", "day", 28, FIT(() => [...headPts(wife, 0.7), ...headPts(hub, 0.2)], V(0.45, 0.05, 1), 28, { push: 0.05 }), (t, d) => {
  CAS().userData.openGate(1); couple(t + 1.3, 10.3, 1.05); wife.setFace(wf({ eyes: "squint", mouth: "grit", brows: "angry", blush: true })); hub.setFace({ eyes: "round", mouth: "smile" });
}, { sunDir: V(0.6, 0.8, 1) });
// 3 1.88 "slung over her back" — his sheepish face over her shoulder, little wave
S(T("slung"), "town", "day", 28, FIT(() => [...headPts(hub, 0.6), wife.headWorld()], V(-0.5, 0.1, 1), 28, { push: 0.05 }), (t, d) => {
  CAS().userData.openGate(1); couple(t + 2, 10.3, 1.05); hub.setFace({ eyes: "happy", mouth: "grin", brows: "up" }); wife.setFace(wf({ eyes: "squint", mouth: "grit" }));
  const sd = side(hub); ik(hub, 1, hub.headWorld().add(sd.clone().multiplyScalar(0.75)).add(V(0, 0.35 + Math.sin(t * 14) * 0.12, 0)), V(0, -1, 0));
}, { sunDir: V(0.6, 0.8, 1) });
// 4 2.98 "and the whole enemy army" — high wide from the gatehouse: ranks lining the road down the hill
S(T("and", 2.98), "town", "day", 40, C(V(-4, HT + 8, 9.5), V(1, hT(1, 24) + 0.5, 24), V(-3.4, HT + 7.4, 10.5), V(1, hT(1, 25), 25)), (t, d) => {
  CAS().userData.openGate(1); couple(t, 14.3, 1.05); lineRoad(t);
}, { sunDir: V(0.5, 0.9, 0.7), R: 22 });
// 5 4.12 "just stood there and watched" — down the rank: helmeted heads turn in unison, jaws hanging
S(T("just", 4.12), "town", "day", 32, (u) => { const z = 18 + u * 1.5; return { pos: V(roadX(z) + 1.0, GY(0, z) + 2.0, z - 2.2), look: V(roadX(z + 3) + 3.0, GY(3, z + 3) + 1.9, z + 3.5) }; }, (t, d) => {
  lineRoad(t, { look: lerp(-0.6, 0.7, eio(seg(t, 0.15, 0.8))) }); couple(t, 15.6, 1.05);
}, { sunDir: V(0.4, 0.9, -0.6) });
// ----- inside the gate: the neighbour -----
const IN_Z = 3.5;
function insideCouple(t, z = IN_Z, o = {}) { put(wife, 0.3, HT, z, o.ry ?? 0); gait(wife.root, o.walk ? t * 0.8 : 0, { amp: o.walk ? 0.3 : 0, arms: 0, lean: 0 }); put(hub, 0, 0, 0); carry(wife.root, hub.root, o.lean ?? 0.32, { hop: o.hop || 0, freeArms: o.freeArms, headY: o.headY }); }
// 6 5.38 "Her neighbour grabs her arm" — the neighbour bustles in and grabs her by the elbow
S(T("her", 5.38), "town", "day", 34, FIT(() => [...rootPts(wife, 2.8), ...rootPts(neigh, 2.4), hub.headWorld().add(V(0, 0.6, 0))], V(0.35, 0.12, 1), 34, { push: 0.05 }), (t, d) => {
  CAS().userData.openGate(1); insideCouple(t, IN_Z, { walk: true, ry: 0 });
  const k = eout(seg(t, 0, 0.45)), nx = lerp(-3.6, -1.15, k), nz = IN_Z + 0.2 + t * 0.4; put(neigh, nx, HT, nz, Math.PI / 2 - 0.1); gait(neigh.root, k * 2.6, { amp: 0.4 * (1 - k * 0.6) });
  const el = wife.arms[0].userData.el; el.updateMatrixWorld(true); ik(neigh, 1, el.getWorldPosition(V(0, 0, 0)), V(0, -1, 0));
  neigh.setFace(wf({ eyes: "wide", brows: "up", mouth: "o" })); wife.setFace(wf({ eyes: "round", mouth: "grit" })); hub.setFace({ eyes: "round", mouth: "smile" });
}, { sunDir: V(0.5, 0.9, -0.6) });
// 7 6.80 "what are you doing?" — neighbour close, shrieking
S(T("what", 6.80), "town", "day", 28, FIT(() => headPts(neigh, 1.0), V(0.3, 0.12, 1), 28, { push: 0.06 }), (t, d) => {
  CAS().userData.openGate(1); insideCouple(t, IN_Z + 0.8, { ry: 0 }); put(neigh, -1.15, HT, IN_Z + 0.9, 0.75);
  const sd = side(neigh); ik(neigh, 0, local(neigh, -0.6, 2.2 + Math.sin(t * 12) * 0.1, 0.4), sd.clone().negate()); ik(neigh, 1, local(neigh, 0.65, 2.3 + Math.cos(t * 12) * 0.1, 0.4), sd);
  neigh.setFace(wf({ eyes: "wide", brows: "angry", mouth: "shout" })); neigh.headG.rotation.z = Math.sin(t * 9) * 0.06;
}, { sunDir: V(0.6, 0.9, 0.2) });
// 8 7.85 "The king said women could leave" — the king on his throne, decreeing with a grand gesture
S(T("the", 7.85), "town", "day", 32, FIT(() => { const p = KP(); return [p.clone().add(V(0, -0.1, 0)), p.clone().add(V(0, 3.2, 0)), p.clone().add(V(1.1, 1.4, 0)), p.clone().add(V(-1.1, 1.4, 0))]; }, fwdOf(KING_T.ry, 0.15, 0.35), 32, { push: 0.05 }), (t, d) => {
  kingOnThrone(t); const sd = side(king); const a = eout(seg(t, 0, 0.4)); ik(king, 1, local(king, lerp(0.5, 0.75, a), lerp(1.2, 2.4, a), lerp(0.3, 0.9, a)), sd); ik(king, 0, local(king, -0.45, 1.05, 0.35), sd.clone().negate());
  king.setFace({ eyes: "smug", mouth: "smile", brows: "raise" });
}, { sunDir: V(-0.3, 0.9, 0.6) });
// 9 8.92 "with whatever they can carry" — neighbour proudly hoists her own haul: jewel chest + cooking pot
S(T("with", 8.92), "town", "day", 32, FIT(() => [...rootPts(neigh, 3.0), POT.position.clone(), CHEST.position.clone()], V(0.85, 0.12, 0.6), 32, { push: 0.05, m: 1.25 }), (t, d) => {
  CAS().userData.openGate(1); put(neigh, -1.15, HT, IN_Z + 0.9, Math.PI / 2 - 0.4);
  const sd = side(neigh), up = eout(seg(t, 0, 0.35)); const hl = local(neigh, -0.62, lerp(1.4, 2.35, up), 0.45), hr = local(neigh, 0.62, lerp(1.4, 2.35, up), 0.45);
  ik(neigh, 0, hl, sd.clone().negate()); ik(neigh, 1, hr, sd);
  POT.visible = true; POT.position.copy(hl).add(V(0, -0.15, 0)); POT.rotation.set(0, 0, 0.1); CHEST.visible = true; CHEST.position.copy(hr).add(V(0, -0.1, 0.05)); CHEST.rotation.set(0, neigh.root.rotation.y, 0); CHEST.userData.lid.rotation.x = -1.1;
  neigh.setFace(wf({ eyes: "smug", mouth: "smile", brows: "raise" }));
}, { sunDir: V(0.6, 0.9, 0.4) });
// 10 10.31 "Not a whole grown man!" — she jabs a finger at the husband, who shrugs
S(T("not"), "town", "day", 34, FIT(() => [...rootPts(neigh, 2.6), ...rootPts(wife, 2.6), hub.headWorld().add(V(0, 0.6, 0))], V(0.15, 0.15, 1), 34, { push: 0.04 }), (t, d) => {
  CAS().userData.openGate(1); insideCouple(t, IN_Z + 0.8, { ry: -0.5, freeArms: true }); put(neigh, -1.15, HT, IN_Z + 0.9, Math.PI / 2 - 0.1);
  const sd = side(neigh); ik(neigh, 1, hub.headWorld().lerp(local(neigh, 0.5, 2.1, 0.4), 0.45), sd); handsOnHips(neigh); ik(neigh, 1, hub.headWorld().lerp(local(neigh, 0.5, 2.1, 0.4), 0.45), sd);
  const hs = side(hub), sh = eout(seg(t, 0.25, 0.3)); ik(hub, 0, hub.headWorld().add(hs.clone().multiplyScalar(-0.85)).add(V(0, lerp(-0.6, 0.0, sh), 0.2)), V(0, -1, 0)); ik(hub, 1, hub.headWorld().add(hs.clone().multiplyScalar(0.85)).add(V(0, lerp(-0.6, 0.0, sh), 0.2)), V(0, -1, 0));
  neigh.setFace(wf({ eyes: "angry", brows: "angry", mouth: "shout" })); hub.setFace({ eyes: "round", mouth: "grin", brows: "up" }); wife.setFace(wf({ eyes: "tired", mouth: "flat" }));
}, { sunDir: V(0.6, 0.9, 0.5) });
// 11 11.60 "But she just hitches him up higher" — a big bounce: he pops up and lands
S(T("but", 11.60), "town", "day", 32, FIT(() => [...rootPts(wife, 3.2), hub.headWorld().add(V(0, 0.9, 0))], V(0.3, 0.1, 1), 32, { push: 0.04 }), (t, d) => {
  CAS().userData.openGate(1); const b = Math.max(0, Math.sin(seg(t, 0.15, 0.55) * Math.PI)); insideCouple(t, IN_Z + 0.8, { ry: -0.3, hop: b * 0.45, lean: 0.32 - b * 0.12 });
  wife.rig.position.y -= (1 - b) * 0.08 * Math.sin(seg(t, 0, 0.15) * Math.PI); hub.setFace({ eyes: b > 0.2 ? "wide" : "round", mouth: b > 0.2 ? "o" : "smile" }); wife.setFace(wf({ eyes: "squint", mouth: "grit", brows: "flat" }));
}, { sunDir: V(0.6, 0.9, 0.5) });
// 12 12.95 "and says, well," — her smug close-up
S(T("and", 12.95), "town", "day", 26, FIT(() => headPts(wife, 0.9), V(-0.2, 0.06, 1), 26, { push: 0.05 }), (t, d) => {
  CAS().userData.openGate(1); insideCouple(t, IN_Z + 0.8, { ry: -0.15 }); wife.setFace(wf({ eyes: "smug", mouth: "smirk", brows: "raise" })); hub.setFace({ eyes: "round", mouth: "smile" });
}, { sunDir: V(0.6, 0.9, 0.8) });
// 13 13.97 "I can carry him." — he gives a thumbs-up over her shoulder
S(T("i", 13.97), "town", "day", 28, FIT(() => [...headPts(hub, 0.5), ...headPts(wife, 0.4)], V(0.4, 0.1, 1), 28, { push: 0.05 }), (t, d) => {
  CAS().userData.openGate(1); insideCouple(t, IN_Z + 0.8, { ry: -0.15 }); const hs = side(hub); ik(hub, 1, hub.headWorld().add(hs.clone().multiplyScalar(0.7)).add(V(0, 0.2 + eout(seg(t, 0, 0.3)) * 0.3, 0.3)), V(0, -1, 0));
  hub.setFace({ eyes: "happy", mouth: "grin" }); wife.setFace(wf({ eyes: "smug", mouth: "smile" }));
}, { sunDir: V(0.6, 0.9, 0.8) });
// ----- the siege (flashback) -----
// 14 14.74 "You see, the king's army" — aerial: the castle on its hill, the king's camp spread below
S(T("you", 14.74), "town", "dawn", 38, C(V(46, 34, 82), V(0, 8, 10), V(36, 30, 78), V(0, 8, 12)), (t, d) => { CAS().userData.openGate(0); lineRoad(t); }, { sunDir: V(-0.6, 0.5, 0.8), R: 60 });
// 15 16.03 "had the town surrounded" — map
S(T("had"), "town", "day", 30, C(V(0, 5, 5), V(0, 5, 0)), () => {}, { diagram: "siege" });
// 16 17.32 "The walls were about to fall" — a wall section takes a hit: dust and blocks tumble
const WA = -0.8, WP = V(Math.sin(WA) * RW, HT + 4.4, Math.cos(WA) * RW);
S(T("the", 17.32), "town", "dawn", 36, C(V(Math.sin(WA) * (RW + 15), HT + 1.5, Math.cos(WA) * (RW + 15)), WP.clone().add(V(0, -1.2, 0)), V(Math.sin(WA) * (RW + 13), HT + 1.8, Math.cos(WA) * (RW + 13)), WP.clone().add(V(0, -1, 0))), (t, d) => {
  CAS().userData.openGate(0); for (const [a0, sd] of [[0.15, 1], [0.75, 2]]) { const a = t - a0; if (a > 0) { boom(WP.clone().add(V(0, -0.5, 0)), a, 0.7, sd); stonesFly(WP, a, V(Math.sin(WA), 0, Math.cos(WA)), sd); } }
}, { sunDir: V(-0.6, 0.5, 0.8), shake: () => T("the", 17.32) + 0.15, R: 18 });
// 17 18.71 "and every man inside" — inside: the town's men huddle and tremble
S(T("and", 18.71), "town", "dawn", 34, FIT(() => PAIRS.slice(0, 5).flatMap((P0) => [P0.m.position.clone(), P0.m.position.clone().add(V(0, 2.1, 0))]), V(0.3, 0.2, 1), 34, { push: 0.05 }), (t, d) => {
  CAS().userData.openGate(0); for (const p of manProto) p.setFace({ eyes: "wide", mouth: "grit", brows: "sad" });
  PAIRS.forEach((P0, i) => { P0.w.visible = false; const show = i < 5; P0.m.visible = show; if (!show) return; const a = i * 1.3; P0.m.scale.setScalar(0.86); P0.m.position.set(-2.5 + Math.cos(a) * (0.6 + i * 0.15), HT, 1.5 + Math.sin(a) * 0.7); P0.m.rotation.set(0, 0.2 + (i - 2) * 0.25, 0); const pp = PARTS(P0.m); pp.rig.position.set(Math.sin(t * 40 + i) * 0.02, 0, 0); pp.rig.rotation.set(0.1, 0, Math.sin(t * 33 + i) * 0.03); pp.aL.rotation.set(-0.6, 0, 0.5); pp.aR.rotation.set(-0.6, 0, -0.5); pp.eL.rotation.set(-1.6, 0, 0); pp.eR.rotation.set(-1.6, 0, 0); });
}, { sunDir: V(-0.5, 0.6, 0.9) });
// 18 19.48 "inside was doomed" — the husband, sweating, gulps
S(T("inside"), "town", "dawn", 26, FIT(() => headPts(hub, 0.8), V(0.2, 0.05, 1), 26, { push: 0.07 }), (t, d) => {
  CAS().userData.openGate(0); put(hub, 0.5, HT, 2.5, 0.1); hub.setFace({ eyes: "wide", mouth: "grit", brows: "sad" }); hub.tint("#cfe0c8", 0.35); hub.rig.position.x = Math.sin(t * 50) * 0.012;
  const h = hub.headWorld(); for (let i = 0; i < 3; i++) puffAt(h.clone().add(V(0.38 - i * 0.05, 0.2 - ((t * 1.5 + i * 0.3) % 1) * 0.7, 0.35)), ((t + i * 0.3) % 0.9), 0.9, 0.12, "#8fd0ff", 0.95);
}, { sunDir: V(-0.3, 0.6, 1) });
// 19 20.46 "So the king made" — the king, throne, banners: magnanimous
S(T("so", 20.46), "town", "day", 34, FIT(() => { const p = KP(); return [p.clone(), p.clone().add(V(0, 3.4, 0)), p.clone().add(V(1.6, 1.5, 0)), p.clone().add(V(-1.6, 1.5, 0))]; }, fwdOf(KING_T.ry, 0.2, 0.35), 34, { push: 0.05 }), (t, d) => {
  kingOnThrone(t); const sd = side(king), a = eout(seg(t, 0.1, 0.4)); ik(king, 1, local(king, lerp(0.5, 0.95, a), lerp(1.1, 1.9, a), 0.6), sd); ik(king, 0, local(king, lerp(-0.5, -0.95, a), lerp(1.1, 1.9, a), 0.6), sd.clone().negate());
  king.setFace({ eyes: "happy", mouth: "smile" });
}, { sunDir: V(-0.3, 0.9, 0.6) });
// 20 21.26 "a generous offer" — close: warm, open-palmed smile
S(T("generous"), "town", "day", 26, FIT(() => headPts(king, 1.1), fwdOf(KING_T.ry, 0.05, 0.2), 26, { push: 0.05 }), (t, d) => {
  kingOnThrone(t); const sd = side(king); ik(king, 1, local(king, 0.9, 1.9, 0.6), sd); ik(king, 0, local(king, -0.9, 1.9, 0.6), sd.clone().negate()); king.setFace({ eyes: "happy", mouth: "grin", brows: "up" });
}, { sunDir: V(-0.3, 0.9, 0.6) });
// 21-26 the decree and the loophole (diagrams)
S(T("the", 22.31), "town", "day", 30, C(V(0, 5, 5), V(0, 5, 0)), () => {}, { diagram: "decree1" });
S(T("taking"), "town", "day", 30, C(V(0, 5, 5), V(0, 5, 0)), () => {}, { diagram: "decree2" });
S(T("he", 25.72), "town", "day", 30, C(V(0, 5, 5), V(0, 5, 0)), () => {}, { diagram: "expect1" });
S(T("maybe"), "town", "day", 30, C(V(0, 5, 5), V(0, 5, 0)), () => {}, { diagram: "expect2" });
S(T("but", 28.21), "town", "day", 30, C(V(0, 5, 5), V(0, 5, 0)), () => {}, { diagram: "loop1" });
S(T("he", 30.00), "town", "day", 30, C(V(0, 5, 5), V(0, 5, 0)), () => {}, { diagram: "loop2" });
// 27 31.72 "So every woman in town comes out of the gate" — the doors swing open: a whole procession of piggybacks
S(T("so", 31.72), "town", "day", 36, C(V(3.5, HT + 0.8, 22), V(0, HT + 1.6, 12), V(3.0, HT + 1.0, 21), V(0, HT + 1.8, 12.5)), (t, d) => {
  CAS().userData.openGate(eout(seg(t, 0, 0.6))); pairs(Math.max(0, t - 0.5), 12.5, 2.3, 1.0, { zmin: 5 }); for (const p of manProto) p.setFace({ eyes: "round", mouth: "smile" });
}, { sunDir: V(0.6, 0.9, 1), R: 16 });
// 28 33.72 "bent double" — side view: a line of women bent under the weight, legs wobbling
S(T("bent"), "town", "day", 34, (u) => { const z = 20 + u * 0.8; return { pos: V(roadX(z) + 13, GY(0, z) + 1.8, z + 2.5), look: V(roadX(z), GY(0, z) + 1.3, z) }; }, (t, d) => {
  CAS().userData.openGate(1); pairs(t, 23, 2.3, 1.0, { lean: 0.5, wob: 0.05 }); for (const p of womProto) p.setFace({ eyes: "squint", mouth: "grit", lashes: true, blush: true });
}, { sunDir: V(0.6, 0.9, 0.6), R: 16 });
// 29 34.49 "with her husband on her back" — the husbands bob past, beaming and waving
S(T("with", 34.49), "town", "day", 30, (u) => { const z = 18.5 + u * 0.9; return { pos: V(roadX(z) + 4.6, GY(0, z) + 2.6, z + 4.4), look: V(roadX(z), GY(0, z) + 2.4, z - 0.6) }; }, (t, d) => {
  CAS().userData.openGate(1); pairs(t, 21, 2.3, 1.0, { kick: true }); for (const p of manProto) p.setFace({ eyes: "happy", mouth: "grin" });
}, { sunDir: V(0.6, 0.9, 0.6), R: 16 });
// ----- the commanders -----
const CMD = (i) => { const p = KP(); return V(p.x - 2.2 - i * 1.3, 0, p.z - 1.0 + i * 1.6); };
function commanders(t, o = {}) { const a = CMD(0), b = CMD(1); put(cmd1, a.x, GY(a.x, a.z), a.z, -1.9); put(cmd2, b.x, GY(b.x, b.z), b.z, -2.3); for (const [c, k] of [[cmd1, 0], [cmd2, 1]]) { c.tint("#ff3a2a", 0.35 + 0.1 * Math.sin(t * 9 + k)); if (o.stomp) { gait(c.root, Math.abs(Math.sin(t * 5 + k)) * 0.8, { amp: 0.4 }); } const h = c.headWorld(); for (let i = 0; i < 4; i++) puffAt(h.clone().add(V((i % 2 ? 0.3 : -0.3), 0.75 + ((t * 2 + i * 0.25) % 1) * 0.9, 0)), (t * 2 + i * 0.25) % 1, 1, 0.7, "#ffffff", 0.8); } }
// 30 35.66 "His commanders are furious" — two red-faced knights fuming, steam from their helmets
S(T("his"), "town", "day", 34, FIT(() => [...rootPts(cmd1, 3.0), ...rootPts(cmd2, 3.0)], V(-0.7, 0.12, -0.75).normalize(), 34, { push: 0.05 }), (t, d) => {
  commanders(t, { stomp: true }); cmd1.setFace({ eyes: "angry", brows: "angry", mouth: "grit" }); cmd2.setFace({ eyes: "angry", brows: "angry", mouth: "frown" });
  const s1 = side(cmd1); ik(cmd1, 0, local(cmd1, -0.55, 1.6, 0.4), s1.clone().negate()); ik(cmd1, 1, local(cmd1, 0.55, 1.6, 0.4), s1);
}, { sunDir: V(-0.5, 0.9, -0.4) });
// 31 37.14 "That's cheating!" — close: bellowing, finger stabbing toward the road
S(T("that's"), "town", "day", 28, FIT(() => [...headPts(cmd1, 0.9), cmd1.arms[1].userData.hand.getWorldPosition(V(0, 0, 0))], V(-0.85, 0.05, -0.5).normalize(), 28, { push: 0.06 }), (t, d) => {
  commanders(t); cmd1.setFace({ eyes: "angry", brows: "angry", mouth: "shout" }); const s1 = side(cmd1); ik(cmd1, 1, local(cmd1, 0.4 + Math.sin(t * 14) * 0.05, 1.9, 1.1), s1); handsOnHips(cmd1); ik(cmd1, 1, local(cmd1, 0.4 + Math.sin(t * 14) * 0.05, 1.9, 1.1), s1);
}, { sunDir: V(-0.5, 0.9, -0.4) });
// 32 38.06 "Stop them!" — the second draws his sword, low angle
S(T("stop"), "town", "day", 32, FIT(() => [...rootPts(cmd2, 3.6), SWORD.position.clone().add(V(0, 1.2, 0))], V(-0.6, -0.12, -0.8).normalize(), 32, { push: 0.04 }), (t, d) => {
  commanders(t); cmd2.setFace({ eyes: "angry", brows: "angry", mouth: "shout" }); const s2 = side(cmd2), a = eout(seg(t, 0, 0.35)); const hp = local(cmd2, lerp(0.4, 0.55, a), lerp(1.0, 2.6, a), lerp(0.2, 0.3, a)); ik(cmd2, 1, hp, s2);
  SWORD.visible = true; SWORD.position.copy(hp); SWORD.rotation.set(0, cmd2.root.rotation.y, lerp(2.6, -0.15, a)); flashAt(hp.clone().add(V(0, 1.2, 0)), a > 0.9 ? 1.2 : 0.01);
}, { sunDir: V(-0.5, 0.9, -0.4) });
// 33 38.86 "But the king just laughs" — belly laugh, head thrown back
S(T("but", 38.86), "town", "day", 30, FIT(() => [...headPts(king, 1.5), KP().add(V(0, 0.5, 0))], fwdOf(KING_T.ry, 0.1, 0.3), 30, { push: 0.05 }), (t, d) => {
  kingOnThrone(t); king.setFace({ eyes: "happy", mouth: "laugh" }); king.headG.rotation.x = -0.25 + Math.sin(t * 16) * 0.05; king.body.scale.y = 1 + Math.sin(t * 16) * 0.04;
  const sd = side(king); ik(king, 0, local(king, -0.35, 1.05, 0.55), sd.clone().negate()); ik(king, 1, local(king, 0.35, 1.05 + Math.sin(t * 16) * 0.04, 0.55), sd);
}, { sunDir: V(-0.3, 0.9, 0.6) });
// 34 40.22 "says a king never goes back on his word" — one finger raised, eyes closed, very royal
S(T("says", 40.22), "town", "day", 28, FIT(() => [...headPts(king, 1.0), king.arms[1].userData.hand.getWorldPosition(V(0, 0, 0)).add(V(0, 0.3, 0))], fwdOf(KING_T.ry, -0.05, -0.25), 28, { push: 0.06 }), (t, d) => {
  kingOnThrone(t); king.setFace({ eyes: "closed", mouth: "smirk", brows: "flat" }); const sd = side(king); ik(king, 1, local(king, 0.55, 2.45 + eout(seg(t, 0, 0.3)) * 0.2, 0.5), sd); king.headG.rotation.x = -0.12;
}, { sunDir: V(-0.3, 0.9, 0.6) });
// 35 42.31 "and lets every single one of them walk away" — crane: the procession winds down between the ranks
S(T("and", 42.31), "town", "day", 40, C(V(16, 24, 2), V(0, 4, 26), V(13, 19, 8), V(0, 3.5, 28)), (t, d) => {
  CAS().userData.openGate(1); lineRoad(t, { look: 0.3 }); pairs(t + 8, 14, 2.4, 1.0); for (const p of manProto) p.setFace({ eyes: "happy", mouth: "grin" });
}, { sunDir: V(0.6, 0.9, 0.6), R: 30 });
// 36 44.28 "It really happened," — slow orbit around the castle
S(T("it", 44.28), "town", "day", 36, (u) => { const a = 0.6 + u * 0.25; return { pos: V(Math.sin(a) * 46, 27, Math.cos(a) * 46), look: V(0, 10, 0) }; }, (t, d) => { CAS().userData.openGate(0); }, { sunDir: V(0.6, 0.8, 0.6), R: 30 });
S(T("in", 45.45), "town", "day", 30, C(V(0, 5, 5), V(0, 5, 0)), () => {}, { diagram: "title1" });
S(T("in", 46.59), "town", "day", 30, C(V(0, 5, 5), V(0, 5, 0)), () => {}, { diagram: "title2" });
// 39 47.78 "The castle ruins are still called" — today: the ruins on the hill
S(T("the", 47.78), "town", "today", 36, (u) => { const a = 0.35 - u * 0.2; return { pos: V(Math.sin(a) * 40, HT + 10, Math.cos(a) * 40), look: V(0, HT + 2, 0) }; }, (t, d) => {
  const g = SETS.town.userData; g.castle.visible = false; g.ruin.visible = true; g.camp.visible = false;
}, { sunDir: V(0.6, 0.8, 0.6), R: 30 });
S(T("weibertreu"), "town", "day", 30, C(V(0, 5, 5), V(0, 5, 0)), () => {}, { diagram: "sign" });
// ----- the neighbour's twist -----
function neighCarry(t, z0, v = 1.0, o = {}) { const z = z0 + t * v; putR(neigh, z); gait(neigh.root, t * v, { amp: 0.3, arms: 0, lean: 0 }); put(wrong, 0, 0, 0); carry(neigh.root, wrong.root, 0.36, { back: 0.98, hop: Math.abs(Math.sin(t * v / 1.55 * Math.PI * 2)) * 0.04, headY: o.headY }); return z; }
// 41 50.86 "And the neighbour?" — tight on her, skipping happily downhill (his face out of frame)
S(T("and", 50.86), "town", "day", 30, FIT(() => [...headPts(neigh, 1.3)], V(0.25, 0.0, 1), 30, { push: 0.05, m: 1.25 }), (t, d) => {
  neighCarry(t, 22, 1.0); neigh.setFace(wf({ eyes: "happy", mouth: "smile", blush: true })); wrong.setFace({ eyes: "happy", mouth: "grin" });
}, { sunDir: V(0.6, 0.9, 1) });
// 42 51.85 "Halfway down the hill," — wide: a tiny figure halfway down the road
S(T("halfway"), "town", "day", 36, C(V(-14, 16, 44), V(roadX(25), GY(0, 25) + 1, 25), V(-12, 15, 42), V(roadX(26), GY(0, 26) + 1, 26)), (t, d) => {
  CAS().userData.openGate(1); neighCarry(t + 1, 23.5, 1.0);
}, { sunDir: V(0.6, 0.9, 0.6), R: 20 });
// 43 52.86 "she realised she'd grabbed" — she glances back over her shoulder... at a big moustached stranger
S(T("she", 52.86), "town", "day", 28, FIT(() => [...headPts(neigh, 0.6), ...headPts(wrong, 0.4)], V(0.95, 0.1, 0.25), 28, { push: 0.05 }), (t, d) => {
  neighCarry(t, 26.4, 0.4); const k = eout(seg(t, 0.1, 0.4)); neigh.headG.rotation.y = lerp(0, 1.1, k); neigh.setFace(wf({ eyes: k > 0.7 ? "wide" : "happy", mouth: k > 0.7 ? "o" : "smile" }));
  wrong.setFace({ eyes: "happy", mouth: "grin", brows: "up" }); const ws = side(wrong); ik(wrong, 1, wrong.headWorld().add(ws.clone().multiplyScalar(0.8)).add(V(0, 0.35 + Math.sin(t * 14) * 0.12, 0.2)), V(0, -1, 0));
}, { sunDir: V(0.6, 0.9, 0.8) });
// 44 53.88 "the wrong husband." — her horror; up at the gate, her real (skinny) husband waves forlornly
S(T("wrong"), "town", "day", 30, FIT(() => [...headPts(neigh, 1.2), ...headPts(wrong, 0.3)], V(0.12, 0.06, 1), 30, { push: -0.06 }), (t, d) => {
  CAS().userData.openGate(1); neighCarry(t, 26.8, 0.0); neigh.headG.rotation.y = 0.5; neigh.setFace(wf({ eyes: "wide", mouth: "wide", brows: "up" })); neigh.rig.position.x += Math.sin(t * 40) * 0.015;
  wrong.setFace({ eyes: "happy", mouth: "grin" });
}, { sunDir: V(0.6, 0.9, 0.9) });
// 45 54.45 — up at the gate, her real (skinny) husband, left behind, waves forlornly
S(54.45, "town", "day", 32, FIT(() => [...rootPts(nhub, 2.9), V(-1.6, HT, 12.3), V(1.6, HT + 3.9, 12.3)], V(0.1, 0.05, 1), 32, { push: 0.06 }), (t, d) => {
  CAS().userData.openGate(1);
  put(nhub, 0.2, HT, 12.9, 0.05); nhub.setFace({ eyes: "round", mouth: "frown", brows: "sad" }); const ns = side(nhub); ik(nhub, 0, local(nhub, -0.7, 2.6 + Math.sin(t * 10) * 0.15, 0.2), ns.clone().negate()); ik(nhub, 1, local(nhub, 0.7, 2.6 + Math.cos(t * 10) * 0.15, 0.2), ns);

}, { sunDir: V(0.6, 0.9, 0.9), R: 22 });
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
function arrow(g, pts, k, col = "#d62b2b", w = 26) { const n = pts.length - 1, upto = k * n; g.strokeStyle = col; g.lineWidth = w; g.lineCap = "round"; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); let ex = pts[0][0], ey = pts[0][1], dx = 0, dy = 1; for (let i = 1; i <= n; i++) { const f = clamp(upto - (i - 1), 0, 1); if (f <= 0) break; const x = lerp(pts[i - 1][0], pts[i][0], f), y = lerp(pts[i - 1][1], pts[i][1], f); dx = x - ex; dy = y - ey; g.lineTo(x, y); ex = x; ey = y; } g.stroke(); if (k > 0.05) { const a = Math.atan2(dy, dx); g.fillStyle = col; g.beginPath(); g.moveTo(ex + Math.cos(a) * 40, ey + Math.sin(a) * 40); g.lineTo(ex + Math.cos(a + 2.4) * 50, ey + Math.sin(a + 2.4) * 50); g.lineTo(ex + Math.cos(a - 2.4) * 50, ey + Math.sin(a - 2.4) * 50); g.closePath(); g.fill(); } }
function txt(g, s, x, y, size, col = INK, align = "center", stroke = null) { g.font = `bold ${size}px 'Comic Sans MS'`; g.textAlign = align; g.textBaseline = "middle"; if (stroke) { g.lineWidth = size * 0.16; g.strokeStyle = stroke; g.strokeText(s, x, y); } g.fillStyle = col; g.fillText(s, x, y); }
function scroll(g, k = 1) {
  g.fillStyle = "#6b4a2e"; g.fillRect(0, 0, 1080, 1920); const r = rng(3); g.fillStyle = "rgba(0,0,0,0.12)"; for (let i = 0; i < 400; i++) g.fillRect(r() * 1080, r() * 1920, 40, 3);
  const h = lerp(300, 1500, eout(k)), y0 = 960 - h / 2;
  g.fillStyle = "#f1e2b8"; g.strokeStyle = INK; g.lineWidth = 9; g.beginPath(); g.roundRect(110, y0, 860, h, 10); g.fill(); g.stroke();
  g.fillStyle = "rgba(160,120,60,0.18)"; for (let i = 0; i < 60; i++) { g.beginPath(); g.arc(130 + r() * 820, y0 + r() * h, 10 + r() * 30, 0, 7); g.fill(); }
  for (const yy of [y0, y0 + h]) { g.fillStyle = "#d9c08a"; g.beginPath(); g.roundRect(80, yy - 45, 920, 90, 45); g.fill(); g.stroke(); g.fillStyle = "#8a5a2a"; for (const x of [60, 1020]) { g.beginPath(); g.arc(x, yy, 30, 0, 7); g.fill(); g.stroke(); } }
  return { y0, h };
}
function seal(g, x, y, s = 1) { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = "#b5222a"; g.strokeStyle = INK; g.lineWidth = 7; g.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, rr = i % 2 ? 80 : 92; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.fill(); g.stroke(); crown(g, 0, 8, 0.55, "#f2d24a"); g.restore(); }
function crown(g, x, y, s = 1, col = "#f2c43a") { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = col; g.strokeStyle = INK; g.lineWidth = 8; g.beginPath(); g.moveTo(-80, 30); g.lineTo(-80, -40); g.lineTo(-40, 0); g.lineTo(0, -55); g.lineTo(40, 0); g.lineTo(80, -40); g.lineTo(80, 30); g.closePath(); g.fill(); g.stroke(); g.restore(); }
const DECREE = ["THE WOMEN MAY", "LEAVE SAFELY,", "WITH WHATEVER", "THEY CAN CARRY", "ON THEIR BACKS."];
function decree(g, n, t, hi = 0) {
  const { y0 } = scroll(g, Math.min(1, t * 3)); txt(g, "BY ORDER OF", 540, y0 + 150, 58); txt(g, "THE KING", 540, y0 + 230, 86, "#8a1f2a");
  for (let i = 0; i < n; i++) { const a = clamp((t - i * 0.18) * 4, 0, 1); g.globalAlpha = a; txt(g, DECREE[i], 540, y0 + 420 + i * 160, 96); g.globalAlpha = 1; }
  if (hi > 0) { const cx = 540, cy = y0 + 420 + 2 * 160; g.strokeStyle = "#d62b2b"; g.lineWidth = 14; g.beginPath(); g.ellipse(cx + 100, cy + 4, 300, 86, -0.04, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * hi); g.stroke(); }
  seal(g, 800, y0 + 1300, 1);
}
function kingDood(g, x, y, s = 1, laugh = false) { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = "#6a2a6a"; g.strokeStyle = INK; g.lineWidth = 9; g.beginPath(); g.ellipse(0, 230, 150, 170, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = "#f6f1e8"; g.beginPath(); g.arc(0, 0, 120, 0, 7); g.fill(); g.stroke(); g.fillStyle = "#e8e2d0"; g.beginPath(); g.ellipse(0, 85, 85, 55, 0, 0, Math.PI); g.fill(); g.stroke(); crown(g, 0, -140, 1); g.fillStyle = INK; g.beginPath(); g.arc(-42, -10, 14, 0, 7); g.arc(42, -10, 14, 0, 7); g.fill(); g.lineWidth = 8; g.beginPath(); g.arc(0, 30, 34, 0.2, Math.PI - 0.2); g.stroke(); g.restore(); }
function bubble(g, x, y, w, h, fromX, fromY) { g.fillStyle = "#fff"; g.strokeStyle = INK; g.lineWidth = 9; for (const [k, r] of [[0.25, 22], [0.5, 34]]) { g.beginPath(); g.arc(lerp(fromX, x, k), lerp(fromY, y + h / 2, k), r, 0, 7); g.fill(); g.stroke(); } g.beginPath(); const n = 14; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, px = x + Math.cos(a) * w / 2, py = y + Math.sin(a) * h / 2; const a2 = ((i + 0.5) / n) * Math.PI * 2; if (i === 0) g.moveTo(px, py); else g.quadraticCurveTo(x + Math.cos(a2) * w * 0.6, y + Math.sin(a2) * h * 0.6, px, py); } g.closePath(); g.fill(); g.stroke(); }
function necklace(g, x, y, s = 1) { g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = "#e2b83c"; g.lineWidth = 14; g.beginPath(); g.arc(0, -40, 120, 0.25, Math.PI - 0.25); g.stroke(); g.fillStyle = "#e2b83c"; g.strokeStyle = INK; g.lineWidth = 5; for (let i = 0; i < 9; i++) { const a = 0.3 + (i / 8) * (Math.PI - 0.6); g.beginPath(); g.arc(Math.cos(a) * 120, -40 + Math.sin(a) * 120, 14, 0, 7); g.fill(); g.stroke(); } g.fillStyle = "#c92a3a"; g.lineWidth = 7; g.beginPath(); g.moveTo(0, 70); g.lineTo(40, 110); g.lineTo(0, 170); g.lineTo(-40, 110); g.closePath(); g.fill(); g.stroke(); g.restore(); }
function potDood(g, x, y, s = 1) { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = "#3a3a3e"; g.strokeStyle = INK; g.lineWidth = 9; g.beginPath(); g.moveTo(-130, -40); g.quadraticCurveTo(-150, 120, 0, 130); g.quadraticCurveTo(150, 120, 130, -40); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.ellipse(0, -40, 140, 30, 0, 0, 7); g.fillStyle = "#55555a"; g.fill(); g.stroke(); g.lineWidth = 10; g.beginPath(); g.arc(0, -40, 120, Math.PI, 0); g.stroke(); g.strokeStyle = "rgba(255,255,255,0.8)"; g.lineWidth = 8; for (const dx of [-40, 0, 40]) { g.beginPath(); g.moveTo(dx, -90); g.quadraticCurveTo(dx + 20, -130, dx, -170); g.stroke(); } g.restore(); }
function piggy(g, x, y, s = 1, col = "#b8483a") { g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = INK; g.lineWidth = 9;
  g.fillStyle = "#8a6a44"; g.beginPath(); g.ellipse(-70, -150, 75, 95, -0.5, 0, 7); g.fill(); g.stroke(); g.fillStyle = "#f6f1e8"; g.beginPath(); g.arc(-40, -275, 62, 0, 7); g.fill(); g.stroke(); g.fillStyle = "#6a4a2a"; g.beginPath(); g.arc(-40, -235, 40, 0.1, Math.PI - 0.1); g.fill(); g.fillStyle = "#6a5a3a"; g.beginPath(); g.arc(-40, -300, 62, Math.PI, 0); g.fill(); g.stroke();
  g.fillStyle = col; g.beginPath(); g.moveTo(-90, 160); g.lineTo(90, 160); g.lineTo(55, -40); g.quadraticCurveTo(40, -130, 0, -130); g.quadraticCurveTo(-55, -125, -60, -40); g.closePath(); g.fill(); g.stroke(); g.fillStyle = "#f6f1e8"; g.beginPath(); g.arc(30, -180, 58, 0, 7); g.fill(); g.stroke(); g.fillStyle = "#efe6d2"; g.beginPath(); g.arc(30, -190, 62, Math.PI * 0.95, Math.PI * 2.05); g.fill(); g.stroke();
  g.fillStyle = INK; g.beginPath(); g.arc(46, -180, 8, 0, 7); g.arc(-28, -280, 8, 0, 7); g.fill(); g.lineWidth = 6; g.beginPath(); g.arc(-28, -262, 18, 0.2, Math.PI - 0.2); g.stroke(); g.restore(); }
function castleDood(g, x, y, s = 1) { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = "#7fae6a"; g.strokeStyle = INK; g.lineWidth = 9; g.beginPath(); g.moveTo(-420, 160); g.quadraticCurveTo(-200, -60, 0, -60); g.quadraticCurveTo(200, -60, 420, 160); g.closePath(); g.fill(); g.stroke(); g.fillStyle = "#c8bca6";
  const tw = (tx, w, h) => { g.beginPath(); g.rect(tx - w / 2, -60 - h, w, h); g.fill(); g.stroke(); g.fillStyle = "#a8432e"; g.beginPath(); g.moveTo(tx - w / 2 - 14, -60 - h); g.lineTo(tx, -60 - h - w * 0.9); g.lineTo(tx + w / 2 + 14, -60 - h); g.closePath(); g.fill(); g.stroke(); g.fillStyle = "#c8bca6"; };
  g.beginPath(); g.rect(-200, -190, 400, 130); g.fill(); g.stroke(); for (let i = -5; i <= 4; i += 2) { g.beginPath(); g.rect(i * 40, -220, 40, 30); g.fill(); g.stroke(); } tw(-200, 90, 200); tw(200, 90, 200); tw(-20, 110, 300);
  g.fillStyle = "#4a3020"; g.beginPath(); g.moveTo(-40, -60); g.lineTo(-40, -120); g.arc(0, -120, 40, Math.PI, 0); g.lineTo(40, -60); g.closePath(); g.fill(); g.stroke(); g.restore(); }
function drawDiagram(mode, t, d) {
  const g = dg; paper(g); const u = clamp(t / d, 0, 1);
  if (mode === "siege") {
    g.fillStyle = "#7fae6a"; g.fillRect(0, 0, 1080, 1920); g.fillStyle = "#93c07c"; g.beginPath(); g.arc(540, 900, 330, 0, 7); g.fill(); g.strokeStyle = "rgba(40,70,40,0.4)"; g.lineWidth = 5; for (const rr of [250, 290]) { g.beginPath(); g.arc(540, 900, rr, 0, 7); g.stroke(); }
    g.fillStyle = "#c8bca6"; g.strokeStyle = INK; g.lineWidth = 10; g.beginPath(); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.lineTo(540 + Math.cos(a) * 170, 900 + Math.sin(a) * 170); } g.closePath(); g.fill(); g.stroke(); g.fillStyle = "#a8432e"; g.fillRect(500, 860, 80, 80); g.strokeRect(500, 860, 80, 80);
    label(g, "WEINSBERG", 540, 640, 74);
    const R = lerp(640, 400, eout(seg(u, 0, 0.7)));
    for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2 + 0.1, x = 540 + Math.cos(a) * R, y = 900 + Math.sin(a) * R * 1.05; g.fillStyle = ["#b5222a", "#2f4a8a", "#f1e6cf"][i % 3]; g.beginPath(); g.moveTo(x - 32, y + 26); g.lineTo(x, y - 34); g.lineTo(x + 32, y + 26); g.closePath(); g.fill(); g.stroke(); }
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.3; arrow(g, [[540 + Math.cos(a) * (R + 120), 900 + Math.sin(a) * (R + 120)], [540 + Math.cos(a) * (R - 40), 900 + Math.sin(a) * (R - 40)]], eout(seg(u, 0.2, 0.5)), "#d62b2b", 18); }
    if (u > 0.5) label(g, "SURROUNDED!", 540, 1560, 96, "#d62b2b");
    return;
  }
  if (mode === "decree1") return decree(g, 2, t);
  if (mode === "decree2") return decree(g, 5, t + 0.5);
  if (mode === "loop1") return decree(g, 5, 9, eout(seg(u, 0.1, 0.6)));
  if (mode === "expect1" || mode === "expect2") {
    g.fillStyle = "#f3ecd8"; kingDood(g, 280, 1450, 1.15); bubble(g, 620, 640, 760, 760, 360, 1260);
    if (mode === "expect1") { const p = eout(seg(u, 0, 0.3)); necklace(g, 620, 640, 1.5 * p); if (u > 0.3) label(g, "JEWELLERY?", 620, 1110, 104, "#8a1f2a"); }
    else { necklace(g, 440, 560, 0.9); const p = eout(seg(u, 0, 0.3)); potDood(g, 760, 720, 1.15 * p); if (u > 0.3) label(g, "A NICE POT?", 620, 1110, 104, "#8a1f2a"); }
    return;
  }
  if (mode === "loop2") {
    label(g, "WHATEVER =", 540, 230, 110); const p1 = eout(seg(u, 0, 0.2)); g.globalAlpha = p1; necklace(g, 300, 520, 0.8); potDood(g, 760, 560, 0.8); label(g, "STUFF?", 540, 820, 100); g.globalAlpha = 1;
    const x = eout(seg(u, 0.2, 0.15)); if (x > 0) { g.strokeStyle = "#d62b2b"; g.lineWidth = 22; g.beginPath(); g.moveTo(200, 380); g.lineTo(lerp(200, 880, x), lerp(380, 900, x)); g.stroke(); g.beginPath(); g.moveTo(880, 380); g.lineTo(lerp(880, 200, x), lerp(380, 900, x)); g.stroke(); }
    const q = eout(seg(u, 0.35, 0.25)); if (q > 0) { piggy(g, 540, 1480, 1.25 * q); }
    if (u > 0.55) { g.strokeStyle = "#2f9a3a"; g.lineWidth = 28; g.beginPath(); g.moveTo(760, 1280); g.lineTo(830, 1350); g.lineTo(960, 1170); g.stroke(); label(g, "HUSBAND!", 540, 1780, 110, "#2f9a3a"); }
    return;
  }
  if (mode === "title1" || mode === "title2") {
    g.fillStyle = "#cfe3f2"; g.fillRect(0, 0, 1080, 1100); castleDood(g, 540, 1080, 1.1);
    if (mode === "title1") { const p = eout(seg(u, 0, 0.3)); g.save(); g.translate(540, 1350); g.scale(0.6 + 0.4 * p, 0.6 + 0.4 * p); g.rotate(-0.03); txt(g, "WEINSBERG", 0, 0, 150, "#f4d35e", "center", INK); g.restore(); if (u > 0.3) txt(g, "GERMANY", 540, 1560, 90, INK); }
    else { const p = eout(seg(u, 0, 0.3)); g.save(); g.translate(540, 1420); g.scale(0.5 + 0.5 * p, 0.5 + 0.5 * p); txt(g, "1140", 0, 0, 300, "#f4d35e", "center", INK); g.restore(); if (u > 0.3) txt(g, "nearly 900 years ago", 540, 1680, 62, INK); }
    return;
  }
  if (mode === "sign") {
    g.fillStyle = "#cfe3f2"; g.fillRect(0, 0, 1080, 1920); g.fillStyle = "#7fae6a"; g.fillRect(0, 1450, 1080, 470);
    g.fillStyle = "#7a5a32"; g.strokeStyle = INK; g.lineWidth = 10; g.fillRect(510, 900, 60, 700); g.strokeRect(510, 900, 60, 700);
    const p = eout(seg(u, 0, 0.25)); g.save(); g.translate(540, 760); g.rotate(-0.04); g.scale(p, p); g.fillStyle = "#a87a44"; g.beginPath(); g.roundRect(-470, -190, 940, 380, 30); g.fill(); g.stroke(); g.strokeStyle = "rgba(0,0,0,0.25)"; g.lineWidth = 4; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(-450, i * 70); g.lineTo(450, i * 70 + 6); g.stroke(); } txt(g, "WEIBERTREU", 0, 0, 132, "#fff4d0", "center", INK); g.restore();
    if (u > 0.35) { txt(g, "= WOMEN'S", 540, 1180, 104, INK, "center", "#f3ecd8"); txt(g, "LOYALTY", 540, 1320, 128, "#d62b2b", "center", "#f3ecd8"); }
    if (u > 0.5) { g.fillStyle = "#d62b2b"; g.strokeStyle = INK; g.lineWidth = 8; const hx = 540, hy = 1600, k = 1 + Math.sin(t * 10) * 0.05; g.save(); g.translate(hx, hy); g.scale(k, k); g.beginPath(); g.moveTo(0, 60); g.bezierCurveTo(-120, -20, -60, -110, 0, -50); g.bezierCurveTo(60, -110, 120, -20, 0, 60); g.fill(); g.stroke(); g.restore(); }
    return;
  }
}
// ---------------- render ----------------
let ready = false;
for (let k = 1; k < SH.length; k++) if (SH[k].t <= SH[k - 1].t) throw new Error("shot order " + k + " " + SH[k].t);
function renderAt(t) {
  if (!ready) return;
  t = clamp(t, 0, DUR - 0.001);
  let i = 0; while (i < SH.length - 1 && SH[i + 1].t <= t) i++;
  const sh = SH[i], lt0 = t - sh.t, d = (i < SH.length - 1 ? SH[i + 1].t : DUR) - sh.t;
  for (const k in SETS) SETS[k].visible = k === sh.set;
  for (const c of CH) { c.reset(); c.root.visible = false; c.root.scale.setScalar(c.scale || 1); }
  for (const a of ACT) a.visible = false;
  for (const s of SOLS) s.root.visible = false; for (const p of PAIRS) { p.w.visible = false; p.m.visible = false; }
  const tu = SETS.town.userData; tu.castle.visible = true; tu.ruin.visible = false; tu.camp.visible = true; tu.castle.userData.openGate(0);
  for (const p of PUFFS) p.visible = false; puffN = 0; for (const f of FLASHES) f.visible = false; flashN = 0; for (const r of RINGS) r.visible = false; ringN = 0; for (const c of CLODS) c.visible = false; clodN = 0; for (const s of STONES) s.visible = false; stoneN = 0; GLOWS.forEach((s) => (s.visible = false));
  light(sh.lp);
  for (const a of tu.anim || []) a.userData.update(t);
  sh.fn(lt0, d);
  const u = clamp(lt0 / d, 0, 1);
  scene.updateMatrixWorld(true);
  const cm = sh.cam(u);
  camera.fov = sh.fov; camera.position.copy(cm.pos);
  if (sh.o.K) camera.position.sub(cm.look).multiplyScalar(sh.o.K).add(cm.look);
  // never let the camera sink into the hill
  { const gy = GY(camera.position.x, camera.position.z) + 0.35; if (camera.position.y < gy) camera.position.y = gy; }
  camera.position.x += Math.sin(t * 1.3) * 0.015; camera.position.y += Math.sin(t * 1.7 + 1) * 0.012;
  if (sh.o.shake) { const a = t - sh.o.shake(); if (a > 0 && a < 0.5) { const k = (1 - a / 0.5) * 0.12; camera.position.x += Math.sin(a * 90) * k; camera.position.y += Math.cos(a * 77) * k; } }
  if (window.DBGCAM) { const D = window.DBGCAM; camera.position.set(D[0], D[1], D[2]); cm.look = V(D[3], D[4], D[5]); camera.fov = D[6] || 30; }
  camera.lookAt(cm.look); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); skyG.position.copy(camera.position);
  sunAt(cm.look, sh.o.sunDir || V(0.4, 1, 0.8), sh.o.R || 12);
  diag.style.opacity = sh.o.diagram ? 1 : 0;
  vfEl.style.opacity = 0;
  if (sh.o.diagram) drawDiagram(sh.o.diagram, lt0, d);
  else { ink.renderGB(scene, camera); renderer.setRenderTarget(colRT); renderer.render(scene, camera); renderer.setRenderTarget(null); ink.composite(colRT.texture, null); }
  let fl = 0;
  if (sh.o.shake) { const a = t - sh.o.shake(); if (a >= 0 && a < 0.14) fl = 0.6 * (1 - a / 0.14); }
  flashEl.style.opacity = fl;
  caption(t);
}
window.addEventListener("hf-seek", (e) => renderAt(e.detail.time));
window.__renderAt = renderAt;
(async () => {
  SETS.town = buildTown();
  await document.fonts.ready;
  ready = true;
  renderAt(window.__hfThreeTime || 0);
  window.__sceneReady && window.__sceneReady();
})();
window.EPDBG = { wife, hub, neigh, king, camera, scene, SH };
window.sheet = (ts, w = 260, cams) => { const h = Math.round(w * 16 / 9); let c = document.getElementById("dbg"); if (c) c.remove(); c = document.createElement("canvas"); c.id = "dbg"; c.style.cssText = "position:fixed;left:0;top:0;z-index:99;background:#222"; document.body.appendChild(c); const cols = Math.floor(1080 / w); c.width = w * cols; c.height = h * Math.ceil(ts.length / cols); c.style.width = c.width + "px"; c.style.height = c.height + "px"; const g = c.getContext("2d"); ts.forEach((t, i) => { window.DBGCAM = cams ? cams[i] : null; renderAt(t); const src = diag.style.opacity == 1 ? diag : canvas; const x = (i % cols) * w, y = Math.floor(i / cols) * h; g.drawImage(src, 0, 0, 1080, 1920, x, y, w, h); if (vfEl.style.opacity == 1) { g.strokeStyle = "#fff"; g.lineWidth = 3; g.strokeRect(x + 20, y + 40, w - 40, h - 80); } g.fillStyle = "#ff0"; g.font = "bold 15px sans-serif"; g.fillText(t.toFixed(2) + " " + capEl.textContent, x + 3, y + 16); }); window.DBGCAM = null; return "ok"; };
