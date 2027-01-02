// Game flow: menus, input, fixed-timestep loop, checkpoints, progress and debug tools.
import * as THREE from 'three';
import { DT, P, step, placeColliders, makePlayer } from './physics.js';
import { LEVELS, buildLevel } from './levels.js';
import { staticChecks, playLevel } from './checks.js';
import { buildWorld, QUALITY, THEMES } from './world.js';
import { makeCharacter } from './character.js';
import { makeCameraRig } from './camera.js';
import { makeAudio } from './audio.js';

const $ = id => document.getElementById(id);
const SAVE_KEY = 'vg-reachtop-3d';
const coarse = matchMedia('(pointer: coarse)').matches;
const save = (() => {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch (e) { /* start fresh */ }
  return {
    unlocked: Math.max(1, Math.min(LEVELS.length, s.unlocked || 1)), best: s.best || {}, crystals: s.crystals || {},
    settings: { quality: coarse ? 'LOW' : 'MEDIUM', sfx: 0.7, music: 0.35, ambience: 0.5, sensitivity: 1, cross: true, ...(s.settings || {}) }
  };
})();
if (!QUALITY[save.settings.quality]) save.settings.quality = 'MEDIUM';
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* private mode */ } };

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('game'), antialias: save.settings.quality !== 'LOW', powerPreference: 'high-performance' }); }
catch (e) {
  $('error').textContent = 'This browser could not create a 3D (WebGL) view. Turn on hardware acceleration or try another browser.';
  $('error').classList.remove('hidden');
  throw e;
}
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const camera = new THREE.PerspectiveCamera(68, 1, 0.1, 900);
const rig = makeCameraRig(camera);
const audio = makeAudio(save.settings);
const character = makeCharacter();
const blob = new THREE.Mesh(new THREE.CircleGeometry(0.34, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }));
blob.rotation.x = -Math.PI / 2;

const takenIds = new Set();
let level, world, player, prev, cp = 0, simT = 0, acc = 0, elapsed = 0, falls = 0, got = 0, stride = 0;
let mode = 'menu', returnTo = 'menu', index = 0, jumpQueued = false, debugOn = false, debugGroup = null;

// ---------------- graphics ----------------
function applyQuality() {
  const q = QUALITY[save.settings.quality];
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, q.maxDpr) * q.scale);
  renderer.shadowMap.enabled = q.shadow > 0;
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', applyQuality);

// ---------------- level lifecycle ----------------
function load(i) {
  index = i;
  takenIds.clear();
  if (world) { world.scene.remove(character.root, blob); world.dispose(); }
  level = buildLevel(i);
  world = buildWorld(level, renderer, save.settings.quality);
  world.scene.add(character.root, blob);
  debugGroup = null;
  const s = level.spawn;
  cp = 0; simT = 0; acc = 0; elapsed = 0; falls = 0; got = 0;
  placeColliders(level.colliders, 0);
  respawn(s.x, s.y, s.z, s.yaw);
  audio.setKey(i);
  $('hudLevel').textContent = 'LEVEL ' + (i + 1) + ' · ' + level.name.toUpperCase();
  updateHud();
}
function respawn(x, y, z, yaw) {
  player = makePlayer(x, y, z); player.facing = yaw;
  prev = { x, y, z };
  character.reset(yaw);
  rig.snap(x, y, z, yaw);
}
function toCheckpoint(msg) {
  const c = level.checkpoints[cp];
  respawn(c.x, c.y + 0.01, c.z, c.yaw);
  if (msg) toast(msg);
}
let toastTimer = 0;
function toast(text) {
  $('toast').textContent = text; $('toast').classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('show'), 1600);
}
const fmt = t => Math.floor(t / 60) + ':' + (t % 60).toFixed(1).padStart(4, '0');
function updateHud() {
  $('hudTime').textContent = fmt(elapsed);
  $('hudCrystals').textContent = got + '/' + level.crystals.length;
  $('hudCheck').textContent = cp + '/' + (level.checkpoints.length - 1);
  const total = -level.finish.bz;
  $('progressFill').style.width = Math.max(0, Math.min(100, -player.z / total * 100)) + '%';
}

// ---------------- screens ----------------
function show(name) {
  for (const id of ['menu', 'levels', 'settings', 'pause', 'complete']) $(id).classList.toggle('hidden', id !== name);
  const inGame = name === null;
  $('hud').classList.toggle('hidden', !(inGame || name === 'pause'));
  $('touch').classList.toggle('hidden', !(inGame && coarse));
}
function setMode(m) {
  mode = m;
  show(m === 'play' ? null : m === 'paused' ? 'pause' : m);
  keys.clear(); jumpQueued = false; stick.x = stick.y = 0; touchJump = false;
  if (m !== 'play' && document.pointerLockElement) document.exitPointerLock();
  $('lockHint').classList.remove('show');
}
function lockMouse() {
  if (coarse || mode !== 'play' || document.pointerLockElement) return;
  const failed = () => $('lockHint').classList.add('show');
  try { const p = renderer.domElement.requestPointerLock(); if (p && p.catch) p.catch(failed); } catch (e) { failed(); }
}
function start(i) { audio.init(); load(i); setMode('play'); lockMouse(); toast('REACH THE PORTAL'); }
function buildLevelGrid() {
  const grid = $('levelGrid');
  grid.textContent = '';
  LEVELS.forEach((l, i) => {
    const b = document.createElement('button'), t = THEMES[l.theme];
    b.type = 'button'; b.className = 'lvl'; b.disabled = i >= save.unlocked;
    const hex = c => '#' + c.toString(16).padStart(6, '0');
    b.style.background = `linear-gradient(160deg, ${hex(t.sky[0])}, ${hex(t.sky[1])} 55%, ${hex(t.hemi[1])})`;
    const name = document.createElement('b'), info = document.createElement('small');
    name.textContent = (i + 1) + '. ' + l.name;
    info.textContent = i >= save.unlocked ? '🔒 Finish level ' + i : save.best[i] ? 'Best ' + fmt(save.best[i]) + ' · ' + (save.crystals[i] || 0) + ' crystals' : 'Not finished yet';
    b.append(name, info);
    b.onclick = () => start(i);
    grid.appendChild(b);
  });
}
const actions = {
  continue: () => start(Math.min(save.unlocked, LEVELS.length) - 1),
  levels: () => { returnTo = mode; buildLevelGrid(); setMode('levels'); },
  settings: () => { returnTo = mode; setMode('settings'); },
  back: () => setMode(returnTo),
  resume: () => { setMode('play'); lockMouse(); },
  checkpoint: () => { setMode('play'); toCheckpoint('BACK TO CHECKPOINT'); lockMouse(); },
  restart: () => start(index),
  next: () => start((index + 1) % LEVELS.length),
  menu: () => setMode('menu')
};
document.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => { audio.init(); audio.click(); actions[b.dataset.act](); }));

// ---------------- settings ----------------
function syncSettings() {
  document.querySelectorAll('#quality button').forEach(b => b.classList.toggle('on', b.dataset.q === save.settings.quality));
  for (const id of ['sfx', 'music', 'ambience', 'sensitivity']) $(id).value = save.settings[id];
  $('cross').checked = save.settings.cross;
  $('crosshair').classList.toggle('hidden', !save.settings.cross);
  rig.sensitivity = save.settings.sensitivity;
  audio.apply();
}
document.querySelectorAll('#quality button').forEach(b => b.addEventListener('click', () => {
  if (save.settings.quality === b.dataset.q) return;
  save.settings.quality = b.dataset.q; persist(); syncSettings(); applyQuality();
  // Rebuild the scenery for the new preset without losing your place in the level.
  world.scene.remove(character.root, blob); world.dispose();
  world = buildWorld(level, renderer, save.settings.quality);
  world.scene.add(character.root, blob);
  world.crystals.forEach((c, i) => { if (takenIds.has(i)) { c.taken = true; c.mesh.visible = false; } });
  for (let i = 1; i <= cp; i++) world.setCheckpoint(level.checkpoints[i].c);
  debugGroup = null;
}));
for (const id of ['sfx', 'music', 'ambience', 'sensitivity']) $(id).addEventListener('input', e => { save.settings[id] = +e.target.value; persist(); syncSettings(); });
$('cross').addEventListener('change', e => { save.settings.cross = e.target.checked; persist(); syncSettings(); });

// ---------------- input ----------------
const keys = new Set(), stick = { x: 0, y: 0 };
let touchJump = false;
addEventListener('keydown', e => {
  if (e.code === 'F3' || e.code === 'Backquote') { e.preventDefault(); toggleDebug(); return; }
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (mode === 'play') setMode('paused');
    else if (mode === 'paused') actions.resume();
    else if (mode === 'settings' || mode === 'levels') actions.back();
    return;
  }
  if (mode !== 'play') return;
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  if (e.code === 'Space' && !e.repeat) jumpQueued = true;
  if (e.code === 'KeyV') rig.first = !rig.first;
  if (e.code === 'KeyR' && !e.repeat) toCheckpoint('BACK TO CHECKPOINT');
  keys.add(e.code);
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') setMode('paused'); });
let wasLocked = false;
document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === renderer.domElement;
  if (locked) $('lockHint').classList.remove('show');
  else if (wasLocked && mode === 'play') setMode('paused');
  wasLocked = locked;
});
let drag = null;
renderer.domElement.addEventListener('pointerdown', e => { if (mode !== 'play') return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; if (e.pointerType === 'mouse') lockMouse(); });
addEventListener('pointermove', e => {
  if (mode !== 'play') return;
  if (document.pointerLockElement) { rig.look(e.movementX, e.movementY); return; }
  if (drag && drag.id === e.pointerId) { rig.look((e.clientX - drag.x) * 1.6, (e.clientY - drag.y) * 1.6); drag.x = e.clientX; drag.y = e.clientY; }
});
addEventListener('pointerup', e => { if (drag && drag.id === e.pointerId) drag = null; });
{
  const el = $('stick'), knob = el.querySelector('i');
  let id = null;
  const move = e => {
    const r = el.getBoundingClientRect();
    let x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2);
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    stick.x = x; stick.y = y; knob.style.transform = `translate(${x * 40}px,${y * 40}px)`;
  };
  const end = e => { if (e.pointerId !== id) return; id = null; stick.x = stick.y = 0; knob.style.transform = ''; };
  el.addEventListener('pointerdown', e => { id = e.pointerId; el.setPointerCapture(id); move(e); });
  el.addEventListener('pointermove', e => { if (e.pointerId === id) move(e); });
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  $('tJump').addEventListener('pointerdown', e => { e.preventDefault(); jumpQueued = true; touchJump = true; });
  for (const t of ['pointerup', 'pointercancel', 'pointerleave']) $('tJump').addEventListener(t, () => { touchJump = false; });
  $('tCam').onclick = () => { rig.first = !rig.first; };
  $('tRespawn').onclick = () => toCheckpoint('BACK TO CHECKPOINT');
  $('pauseBtn').onclick = () => setMode('paused');
}
function readInput() {
  const k = c => keys.has(c) ? 1 : 0;
  let f = Math.max(k('KeyW'), k('ArrowUp')) - Math.max(k('KeyS'), k('ArrowDown')) - stick.y;
  let r = Math.max(k('KeyD'), k('ArrowRight')) - Math.max(k('KeyA'), k('ArrowLeft')) + stick.x;
  const l = Math.hypot(f, r); if (l > 1) { f /= l; r /= l; }
  const sin = Math.sin(rig.yaw), cos = Math.cos(rig.yaw);
  return {
    mx: -sin * f + cos * r, mz: -cos * f - sin * r,
    sprint: keys.has('ShiftLeft') || keys.has('ShiftRight') || Math.hypot(stick.x, stick.y) > 0.92,
    jumpHeld: keys.has('Space') || touchJump
  };
}

// ---------------- simulation ----------------
function tick() {
  prev.x = player.x; prev.y = player.y; prev.z = player.z;
  simT += DT; elapsed += DT;
  placeColliders(level.colliders, simT, simT - DT);
  const input = readInput();
  input.jumpPressed = jumpQueued; jumpQueued = false;
  for (const e of step(player, input, level.colliders)) {
    if (e.type === 'jump') { audio.jump(); world.burst(player.x, player.y + 0.05, player.z, 0xffffff, 6, 1.2); }
    if (e.type === 'land' && e.impact > 3) { audio.land(Math.min(1, e.impact / 18)); character.land(e.impact); world.burst(player.x, player.y + 0.05, player.z, 0xe8dcc8, 12, 2.2); }
    if (e.type === 'hit') { audio.hit(); toast('SWEEPER HIT'); }
  }
  if (player.grounded) {
    stride += Math.hypot(player.vx, player.vz) * DT;
    if (stride > 1.5) { stride = 0; audio.footstep(); }
    const i = level.checkpoints.findIndex(c => c.c === player.ground);
    if (i > cp) { cp = i; world.setCheckpoint(level.checkpoints[i].c); audio.checkpoint(); toast('CHECKPOINT ' + i + ' SAVED'); }
    if (player.ground === level.finish && Math.hypot(player.x - level.finish.x, player.z - level.finish.z) < 3.2) finish();
  }
  world.crystals.forEach((c, i) => {
    if (c.taken || Math.hypot(player.x - c.x, player.y + 0.9 - c.y, player.z - c.z) > 1.05) return;
    c.taken = true; c.mesh.visible = false; takenIds.add(i); got++;
    audio.collect(); world.burst(c.x, c.y, c.z, 0x7fe8ff, 18, 3);
  });
  if (player.y < level.killY) { falls++; audio.fall(); toCheckpoint('YOU FELL · BACK TO CHECKPOINT'); }
}
function finish() {
  if (mode !== 'play') return;
  const best = save.best[index];
  const record = !best || elapsed < best;
  if (record) save.best[index] = Math.round(elapsed * 10) / 10;
  save.crystals[index] = Math.max(save.crystals[index] || 0, got);
  save.unlocked = Math.max(save.unlocked, Math.min(LEVELS.length, index + 2));
  persist();
  audio.win();
  $('doneKicker').textContent = record ? 'NEW BEST TIME' : index === LEVELS.length - 1 ? 'YOU REACHED THE TOP' : 'LEVEL COMPLETE';
  $('doneName').textContent = (index + 1) + '. ' + level.name;
  $('doneTime').textContent = fmt(elapsed);
  $('doneBest').textContent = fmt(save.best[index]);
  $('doneCrystals').textContent = got + ' / ' + level.crystals.length;
  $('doneFalls').textContent = falls;
  document.querySelector('[data-act=next]').textContent = index === LEVELS.length - 1 ? 'BACK TO LEVEL 1' : 'NEXT LEVEL';
  setMode('complete');
}

// ---------------- debug mode ----------------
function toggleDebug() {
  debugOn = !debugOn;
  $('debug').classList.toggle('hidden', !debugOn);
  if (debugGroup) debugGroup.visible = debugOn;
}
function buildDebug() {
  debugGroup = new THREE.Group();
  const line = color => new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true });
  const boxes = level.colliders.map(c => {
    const l = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(c.hx * 2, c.hy * 2, c.hz * 2)), line(c.kind === 'sweeper' ? 0xff4466 : 0x44ff88));
    debugGroup.add(l); return [c, l];
  });
  const cap = new THREE.Mesh(new THREE.CapsuleGeometry(P.radius, P.height - P.radius * 2, 4, 12), new THREE.MeshBasicMaterial({ color: 0xffff00, wireframe: true, depthTest: false, transparent: true, opacity: 0.6 }));
  const ray = new THREE.ArrowHelper(new THREE.Vector3(0, -1, 0), new THREE.Vector3(), 0.8, 0xff00ff);
  debugGroup.add(cap, ray);
  debugGroup.userData = { boxes, cap, ray };
  world.scene.add(debugGroup);
}
let fps = 0, frameMs = 0, frames = 0, fpsClock = 0;
function updateDebug() {
  if (!debugGroup) buildDebug();
  debugGroup.visible = true;
  const { boxes, cap, ray } = debugGroup.userData;
  for (const [c, l] of boxes) { l.position.set(c.x, c.y, c.z); l.rotation.y = c.yaw; l.material.color.setHex(c === player.ground ? 0xffffff : c.kind === 'sweeper' ? 0xff4466 : 0x44ff88); }
  cap.position.set(player.x, player.y + P.height / 2, player.z);
  ray.position.set(player.x, player.y + 0.4, player.z);
  ray.setColor(player.grounded ? 0x00ff66 : 0xff00ff);
  $('debugText').textContent =
    `FPS ${fps}   frame ${frameMs.toFixed(1)} ms\nlevel ${index + 1} ${level.name}   preset ${save.settings.quality}\n` +
    `pos  ${player.x.toFixed(2)} ${player.y.toFixed(2)} ${player.z.toFixed(2)}\nvel  ${player.vx.toFixed(2)} ${player.vy.toFixed(2)} ${player.vz.toFixed(2)}\n` +
    `grounded ${player.grounded}  on ${player.ground ? '#' + player.ground.id : '-'}\ncoyote ${player.coyote.toFixed(2)}  buffer ${player.buffer.toFixed(2)}\n` +
    `animation ${character.state}   draw calls ${renderer.info.render.calls}`;
}
$('dbgUnlock').onclick = () => { save.unlocked = LEVELS.length; persist(); buildLevelGrid(); toast('ALL LEVELS UNLOCKED'); };
$('dbgNext').onclick = () => {
  if (mode !== 'play') return;
  cp = Math.min(level.checkpoints.length - 1, cp + 1);
  world.setCheckpoint(level.checkpoints[cp].c); toCheckpoint('DEBUG TELEPORT');
  $('dbgNext').blur();
};
let checking = false;
$('dbgChecks').onclick = async () => {
  if (checking) return;
  checking = true;
  const out = $('dbgReport');
  out.textContent = 'Running: an automated player will try every level…\n';
  let failed = 0;
  for (let i = 0; i < LEVELS.length; i++) {
    await new Promise(r => setTimeout(r, 30));
    const l = buildLevel(i), problems = staticChecks(l), run = playLevel(l);
    const w = buildWorld(buildLevel(i), renderer, 'LOW');
    problems.push(...w.alignmentProblems()); w.dispose();
    if (!run.ok) problems.push('stuck at jump ' + run.hop);
    if (problems.length) failed++;
    out.textContent += `${problems.length ? '✗' : '✓'} ${i + 1}. ${l.name}: ${problems.length ? problems.join('; ') : run.hops + ' jumps completed'}\n`;
  }
  out.textContent += failed ? failed + ' level(s) failed.' : 'All 10 levels passed.';
  checking = false;
};

// ---------------- render loop ----------------
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const real = (now - last) / 1000; last = now;
  const dt = Math.min(real, 0.1);
  frames++; fpsClock += real;
  if (fpsClock >= 0.5) { fps = Math.round(frames / fpsClock); frameMs = fpsClock / frames * 1000; frames = 0; fpsClock = 0; }

  if (mode === 'play') {
    // Physics always advances in equal steps, whatever the frame rate.
    acc += Math.min(real, 0.25);
    while (acc >= DT && mode === 'play') { tick(); acc -= DT; }
    updateHud();
  }
  const a = mode === 'play' ? acc / DT : 1;
  const x = prev.x + (player.x - prev.x) * a, y = prev.y + (player.y - prev.y) * a, z = prev.z + (player.z - prev.z) * a;
  const animT = mode === 'play' ? simT - DT * (1 - a) : simT;
  const live = mode === 'play' ? dt : 0;
  character.root.position.set(x, y, z);
  character.update(player, live);

  if (mode === 'menu' || ((mode === 'levels' || mode === 'settings') && returnTo === 'menu')) {
    // Slow fly-around behind the menus.
    const t = now / 9000;
    camera.position.set(Math.sin(t) * 13, 7, Math.cos(t) * 13 - 6);
    camera.lookAt(0, 0.5, -14);
    character.root.visible = true;
    character.update(player, dt);
  } else character.root.visible = rig.update(x, y, z, Math.hypot(player.vx, player.vz), level.colliders, live || 0.0001);

  // Contact shadow under the runner (the only shadow on LOW).
  let ground = -Infinity;
  for (const c of level.colliders) {
    const top = c.y + c.hy;
    if (c.kind === 'platform' && top <= y + 0.1 && top > ground && Math.hypot(c.x - x, c.z - z) < Math.max(c.hx, c.hz)) ground = top;
  }
  blob.visible = ground > -Infinity && character.root.visible;
  if (blob.visible) { blob.position.set(x, ground + 0.02, z); blob.scale.setScalar(Math.max(0.35, 1 - (y - ground) * 0.18)); }

  world.update(mode === 'menu' ? now / 1000 : animT, mode === 'paused' ? 0 : dt, camera.position.clone().setY(y));
  if (debugOn) updateDebug();
  renderer.render(world.scene, camera);
}

applyQuality();
load(Math.min(save.unlocked, LEVELS.length) - 1);
syncSettings();
setMode('menu');
if (new URLSearchParams(location.search).has('debug')) toggleDebug();
requestAnimationFrame(frame);
window.__PARKOUR = { ready: true };
