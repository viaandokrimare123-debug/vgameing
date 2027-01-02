// Automated level checks. `playLevel` is a bot that drives the real physics from
// the start pad to the finish; it tries timings and jump points for each hop.
import { DT, P, step, placeColliders, makePlayer, capsuleContact, toLocal } from './physics.js';
import { buildLevel, LEVELS } from './levels.js';

const topOf = c => c.y + c.hy;
function floorUnder(x, y, z, colliders) {
  for (const c of colliders) {
    if (c.kind === 'sweeper') continue;
    const [lx, lz] = toLocal(c, x, z);
    if (Math.abs(lx) <= c.hx && Math.abs(lz) <= c.hz && topOf(c) <= y + 0.25 && topOf(c) >= y - 0.5) return true;
  }
  return false;
}
// One attempt at getting from where the player stands onto `target`.
function attempt(level, from, t0, target, plan) {
  const s = { ...from }, cols = level.colliders;
  let t = t0, stable = 0, jumpHold = false;
  const limit = plan.wait + 9;
  for (let el = 0; el < limit; el += DT) {
    t += DT;
    placeColliders(cols, t, t - DT);
    const onTarget = s.grounded && s.ground === target;
    let mx = 0, mz = 0, jump = false;
    const dx = target.x - s.x, dz = target.z - s.z, dist = Math.hypot(dx, dz) || 1;
    if (el >= plan.wait) {
      // Aim a little to one side when asked, to get round pillars.
      let ax = dx, az = dz;
      if (plan.side && dist > 2.5) { ax += -dz / dist * plan.side; az += dx / dist * plan.side; }
      const al = Math.hypot(ax, az) || 1;
      if (onTarget && dist < Math.max(0.5, Math.min(target.hx, target.hz) * 0.7)) { mx = 0; mz = 0; }
      else if (!s.grounded && s.vy < 0 && dist < 0.6) { mx = -s.vx / P.sprint; mz = -s.vz / P.sprint; }
      else { mx = ax / al; mz = az / al; }
      if (s.grounded && !onTarget) {
        const ux = mx, uz = mz;
        const noFloor = !floorUnder(s.x + ux * plan.edge, s.y, s.z + uz * plan.edge, cols);
        const blocked = cols.some(c => (c.kind === 'wall' || c.kind === 'sweeper') &&
          capsuleContact(s.x + ux * 1.1, s.y + 0.02, s.z + uz * 1.1, c));
        if (noFloor || blocked) jump = true;
      }
      // Hop the bar when it is about to arrive.
      if (s.grounded && level.sweepers.length) {
        for (const b of level.sweepers) {
          if (Math.hypot(s.x - b.x, s.z - b.z) > b.hx + 0.6 || Math.abs(s.y + 0.5 - b.y) > 1) continue;
          const yaw = b.yaw; b.yaw = yaw + b.spin * plan.react;
          if (capsuleContact(s.x + s.vx * plan.react, s.y, s.z + s.vz * plan.react, b)) jump = true;
          b.yaw = yaw;
        }
      }
    }
    if (jump) jumpHold = true;
    const events = step(s, { mx, mz, sprint: plan.sprint, jumpPressed: jump, jumpHeld: jumpHold }, cols);
    if (events.some(e => e.type === 'hit')) return null;
    if (events.some(e => e.type === 'land')) jumpHold = false;
    if (s.y < level.killY || s.y < target.y - 8) return null;
    if (s.grounded && s.ground === target) { stable += DT; if (stable > 0.12 && Math.hypot(s.x - target.x, s.z - target.z) < Math.max(target.hx, target.hz)) {
      // Settle before the next hop.
      if (Math.hypot(s.vx, s.vz) < 1.2 || stable > 0.5) return { s, t }; } }
    else stable = 0;
  }
  return null;
}
function plans(level, target, from) {
  const moving = target.move || (from.ground && from.ground.move);
  const sweeping = level.sweepers.length > 0;
  const period = moving ? (target.move || from.ground.move).period : 0;
  const waits = moving ? Array.from({ length: 28 }, (_, i) => i * period / 28) : (sweeping ? [0, 0.3, 0.6, 0.9, 1.3, 1.8, 2.4] : [0]);
  const out = [];
  for (const wait of waits) for (const sprint of [true, false]) for (const edge of [0.35, 0.1, 0.8])
    for (const side of [0, 2.2, -2.2]) for (const react of sweeping ? [0.22, 0.32, 0.14] : [0.2]) out.push({ wait, sprint, edge, side, react });
  return out;
}
export function playLevel(level) {
  const sp = level.spawn;
  let s = makePlayer(sp.x, sp.y, sp.z), t = 0;
  for (let i = 0; i < 30; i++) { t += DT; placeColliders(level.colliders, t, t - DT); step(s, { mx: 0, mz: 0 }, level.colliders); }
  for (let i = 1; i < level.route.length; i++) {
    const target = level.route[i];
    let done = null;
    for (const plan of plans(level, target, s)) { done = attempt(level, s, t, target, plan); if (done) break; }
    if (!done) return { ok: false, hop: i, of: level.route.length - 1, from: level.route[i - 1], to: target };
    s = done.s; t = done.t;
  }
  return { ok: true, hops: level.route.length - 1, time: t };
}

// Static geometry checks, quick enough to run in the browser.
export function staticChecks(level) {
  const problems = [], cols = level.colliders;
  placeColliders(cols, 0);
  // Connectivity / reach: every step on the route is inside jump limits.
  const apex = P.jumpSpeed ** 2 / (2 * P.gravity);
  for (let i = 1; i < level.route.length; i++) {
    const a = level.route[i - 1], b = level.route[i];
    const rise = topOf(b) - topOf(a);
    const lift = (a.move && a.move.axis[1]) || (b.move && b.move.axis[1]);
    if (!lift && rise > apex - 0.25) problems.push(`hop ${i}: rise ${rise.toFixed(2)} m is above jump height`);
    const gapD = Math.hypot(b.bx - a.bx, b.bz - a.bz) - a.hz - b.hz;
    if (!a.move && !b.move && gapD > 5) problems.push(`hop ${i}: gap ${gapD.toFixed(2)} m is too wide`);
  }
  // No platform sits on top of another.
  const solid = level.route;
  for (let i = 0; i < solid.length; i++) for (let j = i + 2; j < solid.length; j++) {
    const a = solid[i], b = solid[j];
    if (Math.hypot(a.bx - b.bx, a.bz - b.bz) < Math.min(a.hx, a.hz) + Math.min(b.hx, b.hz)) problems.push(`platforms ${i} and ${j} overlap`);
  }
  // Checkpoints and respawn points stand on solid, unobstructed floor.
  level.checkpoints.forEach((cp, i) => {
    const s = makePlayer(cp.x, cp.y + 0.02, cp.z);
    for (let k = 0; k < 40; k++) step(s, { mx: 0, mz: 0 }, cols.filter(c => c.kind !== 'sweeper'));
    if (!s.grounded || s.ground !== cp.c) problems.push(`checkpoint ${i}: respawn is not grounded`);
    if (Math.abs(s.y - cp.y) > 0.05) problems.push(`checkpoint ${i}: respawn height is off`);
  });
  // Out-of-bounds plane lies below everything.
  if (cols.some(c => c.y - c.hy <= level.killY)) problems.push('kill height is not below the course');
  if (!level.finish || level.route[level.route.length - 1] !== level.finish) problems.push('no finish pad');
  // Level transition: every level but the last has a next one that builds.
  if (level.index < LEVELS.length - 1 && buildLevel(level.index + 1).route.length < 5) problems.push('next level fails to build');
  return problems;
}
