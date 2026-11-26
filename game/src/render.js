// Merpati Sky Run — the picture: a three.js scene, a chase camera that
// never fights the pilot, warm afternoon light, sea haze, and the plane
// itself banking in the frame. The title screen gets a slow orbit around
// the parked aircraft instead.
import * as THREE from 'three';
import { WORLD } from './config.js';

function makeSkyTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 0, 0, 512);
  gradient.addColorStop(0, '#2f6fb4'); // zenith
  gradient.addColorStop(0.45, '#7fb2dd'); // mid sky
  gradient.addColorStop(0.72, '#cfe6f2'); // haze at the horizon
  gradient.addColorStop(1, '#e8f1f5');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 4, 512);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = makeSkyTexture();
  scene.fog = new THREE.Fog(0xcfe0ea, 900, 5200);

  const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.5, 12000);
  camera.position.set(0, 40, 700);

  // Warm afternoon sun from the west, plus a soft sky fill.
  const sun = new THREE.DirectionalLight(0xfff0d0, 2.4);
  sun.position.set(-1800, 1400, -900);
  scene.add(sun);
  scene.add(new THREE.HemisphereLight(0xbcd8f0, 0x3f6b3a, 1.45));

  let aircraft = null;
  let prop = null;
  let ringMeshes = [];
  let clouds = [];
  // Start the title orbit south-west of the plane, looking north-east over
  // the runway toward the sea, so the title screen opens on water and sky.
  let orbitAngle = -0.8;
  const cameraTarget = new THREE.Vector3();
  const desiredCamera = new THREE.Vector3();

  function setAircraft(built) {
    aircraft = built.group;
    prop = built.prop;
    scene.add(aircraft);
  }

  function setClouds(list) {
    clouds = list;
  }

  function setRingMeshes(meshes) {
    ringMeshes = meshes;
  }

  function updateChaseCamera(state, dt) {
    const forwardX = Math.sin(state.heading);
    const forwardZ = -Math.cos(state.heading);
    // Behind and above the plane, easing toward the spot so the view is steady.
    desiredCamera.set(
      state.x - forwardX * 34 + Math.sin(state.bank) * 4,
      state.y + 9,
      state.z - forwardZ * 34,
    );
    camera.position.lerp(desiredCamera, Math.min(1, dt * 5));
    cameraTarget.set(
      state.x + forwardX * 55,
      state.y + Math.sin(state.pitch) * 10,
      state.z + forwardZ * 55,
    );
    camera.lookAt(cameraTarget);
    // A touch of the plane's bank in the camera keeps the horizon honest.
    camera.rotation.z += state.bank * 0.18;
  }

  function updateOrbitCamera(state, dt) {
    orbitAngle += dt * 0.12;
    const radius = 75;
    camera.position.set(
      state.x + Math.sin(orbitAngle) * radius,
      state.y + 38 + Math.sin(orbitAngle * 0.6) * 3,
      state.z + Math.cos(orbitAngle) * radius,
    );
    camera.lookAt(state.x, state.y + 18, state.z); // aim above the plane so it sits below the title card, in the open
  }

  function draw(state, world, dt, time) {
    // The aircraft follows the flight state exactly.
    if (aircraft) {
      aircraft.position.set(state.x, state.y, state.z);
      aircraft.rotation.order = 'YXZ';
      // The model's nose points down its local -z; a yaw of -heading turns
      // that onto the flight direction (sin heading, -cos heading).
      aircraft.rotation.y = -state.heading;
      aircraft.rotation.x = -state.pitch;
      aircraft.rotation.z = -state.bank;
    }
    if (prop) prop.rotation.z += (2 + state.throttle * 38) * dt;

    // Clouds drift east with the wind and wrap around the map.
    for (const cloud of clouds) {
      cloud.position.x += cloud.userData.drift * dt;
      if (cloud.position.x > WORLD.size / 2 + 200) cloud.position.x = -WORLD.size / 2 - 200;
    }

    // The next ring pulses so the eye always knows where to fly.
    for (const mesh of ringMeshes) {
      const ring = mesh.userData.ring;
      if (!ring) continue;
      if (ring.passed) {
        mesh.material.opacity = 0.12;
      } else if (world.nextRing === ring) {
        const pulse = 0.75 + Math.sin(time * 5) * 0.25;
        mesh.material.opacity = pulse;
        const scale = 1 + Math.sin(time * 5) * 0.03;
        mesh.scale.setScalar(scale);
      } else {
        mesh.material.opacity = 0.6;
        mesh.scale.setScalar(1);
      }
    }

    if (world.screen === 'title') updateOrbitCamera(state, dt);
    else updateChaseCamera(state, dt);

    renderer.render(scene, camera);
  }

  function resize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }
  window.addEventListener('resize', resize);

  return { scene, camera, renderer, draw, setAircraft, setClouds, setRingMeshes, resize };
}
