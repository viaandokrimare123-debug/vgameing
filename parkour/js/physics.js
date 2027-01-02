// Fixed-timestep capsule physics against yaw-rotated boxes. No rendering code here,
// so the same file runs in the game and in the automated level checks.
export const DT = 1 / 120;
export const P = {
  radius: 0.35, height: 1.8,
  walk: 4.4, sprint: 7.4,
  accel: 42, decel: 52, airAccel: 17,
  jumpSpeed: 9.2, gravity: 24, cutGravity: 2.4, maxFall: 30,
  coyote: 0.12, buffer: 0.13
};

// ---- colliders ------------------------------------------------------------
export function makeCollider(o) {
  const c = { yaw: 0, kind: 'platform', move: null, spin: 0, phase: 0, dx: 0, dy: 0, dz: 0, ...o };
  c.bx = c.x; c.by = c.y; c.bz = c.z; c.yaw0 = c.yaw;
  return c;
}
// Where a collider is at time t. Movers ease in and out and pause briefly at each end.
export function moverOffset(m, t) {
  const s = Math.sin((t / m.period + m.phase) * Math.PI * 2);
  return Math.max(-1, Math.min(1, s * 1.25));
}
export function placeColliders(colliders, t, prevT = t) {
  for (const c of colliders) {
    if (c.move) {
      const k = moverOffset(c.move, t), k0 = moverOffset(c.move, prevT), a = c.move.axis;
      c.x = c.bx + a[0] * k; c.y = c.by + a[1] * k; c.z = c.bz + a[2] * k;
      c.dx = a[0] * (k - k0); c.dy = a[1] * (k - k0); c.dz = a[2] * (k - k0);
    }
    if (c.spin) c.yaw = c.yaw0 + c.spin * t;
  }
}
export function toLocal(c, x, z) {
  const dx = x - c.x, dz = z - c.z, co = Math.cos(c.yaw), si = Math.sin(c.yaw);
  return [dx * co - dz * si, dx * si + dz * co];
}
export function toWorldDir(c, lx, lz) {
  const co = Math.cos(c.yaw), si = Math.sin(c.yaw);
  return [lx * co + lz * si, -lx * si + lz * co];
}
// Contact between the upright capsule standing at (x, feetY, z) and a box.
export function capsuleContact(x, y, z, c) {
  const r = P.radius;
  const [lx, lz] = toLocal(c, x, z);
  if (Math.abs(lx) > c.hx + r || Math.abs(lz) > c.hz + r) return null;
  const low = y + r, high = y + P.height - r, bot = c.y - c.hy, top = c.y + c.hy;
  const cx = Math.max(-c.hx, Math.min(c.hx, lx)), cz = Math.max(-c.hz, Math.min(c.hz, lz));
  let py, sy; // closest heights on the box and on the capsule spine
  if (high < bot) { sy = high; py = bot; }
  else if (low > top) { sy = low; py = top; }
  else { sy = py = Math.max(low, bot); }
  const ex = lx - cx, ey = sy - py, ez = lz - cz;
  const d = Math.hypot(ex, ey, ez);
  if (d >= r) return null;
  if (d > 1e-6) {
    const [nx, nz] = toWorldDir(c, ex / d, ez / d);
    return { nx, ny: ey / d, nz, depth: r - d };
  }
  // Spine is inside the box: leave through the nearest face.
  const faces = [
    { depth: top - low + r, n: [0, 1, 0] }, { depth: high - bot + r, n: [0, -1, 0] },
    { depth: c.hx - lx + r, n: [1, 0, 0] }, { depth: c.hx + lx + r, n: [-1, 0, 0] },
    { depth: c.hz - lz + r, n: [0, 0, 1] }, { depth: c.hz + lz + r, n: [0, 0, -1] }
  ];
  let f = faces[0];
  for (const g of faces) if (g.depth < f.depth) f = g;
  const [nx, nz] = toWorldDir(c, f.n[0], f.n[2]);
  return { nx, ny: f.n[1], nz, depth: f.depth };
}

// ---- player ---------------------------------------------------------------
export function makePlayer(x, y, z) {
  return { x, y, z, vx: 0, vy: 0, vz: 0, grounded: false, ground: null, coyote: 0, buffer: 0,
    jumping: false, knock: 0, airTime: 0, facing: 0 };
}
function approach(vx, vz, tx, tz, step) {
  const dx = tx - vx, dz = tz - vz, d = Math.hypot(dx, dz);
  return d <= step ? [tx, tz] : [vx + dx / d * step, vz + dz / d * step];
}
function resolve(s, colliders, events) {
  let ground = null;
  for (let pass = 0; pass < 4; pass++) {
    let hit = false;
    for (const c of colliders) {
      const k = capsuleContact(s.x, s.y, s.z, c);
      if (!k) continue;
      hit = true;
      if (c.kind === 'sweeper') { knock(s, c, k, events); continue; }
      if (k.ny > 0.64) {
        // Walkable: lift straight up so the player never creeps off an edge.
        s.y += k.depth / k.ny;
        if (s.vy <= 0.01) { ground = c; s.vy = 0; }
      } else {
        s.x += k.nx * k.depth; s.y += k.ny * k.depth; s.z += k.nz * k.depth;
        const into = s.vx * k.nx + s.vy * k.ny + s.vz * k.nz;
        if (into < 0) { s.vx -= into * k.nx; s.vy -= into * k.ny; s.vz -= into * k.nz; }
        if (k.ny < -0.5) s.jumping = false;
      }
    }
    if (!hit) break;
  }
  return ground;
}
// A spinning bar throws the player using its real velocity at the contact point.
function knock(s, c, k, events) {
  s.x += k.nx * (k.depth + 0.02); s.z += k.nz * (k.depth + 0.02);
  s.y += Math.max(0, k.ny) * k.depth;
  if (s.knock > 0.15) return;
  const rx = s.x - c.x, rz = s.z - c.z;
  const bvx = c.spin * rz, bvz = -c.spin * rx;
  s.vx = bvx * 1.15 + k.nx * 4.5; s.vz = bvz * 1.15 + k.nz * 4.5; s.vy = 5.5;
  s.knock = 0.4; s.jumping = false; s.coyote = 0; s.grounded = false; s.ground = null;
  events.push({ type: 'hit' });
}
// input: {mx, mz, sprint, jumpPressed, jumpHeld}  (mx/mz are world-space, length <= 1)
export function step(s, input, colliders, dt = DT) {
  const events = [];
  const wasGrounded = s.grounded, prevVy = s.vy;
  const g0 = s.ground;
  if (g0) { s.x += g0.dx; s.y += g0.dy; s.z += g0.dz; } // ride moving platforms

  const len = Math.hypot(input.mx, input.mz);
  const max = input.sprint ? P.sprint : P.walk;
  const k = len > 1 ? 1 / len : 1;
  const tx = input.mx * k * max, tz = input.mz * k * max;
  s.knock = Math.max(0, s.knock - dt);
  if (s.knock === 0) {
    if (s.grounded) [s.vx, s.vz] = approach(s.vx, s.vz, tx, tz, (len > 0.01 ? P.accel : P.decel) * dt);
    else if (len > 0.01) {
      // Air control steers, but never throws away momentum you already have.
      const speed = Math.hypot(s.vx, s.vz);
      let ax = tx, az = tz;
      const want = Math.hypot(tx, tz);
      if (speed > want && s.vx * tx + s.vz * tz > 0) { ax = tx / want * speed; az = tz / want * speed; }
      [s.vx, s.vz] = approach(s.vx, s.vz, ax, az, P.airAccel * dt);
    } else { s.vx *= 1 - 0.6 * dt; s.vz *= 1 - 0.6 * dt; }
    if (len > 0.01) s.facing = Math.atan2(-input.mx, -input.mz);
  }

  s.buffer = input.jumpPressed ? P.buffer : Math.max(0, s.buffer - dt);
  s.coyote = s.grounded ? P.coyote : Math.max(0, s.coyote - dt);
  let jumped = false;
  if (s.buffer > 0 && s.coyote > 0 && s.knock === 0) {
    s.vy = P.jumpSpeed; s.jumping = true; jumped = true;
    if (g0 && g0.move) { s.vx += g0.dx / dt; s.vz += g0.dz / dt; }
    s.grounded = false; s.ground = null; s.coyote = 0; s.buffer = 0; // one jump per take-off
    events.push({ type: 'jump' });
  }
  const g = P.gravity * (s.jumping && s.vy > 0 && !input.jumpHeld ? P.cutGravity : 1);
  s.vy = Math.max(-P.maxFall, s.vy - g * dt);
  s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;

  let ground = resolve(s, colliders, events);
  // Stay glued to a platform that is moving down.
  if (!ground && wasGrounded && !jumped && s.knock === 0 && g0 && g0.dy < 0) {
    const y = s.y;
    s.y -= 0.08;
    ground = resolve(s, colliders, events);
    if (!ground) s.y = y;
  }
  s.grounded = !!ground && !jumped;
  s.ground = s.grounded ? ground : null;
  if (s.grounded) { s.jumping = false; if (!wasGrounded) events.push({ type: 'land', impact: Math.max(0, -prevVy) }); s.airTime = 0; }
  else s.airTime += dt;
  return events;
}

// Distance along a ray to the first box (used to keep the camera out of geometry).
export function rayBoxes(ox, oy, oz, dx, dy, dz, maxD, colliders, pad = 0.2) {
  let best = maxD;
  for (const c of colliders) {
    const [lx, lz] = toLocal(c, ox, oz);
    const co = Math.cos(c.yaw), si = Math.sin(c.yaw);
    const ldx = dx * co - dz * si, ldz = dx * si + dz * co;
    const o = [lx, oy - c.y, lz], d = [ldx, dy, ldz], h = [c.hx + pad, c.hy + pad, c.hz + pad];
    let t0 = 0, t1 = best;
    for (let i = 0; i < 3 && t0 <= t1; i++) {
      if (Math.abs(d[i]) < 1e-9) { if (Math.abs(o[i]) > h[i]) t0 = Infinity; continue; }
      let a = (-h[i] - o[i]) / d[i], b = (h[i] - o[i]) / d[i];
      if (a > b) [a, b] = [b, a];
      t0 = Math.max(t0, a); t1 = Math.min(t1, b);
    }
    if (t0 <= t1 && t0 < best && t0 > 0) best = t0;
  }
  return best;
}
