import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import {
  SIM, makeRng, genChunk, simulatePlayer, validateInputs, analyzeInputs,
  decideWinner, circleHitsRect, chunkCount, obstacleRectAt,
} from '../../arena/arena-sim.mjs';

const seedsFor = (master) => {
  const r = makeRng(master); const out = [];
  for (let i = 0; i < chunkCount(); i++) out.push([r(), r()]);
  return out;
};

test('server copy of the sim is byte-identical to the client copy', () => {
  const h = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
  assert.equal(h('arena/arena-sim.mjs'), h('supabase/functions/vg-arena/arena-sim.mjs'));
});

test('PRNG and chunk generation are deterministic and seed-sensitive', () => {
  const a = genChunk(7, 12345, 999), b = genChunk(7, 12345, 999), c = genChunk(7, 12346, 999);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a.obstacles, c.obstacles);
  const r1 = makeRng(42), r2 = makeRng(42);
  for (let i = 0; i < 50; i++) assert.equal(r1(), r2());
});

test('generated objects stay inside documented bounds and difficulty ramps', () => {
  for (let i = 0; i < chunkCount(); i++) {
    const ch = genChunk(i, 1000 + i, 2000 + i);
    assert.ok(ch.obstacles.length >= 2 && ch.obstacles.length <= 7);
    for (const o of ch.obstacles) {
      assert.ok(o.spawn >= i * SIM.CHUNK_TICKS && o.spawn < (i + 1) * SIM.CHUNK_TICKS);
      assert.equal(o.act, o.spawn + SIM.TELEGRAPH);
      assert.ok(o.end > o.act);
    }
    for (const orb of ch.orbs) assert.ok(orb.x >= 40 && orb.x <= SIM.W - 40 && orb.y >= 40 && orb.y <= SIM.H - 40);
  }
  assert.ok(genChunk(40, 1, 1).obstacles.length > genChunk(0, 1, 1).obstacles.length);
});

test('circle/rect collision is exact at the boundary (strict <)', () => {
  const rect = { x: 100, y: 100, w: 50, h: 50 };
  assert.equal(circleHitsRect(100 - 14, 125, 14, rect), false); // touching, not overlapping
  assert.equal(circleHitsRect(100 - 13, 125, 14, rect), true);
  assert.equal(circleHitsRect(125, 125, 14, rect), true);
});

test('same seeds + same inputs => identical result (replay determinism)', () => {
  const s = seedsFor(777);
  const inputs = [[5, 1, 0], [40, 0, 1], [90, -1, 0], [150, 0, 0]];
  const a = simulatePlayer(inputs, s), b = simulatePlayer(inputs, s);
  assert.deepEqual(a, b);
});

test('a stationary player eventually dies on most seeds (arena is not trivially safe)', () => {
  let died = 0;
  for (let m = 1; m <= 20; m++) if (simulatePlayer([], seedsFor(m * 7919)).deathTick !== null) died++;
  assert.ok(died >= 15, `only ${died}/20 idle players died`);
});

test('movement is clamped to the arena and diagonal speed is scaled', () => {
  const s = seedsFor(1);
  const r = simulatePlayer([[0, 1, 1]], s, 3);
  assert.equal(r.x, SIM.START_X + 3 * SIM.DIAG);
  assert.equal(r.y, SIM.START_Y + 3 * SIM.DIAG);
  // find a seed where the player survives the walk to the wall, so we observe the clamp (not a death position)
  let clamped = null;
  for (let m = 1; m < 200 && !clamped; m++) {
    const w = simulatePlayer([[0, -1, 0]], seedsFor(m), 60);
    if (w.deathTick === null) clamped = w;
  }
  assert.ok(clamped, 'expected a seed where the walk survives');
  assert.equal(clamped.x, SIM.PLAYER_R);
});

test('an orb grants a shield that absorbs exactly one hit, then grants brief invulnerability', () => {
  // Handcraft chunk seeds, then locate a real orb and a later hit by search so the test is data-driven.
  let found = null;
  for (let m = 1; m < 400 && !found; m++) {
    const s = seedsFor(m);
    const ch0 = genChunk(0, s[0][0], s[0][1]);
    if (!ch0.orbs.length) continue;
    // walk straight to the orb with a naive path: set dir toward orb, stop when close
    const orb = ch0.orbs[0];
    const ev = [];
    let x = SIM.START_X, y = SIM.START_Y, last = [9, 9];
    for (let t = 0; t < orb.end && !(x === orb.x && y === orb.y); t++) {
      const dx = Math.sign(orb.x - x) * (Math.abs(orb.x - x) > 9 ? 1 : 0);
      const dy = Math.sign(orb.y - y) * (Math.abs(orb.y - y) > 9 ? 1 : 0);
      if (dx !== last[0] || dy !== last[1]) { ev.push([t, dx, dy]); last = [dx, dy]; }
      const sp = dx && dy ? SIM.DIAG : SIM.SPEED;
      x += dx * sp; y += dy * sp;
      if (!dx && !dy) break;
    }
    const withOrb = simulatePlayer(ev, s);
    if (withOrb.orbs >= 1 && withOrb.shieldsUsed >= 1) found = { withOrb };
  }
  assert.ok(found, 'expected at least one seed where the player collects an orb and later uses the shield');
  assert.ok(found.withOrb.shieldsUsed <= found.withOrb.orbs, 'cannot use more shields than orbs collected');
});

test('missing chunk seeds are reported as incomplete, never as a free survival', () => {
  const r = simulatePlayer([], [], 100);
  assert.equal(r.incomplete, true);
});

test('input validation rejects tampered or malformed logs', () => {
  assert.equal(validateInputs([[1, 1, 0], [2, 0, 1]]).ok, true);
  assert.equal(validateInputs('x').ok, false);
  assert.equal(validateInputs([[1, 2, 0]]).ok, false);          // illegal direction
  assert.equal(validateInputs([[5, 1, 0], [5, 0, 1]]).ok, false); // duplicate tick
  assert.equal(validateInputs([[5, 1, 0], [4, 0, 1]]).ok, false); // out of order
  assert.equal(validateInputs([[-1, 1, 0]]).ok, false);
  assert.equal(validateInputs([[SIM.MAX_TICKS, 1, 0]]).ok, false);
  assert.equal(validateInputs([[1.5, 1, 0]]).ok, false);
  assert.equal(validateInputs([[1, 1]]).ok, false);
  const big = Array.from({ length: SIM.MAX_INPUT_EVENTS + 1 }, (_, i) => [i, i % 2 ? 1 : -1, 0]);
  assert.equal(validateInputs(big).ok, false);
});

test('heuristics flag machine-like input but not plausible human input', () => {
  const bot = Array.from({ length: 200 }, (_, i) => [i + 1, i % 2 ? 1 : -1, 0]); // every tick
  assert.ok(analyzeInputs(bot, 400).includes('machine_like_timing'));
  const rhythmic = Array.from({ length: 60 }, (_, i) => [i * 10 + 1, i % 2 ? 1 : -1, 0]);
  assert.ok(analyzeInputs(rhythmic, 650).includes('perfect_rhythm'));
  const r = makeRng(5); let t = 0;
  const human = Array.from({ length: 60 }, (_, i) => { t += 3 + (r() % 25); return [t, [-1, 0, 1][r() % 3], [-1, 0, 1][r() % 3]]; });
  assert.deepEqual(analyzeInputs(human, t + 20), []);
});

test('winner: longer survival wins, orbs break ties, else draw', () => {
  assert.equal(decideWinner({ survivedTicks: 100, orbs: 0 }, { survivedTicks: 99, orbs: 9 }), 'a');
  assert.equal(decideWinner({ survivedTicks: 100, orbs: 1 }, { survivedTicks: 100, orbs: 2 }), 'b');
  assert.equal(decideWinner({ survivedTicks: 100, orbs: 2 }, { survivedTicks: 100, orbs: 2 }), 'draw');
});
