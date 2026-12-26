// Watch me play, part two: the hands. They hold the same keys and push the same stick a player does,
// so the sleigh, skis, boots and reindeer all move by the game's own rules.

import { clamp } from '../../art-direction/js/kit.js';
import { h } from '../js/land.js';
import { wrapAngle } from '../js/travel.js';

// A route as a line with a length, so "80 metres along" means something.
export function line(pts) {
  const s = [0];
  for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const length = s[s.length - 1];
  function at(d) {
    const u = clamp(d, 0, length);
    let i = 1;
    while (i < s.length - 1 && s[i] < u) i++;
    const f = (u - s[i - 1]) / Math.max(1e-6, s[i] - s[i - 1]);
    const a = pts[i - 1], b = pts[i];
    const x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f;
    return { x, z, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]), y: a.length > 2 ? a[2] + (b[2] - a[2]) * f : null };
  }
  // Nearest place on the line, looking only a little way back or on from where we last were.
  function near(x, z, from = 0, reach = 60) {
    let best = from, bestD = 1e9;
    for (let d = Math.max(0, from - 12); d <= Math.min(length, from + reach); d += 1.5) {
      const p = at(d), dd = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (dd < bestD) { bestD = dd; best = d; }
    }
    return best;
  }
  return { pts, length, at, near };
}

// A soft curve through a few points, so nobody drives in straight lines.
export function curve(ctrl, step = 9) {
  const out = [];
  for (let i = 0; i < ctrl.length - 1; i++) {
    const p = [ctrl[Math.max(0, i - 1)], ctrl[i], ctrl[i + 1], ctrl[Math.min(ctrl.length - 1, i + 2)]];
    const n = Math.max(2, Math.round(Math.hypot(p[2][0] - p[1][0], p[2][1] - p[1][1]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      out.push(p[1].map((_, j) => 0.5 * (2 * p[1][j] + (p[2][j] - p[0][j]) * t
        + (2 * p[0][j] - 5 * p[1][j] + 4 * p[2][j] - p[3][j]) * t * t
        + (3 * p[1][j] - p[0][j] - 3 * p[2][j] + p[3][j]) * t * t * t)));
    }
  }
  out.push(ctrl[ctrl.length - 1]);
  return out;
}

export function createHands(host, rand) {
  const { player, held, touch, world } = host;
  const want = { steer: 0, throttle: 0 };
  const timers = new Map();
  const hands = {
    route: null, along: 0, ease: 7, want,
    stick(steer, throttle) { want.steer = clamp(steer, -1, 1); want.throttle = clamp(throttle, -1, 1); },
    press(key, secs) { held.add(key); timers.set(key, secs); },
    letGo() { want.steer = 0; want.throttle = 0; for (const k of timers.keys()) held.delete(k); timers.clear(); touch.jump = false; touch.burst = false; touch.brake = false; },
    drop() { hands.letGo(); touch.steer = 0; touch.throttle = 0; held.clear(); hands.route = null; hands.along = 0; },
    step(dt) {
      for (const [k, t] of timers) { if (t - dt <= 0) { timers.delete(k); held.delete(k); } else timers.set(k, t - dt); }
      const k = 1 - Math.exp(-hands.ease * dt);
      touch.steer += (want.steer - touch.steer) * k;
      touch.throttle += (want.throttle - touch.throttle) * k;
      if (Math.abs(touch.throttle) < 0.02 && want.throttle === 0) touch.throttle = 0;
    },
  };

  // Which way to steer round a pine that is in the way.
  function dodge(yaw, reach, width) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    let push = 0;
    for (const tr of world.trees) {
      const vx = tr.x - player.x, vz = tr.z - player.z;
      const fwd = vx * fx + vz * fz;
      if (fwd < 0.5 || fwd > reach) continue;
      const left = vx * fz - vz * fx;
      const room = width + tr.r;
      if (Math.abs(left) < room) push += (left >= 0 ? -1 : 1) * (1 - fwd / reach) * (1.25 - Math.abs(left) / room);
    }
    return clamp(push, -1, 1) * 0.75;
  }

  const drift = rand() * 100;
  const wobble = (t, amt) => (Math.sin(t * 0.61 + drift) + Math.sin(t * 1.37 + drift * 2.3)) * 0.5 * amt;

  // Follow a route on the snow. pace is in metres a second. Cues are [metres along, what to do].
  hands.follow = function* follow(pts, { pace = 26, burst = false, stop = false, cues = [], weave = 0.035, until = null, end = 0 } = {}) {
    const road = pts.near ? pts : line(pts);
    hands.route = road;
    let s = road.near(player.x, player.z, 0, road.length);
    const list = [...cues].sort((a, b) => a[0] - b[0]);
    while (list.length && list[0][0] < s - 1) list.shift();
    let still = 0;
    for (;;) {
      s = hands.along = road.near(player.x, player.z, s);
      while (list.length && s >= list[0][0]) list.shift()[1]();
      if (until?.(s)) break;
      const left = road.length - end - s;
      if (left < (stop ? 1.5 : 4)) break;

      const sleigh = player.mode === 'sleigh', foot = player.mode === 'foot';
      const look = foot ? 2.6 : sleigh ? 9 + player.speed * 0.52 : 7 + player.speed * 0.5;
      const p = road.at(s + look);
      let yaw = Math.atan2(p.x - player.x, p.z - player.z);
      yaw += dodge(player.yaw, foot ? 4 : 22, foot ? 0.7 : sleigh ? 2.1 : 1.3) + wobble(player.t, weave);
      const err = wrapAngle(yaw - player.yaw);
      const steer = clamp(err * (foot ? 1.6 : sleigh ? 2.1 : 2.6), -1, 1);

      // Slow for a bend before it arrives
      const bend = Math.abs(wrapAngle(road.at(s + look * 2.1).yaw - road.at(s + look * 0.4).yaw));
      let speed = typeof pace === 'function' ? pace(s) : pace;
      if (!foot) speed = Math.min(speed, 38 - bend * (sleigh ? 15 : 11));
      if (stop) speed = Math.min(speed, Math.sqrt(Math.max(0, 2 * (sleigh ? 11 : foot ? 3 : 9) * (left - 1.2))) + (foot ? 0.9 : 0.4));

      let throttle;
      if (foot) { throttle = clamp(speed / 3.2, 0.3, 1) * (Math.abs(err) > 0.9 ? 0.15 : 1); host.touch.burst = speed > 4; }
      else if (sleigh) {
        throttle = player.speed > speed + 3 ? -clamp((player.speed - speed) / 9, 0.2, 1)
          : player.speed > speed ? (speed < 15 ? -0.16 : 0) : clamp((speed - 15) / 10, 0.14, 1);
        host.touch.burst = !!(typeof burst === 'function' ? burst(s) : burst) && Math.abs(err) < 0.3 && speed > 24 && player.burstFuel > (host.touch.burst ? 0.06 : 0.55);
      } else {
        throttle = player.speed > speed + 1.5 ? -clamp((player.speed - speed) / 8, 0.2, 1) : 1;
        host.touch.burst = true;
      }
      hands.stick(steer, throttle);
      still = player.speed < 0.6 ? still + 1 : 0;
      if (still > 240) { host.log?.('stuck', player.mode, Math.round(player.x), Math.round(player.z)); break; }
      yield;
    }
    host.touch.burst = false;
    if (stop) yield* hands.halt();
    else hands.stick(0, player.mode === 'foot' ? 0 : 0.2);
  };

  hands.halt = function* halt(max = 3.5) {
    for (let t = 0; t < max && player.speed > 0.25; t += 1 / 60) { hands.stick(0, player.mode === 'foot' ? 0 : -1); yield; }
    hands.stick(0, 0);
    touch.steer = 0; touch.throttle = 0;
    // a short tap on the brake tells the dogs to stand
    if (player.mode === 'sleigh') { touch.brake = true; for (let i = 0; i < 12; i++) yield; touch.brake = false; }
  };

  // A leap that peaks at the crest: hold the jump, and let the dogs go.
  hands.leap = secs => { touch.jump = true; hands.jumpFor = secs ?? 0.62; };

  // Turn on the spot, on foot.
  hands.face = function* face(x, z, max = 2.5) {
    for (let t = 0; t < max; t += 1 / 60) {
      const err = wrapAngle(Math.atan2(x - player.x, z - player.z) - player.yaw);
      if (Math.abs(err) < 0.06) break;
      hands.stick(clamp(err * 1.1, -0.7, 0.7), 0);
      yield;
    }
    hands.stick(0, 0);
  };

  // Fly through points [x, z, y]. The reindeer climb and bank by the game's own rules.
  hands.fly = function* fly(pts, { burst = false, cues = [], until = null, ahead = 1.5, slow = false } = {}) {
    const road = pts.near ? pts : line(pts);
    hands.route = road;
    let s = 0;
    const list = [...cues].sort((a, b) => a[0] - b[0]);
    for (;;) {
      s = hands.along = road.near(player.x, player.z, s, 110);
      while (list.length && s >= list[0][0]) list.shift()[1]();
      if (until?.(s) || s > road.length - 14) break;
      const p = road.at(s + 14 + player.speed * ahead * 0.62);
      const err = wrapAngle(Math.atan2(p.x - player.x, p.z - player.z) - player.yaw);
      const dy = p.y - player.y;
      hands.stick(clamp(err * 1.55, -0.95, 0.95), Math.abs(dy) < 1.2 ? 0 : clamp(dy / 11, -1, 1));
      host.touch.burst = !!(typeof burst === 'function' ? burst(s) : burst);
      touch.brake = !!(typeof slow === 'function' ? slow(s) : slow);
      yield;
    }
    host.touch.burst = false; touch.brake = false;
    hands.stick(0, 0);
  };

  const base = hands.step;
  hands.step = dt => {
    if (hands.jumpFor > 0) { hands.jumpFor -= dt; if (hands.jumpFor <= 0) touch.jump = false; }
    base(dt);
  };
  hands.ground = h;
  return hands;
}
