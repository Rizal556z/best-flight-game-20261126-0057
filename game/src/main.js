// Merpati Sky Run — boot and the one loop. Input is read every frame, the
// world advances in fixed 1/60 s steps, the renderer paints what is there.
// The game moves between four screens: title, play, paused and end.
//
// ?seed=N fixes the islands and the rings. ?shot=start|play|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createTerrain } from './terrain.js';
import { createAircraft } from './aircraft.js';
import { createWorld, SCREEN_END, SCREEN_PAUSE, SCREEN_PLAY, SCREEN_TITLE } from './world.js';
import { createRenderer } from './render.js';
import { createHud } from './hud.js';
import { createAudio } from './audio.js';
import {
  ACTION_CONFIRM, ACTION_MISSION_1, ACTION_MISSION_2, ACTION_MISSION_3,
  ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput,
} from './input.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const random = createRandom(seed);
const terrain = createTerrain(random);
const audio = createAudio();
const hud = createHud();
const world = createWorld(random, terrain, audio, hud);
const renderer = createRenderer(canvas);
renderer.scene.add(terrain.group);
renderer.setClouds(terrain.clouds);
renderer.setAircraft(createAircraft());
renderer.setRingMeshes(world.attachRings(renderer.scene));
hud.setBest(world.best);

// Screen readers (and anyone watching the page's text) hear the changes.
function announce(message) {
  status.textContent = message;
}

function reattachRings() {
  renderer.setRingMeshes(world.attachRings(renderer.scene));
}

function runShot(name) {
  const staged = stageShot(name, world);
  reattachRings();
  hud.showScreen(staged.screen);
  if (staged.screen === 'title') hud.setBest(world.best);
  // The chase camera eases toward the plane over many frames: draw once with
  // a long step first, which snaps it to the plane, then paint a few frames
  // so the frame is settled before the screenshot is taken.
  renderer.draw(world.state, world, 1, 0);
  let painted = 0;
  let time = 0;
  function paint() {
    time += STEP;
    if (staged.screen === 'play') hud.update(world.state, world);
    renderer.draw(world.state, world, STEP, time);
    painted += 1;
    if (painted < 4) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let accumulator = 0;
  let last = performance.now();
  let time = 0;

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      hud.toast(muted ? 'SOUND OFF' : 'SOUND ON', 'info');
    }
    if (actions & ACTION_RESTART && world.screen === SCREEN_PLAY) {
      world.startGame();
      announce('Restarted.');
      return;
    }
    if (world.screen === SCREEN_TITLE) {
      if (actions & ACTION_MISSION_1) { world.selectMission(0); reattachRings(); announce('Ring Run selected.'); }
      if (actions & ACTION_MISSION_2) { world.selectMission(1); reattachRings(); announce('Island Hop selected.'); }
      if (actions & ACTION_MISSION_3) { world.selectMission(2); reattachRings(); announce('Storm Run selected.'); }
      if (actions & ACTION_CONFIRM) {
        audio.ensure();
        audio.resume();
        world.startGame();
        announce(`Flying ${world.mission.name}.`);
      }
    } else if (world.screen === SCREEN_PLAY) {
      if (actions & ACTION_PAUSE) {
        world.pause();
        announce('Paused.');
      }
    } else if (world.screen === SCREEN_PAUSE) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        world.resume();
        announce('Flying.');
      }
    } else if (world.screen === SCREEN_END) {
      if (actions & ACTION_CONFIRM) {
        world.startGame();
        announce(`Flying ${world.mission.name} again.`);
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const delta = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    time += delta;
    handleActions();
    if (world.screen === SCREEN_PLAY) {
      accumulator += delta;
      while (accumulator >= STEP && world.screen === SCREEN_PLAY) {
        const stick = input.stick();
        const throttle = input.readThrottle(STEP);
        world.step(STEP, { pitch: stick.pitch, roll: stick.roll, throttle });
        accumulator -= STEP;
      }
      audio.update(world.state.throttle, world.state.speed, world.flying);
    } else {
      accumulator = 0;
    }
    hud.update(world.state, world);
    renderer.draw(world.state, world, delta, time);
  }

  // Leaving the tab pauses a running game rather than letting it fly unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && world.screen === SCREEN_PLAY) {
      world.pause();
      announce('Paused.');
    }
  });

  announce('Merpati Sky Run. Press Enter or click to fly.');
  requestAnimationFrame(frame);
}

// A handle for play-testing: the state the tests read, nothing the game needs.
window.__merpati = {
  world,
  renderer,
  get state() { return world.state; },
  get screen() { return world.screen; },
  seed,
};

if (shot) runShot(shot);
else runGame();
