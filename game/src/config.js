// Merpati Sky Run — shared tuning numbers and mission definitions.
// One job: every number the flight model, the world and the HUD agree on.
export const STEP = 1 / 60;

export const WORLD = {
  size: 5200, // metres across the island chain, centred on (0, 0)
  seaLevel: 0,
  maxHeight: 260,
};

export const PLANE = {
  minSpeed: 26, // m/s: below this the wing stops flying and the plane sinks
  maxSpeed: 95, // m/s at full throttle, level flight
  cruiseSpeed: 58,
  accel: 22, // m/s^2 at full throttle
  drag: 0.12, // quadratic-ish drag factor; level flight tops out near maxSpeed
  climbRate: 9, // m/s of climb at full power, level pitch
  sinkRate: 7, // m/s of sink with no power
  rollRate: 1.9, // rad/s at full stick
  pitchRate: 1.1, // rad/s at full stick
  maxBank: 1.15, // rad of bank the stick can hold
  maxPitch: 0.4, // rad of pitch the stick can hold
  turnAuthority: 0.55, // how much bank turns the nose
  startSpeed: 30,
  fuelCapacity: 100,
  fuelBurn: 0.22, // units per second at full throttle: a full tank flies ~7 min
  fuelBurnIdle: 0.06,
  crashSpeed: 34, // hitting terrain faster than this ends the sortie
};

export const RING = {
  radius: 26,
  score: 100,
  perfectBonus: 50, // flying through the centre third of the ring
  count: 10,
};

export const RUNWAY = {
  x: 0,
  z: 620,
  heading: 0, // runway points north (-z)
  length: 420,
  width: 34,
};

// Three sorties, three different goals. The title screen lists them by number key.
export const MISSIONS = [
  {
    id: 'ring-run',
    name: 'RING RUN',
    tagline: 'Ten rings around Merpati Island. Clean flying, no hurry.',
    rings: 10,
    wind: 0,
    fuel: 100,
    timeLimit: 0, // no clock
    spread: 1.0,
    description: 'Fly every ring in order. Centre hits pay a bonus.',
  },
  {
    id: 'island-hop',
    name: 'ISLAND HOP',
    tagline: 'Twelve rings across the whole chain — then bring her home.',
    rings: 12,
    wind: 3,
    fuel: 100,
    timeLimit: 0,
    spread: 1.6,
    landToFinish: true,
    description: 'Clear the rings, then land on the runway to finish the sortie.',
  },
  {
    id: 'storm-run',
    name: 'STORM RUN',
    tagline: 'Fourteen rings, a crosswind, and a clock that will not wait.',
    rings: 14,
    wind: 7,
    fuel: 100,
    timeLimit: 240, // seconds
    spread: 1.35,
    description: 'Beat the clock through fourteen rings in a stiff crosswind.',
  },
];

export const SCORE = {
  ring: 100,
  perfect: 50,
  landing: 250,
  landingBonusPerFuel: 2, // +2 per unit of fuel left when landing to finish
  timeBonusPerSecond: 5, // storm run: seconds left on the clock
};

export const BEST_KEY = 'merpati-sky-run-best';
