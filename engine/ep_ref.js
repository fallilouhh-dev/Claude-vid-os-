// CopyMaster EP1 "WHITE DEATH" — snow in the mouth sniper trick.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/RoundedBoxGeometry.js";
import { V, clamp, lerp, seg, eio, eout, ein, rng, mat, ol, M, ctex, makeToon, idle, walk, gait, prone, aimArms, rifle, puffTex, ik, woodTex } from "./toon.js";
import { makeInk } from "./ink.js";
import * as WL from "./world.js";
const { W, cue, DUR } = window.EP;
// ---------------- renderer ----------------
const canvas = document.getElementById("gl");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(1080, 1920, false);
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 0.95;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, 1080 / 1920, 0.05, 900);
const colRT = new THREE.WebGLRenderTarget(1080, 1920, { samples: 4, type: THREE.HalfFloatType });
const ink = makeInk(renderer, 1080, 1920);
const hemi = new THREE.HemisphereLight("#dfeaff", "#9aa6b8", 1.5); scene.add(hemi);
const sun = new THREE.DirectionalLight("#fff0dc", 2.6); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 1.5;
Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 100 });
scene.add(sun); scene.add(sun.target);
scene.fog = new THREE.Fog("#dfe8f2", 30, 140);
// sky group follows the camera: gradient dome + sun, clouds, mountains, night stars, moon, aurora
const skyG = new THREE.Group(); scene.add(skyG);
const dome = WL.skyDome(); skyG.add(dome);
const clouds = WL.clouds(); skyG.add(clouds);
const mtns = WL.mountains(); skyG.add(mtns);
const nightG = new THREE.Group(); skyG.add(nightG);
const stars = WL.stars(); nightG.add(stars);
const moonG = WL.moon(); moonG.position.set(-120, 170, -300); nightG.add(moonG);
const auroraG = WL.aurora(); auroraG.rotation.y = Math.PI; nightG.add(auroraG);
// ---------------- props ----------------
const snowM = WL.snowMaterial();
const plainSnow = new THREE.MeshStandardMaterial({ color: "#e6ecf4", roughness: 0.9 });
function mound(w, h, d, seed = 1) { return WL.drift(w, h, d, seed); }
function thermometer() {
  const g = new THREE.Group();
  const board = M(new RoundedBoxGeometry(0.42, 1.5, 0.06, 3, 0.04), new THREE.MeshStandardMaterial({ map: woodTex("#d9c9a4", 21), roughness: 0.8 })); board.position.y = 0.75; g.add(board);
  const scale = ctex(128, 460, (c, w, h) => {
    c.fillStyle = "#2a2a2a"; c.font = "bold 30px Comic Sans MS, sans-serif"; c.textAlign = "right";
    for (let i = 0; i <= 8; i++) { const y = 30 + i * 46; c.fillRect(70, y - 2, 26, 4); c.fillText(String(40 - i * 10), 64, y + 10); if (i < 8) c.fillRect(80, y + 21, 14, 2); }
  });
  const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 1.08), new THREE.MeshStandardMaterial({ map: scale, transparent: true, roughness: 0.8 })); sc.position.set(-0.04, 0.86, 0.035); g.add(sc);
  const glass = M(new THREE.CylinderGeometry(0.035, 0.035, 1.1, 12), new THREE.MeshStandardMaterial({ color: "#ffffff", transparent: true, opacity: 0.45, roughness: 0.1 })); glass.position.set(0.1, 0.86, 0.06); g.add(glass);
  const bulb = M(new THREE.SphereGeometry(0.07, 16, 12), mat("#d41c1c", { emissive: "#500" })); bulb.position.set(0.1, 0.26, 0.06); g.add(bulb);
  const col = M(new THREE.CylinderGeometry(0.02, 0.02, 1, 10), mat("#d41c1c", { emissive: "#500" })); col.geometry.translate(0, 0.5, 0); col.position.set(0.1, 0.3, 0.06); g.add(col);
  for (const y of [0.12, 1.42]) { const nail = M(new THREE.SphereGeometry(0.02, 8, 6), new THREE.MeshStandardMaterial({ color: "#555", metalness: 0.7, roughness: 0.4 })); nail.position.set(0, y, 0.04); g.add(nail); }
  const frost = M(new RoundedBoxGeometry(0.46, 0.08, 0.1, 2, 0.04), plainSnow); frost.position.set(0, 1.52, 0); g.add(frost);
  for (let i = 0; i < 5; i++) { const ic = M(new THREE.ConeGeometry(0.018, 0.08 + (i % 3) * 0.04, 6), new THREE.MeshStandardMaterial({ color: "#dff1ff", roughness: 0.1, transparent: true, opacity: 0.85 })); ic.rotation.x = Math.PI; ic.position.set(-0.17 + i * 0.085, 1.44, 0.04); g.add(ic); }
  g.userData.col = col; return g;
}
function skis() {
  const g = new THREE.Group(); const wood = new THREE.MeshStandardMaterial({ map: woodTex("#a8703a", 14), roughness: 0.6 });
  for (const sx of [-0.12, 0.12]) {
    const sh = new THREE.Shape(); sh.moveTo(-0.04, 0); sh.lineTo(0.04, 0); sh.lineTo(0.04, 1.9); sh.quadraticCurveTo(0.04, 2.1, 0, 2.15); sh.quadraticCurveTo(-0.04, 2.1, -0.04, 1.9); sh.lineTo(-0.04, 0);
    const sk = M(new THREE.ExtrudeGeometry(sh, { depth: 0.02, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1 }), wood);
    sk.position.set(sx, -0.25, 0); sk.rotation.set(-0.08, 0, sx * 0.4); g.add(sk);
  }
  for (const sx of [-0.45, 0.45]) { const p = M(new THREE.CylinderGeometry(0.014, 0.012, 1.5, 6), new THREE.MeshStandardMaterial({ map: woodTex("#6b4a30", 3) })); p.position.set(sx, 0.5, 0.2); p.rotation.z = -sx * 0.25; g.add(p); const bk = M(new THREE.TorusGeometry(0.07, 0.008, 5, 14), new THREE.MeshStandardMaterial({ color: "#3a2a1e" })); bk.rotation.x = Math.PI / 2; bk.position.set(sx + sx * 0.04, 0.0, 0.2); g.add(bk); }
  g.userData.prop = true; return g;
}
function ammoBox() { const g = WL.crate("7,62", 5); g.scale.setScalar(0.6); return g; }
// ---------------- characters ----------------
const hero = makeToon({ kit: "snow", hat: "hood", scarf: true, seed: 1 });
const lt = makeToon({ kit: "finnOff", hat: "helmet", helmetColor: "#5f6a58", stache: true, binos: true, wide: 1.08, seed: 2 });
const finn2 = makeToon({ kit: "snow", hat: "whiteHelmet", seed: 3 });
const finn3 = makeToon({ kit: "snow", hat: "hood", seed: 6 });
const finn4 = makeToon({ kit: "snow", hat: "whiteHelmet", seed: 7 });
const rus = makeToon({ kit: "soviet", hat: "ushanka", wide: 1.1, seed: 4 });
const camp = [0, 1, 2, 3].map((i) => makeToon({ kit: "soviet", hat: i % 2 ? "ushanka" : "ssh", stache: i === 2, wide: 1 + i * 0.05, seed: 11 + i, body: ["#6e5d40", "#625a3c", "#74613f", "#675339"][i] }));
const CH = [hero, lt, finn2, finn3, finn4, rus, ...camp];
for (const c of CH) { scene.add(c.root); ink.tagParts(c.root); }
// army (clones of a few detailed soldiers)
const armyProto = [0, 1, 2].map((i) => makeToon({ kit: "soviet", hat: i === 2 ? "ushanka" : "ssh", stache: i === 1, seed: 20 + i, body: ["#6e5d40", "#625a3c", "#74613f"][i] }));
for (const p of armyProto) { const rf = rifle(false); rf.position.set(0.32, 1.45, -0.36); rf.rotation.set(-1.2, 0, 0.32); p.rig.add(rf); }const ARMY = [];
// rifles
const heroRifle = rifle(false), rusRifle = rifle(true), ltRifle = rifle(false);
scene.add(heroRifle, rusRifle, ltRifle);
for (const r of [heroRifle, rusRifle, ltRifle]) ink.tagParts(r);
// bullet hole (decal on the helmet dome, front-top)
const holeTex = (eye) => ctex(128, 128, (g, w, h) => { g.fillStyle = "#0d0d0d"; g.beginPath(); g.arc(64, 64, 38, 0, 7); g.fill(); g.strokeStyle = "#c9cdc4"; g.lineWidth = 7; g.beginPath(); g.arc(64, 64, 42, 0, 7); g.stroke(); g.lineWidth = 5; for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.2; g.beginPath(); g.moveTo(64 + Math.cos(a) * 42, 64 + Math.sin(a) * 42); g.lineTo(64 + Math.cos(a) * (54 + (i % 2) * 6), 64 + Math.sin(a) * (54 + (i % 2) * 6)); g.stroke(); } if (eye) { g.fillStyle = "#f6f1e8"; g.beginPath(); g.arc(64, 64, 34, 0, 7); g.fill(); g.fillStyle = "#fff"; g.strokeStyle = "#111"; g.lineWidth = 4; g.beginPath(); g.ellipse(64, 64, 24, 28, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = "#111"; g.beginPath(); g.arc(64, 68, 12, 0, 7); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(60, 64, 4, 0, 7); g.fill(); } });
const HOLE = holeTex(false), HOLE_EYE = holeTex(true);
const holeM = new THREE.MeshBasicMaterial({ map: HOLE, transparent: true, polygonOffset: true, polygonOffsetFactor: -4 });
const HOLE_DIR = V(0, Math.cos(0.7), Math.sin(0.7)); // in helmet-shell local space
function addHole(shell) {
  const HR = lt.HR, R = HR * 1.1 + 0.004; const h = new THREE.Mesh(new THREE.CircleGeometry(0.1, 24), holeM);
  h.position.copy(HOLE_DIR).multiplyScalar(R).add(V(0, HR * 0.1, 0)); h.lookAt(h.position.clone().add(HOLE_DIR)); h.userData.noGB = true; shell.add(h); return h;
}
const ltShellGroup = lt.hat.children[0]; const ltHoleMesh = addHole(ltShellGroup.children[0]);
ltHoleMesh.visible = true; const looseHelmet = ltShellGroup.clone(true); scene.add(looseHelmet); ink.tagParts(looseHelmet);
looseHelmet.traverse((o) => { if (o.material === holeM) o.userData.noGB = true; });
const looseHole = (() => { let h = null; looseHelmet.traverse((o) => { if (o.material === holeM) h = o; }); return h; })();
const snowball = M(new THREE.IcosahedronGeometry(0.12, 2), snowM); scene.add(snowball); ink.tagParts(snowball);
// breath puffs
const PT = puffTex();
const PUFFS = Array.from({ length: 60 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: PT, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; scene.add(s); return s; });
let puffN = 0;
function puffAt(p, a, life, size, tint = "#ffffff", op = 0.9) {
  if (a < 0 || a > life || puffN >= PUFFS.length) return;
  const s = PUFFS[puffN++]; const k = a / life;
  s.visible = true; s.position.copy(p); s.scale.setScalar(size * (0.12 + eout(k) * 1.05));
  s.material.opacity = op * (k < 0.12 ? k / 0.12 : 1 - (k - 0.12) / 0.88); s.material.color.set(tint);
}
// breath from a character's mouth: spawn every `per` seconds; t = absolute time
function breathe(ch, t, per = 1.1, phase = 0, size = 0.9, fwd = null) {
  const m = ch.mouthWorld();
  const dir = fwd || new THREE.Vector3(0, 0, 1).applyQuaternion(ch.head.getWorldQuaternion(new THREE.Quaternion())).setY(0).normalize();  const n0 = Math.floor((t - phase) / per);
  for (let n = n0 - 3; n <= n0; n++) {
    const a = t - (phase + n * per); if (a < 0) continue;
    const p = m.clone().addScaledVector(dir, 0.3 + a * 0.5).add(V(0, 0.05 + a * 0.8, 0));
    puffAt(p, a, 2.2, size);
  }
}
function puffsList(ch, t, times, size = 1.0) {
  const m = ch.mouthWorld(); const dir = new THREE.Vector3(0, 0, 1).applyQuaternion(ch.head.getWorldQuaternion(new THREE.Quaternion())).setY(0).normalize();
  for (const t0 of times) { const a = t - t0; if (a < 0) continue; puffAt(m.clone().addScaledVector(dir, 0.3 + a * 0.45).add(V(0, 0.05 + a * 0.85, 0)), a, 2.4, size); }
}
// muzzle flash + smoke
const flashTex = ctex(256, 256, (g) => { const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, "rgba(255,255,220,1)"); gr.addColorStop(0.25, "rgba(255,200,80,0.95)"); gr.addColorStop(0.6, "rgba(255,120,20,0.5)"); gr.addColorStop(1, "rgba(255,80,0,0)"); g.fillStyle = gr; g.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, r = i % 2 ? 50 : 128; g.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } g.fill(); });
const FLASH = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(FLASH);
function muzzle(rf, a) {
  if (a < 0 || a > 1.6) return;
  const p = rf.localToWorld(rf.userData.muzzle.clone().add(V(0, 0, 0.1)));
  if (a < 0.12) { FLASH.visible = true; FLASH.position.copy(p); FLASH.scale.setScalar(1.2 * (1 - a / 0.12) + 0.4); FLASH.material.rotation = a * 20; }
  const d = new THREE.Vector3(0, 0, 1).applyQuaternion(rf.getWorldQuaternion(new THREE.Quaternion()));
  for (let i = 0; i < 4; i++) puffAt(p.clone().addScaledVector(d, 0.2 + i * 0.25 + a * 0.4).add(V(0, a * 0.3, 0)), a - i * 0.04, 1.5, 0.9 + i * 0.2, "#d8d8d8", 0.75);
}
// snowfall
const SN = 2600, snG = new THREE.BufferGeometry(), snP = new Float32Array(SN * 3), snSeed = new Float32Array(SN * 4);
{ const r = rng(77); for (let i = 0; i < SN; i++) { snSeed[i * 4] = r(); snSeed[i * 4 + 1] = r(); snSeed[i * 4 + 2] = r(); snSeed[i * 4 + 3] = r(); } }
snG.setAttribute("position", new THREE.BufferAttribute(snP, 3));
const flake = ctex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.5, "rgba(255,255,255,0.8)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });const snow = new THREE.Points(snG, new THREE.PointsMaterial({ map: flake, size: 0.07, transparent: true, depthWrite: false, sizeAttenuation: true }));
snow.frustumCulled = false; scene.add(snow);
function snowfall(t, c, density = 1, speed = 1) {
  const R = 14, H = 14;
  snow.visible = density > 0; const n = Math.floor(SN * density);
  for (let i = 0; i < SN; i++) {
    if (i >= n) { snP[i * 3 + 1] = -999; continue; }
    const a = snSeed[i * 4], b = snSeed[i * 4 + 1], cc = snSeed[i * 4 + 2], d = snSeed[i * 4 + 3];
    const y = ((b * H - t * (0.9 + d * 0.6) * speed) % H + H) % H;
    const x = ((a * 2 * R + Math.sin(t * 0.7 + d * 9) * 0.4 + t * 0.3 * speed - (c.x % (2 * R))) % (2 * R) + 2 * R) % (2 * R) - R;
    const z = ((cc * 2 * R - (c.z % (2 * R))) % (2 * R) + 2 * R) % (2 * R) - R;
    snP[i * 3] = c.x + x; snP[i * 3 + 1] = c.y - H / 2 + y; snP[i * 3 + 2] = c.z + z;
  }
  snG.attributes.position.needsUpdate = true;
}
// ---------------- sets ----------------
const SETS = {};
const RUS_POS = V(7, 0, 58); // russian sniper (forest set)
function farFromLOS(x, z) { // keep line of sight hero(0,0) -> sniper clear
  const ax = 0, az = 0, bx = RUS_POS.x, bz = RUS_POS.z; const t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0, 1);
  const dx = x - (ax + (bx - ax) * t), dz = z - (az + (bz - az) * t); return Math.hypot(dx, dz);
}
const flatAt = (x, z, pts) => { let k = 1; for (const [px, pz, r0, r1] of pts) k *= clamp((Math.hypot(x - px, z - pz) - r0) / r1, 0, 1); return k; };
const FOREST_FLAT = [[-0.8, 0, 5.5, 8], [RUS_POS.x, RUS_POS.z, 4, 8], [-30, 8, 4, 6], [-2.6, -2.4, 3, 4], [2.6, -3.2, 2, 3]];
const hForest = (x, z) => (WL.fbm(x * 0.035, z * 0.035, 4) * 1.4 + WL.fbm(x * 0.12 + 5, z * 0.12, 2) * 0.25) * flatAt(x, z, FOREST_FLAT);const hPlain = (x, z) => WL.fbm(x * 0.02 + 9, z * 0.02, 3) * 1.2 * clamp((Math.abs(z) - 32) / 20, 0, 1) * 1 + 0 * x;
const hCamp = (x, z) => WL.fbm(x * 0.04 + 3, z * 0.04, 3) * 0.9 * clamp((Math.hypot(x, z) - 7) / 8, 0, 1);
function tagProps(g) { g.traverse((o) => { if (o.userData.prop) ink.tagParts(o); }); }
function buildForest() {
  const g = new THREE.Group();
  g.add(WL.terrain(320, 220, hForest));
  const r = rng(11), list = [];
  for (let i = 0; i < 520; i++) {
    const x = (r() - 0.5) * 240, z = (r() - 0.5) * 240;
    if (Math.hypot(x + 0.8, z) < 12 || farFromLOS(x, z) < 4.5 || Math.hypot(x - RUS_POS.x, z - RUS_POS.z) < 7 || Math.hypot(x + 30, z - 8) < 11) continue;
    list.push({ x, z, s: 0.75 + r() * 0.7 });
  }
  for (const [x, z, s] of [[-7.5, 2.5, 1.15], [8.5, 1.5, 1.0], [-12, -9, 1.3], [7.5, 7, 1.2], [-9, 8, 1.0], [4, 12, 1.25], [-4.5, 15, 1.1], [12, -8, 1.3], [-6, -12, 1.2], [3.5, -14, 1.3], [RUS_POS.x + 5, RUS_POS.z + 2, 1.2], [RUS_POS.x - 6, RUS_POS.z + 4, 1.3], [-38, 3, 1.2], [-20, 2, 1.1]]) if (farFromLOS(x, z) > 2.5) list.push({ x, z, s });
  g.add(WL.forest(list, hForest, 7, 40));
  for (const [x, z, h] of [[-9, -4, 8], [10, -3, 7], [-5, 9, 7.5], [RUS_POS.x + 4.5, RUS_POS.z + 1, 7], [-36, 10, 7]]) { const b = WL.birch(h, x * 7 + z); b.position.set(x, hForest(x, z) - 0.05, z); g.add(b); }
  const bl = []; for (let i = 0; i < 90; i++) { const x = (r() - 0.5) * 80, z = (r() - 0.5) * 120 + 10; if (Math.hypot(x + 0.8, z) < 7 || farFromLOS(x, z) < 3 || Math.hypot(x - RUS_POS.x, z - RUS_POS.z) < 6 || Math.hypot(x + 30, z - 8) < 10) continue; bl.push({ x, z, s: 0.7 + r() * 0.7 }); }
  bl.push({ x: RUS_POS.x - 3.6, z: RUS_POS.z - 0.6, s: 1.0 }, { x: RUS_POS.x + 2.4, z: RUS_POS.z - 0.6, s: 1.0 }, { x: 3.4, z: 4.2, s: 0.9 }, { x: -4.6, z: 3.9, s: 1.0 });
  g.add(WL.scatter(WL.bushGeo(3), bl, hForest));
  const rl = []; for (let i = 0; i < 40; i++) { const x = (r() - 0.5) * 70, z = (r() - 0.5) * 100 + 10; if (Math.hypot(x + 0.8, z) < 6 || farFromLOS(x, z) < 3 || Math.hypot(x - RUS_POS.x, z - RUS_POS.z) < 6 || Math.hypot(x + 30, z - 8) < 10) continue; rl.push({ x, z, s: 0.4 + r() * 0.9, dy: -0.1 }); }
  rl.push({ x: 4.2, z: 2.2, s: 0.7, dy: -0.1 }, { x: -5.2, z: -1.5, s: 0.9, dy: -0.1 });
  g.add(WL.scatter(WL.rockGeo(5, 0.6), rl, hForest));
  // finnish position: snowbank, skis + poles, ammo box, stump, log, thermometer post
  const bank = WL.drift(4.6, 0.34, 0.85, 3); bank.position.set(-0.7, 0, 3.6); g.add(bank); REF.bank = bank;
  const sk = skis(); sk.position.set(1.7, 0, -1.6); sk.rotation.y = -0.4; g.add(sk);
  const ab = ammoBox(); ab.position.set(1.05, 0, -0.6); ab.rotation.y = 0.3; g.add(ab);
  const st = WL.stump(0.32, 0.45); st.position.set(-3.6, 0, -1.2); g.add(st);
  const lg0 = WL.log(2.6); lg0.position.set(3.6, 0, -0.4); lg0.rotation.y = 1.2; g.add(lg0);
  const post = M(new THREE.CylinderGeometry(0.09, 0.11, 2.6, 10), new THREE.MeshStandardMaterial({ map: woodTex("#6b4a30", 31), roughness: 0.9 })); post.position.set(2.6, 1.3, -3.2); post.userData.prop = true; g.add(post);
  const pc = M(new THREE.SphereGeometry(0.12, 10, 6, 0, 7, 0, 1.3), plainSnow); pc.position.set(2.6, 2.6, -3.2); g.add(pc);
  const th = thermometer(); th.position.set(2.6, 0.9, -3.08); th.scale.setScalar(0.8); th.userData.prop = true; g.add(th); g.userData.therm = th;
  // tracks: lieutenant footprints, hero ski tracks
  g.add(WL.footprints([V(-9, 0, -14), V(-5, 0, -8), V(-2.2, 0, -3.6), V(-1.5, 0, -1.2)], hForest, 0.5, 2));
  g.add(WL.footprints([V(-2.6, 0, -2.4), V(-4, 0, -6), V(-6, 0, -12)], hForest, 0.55, 3));
  g.add(WL.skiTracks([V(2, 0, -30), V(1.5, 0, -12), V(0.6, 0, -4), V(0.2, 0, -1.4)], hForest));
  const gl = WL.glitter(2200, { x0: -9, x1: 9, z0: -10, z1: 10 }, hForest); g.add(gl); g.userData.anim = [gl];
  // russian position: fallen log + drift
  const lg = WL.log(3.0, 0.22); lg.position.copy(RUS_POS).add(V(0, 0, -3.1)); g.add(lg);
  const d2 = WL.drift(1.6, 0.4, 0.7, 8); d2.position.copy(RUS_POS).add(V(2.2, 0, -3.0)); g.add(d2);
  // victim finn spot
  const b2 = WL.drift(2.6, 0.45, 0.8, 5); b2.position.set(-30, 0, 9.3); g.add(b2);
  tagProps(g); scene.add(g); return g;
}
function buildPlain() {
  const g = new THREE.Group(); g.position.set(-400, 0, 0);
  g.add(WL.terrain(500, 160, hPlain));
  for (let z = -60; z <= 60; z += 8) { const p = WL.stripedPost(); p.position.set(0, 0, z); g.add(p); }
  for (const z0 of [-30, 0, 30]) { const bw = WL.barbedWire(26, z0 + 50); bw.rotation.y = Math.PI / 2; bw.position.set(1.2, 0, z0 + 14); g.add(bw); }
  const s = WL.signBoard("FINLAND"); s.position.set(1.8, 0, 4); s.rotation.y = -Math.PI / 2; g.add(s);
  const r = rng(5), list = [];
  for (let i = 0; i < 260; i++) { const x = (r() - 0.5) * 320, z = (r() - 0.5) * 320; if (Math.abs(z) < 42 && x > -110 && x < 70) continue; list.push({ x, z, s: 0.8 + r() * 0.6 }); }
  g.add(WL.forest(list, hPlain, 6, 70));
  for (const [x, z, sd] of [[-120, -90, 1], [-160, 60, 2], [-90, 120, 3]]) { const sm = WL.smokeColumn(sd); sm.position.set(x, 0, z); g.add(sm); }
  g.userData.anim = g.children.filter((c) => c.userData.update);
  const m = WL.drift(0.9, 0.24, 3.8, 9); m.position.set(26.6, 0, 1); g.add(m);
  g.userData.tanks = [];
  for (let i = 0; i < 4; i++) { const tk = WL.tank(i + 1); tk.rotation.y = Math.PI / 2; g.add(tk); g.userData.tanks.push(tk); }
  for (let i = 0; i < 49; i++) {
    const proto = armyProto[i % 3];
    const c = proto.root.clone(true); c.visible = true; g.add(c);
    ARMY.push({ root: c, row: i % 7, col: Math.floor(i / 7), seed: r() });
  }
  for (const p of armyProto) p.root.visible = false;
  tagProps(g); for (const a of ARMY) ink.tagParts(a.root);
  scene.add(g); return g;
}
function buildCamp() {
  const g = new THREE.Group(); g.position.set(400, 0, 0);
  g.add(WL.terrain(300, 120, hCamp));
  const r = rng(9), list = [];
  for (let i = 0; i < 240; i++) { const x = (r() - 0.5) * 170, z = (r() - 0.5) * 170; if (Math.hypot(x, z) < 13) continue; list.push({ x, z, s: 0.8 + r() * 0.6 }); }
  g.add(WL.forest(list, hCamp, 5, 90));
  for (const [x, z] of [[-9, 3], [8, 6]]) { const b = WL.birch(7, x + z); b.position.set(x, 0, z); g.add(b); }
  const fire = WL.campfire(); g.add(fire); g.userData.fire = fire;
  for (const [x, z, ry] of [[-6, -5, 0.5], [6.5, -6, -0.5], [0.5, -10, 0.1]]) { const t = WL.tent(x * 3 + z); t.position.set(x, 0, z); t.rotation.y = ry; g.add(t); }
  for (const [x, z, ry] of [[-1.9, 0.3, Math.PI / 2], [1.9, 0.3, -Math.PI / 2], [-0.3, -1.95, 0]]) { const l = WL.log(1.9, 0.26); l.position.set(x, -0.04, z); l.rotation.y = ry + Math.PI / 2; g.add(l); }
  const c1 = WL.crate("ПАТРОНЫ", 3); c1.position.set(3.4, 0, -2.2); c1.rotation.y = -0.4; g.add(c1);
  const c2 = WL.crate("", 4); c2.position.set(3.6, 0.58, -2.2); c2.rotation.y = -0.2; c2.scale.setScalar(0.8); g.add(c2);
  const la = WL.lantern(); la.position.set(-3.2, 0, -2.4); g.add(la);
  const kt = WL.kettleTripod(); g.add(kt);
  const rs = WL.rifleStack(rifle); rs.position.set(-3.8, 0, 1.2); g.add(rs);
  const gl = WL.glitter(1200, { x0: -8, x1: 8, z0: -8, z1: 8 }, hCamp); g.add(gl);
  g.userData.anim = [fire, gl];
  tagProps(g); scene.add(g); return g;
}
// ---------------- light presets ----------------
function light(preset) {
  scene.fog.color.set("#dfe8f2"); scene.fog.near = 40; scene.fog.far = 190;
  hemi.color.set("#dfeaff"); hemi.groundColor.set("#9aa6b8"); hemi.intensity = 1.05; sun.color.set("#fff0dc"); sun.intensity = 2.3;
  renderer.toneMappingExposure = 0.95; nightG.visible = false; clouds.userData.tint("#ffffff", 1); mtns.userData.tint("#ffffff");
  WL.setSky(dome, preset === "night" ? "night" : preset === "dawn" ? "dawn" : preset === "grey" ? "grey" : "day", V(0.5, 0.35, -1));
  if (preset === "dawn") { scene.fog.color.set("#f6dcc6"); sun.color.set("#ffc48a"); sun.intensity = 2.4; hemi.color.set("#ffe2c8"); clouds.userData.tint("#ffd9c0", 1); mtns.userData.tint("#f3d2c4"); }
  if (preset === "grey") { scene.fog.color.set("#d3dbe5"); scene.fog.near = 60; scene.fog.far = 280; sun.intensity = 1.9; clouds.userData.tint("#dfe5ec", 1); mtns.userData.tint("#d8dee6"); }
  if (preset === "night") { scene.fog.color.set("#0e1630"); scene.fog.near = 14; scene.fog.far = 90; hemi.color.set("#4a5f9a"); hemi.groundColor.set("#1c2440"); hemi.intensity = 0.5; sun.color.set("#9db4ff"); sun.intensity = 0.45; nightG.visible = true; clouds.userData.tint("#1c2748", 0.45); mtns.userData.tint("#2a3a60"); renderer.toneMappingExposure = 1.05; }
}
function sunAt(target, dir = V(-0.6, 1, -0.45)) { sun.position.copy(target).addScaledVector(dir.clone().normalize(), 40); sun.target.position.copy(target); sun.target.updateMatrixWorld(); }
// ---------------- shot helpers ----------------
const SH = [];
function S(t, set, lp, fov, cam, fn, o = {}) { SH.push({ t, set, lp, fov, cam, fn, o }); }
const C = (p0, l0, p1, l1, e = eio) => (u) => ({ pos: p0.clone().lerp(p1 || p0, e(u)), look: l0.clone().lerp(l1 || l0, e(u)) });
const at = (w, n) => cue(w, n);
// place a character
function put(ch, x, y, z, ry = 0) { ch.root.visible = true; ch.root.position.set(x, y, z); ch.root.rotation.y = ry; }
function proneRest(ch) {
  ch.root.updateMatrixWorld(true); const q = ch.root.quaternion, side = V(1, 0, 0).applyQuaternion(q);
  ik(ch, 0, ch.root.localToWorld(V(-0.3, 0.12, 2.35)), side.clone().negate().add(V(0, -1, 0)));
  ik(ch, 1, ch.root.localToWorld(V(0.3, 0.12, 2.35)), side.clone().add(V(0, -1, 0)));
}
// prone firing position: butt in the shoulder, cheek on the stock, firing hand on the wrist of the stock,
// support hand under the fore-end, both elbows planted in the snow.
function holdRifleProne(ch, rf, ry = 0, kick = 0) {
  rf.visible = true;
  ch.root.updateMatrixWorld(true);
  rf.position.copy(ch.root.localToWorld(V(0.26, 0.43, 2.55 - kick * 0.1)));
  rf.rotation.set(-0.03 - kick * 0.22, ch.root.rotation.y + ry, 0, "YXZ");
  rf.updateMatrixWorld(true);
  const q = ch.root.quaternion, side = V(1, 0, 0).applyQuaternion(q), back = V(0, 0, -1).applyQuaternion(q);
  ik(ch, 1, rf.localToWorld(V(0.04, -0.035, -0.2)), side.clone().add(V(0, -1.3, 0)).addScaledVector(back, 0.4));
  ik(ch, 0, rf.localToWorld(V(-0.035, -0.06, 0.32)), side.clone().negate().add(V(0, -1.3, 0)).addScaledVector(back, 0.2));
  ch.headG.rotation.z = -0.14; // cheek weld
}
// standing "port arms": rifle diagonally across the chest, muzzle up-left
function holdRiflePort(ch, rf) {
  rf.visible = true; ch.root.updateMatrixWorld(true);
  rf.position.copy(ch.root.localToWorld(V(0.02, 1.3, 0.5)));
  const dir = V(-0.55, 0.8, 0.2).normalize().applyQuaternion(ch.root.quaternion);
  rf.quaternion.setFromUnitVectors(V(0, 0, 1), dir); rf.rotateZ(0.6); rf.updateMatrixWorld(true);
  const side = V(1, 0, 0).applyQuaternion(ch.root.quaternion);
  ik(ch, 1, rf.localToWorld(V(0.04, -0.04, -0.2)), side.clone().add(V(0, -1, -0.3)));
  ik(ch, 0, rf.localToWorld(V(-0.03, -0.05, 0.3)), side.clone().negate().add(V(0, -1, -0.3)));
}
const HERO_P = V(0, 0, 0), LT_P = V(-1.5, 0, -0.1);
let REF = {};
// ================= SHOTS =================
const T = (w, x) => { const nm = (q) => q.replace(/[^a-z0-9']/gi, "").toLowerCase(); let best = null; for (const o of W) if (nm(o.w) === w && (best === null || Math.abs(o.s - (x ?? 0)) < Math.abs(best - (x ?? 0)))) { best = o.s; if (x === undefined) break; } if (best === null) throw new Error("cue " + w); return best; };
// S1 0.00 scoop snow
function kneel(ch) { ch.rig.position.y = -0.44; ch.legs.forEach((l) => { l.rotation.x = 0; l.userData.kn.rotation.x = 1.55; }); }
function handToMouth(ch, k, ballVis = true) {
  ch.root.updateMatrixWorld(true);
  const ground = ch.root.localToWorld(V(0.35, 0.1, 0.75)), mouth = ch.mouthWorld().add(V(0.02, 0, 0.12));
  const P = ground.clone().lerp(mouth, k).add(V(0, Math.sin(k * Math.PI) * 0.25, 0));
  ik(ch, 1, P, V(1, -0.6, -0.3));
  snowball.visible = ballVis; ch.arms[1].userData.hand.updateMatrixWorld(true); snowball.position.copy(ch.arms[1].userData.hand.getWorldPosition(V(0, 0, 0))).add(V(0, 0.05, 0.06));
}
S(0, "forest", "day", 34, C(V(1.3, 1.9, 3.6), V(0, 1.35, 0), V(1.0, 1.9, 3.1), V(0, 1.45, 0)), (t, d) => {
  put(hero, 0, 0, 0, -0.25); kneel(hero);
  const u = seg(t, 0.1, 0.9);
  hero.headG.rotation.x = lerp(0.35, 0, eio(u));
  handToMouth(hero, eio(u), u > 0.12);
  hero.setFace({ eyes: u < 0.5 ? "round" : "smug", mouth: u < 0.6 ? "smirk" : "wide", look: [0.4, lerp(0.7, 0, u)] });
}, { snow: 0.8 });
// S2 1.06 close face: shove snow in mouth -> puffed cheeks
S(T("snow"), "forest", "day", 26, C(V(0.55, 2.1, 1.7), V(0, 1.95, 0), V(0.45, 2.05, 1.45), V(0, 1.95, 0)), (t, d) => {
  put(hero, 0, 0, 0, -0.25); kneel(hero);
  const u = seg(t, 0, 0.42);
  handToMouth(hero, lerp(0.75, 1.0, u), u < 0.95);
  if (u >= 1) ik(hero, 1, hero.root.localToWorld(V(0.4, 0.9, 0.35)), V(1, -0.6, -0.3));
  const full = t > 0.45;
  hero.setFace({ eyes: full ? "smug" : "wide", mouth: full ? "puff" : "wide", brows: full ? "flat" : "up", frost: full });
  if (full) { const k = Math.min(1, (t - 0.45) / 0.12); hero.head.scale.set(1.05 + 0.1 * k, 0.95, 0.96 + 0.04 * k); }
}, { snow: 0.8, K: 1.6 });
// S3 1.80 lay down in the forest (wide)
S(T("and", 1.8), "forest", "day", 40, C(V(4.5, 3.4, 6.5), V(0, 0.5, 1), V(3.6, 2.6, 5.4), V(0, 0.4, 1.2)), (t, d) => {
  put(hero, 0, 0, 0, 0);
  const k = eio(seg(t, 0.15, 0.45));
  prone(hero, k); hero.setFace({ eyes: "smug", mouth: "puff" });
  if (k > 0.98) holdRifleProne(hero, heroRifle); else { heroRifle.visible = true; heroRifle.position.set(0.5, 0.06, 0.6); heroRifle.rotation.set(0, 0.3, Math.PI / 2); }
}, {K: 1.05,  snow: 0.8 });
// S4 2.98 thermometer -40
S(T("at", 2.98), "forest", "day", 26, C(V(2.75, 2.1, -1.6), V(2.6, 1.75, -3.08), V(2.7, 1.95, -2.0), V(2.6, 1.6, -3.08)), (t, d) => {
  put(hero, 0, 0, 0, 0); prone(hero, 1); holdRifleProne(hero, heroRifle);
  const th = SETS.forest.userData.therm; th.userData.col.scale.y = lerp(0.545, 0.166, eout(seg(t, 0.05, 0.6)));
}, { snow: 1 });
// S5 4.00 lieutenant walks in and kicks his boot
S(T("his", 4.0), "forest", "day", 36, C(V(-2.6, 0.9, -4.6), V(0, 0.4, -1.1), V(-2.2, 0.8, -4.2), V(0, 0.4, -1.1)), (t, d) => {
  put(hero, 0, 0, 0, 0); prone(hero, 1); holdRifleProne(hero, heroRifle);
  const D = 1.35, wk = seg(t, 0, 0.8), dist = D * (wk < 1 ? lerp(wk, eout(wk), 0.5) : 1);
  const yaw = 0.3, dir = V(Math.sin(yaw), 0, Math.cos(yaw)), E = V(-0.42, 0, -1.45), P = E.clone().addScaledVector(dir, dist - D);
  put(lt, P.x, 0, P.z, yaw);
  walk(lt, dist, { amp: 0.42 * (1 - seg(t, 0.65, 0.2)) });
  const kk = seg(t, 0.82, 0.16), back = seg(t, 0.55, 0.27);
  if (back > 0) { lt.legs[1].rotation.x = lerp(0, 0.7, eio(back)); lt.legs[1].userData.kn.rotation.x = lerp(0.1, 0.9, back); }
  if (kk > 0) { lt.legs[1].rotation.x = lerp(0.7, -0.75, eout(kk)); lt.legs[1].userData.kn.rotation.x = lerp(0.9, 0.05, kk); lt.legs[1].userData.ft.rotation.x = lerp(-0.3, 0.4, kk); }
  if (t > 1.0) { lt.legs[1].rotation.x = lerp(-0.75, 0, seg(t, 1.0, 0.3)); lt.legs[1].userData.kn.rotation.x = 0.05; }
  lt.arms.forEach((a) => (a.rotation.z = a.userData.sx * 0.25));
  const jolt = t > 0.96 ? Math.exp(-(t - 0.96) * 8) * Math.sin((t - 0.96) * 40) * 0.25 : 0;
  hero.legs[1].rotation.z = 0.12 + jolt;
  lt.setFace({ eyes: "angry", brows: "angry", mouth: "frown" }); lt.tint("#c0506a", 0.25);
}, { snow: 1 });
// S6 5.40 "you'll freeze your teeth off" angry close-up
S(T("goes", 5.4), "forest", "day", 30, C(V(-0.2, 2.2, 0.3), V(-0.6, 2.25, -2.3), V(-0.25, 2.25, -0.1), V(-0.6, 2.3, -2.3)), (t, d) => {  put(hero, 0, 0, 0, 0); prone(hero, 1); holdRifleProne(hero, heroRifle);
  put(lt, -0.6, 0, -2.3, 0.15); idle(lt, t, 1.5);
  lt.arms[1].rotation.set(-1.45 + Math.sin(t * 9) * 0.12, 0, 0.3); lt.arms[1].userData.el.rotation.x = -0.2;
  const talk = Math.sin(t * 22) > -0.2;
  const rage = seg(t, 0.2, 1.2);
  lt.setFace({ eyes: "angry", brows: "angry", mouth: talk ? "shout" : "grit" }); lt.tint("#7b3fb0", rage * 0.75);
}, { snow: 1 });
// S7 6.88 "before you see a single Russian" : empty forest
S(T("before"), "forest", "day", 38, C(V(0.6, 1.2, 3.4), V(4, 1.5, 40), V(0.8, 1.2, 5.0), V(5, 1.5, 40)), (t, d) => {
  put(hero, 0, 0, 0, 0); prone(hero, 1); holdRifleProne(hero, heroRifle);
}, {K: 1.25,  snow: 1 });
// S8 8.40 doesn't spit it out : hero front close-up
S(T("but", 8.4), "forest", "day", 28, C(V(0.25, 1.25, 3.9), V(0, 0.75, 1.9), V(0.15, 1.15, 3.5), V(0, 0.75, 1.9)), (t, d) => {
  put(hero, 0, 0, 0, 0); prone(hero, 1); holdRifleProne(hero, heroRifle);
  hero.setFace({ eyes: "smug", brows: "flat", mouth: "puff", look: [0.4, 0] }); hero.head.scale.set(1.15, 0.95, 1.0);
}, { K: 2.5, snow: 1 });
// S9 9.88 mumbles "they won't see me either"
S(T("he", 9.88), "forest", "day", 30, C(V(-1.2, 1.3, 3.6), V(-0.2, 0.8, 1.6), V(-1.0, 1.2, 3.1), V(-0.2, 0.8, 1.6)), (t, d) => {
  put(hero, 0, 0, 0, 0); prone(hero, 1); holdRifleProne(hero, heroRifle);
  const mumb = t > 0.7 && Math.sin(t * 18) > 0;
  hero.setFace({ eyes: "smug", brows: "flat", mouth: mumb ? "mumble" : "puff" }); hero.head.scale.set(1.15, 0.95, 1.0);
  put(lt, -0.9, 0, -1.9, 0.6); idle(lt, t); lt.setFace({ eyes: "angry", brows: "angry", mouth: "frown" }); lt.tint("#7b3fb0", 0.5);
}, { K: 2.5, snow: 1 });
// S10 11.84 Russian army marching into Finland (wide crane)
function army(t, g) {
  for (const a of ARMY) {
    const x = -70 + a.col * 3.2 + t * 2.2 - (a.row % 2) * 1.5, z = -18 + a.row * 3.6 + (a.seed - 0.5) * 0.8;
    a.root.position.set(x, 0, z); a.root.rotation.y = Math.PI / 2;
    gait(a.root, t * 2.2 + a.seed * 1.5, { lean: 0.08 });
  }
  g.userData.tanks.forEach((tk, i) => tk.position.set(-60 + i * 9 + t * 2.2, 0, [-24, 24, -26, 26][i]));
}
S(T("you", 11.84), "plain", "grey", 42, C(V(-385, 14, 30), V(-412, 1, 0), V(-390, 9, 24), V(-410, 1.5, 0)), (t, d) => { army(T("you", 11.84) + t, SETS.plain); }, {K: 1.0,  snow: 0.5 });
// S11 13.60 marching low angle
S(T("marching"), "plain", "grey", 34, C(V(-424, 0.45, 8.5), V(-431, 1.3, -4), V(-421, 0.5, 7.5), V(-427, 1.4, -4)), (t, d) => { army(T("marching") + t, SETS.plain); }, {K: 1.3,  snow: 0.6 });
// S12 14.90 finns only have a few guys hiding in the snow : behind 3 hoods, army far
S(T("the", 14.9), "plain", "grey", 36, C(V(-364.5, 2.2, 3.5), V(-385, 0.4, -0.5), V(-365.5, 1.9, 3.0), V(-385, 0.4, -0.5)), (t, d) => {  army(T("the", 14.9) + t, SETS.plain);
  for (const [c, dx] of [[finn2, -1.6], [finn3, 0], [finn4, 1.6]]) { put(c, -370 + dx * 0.2, -0.1, 1 + dx, -Math.PI / 2); prone(c, 1); proneRest(c); c.setFace({ eyes: "wide", mouth: "grit", sweat: true, look: [0, 0] }); }
}, {K: 1.25,  snow: 0.6 });
// S13 16.30 close: 3 nervous finns
S(T("hiding", 16.3), "plain", "grey", 44, C(V(-375.8, 1.15, 1.2), V(-372, 0.7, 1.0), V(-375.4, 1.1, 0.9), V(-372, 0.7, 1.0)), (t, d) => {  army(T("hiding", 16.3) + t, SETS.plain);
  for (const [c, dx, lk] of [[finn2, -1.6, -0.5], [finn3, 0, 0.3], [finn4, 1.6, 0.6]]) { put(c, -370, -0.1, 1 + dx, -Math.PI / 2); prone(c, 1); proneRest(c); c.setFace({ eyes: "wide", mouth: "grit", brows: "sad", sweat: true, look: [lk, -0.2] }); breathe(c, T("hiding", 16.3) + t, 0.9, dx, 0.6); }
}, { K: 1.0, snow: 0.6 });
// S14 17.80 russian snipers keep finding them: russian behind log, scope glint
S(T("but", 17.8), "forest", "day", 30, C(V(RUS_POS.x - 1.7, 0.95, RUS_POS.z - 4.4), V(RUS_POS.x, 0.7, RUS_POS.z - 1.9), V(RUS_POS.x - 1.4, 0.9, RUS_POS.z - 4.0), V(RUS_POS.x, 0.7, RUS_POS.z - 1.9)), (t, d) => {
  put(rus, RUS_POS.x, 0, RUS_POS.z, Math.PI); prone(rus, 1); holdRifleProne(rus, rusRifle);
  rus.setFace({ eyes: "squint", brows: "angry", mouth: "smirk" });
  rusRifle.userData.lens.material.emissiveIntensity = 0.6 + Math.max(0, Math.sin(t * 6)) * 2;
}, { snow: 0.8, K: 2.0 });
// S15 18.90 a finn breathing gets shot -> helmet flies, X eyes
S(T("finding"), "forest", "day", 32, C(V(-27.6, 1.6, 13.2), V(-30, 0.7, 10), V(-27.9, 1.4, 12.6), V(-30, 0.7, 10)), (t, d) => {
  put(finn2, -30, 0, 8, 0); prone(finn2, 1); proneRest(finn2);
  const hit = 0.55;
  if (t < hit) { finn2.setFace({ eyes: "round", mouth: "smile" }); breathe(finn2, t + 0.5, 0.45, 0, 0.8); }
  else { finn2.setFace({ eyes: "x", mouth: "o" }); const a = t - hit; finn2.hat.position.set(0, a * 3 - a * a * 4, -a * 1.6); finn2.hat.rotation.x = -a * 9; finn2.headG.rotation.x = -1.25 + Math.min(1, a * 6) * 1.0; }
}, { snow: 0.8 });
// S16 19.86 lieutenant plops down next to him
S(T("so", 19.86), "forest", "day", 38, C(V(-0.4, 1.3, 6.2), V(-0.75, 0.5, 1.5), V(-0.5, 1.15, 5.4), V(-0.75, 0.5, 1.5)), (t, d) => {
  put(hero, 0, 0, 0, 0); prone(hero, 1); holdRifleProne(hero, heroRifle); hero.setFace({ eyes: "smug", mouth: "puff", look: [-0.6, 0] });  const k = eio(seg(t, 0.4, 0.4));
  put(lt, LT_P.x, k > 0 ? 0 : 0, LT_P.z, 0);
  if (k <= 0) { lt.root.position.set(-1.5, 0, 0.6); idle(lt, t); }
  prone(lt, k); lt.root.position.y = Math.sin(k * Math.PI) * 0.4;
  if (k > 0.98) holdRifleProne(lt, ltRifle); else ltRifle.visible = false;
  lt.setFace({ eyes: "angry", brows: "angry", mouth: "frown" }); lt.tint("#7b3fb0", 0.35);
  if (k >= 1) breathe(lt, T("so", 19.86) + t, 1.0, 0, 0.7);
}, {K: 1.5,  snow: 0.8 });
// S17 21.86 "just to prove him wrong" smug lieutenant close-up
S(T("just", 21.86), "forest", "day", 28, C(V(-1.2, 0.95, 4.0), V(-1.5, 0.78, 1.8), V(-1.35, 0.92, 3.5), V(-1.5, 0.78, 1.8)), (t, d) => {  put(hero, 0, 0, 0, 0); prone(hero, 1); holdRifleProne(hero, heroRifle); hero.setFace({ eyes: "smug", mouth: "puff" });
  put(lt, LT_P.x, 0, LT_P.z, 0); prone(lt, 1); holdRifleProne(lt, ltRifle);
  lt.setFace({ eyes: "smug", brows: "raise", mouth: "smirk", look: [0.6, 0] });
  breathe(lt, T("just", 21.86) + t, 1.0, 0.2, 0.7);
}, { K: 2.5, snow: 0.8 });
// S18 23.24 ten minutes in, nothing moves: timelapse, snow accumulates
S(T("ten"), "forest", "grey", 36, C(V(2.6, 2.4, 6.5), V(-0.7, 0.5, 1.4)), (t, d) => {
  put(hero, 0, 0, 0, 0); prone(hero, 1); holdRifleProne(hero, heroRifle); hero.setFace({ eyes: "smug", mouth: "puff" });
  put(lt, LT_P.x, 0, LT_P.z, 0); prone(lt, 1); holdRifleProne(lt, ltRifle); lt.setFace({ eyes: "tired", mouth: "flat" });
  breathe(lt, T("ten") + t * 3, 1.0, 0, 0.7);
  const k = seg(t, 0, d); REF.snowcapA.visible = REF.snowcapB.visible = true;
  REF.snowcapA.scale.set(1, 0.1 + k, 1); REF.snowcapB.scale.set(1, 0.1 + k, 1);
}, {K: 1.4,  snow: 1.0, snowSpeed: 3 });
// S19 25.02 lieutenant starts teasing him
S(T("so", 25.02), "forest", "day", 30, C(V(-0.55, 1.05, 4.5), V(-0.7, 0.78, 2.0), V(-0.6, 1.0, 4.1), V(-0.7, 0.78, 2.0)), (t, d) => {
  put(hero, 0, 0, 0, 0); prone(hero, 1); holdRifleProne(hero, heroRifle); hero.setFace({ eyes: "smug", mouth: "puff", look: [0, 0] });
  put(lt, LT_P.x, 0, LT_P.z, 0); prone(lt, 1); holdRifleProne(lt, ltRifle);
  lt.headG.rotation.z = -0.35;
  lt.setFace({ eyes: "smug", brows: Math.sin(t * 12) > 0 ? "up" : "flat", mouth: "grin", look: [0.9, 0] });
  breathe(lt, T("so", 25.02) + t, 0.8, 0, 0.75);
}, { K: 2.3, snow: 0.8 });
// S20 26.66 "enjoying your ice cream?" laughing, big puffs; hero side-eye
S(T("enjoying"), "forest", "day", 26, C(V(-2.3, 0.95, 3.5), V(-1.4, 0.8, 1.8), V(-2.0, 0.9, 3.1), V(-1.3, 0.8, 1.8)), (t, d) => {
  put(hero, 0, 0, 0, 0); prone(hero, 1); holdRifleProne(hero, heroRifle); hero.setFace({ eyes: "squint", brows: "angry", mouth: "puff", look: [-0.8, 0] });
  put(lt, LT_P.x, 0, LT_P.z, 0); prone(lt, 1); holdRifleProne(lt, ltRifle);
  lt.headG.rotation.z = -0.3 + Math.sin(t * 20) * 0.05;
  lt.setFace({ eyes: "happy", mouth: "laugh" });
  puffsList(lt, T("enjoying") + t, [T("enjoying") - 0.2, T("enjoying") + 0.25, T("enjoying") + 0.55, T("enjoying") + 0.8], 0.9);
}, { K: 2.5, snow: 0.8 });
// S21 27.58 russian puts eye to scope
S(T("then", 27.58), "forest", "day", 24, C(V(RUS_POS.x + 1.3, 0.95, RUS_POS.z - 3.4), V(RUS_POS.x - 0.1, 0.75, RUS_POS.z - 1.8), V(RUS_POS.x + 1.0, 0.85, RUS_POS.z - 2.9), V(RUS_POS.x - 0.1, 0.75, RUS_POS.z - 1.8)), (t, d) => {
  put(rus, RUS_POS.x, 0, RUS_POS.z, Math.PI); prone(rus, 1); holdRifleProne(rus, rusRifle);
  rus.setFace({ eyes: t > 0.5 ? "squint" : "round", brows: "angry", mouth: "smirk" });
  put(hero, 0, 0, 0, 0); prone(hero, 1); holdRifleProne(hero, heroRifle);
  put(lt, LT_P.x, 0, LT_P.z, 0); prone(lt, 1); holdRifleProne(lt, ltRifle);
}, { K: 2.4, snow: 0.6 });
// scope POV helper
const SCOPE_EYE = V(RUS_POS.x - 0.22, 0.95, RUS_POS.z - 1.0);
function scopeCam(target) { return { pos: SCOPE_EYE.clone(), look: target }; }
// S22 28.72 scope slides across the trees
S(T("slides"), "forest", "day", 5.5, (u) => scopeCam(V(lerp(-16, -3.5, eio(u)), lerp(1.8, 1.0, u), 0)), (t, d) => {
  put(hero, 0, 0, 0, 0); prone(hero, 1); holdRifleProne(hero, heroRifle);
  put(lt, LT_P.x, 0, LT_P.z, 0); prone(lt, 1); holdRifleProne(lt, ltRifle); lt.setFace({ eyes: "happy", mouth: "laugh" });
  breathe(lt, T("slides") + t, 0.9, 0, 0.75);
}, { scope: true, snow: 0.6 });
// S23 30.20 stops on the lieutenant
S(T("stops"), "forest", "day", 4.2, (u) => { const k = eout(seg(u, 0, 0.35)); return scopeCam(V(lerp(-3.5, -1.5, k) + Math.sin(u * 20) * 0.03 * (1 - k), lerp(1.0, 0.95, k), 1.7)); }, (t, d) => {
  put(hero, 0, 0, 0, 0); prone(hero, 1); holdRifleProne(hero, heroRifle);
  put(lt, LT_P.x, 0, LT_P.z, 0); prone(lt, 1); holdRifleProne(lt, ltRifle); lt.setFace({ eyes: "happy", mouth: "laugh" });
  breathe(lt, T("stops") + t, 0.9, 0, 0.75);
}, { scope: true, snow: 0.6 });
// S24 31.58 "ever see your breath on a cold morning" backlit profile exhale, dawn
S(T("ever", 31.58), "forest", "dawn", 30, C(V(-3.6, 0.9, 2.4), V(-1.5, 0.95, 2.0), V(-3.3, 0.95, 2.6), V(-1.5, 1.05, 2.0)), (t, d) => {  put(lt, LT_P.x, 0, LT_P.z, 0); prone(lt, 1); holdRifleProne(lt, ltRifle); lt.setFace({ eyes: "closed", mouth: "o" });
  puffsList(lt, T("ever", 31.58) + t, [T("ever", 31.58) + 0.15, T("ever", 31.58) + 1.0], 1.3);
  put(hero, 0, 0, 0, 0); prone(hero, 1); holdRifleProne(hero, heroRifle);
}, { K: 2.4, snow: 0.3, sunDir: V(1, 0.35, 0.6) });
// S25 33.36 at minus forty: thermometer again, frozen
S(T("at", 33.36), "forest", "day", 20, C(V(2.62, 1.75, -2.3), V(2.6, 1.55, -3.08), V(2.62, 1.6, -2.45), V(2.6, 1.45, -3.08)), (t, d) => {  SETS.forest.userData.therm.userData.col.scale.y = 0.166;
}, { K: 3.2, snow: 1 });
// S26 34.30 every breath is a little cloud that floats up : tilt up following cloud
S(T("every"), "forest", "day", 34, (u) => ({ pos: V(-4.2, lerp(1.0, 2.6, eio(u)), 4.6), look: V(-1.4, lerp(0.9, 2.8, eio(u)), 2.2) }), (t, d) => {
  put(hero, 0, 0, 0, 0); prone(hero, 1); holdRifleProne(hero, heroRifle);
  put(lt, LT_P.x, 0, LT_P.z, 0); prone(lt, 1); holdRifleProne(lt, ltRifle); lt.setFace({ eyes: "round", mouth: "o" });
  puffsList(lt, T("every") + t, [T("every") - 0.3, T("every") + 0.6, T("every") + 1.4, T("every") + 2.1], 1.2);
}, { snow: 0.6 });
// S27 36.80 "and screams, here I am" : far view from russian side, clouds popping above the bank
S(T("and", 36.8), "forest", "day", 12, C(V(RUS_POS.x - 1.5, 1.6, RUS_POS.z - 6), V(-1.2, 1.4, 1.5), V(RUS_POS.x - 1.6, 1.6, RUS_POS.z - 9), V(-1.2, 1.5, 1.5)), (t, d) => {
  put(hero, 0, 0, 0, 0); prone(hero, 1); holdRifleProne(hero, heroRifle);
  put(lt, LT_P.x, 0, LT_P.z, 0); prone(lt, 1); holdRifleProne(lt, ltRifle); lt.setFace({ eyes: "happy", mouth: "laugh" });
  const t0 = T("and", 36.8); puffsList(lt, t0 + t, [t0 - 0.5, t0 + 0.1, t0 + 0.55, t0 + 0.75, t0 + 0.95, t0 + 1.25], 1.6);
}, {K: 1.0,  snow: 0.6 });
// S28 38.28 DIAGRAM 2D
S(T("but", 38.28), "forest", "day", 30, C(V(0, 2, 6), V(0, 1, 0)), (t, d) => {}, { diagram: true, snow: 0 });
// S29 41.54 "so no cloud ever comes out": hero close, calm exhale nothing
S(T("so", 41.54), "forest", "day", 24, C(V(-1.0, 0.95, 3.7), V(-0.05, 0.75, 1.95), V(-0.75, 0.9, 3.3), V(-0.05, 0.75, 1.95)), (t, d) => {  put(hero, 0, 0, 0, 0); prone(hero, 1); holdRifleProne(hero, heroRifle);
  const ex = Math.sin(t * 3) > 0.3;
  hero.setFace({ eyes: "smug", brows: "flat", mouth: "puff", frost: true }); hero.head.scale.set(ex ? 1.18 : 1.13, 0.95, 1.0);
  put(lt, LT_P.x, 0, LT_P.z, 0); prone(lt, 1); holdRifleProne(lt, ltRifle); lt.setFace({ eyes: "round", mouth: "o" }); breathe(lt, T("so", 41.54) + t, 0.9, 0, 0.7);
}, { K: 2.5, snow: 0.7 });
// S30 43.00 russian sniper staring, grin
S(T("so", 43.0), "forest", "day", 22, C(V(RUS_POS.x - 0.9, 0.82, RUS_POS.z - 3.7), V(RUS_POS.x, 0.74, RUS_POS.z - 1.9), V(RUS_POS.x - 0.7, 0.8, RUS_POS.z - 3.4), V(RUS_POS.x, 0.74, RUS_POS.z - 1.9)), (t, d) => {
  put(rus, RUS_POS.x, 0, RUS_POS.z, Math.PI); prone(rus, 1); holdRifleProne(rus, rusRifle);
  rus.setFace({ eyes: "squint", brows: "angry", mouth: "grin" });
  rusRifle.userData.lens.material.emissiveIntensity = 0.6;
}, { K: 1.6, snow: 0.6 });
// S31 45.86 puff puff puff in scope
const P3 = () => [T("puff", 45.86) - 0.05, T("puff", 46.3) - 0.05, T("puff", 46.66) - 0.05];
S(T("puff", 45.86) - 0.25, "forest", "day", 4.2, (u) => scopeCam(V(-1.5, 1.15 + u * 0.2, 1.8)), (t, d) => {
  put(hero, 0, 0, 0, 0); prone(hero, 1); holdRifleProne(hero, heroRifle);
  put(lt, LT_P.x, 0, LT_P.z, 0); prone(lt, 1); holdRifleProne(lt, ltRifle); lt.setFace({ eyes: "round", mouth: "o" });
  puffsList(lt, T("puff", 45.86) - 0.25 + t, P3(), 0.85);
}, { scope: true, snow: 0.5 });
// S32 47.06 "never even notices the guy right next to him" scope drifts past the white hero
S(T("and", 47.06), "forest", "day", 4.6, (u) => scopeCam(V(lerp(-1.5, -0.35, eio(u)), 1.0, 1.8)), (t, d) => {
  put(hero, 0, 0, 0, 0); prone(hero, 1); holdRifleProne(hero, heroRifle); hero.setFace({ eyes: "smug", mouth: "puff" });
  put(lt, LT_P.x, 0, LT_P.z, 0); prone(lt, 1); holdRifleProne(lt, ltRifle); lt.setFace({ eyes: "round", mouth: "o" });
  breathe(lt, T("and", 47.06) + t, 0.9, 0, 0.8);
}, { scope: true, snow: 0.5 });
// S33 48.24 hero aiming calmly (iron sights), eye squint
S(T("guy", 48.24), "forest", "day", 26, C(V(0.75, 0.9, 3.9), V(0.1, 0.75, 1.8), V(0.55, 0.85, 3.4), V(0.1, 0.75, 1.8)), (t, d) => {
  put(hero, 0, 0, 0, 0); prone(hero, 1); holdRifleProne(hero, heroRifle); hero.setFace({ eyes: "squint", brows: "flat", mouth: "puff", look: [0, 0] });
  put(lt, LT_P.x, 0, LT_P.z, 0); prone(lt, 1); holdRifleProne(lt, ltRifle); breathe(lt, T("guy", 48.24) + t, 0.9, 0, 0.8);
}, { K: 2.5, snow: 0.5 });
// S34 49.46 the russian fires
S(T("the", 49.46), "forest", "day", 26, C(V(RUS_POS.x + 1.5, 0.85, RUS_POS.z - 5.2), V(RUS_POS.x + 0.35, 0.66, RUS_POS.z - 3.0), V(RUS_POS.x + 1.4, 0.83, RUS_POS.z - 5.0), V(RUS_POS.x + 0.35, 0.66, RUS_POS.z - 3.0)), (t, d) => {
  put(rus, RUS_POS.x, 0, RUS_POS.z, Math.PI); prone(rus, 1);
  const a = t - (T("fires") - T("the", 49.46));
  holdRifleProne(rus, rusRifle, 0, a > 0 ? Math.exp(-a * 8) : 0);
  rus.setFace({ eyes: "squint", brows: "angry", mouth: "grit" });
  muzzle(rusRifle, a);
}, { K: 1.3, snow: 0.5, shake: () => T("fires") });
// S35 50.58 lieutenant's helmet goes flying
S(T("the", 50.58), "forest", "day", 32, C(V(-1.0, 1.4, 4.4), V(-1.5, 1.4, 1.8), V(-1.1, 1.8, 4.6), V(-1.5, 1.9, 1.8)), (t, d) => {
  put(hero, 0, 0, 0, 0); prone(hero, 1); holdRifleProne(hero, heroRifle); hero.setFace({ eyes: "squint", mouth: "puff" });
  put(lt, LT_P.x, 0, LT_P.z, 0); prone(lt, 1); holdRifleProne(lt, ltRifle);
  const a = t - 0.05;
  lt.hat.position.set(0, Math.max(0, a) * 2.4, -Math.max(0, a) * 0.6); lt.hat.rotation.set(-a * 7, a * 3, 0);
  lt.setFace({ eyes: "wide", brows: "up", mouth: "o", look: [0, -0.8] });
  REF.spark.visible = a < 0.1; REF.spark.position.copy(lt.headWorld()).add(V(0, 0.6, 0));
}, { snow: 0.5 });
// S36 52.22 but the guy with snow already has him: OTS hero towards russian
S(T("but", 52.22), "forest", "day", 7, C(V(1.15, 1.05, 0.7), V(RUS_POS.x, 0.7, RUS_POS.z - 1.9), V(1.05, 1.0, 1.0), V(RUS_POS.x, 0.7, RUS_POS.z - 1.9)), (t, d) => {
  put(hero, 0, 0, 0, 0); prone(hero, 1); holdRifleProne(hero, heroRifle, 0.12);
  put(rus, RUS_POS.x, 0, RUS_POS.z, Math.PI); prone(rus, 1); holdRifleProne(rus, rusRifle); rus.setFace({ eyes: "wide", brows: "up", mouth: "o" });
}, {K: 1.0,  snow: 0.5 });
// S37 54.82 he pulls the trigger first: hero fires (front 3/4)
S(T("he", 54.82), "forest", "day", 28, C(V(2.1, 0.9, 4.4), V(0.3, 0.6, 2.8), V(2.0, 0.88, 4.3), V(0.3, 0.6, 2.8)), (t, d) => {
  put(hero, 0, 0, 0, 0); prone(hero, 1);
  const a = t - (T("trigger") - T("he", 54.82));
  holdRifleProne(hero, heroRifle, 0.12, a > 0 ? Math.exp(-a * 8) : 0);
  hero.setFace({ eyes: "squint", brows: "angry", mouth: "puff" });
  muzzle(heroRifle, a);
  put(lt, LT_P.x, 0, LT_P.z, 0); prone(lt, 1); lt.hat.visible = false; lt.setFace({ eyes: "wide", mouth: "o" });
}, { K: 1.2, snow: 0.5, shake: () => T("trigger") });
// S38 55.80 russian hit: ushanka flies, faceplant
S(T("by"), "forest", "day", 30, C(V(RUS_POS.x - 1.0, 1.9, RUS_POS.z - 4.6), V(RUS_POS.x, 0.6, RUS_POS.z - 1.0), V(RUS_POS.x - 0.8, 1.7, RUS_POS.z - 4.2), V(RUS_POS.x, 0.55, RUS_POS.z - 1.0)), (t, d) => {
  put(rus, RUS_POS.x, 0, RUS_POS.z, Math.PI); prone(rus, 1);
  const a = Math.max(0, t - 0.05);
  rus.hat.position.set(0, (rus.hat.userData.baseY || 0) + a * 3 - a * a * 3.5, -a * 1.2); rus.hat.rotation.set(-a * 8, 0, a * 2);
  rus.headG.rotation.x = -1.25 + Math.min(1, a * 5) * 1.25;
  rus.setFace({ eyes: "x", mouth: "o" });
  rusRifle.visible = true; rusRifle.position.set(RUS_POS.x + 0.6, 0.1, RUS_POS.z - 1.6); rusRifle.rotation.set(0, Math.PI + 0.6, Math.PI / 2);
}, { K: 1.9, snow: 0.6 });
// S39 56.70 russians had a name for him: night campfire, scared soldiers
S(T("winter"), "camp", "night", 34, C(V(403.5, 2.0, 5.6), V(400, 1.2, 0), V(403.0, 1.7, 4.8), V(400, 1.2, 0)), (t, d) => {
  const seat = [[398.1, 0.3, Math.PI / 2], [401.9, 0.3, -Math.PI / 2], [400, -1.9, 0], [399.3, -1.7, 0.4]];
  camp.forEach((c, i) => { const [x, z, ry] = seat[i]; put(c, x, 0, z, ry); c.rig.position.y = -0.45; c.legs.forEach((l) => { l.rotation.x = -1.4; l.userData.kn.rotation.x = 1.4; }); c.setFace({ eyes: "wide", brows: "sad", mouth: i === 0 ? (Math.sin(t * 16) > 0 ? "o" : "grit") : "grit", sweat: i !== 0, look: [i === 0 ? 0.8 : -0.6, 0] }); c.arms.forEach((a) => a.rotation.x = -0.9); });
}, {K: 1.4,  snow: 0.3, fire: true });
// S40 58.66 "The White Death": hero rises in the blizzard, low heroic angle
S(T("the", 58.66), "forest", "grey", 30, C(V(0.6, 0.35, 5.2), V(0, 1.9, 0.5), V(0.5, 0.3, 4.4), V(0, 2.0, 0.5)), (t, d) => {
  put(hero, 0, 0, 0.6, 0); idle(hero, t, 0.5);
  hero.setFace({ eyes: "smug", brows: "flat", mouth: "flat", frost: true });
  holdRiflePort(hero, heroRifle); REF.bank.visible = false;
}, {K: 1.5,  snow: 1, snowSpeed: 2.2 });
// S41 59.54 lieutenant still digging his helmet out, eye through the hole
S(T("while", 59.54), "forest", "day", 30, (u) => { const k = eio(seg(u, 0.5, 0.25)); return { pos: V(-2.6 + lerp(1.2, 0.15, k), lerp(2.2, 2.05, k), lerp(3.4, 1.7, k)), look: V(-2.6, lerp(0.9, 1.95, k), -2.2) }; }, (t, d) => {
  put(lt, -2.6, 0, -2.4, 0); lt.hat.visible = false; kneel(lt);
  const pull = seg(t, d * 0.5, 0.3);
  lt.root.updateMatrixWorld(true);
  if (pull <= 0) {
    lt.rig.rotation.x = 0.5;
    for (let i = 0; i < 2; i++) { const ph = t * 12 + i * Math.PI; ik(lt, i, lt.root.localToWorld(V((i ? 1 : -1) * 0.25, 0.25 + Math.max(0, Math.sin(ph)) * 0.45, 0.85)), V(i ? 1 : -1, -0.5, 0)); }
    lt.setFace({ eyes: "angry", brows: "angry", mouth: "grit", look: [0, 0.8] }); lt.tint("#7b3fb0", 0.45);
    looseHelmet.visible = true; looseHelmet.position.copy(lt.root.localToWorld(V(0.05, 0.08, 1.0))); looseHelmet.rotation.set(0.5, 0.4, 0.3);
    REF.digSnow.visible = true; REF.digSnow.position.copy(lt.root.localToWorld(V(0, 0.0, 1.0)));
    for (let k = 0; k < 6; k++) { const a = ((t * 2.5 + k / 6) % 1); puffAt(lt.root.localToWorld(V((k % 2 ? 0.4 : -0.4) * a * 2, 0.2 + a * 1.4 - a * a * 1.2, 1.0 - a * 0.6)), a * 0.8, 0.8, 0.35); }
  } else {
    lt.setFace({ eyes: "round", brows: "sad", mouth: "frown", look: [0, 0] }); lt.tint("#7b3fb0", 0.15);
    lt.head.updateMatrixWorld(true);
    const eye = lt.head.localToWorld(V(-0.13, 0.08, 0.47));
    const toCam = V(0.05, 0.08, 1).normalize();
    const holeW = eye.clone().addScaledVector(toCam, lerp(0.7, 0.13, eout(pull)));
    // orient the helmet so its hole faces the camera, then slide it so the hole sits in front of the eye
    const shell = looseHelmet.children[0]; const dirInGroup = HOLE_DIR.clone().applyQuaternion(shell.quaternion);
    looseHelmet.visible = true; looseHelmet.quaternion.setFromUnitVectors(dirInGroup, toCam);
    looseHelmet.position.set(0, 0, 0); looseHelmet.updateMatrixWorld(true);
    const hole0 = looseHole.getWorldPosition(V(0, 0, 0)); // measured with the helmet at the origin
    looseHelmet.position.copy(holeW).sub(hole0);
    holeM.map = pull > 0.85 ? HOLE_EYE : HOLE; holeM.needsUpdate = true;
    looseHelmet.updateMatrixWorld(true);
    ik(lt, 0, looseHelmet.localToWorld(V(-0.55, 0.15, 0.0)), V(-1, -0.6, 0)); ik(lt, 1, looseHelmet.localToWorld(V(0.55, 0.15, 0.0)), V(1, -0.6, 0));
    REF.digSnow.visible = true; REF.digSnow.position.copy(lt.root.localToWorld(V(0, 0.0, 1.0)));
  }
}, { snow: 0.6, K: 1.0 });
// ---------------- DOM overlays ----------------
const capEl = document.getElementById("cap");
const scopeEl = document.getElementById("scope");
const flashEl = document.getElementById("flash");
const diag = document.getElementById("diag"), dg = diag.getContext("2d");
// caption chunks: 1-2 words
const CH_ = [];
{ let i = 0; while (i < W.length) { let w = W[i].w, s = W[i].s, j = i + 1; const clean = (x) => x.replace(/[^a-z']/gi, ""); if (clean(W[i].w).length <= 3 && j < W.length && (clean(W[i].w) + clean(W[j].w)).length <= 9 && !/[.,?!]$/.test(W[i].w)) { w += " " + W[j].w; j++; } CH_.push({ w, s }); i = j; } }
for (let k = 0; k < CH_.length; k++) CH_[k].e = k + 1 < CH_.length ? CH_[k + 1].s : DUR;
function caption(t) {
  let txt = ""; for (const c of CH_) if (t >= c.s && t < c.e) { txt = c.w; break; }
  txt = txt.replace(/\b40\b/, "40");
  if (capEl.textContent !== txt) capEl.textContent = txt;
}
function drawDiagram(t, d) {
  const g = dg, Wd = 1080, Hd = 1920; const u = t / d;
  g.fillStyle = "#f3ecd8"; g.fillRect(0, 0, Wd, Hd);
  g.strokeStyle = "rgba(120,150,190,0.35)"; g.lineWidth = 2; for (let x = 0; x < Wd; x += 60) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, Hd); g.stroke(); } for (let y = 0; y < Hd; y += 60) { g.beginPath(); g.moveTo(0, y); g.lineTo(Wd, y); g.stroke(); }
  const ink = "#1b1720"; g.lineCap = "round"; g.lineJoin = "round";
  const head = (cx, cy, puffed) => {
    g.fillStyle = "#fbf8f1"; g.strokeStyle = ink; g.lineWidth = 10; g.beginPath(); g.arc(cx, cy, 150, 0, 7); g.fill(); g.stroke();
    g.fillStyle = "#fff"; g.lineWidth = 7; g.beginPath(); g.ellipse(cx + 70, cy - 40, 32, 38, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = ink; g.beginPath(); g.arc(cx + 82, cy - 36, 14, 0, 7); g.fill();
    if (puffed) { g.fillStyle = "#e8f4ff"; g.strokeStyle = ink; g.lineWidth = 6; g.beginPath(); g.arc(cx + 120, cy + 60, 36, 0, 7); g.fill(); g.stroke(); g.fillStyle = "#fff"; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(cx + 105 + (i % 3) * 14, cy + 48 + Math.floor(i / 3) * 18, 8, 0, 7); g.fill(); } }
    else { g.fillStyle = "#3a0f16"; g.beginPath(); g.ellipse(cx + 128, cy + 62, 18, 24, 0, 0, 7); g.fill(); }
  };
  const therm = (x, y, val, col) => { g.strokeStyle = ink; g.lineWidth = 6; g.fillStyle = "#fff"; g.beginPath(); g.roundRect(x - 18, y - 170, 36, 190, 18); g.fill(); g.stroke(); g.beginPath(); g.arc(x, y + 30, 32, 0, 7); g.fillStyle = col; g.fill(); g.stroke(); g.fillStyle = col; const h = 150 * val; g.fillRect(x - 9, y + 5 - h, 18, h); g.fillStyle = ink; g.font = "bold 46px 'Comic Sans MS'"; g.textAlign = "center"; };
  const arrow = (x1, y1, x2, y2, col, k) => { g.strokeStyle = col; g.lineWidth = 14; g.setLineDash([26, 20]); g.beginPath(); const xm = lerp(x1, x2, k), ym = lerp(y1, y2, k); g.moveTo(x1, y1); g.lineTo(xm, ym); g.stroke(); g.setLineDash([]); if (k > 0.05) { const a = Math.atan2(y2 - y1, x2 - x1); g.fillStyle = col; g.beginPath(); g.moveTo(xm + Math.cos(a) * 30, ym + Math.sin(a) * 30); g.lineTo(xm + Math.cos(a + 2.4) * 30, ym + Math.sin(a + 2.4) * 30); g.lineTo(xm + Math.cos(a - 2.4) * 30, ym + Math.sin(a - 2.4) * 30); g.fill(); } };
  const cloud = (x, y, s, a) => { g.globalAlpha = a; g.fillStyle = "#ffffff"; g.strokeStyle = ink; g.lineWidth = 7; g.beginPath(); for (const [dx, dy, r] of [[0, 0, 70], [-70, 20, 52], [70, 18, 56], [-30, -46, 50], [40, -40, 54]]) { g.moveTo(x + dx * s + r * s, y + dy * s); g.arc(x + dx * s, y + dy * s, r * s, 0, 7); } g.fill(); g.stroke(); g.globalAlpha = 1; };
  // top row: normal breath -> cloud
  const k1 = clamp(u / 0.3, 0, 1);
  head(250, 560, false); arrow(410, 620, 700, 520, "#d62b2b", eout(k1)); cloud(820, 470, 0.6 + 0.4 * eout(seg(u, 0.18, 0.2)), seg(u, 0.18, 0.1)); therm(560, 870, 0.9, "#d62b2b");
  // bottom row: snow in mouth -> cold breath -> no cloud
  if (u > 0.36) {
    const k2 = seg(u, 0.36, 0.35);
    head(250, 1280, true); arrow(410, 1340, 700, 1240, k2 < 0.5 ? "#d62b2b" : "#2a7fd6", eout(k2)); therm(560, 1590, lerp(0.9, 0.08, seg(u, 0.45, 0.3)), lerp(0, 1, seg(u, 0.45, 0.3)) > 0.5 ? "#2a7fd6" : "#d62b2b");
    const k3 = seg(u, 0.75, 0.12);
    if (k3 > 0) { cloud(820, 1190, 0.7, 0.25 * (1 - k3 * 0.5)); g.strokeStyle = "#d62b2b"; g.lineWidth = 22; g.beginPath(); g.moveTo(720, 1090); g.lineTo(lerp(720, 920, k3), lerp(1090, 1290, k3)); g.stroke(); if (k3 > 0.5) { const k4 = (k3 - 0.5) * 2; g.beginPath(); g.moveTo(920, 1090); g.lineTo(lerp(920, 720, k4), lerp(1090, 1290, k4)); g.stroke(); } }
  }
}
// ---------------- render ----------------
let ready = false;
const _cam = new THREE.Vector3();
function renderAt(t) {
  if (!ready) return;
  t = clamp(t, 0, DUR - 0.001);
  let i = 0; while (i < SH.length - 1 && SH[i + 1].t <= t) i++;
  const sh = SH[i], lt0 = t - sh.t, d = (i < SH.length - 1 ? SH[i + 1].t : DUR) - sh.t;
  for (const k in SETS) SETS[k].visible = k === sh.set;
  for (const c of CH) { c.reset(); c.root.visible = false; }
  for (const r of [heroRifle, rusRifle, ltRifle]) r.visible = false;
  looseHelmet.visible = false; snowball.visible = false; if (REF.bank) REF.bank.visible = true; REF.snowcapA.visible = REF.snowcapB.visible = false; REF.spark.visible = false; REF.digSnow.visible = false;
  holeM.map = HOLE; ltHoleMesh.visible = t > 50.62;
  for (const p of PUFFS) { p.visible = false; } puffN = 0; FLASH.visible = false;
  light(sh.lp);
  SETS.forest.userData.therm.userData.col.scale.y = 0.545;
  // ambient animations
  for (const a of SETS[sh.set].userData.anim || []) a.userData.update(t);
  stars.userData.update(t); auroraG.userData.update(t);
  sh.fn(lt0, d);
  const u = clamp(lt0 / d, 0, 1);
  const cm = sh.cam(u);
  camera.fov = sh.fov; camera.position.copy(cm.pos);
  if (!sh.o.scope && !sh.o.diagram) { const K = sh.o.K ?? 1.9; camera.position.sub(cm.look).multiplyScalar(K).add(cm.look); }
  if (!sh.o.scope) { camera.position.x += Math.sin(t * 1.3) * 0.015; camera.position.y += Math.sin(t * 1.7 + 1) * 0.012; }
  else { camera.position.x += Math.sin(t * 2.1) * 0.004; camera.position.y += Math.sin(t * 2.9) * 0.004; }
  if (sh.o.shake) { const a = t - sh.o.shake(); if (a > 0 && a < 0.4) { const k = (1 - a / 0.4) * 0.06; camera.position.x += Math.sin(a * 90) * k; camera.position.y += Math.cos(a * 77) * k; } }
  if (window.DBGCAM) { const D = window.DBGCAM; camera.position.set(D[0], D[1], D[2]); cm.look = V(D[3], D[4], D[5]); camera.fov = D[6] || 30; }
  camera.lookAt(cm.look); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); skyG.position.copy(camera.position);
  // re-run breathing etc after camera is set is not needed; puffs computed in fn
  sunAt(cm.look, sh.o.sunDir || V(-0.6, 1, -0.45));
  snowfall(t, camera.position, sh.o.snow ?? 0.6, sh.o.snowSpeed || 1);
  // overlays
  scopeEl.style.opacity = sh.o.scope ? 1 : 0;
  diag.style.opacity = sh.o.diagram ? 1 : 0;
  if (sh.o.diagram) drawDiagram(lt0, d);
  else { ink.renderGB(scene, camera); renderer.setRenderTarget(colRT); renderer.render(scene, camera); renderer.setRenderTarget(null); ink.composite(colRT.texture, null); }
  let fl = 0;
  if (sh.o.shake) { const a = t - sh.o.shake(); if (a >= 0 && a < 0.12) fl = 0.55 * (1 - a / 0.12); }
  flashEl.style.opacity = fl;
  caption(t);
}
window.addEventListener("hf-seek", (e) => renderAt(e.detail.time));
window.__renderAt = renderAt;
(async () => {
  SETS.forest = buildForest(); SETS.plain = buildPlain(); SETS.camp = buildCamp();
  // snow caps for the timelapse
  const capG = new THREE.SphereGeometry(0.42, 16, 8, 0, 7, 0, 1.2);
  REF.snowcapA = M(capG, plainSnow); REF.snowcapB = M(capG, plainSnow); scene.add(REF.snowcapA, REF.snowcapB);
  REF.snowcapA.position.set(0, 1.05, 1.85); REF.snowcapB.position.set(LT_P.x, 1.05, LT_P.z + 1.85);
  REF.spark = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); REF.spark.scale.setScalar(0.9); scene.add(REF.spark);
  REF.digSnow = mound(0.7, 0.3, 0.6); scene.add(REF.digSnow);
  await document.fonts.ready;
  ready = true;
  renderAt(window.__hfThreeTime || 0);
  window.__sceneReady && window.__sceneReady();
})();
window.EPDBG = { looseHelmet, looseHole, lt, hero, camera, scene };
// debug contact sheet (preview only)
window.sheet = (ts, w = 260, cams) => { const h = Math.round(w * 16 / 9); let c = document.getElementById("dbg"); if (c) c.remove(); c = document.createElement("canvas"); c.id = "dbg"; c.style.cssText = "position:fixed;left:0;top:0;z-index:99;background:#222"; document.body.appendChild(c); const cols = Math.floor(800 / w); c.width = w * cols; c.height = h * Math.ceil(ts.length / cols); c.style.width = c.width + "px"; c.style.height = c.height + "px"; const g = c.getContext("2d"); ts.forEach((t, i) => { window.DBGCAM = cams ? cams[i] : null; renderAt(t); const dg = document.getElementById("diag"); const src = dg.style.opacity == 1 ? dg : document.getElementById("gl"); const x = (i % cols) * w, y = Math.floor(i / cols) * h; g.drawImage(src, 0, 0, 1080, 1920, x, y, w, h); if (scopeEl.style.opacity == 1) { g.strokeStyle = "#000"; g.lineWidth = 60; g.beginPath(); g.arc(x + w / 2, y + h * 0.46, w * 0.42 + 30, 0, 7); g.stroke(); } g.fillStyle = "#ff0"; g.font = "14px sans-serif"; g.fillText(t + " " + capEl.textContent, x + 3, y + 15); }); window.DBGCAM = null; return "ok"; };
