// Third- and first-person camera with smooth switching and collision against solids.
import * as THREE from 'three';
import { rayBoxes, P } from './physics.js';

export function makeCameraRig(camera) {
  const rig = { yaw: 0, pitch: -0.25, first: false, blend: 0, dist: 5.4, sensitivity: 1, fov: 68 };
  const focus = new THREE.Vector3(), pos = new THREE.Vector3(), eye = new THREE.Vector3(), third = new THREE.Vector3(), dir = new THREE.Vector3();
  let smoothY = null;
  rig.look = (dx, dy) => {
    rig.yaw -= dx * 0.0024 * rig.sensitivity;
    rig.pitch = Math.max(-1.35, Math.min(1.25, rig.pitch - dy * 0.0021 * rig.sensitivity));
  };
  rig.snap = (x, y, z, yaw) => { rig.yaw = yaw; rig.pitch = -0.25; rig.dist = 5.4; smoothY = y; };
  rig.update = (x, y, z, speed, colliders, dt) => {
    smoothY = smoothY === null || Math.abs(y - smoothY) > 6 ? y : smoothY + (y - smoothY) * Math.min(1, dt * 16);
    rig.blend += ((rig.first ? 1 : 0) - rig.blend) * Math.min(1, dt * 9);
    if (Math.abs(rig.blend - (rig.first ? 1 : 0)) < 0.004) rig.blend = rig.first ? 1 : 0;
    const cp = Math.cos(rig.pitch);
    dir.set(-Math.sin(rig.yaw) * cp, Math.sin(rig.pitch), -Math.cos(rig.yaw) * cp);
    eye.set(x, y + P.height - 0.16, z);
    focus.set(x, smoothY + 2.35, z); // above the head, so the crosshair stays clear of the runner
    const solid = colliders.filter(c => c.kind !== 'sweeper' && Math.abs(c.x - x) < 16 && Math.abs(c.z - z) < 16);
    const clear = rayBoxes(focus.x, focus.y, focus.z, -dir.x, -dir.y, -dir.z, 5.4, solid, 0.28);
    // Pull in at once when blocked, ease back out afterwards.
    rig.dist = clear < rig.dist ? clear : rig.dist + (clear - rig.dist) * Math.min(1, dt * 4);
    third.copy(focus).addScaledVector(dir, -Math.max(0.35, rig.dist));
    pos.copy(third).lerp(eye, rig.blend);
    camera.position.copy(pos);
    camera.lookAt(pos.x + dir.x, pos.y + dir.y, pos.z + dir.z);
    const fov = rig.fov + rig.blend * 10 + Math.max(0, speed - 4.4) * 1.6;
    if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 6); camera.updateProjectionMatrix(); }
    // Hide the body when the lens is inside or very close to it.
    return rig.blend < 0.6 && rig.dist > 0.9;
  };
  return rig;
}
