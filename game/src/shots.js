// Merpati Sky Run — the screenshot scenes behind ?shot=start|play|end.
// Each one plays the real rules forward from a fresh sortie for a fixed
// time, steered by a simple autopilot (bank toward the next ring, pitch
// toward its height, throttle steady), so the frame is what a real flight
// looks like and the same seed always gives the same frame.
import { STEP } from './config.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 58;
const END_LIMIT_SECONDS = 600;

function angleDifference(target, current) {
  let diff = (target - current) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/** Stick and throttle that fly the plane toward its next ring. It flies a
 * real approach: line up on the ring's axis from a few hundred metres out
 * (aiming at a point before the ring), then fly straight through it, slow
 * enough near the ring to actually hit a 26 m hole. Turns stay gentle —
 * a hard bank this close to a small target ends in circling it forever.
 * Height aims at the ring, but never below the ground the nose is about
 * to meet plus a margin. */
export function autopilot(world) {
  const state = world.state;
  const ring = world.nextRing;
  let targetX = state.x;
  let targetY = state.y + 60;
  let targetZ = state.z - 400;
  let distance = 400;
  if (ring) {
    // A carrot on the ring's approach line: the point on the ring's axis
    // 220 m ahead of the plane's own projection onto that axis, so the
    // plane converges onto the line and flies straight through the ring.
    // A fixed point before the ring would end up behind the plane once it
    // passed it, and the pilot would turn back for it forever.
    const axisX = Math.sin(ring.heading);
    const axisZ = -Math.cos(ring.heading);
    const along = (state.x - ring.x) * axisX + (state.z - ring.z) * axisZ;
    if (along > -500) {
      // Final leg: aim straight at the fixed ring centre. A moving carrot
      // this close holds a steady sideways offset and the plane slides
      // past the ring instead of through it.
      targetX = ring.x;
      targetY = ring.y;
      targetZ = ring.z;
    } else {
      const carrotAlong = Math.min(along + 220, 0);
      targetX = ring.x + axisX * carrotAlong;
      targetY = ring.y;
      targetZ = ring.z + axisZ * carrotAlong;
    }
    distance = Math.hypot(ring.x - state.x, ring.y - state.y, ring.z - state.z);
  }
  const dx = targetX - state.x;
  const dz = targetZ - state.z;
  const bearing = Math.atan2(dx, -dz);
  const headingError = angleDifference(bearing, state.heading);
  const roll = Math.max(-0.7, Math.min(0.7, headingError * 0.6));

  // The ground the nose is about to meet sets a floor under the target.
  // Sample two points ahead and take the higher ground: the climb the
  // nearer point allows is the urgent one, not the far ring's.
  const speed = Math.max(state.speed, 20);
  let floor = 0;
  let floorTime = 1.5;
  for (const look of [250, 500]) {
    const lookX = state.x + Math.sin(state.heading) * look;
    const lookZ = state.z - Math.cos(state.heading) * look;
    const groundAhead = world.groundHeightAt ? world.groundHeightAt(lookX, lookZ) : 0;
    const thisFloor = groundAhead + 45;
    if (thisFloor > floor) {
      floor = thisFloor;
      floorTime = Math.max(look / speed, 1.2);
    }
  }
  // Climb (or descend) at the rate the remaining distance allows. The
  // floor's rate is the urgent one: reaching the hillside late is a crash.
  const timeToTarget = Math.max(distance / speed, 1.5);
  const vsToRing = (targetY - state.y) / timeToTarget;
  const vsToFloor = (floor - state.y) / floorTime;
  const wantedVerticalSpeed = Math.max(-12, Math.min(16, Math.max(vsToRing, vsToFloor)));
  const pitchAngle = Math.asin(Math.max(-0.6, Math.min(0.6, wantedVerticalSpeed / (speed * 0.55))));
  let pitch = pitchAngle / 0.4; // the stick that asks for that pitch angle
  pitch = Math.max(-1, Math.min(1, pitch));
  // Do not climb steeply while slow: the wing would give up.
  if (state.speed < 34 && pitch > 0) pitch = 0;
  const throttle = distance < 400 ? 0.55 : 0.85;
  return { pitch, roll, throttle };
}

/**
 * Set the world to the named scene (start, play or end; any other name is
 * start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.selectMission(0);
  if (name !== 'play' && name !== 'end') {
    return { screen: 'title' };
  }
  world.startGame();
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const steps = Math.floor(limit / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.screen !== 'play') break;
    world.step(STEP, autopilot(world));
  }
  return { screen: world.screen };
}
