// node parkour/tests/run-checks.mjs
import { LEVELS, buildLevel } from '../js/levels.js';
import { staticChecks, playLevel } from '../js/checks.js';
let bad = 0;
for (let i = 0; i < LEVELS.length; i++) {
  const t = Date.now(), level = buildLevel(i), problems = staticChecks(level), run = playLevel(level);
  if (problems.length || !run.ok) bad++;
  console.log(i + 1, level.name.padEnd(16), 'platforms', level.route.length, 'checkpoints', level.checkpoints.length - 1,
    run.ok ? `bot finished in ${run.time.toFixed(1)} s` : `BOT STUCK at hop ${run.hop}/${run.of} (${run.from.style || run.from.role || ''} -> ${run.to.style || run.to.role || ''})`,
    problems.join('; '), `[${Date.now() - t} ms]`);
}
process.exit(bad ? 1 : 0);
