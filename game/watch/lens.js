// Watch me play, part three: the lens. Most of the time it is the player's own camera, turned gently.
// Now and then it stands in the snow and lets the team go by.

import { clamp, mix } from '../../art-direction/js/kit.js';
import { h } from '../js/land.js';
import { cloudSurfaceAt } from '../js/wind.js';

const smooth01 = u => { const v = clamp(u, 0, 1); return v * v * (3 - 2 * v); };

export function createLens(host, hands) {
  const { player, camState, world } = host;
  const aim = { yaw: 0, pitch: 0, zoom: 1, slow: 1 };
  const vel = { yaw: 0, pitch: 0, zoom: 0 };
  let shot = null, eye = [0, 0, 0], look = [0, 0, 0], fov = 40;

  const spring = (cur, to, v, time, dt) => { // critically damped: no jerk at either end
    const w = 2 / Math.max(0.05, time), x = w * dt, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
    const d = cur - to, tmp = (v + w * d) * dt;
    return [to + (d + tmp) * e, (v - w * tmp) * e];
  };

  // Can the lens see the team from there?
  function clear(ex, ey, ez, tx, ty, tz) {
    const dx = tx - ex, dz = tz - ez, len = Math.hypot(dx, dz) || 1;
    for (let i = 1; i < 14; i++) {
      const u = i / 14;
      if (h(ex + dx * u, ez + dz * u) + 0.25 > mix(ey, ty, u)) return false;
    }
    for (const tr of world.trees) {
      const u = ((tr.x - ex) * dx + (tr.z - ez) * dz) / (len * len);
      if (u < -0.02 || u > 0.97) continue;
      const d = Math.hypot(ex + dx * u - tr.x, ez + dz * u - tr.z);
      if (d < tr.r + 0.5 && mix(ey, ty, u) < tr.y + 6 * tr.sy) return false;
    }
    return true;
  }

  const lens = {
    clear,
    get free() { return !!shot; },
    // The player's own camera: yaw + looks left, pitch + looks down, zoom above 1 stands back.
    turn({ yaw = aim.yaw, pitch = aim.pitch, zoom = aim.zoom, slow = 1.1 } = {}) { Object.assign(aim, { yaw, pitch, zoom, slow }); },
    rest(slow = 1.4) { Object.assign(aim, { yaw: 0, pitch: 0, zoom: 1, slow }); },
    snap(v = {}) { lens.turn({ yaw: 0, pitch: 0, zoom: 1, ...v }); camState.userYaw = aim.yaw; camState.userPitch = aim.pitch; camState.userZoom = aim.zoom; vel.yaw = vel.pitch = vel.zoom = 0; camState.initialized = false; shot = null; },
    back() { shot = null; },

    // Stand beside the road ahead and let the team come past. side: 1 left of the road, -1 right.
    pass({ side = 1, ahead = 34, off = 6, up = 1.1, fov: f = 38, max = 7, tail = 1.75, lift = 0.9 } = {}) {
      const road = hands.route, s0 = hands.along;
      if (!road) return false;
      for (const [sd, o, a] of [[side, off, ahead], [side, off * 0.72, ahead * 1.15], [-side, off, ahead], [side, off * 1.4, ahead * 0.85], [-side, off * 0.7, ahead * 1.2]]) {
        const p = road.at(s0 + a);
        const ex = p.x + Math.cos(p.yaw) * o * sd, ez = p.z - Math.sin(p.yaw) * o * sd, ey = h(ex, ez) + up;
        const sees = [0.12, 0.5, 0.8, 1, 1.3].every(u => { const q = road.at(s0 + a * u); return clear(ex, ey, ez, q.x, h(q.x, q.z) + 1.3, q.z); });
        if (!sees) continue;
        shot = { t: 0, max, fov: f, k: 7, first: true, done: () => hands.along > s0 + a * tail,
          eye: () => [ex, ey, ez], look: () => [player.x + Math.sin(player.yaw) * 2.6, player.y + lift, player.z + Math.cos(player.yaw) * 2.6] };
        return true;
      }
      return false;
    },
    // Ride alongside, a fixed way off. yaw is from the way the team is heading: 0 in front, 1.57 their left.
    beside({ yaw = 1.5, dist = 9, up = 1.4, fov: f = 40, max = 8, swing = 0, creep = 0, lead = 2, lift = 1.1, slow = 3.2 } = {}) {
      let head = player.yaw;
      shot = { t: 0, max, fov: f, k: 9, first: true, mind: true,
        eye: (t, dt) => {
          let d = player.yaw - head; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
          head += d * (1 - Math.exp(-slow * dt));
          const a = head + yaw + swing * smooth01(t / max), r = dist + creep * smooth01(t / max);
          const x = player.x + Math.sin(a) * r, z = player.z + Math.cos(a) * r;
          return [x, Math.max(h(x, z) + 0.6, player.y + up), z];
        },
        look: () => [player.x + Math.sin(player.yaw) * lead, player.y + lift, player.z + Math.cos(player.yaw) * lead] };
    },
    // A picture that holds still, or slides slowly from one place to another. Points are [x, height above snow, z].
    still({ from, to = null, at = null, secs = 7, fov: f = 36, follow = 1, abs = false }) {
      const e = u => { const q = to ? from.map((v, i) => mix(v, to[i], smooth01(u))) : from; return [q[0], abs ? q[1] : h(q[0], q[2]) + q[1], q[2]]; };
      const a = at && [at[0], abs ? at[1] : h(at[0], at[2]) + at[1], at[2]];
      shot = { t: 0, max: secs, fov: f, k: 6, first: true, eye: t => e(t / secs),
        look: () => { const p = [player.x, player.y + 1.1, player.z]; return a ? a.map((v, i) => mix(v, p[i], 1 - follow)) : p; } };
      if (a && follow === 1) shot.look = () => a;
    },
    // One picture made by hand: eye and look are functions of time.
    paint({ eye: e, look: l, secs = 7, fov: f = 40, k = 8 }) { shot = { t: 0, max: secs, fov: f, k, first: true, eye: e, look: l }; },

    step(dt) {
      if (camState.returning || camState.idleTime) { camState.returning = false; camState.idleTime = 0; }
      [camState.userYaw, vel.yaw] = spring(camState.userYaw, aim.yaw, vel.yaw, aim.slow, dt);
      [camState.userPitch, vel.pitch] = spring(camState.userPitch, aim.pitch, vel.pitch, aim.slow, dt);
      [camState.userZoom, vel.zoom] = spring(camState.userZoom, aim.zoom, vel.zoom, aim.slow, dt);
      if (!shot) return;
      const fast = shot.first;
      const e = shot.eye(shot.t, dt), l = shot.look(shot.t, dt), k = fast ? 1 : 1 - Math.exp(-shot.k * dt);
      eye = e;
      look = fast ? l : look.map((v, i) => v + (l[i] - v) * k);
      fov = shot.fov;
      // A pine in the way: give the picture back rather than film bark
      if (shot.mind && player.y < 90) {
        shot.blocked = clear(e[0], e[1], e[2], player.x, player.y + 1.2, player.z) ? 0 : (shot.blocked || 0) + dt;
        if (shot.blocked > (fast ? 0 : 0.3)) { shot = null; return; }
      }
      if (shot.mind && player.y > 200 && cloudSurfaceAt(e[0], e[1], e[2]).insideCloud) { shot = null; return; }
      shot.first = false;
      shot.t += dt;
      if (shot.t > shot.max || shot.done?.()) shot = null;
    },
    shoot(cam) {
      if (!shot || shot.first || world.inside) return;
      const tall = cam.aspect < 1 ? mix(1.45, 1, clamp((cam.aspect - 0.45) / 0.55, 0, 1)) : 1;
      cam.fov = clamp(fov * tall, 10, 88);
      cam.position.set(eye[0], Math.max(eye[1], h(eye[0], eye[2]) + 0.45), eye[2]);
      cam.up.set(0, 1, 0);
      cam.lookAt(look[0], look[1], look[2]);
      cam.updateProjectionMatrix();
    },
  };
  return lens;
}
