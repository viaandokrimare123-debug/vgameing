// Builds everything you can see for one level: sky, lights, platforms, scenery, particles.
import * as THREE from 'three';
import { moverOffset } from './physics.js';
import { surface, windowsTexture, glowTexture } from './textures.js';

export const THEMES = {
  garden:  { sky: [0x2f6fc8, 0x9fd0ff, 0xcfe6ff], sun: [0xfff2d6, 2.6, [0.5, 0.8, 0.35]], hemi: [0xbfdcff, 0x55663f, 0.9], fog: [0xa9d2f5, 60, 230], floor: 'moss', side: 'rock', accent: 0x8ff06a, scenery: 'islands', ground: 'clouds', fx: ['petals', 0xffc1da], clouds: 0.55 },
  canyon:  { sky: [0x5c8fd0, 0xffcf95, 0xe89a5c], sun: [0xffd09a, 2.9, [-0.6, 0.55, 0.3]], hemi: [0xffd9b0, 0x7a3f22, 0.8], fog: [0xe8ac77, 50, 200], floor: 'sandstone', side: 'sandstone', accent: 0xffb02e, scenery: 'mesas', ground: 'sand', fx: ['dust', 0xffd7a0], clouds: 0.3 },
  harbor:  { sky: [0x2d6fb5, 0xa9d8ef, 0xd4ecf5], sun: [0xfff0d8, 2.5, [0.3, 0.7, -0.5]], hemi: [0xb8dcf5, 0x35505c, 1.0], fog: [0xb6d8e8, 55, 220], floor: 'planks', side: 'planks', accent: 0xffd34d, scenery: 'harbor', ground: 'water', fx: ['dust', 0xffffff], clouds: 0.5 },
  snow:    { sky: [0x4d78b8, 0xd8e9fa, 0xeef5fd], sun: [0xe8f0ff, 2.2, [0.4, 0.6, 0.5]], hemi: [0xdcecff, 0x7c8ca6, 1.0], fog: [0xdbe9f8, 40, 180], floor: 'ice', side: 'rock', accent: 0x58d8ff, scenery: 'peaks', ground: 'snow', fx: ['snow', 0xffffff], clouds: 0.65 },
  city:    { sky: [0x1b1c45, 0xf2845c, 0x5c3a64], sun: [0xff9a6a, 2.3, [-0.7, 0.28, -0.4]], hemi: [0x8c7fc0, 0x2a2233, 1.1], fog: [0x6a4468, 45, 220], floor: 'concrete', side: 'concrete', accent: 0x45e0ff, scenery: 'city', ground: 'street', fx: ['dust', 0xffc9a0], clouds: 0.4, stars: 0.4 },
  jungle:  { sky: [0x3a8f9a, 0xc8ecc0, 0x86b978], sun: [0xfff0b8, 2.4, [0.25, 0.85, 0.2]], hemi: [0xc6f0c0, 0x1f3a1c, 1.0], fog: [0x8fbf86, 30, 140], floor: 'temple', side: 'temple', accent: 0xffd65c, scenery: 'jungle', ground: 'forest', fx: ['leaves', 0x9fd45a], clouds: 0.35 },
  factory: { sky: [0x4a5058, 0xc4a98a, 0x7d6c5c], sun: [0xffd8a8, 2.3, [0.6, 0.5, -0.2]], hemi: [0xcdbfae, 0x2b2722, 0.9], fog: [0x9a8670, 35, 160], floor: 'metal', side: 'metal', accent: 0xffc400, scenery: 'factory', ground: 'concrete', fx: ['sparks', 0xffa13d], clouds: 0.7 },
  volcano: { sky: [0x120812, 0x8c2a14, 0x2a0c0c], sun: [0xff8a4a, 1.9, [-0.3, 0.6, 0.5]], hemi: [0x9a5a6a, 0xff4a10, 0.9], fog: [0x3a1410, 35, 170], floor: 'basalt', side: 'basalt', accent: 0xff6a1f, scenery: 'spires', ground: 'lava', fx: ['embers', 0xff8a2a], clouds: 0.6, stars: 0.5 },
  neon:    { sky: [0x03031a, 0x3b1670, 0x0a0a2a], sun: [0x9aa8ff, 1.4, [0.35, 0.7, 0.4]], hemi: [0x6a6aff, 0x1a0b30, 1.3], fog: [0x160b38, 40, 200], floor: 'tech', side: 'tech', accent: 0x33f0ff, scenery: 'neon', ground: 'grid', fx: ['motes', 0xff4fd8], clouds: 0.15, stars: 1 },
  citadel: { sky: [0x33498f, 0xffc48a, 0xffe2bc], sun: [0xffd7a0, 2.8, [-0.5, 0.4, -0.6]], hemi: [0xffe0c4, 0x6a5a8a, 0.9], fog: [0xf2c6a0, 55, 230], floor: 'marble', side: 'marble', accent: 0xffc94a, scenery: 'citadel', ground: 'clouds', fx: ['motes', 0xffe08a], clouds: 0.5 }
};
export const QUALITY = {
  LOW:    { scale: 0.75, maxDpr: 1,   shadow: 0,    density: 0.35, particles: 120,  cloudDetail: 2 },
  MEDIUM: { scale: 1,    maxDpr: 1.25, shadow: 1024, density: 0.7,  particles: 450,  cloudDetail: 4 },
  HIGH:   { scale: 1,    maxDpr: 2,   shadow: 2048, density: 1,    particles: 1100, cloudDetail: 6 }
};

const std = o => new THREE.MeshStandardMaterial(o);
// Box with two material groups: 0 = sides and underside, 1 = walking surface.
function slabGeo(w, h, d) {
  const g = tiledBox(w, h, d), idx = Array.from(g.index.array);
  g.setIndex([...idx.slice(0, 12), ...idx.slice(18), ...idx.slice(12, 18)]);
  g.clearGroups(); g.addGroup(0, 30, 0); g.addGroup(30, 6, 1);
  return g;
}
// Joins the fixed decoration of one platform into a single mesh per material.
function mergeStatic(group, keep) {
  const buckets = new Map();
  for (const m of [...group.children]) {
    if (!m.isMesh || keep.has(m) || Array.isArray(m.material)) continue;
    const key = m.material.uuid + m.castShadow;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(m);
  }
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    const data = { position: [], normal: [], uv: [] };
    for (const m of list) {
      m.updateMatrix();
      const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrix);
      for (const k in data) for (const v of g.attributes[k].array) data[k].push(v);
      g.dispose(); group.remove(m);
    }
    const out = new THREE.BufferGeometry();
    for (const k in data) out.setAttribute(k, new THREE.Float32BufferAttribute(data[k], k === 'uv' ? 2 : 3));
    const mesh = new THREE.Mesh(out, list[0].material);
    mesh.castShadow = list[0].castShadow; mesh.receiveShadow = true;
    group.add(mesh);
  }
}
// Box whose texture repeats in metres, so big and small platforms share one scale.
function tiledBox(w, h, d, tile = 3) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < uv.count; i++) { const [u, v] = dims[i / 4 | 0]; uv.setXY(i, uv.getX(i) * u / tile, uv.getY(i) * v / tile); }
  return g;
}
function skyDome(theme, detail) {
  const [top, horizon, low] = theme.sky.map(c => new THREE.Color(c));
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    defines: { OCTAVES: detail },
    uniforms: { top: { value: top }, horizon: { value: horizon }, low: { value: low }, time: { value: 0 },
      sunDir: { value: new THREE.Vector3(...theme.sun[2]).normalize() }, sunColor: { value: new THREE.Color(theme.sun[0]) },
      cover: { value: theme.clouds }, stars: { value: theme.stars || 0 } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `
      uniform vec3 top, horizon, low, sunDir, sunColor; uniform float time, cover, stars; varying vec3 vDir;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<OCTAVES;i++){ v+=a*n(p); p*=2.03; a*=0.5; } return v; }
      void main(){
        vec3 d = normalize(vDir);
        vec3 col = d.y > 0.0 ? mix(horizon, top, pow(d.y, 0.55)) : mix(horizon, low, min(1.0, -d.y*4.0));
        float s = max(0.0, dot(d, sunDir));
        col += sunColor * (pow(s, 900.0)*1.6 + pow(s, 24.0)*0.28);
        if (d.y > 0.02) {
          float c = fbm(d.xz / (d.y + 0.18) * 1.6 + time*0.006);
          col = mix(col, mix(horizon, vec3(1.0), 0.55), smoothstep(1.0-cover, 1.25-cover*0.6, c+0.18) * smoothstep(0.02,0.2,d.y) * 0.85);
          vec2 sp = d.xz/(d.y+0.3)*140.0;
          col += stars * step(0.994, h(floor(sp))) * smoothstep(0.35,0.0,length(fract(sp)-0.5)) * smoothstep(0.1,0.4,d.y);
        }
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), m);
  mesh.frustumCulled = false; mesh.renderOrder = -10;
  return mesh;
}

export function buildWorld(level, renderer, qualityName) {
  const q = QUALITY[qualityName], T = THEMES[level.theme];
  const scene = new THREE.Scene(), animated = [], views = [], disposables = [];
  let seed = 4242 + level.index * 31;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const aniso = Math.min(renderer.capabilities.getMaxAnisotropy(), qualityName === 'HIGH' ? 8 : 2);

  scene.fog = new THREE.Fog(T.fog[0], T.fog[1], T.fog[2]);
  const sky = skyDome(T, q.cloudDetail);
  scene.add(sky);
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(sky.geometry, sky.material));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(envScene, 0.02, 1, 500);
  scene.environment = env.texture;
  pmrem.dispose();
  disposables.push(env);

  scene.add(new THREE.HemisphereLight(T.hemi[0], T.hemi[1], T.hemi[2]));
  const sun = new THREE.DirectionalLight(T.sun[0], T.sun[1]);
  const sunDir = new THREE.Vector3(...T.sun[2]).normalize();
  sun.position.copy(sunDir).multiplyScalar(40);
  sun.castShadow = q.shadow > 0;
  if (q.shadow) {
    sun.shadow.mapSize.set(q.shadow, q.shadow);
    Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 110 });
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  }
  scene.add(sun, sun.target);

  // ---------------- platforms and obstacles ----------------
  const floorTex = surface(T.floor, aniso), sideTex = surface(T.side, aniso);
  const pbr = (t, extra = {}) => std({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: 1, envMapIntensity: 0.55, ...extra });
  const floorMat = pbr(floorTex, { metalness: T.floor === 'metal' ? 0.65 : 0.04 });
  if (T.floor === 'tech') { floorMat.emissive = new THREE.Color(0x0a3c55); floorMat.emissiveMap = floorTex.map; floorMat.emissiveIntensity = 1.4; }
  const sideMat = pbr(sideTex, { color: 0xb8b8b8, metalness: T.side === 'metal' ? 0.6 : 0.03 });
  const rockMat = pbr(surface('rock', aniso), { color: new THREE.Color(T.hemi[1]).lerp(new THREE.Color(0xffffff), 0.55) });
  const woodMat = pbr(surface('planks', aniso));
  const ironMat = std({ color: 0x2d333d, metalness: 0.85, roughness: 0.35 });
  const accentMat = std({ color: T.accent, emissive: T.accent, emissiveIntensity: 0.9, roughness: 0.4, metalness: 0.2 });
  const dangerMat = std({ color: 0xff3348, emissive: 0xff1030, emissiveIntensity: 1.1, roughness: 0.35 });
  const checkpointOff = std({ color: 0x8a93a6, emissive: 0x20242c, roughness: 0.5 });

  const add = (parent, geo, mat, x = 0, y = 0, z = 0, cast = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const checkpointFlags = new Map(), slabs = [];
  for (const c of level.colliders) {
    const g = new THREE.Group(), w = c.hx * 2, h = c.hy * 2, d = c.hz * 2;
    g.position.set(c.bx, c.by, c.bz); g.rotation.y = c.yaw0;
    if (c.kind === 'sweeper') {
      slabs.push([c, add(g, new THREE.BoxGeometry(w, h, d), dangerMat)]);
      for (const s of [-1, 1]) add(g, new THREE.SphereGeometry(h * 0.62, 14, 10), ironMat, s * (c.hx - 0.1), 0, 0);
    } else if (c.style === 'hub') {
      slabs.push([c, add(g, new THREE.BoxGeometry(w, h, d), ironMat)]);
      add(g, new THREE.CylinderGeometry(0.2, 0.3, 0.12, 16), dangerMat, 0, c.hy + 0.02, 0);
    } else if (c.style === 'hurdle') {
      slabs.push([c, add(g, tiledBox(w, h, d, 1.6), woodMat)]);
      add(g, new THREE.BoxGeometry(w + 0.02, 0.1, d + 0.02), dangerMat, 0, c.hy - 0.05, 0, false);
    } else if (c.style === 'pillar') {
      slabs.push([c, add(g, tiledBox(w, h, d, 1.6), sideMat)]);
      for (const s of [-1, 1]) add(g, new THREE.BoxGeometry(w + 0.08, 0.16, d + 0.08), accentMat, 0, s * (c.hy - 0.3), 0, false);
    } else {
      const slab = add(g, slabGeo(w, h, d), [sideMat, floorMat]);
      slabs.push([c, slab]);
      const trim = c.role === 'finish' || c.role === 'checkpoint' || c.style === 'mover' ? accentMat : ironMat;
      for (const s of [-1, 1]) {
        add(g, new THREE.BoxGeometry(w + 0.08, 0.1, 0.12), trim, 0, c.hy - 0.07, s * (c.hz - 0.03), false);
        add(g, new THREE.BoxGeometry(0.12, 0.1, d + 0.08), trim, s * (c.hx - 0.03), c.hy - 0.07, 0, false);
      }
      // Underside: a tapered keel (all of it below the solid slab) plus corner struts.
      const keelH = Math.min(1.7, Math.min(w, d) * 0.42);
      const keel = add(g, new THREE.CylinderGeometry(0.62, 0.18, keelH, 6), rockMat, 0, -c.hy - keelH / 2, 0);
      keel.scale.set(c.hx, 1, c.hz);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(g, new THREE.BoxGeometry(0.22, 0.45, 0.22), ironMat, sx * (c.hx - 0.24), -c.hy - 0.18, sz * (c.hz - 0.24));
      if (c.style === 'mover') {
        const light = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: T.accent, blending: THREE.AdditiveBlending, depthWrite: false }));
        light.position.y = -c.hy - keelH; light.scale.set(2.2, 2.2, 1); g.add(light);
      }
      if (c.role === 'checkpoint') {
        const flag = new THREE.Group(); flag.position.set(-c.hx + 0.45, c.hy, -c.hz + 0.45);
        add(flag, new THREE.CylinderGeometry(0.05, 0.05, 2.6, 8), ironMat, 0, 1.3, 0);
        const cloth = add(flag, new THREE.PlaneGeometry(1.1, 0.65, 8, 2), checkpointOff.clone(), 0.58, 2.22, 0);
        cloth.material.side = THREE.DoubleSide;
        g.add(flag); checkpointFlags.set(c, cloth);
        animated.push(t => { const p = cloth.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(t * 5 + p.getX(i) * 5) * 0.09 * (p.getX(i) + 0.55)); p.needsUpdate = true; });
      }
      if (c.role === 'finish') {
        const portal = new THREE.Group(); portal.position.set(0, c.hy, -1.2);
        for (const s of [-1, 1]) add(portal, tiledBox(0.6, 3.6, 0.6, 1.6), sideMat, s * 2.2, 1.8, 0);
        add(portal, tiledBox(5.2, 0.6, 0.8, 1.6), sideMat, 0, 3.9, 0);
        const ring = add(portal, new THREE.TorusGeometry(1.5, 0.14, 14, 48), accentMat, 0, 1.9, 0, false);
        const swirl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: T.accent, blending: THREE.AdditiveBlending, depthWrite: false }));
        swirl.position.y = 1.9; swirl.scale.set(4, 4, 1); portal.add(swirl);
        g.add(portal);
        animated.push(t => { ring.rotation.z = t * 0.9; const s = 3.6 + Math.sin(t * 2.4) * 0.5; swirl.scale.set(s, s, 1); });
      }
      if (level.theme === 'garden' || level.theme === 'jungle') {
        const tuft = new THREE.ConeGeometry(0.07, 0.3, 4), leaf = std({ color: level.theme === 'garden' ? 0x5fae3f : 0x3f7d2c, roughness: 0.9 });
        for (let i = 0; i < 10 * q.density; i++) {
          const side = rand() < 0.5 ? -1 : 1, along = rand() * 2 - 1;
          add(g, tuft, leaf, side * (c.hx - 0.12), c.hy + 0.12, along * (c.hz - 0.1), false);
        }
      }
    }
    mergeStatic(g, new Set(slabs.filter(s => s[0] === c).map(s => s[1])));
    scene.add(g);
    views.push({ c, g });
  }
  // Guide rails under moving platforms show where they travel.
  const railMat = new THREE.MeshBasicMaterial({ color: T.accent, transparent: true, opacity: 0.28 });
  for (const c of level.colliders) if (c.move) {
    const a = new THREE.Vector3(...c.move.axis), len = a.length() * 2;
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, len, 6), railMat);
    rail.position.set(c.bx, c.by - c.hy - 0.1, c.bz);
    rail.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), a.normalize());
    scene.add(rail);
  }

  // ---------------- collectibles ----------------
  const crystalMat = std({ color: 0x9ff6ff, emissive: 0x18b8ff, emissiveIntensity: 1.4, metalness: 0.4, roughness: 0.15 });
  const crystals = level.crystals.map(p => {
    const g = new THREE.Group(); g.position.set(p.x, p.y, p.z);
    const gem = add(g, new THREE.OctahedronGeometry(0.28), crystalMat, 0, 0, 0, false);
    gem.scale.y = 1.4;
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0x49d6ff, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.scale.set(1.3, 1.3, 1); g.add(halo);
    scene.add(g);
    animated.push(t => { gem.rotation.y = t * 2 + p.x; g.position.y = p.y + Math.sin(t * 2.2 + p.z) * 0.12; });
    return { ...p, mesh: g, taken: false };
  });

  buildScenery(level, scene, T, q, rand, animated, { rockMat, ironMat, accentMat, sideMat });

  // ---------------- ambient particles ----------------
  const [fxKind, fxColor] = T.fx, N = q.particles;
  const pos = new Float32Array(N * 3), speedOf = new Float32Array(N);
  for (let i = 0; i < N; i++) { pos.set([rand() * 60 - 30, rand() * 30 - 10, rand() * 60 - 30], i * 3); speedOf[i] = 0.4 + rand(); }
  const pgeo = new THREE.BufferGeometry(); pgeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const rising = fxKind === 'embers' || fxKind === 'motes', falling = fxKind === 'snow' || fxKind === 'leaves' || fxKind === 'petals';
  const particles = new THREE.Points(pgeo, new THREE.PointsMaterial({ color: fxColor, map: glowTexture(), size: falling ? 0.22 : 0.16, transparent: true, opacity: 0.85, depthWrite: false, blending: rising || fxKind === 'sparks' ? THREE.AdditiveBlending : THREE.NormalBlending }));
  particles.frustumCulled = false;
  scene.add(particles);
  let lastT = 0;
  animated.push((t, focus) => {
    const dt = Math.min(0.1, t - lastT); lastT = t;
    particles.position.set(Math.round(focus.x / 60) * 60, focus.y, Math.round(focus.z / 60) * 60);
    const ox = focus.x - particles.position.x, oz = focus.z - particles.position.z;
    for (let i = 0; i < N; i++) {
      const j = i * 3, s = speedOf[i];
      pos[j] += Math.sin(t * s + i) * dt * 0.6 + dt * 0.35;
      pos[j + 1] += (rising ? 1.3 * s : falling ? -1.1 * s : Math.sin(t + i) * 0.2) * dt;
      // wrap around a box centred on the player
      if (pos[j + 1] > 20) pos[j + 1] = -10; if (pos[j + 1] < -10) pos[j + 1] = 20;
      while (pos[j] - ox > 30) pos[j] -= 60; while (pos[j] - ox < -30) pos[j] += 60;
      while (pos[j + 2] - oz > 30) pos[j + 2] -= 60; while (pos[j + 2] - oz < -30) pos[j + 2] += 60;
    }
    pgeo.attributes.position.needsUpdate = true;
  });

  // ---------------- burst particles (jump, land, collect) ----------------
  const bursts = [];
  function burst(x, y, z, color, count = 10, power = 2) {
    const p = new Float32Array(count * 3), v = [];
    for (let i = 0; i < count; i++) { p.set([x, y, z], i * 3); const a = Math.random() * 6.28, r = Math.random() * power; v.push([Math.cos(a) * r, Math.random() * power * 0.8, Math.sin(a) * r]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const m = new THREE.Points(g, new THREE.PointsMaterial({ color, map: glowTexture(), size: 0.22, transparent: true, depthWrite: false }));
    scene.add(m); bursts.push({ m, v, life: 0.6 });
  }

  return {
    scene, crystals, burst, checkpointFlags,
    setCheckpoint(c) { const f = checkpointFlags.get(c); if (f) { f.material.color.setHex(T.accent); f.material.emissive.setHex(T.accent); } },
    update(t, dt, focus) {
      for (const { c, g } of views) {
        if (c.move) { const k = moverOffset(c.move, t), a = c.move.axis; g.position.set(c.bx + a[0] * k, c.by + a[1] * k, c.bz + a[2] * k); }
        if (c.spin) g.rotation.y = c.yaw0 + c.spin * t;
      }
      for (const f of animated) f(t, focus);
      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i]; b.life -= dt;
        const p = b.m.geometry.attributes.position;
        for (let k = 0; k < p.count; k++) { const v = b.v[k]; v[1] -= 6 * dt; p.setXYZ(k, p.getX(k) + v[0] * dt, p.getY(k) + v[1] * dt, p.getZ(k) + v[2] * dt); }
        p.needsUpdate = true; b.m.material.opacity = Math.max(0, b.life / 0.6);
        if (b.life <= 0) { scene.remove(b.m); b.m.geometry.dispose(); b.m.material.dispose(); bursts.splice(i, 1); }
      }
      sky.position.copy(focus); sky.material.uniforms.time.value = t;
      // The shadow box follows the player, snapped to whole metres to stop shimmering.
      sun.target.position.set(Math.round(focus.x), Math.round(focus.y), Math.round(focus.z));
      sun.position.copy(sun.target.position).addScaledVector(sunDir, 45);
    },
    // Debug check: every drawn solid has exactly the size of its collider.
    alignmentProblems() {
      const out = [];
      for (const [c, mesh] of slabs) {
        mesh.geometry.computeBoundingBox();
        const s = mesh.geometry.boundingBox.getSize(new THREE.Vector3());
        if (Math.abs(s.x - c.hx * 2) > 0.01 || Math.abs(s.y - c.hy * 2) > 0.01 || Math.abs(s.z - c.hz * 2) > 0.01) out.push('collider ' + c.id + ' does not match its mesh');
      }
      return out;
    },
    dispose() {
      scene.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) m.dispose();
      });
      sun.shadow.map?.dispose();
      disposables.forEach(d => d.dispose());
    }
  };
}

// Distant world dressing. Everything sits well to the side of the route.
function buildScenery(level, scene, T, q, rand, animated, mats) {
  const zs = level.route.map(c => c.bz), zMin = Math.min(...zs), xs = level.route.map(c => c.bx);
  const xMin = Math.min(...xs), xMax = Math.max(...xs), length = -zMin + 60, floorY = level.killY - 4;
  const between = (a, b) => a + (b - a) * rand();
  const spot = (min = 16, spread = 45) => {
    const side = rand() < 0.5 ? -1 : 1;
    return [side < 0 ? xMin - between(min, min + spread) : xMax + between(min, min + spread), between(zMin - 60, 40)];
  };
  const count = n => Math.round(n * q.density);
  const color = c => std({ color: c, roughness: 0.9, flatShading: true });
  const dummy = new THREE.Object3D();
  function instanced(geo, mat, n, place) {
    if (!n) return null;
    const mesh = new THREE.InstancedMesh(geo, mat, n);
    for (let i = 0; i < n; i++) { dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); place(dummy, i); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); }
    mesh.computeBoundingSphere();
    scene.add(mesh);
    return mesh;
  }
  // ground layer
  const plane = (mat, y) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(700, length + 500, 1, 1), mat); m.rotation.x = -Math.PI / 2; m.position.set(0, y, zMin / 2); scene.add(m); return m; };
  const tiled = (kind, extra) => { const t = surface(kind), map = t.map.clone(); map.needsUpdate = true; map.repeat.set(60, 90); return std({ map, roughness: 0.95, ...extra }); };
  if (T.ground === 'clouds') {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.38, depthWrite: false, map: glowTexture() });
    const puffs = instanced(new THREE.PlaneGeometry(1, 1), mat, count(260), d => {
      d.position.set(between(-120, 120), floorY + between(-3, 3), between(zMin - 120, 90)); d.rotation.x = -Math.PI / 2; d.scale.setScalar(between(22, 46));
    });
    animated.push(t => { if (puffs) puffs.position.x = Math.sin(t * 0.05) * 6; });
  } else if (T.ground === 'water' || T.ground === 'lava') {
    const lava = T.ground === 'lava';
    const t = surface(lava ? 'basalt' : 'ice'), map = t.map.clone(), nm = t.normalMap.clone();
    map.needsUpdate = nm.needsUpdate = true; map.repeat.set(30, 45); nm.repeat.set(40, 60);
    plane(lava ? std({ color: 0x331008, emissive: 0xff5a10, emissiveMap: map, emissiveIntensity: 2.2, roughness: 0.8 })
      : std({ color: 0x1f6f94, normalMap: nm, roughness: 0.12, metalness: 0.35 }), floorY);
    animated.push(time => { map.offset.set(time * 0.006, time * 0.011); nm.offset.set(time * 0.02, time * 0.013); });
  } else if (T.ground === 'grid') {
    plane(std({ color: 0x07051a, roughness: 0.4, metalness: 0.5 }), floorY);
    const grid = new THREE.GridHelper(700, 100, 0xff3fd0, 0x2a2a90); grid.position.set(0, floorY + 0.05, zMin / 2); scene.add(grid);
  } else {
    const kind = { sand: 'sandstone', snow: 'ice', street: 'concrete', forest: 'moss', concrete: 'concrete' }[T.ground];
    const tint = { sand: 0xd9a066, snow: 0xffffff, street: 0x3a3550, forest: 0x4f7a3a, concrete: 0x777068 }[T.ground];
    plane(tiled(kind, { color: tint }), floorY);
  }

  const S = T.scenery;
  if (S === 'islands' || S === 'citadel') {
    const islands = Array.from({ length: count(34) + 4 }, () => { const [x, z] = spot(18, 55); return [x, between(-9, 12), z, between(2.5, 7)]; });
    instanced(new THREE.ConeGeometry(1, 1.8, 7), mats.rockMat, islands.length, (d, i) => { const [x, y, z, r] = islands[i]; d.position.set(x, y - r * 0.9, z); d.rotation.x = Math.PI; d.scale.setScalar(r); });
    instanced(new THREE.CylinderGeometry(1.03, 1, 0.24, 7), S === 'citadel' ? mats.sideMat : color(0x6fae4a), islands.length, (d, i) => { const [x, y, z, r] = islands[i]; d.position.set(x, y, z); d.scale.set(r, r * 0.6, r); });
    if (S === 'islands') {
      instanced(new THREE.CylinderGeometry(0.18, 0.26, 2, 6), color(0x6b4a2c), islands.length, (d, i) => { const [x, y, z] = islands[i]; d.position.set(x, y + 1.2, z); });
      instanced(new THREE.IcosahedronGeometry(1.5, 1), color(0x4f9a3c), islands.length, (d, i) => { const [x, y, z, r] = islands[i]; d.position.set(x, y + 2.9, z); d.scale.setScalar(0.6 + r * 0.12); });
    } else {
      const gold = std({ color: 0xe8b64c, metalness: 0.9, roughness: 0.25 });
      instanced(new THREE.CylinderGeometry(0.35, 0.42, 1, 12), mats.sideMat, islands.length, (d, i) => { const [x, y, z, r] = islands[i]; d.position.set(x, y + r * 0.9, z); d.scale.set(r * 0.9, r * 1.8, r * 0.9); });
      instanced(new THREE.SphereGeometry(0.46, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), gold, islands.length, (d, i) => { const [x, y, z, r] = islands[i]; d.position.set(x, y + r * 1.8, z); d.scale.setScalar(r * 0.9); });
      instanced(new THREE.ConeGeometry(0.07, 0.8, 8), gold, islands.length, (d, i) => { const [x, y, z, r] = islands[i]; d.position.set(x, y + r * 2.55, z); d.scale.setScalar(r * 0.9); });
    }
  } else if (S === 'mesas' || S === 'spires' || S === 'peaks') {
    const n = count(60) + 10, items = Array.from({ length: n }, () => { const [x, z] = spot(S === 'peaks' ? 30 : 20, 90); return [x, z, between(5, 13), between(14, S === 'peaks' ? 46 : 32)]; });
    const geo = S === 'mesas' ? new THREE.CylinderGeometry(0.72, 1, 1, 7, 3) : new THREE.ConeGeometry(1, 1, S === 'spires' ? 5 : 7);
    const mat = S === 'mesas' ? mats.sideMat : S === 'spires' ? mats.rockMat : color(0x8b9bb5);
    instanced(geo, mat, n, (d, i) => { const [x, z, r, h] = items[i]; d.position.set(x, floorY + h / 2, z); d.scale.set(r, h, r); d.rotation.y = i; });
    if (S === 'peaks') {
      instanced(new THREE.ConeGeometry(1, 1, 7), color(0xffffff), n, (d, i) => { const [x, z, r, h] = items[i]; d.position.set(x, floorY + h * 0.825, z); d.scale.set(r * 0.36, h * 0.355, r * 0.36); d.rotation.y = i; });
      const pines = Array.from({ length: count(160) }, () => spot(9, 40));
      instanced(new THREE.ConeGeometry(1.4, 5, 7), color(0x2f5a4a), pines.length, (d, i) => { d.position.set(pines[i][0], floorY + 2.5, pines[i][1]); d.scale.setScalar(between(0.7, 1.6)); });
    }
    if (S === 'mesas') instanced(new THREE.CapsuleGeometry(0.5, 2.4, 4, 8), color(0x4d7a3f), count(50), d => { const [x, z] = spot(8, 40); d.position.set(x, floorY + 1.6, z); });
  } else if (S === 'jungle') {
    const trees = Array.from({ length: count(170) + 20 }, () => { const [x, z] = spot(11, 50); return [x, z, between(9, 22)]; });
    instanced(new THREE.CylinderGeometry(0.4, 0.8, 1, 7), color(0x5a4128), trees.length, (d, i) => { const [x, z, h] = trees[i]; d.position.set(x, floorY + h / 2, z); d.scale.set(1, h, 1); });
    for (const [dy, r, c] of [[0, 3.6, 0x2f6b2c], [1.8, 2.5, 0x4c8c35]]) instanced(new THREE.IcosahedronGeometry(1, 1), color(c), trees.length, (d, i) => { const [x, z, h] = trees[i]; d.position.set(x, floorY + h + dy, z); d.scale.set(r, r * 0.7, r); d.rotation.y = i; });
    instanced(new THREE.CylinderGeometry(1, 1.1, 1, 10), mats.sideMat, count(26) + 4, d => { const [x, z] = spot(10, 22), h = between(6, 18); d.position.set(x, floorY + h / 2, z); d.scale.set(1.2, h, 1.2); });
  } else if (S === 'city' || S === 'neon') {
    const neon = S === 'neon';
    const win = windowsTexture(neon ? '#ff5fd6' : '#ffd98a');
    const bmat = std({ color: neon ? 0x120f2c : 0x3c3550, emissive: 0xffffff, emissiveMap: win, emissiveIntensity: neon ? 1.6 : 1.1, roughness: 0.6, metalness: 0.25 });
    const towers = Array.from({ length: count(110) + 24 }, () => { const [x, z] = spot(15, 70); return [x, z, between(5, 11), between(12, 38)]; });
    instanced(new THREE.BoxGeometry(1, 1, 1), bmat, towers.length, (d, i) => { const [x, z, w, h] = towers[i]; d.position.set(x, floorY + h / 2, z); d.scale.set(w, h, w); });
    instanced(new THREE.BoxGeometry(1, 1, 1), neon ? mats.accentMat : mats.ironMat, towers.length, (d, i) => { const [x, z, w, h] = towers[i]; d.position.set(x, floorY + h + 0.2, z); d.scale.set(w * 1.04, 0.4, w * 1.04); });
  } else if (S === 'harbor') {
    instanced(new THREE.CylinderGeometry(0.35, 0.4, 1, 8), color(0x5b4026), count(200), d => { const [x, z] = spot(8, 30), h = between(2, 6); d.position.set(x, floorY + h / 2 - 0.5, z); d.scale.y = h; });
    const crate = surface('planks').map;
    instanced(new THREE.BoxGeometry(2, 2, 2), std({ map: crate, roughness: 0.85 }), count(90), d => { const [x, z] = spot(11, 34); d.position.set(x, floorY + 0.8, z); d.rotation.y = rand() * 6; d.scale.setScalar(between(0.8, 2)); });
    const hull = color(0x8a2f2a), white = color(0xf2efe6);
    for (let i = 0; i < count(9) + 2; i++) {
      const [x, z] = spot(28, 55), ship = new THREE.Group();
      ship.add(new THREE.Mesh(new THREE.BoxGeometry(5, 2.6, 16), hull));
      const deck = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.4, 4), white); deck.position.set(0, 2.4, 4); ship.add(deck);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 10, 6), mats.ironMat); mast.position.set(0, 6, -3); ship.add(mast);
      ship.position.set(x, floorY + 0.8, z); ship.rotation.y = rand() * 6; scene.add(ship);
      animated.push(t => { ship.rotation.z = Math.sin(t * 0.7 + i) * 0.035; ship.position.y = floorY + 0.8 + Math.sin(t * 0.9 + i) * 0.25; });
    }
    const lh = new THREE.Group(); lh.position.set(xMax + 40, floorY, zMin + 30);
    for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(3 - i * 0.28, 3.28 - i * 0.28, 4, 14), i % 2 ? color(0xd8433a) : white); m.position.y = 2 + i * 4; lh.add(m); }
    const beam = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffe9a0, blending: THREE.AdditiveBlending, depthWrite: false })); beam.position.y = 26; lh.add(beam);
    scene.add(lh);
    animated.push(t => { const s = 6 + 5 * Math.max(0, Math.sin(t * 1.6)); beam.scale.set(s, s, 1); });
  } else if (S === 'factory') {
    const stacks = Array.from({ length: count(30) + 6 }, () => { const [x, z] = spot(18, 55); return [x, z, between(1.2, 2.4), between(16, 34)]; });
    instanced(new THREE.CylinderGeometry(0.8, 1, 1, 12), color(0x8a4a38), stacks.length, (d, i) => { const [x, z, r, h] = stacks[i]; d.position.set(x, floorY + h / 2, z); d.scale.set(r, h, r); });
    instanced(new THREE.CylinderGeometry(1, 1, 1, 14), std({ color: 0x8b949c, metalness: 0.7, roughness: 0.4 }), count(44), d => { const [x, z] = spot(13, 40), r = between(2, 4.5), h = between(4, 9); d.position.set(x, floorY + h / 2, z); d.scale.set(r, h, r); });
    instanced(new THREE.CylinderGeometry(0.45, 0.45, 1, 10), mats.accentMat, count(40), d => { const [x, z] = spot(10, 30); d.position.set(x, floorY + between(0.6, 2), z); d.rotation.x = Math.PI / 2; d.scale.y = between(8, 24); });
    const smoke = new THREE.SpriteMaterial({ map: glowTexture(), color: 0xb0a090, transparent: true, opacity: 0.35, depthWrite: false });
    stacks.slice(0, 10).forEach(([x, z, , h], i) => { for (let k = 0; k < 3; k++) { const s = new THREE.Sprite(smoke); scene.add(s); animated.push(t => { const p = (t * 0.12 + k / 3 + i * 0.17) % 1; s.position.set(x + p * 6, floorY + h + p * 12, z); s.scale.setScalar(3 + p * 9); }); } });
    for (let i = 0; i < count(8) + 2; i++) {
      const gear = new THREE.Group(), [x, z] = spot(14, 14);
      gear.add(new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.6, 8, 24), mats.ironMat));
      for (let k = 0; k < 10; k++) { const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.2, 0.9), mats.ironMat); const a = k / 10 * Math.PI * 2; tooth.position.set(Math.cos(a) * 4, Math.sin(a) * 4, 0); tooth.rotation.z = a; gear.add(tooth); }
      for (let k = 0; k < 3; k++) { const spoke = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.5, 0.4), mats.ironMat); spoke.rotation.z = k * Math.PI / 3; gear.add(spoke); }
      gear.position.set(x, between(-4, 8), z); gear.rotation.y = Math.PI / 2; scene.add(gear);
      animated.push(t => { gear.rotation.z = t * (i % 2 ? 0.35 : -0.35); });
    }
  }
}
