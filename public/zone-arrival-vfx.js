import * as THREE from 'three';

/** A short, ground-anchored acknowledgement after all four members arrive. */
export function createZoneArrivalFeedback(scene) {
  const group = new THREE.Group(); group.name = 'Zone / four-member arrival acknowledgement';
  group.userData.skipCharacterOutline = true; group.visible = false; scene.add(group);
  const color = 0xc9b2ff;
  const makeMaterial = opacity => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const rings = [0, 1].map(() => {
    const mesh = new THREE.Mesh(new THREE.RingGeometry(.992, 1, 112), makeMaterial(0));
    mesh.rotation.x = -Math.PI / 2; mesh.renderOrder = 3; group.add(mesh); return mesh;
  });
  const footRings = Array.from({ length: 4 }, () => {
    const mesh = new THREE.Mesh(new THREE.RingGeometry(.44, .47, 48), makeMaterial(0));
    mesh.rotation.x = -Math.PI / 2; mesh.renderOrder = 3; group.add(mesh); return mesh;
  });
  const positions = new Float32Array(12 * 6);
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const sparkMaterial = new THREE.LineBasicMaterial({ color: 0xe4d9ff, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending });
  const sparks = new THREE.LineSegments(geometry, sparkMaterial); sparks.frustumCulled = false; sparks.renderOrder = 3; group.add(sparks);
  let elapsed = 0, radius = 4.5, active = false, motion = true;
  return {
    start(zone, members, animate = true) {
      elapsed = 0; radius = zone.radius; active = true; motion = animate; group.visible = true;
      group.position.set(zone.entrance[0], .047, zone.entrance[2]);
      members.filter(member => member.ready).slice(0, 4).forEach((member, index) => {
        footRings[index].position.set(member.worldPosition[0] - group.position.x, .012, member.worldPosition[2] - group.position.z);
      });
    },
    cancel() { active = false; group.visible = false; },
    update(delta) {
      if (!active) return;
      elapsed += Math.max(0, delta);
      const p = Math.min(1, elapsed / .62), fade = Math.sin(Math.PI * p);
      rings.forEach((ring, index) => {
        ring.scale.setScalar(radius * (motion ? 1 + p * (.07 + index * .055) : 1));
        ring.material.opacity = fade * (index ? .22 : .7);
      });
      footRings.forEach((ring, index) => {
        const q = Math.min(1, Math.max(0, (p - index * .025) / .82));
        ring.scale.setScalar(motion ? .8 + q * .7 : 1);
        ring.material.opacity = Math.sin(Math.PI * q) * .65;
      });
      for (let index = 0; index < 12; index++) {
        const angle = index * Math.PI * 2 / 12, r = radius * (.87 + p * .07);
        const x = Math.cos(angle) * r, z = Math.sin(angle) * r, y = motion ? .06 + Math.sin(Math.PI * p) * (.25 + (index % 3) * .08) : .05;
        positions.set([x, y, z, x + Math.cos(angle) * .12, y + .15, z + Math.sin(angle) * .12], index * 6);
      }
      geometry.attributes.position.needsUpdate = true; sparkMaterial.opacity = motion ? fade * .55 : 0;
      if (p === 1) { active = false; group.visible = false; }
    },
    dispose() {
      for (const ring of [...rings, ...footRings]) { ring.geometry.dispose(); ring.material.dispose(); }
      geometry.dispose(); sparkMaterial.dispose(); group.removeFromParent();
    },
  };
}
