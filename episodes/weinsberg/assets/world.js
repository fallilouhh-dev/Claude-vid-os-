// Procedural winter world: terrain, trees, rocks, logs, tracks, sky, night, fire, camp, border, tanks.
// Everything is coded (no external models) and deterministic.
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { SimplexNoise } from "three/addons/math/SimplexNoise.js";
import { RoundedBoxGeometry } from "three/addons/RoundedBoxGeometry.js";
import { V, clamp, lerp, rng, ctex, M, woodTex, mat } from "./toon.js";
const SN = new SimplexNoise({ random: rng(1234) });
export const fbm = (x, z, oct = 4) => { let a = 0, f = 1, amp = 1, n = 0; for (let i = 0; i < oct; i++) { a += SN.noise(x * f, z * f) * amp; n += amp; f *= 2.03; amp *= 0.5; } return a / n; };
const C = (h) => new THREE.Color(h);
// colour a geometry with a single colour (+ optional per-vertex function)
function paint(g, col, fn) {
  g = g.index ? g.toNonIndexed() : g;
  const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3), base = C(col), tmp = new THREE.Color();
  for (let i = 0; i < p.count; i++) { tmp.copy(base); if (fn) fn(tmp, p.getX(i), p.getY(i), p.getZ(i), n ? n.getY(i) : 1, i); c[i * 3] = tmp.r; c[i * 3 + 1] = tmp.g; c[i * 3 + 2] = tmp.b; }
  g.setAttribute("color", new THREE.BufferAttribute(c, 3));
  if (g.attributes.uv) g.deleteAttribute("uv");
  return g;
}
const vcMat = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, ...o });
// ================= SNOW GROUND =================
let snowMatCache = null;
export function snowMaterial() {
  if (snowMatCache) return snowMatCache;
  const S = 512;
  const h = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S;
    // tileable: sample on a torus
    const a = u * Math.PI * 2, b = v * Math.PI * 2;
    h[y * S + x] = SN.noise4d(Math.cos(a) * 1.2, Math.sin(a) * 1.2, Math.cos(b) * 1.2, Math.sin(b) * 1.2) * 0.6 + SN.noise4d(Math.cos(a) * 4, Math.sin(a) * 4, Math.cos(b) * 4, Math.sin(b) * 4) * 0.3 + SN.noise4d(Math.cos(a) * 12, Math.sin(a) * 12, Math.cos(b) * 12, Math.sin(b) * 12) * 0.1;
  }
  const col = ctex(S, S, (g) => {
    const img = g.createImageData(S, S);
    for (let i = 0; i < S * S; i++) { const k = h[i]; const r = 222 + k * 16, gg = 230 + k * 12, bb = 243 + k * 6; img.data[i * 4] = r; img.data[i * 4 + 1] = gg; img.data[i * 4 + 2] = clamp(bb, 0, 255); img.data[i * 4 + 3] = 255; }
    g.putImageData(img, 0, 0);
    const r = rng(77); for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(255,255,255,${0.35 + r() * 0.4})`; g.fillRect(r() * S, r() * S, 1.2, 1.2); }
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(150,170,200,${0.1 + r() * 0.12})`; g.fillRect(r() * S, r() * S, 1.5, 1.5); }
  });
  const nrm = new THREE.CanvasTexture((() => {
    const c = document.createElement("canvas"); c.width = c.height = S; const g = c.getContext("2d"); const img = g.createImageData(S, S);    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = y * S + x, dx = h[y * S + ((x + 1) % S)] - h[y * S + ((x - 1 + S) % S)], dy = h[((y + 1) % S) * S + x] - h[((y - 1 + S) % S) * S + x];
      const nx = -dx * 3, ny = -dy * 3, nz = 1, l = Math.hypot(nx, ny, nz);
      img.data[i * 4] = (nx / l * 0.5 + 0.5) * 255; img.data[i * 4 + 1] = (ny / l * 0.5 + 0.5) * 255; img.data[i * 4 + 2] = (nz / l * 0.5 + 0.5) * 255; img.data[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0); return c;
  })());
  for (const t of [col, nrm]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(18, 18); t.anisotropy = 8; }
  snowMatCache = new THREE.MeshStandardMaterial({ map: col, normalMap: nrm, normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.92, color: "#ffffff" });
  return snowMatCache;
}
export function terrain(size, segs, heightFn) {
  const g = new THREE.PlaneGeometry(size, size, segs, segs); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, heightFn(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, snowMaterial()); m.receiveShadow = true; m.userData.noGBInk = true; return m;
}
// drift / snowbank: displaced half ellipsoid with soft wind ridges, closed at the bottom
export function drift(w, h, d, seed = 1) {
  const g = new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const n = 1 + fbm(x * 1.7 + seed, z * 1.7 - seed, 3) * 0.18 + Math.sin(x * 6 + seed) * 0.02; p.setXYZ(i, x * n, y * (0.9 + 0.2 * n), z * n); }
  g.computeVertexNormals(); const m = new THREE.Mesh(g, snowMaterial()); m.scale.set(w, h, d); m.castShadow = true; m.receiveShadow = true; return m;
}
// ================= TREES =================
function tierGeo(rad, ht, seed, snow) {
  const seg = 28;
  const g = new THREE.ConeGeometry(rad, ht, seg, 6, true); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = (ht / 2 - y) / ht; // 0 top .. 1 bottom
    const ang = Math.atan2(z, x), tip = Math.pow(0.5 + 0.5 * Math.cos(ang * 9 + seed), 2);   // 9 branch tips around the skirt
    let s = 1 + (tip * 0.3 + fbm(ang * 2 + seed, y * 0.5 + seed, 2) * 0.12) * k;
    let dy = -tip * k * ht * 0.2 - k * k * ht * 0.1;
    if (snow) { // patchy snow: lower edge follows noise, uncovered parts tuck inside the green
      const cov = 0.45 + 0.5 * (0.5 + 0.5 * fbm(ang * 1.6 + seed * 3, seed, 2));
      if (k > cov) { s *= 0.78; dy -= 0.02; }
      s *= 1 + Math.abs(fbm(x * 3 + seed, z * 3, 2)) * 0.06;
    }
    p.setXYZ(i, x * s, y + dy, z * s);
  }
  g.computeVertexNormals();
  return g;
}
export function pineGeo(seed = 1, h = 7) {
  const r = rng(seed), parts = [];
  const trunk = new THREE.CylinderGeometry(0.1 * h / 7, 0.24 * h / 7, h * 0.42, 10, 4); trunk.translate(0, h * 0.21, 0);
  parts.push(paint(trunk, "#5b3a24", (c, x, y, z) => c.offsetHSL(0, 0, Math.sin(Math.atan2(z, x) * 9 + y * 3) * 0.05)));
  const n = 5 + Math.floor(r() * 2);
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1), rad = lerp(1.75, 0.45, k) * h / 7 * (0.9 + r() * 0.2), ht = lerp(2.0, 1.25, k) * h / 7, y = h * 0.2 + k * h * 0.66;
    const rot = r() * 3;
    const tg = tierGeo(rad, ht, seed * 13 + i, false); tg.rotateY(rot); tg.translate(0, y + ht / 2, 0);
    const top = y + ht;
    parts.push(paint(tg, "#3d7a52", (c, x, yy, z, ny) => { const kk = clamp((top - yy) / ht, 0, 1); c.offsetHSL(0.005 * fbm(x * 2, z * 2, 1), 0.02, 0.05 - kk * 0.09 + fbm(x * 4 + i, z * 4 + yy, 2) * 0.05 + (ny < 0 ? -0.08 : 0)); }));
    const sg = tierGeo(rad * 1.015, ht * 0.97, seed * 13 + i, true); sg.rotateY(rot); sg.translate(0, y + ht / 2 + 0.035, 0);
    parts.push(paint(sg, "#e4ebf4", (c, x, yy, z, ny) => c.offsetHSL(0, 0, (ny < 0.35 ? -0.07 : 0) + fbm(x * 5, z * 5 + yy, 2) * 0.025)));    for (let j = 0; j < 6; j++) { const a = r() * Math.PI * 2, rr = rad * (0.75 + r() * 0.25); const cl = new THREE.IcosahedronGeometry(0.07 + r() * 0.06, 1); cl.scale(1.5, 0.65, 1.5); cl.translate(Math.cos(a) * rr, y + ht * 0.12, Math.sin(a) * rr); parts.push(paint(cl, "#e8eef6")); }
  }
  const tip = new THREE.ConeGeometry(0.14 * h / 7, 0.7 * h / 7, 10); tip.translate(0, h * 0.2 + h * 0.66 + 1.35 * h / 7, 0); parts.push(paint(tip, "#e4ebf4"));
  return mergeGeometries(parts.map((g) => { const x = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(x.attributes)) if (!["position", "normal", "color"].includes(k)) x.deleteAttribute(k); return x; }));
}
const treeMat = vcMat({ roughness: 0.85, side: THREE.DoubleSide });
// forest of instanced pines. list = [{x,z,s,ry}]
export function forest(list, y = () => 0, variants = 6, seed = 10) {
  const g = new THREE.Group(); const geos = Array.from({ length: variants }, (_, i) => pineGeo(seed + i * 7, 7));
  const buckets = geos.map(() => []); list.forEach((t, i) => buckets[i % variants].push(t));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  buckets.forEach((b, i) => {
    if (!b.length) return;
    const im = new THREE.InstancedMesh(geos[i], treeMat, b.length); im.castShadow = true; im.receiveShadow = true;
    b.forEach((t, j) => { q.setFromAxisAngle(V(0, 1, 0), t.ry ?? j * 2.1); s.setScalar(t.s ?? 1); p.set(t.x, y(t.x, t.z) - 0.05, t.z); m4.compose(p, q, s); im.setMatrixAt(j, m4); });
    im.computeBoundingSphere(); g.add(im);
  });
  return g;
}
// birch: white bark with black marks, bare branches with snow
let birchBark = null;
export function birch(h = 7, seed = 3) {
  if (!birchBark) { birchBark = ctex(128, 512, (g, w, hh) => { g.fillStyle = "#ece9e1"; g.fillRect(0, 0, w, hh); const r = rng(5); for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(25,22,20,${0.5 + r() * 0.5})`; const y = r() * hh; g.fillRect(r() * w, y, 10 + r() * 40, 2 + r() * 5); } for (let i = 0; i < 40; i++) { g.fillStyle = "rgba(120,110,100,0.25)"; g.fillRect(0, r() * hh, w, 1); } }); birchBark.wrapS = birchBark.wrapT = THREE.RepeatWrapping; }
  const r = rng(seed), g = new THREE.Group(), bm = new THREE.MeshStandardMaterial({ map: birchBark, roughness: 0.8 });
  const t = M(new THREE.CylinderGeometry(0.09, 0.16, h, 12), bm); t.position.y = h / 2; g.add(t);
  for (let i = 0; i < 14; i++) {
    const y = h * (0.45 + r() * 0.5), a = r() * Math.PI * 2, L = 0.8 + r() * 1.4;
    const pts = [V(0, y, 0), V(Math.cos(a) * L * 0.5, y + L * 0.35, Math.sin(a) * L * 0.5), V(Math.cos(a) * L, y + L * 0.5 + r() * 0.3, Math.sin(a) * L)];
    const br = M(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, 0.025, 5), new THREE.MeshStandardMaterial({ color: "#4a3a30", roughness: 0.9 })); g.add(br);
    const sn = M(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => p.clone().add(V(0, 0.025, 0)))), 8, 0.02, 4), new THREE.MeshStandardMaterial({ color: "#e6ecf4", roughness: 0.9 })); g.add(sn);
  }
  return g;
}
// small snowy spruce bush / sapling cluster
export function bushGeo(seed = 1) {
  const r = rng(seed), parts = [];
  for (let i = 0; i < 7; i++) {
    const s = 0.25 + r() * 0.3, x = (r() - 0.5) * 0.9, z = (r() - 0.5) * 0.9;
    const b = new THREE.IcosahedronGeometry(s, 1); b.scale(1, 0.8, 1); b.translate(x, s * 0.6, z); parts.push(paint(b, "#2e5c40", (c, X, Y, Z, ny) => c.offsetHSL(0, 0, (ny < 0 ? -0.08 : 0) + (r() - 0.5) * 0.05)));
    const cap = new THREE.SphereGeometry(s * 0.92, 12, 6, 0, Math.PI * 2, 0, 1.1); cap.translate(x, s * 0.72, z); parts.push(paint(cap, "#e6ecf4"));
  }
  return mergeGeometries(parts.map((g) => { for (const k of Object.keys(g.attributes)) if (!["position", "normal", "color"].includes(k)) g.deleteAttribute(k); return g; }));
}
export function rockGeo(seed = 1, s = 1) {
  const g = new THREE.IcosahedronGeometry(s, 3); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const n = 1 + fbm(x * 1.3 + seed, y * 1.3 + z, 3) * 0.35; p.setXYZ(i, x * n * 1.2, Math.max(-0.2 * s, y * n * 0.75), z * n); }
  g.computeVertexNormals();
  const rock = paint(g, "#80868f", (c, x, y, z, ny) => { const l = fbm(x * 4, z * 4 + y * 3, 2); c.offsetHSL(0, 0, l * 0.08); if (l > 0.35) c.set("#7d8a5a"); });
  const cap = new THREE.IcosahedronGeometry(s, 3); const cp = cap.attributes.position;
  for (let i = 0; i < cp.count; i++) { const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i); const n = 1 + fbm(x * 1.3 + seed, y * 1.3 + z, 3) * 0.35; cp.setXYZ(i, x * n * 1.24, y > 0.2 * s ? y * n * 0.8 + 0.05 : -9, z * n * 1.04); }
  // drop the bottom triangles of the cap
  const capNI = cap.toNonIndexed(); const q = capNI.attributes.position; const keep = [];
  for (let i = 0; i < q.count; i += 3) if (q.getY(i) > -5 && q.getY(i + 1) > -5 && q.getY(i + 2) > -5) keep.push(i);
  const arr = new Float32Array(keep.length * 9); keep.forEach((i, j) => { for (let k = 0; k < 3; k++) { arr[j * 9 + k * 3] = q.getX(i + k); arr[j * 9 + k * 3 + 1] = q.getY(i + k); arr[j * 9 + k * 3 + 2] = q.getZ(i + k); } });
  const capG = new THREE.BufferGeometry(); capG.setAttribute("position", new THREE.BufferAttribute(arr, 3)); capG.computeVertexNormals();  return mergeGeometries([rock, paint(capG, "#e6ecf4")].map((g) => { for (const k of Object.keys(g.attributes)) if (!["position", "normal", "color"].includes(k)) g.deleteAttribute(k); return g.index ? g.toNonIndexed() : g; }));
}
export function scatter(geo, list, y = () => 0, mat = vcMat()) {
  const im = new THREE.InstancedMesh(geo, mat, list.length); im.castShadow = true; im.receiveShadow = true;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  list.forEach((t, j) => { q.setFromAxisAngle(V(0, 1, 0), t.ry ?? j * 1.7); s.setScalar(t.s ?? 1); p.set(t.x, y(t.x, t.z) + (t.dy ?? 0), t.z); m4.compose(p, q, s); im.setMatrixAt(j, m4); });
  im.computeBoundingSphere(); return im;
}
// bark texture + log with ringed end caps and snow on top
let barkT = null, ringT = null;
function bark() {
  if (!barkT) { barkT = ctex(256, 256, (g, w, h) => { g.fillStyle = "#5e3f28"; g.fillRect(0, 0, w, h); const r = rng(9); for (let i = 0; i < 160; i++) { g.strokeStyle = r() < 0.6 ? "rgba(25,12,5,0.5)" : "rgba(160,120,85,0.3)"; g.lineWidth = 1 + r() * 3; const x = r() * w; g.beginPath(); g.moveTo(x, 0); for (let y = 0; y <= h; y += 16) g.lineTo(x + (r() - 0.5) * 8, y); g.stroke(); } }); barkT.wrapS = barkT.wrapT = THREE.RepeatWrapping; }
  if (!ringT) ringT = ctex(256, 256, (g, w, h) => { g.fillStyle = "#c79a64"; g.fillRect(0, 0, w, h); for (let i = 12; i > 0; i--) { g.strokeStyle = `rgba(110,70,35,${0.35 + (i % 2) * 0.2})`; g.lineWidth = 2; g.beginPath(); g.arc(128 + Math.sin(i) * 3, 128, i * 10, 0, 7); g.stroke(); } g.strokeStyle = "rgba(60,30,10,0.6)"; g.lineWidth = 3; g.beginPath(); g.moveTo(128, 128); g.lineTo(200, 60); g.stroke(); g.fillStyle = "#4a2e1a"; g.beginPath(); g.arc(128, 128, 125, 0, 7); g.lineWidth = 10; g.strokeStyle = "#4a2e1a"; g.stroke(); });
  return { bark: new THREE.MeshStandardMaterial({ map: barkT, roughness: 0.95 }), ring: new THREE.MeshStandardMaterial({ map: ringT, roughness: 0.8 }) };
}
export function log(len = 3, r0 = 0.34) {
  const g = new THREE.Group(), m = bark();
  const l = M(new THREE.CylinderGeometry(r0, r0 * 1.08, len, 20, 1, false), [m.bark, m.ring, m.ring]); l.rotation.z = Math.PI / 2; l.position.y = r0 * 0.85; g.add(l);
  const sg = new THREE.CylinderGeometry(r0 * 1.02, r0 * 1.1, len * 0.96, 20, 1, false, Math.PI / 2 - 0.95, 1.9); const sp = sg.attributes.position; for (let i = 0; i < sp.count; i++) sp.setY(i, sp.getY(i)); sg.computeVertexNormals();
  const s = M(sg, new THREE.MeshStandardMaterial({ color: "#e6ecf4", roughness: 0.9 })); s.rotation.z = Math.PI / 2; s.position.y = r0 * 0.88; s.scale.set(1.06, 1, 1.0); g.add(s);
  const knot = M(new THREE.CylinderGeometry(0.06, 0.08, 0.25, 8), m.bark); knot.position.set(len * 0.2, r0 * 1.4, 0.1); knot.rotation.z = -0.6; g.add(knot);
  g.userData.prop = true; return g;
}
export function stump(r0 = 0.35, h = 0.5) {
  const g = new THREE.Group(), m = bark();
  const s = M(new THREE.CylinderGeometry(r0, r0 * 1.25, h, 18), [m.bark, m.ring, m.ring]); s.position.y = h / 2; g.add(s);
  const cap = M(new THREE.SphereGeometry(r0 * 1.02, 18, 8, 0, Math.PI * 2, 0, 1.1), new THREE.MeshStandardMaterial({ color: "#e6ecf4", roughness: 0.9 })); cap.scale.y = 0.45; cap.position.y = h - 0.02; g.add(cap);
  return g;
}
// footprints / ski tracks draped on terrain
let printT = null;
export function footprints(path, y = () => 0, step = 0.55, seed = 1) {
  if (!printT) printT = ctex(64, 128, (g) => { const gr = g.createRadialGradient(32, 64, 4, 32, 64, 30); gr.addColorStop(0, "rgba(120,140,175,0.55)"); gr.addColorStop(0.7, "rgba(150,170,200,0.35)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.beginPath(); g.ellipse(32, 64, 26, 56, 0, 0, 7); g.fill(); g.fillStyle = "rgba(255,255,255,0.6)"; g.beginPath(); g.ellipse(36, 30, 18, 8, 0, 0, 7); g.fill(); });
  const curve = new THREE.CatmullRomCurve3(path); const L = curve.getLength(), n = Math.floor(L / step);
  const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.22, 0.36).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: printT, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -4 }), n);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = V(1, 1, 1);
  for (let i = 0; i < n; i++) { const u = i / n, p = curve.getPointAt(u), t = curve.getTangentAt(u); const side = (i % 2 ? 1 : -1) * 0.13; const nx = -t.z, nz = t.x; const P = V(p.x + nx * side, 0, p.z + nz * side); P.y = y(P.x, P.z) + 0.02; q.setFromAxisAngle(V(0, 1, 0), Math.atan2(t.x, t.z)); m4.compose(P, q, s); im.setMatrixAt(i, m4); }
  im.receiveShadow = true; return im;
}
export function skiTracks(path, y = () => 0) {
  const g = new THREE.Group(); const curve = new THREE.CatmullRomCurve3(path); const N = 200;
  for (const side of [-0.13, 0.13]) {
    const pos = [], idx = [];
    for (let i = 0; i <= N; i++) { const u = i / N, p = curve.getPointAt(u), t = curve.getTangentAt(u), nx = -t.z, nz = t.x; for (const w of [-0.045, 0.045]) { const x = p.x + nx * (side + w), z = p.z + nz * (side + w); pos.push(x, y(x, z) + 0.015, z); } if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    g.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: "#b9c8dc", roughness: 1, transparent: true, opacity: 0.8, polygonOffset: true, polygonOffsetFactor: -4, side: THREE.DoubleSide })));
  }
  return g;
}
// glitter on the snow (camera-facing twinkles)
export function glitter(n, area, y = () => 0, seed = 5) {
  const r = rng(seed), pos = new Float32Array(n * 3), ph = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = area.x0 + r() * (area.x1 - area.x0), z = area.z0 + r() * (area.z1 - area.z0); pos[i * 3] = x; pos[i * 3 + 1] = y(x, z) + 0.03; pos[i * 3 + 2] = z; ph[i] = r() * 100; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("ph", new THREE.BufferAttribute(ph, 1));
  const m = new THREE.ShaderMaterial({ uniforms: { t: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float ph; uniform float t; varying float a; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); a = pow(max(0.0, sin(t*2.3 + ph)), 18.0); gl_PointSize = (2.0 + 5.0*a) * clamp(18.0 / -mv.z, 0.4, 3.0); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float a; void main(){ vec2 d = gl_PointCoord - 0.5; float s = max(0.0, 1.0 - (abs(d.x)+abs(d.y))*3.0) + max(0.0, 1.0 - length(d)*4.0); gl_FragColor = vec4(vec3(1.0,0.98,0.92), s * a); }` });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.userData.update = (t) => (m.uniforms.t.value = t); return p;
}
// ================= SKY =================
export function skyDome() {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: C("#6f9fd8") }, mid: { value: C("#bcd5ee") }, hor: { value: C("#eef3f8") }, sunDir: { value: V(0.4, 0.3, -1).normalize() }, sunCol: { value: C("#fff3d6") }, sunAmt: { value: 1 }, night: { value: 0 } },
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }`,
    fragmentShader: `uniform vec3 top, mid, hor, sunDir, sunCol; uniform float sunAmt, night; varying vec3 vD;
      void main(){ float h = clamp(vD.y, -0.2, 1.0); vec3 c = h < 0.18 ? mix(hor, mid, smoothstep(-0.02, 0.18, h)) : mix(mid, top, smoothstep(0.18, 0.75, h));
        float s = max(0.0, dot(normalize(vD), normalize(sunDir)));
        c += sunCol * (pow(s, 600.0) * 2.5 + pow(s, 12.0) * 0.35) * sunAmt;
        gl_FragColor = vec4(c, 1.0); }` });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(500, 48, 24), m); mesh.renderOrder = -10; mesh.frustumCulled = false; mesh.userData.noGB = true;
  return mesh;
}
export const SKIES = {
  day: { top: "#5f93d4", mid: "#b5cfec", hor: "#eef3f8", sun: "#fff3d6", sunAmt: 1 },
  grey: { top: "#9fb2c8", mid: "#c9d4e0", hor: "#e3e8ee", sun: "#ffffff", sunAmt: 0.25 },
  dawn: { top: "#6d86c2", mid: "#e9b9a2", hor: "#ffd9b5", sun: "#ffcf8f", sunAmt: 1.4 },
  night: { top: "#03061a", mid: "#0c1738", hor: "#1d2f55", sun: "#bcd0ff", sunAmt: 0 },
};
export function setSky(dome, k, sunDir) { const s = SKIES[k], u = dome.material.uniforms; u.top.value.set(s.top); u.mid.value.set(s.mid); u.hor.value.set(s.hor); u.sunCol.value.set(s.sun); u.sunAmt.value = s.sunAmt; if (sunDir) u.sunDir.value.copy(sunDir).normalize(); }
// painted cartoon clouds on far billboards
export function clouds(n = 14, R = 380, seed = 3) {
  const g = new THREE.Group(), r = rng(seed);
  const tex = [0, 1, 2].map((v) => ctex(512, 256, (c, w, h) => {
    const rr = rng(seed + v * 9);
    const blobs = Array.from({ length: 9 }, () => [60 + rr() * 390, 120 + rr() * 60, 40 + rr() * 70]);
    for (const [x, y, s] of blobs) { const gr = c.createRadialGradient(x, y - s * 0.3, s * 0.2, x, y, s); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.75, "rgba(242,246,252,0.98)"); gr.addColorStop(1, "rgba(220,230,245,0)"); c.fillStyle = gr; c.beginPath(); c.arc(x, y, s, 0, 7); c.fill(); }
    c.globalCompositeOperation = "source-atop"; const sh = c.createLinearGradient(0, 100, 0, 250); sh.addColorStop(0, "rgba(0,0,0,0)"); sh.addColorStop(1, "rgba(120,140,175,0.45)"); c.fillStyle = sh; c.fillRect(0, 0, w, h);
  }));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r() * 0.3, el = 0.12 + r() * 0.25;
    const s = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.5), new THREE.MeshBasicMaterial({ map: tex[i % 3], transparent: true, depthWrite: false, fog: false }));
    s.position.set(Math.cos(a) * R, Math.sin(el) * R, Math.sin(a) * R); s.lookAt(0, s.position.y * 0.6, 0); s.scale.setScalar(110 + r() * 90); s.userData.noGB = true; s.renderOrder = -9; g.add(s);
  }
  g.userData.tint = (col, op) => g.children.forEach((c) => { c.material.color.set(col); c.material.opacity = op; });
  return g;
}
// distant mountain ridges (two layers, aerial perspective)
export function mountains(R = 300, seed = 2) {
  const g = new THREE.Group();
  [[R, "#9fb3cc", 38, 0.0], [R * 0.8, "#b9c9dc", 26, 1.3]].forEach(([rad, col, hgt, off], L) => {
    const N = 200, pos = [], idx = [];
    for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2, hh = (0.35 + 0.65 * Math.abs(fbm(Math.cos(a) * 2 + off, Math.sin(a) * 2 + seed, 4))) * hgt; const x = Math.cos(a) * rad, z = Math.sin(a) * rad; pos.push(x, -2, z, x, hh, z); if (i < N) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    // snow caps via vertex colour
    const c = new Float32Array((N + 1) * 6); for (let i = 0; i <= N; i++) { const top = C(L ? "#e9eff6" : "#dfe7f1"), bot = C(col); c.set([bot.r, bot.g, bot.b, top.r, top.g, top.b], i * 6); }
    geo.setAttribute("color", new THREE.BufferAttribute(c, 3));
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false })); m.userData.noGB = true; m.renderOrder = -8; g.add(m);
  });
  g.userData.tint = (col) => g.children.forEach((c) => c.material.color.set(col));
  return g;
}
// ================= NIGHT =================
export function stars(n = 2600, R = 450, seed = 8) {
  const r = rng(seed), pos = new Float32Array(n * 3), ph = new Float32Array(n), sz = new Float32Array(n);
  for (let i = 0; i < n; i++) { const u = r(), v = r() * 0.95 + 0.05; const th = u * Math.PI * 2, el = Math.asin(v); pos.set([Math.cos(th) * Math.cos(el) * R, Math.sin(el) * R, Math.sin(th) * Math.cos(el) * R], i * 3); ph[i] = r() * 50; sz[i] = r() < 0.05 ? 4 + r() * 3 : 1.2 + r() * 2; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("ph", new THREE.BufferAttribute(ph, 1)); g.setAttribute("sz", new THREE.BufferAttribute(sz, 1));
  const m = new THREE.ShaderMaterial({ uniforms: { t: { value: 0 } }, transparent: true, depthWrite: false, fog: false,
    vertexShader: `attribute float ph; attribute float sz; uniform float t; varying float a; void main(){ a = 0.65 + 0.35 * sin(t * 3.0 + ph); gl_PointSize = sz; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p; }`,
    fragmentShader: `varying float a; void main(){ vec2 d = gl_PointCoord - 0.5; float s = max(0.0, 1.0 - length(d) * 2.2); s += max(0.0, 1.0 - abs(d.x) * 12.0) * max(0.0, 1.0 - abs(d.y) * 2.0) * 0.5 + max(0.0, 1.0 - abs(d.y) * 12.0) * max(0.0, 1.0 - abs(d.x) * 2.0) * 0.5; gl_FragColor = vec4(vec3(0.92, 0.95, 1.0), s * a); }` });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = -9; p.userData.update = (t) => (m.uniforms.t.value = t); return p;
}
export function moon() {
  const g = new THREE.Group();
  const t = ctex(256, 256, (c, w, h) => { c.fillStyle = "#e9e6da"; c.fillRect(0, 0, w, h); const r = rng(11); for (let i = 0; i < 40; i++) { const x = r() * w, y = r() * h, s = 4 + r() * 20; c.fillStyle = "rgba(150,145,135,0.35)"; c.beginPath(); c.arc(x, y, s, 0, 7); c.fill(); c.strokeStyle = "rgba(255,255,250,0.5)"; c.lineWidth = 2; c.beginPath(); c.arc(x - 1, y - 1, s, 3.6, 5.6); c.stroke(); } });
  const m = new THREE.Mesh(new THREE.SphereGeometry(9, 32, 24), new THREE.MeshBasicMaterial({ map: t, fog: false })); g.add(m);
  const glowT = ctex(256, 256, (c) => { const gr = c.createRadialGradient(128, 128, 30, 128, 128, 128); gr.addColorStop(0, "rgba(220,230,255,0.6)"); gr.addColorStop(1, "rgba(220,230,255,0)"); c.fillStyle = gr; c.fillRect(0, 0, 256, 256); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); s.scale.setScalar(70); g.add(s);
  g.traverse((o) => (o.userData.noGB = true)); return g;
}
export function aurora(R = 260) {
  const g = new THREE.Group(); const mats = [];
  for (let k = 0; k < 3; k++) {
    const N = 160, pos = [], uv = [], idx = [];
    for (let i = 0; i <= N; i++) { const a = -1.2 + (i / N) * 2.4 + k * 0.4, rad = R + k * 25 + Math.sin(i * 0.11 + k) * 18; const x = Math.cos(a) * rad, z = -Math.abs(Math.sin(a)) * rad - 60; pos.push(x, 40 + k * 8, z, x, 120 + k * 15 + Math.sin(i * 0.2 + k) * 12, z); uv.push(i / N, 0, i / N, 1); if (i < N) { const j = i * 2; idx.push(j, j + 2, j + 1, j + 1, j + 2, j + 3); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
    const m = new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, k: { value: k } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,      fragmentShader: `uniform float t; uniform float k; varying vec2 vUv;
        void main(){ float curtain = 0.55 + 0.45 * sin(vUv.x * 60.0 + t * 0.8 + k * 3.0) * sin(vUv.x * 17.0 - t * 0.5);
          float fadeY = smoothstep(0.0, 0.15, vUv.y) * (1.0 - smoothstep(0.35, 1.0, vUv.y));
          float ends = smoothstep(0.0, 0.15, vUv.x) * (1.0 - smoothstep(0.85, 1.0, vUv.x));
          vec3 c = mix(vec3(0.15, 1.0, 0.55), vec3(0.55, 0.3, 1.0), smoothstep(0.35, 1.0, vUv.y));
          gl_FragColor = vec4(c, curtain * fadeY * ends * 0.55); }` });
    mats.push(m); const mesh = new THREE.Mesh(geo, m); mesh.userData.noGB = true; mesh.renderOrder = -8; g.add(mesh);
  }
  g.userData.update = (t) => mats.forEach((m) => (m.uniforms.t.value = t)); return g;
}
// ================= FIRE / CAMP =================
export function campfire() {
  const g = new THREE.Group(); const m = bark();
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; const st = M(new THREE.DodecahedronGeometry(0.16, 1), new THREE.MeshStandardMaterial({ color: "#6f747c", roughness: 0.9 })); st.position.set(Math.cos(a) * 0.75, 0.08, Math.sin(a) * 0.75); st.scale.set(1.2, 0.8, 1); g.add(st); }
  for (let i = 0; i < 6; i++) { const l = M(new THREE.CylinderGeometry(0.07, 0.09, 1.1, 10), [m.bark, m.ring, m.ring]); l.rotation.set(Math.PI / 2 - 0.45, (i / 6) * Math.PI * 2, 0, "YXZ"); l.position.y = 0.25; g.add(l); }
  const embers = M(new THREE.CircleGeometry(0.55, 24), new THREE.MeshBasicMaterial({ color: "#ff5a1a" })); embers.rotation.x = -Math.PI / 2; embers.position.y = 0.04; g.add(embers);
  const fireT = ctex(128, 256, (c, w, h) => { const gr = c.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, "rgba(255,240,180,1)"); gr.addColorStop(0.35, "rgba(255,170,40,0.95)"); gr.addColorStop(0.75, "rgba(255,70,10,0.6)"); gr.addColorStop(1, "rgba(255,40,0,0)"); c.fillStyle = gr; c.beginPath(); c.moveTo(w / 2, 0); c.quadraticCurveTo(w, h * 0.55, w * 0.8, h); c.lineTo(w * 0.2, h); c.quadraticCurveTo(0, h * 0.55, w / 2, 0); c.fill(); });
  const flames = []; for (let i = 0; i < 7; i++) { const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: fireT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); f.center.set(0.5, 0); g.add(f); flames.push(f); }
  const emT = ctex(32, 32, (c) => { const gr = c.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, "rgba(255,220,120,1)"); gr.addColorStop(1, "rgba(255,100,0,0)"); c.fillStyle = gr; c.fillRect(0, 0, 32, 32); });
  const sparks = []; for (let i = 0; i < 40; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: emT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.setScalar(0.06); g.add(s); sparks.push(s); }
  const light = new THREE.PointLight("#ff9a3c", 30, 16, 1.6); light.position.y = 1.0; light.castShadow = false; g.add(light);
  g.traverse((o) => { if (o.isSprite) o.userData.noGB = true; });
  g.userData.update = (t) => {
    flames.forEach((f, i) => { const a = (i / flames.length) * Math.PI * 2; f.position.set(Math.cos(a) * 0.16 * (i % 2), 0.05, Math.sin(a) * 0.16 * (i % 2)); const s = 0.9 + Math.sin(t * (9 + i) + i * 2) * 0.18 + Math.sin(t * 23 + i) * 0.08; f.scale.set(0.55 * s, (1.2 + (i % 3) * 0.25) * s, 1); f.material.rotation = Math.sin(t * 5 + i) * 0.12; });
    const r = rng(3); sparks.forEach((s, i) => { const ph = r(), sp = 0.6 + r() * 0.8, a = ((t * sp + ph) % 1.6) / 1.6; s.position.set(Math.sin(i * 3 + t * 2) * 0.25 * a + (r() - 0.5) * 0.3, 0.3 + a * 3.2, Math.cos(i * 5 + t) * 0.25 * a + (r() - 0.5) * 0.3); s.material.opacity = (1 - a) * (a > 0.03 ? 1 : 0); });
    light.intensity = 26 + Math.sin(t * 17) * 5 + Math.sin(t * 7.3) * 4;
  };
  return g;
}
export function tent(seed = 1) {
  const g = new THREE.Group();
  const t = ctex(256, 256, (c, w, h) => { c.fillStyle = "#5b6440"; c.fillRect(0, 0, w, h); const r = rng(seed); for (let i = 0; i < 4000; i++) { c.fillStyle = `rgba(0,0,0,${r() * 0.12})`; c.fillRect(r() * w, r() * h, 2, 2); } c.strokeStyle = "rgba(0,0,0,0.3)"; c.lineWidth = 3; for (let x = 32; x < w; x += 64) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } c.fillStyle = "rgba(60,40,25,0.5)"; c.fillRect(0, h - 30, w, 30); });
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, side: THREE.DoubleSide });
  // ridge tent: triangular prism, closed back, open door flap in front
  const sh = new THREE.Shape(); sh.moveTo(-1.6, 0); sh.lineTo(0, 2.1); sh.lineTo(1.6, 0); sh.lineTo(-1.6, 0);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 3.2, bevelEnabled: false }); geo.translate(0, 0, -1.6);
  g.add(M(geo, m));
  const door = M(new THREE.ShapeGeometry((() => { const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.lineTo(0, 1.5); s.lineTo(0.5, 0); return s; })()), new THREE.MeshStandardMaterial({ color: "#1a1a14", roughness: 1 })); door.position.z = 1.61; g.add(door);
  const snow = M(new THREE.BoxGeometry(0.5, 0.12, 3.3), new THREE.MeshStandardMaterial({ color: "#e6ecf4", roughness: 0.9 })); snow.position.y = 2.05; g.add(snow);
  const ropeM = new THREE.MeshStandardMaterial({ color: "#c9b78f", roughness: 1 });
  for (const sx of [-1, 1]) for (const sz of [-1.5, 1.5]) { const a = V(sx * 0.9, 1.25, sz), b = V(sx * 2.6, 0, sz * 1.15); const r = M(new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 1, 0.012, 4), ropeM); g.add(r); const peg = M(new THREE.CylinderGeometry(0.03, 0.01, 0.3, 6), new THREE.MeshStandardMaterial({ color: "#6b4a30" })); peg.position.copy(b).add(V(0, 0.05, 0)); peg.rotation.z = sx * 0.4; g.add(peg); }
  g.userData.prop = true; return g;
}
export function crate(label = "", seed = 2) {
  const t = ctex(256, 256, (c, w, h) => { c.drawImage(woodTex("#8a6a42", seed).image, 0, 0, w, h); c.strokeStyle = "rgba(40,25,10,0.7)"; c.lineWidth = 8; c.strokeRect(6, 6, w - 12, h - 12); c.beginPath(); c.moveTo(6, 6); c.lineTo(w - 6, h - 6); c.stroke(); if (label) { c.fillStyle = "rgba(20,20,20,0.85)"; c.font = "bold 48px sans-serif"; c.textAlign = "center"; c.fillText(label, w / 2, h / 2 + 16); } });
  const b = M(new RoundedBoxGeometry(0.9, 0.55, 0.6, 2, 0.02), new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 }));
  const g = new THREE.Group(); b.position.y = 0.275; g.add(b);
  const s = M(new RoundedBoxGeometry(0.88, 0.07, 0.58, 2, 0.03), new THREE.MeshStandardMaterial({ color: "#e6ecf4" })); s.position.y = 0.58; g.add(s);
  g.userData.prop = true; return g;
}
export function lantern() {
  const g = new THREE.Group(); const metal = new THREE.MeshStandardMaterial({ color: "#2b2b2b", metalness: 0.6, roughness: 0.4 });
  const post = M(new THREE.CylinderGeometry(0.05, 0.06, 2.2, 8), new THREE.MeshStandardMaterial({ map: woodTex("#6b4a30", 4) })); post.position.y = 1.1; g.add(post);
  const arm = M(new THREE.BoxGeometry(0.5, 0.05, 0.05), metal); arm.position.set(0.22, 2.1, 0); g.add(arm);
  const cage = M(new THREE.CylinderGeometry(0.1, 0.12, 0.26, 10, 1, true), metal); cage.position.set(0.42, 1.88, 0); g.add(cage);
  const glass = M(new THREE.CylinderGeometry(0.085, 0.1, 0.24, 12), new THREE.MeshBasicMaterial({ color: "#ffd27a" })); glass.position.set(0.42, 1.88, 0); g.add(glass);
  const top = M(new THREE.ConeGeometry(0.14, 0.1, 10), metal); top.position.set(0.42, 2.05, 0); g.add(top);
  const L = new THREE.PointLight("#ffc06a", 6, 7, 1.8); L.position.set(0.42, 1.88, 0.05); g.add(L);
  g.userData.prop = true; return g;
}
export function kettleTripod() {
  const g = new THREE.Group(); const metal = new THREE.MeshStandardMaterial({ color: "#2a2a2a", metalness: 0.5, roughness: 0.5 });
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; const l = M(new THREE.CylinderGeometry(0.025, 0.025, 2.0, 6), new THREE.MeshStandardMaterial({ map: woodTex("#5a3b26", 6) })); l.position.set(Math.cos(a) * 0.45, 0.95, Math.sin(a) * 0.45); l.lookAt(0, 2.0, 0); l.rotateX(Math.PI / 2); g.add(l); }
  const pot = M(new THREE.SphereGeometry(0.22, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.6), metal); pot.rotation.x = Math.PI; pot.position.y = 1.05; g.add(pot);
  const lid = M(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 18), metal); lid.position.y = 1.08; g.add(lid);
  const chain = M(new THREE.CylinderGeometry(0.008, 0.008, 0.75, 4), metal); chain.position.y = 1.5; g.add(chain);
  g.userData.prop = true; return g;
}
export function rifleStack(rifleFn) { const g = new THREE.Group(); for (let i = 0; i < 3; i++) { const r = rifleFn(false); const a = (i / 3) * Math.PI * 2; r.position.set(Math.cos(a) * 0.25, 0.75, Math.sin(a) * 0.25); r.rotation.set(-Math.PI / 2 + 0.28, 0, 0); r.rotation.y = -a + Math.PI / 2; const w = new THREE.Group(); w.add(r); g.add(w); r.rotation.order = "YXZ"; r.rotation.set(-Math.PI / 2 + 0.3, -a - Math.PI / 2, 0); } g.userData.prop = true; return g; }
// ================= BORDER / ARMY =================
export function barbedWire(len = 30, seed = 1) {
  const g = new THREE.Group(); const wood = new THREE.MeshStandardMaterial({ map: woodTex("#5a3b26", 8), roughness: 0.9 }); const wireM = new THREE.MeshStandardMaterial({ color: "#5c5c5c", metalness: 0.6, roughness: 0.5 });
  const r = rng(seed);
  for (let x = -len / 2; x <= len / 2; x += 3) { const p = M(new THREE.CylinderGeometry(0.06, 0.07, 1.4, 7), wood); p.position.set(x, 0.6, 0); p.rotation.z = (r() - 0.5) * 0.12; g.add(p); const c = M(new THREE.SphereGeometry(0.08, 8, 5, 0, 7, 0, 1.2), new THREE.MeshStandardMaterial({ color: "#e6ecf4" })); c.position.set(x, 1.3, 0); g.add(c); }
  for (const h of [0.35, 0.7, 1.05]) {
    const pts = []; for (let x = -len / 2; x <= len / 2; x += 0.5) pts.push(V(x, h - Math.abs(Math.sin(x / 3 * Math.PI)) * 0.08, 0));
    g.add(M(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 2, 0.008, 4), wireM));
    for (let x = -len / 2; x < len / 2; x += 0.35) { const b = M(new THREE.OctahedronGeometry(0.025, 0), wireM); b.position.set(x, h - Math.abs(Math.sin(x / 3 * Math.PI)) * 0.08, 0); b.scale.set(1, 1, 2); b.rotation.y = x * 7; g.add(b); }
  }
  g.userData.prop = true; return g;
}
export function tank(seed = 1) {
  const g = new THREE.Group();
  const camo = ctex(512, 256, (c, w, h) => { c.fillStyle = "#4f5a34"; c.fillRect(0, 0, w, h); const r = rng(seed); for (let i = 0; i < 6000; i++) { c.fillStyle = `rgba(0,0,0,${r() * 0.1})`; c.fillRect(r() * w, r() * h, 3, 3); } for (let i = 0; i < 40; i++) { c.fillStyle = "rgba(240,244,248,0.85)"; c.beginPath(); c.ellipse(r() * w, r() * h, 10 + r() * 40, 6 + r() * 20, r() * 3, 0, 7); c.fill(); } c.strokeStyle = "rgba(0,0,0,0.35)"; c.lineWidth = 2; for (let x = 20; x < w; x += 60) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let x = 10; x < w; x += 30) for (let y = 10; y < h; y += 60) { c.fillStyle = "rgba(0,0,0,0.4)"; c.beginPath(); c.arc(x, y, 2.5, 0, 7); c.fill(); } });
  const olive = new THREE.MeshStandardMaterial({ map: camo, roughness: 0.75, metalness: 0.2 }), dark = new THREE.MeshStandardMaterial({ color: "#262822", roughness: 0.7, metalness: 0.3 }), rubber = new THREE.MeshStandardMaterial({ color: "#1c1c1a", roughness: 0.9 });
  const hull = M(new RoundedBoxGeometry(2.4, 0.85, 4.6, 3, 0.12), olive); hull.position.y = 0.95; g.add(hull);
  const glacis = M(new RoundedBoxGeometry(2.3, 0.5, 0.9, 3, 0.1), olive); glacis.position.set(0, 1.15, 2.35); glacis.rotation.x = 0.6; g.add(glacis);
  for (const sx of [-1, 1]) {
    // track loop as instanced links along a rounded rectangle
    const path = new THREE.CurvePath(); const L = 2.3, R = 0.42;
    path.add(new THREE.LineCurve3(V(0, R * 2, -L), V(0, R * 2, L))); path.add(new THREE.EllipseCurve(0, 0, R, R, Math.PI / 2, -Math.PI / 2, true) && new THREE.CatmullRomCurve3([V(0, R * 2, L), V(0, R * 1.7, L + R * 0.7), V(0, R, L + R), V(0, R * 0.3, L + R * 0.7), V(0, 0, L)]));
    path.add(new THREE.LineCurve3(V(0, 0, L), V(0, 0, -L))); path.add(new THREE.CatmullRomCurve3([V(0, 0, -L), V(0, R * 0.3, -L - R * 0.7), V(0, R, -L - R), V(0, R * 1.7, -L - R * 0.7), V(0, R * 2, -L)]));
    const n = 70, link = new THREE.InstancedMesh(new RoundedBoxGeometry(0.6, 0.08, 0.16, 2, 0.02), rubber, n); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (let i = 0; i < n; i++) { const u = i / n, p = path.getPointAt(u), t = path.getTangentAt(u); q.setFromUnitVectors(V(0, 0, 1), t); m4.compose(V(sx * 1.25, p.y + 0.05, p.z), q, V(1, 1, 1)); link.setMatrixAt(i, m4); }
    link.castShadow = true; g.add(link);
    for (let i = 0; i < 5; i++) { const w = M(new THREE.CylinderGeometry(0.33, 0.33, 0.45, 20), dark); w.rotation.z = Math.PI / 2; w.position.set(sx * 1.25, 0.42, -1.7 + i * 0.85); g.add(w); const hub = M(new THREE.CylinderGeometry(0.12, 0.12, 0.5, 10), olive); hub.rotation.z = Math.PI / 2; hub.position.copy(w.position); g.add(hub); }
    for (const z of [-2.35, 2.35]) { const sp = M(new THREE.CylinderGeometry(0.36, 0.36, 0.42, 12), dark); sp.rotation.z = Math.PI / 2; sp.position.set(sx * 1.25, 0.5, z); g.add(sp); }
    const fender = M(new RoundedBoxGeometry(0.66, 0.06, 4.9, 2, 0.02), olive); fender.position.set(sx * 1.25, 0.96, 0); g.add(fender);
    const box = M(new RoundedBoxGeometry(0.4, 0.3, 0.8, 2, 0.04), olive); box.position.set(sx * 1.25, 1.12, -1.2); g.add(box);
    const lamp = M(new THREE.CylinderGeometry(0.09, 0.07, 0.12, 12), dark); lamp.rotation.x = Math.PI / 2; lamp.position.set(sx * 0.8, 1.42, 2.55); g.add(lamp);
  }
  const tur = M(new THREE.CylinderGeometry(0.85, 0.95, 0.65, 24), olive); tur.position.set(0, 1.7, -0.2); g.add(tur);
  const turTop = M(new THREE.SphereGeometry(0.85, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2), olive); turTop.scale.y = 0.3; turTop.position.set(0, 2.02, -0.2); g.add(turTop);
  const hatch = M(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 16), dark); hatch.position.set(0.25, 2.3, -0.4); g.add(hatch);
  const mantlet = M(new RoundedBoxGeometry(0.6, 0.45, 0.3, 2, 0.08), olive); mantlet.position.set(0, 1.72, 0.7); g.add(mantlet);
  const gun = M(new THREE.CylinderGeometry(0.07, 0.09, 2.6, 14), dark); gun.rotation.x = Math.PI / 2; gun.position.set(0, 1.74, 2.0); g.add(gun);
  const muzzle = M(new THREE.CylinderGeometry(0.11, 0.11, 0.2, 14), dark); muzzle.rotation.x = Math.PI / 2; muzzle.position.set(0, 1.74, 3.3); g.add(muzzle);
  const ant = M(new THREE.CylinderGeometry(0.01, 0.015, 2.0, 5), dark); ant.position.set(-0.6, 2.9, -0.7); ant.rotation.x = -0.15; g.add(ant);
  const starT = ctex(128, 128, (c) => { c.fillStyle = "#ffffff"; const st = (r0, r1, col) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? r1 : r0; c.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } c.fill(); }; st(60, 25, "#ffffff"); st(50, 20, "#c41e1e"); });
  for (const sx of [-1, 1]) { const s = M(new THREE.PlaneGeometry(0.6, 0.6), new THREE.MeshStandardMaterial({ map: starT, transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 })); s.position.set(sx * 0.93, 1.72, -0.2); s.rotation.y = sx * Math.PI / 2; g.add(s); }
  const snow = M(new RoundedBoxGeometry(2.2, 0.1, 3.4, 2, 0.05), new THREE.MeshStandardMaterial({ color: "#e6ecf4" })); snow.position.set(0, 1.42, -0.6); g.add(snow);
  const snowT = M(new THREE.SphereGeometry(0.7, 18, 6, 0, Math.PI * 2, 0, 0.9), new THREE.MeshStandardMaterial({ color: "#e6ecf4" })); snowT.scale.y = 0.25; snowT.position.set(0, 2.2, -0.2); g.add(snowT);
  g.userData.prop = true; return g;
}
export function signBoard(text, w = 3.2, h = 1.1) {
  const g = new THREE.Group();
  const t = ctex(640, 220, (c, W2, H2) => { c.drawImage(woodTex("#d9c49a", 12).image, 0, 0, W2, H2); c.strokeStyle = "#1d4fa8"; c.lineWidth = 18; c.strokeRect(9, 9, W2 - 18, H2 - 18); c.fillStyle = "#1d4fa8"; c.font = "bold 92px Comic Sans MS, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(text, W2 / 2, H2 / 2 + 6); });
  const wood = new THREE.MeshStandardMaterial({ map: woodTex("#6b4a30", 5) });
  const b = M(new THREE.BoxGeometry(w, h, 0.1), [wood, wood, wood, wood, new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }), wood]); b.position.y = 2.3; g.add(b);
  for (const sx of [-1, 1]) { const p = M(new THREE.CylinderGeometry(0.08, 0.08, 2.4, 8), wood); p.position.set(sx * w * 0.38, 1.2, -0.08); g.add(p); }
  const s = M(new RoundedBoxGeometry(w * 1.02, 0.14, 0.22, 2, 0.06), new THREE.MeshStandardMaterial({ color: "#e6ecf4" })); s.position.y = 2.3 + h / 2 + 0.05; g.add(s);
  g.userData.prop = true; return g;
}
export function stripedPost() {
  const tx = ctex(64, 512, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? "#ffffff" : "#1d4fa8"; c.fillRect(0, i * 64, w, 64); } });
  const g = new THREE.Group(); const p = M(new THREE.CylinderGeometry(0.12, 0.12, 2.4, 12), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.6 })); p.position.y = 1.2; g.add(p);
  const c = M(new THREE.SphereGeometry(0.14, 10, 6, 0, 7, 0, 1.3), new THREE.MeshStandardMaterial({ color: "#e6ecf4" })); c.position.y = 2.4; g.add(c);
  g.userData.prop = true; return g;
}
export function smokeColumn(seed = 1) {
  const g = new THREE.Group(); const r = rng(seed);
  const t = ctex(128, 128, (c) => { const gr = c.createRadialGradient(64, 64, 10, 64, 64, 64); gr.addColorStop(0, "rgba(90,90,95,0.8)"); gr.addColorStop(1, "rgba(90,90,95,0)"); c.fillStyle = gr; c.fillRect(0, 0, 128, 128); });
  const puffs = []; for (let i = 0; i < 14; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); s.userData.noGB = true; g.add(s); puffs.push([s, r()]); }
  g.userData.update = (time) => puffs.forEach(([s, ph], i) => { const a = ((time * 0.08 + ph) % 1); s.position.set(Math.sin(i + time * 0.2) * 2 + a * 8, a * 40, 0); s.scale.setScalar(4 + a * 14); s.material.opacity = (1 - a) * 0.7; });
  return g;
}
// =====================================================================
// GHOST ARMY additions: green countryside, river, rubber decoys, guns, plane, sound lorry, pontoon bridge.
// Same rules as above: everything coded, closed geometries, procedural textures, deterministic.
// =====================================================================
const smoothIco = (r, d) => { const g = new THREE.IcosahedronGeometry(r, d); g.deleteAttribute("normal"); g.deleteAttribute("uv"); return mergeVertices(g); };
const cleanAttrs = (g) => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!["position", "normal", "color"].includes(k)) g.deleteAttribute(k); return g; };
// remove snow pieces from the winter props (white #e6ecf4 caps) so they can be reused in a green world
export function deSnow(g) { const kill = []; g.traverse((o) => { if (o.isMesh && o.material && o.material.color && o.material.color.getHexString() === "e6ecf4") kill.push(o); }); kill.forEach((o) => o.parent.remove(o)); return g; }
// ================= GRASS GROUND =================
let grassMatCache = null;
export function grassMaterial() {
  if (grassMatCache) return grassMatCache;
  const S = 512, h = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const a = (x / S) * Math.PI * 2, b = (y / S) * Math.PI * 2; h[y * S + x] = SN.noise4d(Math.cos(a) * 1.5, Math.sin(a) * 1.5, Math.cos(b) * 1.5, Math.sin(b) * 1.5) * 0.6 + SN.noise4d(Math.cos(a) * 6, Math.sin(a) * 6, Math.cos(b) * 6, Math.sin(b) * 6) * 0.4; }
  const col = ctex(S, S, (g) => {
    const img = g.createImageData(S, S);
    for (let i = 0; i < S * S; i++) { const k = h[i]; img.data[i * 4] = 104 + k * 30; img.data[i * 4 + 1] = 138 + k * 26; img.data[i * 4 + 2] = 64 + k * 14; img.data[i * 4 + 3] = 255; }
    g.putImageData(img, 0, 0);
    const r = rng(41);
    for (let i = 0; i < 9000; i++) { const x = r() * S, y = r() * S, L = 3 + r() * 7, a = -Math.PI / 2 + (r() - 0.5) * 0.9; g.strokeStyle = r() < 0.55 ? `rgba(40,70,25,${0.25 + r() * 0.3})` : `rgba(190,210,120,${0.2 + r() * 0.25})`; g.lineWidth = 1 + r(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); }
    for (let i = 0; i < 260; i++) { g.fillStyle = r() < 0.5 ? "rgba(140,110,60,0.35)" : "rgba(240,235,170,0.5)"; g.beginPath(); g.arc(r() * S, r() * S, 1 + r() * 2, 0, 7); g.fill(); }
  });
  const nrm = new THREE.CanvasTexture((() => { const c = document.createElement("canvas"); c.width = c.height = S; const g = c.getContext("2d"); const img = g.createImageData(S, S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, dx = h[y * S + ((x + 1) % S)] - h[y * S + ((x - 1 + S) % S)], dy = h[((y + 1) % S) * S + x] - h[((y - 1 + S) % S) * S + x]; const nx = -dx * 4, ny = -dy * 4, l = Math.hypot(nx, ny, 1); img.data[i * 4] = (nx / l * 0.5 + 0.5) * 255; img.data[i * 4 + 1] = (ny / l * 0.5 + 0.5) * 255; img.data[i * 4 + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[i * 4 + 3] = 255; } g.putImageData(img, 0, 0); return c; })());
  for (const t of [col, nrm]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(26, 26); t.anisotropy = 8; }
  grassMatCache = new THREE.MeshStandardMaterial({ map: col, normalMap: nrm, normalScale: new THREE.Vector2(0.7, 0.7), roughness: 0.95 });
  return grassMatCache;
}
// terrain with any material (+ optional vertex tint function for mud/bank colouring)
export function terrainM(size, segs, heightFn, material, tint) {
  const g = new THREE.PlaneGeometry(size, size, segs, segs); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, heightFn(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  let m = material;
  if (tint) { const c = new Float32Array(p.count * 3), tmp = new THREE.Color(); for (let i = 0; i < p.count; i++) { tmp.set("#ffffff"); tint(tmp, p.getX(i), p.getY(i), p.getZ(i)); c.set([tmp.r, tmp.g, tmp.b], i * 3); } g.setAttribute("color", new THREE.BufferAttribute(c, 3)); m = material.clone(); m.vertexColors = true; }
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.userData.noGBInk = true; return mesh;
}
// ================= TREES, HEDGES, TUFTS =================
export function leafTreeGeo(seed = 1, h = 7) {
  const r = rng(seed), parts = [];
  const trunk = new THREE.CylinderGeometry(0.16 * h / 7, 0.32 * h / 7, h * 0.55, 12, 5); trunk.translate(0, h * 0.27, 0);
  const tp = trunk.attributes.position; for (let i = 0; i < tp.count; i++) { const y = tp.getY(i); tp.setX(i, tp.getX(i) + Math.sin(y * 1.3 + seed) * 0.06); }
  parts.push(paint(trunk, "#5a4130", (c, x, y, z) => c.offsetHSL(0, 0, Math.sin(Math.atan2(z, x) * 11 + y * 4) * 0.05)));
  for (let i = 0; i < 3; i++) { const a = r() * Math.PI * 2, L = h * (0.22 + r() * 0.1); const br = new THREE.CylinderGeometry(0.05, 0.1, L, 8); br.translate(0, L / 2, 0); br.rotateZ(0.7 + r() * 0.3); br.rotateY(a); br.translate(0, h * (0.4 + r() * 0.12), 0); parts.push(paint(br, "#5a4130")); }
  const n = 9 + Math.floor(r() * 4);
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, rr = (i === 0 ? 0 : 0.6 + r() * 1.0) * h / 7, s = (1.0 + r() * 0.7) * h / 7, y = h * 0.62 + (r() - 0.3) * h * 0.22 + (i === 0 ? h * 0.12 : 0);
    const b = smoothIco(s, 3); const bp = b.attributes.position;
    for (let k = 0; k < bp.count; k++) { const x = bp.getX(k), yy = bp.getY(k), z = bp.getZ(k); const nn = 1 + fbm(x * 2 + seed + i, z * 2 + yy, 2) * 0.28; bp.setXYZ(k, x * nn, yy * nn * 0.85, z * nn); }
    b.computeVertexNormals(); b.translate(Math.cos(a) * rr, y, Math.sin(a) * rr);
    const top = y + s;
    parts.push(paint(b, "#4f8a3a", (c, x, yy, z, ny) => c.offsetHSL(0.01 * fbm(x, z, 1), 0.03, (yy - top + s) / s * 0.07 - 0.06 + fbm(x * 5, z * 5 + yy * 3, 2) * 0.06 + (ny < 0 ? -0.08 : 0))));
  }
  return mergeGeometries(parts.map(cleanAttrs));
}
const leafMat = vcMat({ roughness: 0.85 });
export function leafTrees(list, y = () => 0, variants = 5, seed = 10, h = 7) {
  const g = new THREE.Group(); const geos = Array.from({ length: variants }, (_, i) => leafTreeGeo(seed + i * 7, h));
  const buckets = geos.map(() => []); list.forEach((t, i) => buckets[i % variants].push(t));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  buckets.forEach((b, i) => { if (!b.length) return; const im = new THREE.InstancedMesh(geos[i], leafMat, b.length); im.castShadow = true; im.receiveShadow = true; b.forEach((t, j) => { q.setFromAxisAngle(V(0, 1, 0), t.ry ?? j * 2.3); s.setScalar(t.s ?? 1); p.set(t.x, y(t.x, t.z) - 0.05, t.z); m4.compose(p, q, s); im.setMatrixAt(j, m4); }); im.computeBoundingSphere(); g.add(im); });
  return g;
}
export function greenBushGeo(seed = 1, flowers = false) {
  const r = rng(seed), parts = [];
  for (let i = 0; i < 8; i++) { const s = 0.25 + r() * 0.3, x = (r() - 0.5) * 1.0, z = (r() - 0.5) * 0.9; const b = smoothIco(s, 2); b.computeVertexNormals(); b.scale(1, 0.8, 1); b.translate(x, s * 0.6, z); parts.push(paint(b, "#3f7a35", (c, X, Y, Z, ny) => c.offsetHSL(0, 0, (ny < 0 ? -0.08 : 0) + (r() - 0.5) * 0.06))); }
  if (flowers) for (let i = 0; i < 10; i++) { const f = new THREE.IcosahedronGeometry(0.045, 0); const a = r() * 7; f.translate(Math.cos(a) * 0.45, 0.45 + r() * 0.25, Math.sin(a) * 0.4); parts.push(paint(f, r() < 0.5 ? "#f4f0e0" : "#f2c94c")); }
  return mergeGeometries(parts.map(cleanAttrs));
}
// hedgerow: a long irregular wall of leafy blobs
export function hedgeGeo(len = 10, seed = 1, hgt = 1.4) {
  const r = rng(seed), parts = [];
  for (let x = -len / 2; x <= len / 2; x += 0.45) for (let k = 0; k < 2; k++) {
    const s = (0.45 + r() * 0.35) * hgt / 1.4; const b = smoothIco(s, 2); const bp = b.attributes.position; for (let i = 0; i < bp.count; i++) { const n = 1 + fbm(bp.getX(i) * 3 + x, bp.getZ(i) * 3 + k, 2) * 0.25; bp.setXYZ(i, bp.getX(i) * n, bp.getY(i) * n, bp.getZ(i) * n); }
    b.computeVertexNormals(); b.translate(x + (r() - 0.5) * 0.3, s * 0.75 + k * hgt * 0.35, (r() - 0.5) * 0.5); parts.push(paint(b, "#3d6f31", (c, X, Y, Z, ny) => c.offsetHSL(0.01, 0, Y / hgt * 0.06 - 0.05 + (ny < 0 ? -0.06 : 0) + fbm(X * 4, Z * 4 + Y, 2) * 0.05)));
  }
  return mergeGeometries(parts.map(cleanAttrs));
}
export function stoneGeo(seed = 1, s = 1) {
  const g = smoothIco(s, 3); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const n = 1 + fbm(x * 1.3 + seed, y * 1.3 + z, 3) * 0.35; p.setXYZ(i, x * n * 1.2, Math.max(-0.2 * s, y * n * 0.7), z * n); }
  g.computeVertexNormals();
  return cleanAttrs(paint(g, "#8a8c86", (c, x, y, z, ny) => { const l = fbm(x * 4, z * 4 + y * 3, 2); c.offsetHSL(0, 0, l * 0.1); if (l > 0.3 && ny > 0.3) c.set("#6f8a48"); }));
}
// grass tufts: crossed tapered blades, instanced for close-ups (no ink, they are texture-like detail)
export function tufts(n, area, y = () => 0, seed = 3, avoid = () => false) {
  const parts = []; const r0 = rng(seed + 1);
  for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI + r0() * 0.3, h = 0.18 + r0() * 0.16; const b = new THREE.ConeGeometry(0.018, h, 3, 1, true); b.translate(0, h / 2, 0); b.rotateZ((r0() - 0.5) * 0.6); b.rotateY(a); b.translate(Math.cos(a) * 0.04, 0, Math.sin(a) * 0.04); parts.push(paint(b, "#5d8f3c", (c, X, Y) => c.offsetHSL(0, 0.05, Y * 0.6 - 0.08))); }
  const geo = mergeGeometries(parts.map(cleanAttrs)); const r = rng(seed), list = [];
  for (let i = 0; i < n; i++) { const x = area.x0 + r() * (area.x1 - area.x0), z = area.z0 + r() * (area.z1 - area.z0); if (avoid(x, z)) continue; list.push({ x, z, s: 0.6 + r() * 0.9 }); }
  const im = scatter(geo, list, y, vcMat({ side: THREE.DoubleSide, roughness: 1 })); im.castShadow = false; im.userData.noGB = true; return im;
}
export function fence(len = 12, seed = 1) {
  const g = new THREE.Group(); const wood = new THREE.MeshStandardMaterial({ map: woodTex("#7a5a3a", seed + 40), roughness: 0.9 }); const r = rng(seed);
  for (let x = -len / 2; x <= len / 2 + 0.01; x += 2.4) { const p = M(new THREE.CylinderGeometry(0.07, 0.08, 1.3, 8), wood); p.position.set(x, 0.6, 0); p.rotation.z = (r() - 0.5) * 0.1; g.add(p); const cap = M(new THREE.ConeGeometry(0.08, 0.1, 8), wood); cap.position.set(x, 1.3, 0); g.add(cap); }
  for (const h of [0.55, 1.0]) { const rail = M(new RoundedBoxGeometry(len, 0.09, 0.05, 2, 0.02), wood); rail.position.set(0, h + (r() - 0.5) * 0.04, 0.08); rail.rotation.z = (r() - 0.5) * 0.02; g.add(rail); }
  g.userData.prop = true; return g;
}
// distant green hills (replace the snowy mountains in this episode)
export function hills(R = 300, seed = 4) {
  const g = new THREE.Group();
  [[R, "#7d9b78", 26, 0.0], [R * 0.8, "#8fae86", 16, 1.7]].forEach(([rad, col, hgt, off]) => {
    const N = 200, pos = [], idx = [];
    for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2, hh = (0.3 + 0.7 * Math.abs(fbm(Math.cos(a) * 1.6 + off, Math.sin(a) * 1.6 + seed, 3))) * hgt; const x = Math.cos(a) * rad, z = Math.sin(a) * rad; pos.push(x, -2, z, x, hh, z); if (i < N) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
    const c = new Float32Array((N + 1) * 6); for (let i = 0; i <= N; i++) { const bot = C(col), top = C(col).offsetHSL(0, -0.05, 0.08); c.set([bot.r, bot.g, bot.b, top.r, top.g, top.b], i * 6); } geo.setAttribute("color", new THREE.BufferAttribute(c, 3));
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false })); m.userData.noGB = true; m.renderOrder = -8; g.add(m);
  });
  g.userData.tint = (col) => g.children.forEach((c) => c.material.color.set(col));
  return g;
}
// ================= WATER =================
export function water(w, d) {
  const m = new THREE.ShaderMaterial({ transparent: false, fog: true, lights: false,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { t: { value: 0 }, deep: { value: C("#2f6f8f") }, shallow: { value: C("#5fa7b9") }, sky: { value: C("#cfe3f0") }, night: { value: 0 } }]),
    vertexShader: `varying vec3 vW; #include <fog_pars_vertex>
      void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition; #include <fog_vertex> }`,
    fragmentShader: `uniform float t; uniform vec3 deep, shallow, sky; uniform float night; varying vec3 vW; #include <fog_pars_fragment>
      float h(vec2 p){ return sin(p.x*1.7+t*1.3)*0.5+sin(p.y*2.3-t*1.1+p.x*0.6)*0.5+sin((p.x+p.y)*4.1+t*2.2)*0.25; }
      void main(){ vec2 p = vW.xz; float a = h(p), b = h(p+vec2(0.15,0.0)), c = h(p+vec2(0.0,0.15)); vec3 n = normalize(vec3(a-b, 1.6, a-c));
        vec3 v = normalize(cameraPosition - vW); float fr = pow(1.0 - max(dot(n, v), 0.0), 3.0);
        vec3 col = mix(deep, shallow, 0.5 + 0.5*sin(p.x*0.05)); col = mix(col, sky, fr*0.6);
        float glint = pow(max(0.0, sin(p.x*3.1+t*2.0+sin(p.y*1.3)*2.0)*sin(p.y*2.7-t*1.7+sin(p.x*0.9)*2.0)), 60.0); col += vec3(1.0)*glint*0.25*(1.0-night)*fr;
        float stripe = smoothstep(0.92, 1.0, sin((p.x*0.7 - t*0.9) + sin(p.y*0.8)*1.5)); col += vec3(0.85,0.93,1.0)*stripe*0.18;
        col *= mix(1.0, 0.22, night);
        gl_FragColor = vec4(col, 1.0); #include <tonemapping_fragment> #include <colorspace_fragment> #include <fog_fragment> }`.replace(/#include <(\\w+)>/g, "\n#include <$1>\n") });
  m.vertexShader = m.vertexShader.replace(/#include <(\w+)>/g, "\n#include <$1>\n"); m.fragmentShader = m.fragmentShader.replace(/#include <(\w+)>/g, "\n#include <$1>\n");
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d, 1, 1), m); mesh.rotation.x = -Math.PI / 2; mesh.userData.noGB = true; mesh.receiveShadow = false;
  mesh.userData.update = (tt) => (m.uniforms.t.value = tt);
  return mesh;
}
// ================= RUBBER DECOY TANK =================
// inflatable Sherman-like decoy: puffy rounded volumes, glued seams, valves, guy ropes + pegs, white star.
// userData.set(k, wob, sag): k = inflation 1..0 (0 = flat), wob = jelly wobble amount, sag = gun droop
const starTex = (bg) => ctex(128, 128, (c) => { if (bg) { c.fillStyle = bg; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill(); } c.fillStyle = "#f4f2ea"; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 22 : 54; c.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } c.fill(); });
export function rubberTank(seed = 1, steel = false) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const skin = ctex(512, 256, (c, w, h) => {
    c.fillStyle = steel ? "#55583a" : "#5d6140"; c.fillRect(0, 0, w, h); const r = rng(seed);
    for (let i = 0; i < 5000; i++) { c.fillStyle = `rgba(0,0,0,${r() * 0.08})`; c.fillRect(r() * w, r() * h, 3, 3); }
    if (!steel) { // glued rubber panels: light seams + patches + creases
      c.strokeStyle = "rgba(25,25,15,0.55)"; c.lineWidth = 4; for (let x = 40; x < w; x += 85) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + (r() - 0.5) * 8, h); c.stroke(); }
      c.strokeStyle = "rgba(210,205,170,0.35)"; c.lineWidth = 2; for (let x = 44; x < w; x += 85) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
      for (let i = 0; i < 6; i++) { c.fillStyle = "rgba(70,72,48,0.9)"; const x = r() * w, y = r() * h; c.beginPath(); c.roundRect(x, y, 26, 18, 6); c.fill(); c.strokeStyle = "rgba(0,0,0,0.4)"; c.lineWidth = 2; c.stroke(); }
      for (let i = 0; i < 26; i++) { c.strokeStyle = "rgba(255,255,230,0.18)"; c.lineWidth = 3; const x = r() * w, y = r() * h; c.beginPath(); c.arc(x, y, 14 + r() * 20, 0.2, 1.4); c.stroke(); }
    } else { c.strokeStyle = "rgba(0,0,0,0.35)"; c.lineWidth = 2; for (let x = 20; x < w; x += 60) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let x = 10; x < w; x += 30) for (let y = 10; y < h; y += 60) { c.fillStyle = "rgba(0,0,0,0.4)"; c.beginPath(); c.arc(x, y, 2.5, 0, 7); c.fill(); } }
  });
  skin.wrapS = skin.wrapT = THREE.RepeatWrapping;
  const olive = new THREE.MeshStandardMaterial({ map: skin, roughness: steel ? 0.75 : 0.42, metalness: steel ? 0.25 : 0.0 });
  const dark = new THREE.MeshStandardMaterial({ color: steel ? "#262822" : "#3a3c2a", roughness: steel ? 0.7 : 0.5, metalness: steel ? 0.3 : 0 });
  const rad = steel ? 0.12 : 0.32; // rubber = very rounded
  const hull = M(new RoundedBoxGeometry(2.5, 0.95, 4.8, 4, rad), olive); hull.position.y = 1.05; body.add(hull);
  const glacis = M(new RoundedBoxGeometry(2.3, 0.6, 1.0, 4, steel ? 0.1 : 0.26), olive); glacis.position.set(0, 1.25, 2.3); glacis.rotation.x = 0.6; body.add(glacis);
  for (const sx of [-1, 1]) {
    // track run: on the decoy a fat rounded tube painted dark with fake wheels
    const tr = M(new RoundedBoxGeometry(0.62, 0.95, 5.1, 4, steel ? 0.2 : 0.44), dark); tr.position.set(sx * 1.28, 0.5, 0); body.add(tr);
    for (let i = 0; i < 5; i++) { const w = M(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 20), new THREE.MeshStandardMaterial({ color: steel ? "#33352a" : "#6a6c4c", roughness: 0.6 })); w.rotation.z = Math.PI / 2; w.position.set(sx * 1.6, 0.45, -1.7 + i * 0.85); body.add(w); const hub = M(new THREE.CylinderGeometry(0.1, 0.1, 0.12, 12), dark); hub.rotation.z = Math.PI / 2; hub.position.copy(w.position).add(V(sx * 0.02, 0, 0)); body.add(hub); }
    const st = M(new THREE.PlaneGeometry(0.75, 0.75), new THREE.MeshStandardMaterial({ map: starTex(null), transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 })); st.position.set(sx * 1.255, 1.1, -0.4); st.rotation.y = sx * Math.PI / 2; st.userData.noGB = true; body.add(st);
  }
  const turret = new THREE.Group(); turret.position.set(0, 1.55, -0.3); body.add(turret);
  const tur = M(new THREE.SphereGeometry(0.95, 32, 16), olive); tur.scale.set(1, 0.5, 1.1); tur.position.y = 0.25; turret.add(tur);
  const tst = M(new THREE.PlaneGeometry(0.6, 0.6), new THREE.MeshStandardMaterial({ map: starTex(null), transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 })); tst.rotation.x = -Math.PI / 2; tst.position.set(0, 0.73, -0.2); tst.userData.noGB = true; turret.add(tst);
  const hatch = M(new THREE.CylinderGeometry(0.28, 0.3, 0.1, 20), dark); hatch.position.set(0.3, 0.7, -0.2); turret.add(hatch);
  const gunPivot = new THREE.Group(); gunPivot.position.set(0, 0.25, 0.85); turret.add(gunPivot);
  const mant = M(new RoundedBoxGeometry(0.7, 0.45, 0.35, 3, steel ? 0.08 : 0.18), olive); gunPivot.add(mant);
  const gun = M(new THREE.CapsuleGeometry(steel ? 0.08 : 0.13, 2.4, 6, 16), steel ? dark : olive); gun.rotation.x = Math.PI / 2; gun.position.z = 1.35; gunPivot.add(gun);
  if (!steel) {
    // valves + guy ropes with tent pegs
    for (const p of [V(1.0, 1.55, -1.8), V(-1.0, 1.55, 1.4), V(0.6, 0.55 + 1.55, -0.3)]) { const v = M(new THREE.CylinderGeometry(0.05, 0.06, 0.12, 12), mat("#2a2a24", { metalness: 0.5 })); v.position.copy(p); body.add(v); const cap = M(new THREE.SphereGeometry(0.05, 10, 8), mat("#c9a24a", { metalness: 0.7, roughness: 0.3 })); cap.position.copy(p).add(V(0, 0.07, 0)); body.add(cap); }
    const rope = new THREE.MeshStandardMaterial({ color: "#cdbb8c", roughness: 1 }); const pegM = new THREE.MeshStandardMaterial({ map: woodTex("#8a6a42", 3) });
    for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) { const a = V(sx * 1.25, 1.45, sz * 2.0), b = V(sx * 2.3, 0.02, sz * 2.7); const rp = M(new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 1, 0.012, 5), rope); g.add(rp); const pg = M(new THREE.CylinderGeometry(0.035, 0.01, 0.3, 6), pegM); pg.position.copy(b).add(V(0, 0.08, 0)); pg.rotation.z = sx * 0.3; g.add(pg); }
  } else {
    const ant = M(new THREE.CylinderGeometry(0.01, 0.015, 2.0, 5), dark); ant.position.set(-0.6, 1.4, -0.6); ant.rotation.x = -0.15; turret.add(ant);
  }
  g.userData.body = body; g.userData.gun = gunPivot; g.userData.turret = turret;
  g.userData.set = (k = 1, wob = 0, sag = 0, time = 0) => {
    const flat = 1 - k; const w = wob * Math.sin(time * 18) * Math.exp(-0.0 * time);
    body.scale.set(1 + flat * 0.18 + w * 0.06, Math.max(0.12, k) * (1 - w * 0.08), 1 + flat * 0.1 + w * 0.04);
    body.rotation.z = flat * 0.06 + w * 0.03; body.rotation.x = flat * -0.04;
    gunPivot.rotation.x = sag * 0.5 + flat * 0.9; turret.rotation.z = flat * 0.12;
  };
  g.userData.set(1); g.userData.prop = true; return g;
}
// ================= GERMAN FIELD GUN =================
export function fieldGun(seed = 1) {
  const g = new THREE.Group(); const r = rng(seed);
  const grey = new THREE.MeshStandardMaterial({ map: (() => { const t = ctex(256, 128, (c, w, h) => { c.fillStyle = "#6a6f60"; c.fillRect(0, 0, w, h); for (let i = 0; i < 3000; i++) { c.fillStyle = `rgba(0,0,0,${r() * 0.1})`; c.fillRect(r() * w, r() * h, 2, 2); } for (let i = 0; i < 14; i++) { c.fillStyle = "rgba(120,95,60,0.45)"; c.beginPath(); c.ellipse(r() * w, r() * h, 10 + r() * 20, 5 + r() * 10, r() * 3, 0, 7); c.fill(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })(), roughness: 0.6, metalness: 0.3 });
  const dark = new THREE.MeshStandardMaterial({ color: "#2c2e28", roughness: 0.5, metalness: 0.5 }); const tyre = new THREE.MeshStandardMaterial({ color: "#1d1d1b", roughness: 0.9 });
  for (const sx of [-1, 1]) {
    const wh = new THREE.Group(); wh.position.set(sx * 0.95, 0.62, 0); g.add(wh);
    const t = M(new THREE.TorusGeometry(0.55, 0.08, 10, 32), tyre); t.rotation.y = Math.PI / 2; wh.add(t);
    const rim = M(new THREE.TorusGeometry(0.47, 0.03, 8, 32), grey); rim.rotation.y = Math.PI / 2; wh.add(rim);
    for (let i = 0; i < 10; i++) { const sp = M(new THREE.CylinderGeometry(0.022, 0.022, 0.9, 6), grey); sp.rotation.x = (i / 10) * Math.PI; wh.add(sp); }
    const hub = M(new THREE.CylinderGeometry(0.11, 0.11, 0.18, 14), dark); hub.rotation.z = Math.PI / 2; wh.add(hub);
    // split trail legs
    const tr = M(new RoundedBoxGeometry(0.16, 0.16, 2.8, 2, 0.04), grey); tr.position.set(sx * 0.45, 0.4, -1.4); tr.rotation.set(-0.12, sx * -0.18, 0); g.add(tr);
    const spade = M(new RoundedBoxGeometry(0.4, 0.35, 0.06, 2, 0.02), dark); spade.position.set(sx * 0.7, 0.18, -2.75); spade.rotation.x = 0.4; g.add(spade);
  }
  const axle = M(new THREE.CylinderGeometry(0.07, 0.07, 1.9, 10), dark); axle.rotation.z = Math.PI / 2; axle.position.y = 0.62; g.add(axle);
  const shield = M(new RoundedBoxGeometry(1.7, 1.1, 0.05, 2, 0.02), grey); shield.position.set(0, 1.15, 0.35); shield.rotation.x = -0.12; g.add(shield);
  const notch = M(new RoundedBoxGeometry(0.5, 0.3, 0.06, 2, 0.02), grey); notch.position.set(0.55, 1.82, 0.3); notch.rotation.x = -0.12; g.add(notch);
  const pivot = new THREE.Group(); pivot.position.set(0, 1.0, 0.1); g.add(pivot);
  const cradle = M(new RoundedBoxGeometry(0.34, 0.3, 1.5, 2, 0.05), grey); cradle.position.z = 0.1; pivot.add(cradle);
  const recoil = new THREE.Group(); pivot.add(recoil);
  const barrel = M(new THREE.CylinderGeometry(0.075, 0.1, 2.6, 18), dark); barrel.rotation.x = Math.PI / 2; barrel.position.z = 1.4; recoil.add(barrel);
  const brake = M(new THREE.CylinderGeometry(0.13, 0.13, 0.3, 16), dark); brake.rotation.x = Math.PI / 2; brake.position.z = 2.75; recoil.add(brake);
  const breech = M(new RoundedBoxGeometry(0.3, 0.3, 0.4, 2, 0.04), dark); breech.position.z = -0.65; recoil.add(breech);
  g.userData.pivot = pivot; g.userData.recoil = recoil; g.userData.muzzle = V(0, 0, 2.95);
  g.userData.aim = (elev, kick = 0) => { pivot.rotation.x = -elev; recoil.position.z = -kick * 0.4; };
  g.userData.prop = true; return g;
}
// ================= RECON PLANE (high wing, long legs) =================
export function reconPlane(seed = 1) {
  const g = new THREE.Group(); const r = rng(seed);
  const camo = ctex(512, 256, (c, w, h) => { c.fillStyle = "#8c9686"; c.fillRect(0, 0, w, h); for (let i = 0; i < 30; i++) { c.fillStyle = r() < 0.5 ? "rgba(70,85,60,0.8)" : "rgba(110,118,96,0.8)"; c.beginPath(); c.ellipse(r() * w, r() * h, 20 + r() * 50, 10 + r() * 30, r() * 3, 0, 7); c.fill(); } c.strokeStyle = "rgba(0,0,0,0.3)"; c.lineWidth = 2; for (let x = 0; x < w; x += 64) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } });
  const skin = new THREE.MeshStandardMaterial({ map: camo, roughness: 0.6, metalness: 0.15 }), dark = new THREE.MeshStandardMaterial({ color: "#232521", roughness: 0.5, metalness: 0.4 }), glass = new THREE.MeshStandardMaterial({ color: "#a9d2e8", roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.75 });
  const prof = []; for (let i = 0; i <= 24; i++) { const u = i / 24; prof.push(V(Math.max(0.02, Math.sin(Math.min(1, u * 2.2) * Math.PI / 2) * 0.55 * (1 - Math.pow(u, 2) * 0.82)), u * 6.2, 0)); }
  const fus = M(new THREE.LatheGeometry(prof.map((p) => new THREE.Vector2(p.x, p.y)), 24), skin); fus.rotation.x = -Math.PI / 2; fus.position.z = 2.0; g.add(fus);
  const cab = M(new THREE.SphereGeometry(0.6, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), glass); cab.scale.set(0.95, 0.9, 1.9); cab.position.set(0, 0.35, 1.0); g.add(cab);
  const wing = M(new RoundedBoxGeometry(14, 0.14, 1.6, 2, 0.06), skin); wing.position.set(0, 0.95, 0.9); g.add(wing);
  for (const sx of [-1, 1]) { const st = M(new THREE.CylinderGeometry(0.04, 0.04, 2.6, 8), dark); st.position.set(sx * 1.6, 0.2, 0.9); st.rotation.z = sx * 1.0; g.add(st);
    const leg = M(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 8), dark); leg.position.set(sx * 0.7, -0.9, 1.3); leg.rotation.z = sx * 0.45; g.add(leg); const wh = M(new THREE.CylinderGeometry(0.28, 0.28, 0.16, 18), dark); wh.rotation.z = Math.PI / 2; wh.position.set(sx * 1.05, -1.6, 1.3); g.add(wh); }
  const tail = M(new RoundedBoxGeometry(4.2, 0.1, 0.9, 2, 0.04), skin); tail.position.set(0, 0.15, -3.7); g.add(tail);
  const fin = M(new RoundedBoxGeometry(0.1, 1.3, 1.0, 2, 0.04), skin); fin.position.set(0, 0.75, -3.8); g.add(fin);
  const cone = M(new THREE.ConeGeometry(0.22, 0.4, 16), dark); cone.rotation.x = Math.PI / 2; cone.position.set(0, 0, 2.4); g.add(cone);
  const prop = new THREE.Group(); prop.position.set(0, 0, 2.5); g.add(prop);
  for (const a of [0, Math.PI]) { const b = M(new RoundedBoxGeometry(0.14, 1.1, 0.04, 2, 0.02), dark); b.position.y = Math.cos(a) * 0.55; prop.add(b); }
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.15, 32), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.12, depthWrite: false })); disc.userData.noGB = true; disc.position.z = 0.03; prop.add(disc);
  const camPod = M(new THREE.CylinderGeometry(0.16, 0.16, 0.35, 14), dark); camPod.position.set(0, -0.6, 0.2); g.add(camPod); const lens = M(new THREE.CircleGeometry(0.12, 16), glass); lens.rotation.x = Math.PI / 2; lens.position.set(0, -0.78, 0.2); g.add(lens);
  g.userData.update = (t) => { prop.rotation.z = t * 60; };
  g.userData.prop = true; return g;
}
// ================= SOUND LORRY with giant speaker horns =================
export function soundLorry(seed = 1) {
  const g = new THREE.Group(); const r = rng(seed);
  const od = new THREE.MeshStandardMaterial({ map: (() => { const t = ctex(256, 128, (c, w, h) => { c.fillStyle = "#5b5e3c"; c.fillRect(0, 0, w, h); for (let i = 0; i < 2500; i++) { c.fillStyle = `rgba(0,0,0,${r() * 0.1})`; c.fillRect(r() * w, r() * h, 2, 2); } }); return t; })(), roughness: 0.7, metalness: 0.15 });
  const dark = new THREE.MeshStandardMaterial({ color: "#222420", roughness: 0.6, metalness: 0.4 }), tyre = new THREE.MeshStandardMaterial({ color: "#1b1b19", roughness: 0.95 });
  const glass = new THREE.MeshStandardMaterial({ color: "#9cc4d8", roughness: 0.1, metalness: 0.3 });
  const chassis = M(new RoundedBoxGeometry(2.0, 0.3, 6.4, 2, 0.06), dark); chassis.position.y = 0.95; g.add(chassis);
  const bonnet = M(new RoundedBoxGeometry(1.5, 0.8, 1.5, 3, 0.18), od); bonnet.position.set(0, 1.45, 2.4); g.add(bonnet);
  const grille = M(new RoundedBoxGeometry(1.2, 0.7, 0.08, 2, 0.03), dark); grille.position.set(0, 1.4, 3.17); g.add(grille);
  for (let i = 0; i < 7; i++) { const b = M(new THREE.BoxGeometry(0.04, 0.6, 0.04), od); b.position.set(-0.45 + i * 0.15, 1.4, 3.22); g.add(b); }
  for (const sx of [-1, 1]) { const hl = M(new THREE.CylinderGeometry(0.14, 0.12, 0.15, 14), dark); hl.rotation.x = Math.PI / 2; hl.position.set(sx * 0.62, 1.95, 3.0); g.add(hl); const ln = M(new THREE.CircleGeometry(0.11, 14), mat("#f8f0c8", { emissive: "#504020" })); ln.position.set(sx * 0.62, 1.95, 3.08); g.add(ln);
    const fd = M(new THREE.SphereGeometry(0.55, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), od); fd.scale.set(0.6, 0.7, 1.2); fd.position.set(sx * 0.95, 0.95, 2.45); g.add(fd); }
  const cab = M(new RoundedBoxGeometry(1.9, 1.3, 1.3, 3, 0.12), od); cab.position.set(0, 1.95, 1.15); g.add(cab);
  const ws = M(new RoundedBoxGeometry(1.6, 0.5, 0.05, 2, 0.02), glass); ws.position.set(0, 2.25, 1.8); ws.rotation.x = -0.15; g.add(ws);
  for (const sx of [-1, 1]) { const dw = M(new RoundedBoxGeometry(0.05, 0.4, 0.6, 2, 0.02), glass); dw.position.set(sx * 0.96, 2.25, 1.2); g.add(dw);
    const st = M(new THREE.PlaneGeometry(0.55, 0.55), new THREE.MeshStandardMaterial({ map: starTex("#5b5e3c"), transparent: true, polygonOffset: true, polygonOffsetFactor: -2 })); st.position.set(sx * 0.962, 1.7, 1.1); st.rotation.y = sx * Math.PI / 2; st.userData.noGB = true; g.add(st); }
  const bed = M(new RoundedBoxGeometry(2.1, 0.5, 3.6, 2, 0.05), new THREE.MeshStandardMaterial({ map: woodTex("#6b5a3a", 17), roughness: 0.85 })); bed.position.set(0, 1.35, -1.25); g.add(bed);
  for (const [z, sx] of [[2.3, 1], [-0.4, 1], [-2.4, 1]]) for (const s of [-1, 1]) { const w = new THREE.Group(); w.position.set(s * 1.0, 0.5, z); g.add(w); const t = M(new THREE.TorusGeometry(0.36, 0.16, 12, 28), tyre); t.rotation.y = Math.PI / 2; w.add(t); const hub = M(new THREE.CylinderGeometry(0.22, 0.22, 0.26, 16), od); hub.rotation.z = Math.PI / 2; w.add(hub); }
  // speaker rack: three big horns pointing back-left, on a pole frame
  const rack = new THREE.Group(); rack.position.set(0, 1.6, -1.3); g.add(rack);
  const pole = M(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 8), dark); pole.position.y = 1.2; rack.add(pole);
  const horns = [];
  for (const [x, y, ry] of [[-0.55, 1.7, -0.35], [0.55, 1.7, 0.35], [0, 2.55, 0]]) {
    const hg = new THREE.Group(); hg.position.set(x, y, 0); hg.rotation.y = Math.PI + ry; rack.add(hg);
    const hp = []; for (let i = 0; i <= 16; i++) { const u = i / 16; hp.push(new THREE.Vector2(0.12 + Math.pow(u, 2.2) * 0.75, u * 1.4)); }
    const horn = M(shellLatheW(hp, 0.03), new THREE.MeshStandardMaterial({ color: "#6e7050", roughness: 0.5, metalness: 0.3, side: THREE.DoubleSide })); horn.rotation.x = Math.PI / 2; hg.add(horn);
    const driver = M(new THREE.CylinderGeometry(0.22, 0.22, 0.4, 16), dark); driver.rotation.x = Math.PI / 2; driver.position.z = -0.15; hg.add(driver);
    const inner = M(new THREE.CircleGeometry(0.85, 24), dark); inner.position.z = 1.38; hg.add(inner); horns.push(hg);
  }
  g.userData.horns = horns; g.userData.prop = true; return g;
}
// closed horn shell (outer + inner wall joined) from an outer profile
function shellLatheW(outer, thick) { const pts = [...outer, ...outer.slice().reverse().map((p) => new THREE.Vector2(Math.max(0.001, p.x - thick), p.y))]; pts.push(outer[0].clone()); return new THREE.LatheGeometry(pts, 40); }
// ================= PONTOON BRIDGE =================
export function pontoonBridge(len = 40, seed = 1) {
  const g = new THREE.Group(); const r = rng(seed);
  const floatM = new THREE.MeshStandardMaterial({ color: "#4f5636", roughness: 0.6, metalness: 0.2 }), deck = new THREE.MeshStandardMaterial({ map: woodTex("#8a6a42", 9), roughness: 0.85 }), rope = new THREE.MeshStandardMaterial({ color: "#cdbb8c", roughness: 1 });
  for (let z = -len / 2; z <= len / 2; z += 3.2) { const f = M(new RoundedBoxGeometry(5.2, 0.7, 1.9, 3, 0.25), floatM); f.position.set(0, -0.15, z); f.rotation.z = (r() - 0.5) * 0.03; g.add(f); }
  const d = M(new RoundedBoxGeometry(4.2, 0.16, len + 2, 2, 0.04), deck); d.position.y = 0.32; g.add(d);
  for (let z = -len / 2; z <= len / 2; z += 0.6) { const b = M(new THREE.BoxGeometry(4.25, 0.03, 0.05), new THREE.MeshStandardMaterial({ color: "#5a4128" })); b.position.set(0, 0.41, z); g.add(b); }
  for (const sx of [-1, 1]) { for (let z = -len / 2; z <= len / 2; z += 3.2) { const p = M(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 6), deck); p.position.set(sx * 2.0, 0.85, z); g.add(p); } const rl = M(new THREE.CylinderGeometry(0.025, 0.025, len, 6), rope); rl.rotation.x = Math.PI / 2; rl.position.set(sx * 2.0, 1.25, 0); g.add(rl); }
  g.userData.prop = true; return g;
}
// ================= SMALL PROPS =================
export function mug(fill = "#7a4a22") {
  const g = new THREE.Group(); const enamel = new THREE.MeshStandardMaterial({ color: "#e9e4d6", roughness: 0.35 }), rim = new THREE.MeshStandardMaterial({ color: "#1d3a6a", roughness: 0.4 });
  const pr = [new THREE.Vector2(0.001, 0), new THREE.Vector2(0.075, 0), new THREE.Vector2(0.08, 0.15), new THREE.Vector2(0.07, 0.15), new THREE.Vector2(0.066, 0.012), new THREE.Vector2(0.001, 0.012)];
  g.add(M(new THREE.LatheGeometry(pr, 24), enamel));
  const lip = M(new THREE.TorusGeometry(0.076, 0.007, 6, 24), rim); lip.rotation.x = Math.PI / 2; lip.position.y = 0.15; g.add(lip);
  const h = M(new THREE.TorusGeometry(0.045, 0.012, 8, 16, Math.PI * 1.2), enamel); h.position.set(0.08, 0.08, 0); h.rotation.z = -Math.PI * 0.6; g.add(h);
  const tea = M(new THREE.CircleGeometry(0.068, 20), new THREE.MeshStandardMaterial({ color: fill, roughness: 0.2 })); tea.rotation.x = -Math.PI / 2; tea.position.y = 0.13; g.add(tea);
  g.userData.prop = true; return g;
}
export function handPump() {
  const g = new THREE.Group(); const red = new THREE.MeshStandardMaterial({ color: "#5d6140", roughness: 0.5, metalness: 0.3 }), dark = new THREE.MeshStandardMaterial({ color: "#222", roughness: 0.5, metalness: 0.5 });
  const base = M(new RoundedBoxGeometry(0.5, 0.05, 0.22, 2, 0.02), dark); base.position.y = 0.025; g.add(base);
  const cyl = M(new THREE.CylinderGeometry(0.06, 0.06, 0.7, 16), red); cyl.position.y = 0.4; g.add(cyl);
  const rod = new THREE.Group(); g.add(rod); const r1 = M(new THREE.CylinderGeometry(0.015, 0.015, 0.5, 8), dark); r1.position.y = 0.25; rod.add(r1); const hd = M(new THREE.CapsuleGeometry(0.03, 0.4, 4, 10), new THREE.MeshStandardMaterial({ map: woodTex("#8a6a42", 2) })); hd.rotation.z = Math.PI / 2; hd.position.y = 0.5; rod.add(hd);
  rod.position.y = 0.6; g.userData.rod = rod; g.userData.prop = true; return g;
}
// ======================================================================
// OPERATION TITANIC additions
// ======================================================================
const burlapTex = (seed = 1, base = "#a8895a") => ctex(256, 256, (c, w, h) => {
  c.fillStyle = base; c.fillRect(0, 0, w, h); const r = rng(seed);
  for (let y = 0; y < h; y += 4) { c.fillStyle = `rgba(60,40,15,${0.12 + r() * 0.1})`; c.fillRect(0, y, w, 1.5); }
  for (let x = 0; x < w; x += 4) { c.fillStyle = `rgba(255,240,200,${0.06 + r() * 0.08})`; c.fillRect(x, 0, 1.5, h); }
  for (let i = 0; i < 30; i++) { c.fillStyle = `rgba(80,55,25,${r() * 0.25})`; c.beginPath(); c.arc(r() * w, r() * h, 3 + r() * 10, 0, 7); c.fill(); }
  c.strokeStyle = "rgba(50,30,10,0.75)"; c.lineWidth = 3; c.setLineDash([8, 6]); c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w / 2, h); c.stroke(); c.setLineDash([]);
});
const canopyTex = (base = "#ece5d0", alt = "#d6cdb2") => ctex(512, 128, (c, w, h) => { for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? alt : base; c.fillRect((i / 12) * w, 0, w / 12 + 1, h); } c.strokeStyle = "rgba(60,50,30,0.35)"; c.lineWidth = 3; for (let i = 0; i < 12; i++) { c.beginPath(); c.moveTo((i / 12) * w, 0); c.lineTo((i / 12) * w, h); c.stroke(); } });
// "Rupert": knee-high sackcloth paratrooper dummy. origin = feet. userData.set(flop, t), canopy group (hidden by default)
export function rupert(seed = 1) {
  const g = new THREE.Group(); const bm = new THREE.MeshStandardMaterial({ map: burlapTex(seed), roughness: 1 });
  const strapM = mat("#4f5236"); const dark = mat("#2b2a22");
  const torso = new THREE.Group(); torso.position.y = 0.42; g.add(torso);
  const body = M(new THREE.CapsuleGeometry(0.17, 0.34, 6, 14), bm); body.position.y = 0.2; body.scale.set(1, 1, 0.8); torso.add(body);
  const head = M(new THREE.SphereGeometry(0.15, 18, 14), bm); head.position.y = 0.62; head.scale.set(1, 1.05, 0.95); torso.add(head);
  const tie = M(new THREE.TorusGeometry(0.075, 0.018, 6, 18), mat("#6b5430")); tie.rotation.x = Math.PI / 2; tie.position.y = 0.5; torso.add(tie);
  for (const sx of [-1, 1]) { const st = M(new THREE.TorusGeometry(0.175, 0.018, 6, 24), strapM); st.position.set(sx * 0.07, 0.25, 0); st.rotation.y = Math.PI / 2; st.scale.set(1, 1.5, 0.95); torso.add(st); }
  const box = M(new RoundedBoxGeometry(0.14, 0.12, 0.05, 2, 0.02), mat("#c9c3ad", { metalness: 0.3 })); box.position.set(0, 0.24, 0.15); torso.add(box);
  const arms = [], legs = [];
  for (const sx of [-1, 1]) {
    const a = new THREE.Group(); a.position.set(sx * 0.17, 0.4, 0); torso.add(a);
    const am = M(new THREE.CapsuleGeometry(0.05, 0.22, 4, 10), bm); am.position.y = -0.14; a.add(am); a.rotation.z = sx * 0.35; arms.push(a);
    const l = new THREE.Group(); l.position.set(sx * 0.08, 0.02, 0); torso.add(l);
    const lm = M(new THREE.CapsuleGeometry(0.06, 0.26, 4, 10), bm); lm.position.y = -0.2; l.add(lm);
    const ft = M(new THREE.SphereGeometry(0.065, 10, 8), dark); ft.position.set(0, -0.38, 0.03); ft.scale.set(1, 0.7, 1.4); l.add(ft); legs.push(l);
  }
  // canopy: hemisphere above with shroud lines to the shoulders
  const can = new THREE.Group(); g.add(can); can.visible = false;
  const cm = new THREE.MeshStandardMaterial({ map: canopyTex(), roughness: 0.9, side: THREE.DoubleSide });
  const dome = M(new THREE.SphereGeometry(0.95, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), cm); dome.scale.y = 0.75; dome.position.y = 1.45; can.add(dome);
  const lineM = mat("#d9d2bd");
  const rimY = 1.45 + 0.95 * Math.cos(Math.PI * 0.42) * 0.75, rimR = 0.95 * Math.sin(Math.PI * 0.42);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; const A = V(Math.cos(a) * rimR, rimY, Math.sin(a) * rimR), B = V(Math.cos(a) * 0.08, 0.86, Math.sin(a) * 0.06); can.add(M(new THREE.TubeGeometry(new THREE.LineCurve3(A, B), 1, 0.008, 4), lineM, false)); }
  can.userData = { dome };
  g.userData = { torso, head, arms, legs, canopy: can, body,
    set(flop = 0, t = 0) { // 0 = stiff standing doll, 1 = floppy
      arms.forEach((a, i) => { const sx = i ? 1 : -1; a.rotation.set(Math.sin(t * 9 + i) * 0.5 * flop, 0, sx * lerp(0.35, 0.15 + Math.sin(t * 7 + i * 2) * 0.4, flop)); });
      legs.forEach((l, i) => { l.rotation.set(Math.sin(t * 8 + i * 3) * 0.45 * flop, 0, (i ? 1 : -1) * 0.05); });
      torso.rotation.set(Math.sin(t * 6) * 0.15 * flop, 0, Math.sin(t * 5) * 0.12 * flop); head.rotation.set(0, 0, Math.sin(t * 7) * 0.5 * flop);
    } };
  g.userData.set(0, 0); g.userData.prop = true; return g;
}
// merged parachute + dummy for instancing (origin = dummy feet)
export function chuteGeo(seed = 1) {
  const parts = [];
  const dome = new THREE.SphereGeometry(0.95, 14, 6, 0, Math.PI * 2, 0, Math.PI * 0.42); dome.scale(1, 0.75, 1); dome.translate(0, 1.45, 0);
  parts.push(paint(dome, "#e6dfc8", (c, x, y, z) => { if (Math.floor((Math.atan2(z, x) + 3.15) / 0.52) % 2) c.set("#cfc6aa"); if (y < 1.6) c.offsetHSL(0, 0, -0.06); }));
  const body = new THREE.CapsuleGeometry(0.17, 0.34, 3, 8); body.translate(0, 0.62, 0); parts.push(paint(body, "#a8895a"));
  const head = new THREE.SphereGeometry(0.15, 8, 6); head.translate(0, 1.04, 0); parts.push(paint(head, "#a8895a"));
  for (const sx of [-1, 1]) { const l = new THREE.CapsuleGeometry(0.06, 0.26, 2, 6); l.translate(sx * 0.08, 0.24, 0); parts.push(paint(l, "#9a7d50")); }
  const rimY = 1.45 + 0.95 * Math.cos(Math.PI * 0.42) * 0.75, rimR = 0.95 * Math.sin(Math.PI * 0.42);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; parts.push(paint(new THREE.TubeGeometry(new THREE.LineCurve3(V(Math.cos(a) * rimR, rimY, Math.sin(a) * rimR), V(Math.cos(a) * 0.08, 0.9, Math.sin(a) * 0.06)), 1, 0.012, 3), "#d9d2bd")); }
  return mergeGeometries(parts.map(cleanAttrs));
}
export function chuteSwarm(list, seed = 1) { // list: {x,y,z,s,ph}
  const im = new THREE.InstancedMesh(chuteGeo(seed), vcMat({ side: THREE.DoubleSide }), list.length); im.castShadow = false; im.receiveShadow = false; im.frustumCulled = false;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
  im.userData.update = (t, fall = 1.2) => { list.forEach((o, j) => { const sw = Math.sin(t * 1.3 + o.ph) * 0.18; e.set(sw * 0.6, o.ph, sw); q.setFromEuler(e); s.setScalar(o.s); p.set(o.x + Math.sin(t * 0.7 + o.ph) * 0.4, o.y - t * fall * o.s, o.z); m4.compose(p, q, s); im.setMatrixAt(j, m4); }); im.instanceMatrix.needsUpdate = true; };
  im.userData.update(0); im.userData.prop = true; return im;
}
// twin-engine transport plane (nose +z), invasion stripes, open side door on the left (-x) at the rear
export function transportPlane(seed = 1) {
  const g = new THREE.Group();
  const skin = ctex(1024, 256, (c, w, h) => { c.fillStyle = "#5c6143"; c.fillRect(0, 0, w, h); const r = rng(seed); for (let i = 0; i < 3000; i++) { c.fillStyle = `rgba(0,0,0,${r() * 0.07})`; c.fillRect(r() * w, r() * h, 3, 3); } c.strokeStyle = "rgba(0,0,0,0.28)"; c.lineWidth = 2; for (let y = 0; y < h; y += 16) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? "#1b1b1b" : "#efefe8"; c.fillRect(0, h * 0.7 + i * 9, w, 9); } });
  const sm = new THREE.MeshStandardMaterial({ map: skin, roughness: 0.6, metalness: 0.15 }); const dark = mat("#1f201c", { metalness: 0.4, roughness: 0.5 });
  const stripeT = ctex(256, 64, (c, w, h) => { c.fillStyle = "#5c6143"; c.fillRect(0, 0, w, h); for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? "#1b1b1b" : "#efefe8"; c.fillRect(w * 0.55 + i * 18, 0, 18, h); } });
  const wm = new THREE.MeshStandardMaterial({ map: stripeT, roughness: 0.6 });
  const L = 15, R = 1.25, prof = [];
  for (let i = 0; i <= 30; i++) { const u = i / 30; let r = R; if (u < 0.16) r = R * Math.sqrt(1 - Math.pow(1 - u / 0.16, 2)); if (u > 0.62) r = R * (1 - Math.pow((u - 0.62) / 0.38, 1.6) * 0.82); prof.push(new THREE.Vector2(Math.max(0.03, r), u * L)); }
  const fus = M(new THREE.LatheGeometry(prof, 28), sm); fus.rotation.x = -Math.PI / 2; fus.position.z = L * 0.38; g.add(fus);
  const cock = M(new THREE.SphereGeometry(0.9, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat("#22303a", { roughness: 0.2, metalness: 0.4 })); cock.scale.set(1.15, 0.5, 1.2); cock.position.set(0, 0.75, L * 0.38 - 1.6); g.add(cock);
  for (let i = 0; i < 4; i++) for (const sx of [-1, 1]) { const wdw = M(new THREE.CircleGeometry(0.17, 14), mat("#ffd9a0", { emissive: "#ffb060", emissiveIntensity: 0.6 })); wdw.position.set(sx * (R + 0.01), 0.35, L * 0.38 - 4 - i * 1.3); wdw.rotation.y = sx * Math.PI / 2; g.add(wdw); }
  const wing = M(new RoundedBoxGeometry(26, 0.22, 2.8, 2, 0.1), wm); wing.position.set(0, -0.45, 1.4); g.add(wing);
  wing.geometry.attributes.uv && 0;
  const props = [];
  for (const sx of [-1, 1]) {
    const nac = M(new THREE.CapsuleGeometry(0.62, 2.0, 6, 18), sm); nac.rotation.x = Math.PI / 2; nac.position.set(sx * 4.6, -0.3, 2.4); g.add(nac);
    const cowl = M(new THREE.TorusGeometry(0.6, 0.12, 8, 24), dark); cowl.position.set(sx * 4.6, -0.3, 3.7); g.add(cowl);
    const pr = new THREE.Group(); pr.position.set(sx * 4.6, -0.3, 3.95); g.add(pr); props.push(pr);
    const hub = M(new THREE.ConeGeometry(0.22, 0.4, 14), dark); hub.rotation.x = Math.PI / 2; pr.add(hub);
    for (let b = 0; b < 3; b++) { const bl = M(new RoundedBoxGeometry(0.16, 1.4, 0.04, 2, 0.02), dark); bl.position.y = 0.7; const bg = new THREE.Group(); bg.add(bl); bg.rotation.z = (b / 3) * Math.PI * 2; pr.add(bg); }
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.5, 32), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.1, depthWrite: false })); disc.userData.noGB = true; disc.position.z = 0.05; pr.add(disc);
  }
  const tail = M(new RoundedBoxGeometry(8, 0.14, 1.6, 2, 0.06), sm); tail.position.set(0, 0.3, L * 0.38 - L + 1.0); g.add(tail);
  const fin = M(new RoundedBoxGeometry(0.16, 2.6, 2.0, 2, 0.08), sm); fin.position.set(0, 1.5, L * 0.38 - L + 1.2); fin.rotation.x = -0.25; g.add(fin);
  // open door: dark-red glowing rectangle on the left side, rear
  const door = M(new THREE.PlaneGeometry(1.0, 1.6), new THREE.MeshBasicMaterial({ color: "#5a1010" })); door.position.set(-R - 0.03, 0.05, -3.6); door.rotation.y = -Math.PI / 2; g.add(door);
  const lamp = M(new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshBasicMaterial({ color: "#ff3a2a" })); lamp.position.set(-R - 0.02, 0.85, -2.85); g.add(lamp);
  g.userData.door = V(-R - 0.1, 0.0, -3.6);
  g.userData.update = (t) => props.forEach((p, i) => (p.rotation.z = t * 55 * (i ? 1 : -1)));
  g.userData.prop = true; return g;
}
// beach obstacle "hedgehog": three crossed steel beams
export function hedgehog(seed = 1) { const g = new THREE.Group(); const m = mat("#4a3b30", { metalness: 0.4, roughness: 0.7 }); for (let i = 0; i < 3; i++) { const b = M(new RoundedBoxGeometry(0.18, 2.2, 0.18, 2, 0.03), m); const e = [[0.8, 0, 0], [0, 0, 0.8], [-0.55, 0.9, -0.55]][i]; b.rotation.set(...e); b.position.y = 0.8; g.add(b); } g.rotation.y = seed; g.userData.prop = true; return g; }
// landing craft: boxy hull, front ramp (userData.ramp rotation.x: 0 = up, ~1.3 = down). bow faces -z
export function landingCraft(seed = 1) {
  const g = new THREE.Group(); const sm = new THREE.MeshStandardMaterial({ map: woodTex("#6c7258", seed + 5), roughness: 0.8 }); const steel = mat("#5d6457", { metalness: 0.3, roughness: 0.6 });
  const floor = M(new RoundedBoxGeometry(3.4, 0.3, 8, 2, 0.08), steel); floor.position.y = 0.1; g.add(floor);
  for (const sx of [-1, 1]) { const w = M(new RoundedBoxGeometry(0.2, 1.9, 8, 2, 0.06), sm); w.position.set(sx * 1.7, 1.0, 0); g.add(w); }
  const back = M(new RoundedBoxGeometry(3.6, 2.4, 0.3, 2, 0.06), sm); back.position.set(0, 1.2, 4.0); g.add(back);
  const wh = M(new RoundedBoxGeometry(1.2, 0.9, 0.9, 2, 0.06), steel); wh.position.set(0.9, 2.8, 4.0); g.add(wh);
  const rg = new THREE.Group(); rg.position.set(0, 0.2, -4.0); g.add(rg);
  const ramp = M(new RoundedBoxGeometry(3.3, 2.2, 0.22, 2, 0.06), steel); ramp.position.y = 1.1; rg.add(ramp);
  for (let i = 0; i < 4; i++) { const r = M(new RoundedBoxGeometry(3.0, 0.06, 0.1, 1, 0.02), mat("#41463d")); r.position.set(0, 0.3 + i * 0.5, -0.14); rg.add(r); }
  g.userData.ramp = rg; g.userData.prop = true; return g;
}
// concrete pillbox with a gun slit
export function bunker() {
  const g = new THREE.Group(); const cm = new THREE.MeshStandardMaterial({ map: ctex(256, 256, (c, w, h) => { c.fillStyle = "#a9a59a"; c.fillRect(0, 0, w, h); const r = rng(4); for (let i = 0; i < 4000; i++) { c.fillStyle = `rgba(0,0,0,${r() * 0.09})`; c.fillRect(r() * w, r() * h, 2, 2); } c.strokeStyle = "rgba(60,60,55,0.4)"; c.lineWidth = 3; for (let y = 40; y < h; y += 64) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } }), roughness: 0.95 });
  const b = M(new RoundedBoxGeometry(5, 2.2, 4, 3, 0.3), cm); b.position.y = 1.0; g.add(b);
  const slit = M(new THREE.BoxGeometry(2.6, 0.32, 0.1), new THREE.MeshBasicMaterial({ color: "#0f0f0f" })); slit.position.set(0, 1.35, 2.01); g.add(slit);
  const top = M(new RoundedBoxGeometry(5.4, 0.35, 4.4, 2, 0.12), cm); top.position.y = 2.2; g.add(top);
  g.userData.prop = true; return g;
}
// a commando's loudspeaker: wooden box + flared horn (horn axis +z)
export function speakerBox() {
  const g = new THREE.Group(); const wood = new THREE.MeshStandardMaterial({ map: woodTex("#5e4a32", 21), roughness: 0.8 }); const horn = mat("#3e4434", { metalness: 0.35, roughness: 0.5 });
  const bx = M(new RoundedBoxGeometry(0.7, 0.55, 0.55, 2, 0.05), wood); bx.position.y = 0.28; g.add(bx);
  const h = M(new THREE.CylinderGeometry(0.42, 0.07, 0.9, 24, 1, true), new THREE.MeshStandardMaterial({ color: "#3e4434", metalness: 0.35, roughness: 0.5, side: THREE.DoubleSide })); h.rotation.x = Math.PI / 2; h.position.set(0, 0.75, 0.35); g.add(h);
  const rim = M(new THREE.TorusGeometry(0.42, 0.03, 6, 28), horn); rim.position.set(0, 0.75, 0.8); g.add(rim);
  const st = M(new THREE.CylinderGeometry(0.04, 0.04, 0.3, 8), horn); st.position.set(0, 0.62, 0); g.add(st);
  const dial = M(new THREE.CylinderGeometry(0.07, 0.07, 0.03, 14), mat("#c9a24a", { metalness: 0.7 })); dial.rotation.x = Math.PI / 2; dial.position.set(0.18, 0.3, 0.29); g.add(dial);
  g.userData.mouth = V(0, 0.75, 0.85); g.userData.prop = true; return g;
}
// ================= WEINSBERG (1140) additions =================
export function stoneTex(base = "#b8ae9c", seed = 3, rows = 8, cols = 6) {
  const t = ctex(512, 512, (c, w, h) => {
    c.fillStyle = "#6e665a"; c.fillRect(0, 0, w, h); const r = rng(seed), bh = h / rows;
    for (let j = 0; j < rows; j++) { const off = (j % 2) * 0.5; for (let i = -1; i <= cols; i++) { const bw = w / cols, x = (i + off) * bw; const col = C(base); col.offsetHSL((r() - 0.5) * 0.03, (r() - 0.5) * 0.08, (r() - 0.5) * 0.12); c.fillStyle = "#" + col.getHexString(); c.beginPath(); c.roundRect(x + 3, j * bh + 3, bw - 6, bh - 6, 7); c.fill(); c.fillStyle = "rgba(255,255,255,0.12)"; c.fillRect(x + 6, j * bh + 5, bw - 14, 4); c.fillStyle = "rgba(0,0,0,0.12)"; c.fillRect(x + 6, j * bh + bh - 10, bw - 12, 4); } }
    for (let i = 0; i < 3000; i++) { c.fillStyle = `rgba(0,0,0,${r() * 0.1})`; c.fillRect(r() * w, r() * h, 2, 2); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const stoneM = (rx, ry, base, seed) => { const t = stoneTex(base, seed); t.repeat.set(rx, ry); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 }); };
const roofTex = (col) => ctex(256, 256, (c, w, h) => { c.fillStyle = col; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 22) for (let x = (y / 22) % 2 ? 0 : 14; x < w; x += 28) { c.fillStyle = "rgba(0,0,0,0.18)"; c.beginPath(); c.arc(x + 14, y + 20, 13, 0, Math.PI); c.fill(); c.strokeStyle = "rgba(0,0,0,0.3)"; c.lineWidth = 2; c.stroke(); } });
function coneRoof(r, h, col = "#a8432e") { const m = M(new THREE.ConeGeometry(r, h, 24), new THREE.MeshStandardMaterial({ map: roofTex(col), roughness: 0.8 })); return m; }
function merlons(len, y, d, m, step = 1.0) { const g = new THREE.Group(); const n = Math.floor(len / step); for (let i = 0; i < n; i++) { if (i % 2) continue; const b = M(new THREE.BoxGeometry(step * 0.9, 0.7, d), m); b.position.set(-len / 2 + (i + 0.5) * step, y + 0.35, 0); g.add(b); } return g; }
export function house(seed = 1) {
  const g = new THREE.Group(), r = rng(seed);
  const w = 2.6 + r() * 1.2, d = 2.4 + r() * 0.8, h = 2.2 + r() * 0.8;
  const wall = ctex(256, 256, (c, W, H) => { c.fillStyle = "#efe3c6"; c.fillRect(0, 0, W, H); c.fillStyle = "#5a3a22"; c.fillRect(0, 0, W, 14); c.fillRect(0, H - 14, W, 14); c.fillRect(0, 0, 14, H); c.fillRect(W - 14, 0, 14, H); c.fillRect(W / 2 - 7, 0, 14, H); c.save(); c.lineWidth = 12; c.strokeStyle = "#5a3a22"; c.beginPath(); c.moveTo(14, H - 14); c.lineTo(W / 2, 14); c.lineTo(W - 14, H - 14); c.stroke(); c.restore(); c.fillStyle = "#3a4a5a"; c.fillRect(W * 0.18, H * 0.3, 40, 40); c.fillRect(W * 0.66, H * 0.3, 40, 40); });
  const b = M(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ map: wall, roughness: 0.9 })); b.position.y = h / 2; g.add(b);
  const sh = new THREE.Shape(); sh.moveTo(-w / 2 - 0.25, 0); sh.lineTo(0, 1.5); sh.lineTo(w / 2 + 0.25, 0); sh.lineTo(-w / 2 - 0.25, 0);
  const rg = new THREE.ExtrudeGeometry(sh, { depth: d + 0.4, bevelEnabled: false }); rg.translate(0, h, -d / 2 - 0.2);
  g.add(M(rg, new THREE.MeshStandardMaterial({ map: roofTex(["#a8432e", "#8a5a3a", "#b5653a"][seed % 3]), roughness: 0.85 })));
  const door = M(new THREE.BoxGeometry(0.7, 1.3, 0.05), new THREE.MeshStandardMaterial({ map: woodTex("#6a4224", seed), roughness: 0.8 })); door.position.set(0, 0.65, d / 2 + 0.02); g.add(door);
  g.userData.prop = true; return g;
}
// castle on a plateau: curtain wall polygon, gatehouse with opening doors on +z, towers, keep, houses.  ruin = broken version (today)
export function castle(o = {}) {
  const g = new THREE.Group(), ruin = !!o.ruin, r = rng(ruin ? 77 : 7);
  const RW = o.RW || 11, N = 12, WH = ruin ? 3.6 : 5.2, WT = 1.3;
  const wm = stoneM(4, 2, ruin ? "#a49f92" : "#bdb29e", 3), tm = stoneM(5, 3, ruin ? "#9d998c" : "#b4a993", 5);
  const verts = []; for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2 + Math.PI / N; verts.push(V(Math.sin(a) * RW, 0, Math.cos(a) * RW)); }
  for (let i = 0; i < N; i++) {
    const a0 = verts[i], a1 = verts[(i + 1) % N], mid = a0.clone().add(a1).multiplyScalar(0.5), len = a0.distanceTo(a1);
    if (Math.abs(Math.atan2(mid.x, mid.z)) < 0.3) continue; // gate gap on +z
    if (ruin && r() < 0.25) continue;
    const hh = ruin ? WH * (0.4 + r() * 0.7) : WH;
    const seg = new THREE.Group(); seg.position.copy(mid); seg.rotation.y = Math.atan2(a1.x - a0.x, a1.z - a0.z) - Math.PI / 2;
    const b = M(new THREE.BoxGeometry(len + 0.4, hh, WT), wm); b.position.y = hh / 2; seg.add(b);
    if (!ruin) seg.add(merlons(len, hh, WT * 0.6, wm)); else { const k = M(new THREE.BoxGeometry(len * 0.4, 0.8, WT), wm); k.position.set((r() - 0.5) * len * 0.5, hh + 0.2, 0); k.rotation.z = (r() - 0.5) * 0.4; seg.add(k); }
    g.add(seg);
  }
  // corner towers
  for (let i = 0; i < N; i += 3) { if (i === 0 || i === N - 1) continue; const v = verts[i]; const th = ruin ? 3 + r() * 3 : 7.2; const t = M(new THREE.CylinderGeometry(1.6, 1.75, th, 20), tm); t.position.set(v.x, th / 2, v.z); g.add(t); if (!ruin) { const rf = coneRoof(2.0, 2.6); rf.position.set(v.x, th + 1.3, v.z); g.add(rf); } }
  // gatehouse: block with arched opening + two flanking round towers
  const GW = 5.0, GH = ruin ? 4.6 : 6.4, GD = 2.6, AW = 2.6, AH = 3.6;
  const shp = new THREE.Shape(); shp.moveTo(-GW / 2, 0); shp.lineTo(GW / 2, 0); shp.lineTo(GW / 2, GH); shp.lineTo(-GW / 2, GH); shp.lineTo(-GW / 2, 0);
  const hole = new THREE.Path(); hole.moveTo(-AW / 2, 0); hole.lineTo(AW / 2, 0); hole.lineTo(AW / 2, AH - AW / 2); hole.absarc(0, AH - AW / 2, AW / 2, 0, Math.PI, false); hole.lineTo(-AW / 2, 0); shp.holes.push(hole);
  const gg = new THREE.ExtrudeGeometry(shp, { depth: GD, bevelEnabled: false, curveSegments: 16 }); gg.translate(0, 0, -GD / 2);
  const gm = stoneM(0.5, 0.5, ruin ? "#a49f92" : "#c2b7a2", 4); gm.map.repeat.set(0.45, 0.4);
  const gate = new THREE.Group(); gate.position.set(0, 0, RW); g.add(gate);
  gate.add(M(gg, gm));
  if (!ruin) { const mm = merlons(GW, GH, GD * 0.7, wm, 0.9); gate.add(mm); }
  for (const sx of [-1, 1]) { const th = ruin ? 4.5 + r() * 2 : 8.2; const t = M(new THREE.CylinderGeometry(1.7, 1.85, th, 22), tm); t.position.set(sx * (GW / 2 + 1.1), th / 2, 0.3); gate.add(t); if (!ruin) { const rf = coneRoof(2.15, 3); rf.position.set(sx * (GW / 2 + 1.1), th + 1.5, 0.3); gate.add(rf); const fl = banner(sx < 0 ? "#2f4a8a" : "#b5222a"); fl.position.set(sx * (GW / 2 + 1.1), th + 3.0, 0.3); gate.add(fl); g.userData.flags = (g.userData.flags || []).concat(fl); } }
  // door leaves hinged at the arch sides (open = swing inward)
  const dm = new THREE.MeshStandardMaterial({ map: woodTex("#6a4426", 5), roughness: 0.8 });
  const leaves = [];
  if (!ruin) for (const sx of [-1, 1]) { const hinge = new THREE.Group(); hinge.position.set(sx * AW / 2, 0, -0.3); const lf = M(new RoundedBoxGeometry(AW / 2, AH - 0.2, 0.18, 2, 0.03), dm); lf.position.set(-sx * AW / 4, (AH - 0.2) / 2, 0); hinge.add(lf); for (const y of [0.8, 2.2]) { const band = M(new THREE.BoxGeometry(AW / 2 * 0.95, 0.12, 0.22), mat("#2a2a2a", { metalness: 0.6, roughness: 0.4 })); band.position.set(-sx * AW / 4, y, 0); hinge.add(band); } gate.add(hinge); leaves.push({ hinge, sx }); }
  g.userData.openGate = (k) => leaves.forEach(({ hinge, sx }) => (hinge.rotation.y = sx * -k * 1.6));
  g.userData.gateZ = RW + GD / 2; g.userData.arch = { AW, AH };
  // keep
  const KH = ruin ? 7.5 : 13; const keep = M(new THREE.BoxGeometry(5, KH, 5), stoneM(3, 5, ruin ? "#9d998c" : "#b4a993", 6)); keep.position.set(-1, KH / 2, -4); g.add(keep);
  if (!ruin) { const km = merlons(5, KH, 0.6, wm, 0.8); km.position.set(-1, 0, -1.5); g.add(km); const rf = coneRoof(3.6, 4, "#7a3a2a"); rf.rotation.y = Math.PI / 4; rf.position.set(-1, KH + 2, -4); g.add(rf); const fl = banner("#e2b83c"); fl.position.set(-1, KH + 4.3, -4); g.add(fl); g.userData.flags = (g.userData.flags || []).concat(fl); }
  // houses inside
  if (!ruin) { [[5, -2, -0.6], [5.5, 3.5, -1.2], [-6, 3, 1.4], [-6.5, -2.5, 1.6], [2.5, -6.5, 0.2], [4.5, 7, -2.4], [-5, 7.2, 2.2]].forEach(([x, z, ry], i) => { const hz = house(i + 2); hz.position.set(x, 0, z); hz.rotation.y = ry; g.add(hz); }); }
  else { for (let i = 0; i < 14; i++) { const s = M(new THREE.DodecahedronGeometry(0.4 + r() * 0.5, 0), wm); s.position.set((r() - 0.5) * 16, 0.2, (r() - 0.5) * 16); g.add(s); } }
  g.userData.prop = true; return g;
}
export function banner(col = "#b5222a", emblem = "#f2d24a") {
  const g = new THREE.Group();
  const pole = M(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 8), woodTex ? new THREE.MeshStandardMaterial({ map: woodTex("#6a4426", 9), roughness: 0.8 }) : mat("#6a4426")); pole.position.y = 1.1; g.add(pole);
  const t = ctex(128, 96, (c, w, h) => { c.fillStyle = col; c.fillRect(0, 0, w, h); c.fillStyle = emblem; c.beginPath(); c.arc(w * 0.4, h / 2, 22, 0, 7); c.fill(); });
  const geo = new THREE.PlaneGeometry(1.4, 0.9, 12, 4); geo.translate(0.7, 0, 0);
  const cl = M(geo, new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, side: THREE.DoubleSide })); cl.position.y = 1.75; g.add(cl);
  const base = geo.attributes.position.array.slice();
  g.userData.update = (tt) => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = base[i * 3]; p.setZ(i, Math.sin(x * 3 - tt * 6) * 0.12 * x); } p.needsUpdate = true; };
  g.userData.prop = true; return g;
}
export function pavilion(col = "#b5222a", col2 = "#f1e6cf", r0 = 2.4, seed = 1) {
  const g = new THREE.Group();
  const t = ctex(512, 256, (c, w, h) => { const n = 12; for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? col : col2; c.fillRect((i * w) / n, 0, w / n + 1, h); } c.fillStyle = "rgba(0,0,0,0.08)"; for (let y = 0; y < h; y += 8) c.fillRect(0, y, w, 2); });
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, side: THREE.DoubleSide });
  const wall = M(new THREE.CylinderGeometry(r0, r0, 2.0, 24, 1, true, 0.35, Math.PI * 2 - 0.7), m); wall.position.y = 1.0; g.add(wall);
  const roof = M(new THREE.ConeGeometry(r0 + 0.3, 2.2, 24, 1, true), m); roof.position.y = 3.1; g.add(roof);
  const val = ctex(512, 64, (c, w, h) => { c.fillStyle = col; c.fillRect(0, 0, w, h); c.fillStyle = col2; for (let x = 0; x < w; x += 32) { c.beginPath(); c.moveTo(x, h * 0.4); c.lineTo(x + 16, h); c.lineTo(x + 32, h * 0.4); c.fill(); } });
  const v = M(new THREE.CylinderGeometry(r0 + 0.3, r0 + 0.3, 0.35, 24, 1, true), new THREE.MeshStandardMaterial({ map: val, roughness: 0.9, side: THREE.DoubleSide, transparent: true, alphaTest: 0.1 })); v.position.y = 1.85; g.add(v);
  const fl = banner(col, col2); fl.position.y = 3.9; fl.scale.setScalar(0.7); g.add(fl); g.userData.flag = fl;
  g.userData.prop = true; return g;
}
export function throne() {
  const g = new THREE.Group(); const wm = new THREE.MeshStandardMaterial({ map: woodTex("#7a4a22", 11), roughness: 0.7 }); const gold = mat("#e2b83c", { metalness: 0.8, roughness: 0.3 }); const red = mat("#a8222a", { roughness: 0.9 });
  const seat = M(new RoundedBoxGeometry(1.1, 0.18, 0.9, 2, 0.04), red); seat.position.y = 0.55; g.add(seat);
  const base = M(new RoundedBoxGeometry(1.15, 0.5, 0.95, 2, 0.04), wm); base.position.y = 0.25; g.add(base);
  const back = M(new RoundedBoxGeometry(1.15, 1.7, 0.16, 2, 0.04), wm); back.position.set(0, 1.35, -0.42); g.add(back);
  const pad = M(new RoundedBoxGeometry(0.85, 1.2, 0.06, 2, 0.02), red); pad.position.set(0, 1.3, -0.33); g.add(pad);
  for (const sx of [-1, 1]) { const k = M(new THREE.SphereGeometry(0.1, 12, 10), gold); k.position.set(sx * 0.55, 2.22, -0.42); g.add(k); const arm = M(new RoundedBoxGeometry(0.14, 0.12, 0.85, 2, 0.04), wm); arm.position.set(sx * 0.55, 0.85, 0); g.add(arm); }
  const dais = M(new THREE.CylinderGeometry(1.4, 1.5, 0.2, 24), mat("#7a2a2a", { roughness: 1 })); dais.position.y = -0.0; g.add(dais);
  g.userData.prop = true; return g;
}
export function cookPot() {
  const g = new THREE.Group(); const m = mat("#2a2a2c", { metalness: 0.5, roughness: 0.5 });
  const pr = []; for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI * 0.62; pr.push(new THREE.Vector2(Math.sin(a + 0.35) * 0.32, -Math.cos(a + 0.35) * 0.3)); }
  const b = M(new THREE.LatheGeometry(pr, 24), new THREE.MeshStandardMaterial({ color: "#2a2a2c", metalness: 0.5, roughness: 0.5, side: THREE.DoubleSide })); g.add(b);
  const rim = M(new THREE.TorusGeometry(0.3, 0.025, 8, 24), m); rim.rotation.x = Math.PI / 2; rim.position.y = 0.1; g.add(rim);
  const h = M(new THREE.TorusGeometry(0.28, 0.015, 6, 24, Math.PI), m); h.position.y = 0.1; g.add(h);
  g.userData.prop = true; return g;
}
export function jewelChest() {
  const g = new THREE.Group(); const wm = new THREE.MeshStandardMaterial({ map: woodTex("#6a3a1a", 13), roughness: 0.7 }); const gold = mat("#e2b83c", { metalness: 0.85, roughness: 0.25 });
  const b = M(new RoundedBoxGeometry(0.6, 0.36, 0.4, 2, 0.03), wm); b.position.y = 0.18; g.add(b);
  for (const x of [-0.2, 0.2]) { const band = M(new THREE.BoxGeometry(0.06, 0.38, 0.42), gold); band.position.set(x, 0.18, 0); g.add(band); }
  const lidG = new THREE.Group(); lidG.position.set(0, 0.36, -0.2); g.add(lidG); const lid = M(new THREE.CylinderGeometry(0.2, 0.2, 0.6, 16, 1, false, 0, Math.PI), wm); lid.rotation.z = Math.PI / 2; lid.position.z = 0.2; lidG.add(lid);
  const coins = M(new THREE.CylinderGeometry(0.26, 0.26, 0.06, 20), gold); coins.position.y = 0.36; coins.scale.z = 0.7; g.add(coins);
  const r = rng(4); for (let i = 0; i < 5; i++) { const j = M(new THREE.OctahedronGeometry(0.05), mat(["#c92a3a", "#2a62c9", "#2ac96a"][i % 3], { roughness: 0.1, metalness: 0.2 })); j.position.set((r() - 0.5) * 0.4, 0.42, (r() - 0.5) * 0.2); g.add(j); }
  const neck = M(new THREE.TorusGeometry(0.12, 0.014, 6, 24), gold); neck.position.set(0.18, 0.43, 0.12); neck.rotation.x = 1.2; g.add(neck);
  g.userData.lid = lidG; g.userData.prop = true; return g;
}
