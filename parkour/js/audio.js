// All sound is synthesised with WebAudio: effects, wind ambience and a slow music pad.
export function makeAudio(settings) {
  let ctx = null, sfx, music, amb, noise, timer = 0, root = 220;
  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    sfx = ctx.createGain(); music = ctx.createGain(); amb = ctx.createGain();
    sfx.connect(ctx.destination); music.connect(ctx.destination); amb.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const wind = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    wind.buffer = noise; wind.loop = true; f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.6; g.gain.value = 0.12;
    lfo.frequency.value = 0.09; lg.gain.value = 180; lfo.connect(lg).connect(f.frequency);
    wind.connect(f).connect(g).connect(amb); wind.start(); lfo.start();
    apply();
    timer = setInterval(chord, 3200); chord();
  }
  function apply() {
    if (!ctx) return;
    sfx.gain.value = settings.sfx; music.gain.value = settings.music * 0.5; amb.gain.value = settings.ambience;
  }
  let step = 0;
  function chord() {
    if (!ctx || ctx.state !== 'running' || settings.music <= 0) return;
    const prog = [[0, 7, 12, 16], [-3, 4, 9, 12], [-7, 0, 5, 9], [-5, 2, 7, 11]][step++ % 4];
    for (const n of prog) tone(root * 2 ** (n / 12) / 2, 3.6, 'sine', 0.055, music, 1.1);
  }
  function tone(freq, dur, type, vol, out = sfx, attack = 0.005, slide = 0) {
    if (!ctx) return;
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.05);
  }
  function thud(freq, dur, vol) {
    if (!ctx) return;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime;
    s.buffer = noise; f.type = 'lowpass'; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(sfx); s.start(t, Math.random()); s.stop(t + dur);
  }
  return {
    init, apply,
    setKey(level) { root = [220, 196, 207, 247, 185, 233, 165, 147, 175, 262][level] || 220; },
    footstep() { thud(900, 0.08, 0.16); },
    jump() { tone(260, 0.16, 'triangle', 0.18, sfx, 0.005, 240); },
    land(p) { thud(500, 0.2, 0.2 + p * 0.5); },
    collect() { tone(880, 0.25, 'sine', 0.2); setTimeout(() => tone(1320, 0.4, 'sine', 0.18), 70); },
    checkpoint() { [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.5, 'triangle', 0.16), i * 90)); },
    hit() { thud(300, 0.4, 0.7); tone(140, 0.35, 'sawtooth', 0.14, sfx, 0.005, -90); },
    fall() { tone(420, 0.6, 'sine', 0.14, sfx, 0.01, -340); },
    win() { [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => tone(f, 0.9, 'triangle', 0.18), i * 130)); },
    click() { tone(600, 0.06, 'square', 0.05); }
  };
}
