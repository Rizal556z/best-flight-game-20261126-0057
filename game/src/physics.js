// Merpati Sky Run — the flight model. An arcade model with real bones:
// throttle sets the speed the wing wants, pitch trades speed for height,
// bank turns the nose, and below flying speed the wing gives up and the
// plane sinks. Everything is plain numbers; the renderer only watches.
import { PLANE, RUNWAY } from './config.js';

export function createFlightState() {
  return {
    x: RUNWAY.x,
    y: 8.5, // sitting on the runway
    z: RUNWAY.z + RUNWAY.length / 2 - 30, // south end, facing north
    heading: 0, // 0 = north (-z), grows clockwise
    pitch: 0,
    bank: 0,
    speed: 0,
    throttle: 0,
    onGround: true,
    verticalSpeed: 0,
  };
}

/**
 * Advance the flight state one fixed step.
 * input: { pitch: -1..1 (stick back is +), roll: -1..1, throttle: 0..1 }
 * env: { wind: m/s crosswind from the west, heightAt(x, z) }
 * Returns nothing; mutates `state`.
 */
export function stepFlight(state, input, dt, env) {
  const { heightAt, wind } = env;

  // --- Throttle and speed. ---
  state.throttle = input.throttle;
  const targetSpeed = PLANE.minSpeed + (PLANE.maxSpeed - PLANE.minSpeed) * input.throttle;
  const drag = PLANE.drag * state.speed * Math.abs(state.speed) * 0.02;
  const accel = PLANE.accel * input.throttle - drag
    - Math.sin(state.pitch) * 9.8 * 0.55; // climbing bleeds speed
  state.speed += accel * dt;
  if (state.speed < 0) state.speed = 0;
  if (state.speed > PLANE.maxSpeed + 6) state.speed = PLANE.maxSpeed + 6;

  // --- Attitude: the stick moves bank and pitch toward their targets. ---
  const targetBank = input.roll * PLANE.maxBank;
  const targetPitch = input.pitch * PLANE.maxPitch;
  state.bank += (targetBank - state.bank) * Math.min(1, PLANE.rollRate * dt * 2.4);
  state.pitch += (targetPitch - state.pitch) * Math.min(1, PLANE.pitchRate * dt * 2.4);
  // Ease back to level when the stick is centred.
  if (Math.abs(input.roll) < 0.05) state.bank *= Math.max(0, 1 - 0.55 * dt);
  if (Math.abs(input.pitch) < 0.05) state.pitch *= Math.max(0, 1 - 0.7 * dt);

  // --- Heading follows the bank, more at speed. ---
  const turnRate = Math.sin(state.bank) * PLANE.turnAuthority
    * Math.min(1, state.speed / PLANE.cruiseSpeed);
  state.heading += turnRate * dt;

  // --- Height: pitch converts speed into climb; a slow wing sinks. The
  // 0.55 factor is the wing's lift efficiency: a propeller plane climbs at
  // a modest angle, it does not rocket straight up.
  const flying = state.speed > PLANE.minSpeed;
  let verticalSpeed = Math.sin(state.pitch) * state.speed * 0.55;
  if (!flying) verticalSpeed -= PLANE.sinkRate * (1 - state.speed / PLANE.minSpeed);
  if (state.onGround) verticalSpeed = Math.max(0, verticalSpeed);
  state.verticalSpeed = verticalSpeed;

  // --- Position: forward along the heading, plus the crosswind push. ---
  const forwardX = Math.sin(state.heading);
  const forwardZ = -Math.cos(state.heading);
  state.x += forwardX * state.speed * Math.cos(state.pitch) * dt + wind * dt;
  state.z += forwardZ * state.speed * Math.cos(state.pitch) * dt;
  state.y += verticalSpeed * dt;

  // --- Ground: rolling on the runway, or resting on the terrain. ---
  const ground = heightAt(state.x, state.z);
  if (state.y <= ground + 2.2) {
    state.y = ground + 2.2;
    state.onGround = true;
    if (state.speed > 4) {
      // Rolling: friction and the runway keep the nose honest.
      state.speed = Math.max(0, state.speed - 14 * dt);
      state.pitch *= Math.max(0, 1 - 3 * dt);
      state.bank *= Math.max(0, 1 - 3 * dt);
    } else {
      state.speed = 0;
    }
    state.verticalSpeed = 0;
  } else if (state.y > ground + 4) {
    state.onGround = false;
  }
}

export function speedKnots(state) {
  return Math.round(state.speed * 1.94384);
}

export function altitudeFeet(state) {
  return Math.round(Math.max(0, state.y - 6) * 3.28084);
}

export function headingDegrees(state) {
  const degrees = ((state.heading * 180) / Math.PI) % 360;
  return Math.round((degrees + 360) % 360);
}

export function headingCompass(state) {
  const points = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE',
    'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  return points[Math.round(headingDegrees(state) / 22.5) % 16];
}
