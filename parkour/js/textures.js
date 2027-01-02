// Procedural PBR textures (colour, normal, roughness) drawn on canvases at load time.
import * as THREE from 'three';

const cache = new Map();
function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
function valueNoise(size, cells, rand) {
  const g = Array.from({ length: cells * cells }, rand), out = new Float32Array(size * size);
  const s = t => t * t * (3 - 2 * t);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const fx = x / size * cells, fy = y / size * cells, ix = fx | 0, iy = fy | 0, tx = s(fx - ix), ty = s(fy - iy);
    const at = (i, j) => g[(j % cells) * cells + (i % cells)];
    const a = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * tx, b = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * tx;
    out[y * size + x] = a + (b - a) * ty;
  }
  return out;
}
// kind -> [base, second, joint colour, pattern, roughness]
const KINDS = {
  moss:      ['#8f958a', '#5f8a3e', '#46503a', 'tiles', 0.88],
  sandstone: ['#cf8f57', '#a8623a', '#6e3f26', 'strata', 0.9],
  planks:    ['#8a5a33', '#a97443', '#33200f', 'planks', 0.78],
  ice:       ['#cfe7f7', '#8fbcdc', '#6d9cc0', 'cracks', 0.22],
  concrete:  ['#9a9ca3', '#7d8088', '#4c4f57', 'slabs', 0.82],
  temple:    ['#8d8566', '#55703c', '#35381f', 'bricks', 0.9],
  metal:     ['#8c949c', '#5d666e', '#2b3036', 'plates', 0.38],
  basalt:    ['#3d3a42', '#26242c', '#ff6a1f', 'cracks', 0.76],
  tech:      ['#1c2140', '#111530', '#33f0ff', 'circuit', 0.35],
  marble:    ['#ece7db', '#c9c2b4', '#c9a24a', 'slabs', 0.24],
  rock:      ['#6d6a66', '#4a4744', '#2f2d2b', 'none', 0.95]
};
export function surface(kind, aniso = 4) {
  if (cache.has(kind)) return cache.get(kind);
  const [base, second, joint, pattern, rough] = KINDS[kind];
  const S = 256, rand = rng(7 + Object.keys(KINDS).indexOf(kind) * 131);
  const n1 = valueNoise(S, 6, rand), n2 = valueNoise(S, 24, rand), n3 = valueNoise(S, 96, rand);
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const A = rgb(base), B = rgb(second), J = rgb(joint);
  const col = document.createElement('canvas'); col.width = col.height = S;
  const cctx = col.getContext('2d'), img = cctx.createImageData(S, S), height = new Float32Array(S * S);
  const jitter = Array.from({ length: 64 }, rand);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, n = n1[i] * 0.55 + n2[i] * 0.3 + n3[i] * 0.15;
    let seam = 0, tone = 0, mix = Math.max(0, Math.min(1, (n - 0.4) * 3));
    if (pattern === 'tiles' || pattern === 'slabs' || pattern === 'plates') {
      const c = pattern === 'tiles' ? 128 : 128, e = pattern === 'plates' ? 3 : 2.5;
      if (x % c < e || y % c < e) seam = 1;
      tone = jitter[((x / c | 0) + (y / c | 0) * 8) % 64] - 0.5;
      if (pattern === 'plates') for (const px of [12, 116]) for (const py of [12, 116]) if (Math.hypot(x % 128 - px, y % 128 - py) < 4) height[i] = 0.35;
    } else if (pattern === 'planks') {
      const row = y / 42.67 | 0;
      if (y % 42.67 < 2.5 || (x + row * 91) % 256 < 2.5) seam = 1;
      tone = jitter[row * 5 % 64] - 0.5; mix = 0.5 + 0.5 * Math.sin(y * 0.9 + n1[i] * 14);
    } else if (pattern === 'bricks') {
      const row = y / 64 | 0, bx = (x + (row % 2) * 64) % 128;
      if (y % 64 < 4 || bx < 4) seam = 1;
      tone = jitter[(row * 7 + ((x + (row % 2) * 64) / 128 | 0)) % 64] - 0.5;
    } else if (pattern === 'strata') mix = 0.5 + 0.5 * Math.sin(y * 0.16 + n1[i] * 9);
    else if (pattern === 'cracks') { if (Math.abs(n2[i] * 0.7 + n1[i] * 0.3 - 0.5) < 0.012) seam = 1; }
    else if (pattern === 'circuit') {
      if ((x % 64 < 2 && jitter[(y / 32 | 0) % 64] > 0.4) || (y % 64 < 2 && jitter[(x / 32 | 0) % 64] > 0.55)) seam = 1;
    }
    const shade = 0.86 + n3[i] * 0.22 + tone * 0.22;
    for (let k = 0; k < 3; k++) img.data[i * 4 + k] = seam ? J[k] : Math.max(0, Math.min(255, (A[k] + (B[k] - A[k]) * mix) * shade));
    img.data[i * 4 + 3] = 255;
    height[i] += seam ? -0.5 : n * 0.5 + n3[i] * 0.12;
  }
  cctx.putImageData(img, 0, 0);
  const nor = document.createElement('canvas'); nor.width = nor.height = S;
  const rou = document.createElement('canvas'); rou.width = rou.height = S;
  const nctx = nor.getContext('2d'), rctx = rou.getContext('2d');
  const nd = nctx.createImageData(S, S), rd = rctx.createImageData(S, S);
  const h = (x, y) => height[((y + S) % S) * S + (x + S) % S];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4;
    const dx = (h(x + 1, y) - h(x - 1, y)) * 2.2, dy = (h(x, y + 1) - h(x, y - 1)) * 2.2, l = Math.hypot(dx, dy, 1);
    nd.data[i] = (-dx / l * 0.5 + 0.5) * 255; nd.data[i + 1] = (dy / l * 0.5 + 0.5) * 255; nd.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; nd.data[i + 3] = 255;
    const r = Math.max(0, Math.min(255, (rough + (n2[y * S + x] - 0.5) * 0.3) * 255));
    rd.data[i] = rd.data[i + 1] = rd.data[i + 2] = r; rd.data[i + 3] = 255;
  }
  nctx.putImageData(nd, 0, 0); rctx.putImageData(rd, 0, 0);
  const tex = (canvas, srgb) => {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const out = { map: tex(col, true), normalMap: tex(nor), roughnessMap: tex(rou) };
  cache.set(kind, out);
  return out;
}
export function windowsTexture(lit) {
  const k = 'win' + lit;
  if (cache.has(k)) return cache.get(k);
  const c = document.createElement('canvas'); c.width = 64; c.height = 128;
  const g = c.getContext('2d'), rand = rng(99);
  g.fillStyle = '#000'; g.fillRect(0, 0, 64, 128);
  for (let y = 4; y < 128; y += 10) for (let x = 4; x < 64; x += 10) if (rand() < 0.42) { g.fillStyle = rand() < 0.8 ? lit : '#9fd8ff'; g.fillRect(x, y, 5, 6); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  cache.set(k, t);
  return t;
}
export function glowTexture() {
  if (cache.has('glow')) return cache.get('glow');
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.35, 'rgba(255,255,255,.45)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  cache.set('glow', t);
  return t;
}
