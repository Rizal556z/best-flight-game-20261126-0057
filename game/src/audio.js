// Merpati Sky Run — every sound is synthesised with WebAudio: an engine
// drone that follows the throttle, wind that follows the speed, a chime for
// a ring, a thud for a landing and a crunch for a crash. No audio files.
export function createAudio() {
  let context = null;
  let engineOsc = null;
  let engineGain = null;
  let windSource = null;
  let windGain = null;
  let windFilter = null;
  let muted = false;

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      context = new AudioContext();
    } catch {
      return false;
    }
    // Engine: two detuned sawtooths through a low-pass, quiet at idle.
    engineOsc = context.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 55;
    const engineOsc2 = context.createOscillator();
    engineOsc2.type = 'sawtooth';
    engineOsc2.frequency.value = 55.7;
    engineGain = context.createGain();
    engineGain.gain.value = 0;
    const engineFilter = context.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineOsc.connect(engineFilter);
    engineOsc2.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(context.destination);
    engineOsc.start();
    engineOsc2.start();

    // Wind: looped white noise through a band-pass.
    const length = context.sampleRate * 2;
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    windSource = context.createBufferSource();
    windSource.buffer = buffer;
    windSource.loop = true;
    windFilter = context.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 500;
    windFilter.Q.value = 0.6;
    windGain = context.createGain();
    windGain.gain.value = 0;
    windSource.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(context.destination);
    windSource.start();
    return true;
  }

  function resume() {
    if (context && context.state === 'suspended') context.resume().catch(() => {});
  }

  /** Called every frame while flying: throttle 0..1, speed m/s. */
  function update(throttle, speed, flying) {
    if (!context || muted) return;
    resume();
    const now = context.currentTime;
    engineOsc.frequency.setTargetAtTime(48 + throttle * 70, now, 0.1);
    engineGain.gain.setTargetAtTime(flying ? 0.05 + throttle * 0.075 : 0.02, now, 0.15);
    windGain.gain.setTargetAtTime(Math.min(0.12, speed * 0.0016), now, 0.2);
    windFilter.frequency.setTargetAtTime(350 + speed * 9, now, 0.2);
  }

  function blip(frequency, duration, type, volume, when = 0) {
    if (!context || muted) return;
    const now = context.currentTime + when;
    const osc = context.createOscillator();
    osc.type = type;
    osc.frequency.value = frequency;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(context.destination);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  function ringChime(perfect) {
    ensure();
    resume();
    blip(880, 0.5, 'sine', 0.22);
    blip(1318, 0.6, 'sine', 0.16, 0.07);
    if (perfect) blip(1760, 0.7, 'sine', 0.14, 0.14);
  }

  function thud() {
    ensure();
    resume();
    blip(70, 0.35, 'triangle', 0.3);
  }

  function crashSound() {
    ensure();
    resume();
    blip(90, 0.9, 'sawtooth', 0.3);
    blip(55, 1.1, 'square', 0.18, 0.05);
  }

  function fanfare() {
    ensure();
    resume();
    [523, 659, 784, 1046].forEach((frequency, i) => blip(frequency, 0.55, 'triangle', 0.18, i * 0.13));
  }

  function toggleMute() {
    muted = !muted;
    if (context) {
      engineGain.gain.value = 0;
      windGain.gain.value = 0;
    }
    return muted;
  }

  return {
    ensure, resume, update, ringChime, thud, crashSound, fanfare, toggleMute,
    get muted() { return muted; },
  };
}
