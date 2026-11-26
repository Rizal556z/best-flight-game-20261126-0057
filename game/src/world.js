// Merpati Sky Run — the sortie: screens, missions, fuel, scoring, crashes
// and landings. The flight model moves the plane; this file decides what
// that means: a ring is a score, a runway is a refuel or a finish, the sea
// and the mountains are the end of the day.
import { MISSIONS, PLANE, RUNWAY, SCORE, STEP, BEST_KEY } from './config.js';
import { createFlightState, stepFlight } from './physics.js';
import { checkRingPass, createRingCourse, createRingMeshes, nextRing, ringsCleared } from './rings.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSE = 'pause';
export const SCREEN_END = 'end';

export function createWorld(random, terrain, audio, hud) {
  const state = createFlightState();
  let screen = SCREEN_TITLE;
  let missionIndex = 0;
  let mission = MISSIONS[0];
  let rings = [];
  let ringGroup = null;
  let score = 0;
  let fuel = PLANE.fuelCapacity;
  let elapsed = 0;
  let ringsPassed = 0;
  let best = readBest();
  let endReason = '';
  let endLines = [];
  let previous = { x: state.x, y: state.y, z: state.z };
  let wasOnGround = true;

  function readBest() {
    try {
      return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
    } catch {
      return 0;
    }
  }

  function saveBest(value) {
    try {
      window.localStorage.setItem(BEST_KEY, String(value));
    } catch {
      // Storage can be off: the best then lasts this visit only.
    }
  }

  function buildMission(index) {
    missionIndex = index;
    mission = MISSIONS[index];
    rings = createRingCourse(random, mission, terrain.heightAt);
    return rings;
  }

  function attachRings(scene) {
    if (ringGroup) scene.remove(ringGroup);
    const built = createRingMeshes(rings);
    ringGroup = built.group;
    scene.add(ringGroup);
    return built.meshes;
  }

  function startGame() {
    Object.assign(state, createFlightState());
    fuel = mission.fuel;
    score = 0;
    elapsed = 0;
    ringsPassed = 0;
    endReason = '';
    endLines = [];
    previous = { x: state.x, y: state.y, z: state.z };
    wasOnGround = true;
    screen = SCREEN_PLAY;
    hud.showScreen(SCREEN_PLAY);
    hud.toast(`${mission.name} — FLY THE RINGS`, 'info');
  }

  function selectMission(index) {
    buildMission(index);
    hud.setBest(best);
  }

  function finish(reason, title, lines) {
    endReason = reason;
    endLines = lines;
    screen = SCREEN_END;
    if (score > best) {
      best = score;
      saveBest(best);
    }
    hud.setBest(best);
    hud.showEnd(title, [...lines, `BEST SORTIE: ${best} PTS`, 'Press SPACE or click to fly again — 1 / 2 / 3 picks a mission']);
  }

  function onRunway() {
    return Math.abs(state.x - RUNWAY.x) < RUNWAY.width / 2 + 8
      && Math.abs(state.z - RUNWAY.z) < RUNWAY.length / 2 + 8;
  }

  function handleLanding(impactSpeed) {
    audio.thud();
    if (ringsCleared(rings) && mission.landToFinish) {
      const fuelBonus = Math.round(fuel * SCORE.landingBonusPerFuel);
      score += SCORE.landing + fuelBonus;
      audio.fanfare();
      finish('complete', 'SORTIE COMPLETE — WELCOME HOME',
        [`RINGS: ${ringsPassed} × ${SCORE.ring} = ${ringsPassed * SCORE.ring} PTS`,
         `LANDING BONUS: ${SCORE.landing} PTS`, `FUEL LEFT: ${Math.ceil(fuel)}% → +${fuelBonus} PTS`,
         `TOTAL SCORE: ${score} PTS`]);
      return;
    }
    if (ringsCleared(rings)) return; // already finished at the last ring
    // A runway stop mid-mission is a refuel, not an ending.
    if (state.speed < 2 && fuel < PLANE.fuelCapacity) {
      fuel = PLANE.fuelCapacity;
      score += 50;
      hud.toast('REFUELLED ON THE RUNWAY  +50', 'info');
    }
  }

  function handleGroundContact(impactVerticalSpeed, impactSpeed) {
    const ground = terrain.heightAt(state.x, state.z);
    if (onRunway()) {
      if (impactVerticalSpeed < -14 || impactSpeed > 55) {
        crash(`HARD LANDING — ${Math.round(impactSpeed * 1.94)} KT ON THE RUNWAY`);
      } else {
        handleLanding(impactSpeed);
      }
      return;
    }
    if (ground <= 1) {
      crash('DITCHED IN THE SEA');
      return;
    }
    if (impactVerticalSpeed < -9 || impactSpeed > 30) {
      crash(`TERRAIN STRIKE — ${Math.round(impactSpeed * 1.94)} KT INTO THE HILLSIDE`);
      return;
    }
    // A gentle stop in a field: the sortie is over, the pilot walks home.
    audio.thud();
    finish('landed', 'FORCED LANDING',
      [`You put her down in a field, wheels up and pride intact.`,
       `RINGS: ${ringsPassed} × ${SCORE.ring} = ${ringsPassed * SCORE.ring} PTS`,
       `TOTAL SCORE: ${score} PTS`]);
  }

  function crash(message) {
    audio.crashSound();
    finish('crashed', 'CRASHED', [message,
      `RINGS: ${ringsPassed} × ${SCORE.ring} = ${ringsPassed * SCORE.ring} PTS`,
      `TOTAL SCORE: ${score} PTS`]);
  }

  function step(dt, input) {
    if (screen !== SCREEN_PLAY) return;
    elapsed += dt;

    // Fuel: the engine drinks with the throttle; empty means gliding.
    const burn = (PLANE.fuelBurnIdle + state.throttle * PLANE.fuelBurn) * dt;
    fuel = Math.max(0, fuel - burn);
    const effectiveThrottle = fuel <= 0 ? 0 : input.throttle;

    const impactVerticalSpeed = state.verticalSpeed;
    const impactSpeed = state.speed;
    previous = { x: state.x, y: state.y, z: state.z };
    stepFlight(state, { pitch: input.pitch, roll: input.roll, throttle: effectiveThrottle }, dt, {
      heightAt: terrain.heightAt,
      wind: mission.wind,
    });

    // Rings: only the next one counts, and only once.
    const ring = nextRing(rings);
    if (ring) {
      const result = checkRingPass(ring, state, previous);
      if (result) {
        ringsPassed += 1;
        const gained = SCORE.ring + (result === 'perfect' ? SCORE.perfect : 0);
        score += gained;
        audio.ringChime(result === 'perfect');
        hud.toast(result === 'perfect' ? `PERFECT CENTRE  +${gained}` : `RING ${ringsPassed}  +${SCORE.ring}`, 'good');
        // Dim the ring that was just flown.
        if (ringGroup) {
          const mesh = ringGroup.children.find((child) => child.userData.ring === ring);
          if (mesh) mesh.material.opacity = 0.12;
        }
        if (ringsCleared(rings) && !mission.landToFinish) {
          let lines = [`RINGS: ${ringsPassed} × ${SCORE.ring} = ${ringsPassed * SCORE.ring} PTS`];
          if (mission.timeLimit > 0) {
            const timeLeft = Math.max(0, mission.timeLimit - elapsed);
            const timeBonus = Math.round(timeLeft * SCORE.timeBonusPerSecond);
            score += timeBonus;
            lines.push(`TIME LEFT: ${Math.round(timeLeft)}s → +${timeBonus} PTS`);
          }
          lines.push(`TOTAL SCORE: ${score} PTS`);
          audio.fanfare();
          finish('complete', 'SORTIE COMPLETE', lines);
          return;
        }
      }
    }

    // Ground contact: the moment the wheels (or the belly) meet the earth.
    if (state.onGround && !wasOnGround) {
      handleGroundContact(impactVerticalSpeed, impactSpeed);
      if (screen !== SCREEN_PLAY) return;
    }
    wasOnGround = state.onGround;

    // The clock, for the storm run.
    if (mission.timeLimit > 0 && elapsed >= mission.timeLimit) {
      finish('time-up', 'OUT OF TIME',
        [`The clock ran out with ${rings.length - ringsPassed} rings still to fly.`,
         `RINGS: ${ringsPassed} × ${SCORE.ring} = ${ringsPassed * SCORE.ring} PTS`,
         `TOTAL SCORE: ${score} PTS`]);
      return;
    }

    // Out of fuel on the ground with nowhere to go.
    if (fuel <= 0 && state.onGround && state.speed < 2 && !onRunway()) {
      finish('landed', 'OUT OF FUEL',
        [`She glided down with dry tanks and stopped where she stopped.`,
         `RINGS: ${ringsPassed} × ${SCORE.ring} = ${ringsPassed * SCORE.ring} PTS`,
         `TOTAL SCORE: ${score} PTS`]);
    }
  }

  function pause() {
    if (screen !== SCREEN_PLAY) return;
    screen = SCREEN_PAUSE;
    hud.showScreen(SCREEN_PAUSE);
  }

  function resume() {
    if (screen !== SCREEN_PAUSE) return;
    screen = SCREEN_PLAY;
    hud.showScreen(SCREEN_PLAY);
  }

  function toTitle() {
    screen = SCREEN_TITLE;
    hud.showScreen(SCREEN_TITLE);
    hud.setBest(best);
  }

  // The first mission is built at boot so the title screen shows its rings.
  buildMission(0);

  return {
    state,
    get screen() { return screen; },
    get mission() { return mission; },
    get missionIndex() { return missionIndex; },
    get rings() { return rings; },
    get nextRing() { return nextRing(rings); },
    get score() { return score; },
    get fuel() { return fuel; },
    get elapsed() { return elapsed; },
    get ringsPassed() { return ringsPassed; },
    get best() { return best; },
    get endReason() { return endReason; },
    get endLines() { return endLines; },
    get flying() { return state.speed > 26; },
    get groundHeightAt() { return terrain.heightAt; },
    startGame, selectMission, attachRings, step, pause, resume, toTitle, finish,
  };
}
