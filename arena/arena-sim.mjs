// V-GAMEING LIVE ARENA — Neon Survival Duel simulation (v1)
//
// ONE source of truth, used by:
//   * the browser (arena.html) to render and predict your own run, and
//   * the vg-arena Edge Function to REPLAY your submitted inputs and decide the result.
// The server never trusts a score from the browser; it only trusts what this code computes
// from (server-issued obstacle seeds) + (your input log).
//
// Rules for this file: integer math only, no Math.random, no Date, no floats in game state.
// Keep supabase/functions/vg-arena/arena-sim.mjs byte-identical (tests/arena checks this).

export const SIM = Object.freeze({
  VERSION: 1,
  TICK_RATE: 30,          // ticks per second
  MAX_TICKS: 2700,        // 90 s hard cap
  CHUNK_TICKS: 60,        // server releases obstacle seeds in 2 s chunks
  LOOKAHEAD_TICKS: 30,    // chunk i is released 1 s before it starts
  W: 1000,
  H: 600,
  PLAYER_R: 14,
  SPEED: 9,               // units per tick, straight
  DIAG: 6,                // units per tick per axis, diagonal (~ 9 * 0.707)
  TELEGRAPH: 15,          // warning ticks before an obstacle becomes dangerous
  ORB_R: 12,
  ORB_LIFE: 90,
  SHIELD_INVULN: 30,      // ticks of invulnerability after a shield absorbs a hit
  MAX_INPUT_EVENTS: 1200,
  START_X: 500,
  START_Y: 300,
});

export function chunkCount() {
  return Math.ceil(SIM.MAX_TICKS / SIM.CHUNK_TICKS);
}

// ---- deterministic PRNG (mulberry32, uint32 output) ----
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  };
}
const ri = (rng, n) => rng() % n; // integer in [0, n)

// ---- chunk generation: pure function of (index, obstacleSeed, orbSeed) ----
// obstacle: { spawn, act, end, kind, x, y, w, h, vx, vy }  (x,y,w,h = rect at tick `act`)
// orb:      { spawn, end, x, y }
export function genChunk(index, obstacleSeed, orbSeed) {
  const S = SIM;
  const start = index * S.CHUNK_TICKS;
  const orng = makeRng(obstacleSeed);
  const count = Math.min(7, 2 + Math.floor(index / 5));
  const obstacles = [];
  for (let i = 0; i < count; i++) {
    const spawn = start + ri(orng, S.CHUNK_TICKS);
    const act = spawn + S.TELEGRAPH;
    const pick = ri(orng, 5);
    if (pick === 0) { // vertical beam
      const w = 70;
      obstacles.push({ spawn, act, end: act + 18, kind: 0, x: ri(orng, S.W - w), y: 0, w, h: S.H, vx: 0, vy: 0 });
    } else if (pick === 1) { // horizontal beam
      const h = 60;
      obstacles.push({ spawn, act, end: act + 18, kind: 1, x: 0, y: ri(orng, S.H - h), w: S.W, h, vx: 0, vy: 0 });
    } else { // moving block
      const size = 56;
      const speed = Math.min(16, 7 + ri(orng, 6) + Math.floor(index / 8));
      const side = ri(orng, 4);
      let x, y, vx = 0, vy = 0, life;
      if (side === 0) { x = -size; y = ri(orng, S.H - size); vx = speed; life = Math.ceil((S.W + size) / speed); }
      else if (side === 1) { x = S.W; y = ri(orng, S.H - size); vx = -speed; life = Math.ceil((S.W + size) / speed); }
      else if (side === 2) { x = ri(orng, S.W - size); y = -size; vy = speed; life = Math.ceil((S.H + size) / speed); }
      else { x = ri(orng, S.W - size); y = S.H; vy = -speed; life = Math.ceil((S.H + size) / speed); }
      obstacles.push({ spawn, act, end: act + life, kind: 2, x, y, w: size, h: size, vx, vy });
    }
  }
  const brng = makeRng(orbSeed);
  const orbs = [];
  if (ri(brng, 4) !== 0) {
    const spawn = start + ri(brng, S.CHUNK_TICKS - 10);
    orbs.push({ spawn, end: spawn + S.ORB_LIFE, x: 40 + ri(brng, S.W - 80), y: 40 + ri(brng, S.H - 80) });
  }
  return { index, obstacles, orbs };
}

export function obstacleRectAt(o, t) {
  const dt = t - o.act;
  return { x: o.x + o.vx * dt, y: o.y + o.vy * dt, w: o.w, h: o.h };
}

export function circleHitsRect(px, py, r, rect) {
  const cx = Math.max(rect.x, Math.min(px, rect.x + rect.w));
  const cy = Math.max(rect.y, Math.min(py, rect.y + rect.h));
  const dx = px - cx, dy = py - cy;
  return dx * dx + dy * dy < r * r;
}

// chunkSeeds: array indexed by chunk index of [obstacleSeed, orbSeed] (uint32 numbers).
// inputs: [[tick, dx, dy], ...] strictly increasing ticks; dx,dy in {-1,0,1}.
// Returns a plain object; `incomplete` is true if a needed chunk seed was missing.
export function simulatePlayer(inputs, chunkSeeds, maxTicks = SIM.MAX_TICKS) {
  const S = SIM;
  const cache = [];
  const chunkAt = (i) => {
    if (cache[i]) return cache[i];
    const seeds = chunkSeeds[i];
    if (!seeds) return null;
    cache[i] = genChunk(i, seeds[0] >>> 0, seeds[1] >>> 0);
    return cache[i];
  };
  let x = S.START_X, y = S.START_Y, dx = 0, dy = 0;
  let shield = 0, invulnUntil = -1, orbs = 0, shieldsUsed = 0;
  const taken = new Set();
  let ei = 0;
  for (let t = 0; t < maxTicks; t++) {
    while (ei < inputs.length && inputs[ei][0] === t) { dx = inputs[ei][1]; dy = inputs[ei][2]; ei++; }
    // move
    if (dx !== 0 || dy !== 0) {
      const sx = dx !== 0 && dy !== 0 ? S.DIAG : S.SPEED;
      x = Math.max(S.PLAYER_R, Math.min(S.W - S.PLAYER_R, x + dx * sx));
      y = Math.max(S.PLAYER_R, Math.min(S.H - S.PLAYER_R, y + dy * sx));
    }
    const ci = Math.floor(t / S.CHUNK_TICKS);
    const first = Math.max(0, ci - 3);
    for (let c = first; c <= ci; c++) {
      const ch = chunkAt(c);
      if (!ch) { if (c === ci) return { incomplete: true, deathTick: null, survivedTicks: t, orbs, shieldsUsed, x, y }; continue; }
      // orbs
      for (let k = 0; k < ch.orbs.length; k++) {
        const o = ch.orbs[k];
        const key = c * 8 + k;
        if (t >= o.spawn && t < o.end && !taken.has(key)) {
          const ddx = x - o.x, ddy = y - o.y, rr = S.PLAYER_R + S.ORB_R;
          if (ddx * ddx + ddy * ddy <= rr * rr) { taken.add(key); orbs++; shield = 1; }
        }
      }
      // obstacles
      for (let k = 0; k < ch.obstacles.length; k++) {
        const ob = ch.obstacles[k];
        if (t < ob.act || t >= ob.end) continue;
        if (circleHitsRect(x, y, S.PLAYER_R, obstacleRectAt(ob, t))) {
          if (t < invulnUntil) continue;
          if (shield) { shield = 0; invulnUntil = t + S.SHIELD_INVULN; shieldsUsed++; continue; }
          return { incomplete: false, deathTick: t, survivedTicks: t, orbs, shieldsUsed, x, y };
        }
      }
    }
  }
  return { incomplete: false, deathTick: null, survivedTicks: maxTicks, orbs, shieldsUsed, x, y };
}

// ---- input log validation (structure only; throws nothing) ----
export function validateInputs(events, maxTicks = SIM.MAX_TICKS) {
  if (!Array.isArray(events)) return { ok: false, reason: 'inputs must be an array' };
  if (events.length > SIM.MAX_INPUT_EVENTS) return { ok: false, reason: 'too many input events' };
  let prev = -1;
  for (let i = 0; i < events.length; i++) {
    const e = events[i];
    if (!Array.isArray(e) || e.length !== 3) return { ok: false, reason: 'bad event shape' };
    const [t, dx, dy] = e;
    if (!Number.isInteger(t) || t < 0 || t >= maxTicks) return { ok: false, reason: 'tick out of range' };
    if (t <= prev) return { ok: false, reason: 'ticks must strictly increase' };
    if (![-1, 0, 1].includes(dx) || ![-1, 0, 1].includes(dy)) return { ok: false, reason: 'bad direction' };
    prev = t;
  }
  return { ok: true };
}

// ---- soft anti-cheat heuristics: return flags, never throw. Flags void rewards (not the match). ----
export function analyzeInputs(events, survivedTicks) {
  const flags = [];
  const n = events.length;
  const seconds = Math.max(1, survivedTicks / SIM.TICK_RATE);
  if (n / seconds > 20) flags.push('input_rate_too_high');
  if (n >= 30) {
    const gaps = [];
    for (let i = 1; i < n; i++) gaps.push(events[i][0] - events[i - 1][0]);
    const oneTick = gaps.filter((g) => g === 1).length / gaps.length;
    if (oneTick > 0.6) flags.push('machine_like_timing');
    const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    const variance = gaps.reduce((a, b) => a + (b - mean) * (b - mean), 0) / gaps.length;
    if (n >= 40 && variance < 0.05) flags.push('perfect_rhythm');
  }
  return flags;
}

// Winner logic shared by client display and tests; the database re-derives it independently.
// a, b: results from simulatePlayer. Returns 'a' | 'b' | 'draw'.
export function decideWinner(a, b) {
  if (a.survivedTicks !== b.survivedTicks) return a.survivedTicks > b.survivedTicks ? 'a' : 'b';
  if (a.orbs !== b.orbs) return a.orbs > b.orbs ? 'a' : 'b';
  return 'draw';
}
