// Merpati Sky Run — the aircraft itself, built from primitives in the
// Merpati livery: teal fuselage, cream wings, orange trim, a spinning prop
// and a glass canopy. Nothing here is copied from another game.
import * as THREE from 'three';

const TEAL = 0x0e7a7b;
const TEAL_DARK = 0x0a5a5c;
const CREAM = 0xf2e8d5;
const ORANGE = 0xff7a1a;
const GLASS = 0x9fd8ef;

export function createAircraft() {
  const group = new THREE.Group();
  group.name = 'merpati-7';

  const teal = new THREE.MeshLambertMaterial({ color: TEAL });
  const tealDark = new THREE.MeshLambertMaterial({ color: TEAL_DARK });
  const cream = new THREE.MeshLambertMaterial({ color: CREAM });
  const orange = new THREE.MeshLambertMaterial({ color: ORANGE });
  const glass = new THREE.MeshPhongMaterial({
    color: GLASS, shininess: 120, transparent: true, opacity: 0.9,
  });
  const dark = new THREE.MeshLambertMaterial({ color: 0x22242a });

  // Fuselage: a tapered tube, nose forward (-z is forward in our flight model).
  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 0.75, 7.2, 12), teal);
  fuselage.rotation.x = Math.PI / 2;
  fuselage.position.z = 0.4;
  group.add(fuselage);

  // Nose cone and spinner.
  const nose = new THREE.Mesh(new THREE.ConeGeometry(1.02, 1.6, 12), tealDark);
  nose.rotation.x = -Math.PI / 2;
  nose.position.z = -3.9;
  group.add(nose);
  const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.0, 10), orange);
  spinner.rotation.x = -Math.PI / 2;
  spinner.position.z = -4.9;
  group.add(spinner);

  // Canopy: a glass bubble over the cockpit.
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.85, 14, 10), glass);
  canopy.scale.set(0.9, 0.75, 1.7);
  canopy.position.set(0, 0.85, -0.9);
  group.add(canopy);

  // Main wing: one cream slab with orange tips, slight dihedral.
  const wing = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.28, 2.1), cream);
  wing.position.set(0, -0.1, -0.4);
  wing.rotation.z = 0.03;
  group.add(wing);
  for (const side of [-1, 1]) {
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.3, 2.1), orange);
    tip.position.set(side * 6.9, -0.08, -0.4);
    group.add(tip);
    // Navigation lights: red left, green right.
    const light = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 8, 6),
      new THREE.MeshBasicMaterial({ color: side < 0 ? 0xff2a2a : 0x2aff5a }),
    );
    light.position.set(side * 7.3, -0.08, -0.4);
    group.add(light);
  }

  // Tail: horizontal stabiliser and a tall teal fin with an orange flash.
  const tailplane = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.22, 1.4), cream);
  tailplane.position.set(0, 0.25, 3.6);
  group.add(tailplane);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.2, 1.7), teal);
  fin.position.set(0, 1.15, 3.7);
  group.add(fin);
  const flash = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.7, 1.2), orange);
  flash.position.set(0, 1.9, 3.7);
  group.add(flash);

  // Propeller: two dark blades on a hub, spun by the renderer.
  const prop = new THREE.Group();
  prop.name = 'propeller';
  prop.position.z = -5.3;
  for (const angle of [0, Math.PI]) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.34, 3.6, 0.12), dark);
    blade.rotation.z = angle;
    prop.add(blade);
  }
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), orange);
  prop.add(hub);
  group.add(prop);

  // Fixed landing gear: two wheels and a tail wheel.
  for (const side of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.3, 6), dark);
    strut.position.set(side * 1.1, -0.9, -0.6);
    group.add(strut);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 12), dark);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(side * 1.1, -1.55, -0.6);
    group.add(wheel);
  }
  const tailWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.2, 10), dark);
  tailWheel.rotation.z = Math.PI / 2;
  tailWheel.position.set(0, -0.9, 3.4);
  group.add(tailWheel);

  // Registration on the fin, drawn as a tiny canvas texture — the plane's own name.
  const label = makeLabelTexture('MERPATI-7');
  const labelMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 0.5),
    new THREE.MeshBasicMaterial({ map: label, transparent: true }),
  );
  labelMesh.position.set(0, 1.15, 3.7 - 0.14);
  labelMesh.rotation.y = Math.PI;
  group.add(labelMesh);
  const labelMeshRight = labelMesh.clone();
  labelMeshRight.position.z = 3.7 + 0.14;
  labelMeshRight.rotation.y = 0;
  group.add(labelMeshRight);

  return { group, prop };
}

function makeLabelTexture(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 48;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 256, 48);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 26);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
