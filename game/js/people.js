// Neighbours, residents, workers, and Santa (Milestone 3 adds the three teaching neighbours).
// Reuses existing models from art-direction/js/models.js — no boxes or stand-in cubes.

import { THREE, Kit, ball, tube } from '../../art-direction/js/kit.js';
import { get } from '../../art-direction/js/models.js';
import { h } from './land.js';
import { NEIGHBOURS } from '../content/talk.js';

// Crisp ink facial marks on bare-paper faces (Section 3.4 #3: bare paper with a few ink marks).
function makeFaceMarks(style) {
  const k = new Kit();
  for (const s of [1, -1]) {
    k.add('black', ball(0.022, 8), { p: [s * 0.046, 1.62, 0.255] });
  }
  k.add('black', tube([[-0.036, 1.545, 0.252], [0, 1.532, 0.258], [0.036, 1.545, 0.252]], 0.009, 6, 4));
  return k.build(style, { shadow: false });
}

export function createPeople(scene, style, isPhone) {
  const lod = isPhone ? 'lo' : 'hi';
  const group = new THREE.Group();
  scene.add(group);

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

  return {
    actors,
    update(player, t) {
      for (let i = 0; i < actors.length; i++) {
        const a = actors[i];
        const dx = player.x - a.data.x, dz = player.z - a.data.z;
        const dist = Math.hypot(dx, dz);
        // Gently turn to face the player when they walk up, so faces print lit & clean
        const targetYaw = dist < 11 ? Math.atan2(dx, dz) : a.baseYaw + Math.sin(t * 0.55 + i * 2.1) * 0.06;
        let diff = targetYaw - a.mesh.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        a.mesh.rotation.y += diff * 0.08;
      }
    },
    nearest(player, maxDist = 7.5) {
      let best = null, bestD = maxDist;
      for (const a of actors) {
        const d = Math.hypot(player.x - a.data.x, player.z - a.data.z);
        if (d < bestD) { bestD = d; best = a.data; }
      }
      return best;
    },
  };
}
