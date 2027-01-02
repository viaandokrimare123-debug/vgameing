// Jointed runner with procedural idle, walk, run, jump, fall and landing animation.
import * as THREE from 'three';

export function makeCharacter() {
  const std = (color, roughness = 0.7, metalness = 0.05) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const skin = std(0xd9a57e, 0.6), hoodie = std(0xe8542f, 0.8), trim = std(0x1d2230, 0.7), pants = std(0x2b3550, 0.85),
    shoe = std(0xf2f2f2, 0.45), sole = std(0x222222, 0.9), hair = std(0x2a1a12, 0.9), pack = std(0x2f7f76, 0.6);
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const mesh = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
  const capsule = (r, len) => new THREE.CapsuleGeometry(r, len, 6, 14);
  const joint = (parent, x, y, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

  const hips = joint(body, 0, 0.94);
  mesh(hips, capsule(0.15, 0.09), pants).rotation.z = Math.PI / 2;
  mesh(hips, new THREE.TorusGeometry(0.17, 0.028, 8, 20), trim, 0, 0.07).rotation.x = Math.PI / 2;
  const spine = joint(hips, 0, 0.06);
  const chest = mesh(spine, capsule(0.19, 0.24), hoodie, 0, 0.27); chest.scale.set(1.12, 1, 0.82);
  mesh(spine, new THREE.TorusGeometry(0.11, 0.045, 8, 18), hoodie, 0, 0.53, 0.03).rotation.x = Math.PI / 2.3;
  mesh(spine, new THREE.BoxGeometry(0.28, 0.34, 0.14), pack, 0, 0.3, 0.2);
  mesh(spine, new THREE.BoxGeometry(0.22, 0.09, 0.02), trim, 0, 0.16, -0.165);
  const neck = joint(spine, 0, 0.56);
  mesh(neck, new THREE.CylinderGeometry(0.06, 0.07, 0.09, 12), skin, 0, 0.03);
  const head = joint(neck, 0, 0.17);
  mesh(head, new THREE.SphereGeometry(0.135, 24, 18), skin).scale.set(0.95, 1.08, 0.98);
  mesh(head, new THREE.SphereGeometry(0.148, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), hair, 0, 0.018, 0.012).rotation.x = 0.35;
  for (const s of [-1, 1]) { mesh(head, new THREE.SphereGeometry(0.017, 8, 8), sole, s * 0.045, 0.01, -0.125); mesh(head, new THREE.SphereGeometry(0.028, 8, 8), skin, s * 0.13, 0, 0); }

  const limbs = [-1, 1].map(s => {
    const shoulder = joint(spine, s * 0.27, 0.45);
    mesh(shoulder, capsule(0.065, 0.2), hoodie, 0, -0.14);
    const elbow = joint(shoulder, 0, -0.29);
    mesh(elbow, capsule(0.052, 0.2), hoodie, 0, -0.11);
    mesh(elbow, new THREE.TorusGeometry(0.055, 0.016, 6, 14), trim, 0, -0.22).rotation.x = Math.PI / 2;
    mesh(elbow, new THREE.SphereGeometry(0.055, 12, 10), skin, 0, -0.29);
    const hip = joint(hips, s * 0.11, -0.04);
    mesh(hip, capsule(0.085, 0.27), pants, 0, -0.2);
    const knee = joint(hip, 0, -0.42);
    mesh(knee, capsule(0.068, 0.28), pants, 0, -0.19);
    const ankle = joint(knee, 0, -0.4);
    mesh(ankle, new THREE.BoxGeometry(0.14, 0.09, 0.27), shoe, 0, -0.01, -0.05);
    mesh(ankle, new THREE.BoxGeometry(0.15, 0.035, 0.29), sole, 0, -0.06, -0.05);
    return { s, shoulder, elbow, hip, knee, ankle };
  });

  let phase = 0, landT = 0, landPower = 0, yaw = 0, time = 0, state = 'idle';
  const cur = {};
  const ease = (key, target, dt, rate = 14) => (cur[key] = (cur[key] ?? target) + (target - (cur[key] ?? target)) * Math.min(1, dt * rate));

  return {
    root,
    get state() { return state; },
    land(impact) { landT = 0.28; landPower = Math.min(1, impact / 16); },
    reset(facing) { yaw = facing; landT = 0; phase = 0; },
    // s is the physics state; the gait advances with distance covered, so feet match speed.
    update(s, dt) {
      time += dt;
      const speed = Math.hypot(s.vx, s.vz);
      landT = Math.max(0, landT - dt);
      let d = s.facing - yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      yaw += d * Math.min(1, dt * 14);
      root.rotation.y = yaw;
      const air = !s.grounded && s.airTime > 0.06;
      state = air ? (s.vy > 0.5 ? 'jump' : 'fall') : landT > 0 && speed < 2 ? 'land' : speed > 5.4 ? 'run' : speed > 0.35 ? 'walk' : 'idle';
      const moving = !air && speed > 0.35, run = Math.min(1, Math.max(0, (speed - 4) / 3.4));
      if (moving) phase += speed * dt * (Math.PI * 2) / (1.5 + run * 0.9); // one cycle per stride pair
      const amp = moving ? Math.min(1, speed / 4) : 0;
      const crouch = landT > 0 ? Math.sin((1 - landT / 0.28) * Math.PI) * (0.35 + landPower * 0.65) : 0;

      for (const l of limbs) {
        const a = phase + (l.s > 0 ? Math.PI : 0), sw = Math.sin(a);
        let hip = sw * (0.55 + run * 0.35) * amp, knee = -Math.max(0, Math.cos(a)) * (0.8 + run * 0.9) * amp - 0.04;
        let sh = -sw * (0.5 + run * 0.6) * amp, el = 0.15 + amp * (0.3 + run * 1.1), out = l.s * (0.07 + Math.sin(time * 1.7) * 0.015);
        if (state === 'jump') { hip = l.s > 0 ? 1.05 : 0.2; knee = l.s > 0 ? -1.5 : -0.55; sh = l.s > 0 ? -0.5 : 2.1; el = 0.7; out = l.s * 0.25; }
        if (state === 'fall') { hip = 0.35 + l.s * 0.22 + Math.sin(time * 7) * 0.05 * l.s; knee = -0.6; sh = 0.4; el = 0.4; out = l.s * (1.15 + Math.sin(time * 9 + l.s) * 0.12); }
        hip += crouch * 0.9; knee -= crouch * 1.5; sh += crouch * 0.5;
        l.hip.rotation.x = ease('hip' + l.s, hip, dt, 20);
        l.knee.rotation.x = ease('knee' + l.s, knee, dt, 20);
        l.ankle.rotation.x = ease('ankle' + l.s, -(hip + knee) * 0.6, dt, 20);
        l.shoulder.rotation.x = ease('sh' + l.s, sh, dt);
        l.shoulder.rotation.z = ease('shz' + l.s, out, dt);
        l.elbow.rotation.x = ease('el' + l.s, el, dt);
      }
      const bob = moving ? Math.abs(Math.cos(phase)) * (0.03 + run * 0.05) : Math.sin(time * 1.9) * 0.006;
      hips.position.y = 0.94 + bob - crouch * 0.27;
      spine.rotation.x = ease('lean', -(run * 0.24 + amp * 0.06) - crouch * 0.4 - (state === 'jump' ? 0.12 : 0), dt);
      spine.rotation.y = moving ? Math.sin(phase) * 0.12 * amp : 0;
      head.rotation.x = -spine.rotation.x * 0.55;
      head.rotation.y = state === 'idle' ? Math.sin(time * 0.45) * 0.4 : 0;
      chest.scale.z = 0.82 + (state === 'idle' ? Math.sin(time * 1.9) * 0.018 : 0);
    }
  };
}
