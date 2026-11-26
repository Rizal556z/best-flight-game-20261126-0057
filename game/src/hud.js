// Merpati Sky Run — the cockpit: every number and gauge the pilot reads.
// Altitude, speed and heading sit big and lit at the top; a compass tape
// runs across the middle; an artificial horizon, fuel and throttle live at
// the bottom; the title, pause and end screens are overlays this file shows
// and hides. All of it is DOM and 2D canvas over the 3D view.
import { altitudeFeet, headingCompass, headingDegrees, speedKnots } from './physics.js';

export function createHud() {
  const el = (id) => document.getElementById(id);
  const hud = el('hud');
  const altEl = el('hud-alt');
  const spdEl = el('hud-spd');
  const hdgEl = el('hud-hdg');
  const compassCanvas = el('compass');
  const horizonCanvas = el('horizon');
  const fuelBar = el('fuel-fill');
  const fuelText = el('fuel-text');
  const throttleFill = el('throttle-fill');
  const scoreEl = el('hud-score');
  const ringsEl = el('hud-rings');
  const missionEl = el('hud-mission');
  const timerEl = el('hud-timer');
  const targetEl = el('hud-target');
  const toastEl = el('toast');
  const stallEl = el('hud-stall');
  const titleScreen = el('screen-title');
  const pauseScreen = el('screen-pause');
  const endScreen = el('screen-end');
  const endTitle = el('end-title');
  const endLines = el('end-lines');
  const bestEl = el('title-best');
  const compassCtx = compassCanvas.getContext('2d');
  const horizonCtx = horizonCanvas.getContext('2d');
  let toastTimer = 0;

  function drawCompass(heading) {
    const width = compassCanvas.width;
    const height = compassCanvas.height;
    compassCtx.clearRect(0, 0, width, height);
    compassCtx.fillStyle = 'rgba(8, 20, 28, 0.55)';
    compassCtx.fillRect(0, 0, width, height);
    compassCtx.strokeStyle = '#ffb020';
    compassCtx.fillStyle = '#e8f4ff';
    compassCtx.font = 'bold 15px monospace';
    compassCtx.textAlign = 'center';
    compassCtx.textBaseline = 'middle';
    // 4 degrees per pixel; the centre mark is the current heading.
    const pxPerDegree = 2.4;
    for (let offset = -Math.ceil(width / 2 / pxPerDegree); offset <= Math.ceil(width / 2 / pxPerDegree); offset += 5) {
      const degrees = (Math.round(heading) + offset + 360) % 360;
      const x = width / 2 + offset * pxPerDegree;
      const major = degrees % 30 === 0;
      compassCtx.strokeStyle = major ? '#ffb020' : 'rgba(232, 244, 255, 0.5)';
      compassCtx.beginPath();
      compassCtx.moveTo(x, major ? 4 : 12);
      compassCtx.lineTo(x, height - 8);
      compassCtx.stroke();
      if (major) {
        const label = degrees === 0 ? 'N' : degrees === 90 ? 'E' : degrees === 180 ? 'S' : degrees === 270 ? 'W' : String(degrees).padStart(3, '0');
        compassCtx.fillText(label, x, height / 2 + 2);
      }
    }
    // Centre caret.
    compassCtx.fillStyle = '#ffb020';
    compassCtx.beginPath();
    compassCtx.moveTo(width / 2 - 7, 2);
    compassCtx.lineTo(width / 2 + 7, 2);
    compassCtx.lineTo(width / 2, 10);
    compassCtx.fill();
  }

  function drawHorizon(pitch, bank) {
    const width = horizonCanvas.width;
    const height = horizonCanvas.height;
    const ctx = horizonCtx;
    ctx.save();
    ctx.clearRect(0, 0, width, height);
    ctx.beginPath();
    ctx.arc(width / 2, height / 2, Math.min(width, height) / 2 - 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(width / 2, height / 2);
    ctx.rotate(-bank);
    const pitchOffset = (pitch * 180) / Math.PI * 1.1;
    ctx.fillStyle = '#3f8fd2';
    ctx.fillRect(-width, -height + pitchOffset, width * 2, height);
    ctx.fillStyle = '#7a5230';
    ctx.fillRect(-width, pitchOffset, width * 2, height);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-width, pitchOffset);
    ctx.lineTo(width, pitchOffset);
    ctx.stroke();
    ctx.restore();
    // Fixed wings of the little plane.
    ctx.strokeStyle = '#ffb020';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(width / 2 - 34, height / 2);
    ctx.lineTo(width / 2 - 10, height / 2);
    ctx.moveTo(width / 2 + 10, height / 2);
    ctx.lineTo(width / 2 + 34, height / 2);
    ctx.stroke();
    ctx.fillStyle = '#ffb020';
    ctx.beginPath();
    ctx.arc(width / 2, height / 2, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  /** Refresh every live number from the flight state and the world. */
  function update(state, world) {
    if (!world || world.screen !== 'play') return;
    altEl.textContent = String(altitudeFeet(state)).padStart(5, '0');
    spdEl.textContent = String(speedKnots(state));
    const degrees = headingDegrees(state);
    hdgEl.textContent = `${String(degrees).padStart(3, '0')}° ${headingCompass(state)}`;
    drawCompass(degrees);
    drawHorizon(state.pitch, state.bank);
    fuelBar.style.width = `${Math.max(0, world.fuel)}%`;
    fuelBar.classList.toggle('low', world.fuel < 25);
    fuelText.textContent = `FUEL ${Math.ceil(world.fuel)}%`;
    throttleFill.style.width = `${Math.round(state.throttle * 100)}%`;
    scoreEl.textContent = String(world.score);
    ringsEl.textContent = `${world.ringsPassed} / ${world.rings.length}`;
    missionEl.textContent = world.mission.name;
    if (world.mission.timeLimit > 0) {
      const left = Math.max(0, world.mission.timeLimit - world.elapsed);
      const minutes = Math.floor(left / 60);
      const seconds = Math.floor(left % 60);
      timerEl.textContent = `⏱ ${minutes}:${String(seconds).padStart(2, '0')}`;
      timerEl.classList.toggle('urgent', left < 30);
    } else {
      timerEl.textContent = '';
    }
    const ring = world.nextRing;
    if (ring) {
      const dx = ring.x - state.x;
      const dz = ring.z - state.z;
      const distance = Math.round(Math.hypot(dx, ring.y - state.y, dz));
      const bearing = (Math.atan2(dx, -dz) * 180) / Math.PI;
      let relative = ((bearing - degrees + 540) % 360) - 180;
      const arrow = relative < -120 ? '◀◀' : relative < -30 ? '◀' : relative > 120 ? '▶▶' : relative > 30 ? '▶' : '▲';
      targetEl.textContent = `RING ${world.ringsPassed + 1}  ${arrow}  ${distance}m`;
    } else {
      targetEl.textContent = world.mission.landToFinish ? 'ALL RINGS CLEAR — LAND ON THE RUNWAY' : '';
    }
    stallEl.classList.toggle('show', world.flying === false && state.speed < 30 && !state.onGround);
    if (toastTimer > 0) {
      toastTimer -= 1;
      if (toastTimer === 0) toastEl.classList.remove('show');
    }
  }

  function toast(message, kind = '') {
    toastEl.textContent = message;
    toastEl.className = `show ${kind}`;
    toastTimer = 150; // ~2.5 s at 60 fps
  }

  function showScreen(name) {
    hud.classList.toggle('hidden', name !== 'play');
    titleScreen.classList.toggle('hidden', name !== 'title');
    pauseScreen.classList.toggle('hidden', name !== 'pause');
    endScreen.classList.toggle('hidden', name !== 'end');
  }

  function showEnd(title, lines) {
    endTitle.textContent = title;
    endLines.innerHTML = lines.map((line) => `<div>${line}</div>`).join('');
    showScreen('end');
  }

  function setBest(best) {
    bestEl.textContent = best > 0 ? `BEST SORTIE: ${best} PTS` : 'NO SORTIES FLOWN YET — MAKE THE FIRST ONE COUNT';
  }

  return { update, toast, showScreen, showEnd, setBest };
}
