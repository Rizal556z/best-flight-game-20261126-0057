// Merpati Sky Run — the world the plane flies over: a tropical archipelago
// built from a seeded heightfield, a sea, a runway, drifting clouds and sun.
// Every height comes from heightAt(x, z), which the flight model also uses
// for terrain collisions, so what you see is what you can hit.
import * as THREE from 'three';
import { WORLD, RUNWAY } from './config.js';

// Island peaks: [x, z, radius, height]. The home island is a low coastal
// plain: its peak sits south-west of the runway, so the departure to the
// north is clear water and low ground, not a cliff at the runway's end.
const ISLANDS = [
  [-380, 980, 1100, 95], // Merpati Island — home runway on its north plain
  [-1350, -700, 900, 235], // Gunung Api — the tall volcano
  [1250, -1100, 800, 190], // Pulau Dua
  [-900, 1500, 650, 120], // Pulau Tiga
  [1500, 900, 600, 95], // Pulau Empat
  [300, -1900, 700, 140], // Pulau Lima
];

function smoothstep(edge0, edge1, value) {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Ground height in metres at world (x, z). Zero and below is sea. */
export function heightAt(x, z) {
  let height = -14; // the sea floor, so the sea plane reads as water
  for (const [ix, iz, radius, peak] of ISLANDS) {
    const dx = (x - ix) / radius;
    const dz = (z - iz) / radius;
    const d2 = dx * dx + dz * dz;
    if (d2 < 4) {
      const bump = Math.exp(-d2 * 1.6) * peak;
      // A little ridged detail so the slopes are not glass-smooth.
      const detail = Math.sin(x * 0.011 + z * 0.017) * Math.cos(x * 0.007 - z * 0.013) * 9;
      height = Math.max(height, bump + detail * smoothstep(0.15, 0.9, bump / peak));
    }
  }
  // Flatten the ground under the runway so landings read true: flat inside
  // the strip's rectangle, blending back to the island over 60 m outside it.
  const along = Math.abs(z - RUNWAY.z) - RUNWAY.length / 2;
  const across = Math.abs(x - RUNWAY.x) - RUNWAY.width / 2;
  const outside = Math.max(0, along, across);
  if (outside < 60) {
    const blend = smoothstep(0, 60, outside);
    height = height * blend + 6 * (1 - blend);
  }
  return height;
}

function groundColour(x, z, height, slope) {
  const colour = new THREE.Color();
  if (height < 2.5) colour.setHex(0xe8d28a); // sand
  else if (height < 70) colour.setHex(0x4f9e4a); // lowland green
  else if (height < 140) colour.setHex(0x2f7d3a); // jungle
  else if (height < 200) colour.setHex(0x6b6f66); // rock
  else colour.setHex(0xdfe6ea); // snow on the volcano
  if (slope > 0.55 && height > 60) colour.setHex(0x5a5648); // steep cliffs
  // Patchy variation so the ground reads as fields and jungle, not paint:
  // two slow waves of darker and lighter green across the island.
  const patch = 0.9 + 0.1 * Math.sin(x * 0.004 + z * 0.006) * Math.sin(x * 0.013 - z * 0.009);
  colour.multiplyScalar(patch);
  // Slight variation so the ground does not read as flat paint.
  const jitter = 0.94 + ((height * 13.7) % 1) * 0.12;
  colour.multiplyScalar(jitter);
  return colour;
}

export function createTerrain(random) {
  const group = new THREE.Group();
  group.name = 'terrain';

  // --- Ground: a 160 x 160 heightfield, coloured per vertex. ---
  const segments = 160;
  const geometry = new THREE.PlaneGeometry(WORLD.size, WORLD.size, segments, segments);
  geometry.rotateX(-Math.PI / 2);
  const positions = geometry.attributes.position;
  const colours = new Float32Array(positions.count * 3);
  const vertex = new THREE.Vector3();
  for (let i = 0; i < positions.count; i += 1) {
    vertex.fromBufferAttribute(positions, i);
    const height = heightAt(vertex.x, vertex.z);
    positions.setY(i, height);
    // Slope from a small forward difference, for the cliff colour.
    const slope = Math.abs(heightAt(vertex.x + 8, vertex.z) - height) / 8
      + Math.abs(heightAt(vertex.x, vertex.z + 8) - height) / 8;
    const colour = groundColour(vertex.x, vertex.z, height, slope);
    colours[i * 3] = colour.r;
    colours[i * 3 + 1] = colour.g;
    colours[i * 3 + 2] = colour.b;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  geometry.computeVertexNormals();
  const ground = new THREE.Mesh(
    geometry,
    new THREE.MeshLambertMaterial({ vertexColors: true }),
  );
  ground.name = 'ground';
  group.add(ground);

  // --- Sea: a translucent blue plane just above the sea floor. ---
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(WORLD.size * 2.4, WORLD.size * 2.4),
    new THREE.MeshPhongMaterial({
      color: 0x1e6f9e, transparent: true, opacity: 0.86, shininess: 90,
    }),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = WORLD.seaLevel;
  sea.name = 'sea';
  group.add(sea);

  // --- Runway: dark asphalt, white centre dashes, threshold bars, windsock. ---
  const runwayGroup = new THREE.Group();
  runwayGroup.name = 'runway';
  const strip = new THREE.Mesh(
    new THREE.PlaneGeometry(RUNWAY.width, RUNWAY.length),
    new THREE.MeshLambertMaterial({ color: 0x2e3138 }),
  );
  strip.rotation.x = -Math.PI / 2;
  strip.position.set(RUNWAY.x, 6.4, RUNWAY.z);
  runwayGroup.add(strip);
  const dashMaterial = new THREE.MeshBasicMaterial({ color: 0xf5f2e8 });
  for (let d = -RUNWAY.length / 2 + 30; d < RUNWAY.length / 2 - 20; d += 40) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 18), dashMaterial);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(RUNWAY.x, 6.6, RUNWAY.z + d);
    runwayGroup.add(dash);
  }
  for (const end of [-1, 1]) {
    for (let bar = -2; bar <= 2; bar += 1) {
      const threshold = new THREE.Mesh(new THREE.PlaneGeometry(4, 14), dashMaterial);
      threshold.rotation.x = -Math.PI / 2;
      threshold.position.set(RUNWAY.x + bar * 6, 6.6, RUNWAY.z + end * (RUNWAY.length / 2 - 16));
      runwayGroup.add(threshold);
    }
  }
  // Windsock on a pole beside the threshold, so the wind has a face.
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.4, 0.4, 14, 6),
    new THREE.MeshLambertMaterial({ color: 0xd8d8d8 }),
  );
  pole.position.set(RUNWAY.x + 26, 13, RUNWAY.z - RUNWAY.length / 2 + 12);
  runwayGroup.add(pole);
  const sock = new THREE.Mesh(
    new THREE.ConeGeometry(2.2, 9, 8),
    new THREE.MeshLambertMaterial({ color: 0xff7a1a }),
  );
  sock.rotation.z = Math.PI / 2;
  sock.position.set(RUNWAY.x + 26 + 4, 19, RUNWAY.z - RUNWAY.length / 2 + 12);
  runwayGroup.add(sock);
  group.add(runwayGroup);

  // --- Clouds: soft white blobs that drift with the wind. ---
  const clouds = [];
  const cloudMaterial = new THREE.MeshLambertMaterial({
    color: 0xffffff, transparent: true, opacity: 0.88,
  });
  for (let i = 0; i < 26; i += 1) {
    const cloud = new THREE.Group();
    const puffs = 3 + Math.floor(random.next() * 3);
    for (let p = 0; p < puffs; p += 1) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(random.range(18, 42), 10, 8), cloudMaterial);
      puff.position.set(random.range(-55, 55), random.range(-6, 8), random.range(-22, 22));
      puff.scale.y = 0.55;
      cloud.add(puff);
    }
    cloud.position.set(
      random.range(-WORLD.size / 2, WORLD.size / 2),
      random.range(280, 520),
      random.range(-WORLD.size / 2, WORLD.size / 2),
    );
    cloud.userData.drift = random.range(2, 6);
    clouds.push(cloud);
    group.add(cloud);
  }

  // --- Sun: a warm disc low in the west, plus the light that makes the day. ---
  const sun = new THREE.Mesh(
    new THREE.CircleGeometry(90, 32),
    new THREE.MeshBasicMaterial({ color: 0xfff2c0, fog: false }),
  );
  sun.position.set(-2600, 900, -3400);
  sun.lookAt(0, 0, 0);
  sun.name = 'sun';
  group.add(sun);

  return { group, clouds, heightAt };
}
