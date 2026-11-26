// Merpati Sky Run — the ring courses. Each mission lays its rings in a
// loop around the islands, high enough to clear the ground, low enough to
// feel fast. A ring is passed when the plane crosses its plane inside it;
// the centre third pays the perfect bonus.
import * as THREE from 'three';
import { RING, WORLD } from './config.js';

export function createRingCourse(random, mission, heightAt) {
  const rings = [];
  const count = mission.rings;
  const spread = mission.spread;
  // A rough loop around the chain, starting just past the runway.
  const centreX = 0;
  const centreZ = -300;
  const radiusX = 1500 * spread;
  const radiusZ = 1700 * spread;
  // Ring heights form a smooth roller-coaster: each one stays within 70 m
  // of the last, so the leg between two rings is always flyable instead of
  // asking for a dive or a climb no wing can make.
  let previousAltitude = 130;
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
    const x = centreX + Math.cos(angle) * radiusX + random.range(-220, 220);
    const z = centreZ + Math.sin(angle) * radiusZ + random.range(-220, 220);
    const ground = Math.max(0, heightAt(x, z));
    const wanted = ground + random.range(90, 210);
    let altitude = Math.max(
      Math.min(wanted, previousAltitude + 70),
      previousAltitude - 70,
      ground + 40,
    );
    altitude = Math.min(altitude, WORLD.maxHeight + 120);
    previousAltitude = altitude;
    // Face the ring along the leg the plane just flew: toward this ring from
    // the previous one (from the runway for the first ring), so the pilot
    // meets every ring face-on instead of edge-on.
    const prevAngle = ((i - 1 + count) / count) * Math.PI * 2 - Math.PI / 2;
    const px = i === 0 ? 0 : centreX + Math.cos(prevAngle) * radiusX;
    const pz = i === 0 ? 800 : centreZ + Math.sin(prevAngle) * radiusZ;
    const heading = Math.atan2(x - px, -(z - pz));
    rings.push({
      index: i,
      x,
      y: Math.min(altitude, WORLD.maxHeight + 120),
      z,
      heading,
      radius: RING.radius,
      passed: false,
      perfect: false,
    });
  }
  return rings;
}

export function createRingMeshes(rings) {
  const group = new THREE.Group();
  group.name = 'rings';
  const meshes = rings.map((ring) => {
    const mesh = new THREE.Mesh(
      new THREE.TorusGeometry(ring.radius, 1.6, 12, 40),
      new THREE.MeshBasicMaterial({ color: 0xffb020, transparent: true, opacity: 0.95 }),
    );
    mesh.position.set(ring.x, ring.y, ring.z);
    mesh.rotation.y = ring.heading;
    mesh.userData.ring = ring;
    group.add(mesh);
    return mesh;
  });
  return { group, meshes };
}

/** Mark the next ring passed / dimmed. Returns 'pass', 'perfect' or null. */
export function checkRingPass(ring, state, previous) {
  if (!ring || ring.passed) return null;
  // Ring plane normal: forward along the ring's heading. The plane passes
  // the ring when it crosses from the approach side (negative) to the far
  // side (positive) of that plane.
  const nx = Math.sin(ring.heading);
  const nz = -Math.cos(ring.heading);
  const prevSide = (previous.x - ring.x) * nx + (previous.z - ring.z) * nz;
  const nowSide = (state.x - ring.x) * nx + (state.z - ring.z) * nz;
  if (prevSide >= 0 || nowSide <= 0) return null; // not crossed yet (or already past)
  const dx = state.x - ring.x;
  const dy = state.y - ring.y;
  const dz = state.z - ring.z;
  const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (distance > ring.radius) return null; // crossed the plane outside the ring
  ring.passed = true;
  ring.perfect = distance < ring.radius / 3;
  return ring.perfect ? 'perfect' : 'pass';
}

export function nextRing(rings) {
  return rings.find((ring) => !ring.passed) ?? null;
}

export function ringsCleared(rings) {
  return rings.every((ring) => ring.passed);
}
