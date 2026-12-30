// "Seed" (uVariant, in Overall Look): every number is another version of the same look, and the same
// number always gives the same one. 0 is the look as it was made.
//
// It uses what the life cycle has for its new lives (src/lifeCycle.js):
// - uLifeKind, which the shaders add to whatever decides where things stand,
// - and slider steps on top of the sliders, below. Only shapes and layout: colors stay as they were picked,
//   and choices (which shape, which pattern) stay what the menu says.
// Simulations start over from the seed: seededRandom() in place of Math.random.
import { gene } from './lifeCycle.js';

export const SEED_KEY = 'uVariant';
/** The old picture fades out over the new one in this many seconds. */
export const SEED_BLEND = 0.6;

/** At most this many slider steps up or down. A visual that is missing here has all its variety in its shader or simulation. */
export const SEED_STEPS = {
  spocks: { uWidth: 24, uHeight: 24, uScaleY: 12, uScaleZ: 12, uMyTime: 2, uRotate: 12 },
  spiro: { uTwist: 18, uComplexity: 15, uPointSize: 10 },
  kaleido: { uSegments: 3, uRingCount: 3, uLineSpacing: 18, uWarp: 22, uShapeMorph: 25, uMirrorAngle: 40, uCenterSize: 14 },
  flow: { uNoiseScale: 22, uFieldScale: 10, uShapeSize: 14, uSizeSpread: 30 },
  metaballs: { uBallCount: 2, uWarp: 20 },
  wormhole: { uChevrons: 3, uRingSize: 22, uRingWidth: 20, uSwirl: 22 },
  layers: { uLayerScale: 25, uMix: 18 },
  ribbons: { uShapeWaves: 16, uShapeCurl: 18, uAngle: 14 },
  starspin: { uArms: 25, uTwist: 20, uWobble: 22 },
  mandala: { uPetals: 5, uRings: 2, uDetail: 35, uLineWidth: 12 },
  lace: { uWeavePetals: 6, uWeaveRings: 1, uThreads: 4, uSwirlTwist: 25 },
  knot: { uLoops: 2, uWinds: 4, uPetalDepth: 45, uCord: 12 },
  gears: { uTeeth: 8, uGearSize: 20, uGearCount: 18 },
  marble: { uStirrers: 3, uStirSize: 20, uStripes: 18 },
  skygarden: { uIslandSize: 10, uGreenery: 12 },
  sunwindow: { uSunPetals: 7, uRayPanes: 5, uWhiplash: 30, uSunSize: 14 },
  gardentown: { uPlotSize: 12, uWaterways: 18 },
  landscape: { uRidgeRough: 22, uRidgeHeight: 14 },
  city: { uSkylineWidth: 20, uSkylineHeight: 14 },
  water: { uShoreWaveSize: 26 },
  aurora: { uCurtains: 1, uCurtainRays: 20 },
  jelly: { uFrills: 25, uTentacleLength: 22, uBellSize: 12 },
  blocks: { uBlocksUneven: 30 },
  cave: { uCrystals: 12 },
  mirrors: { uLampCount: 2, uLampSize: 14 },
  orb: { uDetail: 28, uWarp: 30, uNoise: 40 },
  fireworks: { uBurstSize: 10 },
  fractals: { uArms: 2, uBands: 15 },
  illusions: { uDensity: 26, uIllusionsTurn: 18 },
  particles: { uGrainSwirl: 25, uGrainForce: 18, uGrainMix: 20, uParticlesArms: 2, uParticlesWind: 18 },
  rain: { uLightSize: 18, uLightCount: 18 },
  smoke: { uPuffSize: 14, uCurl: 22 },
  spectrum: { uBarCount: 18, uGap: 22, uRound: 35 },
  tunnel: { uDetail: 25, uWarp: 18, uTwist: 20 },
  frost: { uIceBranch: 18, uIceTwigs: 22 },
  gem: { uVariety: 22, uFan: 18, uCorners: 18 },
  reaction: { uMorph: 18 },
};

/** Slider steps to add for this seed, by setting. ui: the slider values without it. */
export function seedSteps(visual, seed, specs, ui) {
  const out = {};
  if (!seed) return out;
  for (const [key, reach] of Object.entries(SEED_STEPS[visual] ?? {})) {
    const spec = specs[key];
    if (!spec) continue;
    const now = Number(ui[key] ?? spec.value);
    const r = gene(seed / 1000, key) * 2 - 1;
    // At least a third of the way, or nobody would see it.
    let steps = (r < 0 ? -1 : 1) * (0.35 + 0.65 * Math.abs(r)) * reach;
    if (spec.kind === 'count') steps = Math.sign(steps) * Math.max(1, Math.round(Math.abs(steps)));
    // No room on this side: go the other way.
    if (now + steps > spec.max || now + steps < spec.min) steps = -steps;
    out[key] = steps;
  }
  return out;
}

/**
 * The numbers for one simulation, in place of Math.random. `round` counts its fresh starts, so a new life
 * doesn't grow the same again. Seed 0 is Math.random itself: every start is another one.
 */
export function seededRandom(seed, round = 0) {
  if (!seed) return Math.random;
  let state = Math.imul(seed * 7919 + round * 104729 + 1, 2654435761) | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
