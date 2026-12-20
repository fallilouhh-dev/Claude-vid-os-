// Procedural winter world: terrain, trees, rocks, logs, tracks, sky, night, fire, camp, border, tanks.
// Everything is coded (no external models) and deterministic.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { SimplexNoise } from "three/addons/math/SimplexNoise.js";
import { RoundedBoxGeometry } from "three/addons/RoundedBoxGeometry.js";
import { V, clamp, lerp, rng, ctex, M, woodTex } from "./toon.js";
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
