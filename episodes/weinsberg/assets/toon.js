// CopyMaster-style toon characters: pickle body, big round white head with painted 2D face,
// stick arms/legs with ball hands, thick black inverted-hull outlines.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/RoundedBoxGeometry.js";
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, u) => a + (b - a) * u;
export const seg = (t, a, d) => clamp((t - a) / d, 0, 1);
export const eio = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
export const eout = (u) => 1 - Math.pow(1 - u, 3);
export const ein = (u) => u * u * u;
export function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
// ---------------- materials ----------------
const cache = new Map();
export function mat(c, o = {}) {
  const k = c + JSON.stringify(o);
  if (!o.noCache && cache.has(k)) return cache.get(k);
  const { noCache, ...rest } = o;
  const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, metalness: 0, ...rest });
  if (!noCache) cache.set(k, m);
  return m;
}
const OUT = new THREE.ShaderMaterial({
  uniforms: { w: { value: 0.03 }, c: { value: new THREE.Color("#141018") } },
  vertexShader: `uniform float w; void main(){ vec3 p = position + normal * w; gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.0); }`,
  fragmentShader: `uniform vec3 c; void main(){ gl_FragColor = vec4(c,1.0); }`,
  side: THREE.BackSide,
});
const outCache = new Map();
function outMat(w) { if (!outCache.has(w)) { const m = OUT.clone(); m.uniforms.w.value = w; outCache.set(w, m); } return outCache.get(w); }
// inverted hull outline (w in local units of the mesh)
export function ol(mesh) { return mesh; } // outlines now come from the ink post-pass
export function M(geo, m, sh = true) { const x = new THREE.Mesh(geo, m); x.castShadow = sh; x.receiveShadow = true; return x; }
export function ctex(w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// ---------------- faces ----------------
const faceCache = new Map();
function drawFace(g, W, H, f) {
  g.clearRect(0, 0, W, H);
  const cx = W / 2, ey = H * 0.42, sp = 62 * (f.eyeSpread || 1), R = 46 * (f.eyeSize || 1);
  const ink = "#16121c";
  g.lineCap = "round"; g.lineJoin = "round";
  const px = (f.look ? f.look[0] : 0) * R * 0.45, py = (f.look ? f.look[1] : 0) * R * 0.45;
  const eye = (x, side) => {
    const e = f.eyes;
    if (e === "closed") { g.lineWidth = 9; g.strokeStyle = ink; g.beginPath(); g.arc(x, ey + 6, R * 0.75, Math.PI * 1.12, Math.PI * 1.88); g.stroke(); return; }
    if (e === "happy") { g.lineWidth = 9; g.strokeStyle = ink; g.beginPath(); g.arc(x, ey + 14, R * 0.7, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); return; }
    if (e === "x") { g.lineWidth = 10; g.strokeStyle = ink; const r = R * 0.6; g.beginPath(); g.moveTo(x - r, ey - r); g.lineTo(x + r, ey + r); g.moveTo(x + r, ey - r); g.lineTo(x - r, ey + r); g.stroke(); return; }
    if (e === "line") { g.lineWidth = 10; g.strokeStyle = ink; g.beginPath(); g.moveTo(x - R * 0.7, ey); g.lineTo(x + R * 0.7, ey); g.stroke(); return; }
    const r = e === "wide" ? R * 1.18 : R;
    g.fillStyle = "#fff"; g.strokeStyle = ink; g.lineWidth = 8;
    g.beginPath(); g.ellipse(x, ey, r * 0.86, r, 0, 0, 7); g.fill(); g.stroke();
    const pr = e === "wide" ? r * 0.26 : r * 0.42;
    g.fillStyle = ink; g.beginPath(); g.arc(x + px, ey + py + 4, pr, 0, 7); g.fill();
    g.fillStyle = "#fff"; g.beginPath(); g.arc(x + px - pr * 0.35, ey + py - pr * 0.3, pr * 0.28, 0, 7); g.fill();
    // lids
    const lid = e === "smug" ? 0.5 : e === "squint" ? 0.62 : e === "angry" ? 0.32 : e === "tired" ? 0.45 : 0;
    if (lid > 0) {
      g.save(); g.beginPath(); g.ellipse(x, ey, r * 0.86, r, 0, 0, 7); g.clip();
      g.fillStyle = f.skin || "#f6f1e8";
      const tilt = e === "angry" ? (side < 0 ? 0.35 : -0.35) : 0;
      g.translate(x, ey - r + lid * 2 * r); g.rotate(tilt); g.fillRect(-r * 1.3, -r * 2.4, r * 2.6, r * 2.4);
      g.restore();
      g.strokeStyle = ink; g.lineWidth = 8; g.save(); g.translate(x, ey - r + lid * 2 * r); g.rotate(e === "angry" ? (side < 0 ? 0.35 : -0.35) : 0);
      g.beginPath(); g.moveTo(-r * 0.9, 0); g.lineTo(r * 0.9, 0); g.stroke(); g.restore();
    }
  };
  eye(cx - sp, -1); eye(cx + sp, 1);
  if (f.lashes && !["closed", "happy", "x", "line"].includes(f.eyes)) { g.strokeStyle = ink; g.lineWidth = 7; for (const sd of [-1, 1]) { const x = cx + sd * sp, r = f.eyes === "wide" ? R * 1.18 : R; for (let k = 0; k < 3; k++) { const a = -Math.PI / 2 + sd * (0.55 + k * 0.32); g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.86, ey + Math.sin(a) * r); g.lineTo(x + Math.cos(a) * (r * 0.86 + 22), ey + Math.sin(a) * (r + 22)); g.stroke(); } } }
  if (f.blush) { g.fillStyle = "rgba(235,110,110,0.35)"; for (const sd of [-1, 1]) { g.beginPath(); g.ellipse(cx + sd * (sp + 46), ey + R + 30, 30, 18, 0, 0, 7); g.fill(); } }
  // brows
  if (f.brows) {
    g.strokeStyle = ink; g.lineWidth = 12;
    const by = ey - R - 20;
    const b = f.brows;
    const seg2 = (x1, y1, x2, y2) => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
    if (b === "angry") { seg2(cx - sp - 40, by - 14, cx - sp + 34, by + 16); seg2(cx + sp + 40, by - 14, cx + sp - 34, by + 16); }
    else if (b === "up") { seg2(cx - sp - 34, by - 4, cx - sp + 30, by - 18); seg2(cx + sp + 34, by - 4, cx + sp - 30, by - 18); }
    else if (b === "sad") { seg2(cx - sp - 34, by - 18, cx - sp + 30, by + 2); seg2(cx + sp + 34, by - 18, cx + sp - 30, by + 2); }
    else if (b === "raise") { seg2(cx - sp - 34, by + 4, cx - sp + 30, by + 4); g.beginPath(); g.arc(cx + sp, by + 14, 38, Math.PI * 1.2, Math.PI * 1.8); g.stroke(); }
    else if (b === "flat") { seg2(cx - sp - 34, by, cx - sp + 30, by); seg2(cx + sp + 34, by, cx + sp - 30, by); }
  }
  // moustache
  const my = H * 0.66;
  if (f.stache) {
    g.fillStyle = f.stacheColor || "#3b2a1e"; g.strokeStyle = ink; g.lineWidth = 5;
    g.beginPath(); g.moveTo(cx, my - 14);
    g.bezierCurveTo(cx - 30, my - 36, cx - 92, my - 22, cx - 104, my + 8);
    g.bezierCurveTo(cx - 70, my - 2, cx - 30, my + 2, cx, my + 2);
    g.bezierCurveTo(cx + 30, my + 2, cx + 70, my - 2, cx + 104, my + 8);
    g.bezierCurveTo(cx + 92, my - 22, cx + 30, my - 36, cx, my - 14);
    g.fill(); g.stroke();
  }
  // mouth
  const mo = f.mouth || "smile", mY = H * 0.74, oy = f.stache ? 16 : 0;
  g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = 9;
  const m = mY + oy;
  if (mo === "smile") { g.beginPath(); g.arc(cx, m - 26, 40, Math.PI * 0.2, Math.PI * 0.8); g.stroke(); }
  else if (mo === "smirk") { g.beginPath(); g.moveTo(cx - 34, m); g.quadraticCurveTo(cx + 10, m + 10, cx + 40, m - 14); g.stroke(); }
  else if (mo === "flat") { g.beginPath(); g.moveTo(cx - 30, m); g.lineTo(cx + 30, m); g.stroke(); }
  else if (mo === "frown") { g.beginPath(); g.arc(cx, m + 30, 36, Math.PI * 1.25, Math.PI * 1.75); g.stroke(); }
  else if (mo === "o") { g.beginPath(); g.ellipse(cx, m, 18, 24, 0, 0, 7); g.fill(); }
  else if (mo === "grit" || mo === "grin") {
    const w = mo === "grin" ? 96 : 84, h = mo === "grin" ? 54 : 40;
    g.fillStyle = "#fff"; g.beginPath(); g.roundRect(cx - w / 2, m - h / 2, w, h, mo === "grin" ? [8, 8, 30, 30] : 12); g.fill(); g.stroke();
    g.lineWidth = 5; g.beginPath(); g.moveTo(cx - w / 2, m); g.lineTo(cx + w / 2, m);
    for (let i = 1; i < 4; i++) { const x = cx - w / 2 + (w * i) / 4; g.moveTo(x, m - h / 2); g.lineTo(x, m + h / 2); } g.stroke();
  } else if (mo === "shout" || mo === "laugh") {
    const w = mo === "laugh" ? 100 : 80, h = mo === "laugh" ? 70 : 90;
    g.fillStyle = "#3a0f16"; g.beginPath();
    if (mo === "laugh") { g.moveTo(cx - w / 2, m - h / 3); g.lineTo(cx + w / 2, m - h / 3); g.quadraticCurveTo(cx + w / 2, m + h * 0.7, cx, m + h * 0.7); g.quadraticCurveTo(cx - w / 2, m + h * 0.7, cx - w / 2, m - h / 3); }
    else g.ellipse(cx, m, w / 2, h / 2, 0, 0, 7);
    g.fill(); g.stroke();
    g.save(); g.clip(); g.fillStyle = "#e0606e"; g.beginPath(); g.ellipse(cx, m + h * 0.45, w * 0.36, h * 0.3, 0, 0, 7); g.fill();
    g.fillStyle = "#fff"; g.fillRect(cx - w / 2, m - h / 2 - 4, w, mo === "laugh" ? h * 0.22 : h * 0.18); g.restore();
  } else if (mo === "puff") {
    // cheeks full of snow: tight little mouth + bulging cheek arcs
    g.beginPath(); g.ellipse(cx, m - 4, 16, 10, 0, 0, 7); g.fill();
    g.fillStyle = "#fff"; g.beginPath(); g.arc(cx - 5, m - 6, 4, 0, 7); g.arc(cx + 6, m - 3, 3, 0, 7); g.fill();
    g.strokeStyle = "rgba(22,18,28,0.75)"; g.lineWidth = 6;
    g.beginPath(); g.arc(cx - 70, m - 18, 34, Math.PI * 0.55, Math.PI * 1.05); g.stroke();
    g.beginPath(); g.arc(cx + 70, m - 18, 34, -Math.PI * 0.05, Math.PI * 0.45); g.stroke();
  } else if (mo === "mumble") {
    g.beginPath(); g.moveTo(cx - 22, m); g.quadraticCurveTo(cx - 8, m - 10, cx, m); g.quadraticCurveTo(cx + 8, m + 10, cx + 22, m); g.stroke();
    g.strokeStyle = "rgba(22,18,28,0.75)"; g.lineWidth = 6;
    g.beginPath(); g.arc(cx - 70, m - 18, 34, Math.PI * 0.55, Math.PI * 1.05); g.stroke();
    g.beginPath(); g.arc(cx + 70, m - 18, 34, -Math.PI * 0.05, Math.PI * 0.45); g.stroke();
  } else if (mo === "wide") { // mouth full of snow wide open
    g.fillStyle = "#3a0f16"; g.beginPath(); g.ellipse(cx, m, 50, 46, 0, 0, 7); g.fill(); g.stroke();
  }
  if (f.blush) { g.fillStyle = "rgba(255,90,110,0.35)"; g.beginPath(); g.ellipse(cx - 110, H * 0.62, 34, 18, 0, 0, 7); g.ellipse(cx + 110, H * 0.62, 34, 18, 0, 0, 7); g.fill(); }
  if (f.sweat) { g.fillStyle = "#8fd3ff"; g.strokeStyle = ink; g.lineWidth = 4; g.beginPath(); const x = cx + 190, y = H * 0.3; g.moveTo(x, y - 30); g.quadraticCurveTo(x + 22, y + 6, x, y + 14); g.quadraticCurveTo(x - 22, y + 6, x, y - 30); g.fill(); g.stroke(); }
  if (f.frost) { g.fillStyle = "rgba(220,240,255,0.95)"; for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(cx - 30 + i * 10, m + 14 + (i % 2) * 5, 5, 0, 7); g.fill(); } }
}
export function faceKey(f) { return JSON.stringify(f); }
function faceTex(f) {
  const k = faceKey(f);
  if (faceCache.has(k)) return faceCache.get(k);
  const t = ctex(512, 384, (g, w, h) => drawFace(g, w, h, f));
  faceCache.set(k, t); return t;
}
// ---------------- procedural textures ----------------
function noiseFill(g, w, h, base, amt, n, seed, size = 3) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const v = (r() - 0.5) * amt; g.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`;
    g.fillRect(r() * w, r() * h, size * (0.5 + r()), size * (0.5 + r()));
  }
}
function weave(g, w, h, a = 0.05) {
  g.strokeStyle = `rgba(0,0,0,${a})`; g.lineWidth = 1;
  for (let y = 0; y < h; y += 4) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  g.strokeStyle = `rgba(255,255,255,${a * 0.7})`;
  for (let x = 0; x < w; x += 4) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
}
function folds(g, w, h, seed, dark = 0.12, n = 26) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = h * (0.15 + r() * 0.8), L = 40 + r() * 90, a = (r() - 0.5) * 1.2 + (r() < 0.5 ? 0 : Math.PI);
    const gr = g.createLinearGradient(x, y, x + Math.cos(a) * L, y + Math.sin(a) * L);
    gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(0.5, `rgba(0,0,0,${dark})`); gr.addColorStop(1, "rgba(0,0,0,0)");
    g.strokeStyle = gr; g.lineWidth = 3 + r() * 5; g.lineCap = "round";
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a + 0.4) * L * 0.5, y + Math.sin(a + 0.4) * L * 0.5, x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke();
    g.strokeStyle = `rgba(255,255,255,${dark * 0.6})`; g.lineWidth = 2;
    g.beginPath(); g.moveTo(x + 4, y - 3); g.quadraticCurveTo(x + Math.cos(a + 0.4) * L * 0.5 + 4, y + Math.sin(a + 0.4) * L * 0.5 - 3, x + Math.cos(a) * L + 4, y + Math.sin(a) * L - 3); g.stroke();
  }
}
function stitches(g, x1, y1, x2, y2, col = "rgba(0,0,0,0.35)") { g.save(); g.setLineDash([7, 6]); g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.restore(); }
const texCache = new Map();
function clothTex(kind, base, seed = 1) {
  const k = kind + base + seed; if (texCache.has(k)) return texCache.get(k);
  const t = ctex(1024, 512, (g, w, h) => {
    noiseFill(g, w, h, base, kind === "snow" ? 0.05 : 0.09, 26000, seed, 2);
    weave(g, w, h, kind === "snow" ? 0.025 : 0.045);
    folds(g, w, h, seed + 7, kind === "snow" ? 0.09 : 0.16);
    const cx = w / 2;
    // side seams + bottom hem
    stitches(g, w * 0.25, 30, w * 0.25, h); stitches(g, w * 0.75, 30, w * 0.75, h);
    stitches(g, 0, h - 26, w, h - 26); stitches(g, 0, h - 34, w, h - 34);
    if (kind === "snow") {
      // short front opening of the anorak
      g.strokeStyle = "rgba(90,100,115,0.55)"; g.lineWidth = 4; g.beginPath(); g.moveTo(cx, 40); g.lineTo(cx, 230); g.stroke();
      stitches(g, cx - 14, 40, cx - 14, 236); stitches(g, cx + 14, 40, cx + 14, 236);
      g.fillStyle = "rgba(160,170,185,0.18)"; for (let i = 0; i < 9; i++) g.fillRect(rng(seed + i)() * w, 260 + i * 22, 50, 6);
    } else if (kind === "med") {
      // laced neckline
      g.strokeStyle = "rgba(0,0,0,0.5)"; g.lineWidth = 5; g.beginPath(); g.moveTo(cx - 30, 10); g.lineTo(cx, 90); g.lineTo(cx + 30, 10); g.stroke();
      g.strokeStyle = "#e9dcc0"; g.lineWidth = 3; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(cx - 22 + i * 7, 24 + i * 22); g.lineTo(cx + 22 - i * 7, 34 + i * 22); g.stroke(); }
    } else if (kind === "mail") {
      g.fillStyle = "#8d949b"; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 12) for (let x = (y / 12) % 2 ? 6 : 0; x < w; x += 12) { g.strokeStyle = "rgba(40,44,50,0.75)"; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, 5.5, 0, 7); g.stroke(); g.strokeStyle = "rgba(230,235,240,0.45)"; g.lineWidth = 1.5; g.beginPath(); g.arc(x - 1, y - 1, 4.5, Math.PI * 1.1, Math.PI * 1.7); g.stroke(); }
    } else {
      g.strokeStyle = "rgba(0,0,0,0.55)"; g.lineWidth = 5; g.beginPath(); g.moveTo(cx, 20); g.lineTo(cx, h - 30); g.stroke();
      stitches(g, cx - 22, 20, cx - 22, h - 30); stitches(g, cx + 22, 20, cx + 22, h - 30);
      if (kind === "us") { // field jacket: zip placket + elbow patches + yoke seam
        g.strokeStyle = "rgba(0,0,0,0.3)"; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 70); g.quadraticCurveTo(cx, 110, w, 70); g.stroke(); stitches(g, 0, 78, w, 78);
      }
      if (kind === "ger") { // tunic: pleated pockets + darker collar band
        g.fillStyle = "rgba(20,40,25,0.25)"; g.fillRect(0, 0, w, 26);
      }
      if (kind === "soviet") { // greatcoat: back pleat + half belt
        g.strokeStyle = "rgba(0,0,0,0.35)"; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 180); g.lineTo(0, h); g.moveTo(w, 180); g.lineTo(w, h); g.stroke();
      }
    }
  });
  t.wrapS = THREE.RepeatWrapping; texCache.set(k, t); return t;
}
function leatherTex(base, seed = 3) {
  const k = "lea" + base + seed; if (texCache.has(k)) return texCache.get(k);
  const t = ctex(256, 128, (g, w, h) => { noiseFill(g, w, h, base, 0.12, 4000, seed, 2); folds(g, w, h, seed, 0.12, 8); stitches(g, 0, 10, w, 10, "rgba(230,200,150,0.4)"); stitches(g, 0, h - 10, w, h - 10, "rgba(230,200,150,0.4)"); });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; texCache.set(k, t); return t;
}
function metalTex(base, seed = 5, chips = null) {
  const k = "met" + base + seed + chips; if (texCache.has(k)) return texCache.get(k);
  const t = ctex(512, 256, (g, w, h) => {
    noiseFill(g, w, h, base, 0.08, 9000, seed, 2);
    const r = rng(seed);
    g.strokeStyle = "rgba(255,255,255,0.12)"; g.lineWidth = 1; for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 40, y + (r() - 0.5) * 12); g.stroke(); }
    if (chips) { for (let i = 0; i < 70; i++) { g.fillStyle = chips; g.beginPath(); const x = r() * w, y = r() * h, s = 2 + r() * 9; g.ellipse(x, y, s, s * (0.4 + r() * 0.6), r() * 3, 0, 7); g.fill(); } }
  });
  t.wrapS = THREE.RepeatWrapping; texCache.set(k, t); return t;
}
export function woodTex(base = "#8a5226", seed = 2) {
  const k = "wood" + base + seed; if (texCache.has(k)) return texCache.get(k);
  const t = ctex(512, 128, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h); const r = rng(seed);
    for (let i = 0; i < 70; i++) { const y = r() * h; g.strokeStyle = r() < 0.5 ? "rgba(40,18,5,0.22)" : "rgba(255,210,150,0.12)"; g.lineWidth = 1 + r() * 2.5; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * 0.02 + i) * 3 + (r() - 0.5) * 2); g.stroke(); }
    for (let i = 0; i < 3; i++) { const x = r() * w, y = r() * h; g.strokeStyle = "rgba(40,18,5,0.3)"; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, 14, 5, 0, 0, 7); g.stroke(); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; texCache.set(k, t); return t;
}
function furTex(base, seed = 4) {
  const k = "fur" + base + seed; if (texCache.has(k)) return texCache.get(k);
  const t = ctex(512, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h); const r = rng(seed);
    for (let i = 0; i < 9000; i++) { const x = r() * w, y = r() * h, L = 4 + r() * 10, a = -1.2 + r() * 0.6; const v = r(); g.strokeStyle = v < 0.5 ? `rgba(0,0,0,${0.12 + r() * 0.2})` : `rgba(255,235,210,${0.08 + r() * 0.15})`; g.lineWidth = 1 + r(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; texCache.set(k, t); return t;
}
function knitTex(base, stripe, seed = 6) {
  const k = "knit" + base + stripe; if (texCache.has(k)) return texCache.get(k);
  const t = ctex(256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 12) for (let x = 0; x < w; x += 10) { g.strokeStyle = "rgba(0,0,0,0.18)"; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 5, y + 10); g.lineTo(x + 10, y); g.stroke(); }
    if (stripe) { g.fillStyle = stripe; g.fillRect(0, h * 0.42, w, 26); g.fillRect(0, h * 0.62, w, 12); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; texCache.set(k, t); return t;
}
function TM(map, o = {}) { return new THREE.MeshStandardMaterial({ map, roughness: 0.85, ...o }); }
// ---------------- body parts ----------------
const PROFILE = (bw, v) => bw * Math.pow(Math.sin(Math.PI * v), 0.55) * (1.06 - 0.14 * v);
function pickleGeo(rx, h) {
  const pts = [];
  for (let i = 0; i <= 32; i++) { const v = i / 32; pts.push(new THREE.Vector2(Math.max(PROFILE(rx, v), 0.001), v * h)); }
  return new THREE.LatheGeometry(pts, 56, Math.PI, Math.PI * 2); // front (+z) at u = 0.5
}
function limb(len, r, m) { const g = new THREE.CylinderGeometry(r, r * 0.92, len, 14); g.translate(0, -len / 2, 0); return M(g, m); }
// closed shell from a 2D profile (outer then inner) — used for helmets / hats (no open edges)
function shellLathe(outer, thick, segs = 56) {
  const pts = outer.map(([r, y]) => new THREE.Vector2(r, y));
  const inner = outer.slice().reverse().map(([r, y]) => new THREE.Vector2(Math.max(0.001, r - thick), y - thick * 0.6));
  return new THREE.LatheGeometry([...pts, ...inner, pts[0].clone()], segs);
}
function mitten(col, cuffCol) {
  const g = new THREE.Group(); const m = col.isMaterial ? col : mat(col);
  const palm = M(new THREE.SphereGeometry(0.075, 18, 14), m); palm.scale.set(0.95, 1.25, 0.8); palm.position.y = -0.02; g.add(palm);
  const thumb = M(new THREE.SphereGeometry(0.032, 12, 10), m); thumb.scale.set(1, 1.5, 1); thumb.position.set(0.06, 0.01, 0.035); thumb.rotation.z = -0.6; g.add(thumb);
  const cuff = M(new THREE.CylinderGeometry(0.06, 0.066, 0.06, 18), mat(cuffCol || col)); cuff.position.y = 0.075; g.add(cuff);
  return g;
}
function boot(kind) {
  // shaft stays on the shin; only the foot pivots at the ankle (no gap between boot and leg)
  const g = new THREE.Group(), shaftG = new THREE.Group(), footG = new THREE.Group(); footG.position.set(0, 0.035, -0.03);
  if (kind === "pieksu") { // finnish leather boot with upturned toe
    const lm = TM(leatherTex("#6a4428", 8), { roughness: 0.7 });
    const b = M(new RoundedBoxGeometry(0.16, 0.13, 0.27, 4, 0.06), lm); b.position.set(0, 0, 0.04); footG.add(b);
    const toe = M(new THREE.ConeGeometry(0.05, 0.12, 14), lm); toe.rotation.x = -1.0; toe.position.set(0, 0.03, 0.19); footG.add(toe);
    const tip = M(new THREE.SphereGeometry(0.022, 10, 8), lm); tip.position.set(0, 0.075, 0.22); footG.add(tip);
    const sole = M(new RoundedBoxGeometry(0.17, 0.035, 0.28, 2, 0.015), mat("#2a1b12")); sole.position.set(0, -0.065, 0.04); footG.add(sole);
    const shaft = M(new THREE.CylinderGeometry(0.066, 0.075, 0.16, 16), lm); shaft.position.set(0, 0.11, -0.01); shaftG.add(shaft);
    const lace = M(new THREE.TorusGeometry(0.068, 0.008, 6, 20), mat("#d8c8a0")); lace.rotation.x = Math.PI / 2; lace.position.set(0, 0.15, -0.01); shaftG.add(lace);
  } else if (kind === "valenki") { // russian felt boots
    const fm = TM(knitTex("#8d8a84", null), { roughness: 1 });
    const b = M(new RoundedBoxGeometry(0.16, 0.13, 0.26, 4, 0.06), fm); b.position.set(0, 0, 0.03); footG.add(b);
    const shaft = M(new THREE.CylinderGeometry(0.072, 0.078, 0.34, 16), fm); shaft.position.set(0, 0.2, -0.01); shaftG.add(shaft);
    const sole = M(new RoundedBoxGeometry(0.17, 0.03, 0.27, 2, 0.012), mat("#3a3632")); sole.position.set(0, -0.065, 0.03); footG.add(sole);
  } else if (kind === "us") { // brown service shoes + canvas leggings laced on the side
    const lm = TM(leatherTex("#6b4226", 12), { roughness: 0.6 });
    const b = M(new RoundedBoxGeometry(0.16, 0.12, 0.27, 4, 0.06), lm); b.position.set(0, 0, 0.04); footG.add(b);
    const sole = M(new RoundedBoxGeometry(0.17, 0.035, 0.28, 2, 0.015), mat("#2a1b12")); sole.position.set(0, -0.065, 0.04); footG.add(sole);
    const heel = M(new THREE.BoxGeometry(0.15, 0.04, 0.07), mat("#2a1b12")); heel.position.set(0, -0.075, -0.07); footG.add(heel);
    const cm = TM(clothTex("us", "#a89a70", 31), { roughness: 0.95 });
    const shaft = M(new THREE.CylinderGeometry(0.068, 0.078, 0.3, 16), cm); shaft.position.set(0, 0.19, -0.01); shaftG.add(shaft);
    for (const y of [0.07, 0.31]) { const rim = M(new THREE.TorusGeometry(0.074 - (y > 0.2 ? 0.005 : 0) , 0.008, 6, 20), cm); rim.rotation.x = Math.PI / 2; rim.position.set(0, y, -0.01); shaftG.add(rim); }
    for (let i = 0; i < 5; i++) { const hk = M(new THREE.SphereGeometry(0.009, 6, 5), mat("#3a3a36", { metalness: 0.6, roughness: 0.4 })); hk.position.set(0.074, 0.08 + i * 0.05, 0.0); shaftG.add(hk); }
    const strap = M(new THREE.TorusGeometry(0.081, 0.007, 5, 20, Math.PI), mat("#a89a70")); strap.rotation.set(Math.PI / 2, 0, 0); strap.position.set(0, 0.05, -0.01); strap.scale.set(1, 1.6, 1); shaftG.add(strap);
  } else if (kind === "med") { // soft leather turnshoes with a short cuff
    const lm = TM(leatherTex("#5a3a22", 14), { roughness: 0.75 });
    const b = M(new RoundedBoxGeometry(0.15, 0.11, 0.27, 4, 0.05), lm); b.position.set(0, -0.01, 0.04); footG.add(b);
    const toe = M(new THREE.SphereGeometry(0.06, 12, 10), lm); toe.scale.set(1, 0.8, 1.3); toe.position.set(0, -0.02, 0.16); footG.add(toe);
    const shaft = M(new THREE.CylinderGeometry(0.062, 0.07, 0.12, 16), lm); shaft.position.set(0, 0.08, -0.01); shaftG.add(shaft);
  } else { // tall black jackboots
    const lm = new THREE.MeshStandardMaterial({ color: "#1d1a19", roughness: 0.35, metalness: 0.1 });
    const b = M(new RoundedBoxGeometry(0.16, 0.13, 0.27, 4, 0.06), lm); b.position.set(0, 0, 0.04); footG.add(b);
    const shaft = M(new THREE.CylinderGeometry(0.07, 0.074, 0.38, 16), lm); shaft.position.set(0, 0.22, -0.01); shaftG.add(shaft);
    const sole = M(new RoundedBoxGeometry(0.17, 0.035, 0.28, 2, 0.015), mat("#0e0c0b")); sole.position.set(0, -0.065, 0.04); footG.add(sole);
    const heel = M(new THREE.BoxGeometry(0.15, 0.05, 0.07), mat("#0e0c0b")); heel.position.set(0, -0.08, -0.07); footG.add(heel);
  }
  for (const m of footG.children) m.position.add(V(0, -0.035, 0.03));
  return { shaftG, footG };
}
function button(col = "#c9a24a", r = 0.022) { const b = M(new THREE.CylinderGeometry(r, r, 0.012, 16), new THREE.MeshStandardMaterial({ color: col, roughness: 0.3, metalness: 0.7 })); b.rotation.x = Math.PI / 2; return b; }
function pocket(w, h, m, btn) {
  const g = new THREE.Group();
  const p = M(new RoundedBoxGeometry(w, h, 0.035, 2, 0.012), m); g.add(p);
  const f = M(new RoundedBoxGeometry(w * 1.08, h * 0.36, 0.045, 2, 0.014), m); f.position.set(0, h * 0.36, 0.01); g.add(f);
  if (btn) { const b = button(btn, 0.014); b.position.set(0, h * 0.3, 0.04); g.add(b); }
  return g;
}
export const KIT = {
  snow: { cloth: "snow", body: "#eef1f4", legs: "#e6eaef", limbs: "#c3cbd6", mit: "#f3f4f6", cuff: "#dfe4ea", boots: "pieksu", belt: "#5e3b22" },
  finnOff: { cloth: "finn", body: "#707e84", legs: "#5f6c72", limbs: "#2d3160", mit: "#6b4a30", cuff: "#707e84", boots: "jack", belt: "#5e3b22" },
  soviet: { cloth: "soviet", body: "#6e5d40", legs: "#5a4d36", limbs: "#2d3160", mit: "#5d5a3e", cuff: "#6e5d40", boots: "valenki", belt: "#4a3222" },
  // ghost army episode: US olive drab field jacket + webbing, German field grey tunic
  us: { cloth: "us", body: "#6f6a45", legs: "#5e5a3d", limbs: "#2d3160", mit: "#b89a6a", cuff: "#6f6a45", boots: "us", belt: "#a3946a" },
  brit: { cloth: "us", body: "#8a7a50", legs: "#77693f", limbs: "#7a6c44", mit: "#d9b48c", cuff: "#8a7a50", boots: "us", belt: "#b5a57a" },
  ger: { cloth: "ger", body: "#6f786a", legs: "#61685c", limbs: "#2d3160", mit: "#55574c", cuff: "#646d60", boots: "jack", belt: "#1d1a19" },
  // weinsberg episode (1140): townsfolk, soldiers in mail, the king
  peasant: { cloth: "med", body: "#8a6a44", legs: "#5c4a36", limbs: "#7a5c3a", mit: "#f2d7bd", cuff: "#7a5c3a", boots: "med", belt: "#c9a86a" },
  woman: { cloth: "med", body: "#a8483a", legs: "#a8483a", limbs: "#a8483a", mit: "#f2d7bd", cuff: "#e9dcc0", boots: "med", belt: "#e9dcc0" },
  mail: { cloth: "mail", body: "#8d949b", legs: "#6d6a62", limbs: "#7d848b", mit: "#5a4030", cuff: "#7d848b", boots: "med", belt: "#5a3a22" },
  royal: { cloth: "med", body: "#6a2a6a", legs: "#3e2a4a", limbs: "#6a2a6a", mit: "#f2d7bd", cuff: "#d9b04a", boots: "med", belt: "#d9b04a" },
};
// opts: kit ("snow"|"finnOff"|"soviet"), hat ("hood"|"helmet"|"whiteHelmet"|"ushanka"|"ssh"), stache, scarf, binos, scale, wide, seed
export function makeToon(o = {}) {
  const K = { ...KIT[o.kit || "soviet"], ...(o.body ? { body: o.body } : {}) };
  const S = o.scale || 1, seed = o.seed || 1;
  const root = new THREE.Group(); root.scale.setScalar(S);
  const rig = new THREE.Group(); rig.name = "rig"; root.add(rig);
  const legH = o.legH || 0.95, bw = (o.wide || 1) * 0.42, bh = 1.12 * (o.tall || 1);
  const bodyM = TM(clothTex(K.cloth, K.body, seed), { roughness: 0.92 });
  bodyM.emissive = new THREE.Color(K.body); bodyM.emissiveIntensity = 0.04;
  const body = M(pickleGeo(bw, bh), bodyM); body.position.y = legH - 0.08; rig.add(body);
  const B0 = legH - 0.08;
  // place an item on the body surface: angle a (0 = front, + toward +x), height fraction v, lift
  const onBody = (obj, a, v, lift = 0) => {
    const r = PROFILE(bw, v) + lift, y = B0 + v * bh;
    const dr = (PROFILE(bw, Math.min(1, v + 0.01)) - PROFILE(bw, Math.max(0, v - 0.01))) / (0.02 * bh);
    obj.position.set(Math.sin(a) * r, y, Math.cos(a) * r); obj.rotation.set(-Math.atan(dr) * 0.9, a, 0, "YXZ"); obj.userData.inkGroup = obj.userData.inkGroup || "acc"; rig.add(obj); return obj;
  };
  const clothM = new THREE.MeshStandardMaterial({ map: clothTex(K.cloth, K.body, seed + 1), roughness: 0.92 });
  const beltM = TM(leatherTex(K.belt, seed), { roughness: 0.6 });
  const brass = new THREE.MeshStandardMaterial({ color: "#c9a24a", roughness: 0.3, metalness: 0.8 });
  const beltV = 0.3;
  const belt = M(new THREE.TorusGeometry(PROFILE(bw, beltV) + 0.012, 0.032, 10, 56), beltM); belt.userData.inkGroup = "belt"; belt.rotation.x = Math.PI / 2; belt.scale.z = 1.6; belt.position.y = B0 + beltV * bh; rig.add(belt);
  const MED = ["peasant", "woman", "mail", "royal"].includes(o.kit);
  const buckle = M(new RoundedBoxGeometry(0.1, 0.085, 0.03, 2, 0.01), brass); onBody(buckle, 0, beltV, 0.035);
  if (MED) { buckle.visible = o.kit !== "woman"; belt.scale.set(1, 1, 1); }
  if (MED) {
    const trimM = mat(K.cuff, { roughness: 0.5, metalness: o.kit === "royal" ? 0.5 : 0 });
    if (o.kit === "woman") { // long skirt down to the ankles + apron
      const sk = M(new THREE.CylinderGeometry(PROFILE(bw, 0.12) + 0.01, PROFILE(bw, 0.12) + 0.2, legH - 0.02, 32, 1, true), new THREE.MeshStandardMaterial({ map: clothTex("finn", K.body, seed + 3), roughness: 0.92, side: THREE.DoubleSide })); sk.position.y = (legH - 0.02) / 2 + 0.06; rig.add(sk);
      const hem = M(new THREE.TorusGeometry(PROFILE(bw, 0.12) + 0.2, 0.025, 8, 40), trimM); hem.rotation.x = Math.PI / 2; hem.position.y = 0.06; rig.add(hem);
      if (o.apron !== false) { const ap = M(new RoundedBoxGeometry(0.42, 0.95, 0.02, 2, 0.008), mat(o.apronColor || "#efe6d2", { roughness: 0.95 })); ap.position.set(0, legH * 0.5 + 0.08, PROFILE(bw, 0.12) + 0.1); ap.rotation.x = -0.2; rig.add(ap); }
    }
    if (o.kit === "mail") { // coloured tabard over the mail, front + back, with a cross
      const tc = o.tabard || "#2f4a8a";
      const tt = ctex(256, 512, (c, w, h) => { c.fillStyle = tc; c.fillRect(0, 0, w, h); c.fillStyle = o.emblem || "#e8c34a"; c.fillRect(w / 2 - 22, 90, 44, 230); c.fillRect(w / 2 - 80, 160, 160, 44); c.strokeStyle = "rgba(0,0,0,0.25)"; c.lineWidth = 6; c.strokeRect(6, 6, w - 12, h - 12); });
      const tp = []; for (let i = 0; i <= 16; i++) { const v = lerp(-0.12, 0.84, i / 16); tp.push(new THREE.Vector2(PROFILE(bw, Math.max(0.06, v)) + 0.03 + (v < 0.1 ? (0.1 - v) * 0.35 : 0), B0 + v * bh)); }
      for (const a of [0, Math.PI]) { const tb = M(new THREE.LatheGeometry(tp, 20, a - 0.6, 1.2), new THREE.MeshStandardMaterial({ map: tt, roughness: 0.9, side: THREE.DoubleSide })); rig.add(tb); }
    }
    if (o.kit === "royal") { // gold hem, ermine collar, red cloak
      const hem = M(new THREE.TorusGeometry(PROFILE(bw, 0.06) + 0.01, 0.03, 8, 40), trimM); hem.rotation.x = Math.PI / 2; hem.position.y = B0 + 0.06 * bh; rig.add(hem);
      const erm = ctex(256, 64, (c, w, h) => { c.fillStyle = "#f4f1ea"; c.fillRect(0, 0, w, h); c.fillStyle = "#151515"; for (let x = 8; x < w; x += 26) { c.beginPath(); c.moveTo(x, 18); c.lineTo(x - 4, 40); c.lineTo(x + 4, 40); c.fill(); c.beginPath(); c.arc(x, 16, 3, 0, 7); c.fill(); } });
      erm.wrapS = THREE.RepeatWrapping; erm.repeat.set(4, 1);
      const col = M(new THREE.TorusGeometry(PROFILE(bw, 0.92) * 1.0, 0.09, 12, 40), new THREE.MeshStandardMaterial({ map: erm, roughness: 1 })); col.rotation.x = Math.PI / 2; col.position.y = B0 + 0.92 * bh; rig.add(col);
      const cp = []; for (let i = 0; i <= 20; i++) { const u = i / 20, v = lerp(0.95, -legH / bh + 0.1, u); const r = v > 0.35 ? PROFILE(bw, v) + 0.05 : lerp(PROFILE(bw, 0.35) + 0.05, PROFILE(bw, 0.35) + 0.28, (0.35 - v) / (0.35 + legH / bh)); cp.push(new THREE.Vector2(r, B0 + v * bh)); } cp.reverse();
      const cl = M(new THREE.LatheGeometry(cp, 28, Math.PI * 0.6, Math.PI * 0.8), new THREE.MeshStandardMaterial({ color: o.cloak || "#b5222a", roughness: 0.8, side: THREE.DoubleSide })); rig.add(cl); rig.userData.cloak = cl;
    }
    if (o.kit === "peasant") { const pc = M(new RoundedBoxGeometry(0.12, 0.13, 0.06, 2, 0.02), beltM); onBody(pc, 0.6, beltV - 0.06, 0.05); }
    for (const sx of [-1, 1]) if (o.kit !== "royal") { /* no epaulettes etc. */ }
  } else if (o.kit === "snow") {
    for (const v of [0.56, 0.68, 0.8]) { const tg = M(new THREE.CapsuleGeometry(0.014, 0.05, 4, 8), mat("#8a6a48")); tg.rotation.z = Math.PI / 2; const g = new THREE.Group(); g.add(tg); onBody(g, 0, v, 0.016); }
    for (const sx of [-1, 1]) onBody(pocket(0.15, 0.14, clothM, null), sx * 0.55, 0.62, 0.02);
    for (const sx of [-1, 1]) { const pch = M(new RoundedBoxGeometry(0.12, 0.1, 0.06, 2, 0.02), beltM); onBody(pch, sx * 0.42, beltV, 0.05); const fl = M(new RoundedBoxGeometry(0.125, 0.045, 0.065, 2, 0.015), beltM); onBody(fl, sx * 0.42, beltV + 0.045, 0.055); }
    const scab = M(new THREE.CapsuleGeometry(0.02, 0.22, 4, 8), beltM); const sg = new THREE.Group(); sg.add(scab); scab.position.y = -0.1; onBody(sg, -1.25, beltV, 0.03);
    // drawstring cords at the waist
    for (const sx of [-1, 1]) { const c = M(new THREE.CylinderGeometry(0.006, 0.006, 0.12, 6), mat("#b9c1cb")); const g = new THREE.Group(); g.add(c); c.position.y = -0.06; const k = M(new THREE.SphereGeometry(0.013, 8, 6), mat("#9aa3ad")); k.position.y = -0.125; g.add(k); onBody(g, sx * 0.12, 0.2, 0.02); }
  } else if (o.kit === "finnOff") {
    for (const v of [0.42, 0.55, 0.68, 0.81]) onBody(button("#c9a24a", 0.02), 0, v, 0.012);
    for (const sx of [-1, 1]) onBody(pocket(0.16, 0.14, clothM, "#c9a24a"), sx * 0.5, 0.66, 0.022);
    for (const sx of [-1, 1]) onBody(pocket(0.17, 0.15, clothM, "#c9a24a"), sx * 0.6, 0.15, 0.03);
    // cross strap (Sam Browne) over the right shoulder
    const pts = []; for (let i = 0; i <= 20; i++) { const u = i / 20, a = lerp(-0.55, 0.55, u) + Math.PI * (u > 0.5 ? 0 : 0), v = lerp(beltV, 0.93, Math.sin(u * Math.PI)); pts.push(new THREE.Vector3(Math.sin(lerp(-0.6, 0.75, u) * 1) * (PROFILE(bw, v) + 0.02), B0 + v * bh, Math.cos(lerp(-0.6, 0.75, u)) * (PROFILE(bw, v) + 0.02))); }
    const strap = M(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.018, 6), beltM); strap.scale.z = 1; rig.add(strap);
    const hol = new THREE.Group(); const hb = M(new RoundedBoxGeometry(0.12, 0.2, 0.06, 3, 0.025), beltM); hb.position.y = -0.1; hol.add(hb); const hf = M(new RoundedBoxGeometry(0.13, 0.07, 0.07, 3, 0.02), beltM); hf.position.y = -0.02; hol.add(hf); onBody(hol, 1.35, beltV, 0.04);
    if (o.binos) {
      const bn = new THREE.Group(); const bm = new THREE.MeshStandardMaterial({ color: "#1f2122", roughness: 0.5, metalness: 0.3 });
      for (const sx of [-1, 1]) { const tb = M(new THREE.CylinderGeometry(0.035, 0.04, 0.14, 16), bm); tb.rotation.x = Math.PI / 2; tb.position.x = sx * 0.045; bn.add(tb); const ln = M(new THREE.CircleGeometry(0.03, 16), new THREE.MeshStandardMaterial({ color: "#5a8fb0", roughness: 0.1, metalness: 0.5 })); ln.position.set(sx * 0.045, 0, 0.071); bn.add(ln); }
      const br = M(new THREE.BoxGeometry(0.05, 0.03, 0.06), bm); bn.add(br); onBody(bn, -0.25, 0.55, 0.08);
      const sp = [new THREE.Vector3(-0.1, B0 + 0.55 * bh + 0.03, PROFILE(bw, 0.55) + 0.06), new THREE.Vector3(-0.22, B0 + 0.85 * bh, PROFILE(bw, 0.85) * 0.8), new THREE.Vector3(-0.05, B0 + bh * 0.98, 0.02)];
    }
    // collar + tabs + shoulder boards
    const col = M(new THREE.TorusGeometry(PROFILE(bw, 0.93) * 0.95, 0.045, 10, 40), clothM); col.rotation.x = Math.PI / 2; col.position.y = B0 + 0.93 * bh; rig.add(col);
    for (const sx of [-1, 1]) { const tb = M(new RoundedBoxGeometry(0.06, 0.05, 0.02, 2, 0.008), mat("#9c2e34")); onBody(tb, sx * 0.35, 0.9, 0.04); const pip = M(new THREE.SphereGeometry(0.01, 8, 6), brass); onBody(pip, sx * 0.35, 0.9, 0.055); }
    for (const sx of [-1, 1]) { const sb = M(new RoundedBoxGeometry(0.1, 0.03, 0.2, 2, 0.012), clothM); sb.position.set(sx * PROFILE(bw, 0.78) * 0.85, B0 + 0.86 * bh, 0); sb.rotation.z = sx * -0.5; rig.add(sb); }
  } else if (o.kit === "us" || o.kit === "brit") {
    for (const v of [0.45, 0.6, 0.75, 0.88]) onBody(button("#4a4632", 0.018), 0.05, v, 0.01);
    for (const sx of [-1, 1]) onBody(pocket(0.17, 0.15, clothM, "#4a4632"), sx * 0.5, 0.66, 0.022);
    for (const sx of [-1, 1]) onBody(pocket(0.18, 0.16, clothM, "#4a4632"), sx * 0.62, 0.16, 0.03);
    // cartridge belt: row of pouches + canteen + first-aid pouch
    for (let i = -3; i <= 3; i++) { if (i === 0) continue; const pch = M(new RoundedBoxGeometry(0.09, 0.1, 0.05, 2, 0.015), beltM); onBody(pch, i * 0.2, beltV, 0.045); const fl = M(new RoundedBoxGeometry(0.095, 0.04, 0.055, 2, 0.012), beltM); onBody(fl, i * 0.2, beltV + 0.045, 0.05); onBody(button("#3a3a36", 0.008), i * 0.2, beltV + 0.04, 0.078); }
    const can = new THREE.Group(); const cb = M(new RoundedBoxGeometry(0.13, 0.17, 0.07, 3, 0.03), beltM); can.add(cb); const cap = M(new THREE.CylinderGeometry(0.02, 0.02, 0.03, 10), mat("#2a2a2a")); cap.position.y = 0.1; can.add(cap); can.position.y = -0.09; const cg = new THREE.Group(); cg.add(can); onBody(cg, -1.45, beltV, 0.05);
    // suspenders over the shoulders
    for (const sx of [-1, 1]) { const pts = []; for (let i = 0; i <= 12; i++) { const v = lerp(beltV, 0.98, i / 12); pts.push(new THREE.Vector3(Math.sin(sx * 0.8) * (PROFILE(bw, v) + 0.015), B0 + v * bh, Math.cos(sx * 0.8) * (PROFILE(bw, v) + 0.015))); } rig.add(M(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.016, 5), beltM)); }
    const col = M(new THREE.TorusGeometry(PROFILE(bw, 0.93) * 0.95, 0.045, 10, 40), clothM); col.rotation.x = Math.PI / 2; col.position.y = B0 + 0.93 * bh; rig.add(col);
    if (o.stripes) { // sergeant chevrons on both sides
      const chev = ctex(128, 128, (c) => { c.lineCap = "round"; c.lineJoin = "round"; for (let i = 0; i < 3; i++) { c.strokeStyle = "#1b1b18"; c.lineWidth = 20; c.beginPath(); c.moveTo(14, 44 + i * 28); c.lineTo(64, 16 + i * 28); c.lineTo(114, 44 + i * 28); c.stroke(); c.strokeStyle = "#f0d77e"; c.lineWidth = 11; c.stroke(); } });
      for (const sx of [-1, 1]) { const ch = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.26), new THREE.MeshStandardMaterial({ map: chev, transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 })); ch.userData.noGB = true; onBody(ch, sx * 1.4, 0.74, 0.006); }
    }
  } else if (o.kit === "ger") {
    for (const v of [0.4, 0.52, 0.64, 0.76, 0.88]) onBody(button("#7e8078", 0.017), 0, v, 0.01);
    for (const sx of [-1, 1]) onBody(pocket(0.16, 0.15, clothM, "#7e8078"), sx * 0.5, 0.68, 0.022);
    for (const sx of [-1, 1]) onBody(pocket(0.18, 0.17, clothM, "#7e8078"), sx * 0.58, 0.13, 0.03);
    for (const sx of [-1, 1]) { const pch = M(new RoundedBoxGeometry(0.16, 0.11, 0.06, 2, 0.02), beltM); onBody(pch, sx * 0.38, beltV, 0.05); }
    // Y-straps
    for (const sx of [-1, 1]) { const pts = []; for (let i = 0; i <= 12; i++) { const v = lerp(beltV, 0.98, i / 12); pts.push(new THREE.Vector3(Math.sin(sx * lerp(0.3, 0.5, i / 12)) * (PROFILE(bw, v) + 0.015), B0 + v * bh, Math.cos(sx * lerp(0.3, 0.5, i / 12)) * (PROFILE(bw, v) + 0.015))); } rig.add(M(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.016, 5), beltM)); }
    // fluted gas-mask canister on the back
    const gm = new THREE.Group(); const cyl = M(new THREE.CylinderGeometry(0.075, 0.075, 0.3, 24), mat("#59614f", { metalness: 0.3, roughness: 0.5 })); gm.add(cyl); for (let i = 0; i < 4; i++) { const r2 = M(new THREE.TorusGeometry(0.077, 0.008, 6, 24), mat("#4a5242")); r2.rotation.x = Math.PI / 2; r2.position.y = -0.1 + i * 0.065; gm.add(r2); } gm.rotation.z = 0.35; const gg = new THREE.Group(); gg.add(gm); onBody(gg, Math.PI * 0.85, 0.32, 0.08);
    const col = M(new THREE.TorusGeometry(PROFILE(bw, 0.93) * 0.95, 0.05, 10, 40), mat("#2f4436")); col.rotation.x = Math.PI / 2; col.position.y = B0 + 0.93 * bh; rig.add(col);
    for (const sx of [-1, 1]) { const sb = M(new RoundedBoxGeometry(0.1, 0.03, 0.2, 2, 0.012), clothM); sb.position.set(sx * PROFILE(bw, 0.78) * 0.85, B0 + 0.86 * bh, 0); sb.rotation.z = sx * -0.5; rig.add(sb); }
  } else { // soviet greatcoat
    for (const v of [0.4, 0.52, 0.64, 0.76]) for (const sx of [-1, 1]) onBody(button("#8f8a6a", 0.018), sx * 0.16, v, 0.01);
    const star = M(new THREE.CircleGeometry(0.028, 5), new THREE.MeshStandardMaterial({ color: "#c41e1e", roughness: 0.4 })); onBody(star, 0, beltV, 0.052);
    for (const sx of [-1, 1]) { const p = M(new RoundedBoxGeometry(0.13, 0.11, 0.06, 2, 0.02), beltM); onBody(p, sx * 0.4, beltV - 0.02, 0.05); }
    const can = new THREE.Group(); const cb = M(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 18), mat("#4d5a3a")); can.add(cb); const cc = M(new THREE.CylinderGeometry(0.02, 0.02, 0.03, 10), mat("#2a2a2a")); cc.position.y = 0.09; can.add(cc); can.position.y = -0.08; const cg = new THREE.Group(); cg.add(can); onBody(cg, -1.4, beltV, 0.06);
    const col = M(new THREE.TorusGeometry(PROFILE(bw, 0.93) * 0.95, 0.055, 10, 40), clothM); col.rotation.x = Math.PI / 2; col.position.y = B0 + 0.93 * bh; rig.add(col);
    for (const sx of [-1, 1]) { const tb = M(new RoundedBoxGeometry(0.07, 0.05, 0.02, 2, 0.008), mat("#a8243e")); onBody(tb, sx * 0.4, 0.89, 0.05); }
  }
  if (o.scarf) {
    const sm = TM(knitTex("#cfd3d8", "#9aa4af"), { roughness: 1 });
    const sc = M(new THREE.TorusGeometry(PROFILE(bw, 0.94) * 0.92, 0.075, 12, 40), sm); sc.rotation.x = Math.PI / 2; sc.position.y = B0 + 0.95 * bh; rig.add(sc);
    const tail = M(new RoundedBoxGeometry(0.11, 0.32, 0.04, 2, 0.015), sm); onBody(tail, 0.45, 0.78, 0.05); tail.rotation.z += 0.12;
  }
  // ---------------- head ----------------
  const headG = new THREE.Group(); headG.name = "headG"; headG.position.y = legH + bh - 0.06; rig.add(headG);
  const HR = 0.5 * (o.headSize || 1);
  const skin = o.head || "#f6f1e8";
  const headM = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.75, emissive: skin, emissiveIntensity: 0.12 });
  const head = M(new THREE.SphereGeometry(HR, 56, 40), headM);
  head.scale.set(1.05, 0.95, 0.96); head.position.y = HR * 0.82; headG.add(head);
  const faceM = new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  faceM.userData.noInk = true;
  const face = new THREE.Mesh(new THREE.SphereGeometry(HR * 1.006, 48, 32, Math.PI / 2 - 1.05, 2.1, Math.PI * 0.2, Math.PI * 0.6), faceM);  face.renderOrder = 2; head.add(face);
  const hat = new THREE.Group(); head.add(hat);
  const helmetShell = (colr, chips) => {
    const prof = []; // M/40 style: dome + flared skirt + rolled rim
    for (let i = 0; i <= 18; i++) { const a = (i / 18) * Math.PI * 0.46; prof.push([Math.max(0.001, Math.sin(a) * HR * 1.1), Math.cos(a) * HR * 1.1 + HR * 0.1]); }
    const last = prof[prof.length - 1]; prof.push([last[0] + 0.07, last[1] - 0.05], [last[0] + 0.12, last[1] - 0.09], [last[0] + 0.13, last[1] - 0.115]);
    const m = new THREE.MeshStandardMaterial({ map: metalTex(colr, seed + 9, chips), roughness: 0.55, metalness: 0.15 });
    const h = M(shellLathe(prof, 0.03), m);
    const rimR = last[0] + 0.13, rimY = last[1] - 0.115;
    const rim = M(new THREE.TorusGeometry(rimR, 0.014, 8, 56), m); rim.rotation.x = Math.PI / 2; rim.position.y = rimY; h.add(rim);
    for (const a of [Math.PI / 2, -Math.PI / 2, Math.PI]) { const rv = M(new THREE.SphereGeometry(0.018, 10, 8), new THREE.MeshStandardMaterial({ color: "#3a3a36", metalness: 0.6, roughness: 0.4 })); rv.position.set(Math.sin(a) * HR * 1.02, HR * 0.55, Math.cos(a) * HR * 1.02); h.add(rv); }
    const strap = M(new THREE.TorusGeometry(HR * 1.0, 0.012, 6, 30, Math.PI), TM(leatherTex("#4a3222"))); strap.rotation.set(0.35, 0, Math.PI); strap.position.set(0, -HR * 0.12, 0.02); strap.scale.set(1.04, 1.02, 1); h.add(strap);
    const hg = new THREE.Group(); hg.add(h); h.position.y = HR * 0.24; h.rotation.x = -0.12; return hg;
  };
  // generic lathe helmet from a profile function (used by the US M1 and the German M35)
  const latheHelmet = (prof, colr, chips, tex) => {
    const m = new THREE.MeshStandardMaterial({ map: tex || metalTex(colr, seed + 9, chips), roughness: 0.6, metalness: 0.12 });
    const h = M(shellLathe(prof, 0.03, 64), m);
    const last = prof[prof.length - 1]; const rim = M(new THREE.TorusGeometry(last[0], 0.014, 8, 64), m); rim.rotation.x = Math.PI / 2; rim.position.y = last[1]; h.add(rim);
    const hg = new THREE.Group(); hg.add(h); return { hg, h, m };
  };
  if (o.hat === "m1") { // US M1: round dome, short even skirt, scrim net, chin strap hanging loose
    const prof = []; for (let i = 0; i <= 20; i++) { const a = (i / 20) * Math.PI * 0.5; prof.push([Math.max(0.001, Math.sin(a) * HR * 1.12), Math.cos(a) * HR * 1.0 + HR * 0.1]); }
    const l = prof[prof.length - 1]; prof.push([l[0] + 0.05, l[1] - 0.06], [l[0] + 0.09, l[1] - 0.1]);
    const net = ctex(512, 256, (c, w, hh) => { c.drawImage(metalTex(o.helmetColor || "#55583a", seed + 9, "#3a3c28").image, 0, 0, w, hh); c.strokeStyle = "rgba(40,38,22,0.55)"; c.lineWidth = 2; for (let x = -hh; x < w; x += 16) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + hh, hh); c.stroke(); c.beginPath(); c.moveTo(x + hh, 0); c.lineTo(x, hh); c.stroke(); } const r = rng(seed + 5); for (let i = 0; i < 30; i++) { c.fillStyle = r() < 0.5 ? "rgba(70,90,40,0.7)" : "rgba(110,95,60,0.7)"; c.fillRect(r() * w, r() * hh, 6 + r() * 10, 3 + r() * 5); } });
    const { hg, h } = latheHelmet(prof, null, null, net);
    const st = M(new THREE.TorusGeometry(l[0] + 0.1, 0.012, 6, 40, Math.PI * 0.9), TM(leatherTex("#8a7a52"))); st.rotation.set(Math.PI / 2 + 0.25, 0, Math.PI * 1.05); st.position.y = l[1] - 0.07; h.add(st);
    for (const sx of [-1, 1]) { const bk = M(new RoundedBoxGeometry(0.035, 0.03, 0.012, 2, 0.005), mat("#3a3a36", { metalness: 0.6 })); bk.position.set(sx * (l[0] + 0.08), l[1] - 0.05, -0.05); h.add(bk); }
    h.position.y = HR * 0.3; h.rotation.x = -0.1; hat.add(hg); hat.userData.helmet = true;
  } else if (o.hat === "stahl") { // German M35: deep dome, flared neck guard, short visor, air vents
    const prof = []; for (let i = 0; i <= 18; i++) { const a = (i / 18) * Math.PI * 0.5; prof.push([Math.max(0.001, Math.sin(a) * HR * 1.08), Math.cos(a) * HR * 1.02 + HR * 0.05]); }
    const l = prof[prof.length - 1]; prof.push([l[0] + 0.01, l[1] - 0.12], [l[0] + 0.08, l[1] - 0.2], [l[0] + 0.13, l[1] - 0.22]);
    const { hg, h, m } = latheHelmet(prof, o.helmetColor || "#717868", "#4a5045");
    h.scale.set(1, 1, 1.06);
    for (const sx of [-1, 1]) { const v = M(new THREE.CylinderGeometry(0.016, 0.016, 0.02, 10), mat("#2e322b", { metalness: 0.5 })); v.rotation.z = Math.PI / 2; v.position.set(sx * HR * 1.05, HR * 0.35, -0.02); h.add(v); }
    const st = M(new THREE.TorusGeometry(HR * 1.0, 0.012, 6, 30, Math.PI), TM(leatherTex("#1d1a19"))); st.rotation.set(0.35, 0, Math.PI); st.position.set(0, -HR * 0.18, 0.02); h.add(st);
    h.position.y = HR * 0.42; h.rotation.x = -0.16; hat.add(hg); hat.userData.helmet = true;
  } else if (o.hat === "beret") { // British airborne beret: soft flattened disc pulled to the right, cap badge front-left
    const bm = new THREE.MeshStandardMaterial({ map: clothTex("finn", o.beretColor || "#8a1f3a", seed + 7), roughness: 1 });
    const b = M(new THREE.SphereGeometry(HR * 1.02, 40, 20), bm); b.scale.set(1.12, 0.32, 1.08); b.position.set(HR * 0.18, HR * 0.86, -HR * 0.05); b.rotation.z = -0.28; hat.add(b);
    const band = M(new THREE.TorusGeometry(HR * 0.92, 0.035, 8, 48), TM(leatherTex("#2a1c14"))); band.rotation.x = Math.PI / 2; band.position.y = HR * 0.62; band.rotation.y = 0; band.scale.set(1, 1.02, 1); hat.add(band);
    const badge = M(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 16), new THREE.MeshStandardMaterial({ color: "#d8c27a", metalness: 0.7, roughness: 0.3 })); badge.rotation.x = Math.PI / 2 - 0.3; badge.position.set(-HR * 0.42, HR * 0.78, HR * 0.8); hat.add(badge);
  } else if (o.hat === "cap") { // officer peaked cap: high saddle crown, dark band, black visor, eagle badge
    const cm = new THREE.MeshStandardMaterial({ map: clothTex("ger", o.capColor || "#6f786a", seed + 7), roughness: 0.9 });
    const crown = M(new THREE.CylinderGeometry(HR * 1.18, HR * 0.95, HR * 0.5, 40, 1), cm); crown.position.y = HR * 1.02; crown.scale.z = 1.08; hat.add(crown);
    const top = M(new THREE.CylinderGeometry(HR * 1.18, HR * 1.18, 0.04, 40), cm); top.position.y = HR * 1.28; top.scale.z = 1.08; top.rotation.x = -0.08; hat.add(top);
    const band = M(new THREE.CylinderGeometry(HR * 0.97, HR * 0.95, HR * 0.2, 40, 1, true), mat("#2c3a2e")); band.position.y = HR * 0.78; band.scale.z = 1.08; hat.add(band);
    const vis = M(new THREE.CylinderGeometry(HR * 0.98, HR * 1.0, 0.03, 40, 1, false, -1.1, 2.2), mat("#151515", { roughness: 0.25 })); vis.position.set(0, HR * 0.68, HR * 0.08); vis.rotation.x = 0.32; vis.scale.set(1, 1, 1.25); hat.add(vis);
    const eg = M(new RoundedBoxGeometry(0.16, 0.06, 0.02, 2, 0.01), new THREE.MeshStandardMaterial({ color: "#c9c4b0", metalness: 0.7, roughness: 0.3 })); eg.position.set(0, HR * 1.1, HR * 1.12); hat.add(eg);
  } else if (o.hat === "kerchief") { // headscarf / wimple: covers crown, sides and chin
    const km = new THREE.MeshStandardMaterial({ map: clothTex("med", o.kerchief || "#efe6d2", seed + 11), roughness: 0.95 });
    const cap = M(new THREE.SphereGeometry(HR * 1.07, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.5), km); cap.position.set(0, HR * 0.12, -HR * 0.06); cap.rotation.x = -0.55; hat.add(cap);
    const drape = M(new THREE.CylinderGeometry(HR * 1.05, HR * 1.15, HR * 0.9, 32, 1, true, Math.PI * 0.55, Math.PI * 0.9), new THREE.MeshStandardMaterial({ map: km.map, roughness: 0.95, side: THREE.DoubleSide })); drape.position.set(0, -HR * 0.25, -HR * 0.08); hat.add(drape);
    const knot = M(new THREE.SphereGeometry(HR * 0.16, 12, 10), km); knot.position.set(0, -HR * 0.62, -HR * 0.95); hat.add(knot);
    const rim = M(new THREE.TorusGeometry(HR * 1.07, 0.03, 8, 48, Math.PI), km); rim.position.set(0, HR * 0.12, -HR * 0.06); rim.rotation.set(-0.55 + Math.PI / 2, 0, 0); rim.rotation.order = "XYZ"; hat.add(rim);
    if (o.hair) { const hr = M(new THREE.CapsuleGeometry(0.09, 0.45, 6, 12), mat(o.hair, { roughness: 0.8 })); hr.position.set(HR * 0.55, -HR * 0.9, -HR * 0.35); hr.rotation.z = 0.25; hat.add(hr); }
  } else if (o.hat === "kettle") { // kettle hat: round dome with a wide brim
    const km = new THREE.MeshStandardMaterial({ map: metalTex("#9aa1a8", seed + 9, "#5a6068"), roughness: 0.35, metalness: 0.55 });
    const dome = M(new THREE.SphereGeometry(HR * 1.06, 36, 18, 0, Math.PI * 2, 0, Math.PI * 0.5), km); dome.position.y = HR * 0.42; hat.add(dome);
    const brim = M(new THREE.CylinderGeometry(HR * 1.08, HR * 1.55, HR * 0.16, 40, 1, true), new THREE.MeshStandardMaterial({ map: km.map, roughness: 0.35, metalness: 0.55, side: THREE.DoubleSide })); brim.position.y = HR * 0.36; hat.add(brim);
    const rim = M(new THREE.TorusGeometry(HR * 1.55, 0.016, 6, 48), km); rim.rotation.x = Math.PI / 2; rim.position.y = HR * 0.28; hat.add(rim);
    const coif = M(new THREE.SphereGeometry(HR * 1.04, 36, 24, 0, Math.PI * 2, Math.PI * 0.3, Math.PI * 0.5), new THREE.MeshStandardMaterial({ map: clothTex("mail", "#8d949b", seed + 4), roughness: 0.5, metalness: 0.4, side: THREE.DoubleSide })); coif.position.set(0, 0, -HR * 0.12); coif.scale.set(1.02, 1.1, 1); hat.add(coif); hat.userData.helmet = true;
  } else if (o.hat === "nasal") { // conical norman helmet with nose bar
    const km = new THREE.MeshStandardMaterial({ map: metalTex("#a2a9b0", seed + 9, "#5a6068"), roughness: 0.3, metalness: 0.6 });
    const cone = M(new THREE.ConeGeometry(HR * 1.06, HR * 1.25, 36, 1, true), km); cone.position.y = HR * 1.05; hat.add(cone);
    const band = M(new THREE.CylinderGeometry(HR * 1.07, HR * 1.07, HR * 0.18, 36, 1, true), km); band.position.y = HR * 0.42; hat.add(band);
    const nose = M(new RoundedBoxGeometry(0.07, HR * 0.6, 0.04, 2, 0.015), km); nose.position.set(0, HR * 0.18, HR * 1.04); hat.add(nose);
    hat.userData.helmet = true;
  } else if (o.hat === "crown") {
    const gm = new THREE.MeshStandardMaterial({ color: "#e2b83c", roughness: 0.25, metalness: 0.85 });
    const band = M(new THREE.CylinderGeometry(HR * 0.86, HR * 0.84, HR * 0.3, 40, 1, true), new THREE.MeshStandardMaterial({ color: "#e2b83c", roughness: 0.25, metalness: 0.85, side: THREE.DoubleSide })); band.position.y = HR * 0.98; hat.add(band);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; const pt = M(new THREE.ConeGeometry(0.07, 0.2, 4), gm); pt.position.set(Math.sin(a) * HR * 0.85, HR * 1.22, Math.cos(a) * HR * 0.85); hat.add(pt); const bl = M(new THREE.SphereGeometry(0.035, 10, 8), gm); bl.position.set(Math.sin(a) * HR * 0.85, HR * 1.33, Math.cos(a) * HR * 0.85); hat.add(bl); }
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2; const j = M(new THREE.SphereGeometry(0.045, 12, 10), mat(i % 2 ? "#2a62c9" : "#c92a3a", { roughness: 0.15, metalness: 0.2 })); j.position.set(Math.sin(a) * HR * 0.87, HR * 0.98, Math.cos(a) * HR * 0.87); hat.add(j); }
    hat.rotation.x = -0.08;
  } else if (o.hat === "felt") { // peasant's soft felt cap
    const fm = new THREE.MeshStandardMaterial({ map: clothTex("finn", o.feltColor || "#6a5a3a", seed + 12), roughness: 1 });
    const c = M(new THREE.SphereGeometry(HR * 1.04, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.42), fm); c.position.y = HR * 0.22; c.scale.set(1, 1.15, 1); hat.add(c);
    const roll = M(new THREE.TorusGeometry(HR * 0.98, 0.05, 8, 40), fm); roll.rotation.x = Math.PI / 2; roll.position.y = HR * 0.62; hat.add(roll);
  } else if (o.hat === "hood") {
    // closed sphere set back so the face pokes out of the opening: a clean round hood rim
    const hm = new THREE.MeshStandardMaterial({ map: clothTex("snow", "#e9edf2", seed + 3), roughness: 0.95 });
    const hood = M(new THREE.SphereGeometry(HR * 1.16, 48, 32), hm); hood.position.set(0, HR * 0.08, -HR * 0.3); hood.scale.set(1.02, 1.04, 1); hat.add(hood);
    const peak = M(new THREE.SphereGeometry(HR * 0.3, 16, 12), hm); peak.position.set(0, HR * 1.05, -HR * 0.55); peak.scale.set(1.4, 0.7, 1.2); hat.add(peak);
    for (const sx of [-1, 1]) { const c = M(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 6), mat("#aeb7c2")); c.position.set(sx * HR * 0.42, -HR * 0.78, HR * 0.55); c.rotation.z = sx * 0.1; hat.add(c); const k = M(new THREE.SphereGeometry(0.018, 8, 6), mat("#8b6b4a")); k.position.set(sx * HR * 0.44, -HR * 0.98, HR * 0.55); hat.add(k); }
  } else if (o.hat === "helmet" || o.hat === "whiteHelmet") {
    const h = o.hat === "whiteHelmet" ? helmetShell("#e8ecef", "#6d7461") : helmetShell(o.helmetColor || "#5f6a58", "#3e4538");
    hat.add(h); hat.userData.helmet = true;
  } else if (o.hat === "ssh") { // soviet SSh-40
    const h = helmetShell("#4c5a3a", "#2f3826"); hat.add(h);
    const st = M(new THREE.CircleGeometry(0.06, 5), new THREE.MeshStandardMaterial({ color: "#c41e1e", roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 })); st.position.set(0, HR * 0.72, HR * 0.86); st.lookAt(0, HR * 0.72 * 2, HR * 0.86 * 2 + 0.5); hat.add(st);  } else if (o.hat === "ushanka") {
    const furM = new THREE.MeshStandardMaterial({ map: furTex("#5a4030", seed), roughness: 1 });
    const crownM = new THREE.MeshStandardMaterial({ map: clothTex("soviet", "#56603f", seed + 2), roughness: 0.9 });
    const crown = M(new THREE.CylinderGeometry(HR * 1.0, HR * 1.08, HR * 0.6, 40, 2), crownM); crown.position.y = HR * 0.78; hat.add(crown);
    const top = M(new THREE.SphereGeometry(HR * 1.0, 40, 12, 0, Math.PI * 2, 0, Math.PI * 0.18), crownM); top.position.y = HR * 0.78 + HR * 0.3 - HR * 0.95 * Math.cos(Math.PI * 0.18) + 0.02; top.scale.y = 0.6; hat.add(top);
    const bandG = new THREE.TorusGeometry(HR * 1.08, HR * 0.2, 16, 64); const p = bandG.attributes.position, r = rng(seed + 4);
    for (let i = 0; i < p.count; i++) { const k = 1 + (Math.sin(i * 1.7) * 0.5 + r() - 0.5) * 0.06; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * (1 + (r() - 0.5) * 0.08)); }
    bandG.computeVertexNormals();
    const band = M(bandG, furM); band.rotation.x = Math.PI / 2; band.position.y = HR * 0.5; hat.add(band);
    const front = M(new RoundedBoxGeometry(HR * 1.2, HR * 0.45, 0.1, 3, 0.04), furM); front.position.set(0, HR * 0.72, HR * 1.02); front.rotation.x = -0.15; hat.add(front);
    for (const sx of [-1, 1]) { const fl = M(new RoundedBoxGeometry(0.11, HR * 0.75, HR * 0.65, 3, 0.05), furM); fl.position.set(sx * HR * 1.08, HR * 0.55, -0.02); fl.rotation.z = sx * 0.35; hat.add(fl); }
    const tie = M(new THREE.TorusGeometry(HR * 1.05, 0.006, 4, 40, Math.PI), mat("#3a2c20")); tie.rotation.set(0, Math.PI / 2, 0); tie.position.y = HR * 0.95; tie.scale.set(1, 0.25, 1); hat.add(tie);
    const badge = new THREE.Group();
    const bs = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? 0.032 : 0.075; if (i === 0) bs.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else bs.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    const sg = new THREE.ExtrudeGeometry(bs, { depth: 0.015, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2 });
    badge.add(M(sg, new THREE.MeshStandardMaterial({ color: "#d01c1c", roughness: 0.25, metalness: 0.2 })));
    const rimS = M(new THREE.ExtrudeGeometry(bs, { depth: 0.008, bevelEnabled: false }), brass); rimS.scale.setScalar(1.18); rimS.position.z = -0.004; badge.add(rimS);
    badge.position.set(0, HR * 0.74, HR * 1.09); badge.rotation.x = -0.15; hat.add(badge);
    hat.position.y = HR * 0.22; hat.userData.baseY = HR * 0.22;
  }
  if (o.beard) { const bm2 = mat(o.beard, { roughness: 0.9 }); const bd = M(new THREE.SphereGeometry(HR * 0.62, 24, 16, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), bm2); bd.position.set(0, -HR * 0.7, HR * 0.42); bd.scale.set(1.05, 0.8, 0.8); head.add(bd); }
  if (o.hairTop) { const hm2 = mat(o.hairTop, { roughness: 0.85 }); const hs = M(new THREE.SphereGeometry(HR * 1.03, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.32), hm2); hs.position.set(0, HR * 0.06, -HR * 0.06); hs.rotation.x = -0.3; head.add(hs); }
  // ---------------- arms ----------------
  const limbM = mat(K.limbs);
  const arms = [];
  for (const sx of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(sx * bw * 0.92, legH + bh * 0.62, 0); rig.add(sh);
    const shoulder = M(new THREE.SphereGeometry(0.06, 14, 10), bodyM); sh.add(shoulder);
    sh.add(limb(0.5, 0.036, limbM));
    const el = new THREE.Group(); el.position.y = -0.5; sh.add(el);
    el.add(M(new THREE.SphereGeometry(0.036, 12, 8), limbM));
    el.add(limb(0.42, 0.034, limbM));
    const hand = mitten(K.mit, K.cuff); hand.position.y = -0.48; el.add(hand);
    sh.name = sx < 0 ? "armL" : "armR"; el.name = sh.name + "_el";
    sh.userData = { el, hand, sx }; arms.push(sh);
  }
  // ---------------- legs ----------------
  const legM = TM(clothTex(K.cloth, K.legs, seed + 5), { roughness: 0.92 });
  const legs = [];
  for (const sx of [-1, 1]) {
    const hp = new THREE.Group(); hp.position.set(sx * 0.15, legH, 0); rig.add(hp);
    hp.add(limb(legH * 0.5, 0.055, legM));
    const kn = new THREE.Group(); kn.position.y = -legH * 0.5; hp.add(kn);
    kn.add(M(new THREE.SphereGeometry(0.055, 12, 8), legM));
    kn.add(limb(legH * 0.5, 0.052, legM));
    const bt = boot(K.boots); const ankle = V(0, -legH * 0.5 + 0.02, 0.0);
    bt.shaftG.position.copy(ankle); kn.add(bt.shaftG);
    const ftp = new THREE.Group(); ftp.position.copy(ankle).add(V(0, 0.035, -0.03)); kn.add(ftp); for (const c of [...bt.footG.children]) ftp.add(c); const ft = ftp;
    hp.name = sx < 0 ? "legL" : "legR"; kn.name = hp.name + "_kn"; ft.name = hp.name + "_ft";
    hp.userData = { kn, ft }; legs.push(hp);
  }
  const ch = {
    root, rig, body, headG, head, face, hat, arms, legs, headM, bodyM, HR, legH, bh, baseSkin: new THREE.Color(skin), scale: S,
    stache: !!o.stache, skinHex: skin,
    f: null,
    setFace(f) {
      const ff = { stache: this.stache, skin: this.skinHex, ...f };
      const k = faceKey(ff); if (k === this.f) return; this.f = k;
      faceM.map = faceTex(ff); faceM.needsUpdate = true;
    },
    tint(c, k) { headM.color.copy(this.baseSkin).lerp(new THREE.Color(c), k); headM.emissive.copy(headM.color); },
    reset() {
      rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); root.rotation.set(0, 0, 0);
      body.scale.set(1, 1, 1); headG.rotation.set(0, 0, 0); headG.position.y = legH + bh - 0.06; head.scale.set(1.05, 0.95, 0.96);
      for (const a of arms) { a.rotation.set(0, 0, a.userData.sx * 0.18); a.userData.el.rotation.set(-0.25, 0, 0); a.scale.set(1, 1, 1); a.userData.hand.scale.set(1, 1, 1); }
      for (const l of legs) { l.rotation.set(0, 0, 0); l.userData.kn.rotation.set(0, 0, 0); }
      hat.visible = true; hat.position.set(0, hat.userData.baseY || 0, 0); hat.rotation.set(0, 0, 0);
      headM.color.copy(this.baseSkin); headM.emissive.copy(this.baseSkin);
      this.setFace({ eyes: "round", mouth: "smile" });
    },
    mouthWorld() { const p = V(0, -this.HR * 0.42, this.HR * 0.95); this.head.updateMatrixWorld(true); return this.head.localToWorld(p); },
    headWorld() { this.head.updateMatrixWorld(true); return this.head.getWorldPosition(new THREE.Vector3()); },
  };
  root.traverse((x) => { if (x.isMesh) { x.castShadow = true; x.receiveShadow = true; } });
  face.castShadow = false;
  ch.reset();
  return ch;
}
// ---------- poses ----------
export function idle(ch, t, amp = 1) {
  const b = Math.sin(t * 2.2) * 0.02 * amp;
  ch.body.scale.y = 1 + b; ch.headG.position.y += b * ch.bh;
  for (const a of ch.arms) a.rotation.z = a.userData.sx * (0.18 + Math.sin(t * 2.2 + 1) * 0.04 * amp);
}
// Walk cycle driven by travelled distance (no foot sliding). Works on makeToon chars and on clones (by part names).
export const STRIDE = 1.55; // ground covered per full cycle (two steps)
export function gait(root, dist, o = {}) {
  const P = root.userData._parts || (root.userData._parts = {
    rig: root.getObjectByName("rig"), head: root.getObjectByName("headG"),
    L: root.getObjectByName("legL"), R: root.getObjectByName("legR"), Lk: root.getObjectByName("legL_kn"), Rk: root.getObjectByName("legR_kn"),
    Lf: root.getObjectByName("legL_ft"), Rf: root.getObjectByName("legR_ft"), aL: root.getObjectByName("armL"), aR: root.getObjectByName("armR"),
    eL: root.getObjectByName("armL_el"), eR: root.getObjectByName("armR_el") });
  const p = (dist / STRIDE) * Math.PI * 2, A = o.amp ?? 0.42, legH = 0.95;
  const leg = (hip, kn, ft, ph) => {
    const h = A * Math.sin(ph);                                  // + = back
    const swing = Math.max(0, -Math.cos(ph));                    // leg travelling forward
    const k = 0.08 + 0.95 * Math.pow(swing, 1.6);                // knee lifts the foot during swing
    hip.rotation.set(h - k * 0.35, 0, hip.position.x < 0 ? -0.03 : 0.03); kn.rotation.set(k, 0, 0);
    ft.rotation.set(clamp(-(h - k * 0.35) - k + swing * 0.25, -0.6, 0.6), 0, 0); // keep the sole flat on contact
  };
  leg(P.L, P.Lk, P.Lf, p); leg(P.R, P.Rk, P.Rf, p + Math.PI);
  P.rig.position.y = -legH * (1 - Math.cos(A * Math.sin(p))) + 0.025 * Math.max(0, Math.cos(2 * p));
  P.rig.rotation.set(o.lean ?? 0.06, 0.07 * Math.sin(p), 0.025 * Math.sin(p));
  const arm = o.arms ?? 0.55;
  if (P.aL && !o.noArms) { P.aL.rotation.set(arm * Math.sin(p) * -1 * -1 * -1, 0, -0.12); P.aR.rotation.set(-arm * Math.sin(p) * -1, 0, 0.12);
    P.eL.rotation.set(-0.25 - 0.35 * Math.max(0, Math.sin(p)), 0, 0); P.eR.rotation.set(-0.25 - 0.35 * Math.max(0, -Math.sin(p)), 0, 0); }  if (P.head) P.head.rotation.set(-0.04, -0.05 * Math.sin(p), 0);
}
export function walk(ch, dist, o) { gait(ch.root, dist, o); }
// lying on the belly, head toward +z of root, head raised
export function prone(ch, k = 1, headUp = 1) {
  ch.rig.rotation.x = (Math.PI / 2) * k;
  ch.rig.position.y = lerp(0, 0.34, k);
  ch.rig.position.z = lerp(0, -0.25, k);
  ch.headG.rotation.x = -1.25 * k * headUp;
  for (const l of ch.legs) { l.rotation.x = 0; l.rotation.z = l === ch.legs[0] ? -0.12 * k : 0.12 * k; }
  // arms forward (toward +y local = forward world)
  for (const a of ch.arms) { a.rotation.set(lerp(0, -3.3, k), 0, a.userData.sx * lerp(0.18, 0.45, k)); a.userData.el.rotation.x = lerp(-0.25, 0.1, k); }
}
export function aimArms(ch) {
  ch.arms[0].rotation.set(-2.55, 0, -0.55); ch.arms[0].userData.el.rotation.set(0.9, 0, 0);
  ch.arms[1].rotation.set(-2.35, 0, 0.35); ch.arms[1].userData.el.rotation.set(1.3, 0, 0);
}
// ---------- props ----------
export function rifle(scope = false) {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ map: woodTex("#8a5226", scope ? 7 : 3), roughness: 0.55 });
  const steel = new THREE.MeshStandardMaterial({ color: "#2a2d33", roughness: 0.32, metalness: 0.75 });
  // stock: side profile extruded (butt + wrist + fore-end)
  const s = new THREE.Shape();
  s.moveTo(-0.62, -0.16); s.lineTo(-0.6, 0.04); s.quadraticCurveTo(-0.4, 0.06, -0.2, 0.03); s.lineTo(0.95, 0.04); s.lineTo(0.97, -0.02);  s.lineTo(0.0, -0.04); s.quadraticCurveTo(-0.08, -0.06, -0.16, -0.04); s.quadraticCurveTo(-0.38, -0.08, -0.62, -0.16);
  const sg = new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3, curveSegments: 12 });
  sg.translate(0, 0, -0.035); sg.rotateY(-Math.PI / 2);
  // UVs from extrude are in shape space: fine for a stretched grain
  g.add(M(sg, wood));
  const butt = M(new RoundedBoxGeometry(0.075, 0.21, 0.02, 2, 0.006), steel); butt.position.set(0, -0.06, -0.625); butt.rotation.x = 0.05; g.add(butt);
  // barrel, bands, sights, receiver, bolt
  const bar = M(new THREE.CylinderGeometry(0.019, 0.024, 1.05, 16), steel); bar.rotation.x = Math.PI / 2; bar.position.set(0, 0.07, 0.68); g.add(bar);
  for (const z of [0.42, 0.78]) { const b = M(new THREE.TorusGeometry(0.042, 0.009, 8, 20), steel); b.position.set(0, 0.03, z); b.scale.set(1, 1.15, 1); g.add(b); }
  const fs = M(new THREE.BoxGeometry(0.008, 0.04, 0.012), steel); fs.position.set(0, 0.1, 1.17); g.add(fs);
  const hood = M(new THREE.TorusGeometry(0.026, 0.005, 6, 14, Math.PI), steel); hood.position.set(0, 0.095, 1.17); g.add(hood);
  const rs = M(new RoundedBoxGeometry(0.04, 0.03, 0.1, 2, 0.008), steel); rs.position.set(0, 0.095, 0.2); g.add(rs);
  const rec = M(new THREE.CylinderGeometry(0.034, 0.034, 0.3, 16), steel); rec.rotation.x = Math.PI / 2; rec.position.set(0, 0.075, -0.03); g.add(rec);
  const mag = M(new RoundedBoxGeometry(0.05, 0.08, 0.14, 2, 0.01), steel); mag.position.set(0, -0.05, 0.02); g.add(mag);
  const bolt = new THREE.Group(); const bs = M(new THREE.CylinderGeometry(0.008, 0.008, 0.09, 8), steel); bs.rotation.z = Math.PI / 2 + 0.5; bs.position.set(0.045, 0.05, 0); bolt.add(bs); const knob = M(new THREE.SphereGeometry(0.02, 12, 10), steel); knob.position.set(0.085, 0.03, 0); bolt.add(knob); bolt.position.z = -0.12; g.add(bolt);
  const tg = M(new THREE.TorusGeometry(0.035, 0.006, 6, 16, Math.PI), steel); tg.rotation.set(0, Math.PI / 2, Math.PI); tg.position.set(0, -0.045, -0.13); g.add(tg);
  // sling
  const sl = M(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0.04, -0.05, 0.5), V(0.05, -0.2, 0.1), V(0.05, -0.2, -0.3), V(0.04, -0.12, -0.5)]), 20, 0.009, 5), new THREE.MeshStandardMaterial({ map: leatherTex("#5a3a22"), roughness: 0.7 })); sl.scale.x = 1; g.add(sl);  if (scope) {
    const sc = M(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 18), steel); sc.rotation.x = Math.PI / 2; sc.position.set(0.0, 0.17, 0.0); g.add(sc);
    for (const z of [-0.17, 0.17]) { const bell = M(new THREE.CylinderGeometry(z > 0 ? 0.042 : 0.038, 0.03, 0.06, 18), steel); bell.rotation.x = z > 0 ? -Math.PI / 2 : Math.PI / 2; bell.position.set(0, 0.17, z); g.add(bell); }
    const tur = M(new THREE.CylinderGeometry(0.018, 0.018, 0.04, 12), steel); tur.position.set(0, 0.215, 0); g.add(tur);
    const tur2 = M(new THREE.CylinderGeometry(0.018, 0.018, 0.04, 12), steel); tur2.rotation.z = Math.PI / 2; tur2.position.set(0.045, 0.17, 0); g.add(tur2);
    for (const z of [-0.08, 0.08]) { const mt = M(new THREE.BoxGeometry(0.025, 0.06, 0.025), steel); mt.position.set(0, 0.12, z); g.add(mt); }
    const lens = M(new THREE.CircleGeometry(0.038, 18), new THREE.MeshStandardMaterial({ color: "#8fd8ff", emissive: "#3aa0ff", emissiveIntensity: 0.6, roughness: 0.05, metalness: 0.4 }));
    lens.position.set(0, 0.17, 0.201); g.add(lens); g.userData.lens = lens;
  }
  g.userData.muzzle = V(0, 0.07, 1.2);
  g.traverse((x) => { if (x.isMesh) { x.castShadow = true; x.receiveShadow = true; } });
  return g;
}
export function puffTex() {
  return ctex(256, 256, (g, w, h) => {
    const blob = (x, y, r, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(0.6, `rgba(250,252,255,${a * 0.7})`); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
    blob(128, 140, 90, 0.9); blob(80, 120, 60, 0.8); blob(176, 116, 64, 0.8); blob(128, 92, 62, 0.8);
  });
}
// two-bone IK: arm i of ch reaches world point P; pole = world direction elbow bends toward
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), DOWN = new THREE.Vector3(0, -1, 0);
export function ik(ch, i, P, pole) {
  const sh = ch.arms[i], el = sh.userData.el; let L1 = 0.5 * ch.scale, L2 = 0.48 * ch.scale;
  sh.scale.set(1, 1, 1); sh.userData.hand.scale.set(1, 1, 1);
  sh.parent.updateMatrixWorld(true);
  const S = sh.getWorldPosition(new THREE.Vector3());
  sh.parent.updateMatrixWorld(true);
  const toP = P.clone().sub(S); let d = toP.length();
  const st = clamp(d / ((L1 + L2) * 0.97), 1, 1.45); // noodle arms stretch a little when needed
  if (st > 1) { sh.scale.set(1, st, 1); sh.userData.hand.scale.set(1, 1 / st, 1); L1 *= st; L2 *= st; }
  d = clamp(d, 0.05, (L1 + L2) * 0.999); toP.normalize();
  const a = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
  const pl = (pole || new THREE.Vector3(0, -1, 0)).clone(); pl.sub(toP.clone().multiplyScalar(pl.dot(toP))); if (pl.lengthSq() < 1e-6) pl.set(1, 0, 0); pl.normalize();
  const up = toP.clone().multiplyScalar(Math.cos(a)).addScaledVector(pl, Math.sin(a)).normalize();
  const E = S.clone().addScaledVector(up, L1);
  const fo = P.clone().sub(E).normalize();
  const parentQ = sh.parent.getWorldQuaternion(new THREE.Quaternion());
  const wq = new THREE.Quaternion().setFromUnitVectors(DOWN, up);
  sh.quaternion.copy(parentQ.clone().invert().multiply(wq));
  sh.updateMatrixWorld(true);
  const shQ = sh.getWorldQuaternion(new THREE.Quaternion());
  const wq2 = new THREE.Quaternion().setFromUnitVectors(DOWN, fo);
  el.quaternion.copy(shQ.invert().multiply(wq2));
}
