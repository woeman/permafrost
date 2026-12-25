// Neighbours, camp workers, ridge supply sleigh, and bunker residents.
// Reuses models from art-direction/js/models.js — no boxes or cubes.

import { THREE, Kit, ball, cyl, ring, tube, turned, ex, arch } from '../../art-direction/js/kit.js';
import { get } from '../../art-direction/js/models.js';
import { h, PLACES } from './land.js';
import { NEIGHBOURS, CAMP_WORKERS } from '../content/talk.js';

// Crisp ink facial marks on bare-paper faces (Section 3.4 #3).
export function makeFaceMarks(style, y = 1.62, z = 0.255) {
  const k = new Kit();
  for (const s of [1, -1]) k.add('black', ball(0.022, 8), { p: [s * 0.046, y, z] });
  k.add('black', tube([[-0.036, y - 0.075, z - 0.003], [0, y - 0.088, z + 0.003], [0.036, y - 0.075, z - 0.003]], 0.009, 6, 4));
  return k.build(style, { shadow: false });
}

// Camp details: carved toy workbench, shift bell, tally slate, and locked boots (zero violence, zero cubes).
function makeCampDetails(style) {
  const k = new Kit();
  const bx = PLACES.camp.x - 4, bz = PLACES.camp.z - 14, by = h(bx, bz);
  // Workbench with small finely carved wooden toys
  k.add('wood2', new THREE.CapsuleGeometry(0.18, 2.2, 2, 7), { p: [bx, by + 0.85, bz], r: [0, 0, Math.PI / 2], s: [1, 1, 2.2] });
  for (const s of [1, -1]) k.add('wood', cyl(0.06, 0.07, 0.85, 6), { p: [bx + s * 0.9, by + 0.42, bz] });
  k.use(get('gift', 'lo'), { p: [bx - 0.5, by + 1.0, bz], s: 0.42 });
  k.add('wood', ball(0.11, 8), { p: [bx + 0.35, by + 1.1, bz], s: [1.3, 0.9, 0.8] }); // little wooden toy duck

  // Shift bell on arched timber post
  const sx = bx + 5.5, sz = bz - 1.5, sy = h(sx, sz);
  k.add('wood', tube([[sx, sy, sz], [sx, sy + 2.3, sz], [sx + 0.7, sy + 2.45, sz]], 0.06, 8, 6));
  k.add('gold', turned([[0, 0.48], [0.12, 0.46], [0.22, 0.22], [0.34, 0], [0, 0]], 10), { p: [sx + 0.65, sy + 1.9, sz] });

  // Tally slate leaning on a post + row of locked work boots (linked by an iron bar)
  const tx = bx - 5.2, tz = bz - 1.2, ty = h(tx, tz);
  k.add('stone', ex(arch(0.95, 1.35), 0.1, { n: 7 }), { p: [tx, ty + 0.1, tz], r: [-0.12, 0.3, 0] });
  k.add('iron', cyl(0.025, 0.025, 2.2, 6), { p: [tx + 2.2, ty + 0.14, tz + 0.4], r: [0, 0, Math.PI / 2] });
  for (let i = 0; i < 4; i++) {
    k.add('leather', ball(0.12, 7), { p: [tx + 1.45 + i * 0.48, ty + 0.1, tz + 0.4], s: [0.8, 0.9, 1.6] });
  }
  return k.build(style, { shadow: false });
}

export function createPeople(scene, style, isPhone) {
  const lod = isPhone ? 'lo' : 'hi';
  const group = new THREE.Group();
  scene.add(group);

  // Three teaching neighbours (Maren, Olav, Bram)
  const actors = NEIGHBOURS.map((n, idx) => {
    const mesh = get('musher', lod).build(style);
    mesh.add(makeFaceMarks(style));
    const y = h(n.x, n.z);
    mesh.position.set(n.x, y, n.z);
    mesh.rotation.y = n.ry;
    mesh.scale.setScalar(0.96 + (idx % 3) * 0.04);
    group.add(mesh);
    return { data: n, mesh, baseY: y, baseYaw: n.ry };
  });

  // Three camp workers (Petra, Tomas, Sora) — best-drawn, human, calm, no quest marker
  const workers = CAMP_WORKERS.map((w, idx) => {
    const mesh = get('worker', lod).build(style, { shadow: !isPhone });
    const y = h(w.x, w.z);
    mesh.position.set(w.x, y, w.z);
    mesh.rotation.y = w.ry;
    mesh.scale.setScalar(1.06 + (idx % 2) * 0.04);
    group.add(mesh);
    return { data: w, mesh, baseY: y, baseYaw: w.ry };
  });

  group.add(makeCampDetails(style));

  // Unmarked ridge supply sleigh: goes over the ridge full of crates and comes back empty!
  // (Section 8.4: a player can spot it from the valley and follow it to discover the camp.)
  const supplySleigh = new THREE.Group();
  supplySleigh.add(get('sled', 'lo').build(style, { shadow: false }));
  const cargo = get('gift', 'lo').build(style, { shadow: false });
  cargo.position.set(0, 0.72, -0.1);
  cargo.scale.setScalar(1.3);
  supplySleigh.add(cargo);
  group.add(supplySleigh);

  return {
    actors,
    workers,
    update(player, t) {
      for (let i = 0; i < actors.length; i++) {
        const a = actors[i];
        const dx = player.x - a.data.x, dz = player.z - a.data.z;
        const dist = Math.hypot(dx, dz);
        const targetYaw = dist < 11 ? Math.atan2(dx, dz) : a.baseYaw + Math.sin(t * 0.55 + i * 2.1) * 0.06;
        let diff = targetYaw - a.mesh.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        a.mesh.rotation.y += diff * 0.08;
      }
      for (let i = 0; i < workers.length; i++) {
        const w = workers[i];
        const dx = player.x - w.data.x, dz = player.z - w.data.z;
        const dist = Math.hypot(dx, dz);
        const targetYaw = dist < 10 ? Math.atan2(dx, dz) : w.baseYaw + Math.sin(t * 0.4 + i * 1.9) * 0.05;
        let diff = targetYaw - w.mesh.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        w.mesh.rotation.y += diff * 0.08;
      }

      // Ridge supply sleigh loops silently between the camp (-215, 575) and the northern gate approach (-35, 830)
      const cyc = (t * 0.012) % 2; // 0..1 northbound loaded, 1..2 southbound empty
      const goingNorth = cyc < 1;
      const u = goingNorth ? cyc : (2 - cyc);
      const sx = -210 + u * 175 + Math.sin(u * Math.PI) * 18;
      const sz = 585 + u * 245;
      supplySleigh.position.set(sx, h(sx, sz) + 0.05, sz);
      supplySleigh.rotation.y = Math.atan2(goingNorth ? 175 : -175, goingNorth ? 245 : -245);
      cargo.visible = goingNorth; // leaves the camp loaded, returns empty!
    },
    nearest(player, maxDist = 7.5) {
      let best = null, bestD = maxDist;
      for (const a of actors) {
        const d = Math.hypot(player.x - a.data.x, player.z - a.data.z);
        if (d < bestD) { bestD = d; best = a.data; }
      }
      return best;
    },
    nearestWorker(player, maxDist = 7.5) {
      let best = null, bestD = maxDist;
      for (const w of workers) {
        const d = Math.hypot(player.x - w.data.x, player.z - w.data.z);
        if (d < bestD) { bestD = d; best = w.data; }
      }
      return best;
    },
  };
}
