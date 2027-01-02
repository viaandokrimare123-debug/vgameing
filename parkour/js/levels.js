// Ten courses, built from a short script of pieces. The route only ever heads
// "forward" (never turns back), so platforms cannot stack on top of each other.
import { makeCollider } from './physics.js';

// piece codes: j jump, n narrow beam, w wide deck, c checkpoint, x side-slider,
// f ferry, l lift, s sweeper deck, h hurdle deck, p pillar deck, u stair run
export const LEVELS = [
  { name: 'Sky Garden',      theme: 'garden',  script: 'j j w j j c j n j u c j x j j w j c j j u j' },
  { name: 'Red Canyon',      theme: 'canyon',  script: 'j j h j c j n j j x j c u j s j c n j l j j' },
  { name: 'Old Harbor',      theme: 'harbor',  script: 'j n j f j c j x j h c j n n j c f j p j u j' },
  { name: 'Frost Peaks',     theme: 'snow',    script: 'j j x j c n j s j c l j j h c j x x j n u j' },
  { name: 'Rooftop Dusk',    theme: 'city',    script: 'j h j l j c n j f j c p j x j c s j n j u j j' },
  { name: 'Jungle Temple',   theme: 'jungle',  script: 'j u p j c x j n n c s j f j c h j l j x j u' },
  { name: 'Iron Foundry',    theme: 'factory', script: 'j x n j c s j s c f j l j c n h j x x j c j u j' },
  { name: 'Ember Caldera',   theme: 'volcano', script: 'j n x j c f n s c l j x c p j n n j c s j u j' },
  { name: 'Neon Skyline',    theme: 'neon',    script: 'x j n f c s j x x c l n j c f s j c n x n j u j' },
  { name: 'Summit Citadel',  theme: 'citadel', script: 'j n x s c f j n l c x x s j c h n f c p n x c s j u j j' }
];

export function buildLevel(index) {
  const def = LEVELS[index], d = index / 9;
  let seed = 1009 + index * 7919;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const between = (a, b) => a + (b - a) * rnd();

  const colliders = [], route = [], checkpoints = [], crystals = [], sweepers = [];
  const size = 4.3 - d * 1.9;               // platform width and length
  const gap = 1.5 + d * 2.0;                // edge to edge
  const rise = 0.35 + d * 0.55;
  let heading = 0, ex = 0, ez = 0, top = 0; // front edge of the last platform

  const fwd = h => [-Math.sin(h), -Math.cos(h)];
  const right = h => [Math.cos(h), -Math.sin(h)];
  function box(cx, cz, topY, w, len, o = {}) {
    const hy = o.hy ?? 0.4;
    const c = makeCollider({ x: cx, y: topY - hy, z: cz, hx: w / 2, hy, hz: len / 2, yaw: heading, id: colliders.length, ...o });
    colliders.push(c);
    return c;
  }
  // Put the next walkable platform `g` metres beyond the last edge.
  function add(w, len, g, dy, o = {}) {
    const f = fwd(heading);
    const cx = ex + f[0] * (g + len / 2), cz = ez + f[1] * (g + len / 2);
    top += dy;
    const c = box(cx, cz, top, w, len, o);
    route.push(c);
    ex = cx + f[0] * len / 2; ez = cz + f[1] * len / 2;
    return c;
  }
  function turn(max) {
    heading += between(-max, max);
    heading = Math.max(-0.75, Math.min(0.75, heading * 0.92));
  }
  const crystalOn = (c, lift = 1.0) => crystals.push({ x: c.x, y: c.y + c.hy + lift, z: c.z });
  function hopHeight() {
    const r = between(-0.45, 1) * rise;
    return top + r < -0.5 ? Math.abs(r) : r;
  }

  const start = add(8, 8, -4, 0, { role: 'start' }); // centred on the origin
  checkpoints.push({ c: start, x: start.x, y: top, z: start.z, yaw: 0 });

  const pieces = def.script.split(' ');
  pieces.forEach((code, i) => {
    turn(code === 'x' || code === 'f' || code === 'l' ? 0.12 : 0.34);
    const g = gap * between(0.85, 1.08);
    let c;
    switch (code) {
      case 'j': c = add(size * between(0.9, 1.15), size, g, hopHeight()); if (i % 3 === 0) crystalOn(c); break;
      case 'n': c = add(1.35 - d * 0.5, 6.5, g * 0.8, hopHeight() * 0.4, { style: 'beam' }); crystalOn(c); break;
      case 'w': c = add(7.5, 7, g, hopHeight()); crystalOn(c); break;
      case 'c': {
        c = add(6, 6, g * 0.85, 0.3, { role: 'checkpoint' });
        checkpoints.push({ c, x: c.x, y: top, z: c.z, yaw: heading });
        break;
      }
      case 'x': { // slides across the route; line up when it passes the middle
        const amp = 2.6 + d * 1.4, r = right(heading);
        c = add(size + 0.5, size + 0.3, g * 0.75, hopHeight() * 0.3,
          { style: 'mover', move: { axis: [r[0] * amp, 0, r[1] * amp], period: 7 - d * 2, phase: rnd() } });
        crystalOn(c);
        break;
      }
      case 'f': { // ferry: board at the near end, jump off at the far end
        const travel = 7 + d * 3, f = fwd(heading), len = size + 0.6;
        c = add(size + 0.6, len, 1.3, 0,
          { style: 'mover', move: { axis: [f[0] * travel / 2, 0, f[1] * travel / 2], period: 9 - d * 2, phase: rnd() } });
        c.bx += f[0] * travel / 2; c.bz += f[1] * travel / 2; c.x = c.bx; c.z = c.bz;
        ex += f[0] * travel; ez += f[1] * travel;
        const n = add(size + 0.4, size + 0.4, 1.3, 0);
        crystals.push({ x: c.bx, y: top + 1.2, z: c.bz });
        c = n;
        break;
      }
      case 'l': { // lift: ride it up
        const h = 3.4 + d * 1.6, base = top;
        top = base + h / 2;
        c = add(size + 0.6, size + 0.6, 1.2, 0,
          { style: 'mover', move: { axis: [0, h / 2, 0], period: 8 - d * 1.5, phase: rnd() } });
        top = base + h;
        const n = add(size + 0.6, size + 0.6, 1.3, 0);
        crystalOn(n);
        c = n;
        break;
      }
      case 's': { // deck with a sweeping bar to jump over
        c = add(9, 9, g * 0.85, hopHeight() * 0.5, { style: 'deck' });
        const spin = (1.0 + d * 0.9) * (rnd() < 0.5 ? -1 : 1);
        const bar = box(c.x, c.z, top + 0.72, 8.2, 0.42, { hy: 0.18, kind: 'sweeper', spin, style: 'sweeper' });
        bar.yaw0 = bar.yaw = rnd() * 6.28;
        sweepers.push(bar);
        box(c.x, c.z, top + 0.74, 0.7, 0.7, { hy: 0.37, kind: 'wall', style: 'hub' });
        crystals.push({ x: c.x, y: top + 2.1, z: c.z });
        break;
      }
      case 'h': { // hurdles across the deck
        c = add(5.5, 10, g, hopHeight() * 0.5, { style: 'deck' });
        const f = fwd(heading);
        for (const o of [-1.6, 2.2]) box(c.x + f[0] * o, c.z + f[1] * o, top + 0.8, 5.5, 0.45, { hy: 0.4, kind: 'wall', style: 'hurdle' });
        crystals.push({ x: c.x + f[0] * 0.3, y: top + 1.0, z: c.z + f[1] * 0.3 });
        break;
      }
      case 'p': { // pillars to weave between
        c = add(7, 10, g, hopHeight() * 0.5, { style: 'deck' });
        const f = fwd(heading), r = right(heading);
        for (const [a, s] of [[-2.4, -1.5], [0, 1.6], [2.4, -1.2]])
          box(c.x + f[0] * a + r[0] * s, c.z + f[1] * a + r[1] * s, top + 2.4, 1.1, 1.1, { hy: 1.2, kind: 'wall', style: 'pillar' });
        crystals.push({ x: c.x + f[0] * 2.4 + r[0] * 2.0, y: top + 1.0, z: c.z + f[1] * 2.4 + r[1] * 2.0 });
        break;
      }
      case 'u': { // stair run
        for (let k = 0; k < 4; k++) c = add(size * 0.95, size * 0.7, k ? 0.9 + d * 0.9 : g * 0.8, 0.75 + d * 0.2);
        crystalOn(c);
        break;
      }
    }
  });
  const finish = add(9, 9, gap * 0.9, 0.4, { role: 'finish' });
  const minY = Math.min(...colliders.map(c => c.y - c.hy - (c.move ? Math.abs(c.move.axis[1]) : 0)));
  return { index, ...def, colliders, route, checkpoints, crystals, sweepers, finish,
    killY: minY - 9, spawn: { x: 0, y: start.y + start.hy + 0.01, z: 0, yaw: 0 } };
}
