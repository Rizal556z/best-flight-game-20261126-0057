// Merpati Sky Run — keyboard and mouse. Arrows fly the plane, W/S work the
// throttle, the mouse steers by where it sits on the screen, and Space or a
// click confirms. The input object only reports; the world decides.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_RESTART = 8;
export const ACTION_MISSION_1 = 16;
export const ACTION_MISSION_2 = 32;
export const ACTION_MISSION_3 = 64;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let mouseX = 0; // -1..1 across the canvas
  let mouseY = 0; // -1..1 down the canvas
  let mouseSeen = false;
  let mouseDown = false;
  let throttle = 0;

  function onKeyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Space' || event.code === 'Enter') actions |= ACTION_CONFIRM;
    if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
    if (event.code === 'KeyM') actions |= ACTION_MUTE;
    if (event.code === 'KeyR') actions |= ACTION_RESTART;
    if (event.code === 'Digit1') actions |= ACTION_MISSION_1;
    if (event.code === 'Digit2') actions |= ACTION_MISSION_2;
    if (event.code === 'Digit3') actions |= ACTION_MISSION_3;
  }
  function onKeyUp(event) {
    keys.delete(event.code);
  }
  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouseX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    mouseY = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    mouseSeen = true;
  }
  function onMouseDown() {
    mouseDown = true;
    actions |= ACTION_CONFIRM;
  }
  function onMouseUp() {
    mouseDown = false;
  }
  function onBlur() {
    keys.clear();
    mouseDown = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  /** Stick position this frame: -1..1 pitch (up is +) and roll (right is +). */
  function stick() {
    let pitch = 0;
    let roll = 0;
    if (keys.has('ArrowUp')) pitch += 1;
    if (keys.has('ArrowDown')) pitch -= 1;
    if (keys.has('ArrowLeft')) roll -= 1;
    if (keys.has('ArrowRight')) roll += 1;
    // The mouse steers too, once it has moved: left/right banks, up/down pitches.
    if (mouseSeen && !mouseDown) {
      roll += Math.max(-1, Math.min(1, mouseX * 1.4));
      pitch += Math.max(-1, Math.min(1, -mouseY * 1.4));
    }
    return {
      pitch: Math.max(-1, Math.min(1, pitch)),
      roll: Math.max(-1, Math.min(1, roll)),
    };
  }

  /** Throttle 0..1, eased toward what the keys ask for. */
  function readThrottle(dt) {
    let target = throttle;
    if (keys.has('KeyW')) target = Math.min(1, throttle + 0.9 * dt);
    if (keys.has('KeyS')) target = Math.max(0, throttle - 0.9 * dt);
    if (keys.has('ShiftLeft') || keys.has('ShiftRight')) target = 1;
    if (keys.has('ControlLeft') || keys.has('ControlRight')) target = 0;
    throttle = target;
    return throttle;
  }

  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }

  function destroy() {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
    canvas.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('mouseup', onMouseUp);
  }

  return { stick, readThrottle, takeActions, destroy };
}
