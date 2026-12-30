// "Life cycle": a visual grows, blooms, gets old, rests and starts again as a new one, instead of
// moving the same way for ever. Off at its normal value, so every look stays as it was saved.
//
// One clock (LifeCycle, kept by Visualizer.js) runs through a life and gives out six numbers. A visual
// takes part in one or both of two ways:
// - in its shader: put LIFE_GLSL in it and draw less of itself while it is young or old, with
//   lifePart(). These numbers are built into the shader as "fully grown" while the life cycle is off,
//   so they cost nothing then.
// - in STORIES below: which sliders are lower while it is small, higher in bloom, or change when it is
//   old, counted in slider steps on top of what the sliders say. Never put a slider here that the
//   shader multiplies by the time (a turning speed): the picture would swing round.
//
// Clicks feed it (feed), and in some visuals they plant something that lives on until this life ends.
// Everything that happens is told to whoever listens (on), for example for sound.

/** Where in a life (0-1) each stage starts. */
const STAGES = [
  ['seed', 0],
  ['growing', 0.05],
  ['blooming', 0.42],
  ['old', 0.7],
  ['resting', 0.94],
];
export const STAGE_NAMES = STAGES.map(([name]) => name);
const STAGE_START = Object.fromEntries(STAGES);

const STAGE_TEXT = { seed: 'a seed', growing: 'growing', blooming: 'in full bloom', old: 'getting old', resting: 'resting' };

export const MAX_PLANTS = 12; // the size of uLifePlants in the shaders
const FEED_STEP = 0.02; // the part of a life one click is worth
const FEED_MOST = 0.07; // clicks in a row don't add up to more than this at once
const FEED_SECONDS = 1.6; // it is taken up in about this time
export const START_AGE = 0.16; // where a life starts that was just switched on, or in a visual that was just picked
export const SHOW_LIFE_FROM = 0.09; // in a show, where every visual is there for one life: past the first seconds with hardly anything on screen
const HURRY = 0.12; // lives a second, for nextStage()
const STRENGTH_SECONDS = 1.2;
/** Old things can be brought back into bloom with clicks, but not for ever. */
const EXTRA_BLOOM = 0.6; // of a life
export const REBIRTH_BLEND = 2; // seconds

/**
 * uLifeOn: 1 while a life is going on. The rest is 0-1:
 * uLifeGrow: how far it has grown (stays 1 afterwards). uLifeOld: how far it has withered.
 * uLifeBloom: 1 in full bloom. uLifeTired: old and pale; back to 0 before the end.
 * uLifeSeed: a number of this life alone, to make each one different.
 * uLifeKind: 0 in the first life, a whole number up to 97 in the ones after it. Add it to whatever
 * decides where things stand (a hash, the time), and every new life has another layout. The Seed slider
 * (src/seed.js) uses it too, also while there is no life cycle.
 * lifePart(born, gone): how much there is of one part of the picture. born 0 comes first and 1 last;
 * gone 0 is lost first and 1 last.
 * lifeBorn and lifeGone are its two halves.
 * uLifePlants[i]: what clicks have planted. xy as in uTaps (src/taps.js), z = how grown it is, w = its own random number.
 */
export const LIFE_GLSL = `
uniform float uLifeOn;
uniform float uLifeGrow;
uniform float uLifeOld;
uniform float uLifeBloom;
uniform float uLifeTired;
uniform float uLifeSeed;
uniform float uLifeKind;
float lifeBorn(float order) {
  float from = clamp(order, 0.0, 1.0) * 0.72;
  return smoothstep(from, from + 0.28, uLifeGrow);
}
float lifeGone(float order) {
  float from = clamp(order, 0.0, 1.0) * 0.72;
  return smoothstep(from, from + 0.28, uLifeOld);
}
float lifePart(float born, float gone) {
  return uLifeOn < 0.5 ? 1.0 : lifeBorn(born) * (1.0 - lifeGone(gone));
}
`;
/**
 * After LIFE_GLSL. Petals or leaves that come loose while it gets old and sail down. p: from the middle, in picture
 * heights; spread: how far out they start; size: of one petal. Returns how much there is, and a random number.
 */
export const FALLING_GLSL = `
vec2 lifeFalling(vec2 p, float spread, float size) {
  vec2 found = vec2(0.0);
  if (uLifeOld < 0.001) return found;
  for (int i = 0; i < 16; i++) {
    vec3 r = fract(sin((float(i) + 1.0) * vec3(127.1, 311.7, 74.7) + uLifeSeed * 91.0) * 43758.5453);
    float f = (uLifeOld - 0.62 * r.x) / 0.38;
    if (f <= 0.0 || f >= 1.0) continue;
    vec2 at = spread * (0.3 + 0.7 * r.y) * vec2(cos(r.z * 6.2831853), sin(r.z * 6.2831853));
    at += vec2(0.09 * sin(f * 8.0 + r.y * 6.0) * f + 0.12 * (r.y - 0.5) * f, -1.15 * f * (0.35 + 0.65 * f));
    vec2 d = (p - at) / size;
    if (dot(d, d) > 2.0) continue;
    float a = r.z * 6.0 + f * (3.0 + 5.0 * r.x);
    d = vec2(cos(a) * d.x + sin(a) * d.y, cos(a) * d.y - sin(a) * d.x);
    d.y /= 0.25 + 0.75 * abs(cos(f * 9.0 + r.x * 6.0)); // it tumbles
    float petal = length(vec2(d.x, d.y * (1.7 + 0.8 * d.x)));
    float here = smoothstep(1.0, 0.75, petal) * smoothstep(0.0, 0.12, f) * smoothstep(1.0, 0.85, f);
    if (here > found.x) found = vec2(here, r.x);
  }
  return found;
}
`;
export const PLANTS_GLSL = `
uniform vec4 uLifePlants[${MAX_PLANTS}];
uniform int uLifePlantCount;
`;

export const usesPlants = (shader) => [shader.vertex, shader.fragment].some((source) => /uniform\s+vec4\s+uLifePlants\b/.test(source ?? ''));

/** The uniforms of LIFE_GLSL, and what they are while there is no life cycle. */
export const LIFE_OFF = { uLifeOn: 0, uLifeGrow: 1, uLifeOld: 0, uLifeBloom: 0, uLifeTired: 0, uLifeSeed: 0, uLifeKind: 0 };

/**
 * What a life looks like in each visual. `is` is one sentence for the menu; `stages` names the five
 * stages of STAGES there. small / bloom / old: slider steps added while it is small (as a seed and
 * again at the end), in bloom and old; grown: the more it has grown. genes: settings that are a bit different in every life, by at
 * most this many steps ('any' picks from the whole list, [1, 4] only from these); they change between
 * two lives, and never to nearly the same as in the life before. A setting that changes the layout in
 * jumps (a number of petals, of bars) belongs there. uPalette is a list of palettes that suit the story.
 * keeps: genes that this look holds on to.
 */
export const STORIES = {
  mandala: {
    is: 'A flower opens ring by ring. In the end its petals fall.',
    stages: ['a bud', 'opening ring by ring', 'in full bloom', 'dropping its petals', 'gone to seed'],
    grown: { uMandalaDots: 26, uMandalaLace: 18 },
    bloom: { uGlow: 5, uMandalaRays: 20 },
    old: { uGlow: -16, uMandalaDots: -26 },
    genes: { uPalette: [26, 27, 31, 32, 37, 46, 28], uPetals: 7, uRings: 3, uMandalaShape: 'any', uDetail: 30 },
  },
  jelly: {
    is: 'Jellies hatch from eggs and grow up. A click lays another egg.',
    stages: ['eggs', 'growing up', 'swarming', 'getting pale', 'only drifting specks'],
    grown: { uTentacleLength: 6, uFrills: 8, uJellyDots: 45 },
    bloom: { uGlow: 14, uJellyPlankton: 55 },
    old: { uGlow: -18, uJellyBubbles: 45, uDeepWater: 14 },
    genes: { uPalette: [33, 31, 28, 35, 46, 29], uSwarm: 3, uFrills: 35, uTentacleLength: 25, uBellSize: 14 },
  },
  lace: {
    is: 'A glowing needle weaves it thread by thread. In the end it is unravelled.',
    stages: ['the first thread', 'being woven', 'finished, with pearls', 'unravelling', 'only loose ends'],
    grown: { uLaceBeads: 30 },
    bloom: { uLaceShimmer: 45, uLaceGold: 35, uGlow: 10 },
    old: { uLaceBeads: -30, uThreadWidth: -10 },
    genes: { uPalette: [51, 27, 53, 39, 33, 37], uWeavePetals: 8, uWeaveRings: 2, uThreads: 4, uLaceFlower: 50 },
  },
  knot: {
    is: 'A cord is laid out, closes into a knot and lets go again.',
    stages: ['a loose end', 'being tied', 'tied and shining', 'coming loose', 'untied'],
    grown: { uKnotBeads: 20 },
    bloom: { uKnotPulse: 50, uKnotDust: 45, uGloss: 15 },
    old: { uGloss: -35, uKnotBeads: -20, uKnotRope: 40 },
    genes: { uPalette: [51, 31, 53, 40, 29, 38], uLoops: 3, uWinds: 4, uPetalDepth: 45, uCord: 15 },
  },
  ribbons: {
    is: 'Ribbons unroll from the middle, shine, wear thin and roll up.',
    stages: ['a knot of ribbon', 'unrolling', 'flying', 'wearing thin', 'rolled up'],
    small: { uThickness: -10 },
    bloom: { uRibbonsShimmer: 45, uRibbonsSparkle: 35 },
    old: { uRibbonsStripes: 45, uGlow: -12, uThickness: -12 },
    genes: { uPalette: [32, 34, 44, 26, 53, 31], uRibbonCount: 3, uRibbonShape: [0, 2, 3, 4, 5, 6, 8, 9, 10], uShapeCurl: 30, uShapeWaves: 30 },
  },
  gears: {
    is: 'A machine is put together wheel by wheel, runs, rusts and is taken apart.',
    stages: ['the first wheel', 'being put together', 'running at its best', 'rusting', 'taken apart'],
    grown: { uGearsEngrave: 40 },
    bloom: { uGearsJewels: 60, uGearShine: 15, uGlow: 12 },
    old: { uGearShine: -35, uGearsSteam: 55 },
    genes: { uPalette: [51, 52, 43, 38, 45], uTeeth: 9, uGearSize: 25, uGearLayers: 1 },
  },
  marble: {
    is: 'Drops of paint fall on water and spread. In the end the colors sink. A click adds a drop.',
    stages: ['the first drop', 'spreading', 'a full sheet of colors', 'sinking', 'clear water'],
    bloom: { uMarbleGold: 45, uGloss: 12 },
    old: { uMarbleBubbles: 35, uGloss: -20 },
    genes: { uPalette: [33, 38, 31, 39, 45, 28, 40], uStirrers: 4, uPaint: 'any', uStirSize: 25, uStripes: 25 },
  },
  skygarden: {
    is: 'Bare rocks float up out of the clouds and turn into gardens where people live. A click raises another island.',
    stages: ['bare rocks', 'grass and trees come', 'a whole archipelago in blossom', 'autumn in the sky', 'sinking into the clouds'],
    small: { uCloudSea: 14 },
    bloom: { uSkygardenBirds: 70, uSkygardenSeeds: 40, uGlow: 10 },
    old: { uDayHour: -30, uGreenery: -20, uSkygardenShips: 0 },
    genes: { uPalette: [54, 33, 29, 26, 31], uGlobalHue: 4, uIslands: 2, uIslandSize: 14, uDayHour: 14, uCloudSea: 25 },
  },
  sunwindow: {
    is: 'A window is set pane by pane, from the sunflower outward, until the sun shines through all of it.',
    stages: ['the first pieces of glass', 'being set in lead', 'the sun shines through it', 'evening falls outside', 'dark glass'],
    bloom: { uSunwindowShimmer: 55, uDaylight: 22, uGlow: 12 },
    old: { uDaylight: -40, uGlow: -20 },
    genes: { uPalette: [39, 33, 36, 37, 53, 31], uGlobalHue: 8, uSunPetals: 9, uRayPanes: 6, uWhiplash: 40, uSunSize: 18, uGlassHills: 22 },
  },
  gardentown: {
    is: 'Meadows become gardens, fields and homes, plot by plot, and in the end the meadow takes them back.',
    stages: ['a wide meadow', 'the first gardens are laid out', 'the whole town is in blossom', 'autumn, and early evenings', 'meadow again'],
    bloom: { uGardentownBlossom: 70, uGardentownBalloons: 45, uPathLights: 20 },
    old: { uDayHour: -34, uGardentownClouds: 40 },
    genes: { uPalette: [54, 33, 29, 36, 31], uGlobalHue: 4, uTownPlan: 'any', uPlotSize: 16, uWaterways: 30, uDayHour: 10 },
  },
  landscape: {
    is: 'A bare hill turns into a wood with a few lit cabins, from dawn till dusk.',
    stages: ['bare hills at dawn', 'the wood is growing', 'a full wood in daylight', 'evening', 'night'],
    grown: { uLandscapeTrees: 62, uLandscapeCabins: 34 },
    small: { uRidgeMist: 16, uOwnSkyHour: -10 },
    bloom: { uRidgeMist: -12, uOwnSkyHour: 25 },
    old: { uOwnSkyHour: -20, uRidgeTint: 12, uRidgeMist: 14, uSaturation: 0, uBrightness: 0 },
    genes: { uPalette: [26, 34, 36, 47, 28], uGlobalHue: 6, uOwnSkyHour: 16, uRidgeRough: 22, uRidgeHeight: 14 },
  },
  city: {
    is: 'A city is built house by house, lights up and goes to sleep.',
    stages: ['a building site', 'being built', 'the whole city is awake', 'the lights go out', 'asleep'],
    small: { uSkylineWindows: -22, uSkylineHaze: 10, uOwnSkyHour: 20 },
    grown: { uCityTowers: 35 },
    bloom: { uSkylineWindows: 24, uSkylineTint: 12 },
    old: { uOwnSkyHour: -15, uSkylineWindows: -28, uSkylineHaze: 22, uSaturation: 0, uBrightness: 0 },
    genes: { uPalette: [47, 26, 44, 33, 53], uGlobalHue: 6, uOwnSkyHour: 14, uSkylineWidth: 22, uSkylineHeight: 14 },
  },
  water: {
    is: 'The wind comes and goes over the water. A click plants a water lily.',
    stages: ['flat calm', 'the wind is rising', 'glittering waves', 'the wind drops', 'flat calm again'],
    small: { uOwnSkyHour: -14, uShoreWaves: -20, uShoreBlur: -14 },
    bloom: { uShoreWaves: 16, uWaterSparkle: 60, uOwnSkyHour: 12 },
    old: { uOwnSkyHour: -25, uShoreBlur: 14, uShoreTint: 10, uBrightness: 0 },
    genes: { uPalette: [33, 26, 47, 28, 34], uGlobalHue: 6, uOwnSkyHour: 16, uShoreWaveSize: 26 },
  },
  aurora: {
    is: 'The northern lights come up curtain by curtain and fade. A click leaves a star.',
    stages: ['a glow in the north', 'rising', 'dancing', 'fading', 'only stars'],
    small: { uStarCount: 14 },
    bloom: { uGlow: 14, uCurtainHeight: 14, uCurtainRays: 14, uAuroraMeteors: 45 },
    old: { uStarCount: 16, uCurtainRays: -14 },
    genes: { uPalette: [34, 53, 33, 44, 29, 31], uCurtains: 2, uGlobalHue: 20, uSkyBlend: 35, uCurtainRays: 25 },
  },
  spocks: {
    is: 'It grows layer by layer from the inside out, and is worn away from the outside in.',
    stages: ['its core', 'adding layers', 'complete', 'wearing away', 'its core again'],
    small: { uLineWidth: -8 },
    bloom: { uSpocksGlow: 32, uSpocksSparkle: 26 },
    old: { uSpocksFade: 18, uLineWidth: -12 },
    genes: { uPalette: [44, 26, 33, 53, 39, 32], uPolygonSides: 3, uStampShape: 'any', uSpocksRainbow: 40 },
  },
  spiro: {
    is: 'The pens join in one by one until the drawing is full, then stop one by one.',
    stages: ['the first pen', 'more pens join in', 'all pens are drawing', 'pens run dry', 'the last pen'],
    bloom: { uSpiroHalo: 26, uSpiroSparkle: 26 },
    old: { uTrailDecay: -14, uTransparency: 16, uSpiroSizePulse: 25 },
    genes: { uPalette: [32, 34, 44, 26, 28, 40], uPointShape: 'any', uMotion: 'any', uSpiroShine: 45, uSpiroMelt: 35 },
  },
  starspin: {
    is: 'Stars join the dance one by one, shine together and leave.',
    stages: ['the first star', 'more stars join in', 'all of them dance', 'stars go out', 'the last star'],
    bloom: { uStarspinHalo: 26, uStarspinTwinkle: 35 },
    old: { uTrailDecay: -14, uTransparency: 16 },
    genes: { uPalette: [51, 44, 33, 46, 53, 31], uPointShape: 'any', uMotion: 'any', uArms: 30, uStarspinSpiral: 40 },
  },
  flow: {
    is: 'A swarm hatches in the middle, spreads out and lets go one by one.',
    stages: ['hatching', 'spreading out', 'the whole swarm', 'letting go', 'the last few'],
    small: { uParticleCount: -10 },
    bloom: { uFlowTwinkle: 45, uTrailAlpha: 8 },
    old: { uTrailAlpha: -8 },
    genes: { uPalette: [34, 32, 28, 26, 33, 44], uFieldShape: [0, 1, 2, 3, 4, 5, 7, 8], uMotion: 'any', uFlowDotShape: 'any', uSizeSpread: 45 },
  },
  metaballs: {
    is: 'One drop splits into many, and they flow back into one. A click adds a drop that stays.',
    stages: ['one drop', 'splitting', 'all drops are out', 'flowing together', 'one drop again'],
    bloom: { uMetaballsShine: 40, uEdgeGlow: 12 },
    old: { uMetaballsRings: 40, uEdgeGlow: -14 },
    genes: { uPalette: [31, 44, 33, 48, 29, 53], uBallCount: 4, uMetaballsCores: 45 },
  },
  kaleido: {
    is: 'A crystal picture grows out of the middle along its own pattern, and melts back.',
    stages: ['a seed crystal', 'growing', 'complete', 'melting', 'a drop'],
    bloom: { uKaleidoSparkle: 45, uCenterStrength: 14 },
    old: { uNoise: 16, uKaleidoRipple: 25 },
    genes: { uPalette: [32, 39, 44, 31, 53, 40, 46], uSegments: 6, uRingCount: 3, uCenterShape: 'any', uShape2: 'any', uSymmetry: 'any' },
  },
  wormhole: {
    is: 'A star lights up, a tunnel opens around it, and at last it falls in on itself.',
    stages: ['a star', 'the tunnel opens', 'wide open', 'falling in', 'a black hole'],
    small: { uChevronGlow: -20 },
    bloom: { uWormholeStars: 50, uHorizonGlow: 10 },
    old: { uWormholeHole: 60, uWormholeRings: 40 },
    genes: { uPalette: [35, 33, 48, 44, 34, 40], uChevrons: 5, uTrailShape: 'any', uWormholeShape: 'any' },
  },
  layers: {
    is: 'One sheet after another spreads over the last, until they come off again.',
    stages: ['the first sheet', 'adding sheets', 'all sheets are there', 'coming off', 'the bare sheet'],
    // Three sheets of light together are bright already: more glow would wash them out to white.
    bloom: { uLayersLines: 22, uLayersBulge: 18, uBloom: -10, uBrightness: -10 },
    old: { uLayersSharp: 35 },
    genes: { uPalette: [45, 44, 31, 33, 26, 53], uPatternA: 'any', uPatternB: 'any', uPatternC: 'any', uLayersBulge: 25 },
  },
  blocks: {
    is: 'A flat wall wakes up block by block, moves, and settles again.',
    stages: ['a flat wall', 'waking up', 'every block is moving', 'settling', 'a flat wall again'],
    grown: { uBlocksEdges: 25 },
    bloom: { uBlocksLit: 45, uGlow: 10 },
    old: { uBlocksEdges: -25, uFog: 22, uGlow: -16 },
    genes: { uPalette: [40, 44, 45, 33, 51, 53], uBlockMove: 'any', uBlocksUneven: 60, uBlocksGloss: 50 },
  },
  cave: {
    is: 'Crystals grow in a dark cave until it is full of their light, and crumble again.',
    stages: ['a dark cave', 'crystals are growing', 'full of light', 'crumbling', 'dark again'],
    small: { uShimmer: -10, uCaveDrips: 40 },
    bloom: { uCaveFireflies: 60, uCaveVeins: 35, uGlow: 10 },
    old: { uCaveMist: 50, uGlow: -10 },
    genes: { uPalette: [29, 53, 31, 55, 28, 51], uCrystals: 15, uCaveShafts: 45 },
  },
  mirrors: {
    is: 'The lanterns of a festival are lit one by one, and go out again.',
    stages: ['one lantern', 'lighting them', 'the festival', 'going out', 'the last lantern'],
    small: { uGlow: -12 },
    bloom: { uMirrorsRainbow: 30, uGlow: 12 },
    old: { uFog: 18, uGlow: -10 },
    genes: { uPalette: [26, 32, 51, 28, 44, 31], uLampShape: 'any', uLampCount: 3, uLampSize: 18, uMirrorsWater: 50 },
  },
  orb: {
    is: 'A glowing lump becomes a world with rings and moons, then goes cold.',
    stages: ['a glowing lump', 'cooling and growing', 'a world with rings and moons', 'going cold', 'dust'],
    small: { uOrbHalo: 30 },
    grown: { uOrbRings: 60, uOrbMoons: 2, uOrbHalo: 25 },
    bloom: { uOrbSparkles: 45, uGlow: 10 },
    old: { uGlow: -35, uOrbHalo: -25 },
    genes: { uPalette: [33, 48, 45, 53, 29, 40], uOrbPattern: 'any', uDetail: 25, uWarp: 20, uOrbMoons: 2 },
  },
  fireworks: {
    is: 'A whole fireworks evening: a few rockets, more and more, the finale, and smoke.',
    stages: ['the first rocket', 'more and more', 'the finale', 'the last ones', 'smoke in the dark'],
    small: { uShells: -4, uBurstSize: -16, uSparkCount: -14 },
    bloom: { uShells: 4, uBurstSize: 12, uFireworksSecond: 60, uFireworksThird: 35, uFireworksCrackle: 45 },
    old: { uFireworksSmoke: 65, uSparkFall: 14, uSaturation: -10 },
    genes: { uPalette: [51, 32, 41, 44, 46, 39], uFireworkKind: 'any', uFireworksHeart: 45 },
  },
  fractals: {
    is: 'A simple shape gets richer the longer it grows, and dries out in the end.',
    stages: ['a simple shape', 'getting richer', 'full of threads and light', 'drying out', 'bare lines'],
    small: { uGlow: -18, uBands: -16 },
    grown: { uFractalsRelief: 35 },
    bloom: { uGlow: 9, uFractalsThreads: 45 },
    old: { uGlow: -22, uFractalsLines: 50, uFractalsRelief: -20 },
    genes: { uPalette: [35, 39, 48, 33, 44, 52], uFractal: 'any', uArms: 3, uBands: 20 },
  },
  illusions: {
    is: 'The trick comes slowly, gets as strong as it can, and lets you see through it.',
    stages: ['a plain drawing', 'the trick begins', 'you can not trust your eyes', 'the trick wears off', 'plain again'],
    small: { uTrick: -75, uTint: -25 },
    bloom: { uIllusionsRainbow: 45, uIllusionsWave: 20 },
    old: { uIllusionsReveal: 45 },
    genes: { uPalette: [45, 44, 41, 39, 33, 26], uIllusion: 'any', uDensity: 25 },
  },
  particles: {
    is: 'A pinch of dust becomes a great swarm that dances, scatters and settles.',
    stages: ['a pinch of dust', 'more and more', 'the great dance', 'scattering', 'settling'],
    small: { uGrains: -26, uGrainHold: 25 },
    bloom: { uGlow: 14, uParticlesHeat: 50, uGrainTail: 20, uGrainSwirl: 18 },
    old: { uGrainHold: -35, uGrainSize: -3, uParticlesTwinkle: 45, uGlow: -12 },
    genes: { uPalette: [35, 34, 31, 51, 53, 33], uDance: 'any', uGalaxy: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11], uGrainForm: 'any', uGrainMix: 35, uGrainLook: 'any' },
    keeps: (ui) => (ui.uGalaxy > 0 && ui.uDance === 1 ? ['uDance', 'uGrainLook'] : []), // one of the newer galaxies becomes another galaxy, not a fountain
  },
  rain: {
    is: 'Drizzle becomes a downpour in a busy street, and then the glass clears.',
    stages: ['the first drops', 'raining harder', 'a downpour', 'clearing up', 'a clear window'],
    small: { uDropCount: -38, uMist: -14, uRainStreaks: 0 },
    grown: { uRainNeon: 32, uRainCars: 40 },
    bloom: { uDropCount: 24, uRainStreaks: 50, uMist: 12, uDropSize: 8 },
    old: { uMist: 24, uRainBeads: 50, uDropCount: -12 },
    genes: { uPalette: [40, 44, 26, 32, 33], uGlobalHue: 15, uLightSize: 22, uLightCount: 22 },
  },
  coderain: {
    is: 'A sleeping machine wakes up stream by stream, and is switched off again column by column.',
    stages: ['a dark screen', 'waking up', 'thinking at full power', 'shutting down', 'the last letters'],
    grown: { uCoderainSparks: 25 },
    bloom: { uGlow: 16, uHeadLight: 16, uCoderainRows: 45 },
    old: { uCoderainSparks: 35, uGlow: -12, uHeadLight: -20 },
    genes: { uPalette: [49, 33, 51, 53, 29, 48], uCoderainColumns: 60, uCoderainWave: 45 },
  },
  smoke: {
    is: 'A spark is lit, the smoke fills the room with glowing embers in it, and then the air clears.',
    stages: ['a first wisp', 'getting thicker', 'thick and glowing', 'thinning out', 'nearly clear air'],
    small: { uThickness: -10 },
    grown: { uSmokeEdges: 20 },
    bloom: { uThickness: 12, uSmokeEmbers: 45, uSmokeBeams: 40, uGlow: 14 },
    old: { uThickness: -18, uWisps: 20, uSmokeEmbers: -30 },
    genes: { uPalette: [26, 53, 33, 48, 31, 29], uSmokeSecond: 60, uPuffSize: 18, uCurl: 25, uWisps: 25 },
  },
  spectrum: {
    is: 'It warms up like a concert: small and quiet first, everything on in the middle.',
    stages: ['tuning up', 'warming up', 'the best part of the concert', 'the last song', 'lights off'],
    small: { uGain: -12, uGlow: -14 },
    grown: { uSpectrumFloor: 35 },
    bloom: { uGain: 10, uSpectrumSparks: 60, uSpectrumBackdrop: 45, uGlow: 12 },
    old: { uGain: -12, uGlow: -14, uSpectrumWave: 25 },
    genes: { uPalette: [44, 32, 34, 40, 26, 53], uLayout: 'any', uSpectrumStyle: 'any', uBarCount: 22, uSpectrumHeightColor: 50 },
  },
  tunnel: {
    is: 'A bare tunnel comes to life, lights up, and grows over.',
    stages: ['a bare tunnel', 'coming to life', 'full of light', 'growing over', 'dark'],
    small: { uFog: 8, uGlow: -8 },
    grown: { uTunnelGrid: 22, uTunnelShine: 30 },
    bloom: { uTunnelLights: 60, uTunnelStreaks: 35, uGlow: 10 },
    old: { uTunnelOrganic: 60, uTunnelGrid: -22, uFog: 14 },
    genes: { uPalette: [44, 33, 48, 34, 53, 40], uTunnelShape: 'any', uTunnelPattern: 'any', uDetail: 25, uWarp: 18, uTwist: 20 },
  },
  frost: {
    is: 'Ice flowers grow on the window, sparkle in the cold, and thaw.',
    stages: ['one ice crystal', 'freezing', 'the window is covered', 'thawing', 'the last ice'],
    small: { uGlow: -10 },
    grown: { uFrostTips: 30, uIceRelief: 12 },
    bloom: { uFrostSparkle: 60, uFrostRings: 25, uGlow: 12 },
    old: { uFrostClear: 60, uFrostHeat: 30, uIceRelief: -18, uFrostSparkle: 0 },
    genes: { uPalette: [55, 28, 33, 29, 47], uIceArms: 2, uIceBranch: 25, uIceTwigs: 25, uIceSeeds: 3 },
  },
  gem: {
    is: 'A bare stone lights up from inside while its crystals grow, and turns dull with time.',
    stages: ['raw stone', 'crystals are growing', 'clear and burning with color', 'going dull', 'raw stone again'],
    small: { uClear: -30, uGlow: -16 },
    grown: { uGemLayers: 25 },
    bloom: { uGemFire: 60, uClear: 14, uGlow: 14 },
    old: { uClear: -26, uGemLines: 45, uGlow: -12 },
    genes: { uPalette: [53, 39, 37, 33, 51, 29], uMineral: 'any', uVariety: 25, uFan: 20, uCorners: 25 },
  },
  life: {
    is: 'A few cells become a crowd, get old together and make room for new ones.',
    stages: ['a few cells', 'spreading', 'a crowd', 'growing old', 'the last cells'],
    small: { uTrail: -20, uGlow: -12, uPopulation: -28 },
    bloom: { uGlow: 16, uPopulation: 20, uLifeFlash: 40, uTrail: 12 },
    old: { uPopulation: -10, uLifeAgeHue: 60, uLifeHollow: 40, uGlow: -12 },
    genes: { uPalette: [34, 44, 31, 51, 33, 46], uRule: 'any', uLifeShape: 'any', uCellSize: 14 },
  },
  cyclic: {
    is: 'Small waves meet, become great spirals, and turn to stone.',
    stages: ['little ripples', 'waves are meeting', 'great spirals', 'turning to stone', 'still'],
    small: { uGlow: -14, uPopulation: -30 },
    bloom: { uGlow: 18, uTrail: 18 },
    old: { uCyclicBevel: 50, uCyclicBorders: 35, uGlow: -14 },
    genes: { uPalette: [44, 32, 33, 26, 39, 53], uStyle: 'any', uCyclicShape: 'any', uCellSize: 14, uCyclicSmoother: 40 },
  },
  reaction: {
    is: 'Spots divide like living cells, become a coral, and turn into bone.',
    stages: ['a few spots', 'dividing', 'a living coral', 'turning into bone', 'bone'],
    small: { uGlow: -12, uRelief: -15 },
    bloom: { uGlow: 18, uReactionMetal: 40, uReactionWobble: 20 },
    old: { uReactionHollow: 40, uReactionContours: 35, uGlow: -14, uSaturation: -45 },
    genes: { uPalette: [31, 33, 37, 39, 45, 53], uPattern: 'any', uMorph: 25, uReactionTint: 45 },
  },
};

/** Colors that go round: past the end of the slider they start again at the other side. */
export const GO_ROUND = new Set(['uGlobalHue', 'uColorPhase', 'uHueShift']);

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (from, to, x) => {
  const t = clamp01((x - from) / (to - from));
  return t * t * (3 - 2 * t);
};

/** The numbers of one moment in a life, at full strength. */
export function lifeAt(age) {
  const grow = clamp01(age / STAGE_START.blooming);
  const old = clamp01((age - STAGE_START.old) / (0.995 - STAGE_START.old));
  return {
    // Quick at first, so the screen is never empty for long, then settling.
    grow: grow * (1.45 - 0.45 * grow),
    old: old * old * 0.35 + old * 0.65,
    bloom: smooth(0.36, 0.5, age) * (1 - smooth(0.64, 0.78, age)),
    tired: smooth(0.68, 0.84, age) * (1 - smooth(0.93, 1, age)),
  };
}

export function stageAt(age) {
  return STAGES.reduce((now, [name, from]) => (age >= from ? name : now), 'seed');
}

/** Always the same number for the same life and setting: 0-1. */
export function gene(seed, key) {
  let h = Math.floor(seed * 1e9) >>> 0;
  for (let i = 0; i < key.length; i += 1) h = Math.imul(h ^ key.charCodeAt(i), 2654435761) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

export class LifeCycle {
  constructor(THREE, random = Math.random) {
    this.random = random;
    this.uniforms = {
      uLifePlants: { value: Array.from({ length: MAX_PLANTS }, () => new THREE.Vector4(0, 0, 0, 0)) },
      uLifePlantCount: { value: 0 },
    };
    this.listeners = new Set();
    /** 0-1: how much of it shows. The rest comes from the settings, see update(). */
    this.strength = 0;
    this.seconds = 240;
    this.differ = 0.5;
    this.appetite = 1;
    this.plants = [];
    /** What the genes start from: start() draws a new one, so no two visits are the same. */
    this.family = 0.5;
    this.palette = null;
    this.begin();
    this.generation = 0;
  }

  /**
   * A number of this life for one setting, 0-1. Steps of the golden ratio: lives that follow each
   * other always lie far apart, and it takes many before one comes near an earlier one.
   */
  vary(key) {
    return (gene(this.family, key) + this.generation * 0.618034) % 1;
  }

  get running() {
    return this.strength > 0.001;
  }

  /** Hear about it: { type: 'stage' | 'fed' | 'planted' | 'born', stage, generation, age, visual, x, y }. Returns a function that stops it. */
  on(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  tell(type, more = {}) {
    const event = { type, stage: this.stage, generation: this.generation, age: this.age, visual: this.visual, ...more };
    for (const fn of this.listeners) fn(event);
  }

  /** The first life of a visual: the look just as it was chosen. */
  start(age) {
    this.generation = 0;
    this.family = this.random();
    this.begin(age);
    if (this.running) this.tell('stage');
  }

  /** Start a new life. `age` above 0 starts further on. */
  begin(age = 0) {
    this.age = age;
    this.stage = stageAt(age);
    this.seed = this.running ? 0.001 + 0.998 * this.random() : 0.5;
    this.generation = (this.generation ?? 0) + 1;
    this.food = 0;
    this.hurryTo = null;
    this.extra = 0;
    this.plants = [];
  }

  /**
   * One frame. Returns 'born' when a new life starts (the picture then blends over), else null.
   * strength 0-1, minutes: how long a life takes, differ 0-1, appetite: what clicks do (1 is normal).
   */
  update(dt, { strength, minutes, differ, appetite, visual, calm = false }) {
    const was = this.running;
    // Comes and goes gently, so switching it on or off never makes the picture jump.
    this.strength += (clamp01(strength) - this.strength) * (1 - Math.exp(-dt / STRENGTH_SECONDS));
    if (strength < 0.001 && this.strength < 0.004) this.strength = 0;
    this.seconds = Math.max(10, minutes * 60);
    this.differ = differ;
    this.appetite = appetite;
    this.visual = visual;
    this.calm = calm;
    if (!this.running) return null;
    if (!was) {
      // Just turned on: young enough to see it grow right away.
      this.start(START_AGE);
      return null;
    }
    const step = dt / this.seconds;
    this.age += step;
    if (this.hurryTo !== null) {
      this.age = Math.min(this.hurryTo, this.age + dt * HURRY);
      if (this.age >= this.hurryTo) this.hurryTo = null;
    }
    if (this.food > 0) {
      const bite = Math.min(this.food, (dt / FEED_SECONDS) * Math.max(this.food, FEED_STEP * 0.25) * (calm ? 0.5 : 1));
      this.food -= bite;
      this.eat(bite, step);
    }
    for (const plant of this.plants) plant.age += dt;
    if (this.age >= 1) {
      this.hurryTo = null;
      this.begin();
      this.tell('born');
      this.tell('stage');
      return 'born';
    }
    const stage = stageAt(this.age);
    if (stage !== this.stage) {
      this.stage = stage;
      this.tell('stage');
    }
    return null;
  }

  /** Don't wait for the next stage: go there in a few seconds. */
  nextStage() {
    const next = STAGES.find(([, from]) => from > this.age + 0.004);
    this.hurryTo = next ? next[1] + 0.002 : 1;
  }

  /** Over with this one: the next frame starts a new life. */
  endNow() {
    this.age = 1;
  }

  /** One line for the menu: where this life is, and what happens there. */
  describe(visual) {
    const story = STORIES[visual];
    if (!this.running) return story?.is ? `Life cycle is off. ${story.is}` : 'Life cycle is off.';
    const stage = story?.stages?.[STAGE_NAMES.indexOf(this.stage)] ?? STAGE_TEXT[this.stage];
    return `Now: ${stage} (life ${this.generation}, ${Math.round(this.age * 100)}%)`;
  }

  /** Young things grow faster, things in bloom stay longer, old ones come back into bloom, resting ones wake up. */
  eat(bite, step) {
    const { blooming, old, resting } = STAGE_START;
    if (this.age < blooming || this.age >= resting) this.age += bite;
    else if (this.extra < EXTRA_BLOOM) {
      const back = this.age < old ? Math.min(bite * 0.6, this.age - blooming - 0.06) : bite * 1.6 + step;
      if (back <= 0) return;
      this.age -= back;
      this.extra += back;
    }
  }

  /**
   * A click. x and y: where on the screen, 0-1, y up. spot: the same place in the visual's own picture
   * (as in uTaps), for visuals that let something grow there, else null.
   */
  feed(x, y, spot) {
    if (!this.running || this.appetite < 0.01) return;
    this.food = Math.min(FEED_MOST * this.appetite, this.food + FEED_STEP * this.appetite);
    this.tell('fed', { x, y });
    if (!spot) return;
    if (this.plants.length >= MAX_PLANTS) this.plants.shift();
    this.plants.push({ x: spot.x, y: spot.y, age: 0, rnd: this.random() });
    this.tell('planted', { x, y });
  }

  /** Which settings of a visual this may move, so that they are never built into its shader meanwhile. */
  moves(visual) {
    const story = STORIES[visual] ?? {};
    return [SHARED, story].flatMap(({ small, grown, bloom, old: gone, genes }) => [small, grown, bloom, gone, genes].flatMap((part) => Object.keys(part ?? {})));
  }

  story(visual) {
    return STORIES[visual];
  }

  /** The six numbers for the shaders. */
  numbers() {
    if (!this.running) return LIFE_OFF;
    const { grow, old, bloom, tired } = lifeAt(this.age);
    const s = this.strength;
    return {
      uLifeOn: 1,
      uLifeGrow: 1 - (1 - grow) * s,
      uLifeOld: old * s,
      uLifeBloom: bloom * s,
      uLifeTired: tired * s,
      uLifeSeed: this.seed,
      uLifeKind: this.generation > 1 && this.differ > 0.05 ? 1 + Math.floor(this.vary('kind') * 97) : 0,
    };
  }

  /**
   * For simulations that grow something themselves (src/crystalSims.js): how far it should be. Null while
   * there is no life. slow: the same for something that keeps growing until it gets old.
   */
  growth() {
    if (!this.running) return null;
    const { uLifeGrow, uLifeOld } = this.numbers();
    const slow = 1 - (1 - clamp01(this.age / STAGE_START.old)) * this.strength;
    return { grow: uLifeGrow, slow, old: uLifeOld, seconds: this.seconds };
  }

  /** How far a plant has come: it grows for a while, and goes with everything else. */
  plantSize(plant) {
    const { old } = lifeAt(this.age);
    const seconds = Math.min(14, 4 + this.seconds * 0.04) * (this.calm ? 1.6 : 1);
    return smooth(0, 1, plant.age / seconds) * (1 - smooth(0.2 + 0.5 * plant.rnd, 0.5 + 0.5 * plant.rnd, old));
  }

  uploadPlants() {
    const { uLifePlants, uLifePlantCount } = this.uniforms;
    uLifePlantCount.value = this.running ? this.plants.length : 0;
    this.plants.forEach((plant, i) => uLifePlants.value[i].set(plant.x, plant.y, this.plantSize(plant), plant.rnd));
  }

  /**
   * What the sliders of one visual are right now: slider steps to add, by setting. `specs` are its
   * settings and `ui` the slider values without all this.
   */
  steps(visual, specs, ui) {
    if (!this.running) return null;
    const { grow, old, bloom, tired } = lifeAt(this.age);
    const s = this.strength;
    const small = 1 - grow * (1 - old);
    const out = {};
    const add = (key, steps) => {
      if (specs[key] && steps) out[key] = (out[key] ?? 0) + steps;
    };
    const story = STORIES[visual] ?? {};
    for (const [amount, part, shared, whole] of [[small, story.small, SHARED.small], [1 - small, story.grown, {}, true], [bloom, story.bloom, SHARED.bloom], [tired, story.old, SHARED.old]]) {
      if (amount <= 0) continue;
      for (const [key, steps] of Object.entries({ ...shared, ...part })) {
        // Things that are counted are there from the start: the shader lets them grow (moons).
        add(key, whole && specs[key]?.kind === 'count' ? steps : steps * amount * s);
      }
    }
    if (visual === this.visual) this.palette = null;
    // The first life is the look as it was chosen; the ones after it differ.
    if (this.generation <= 1 || this.differ < 0.01) return out;
    const differ = this.differ ** 0.6;
    // Layers wear the colors of the main visual.
    const colors = { ...SHARED.genes, ...STORIES[this.visual]?.genes };
    const genes = { ...story.genes, uPalette: colors.uPalette, uGlobalHue: colors.uGlobalHue, uColorPhase: colors.uColorPhase };
    for (const [key, reach] of Object.entries(genes)) {
      const spec = specs[key];
      if (!spec || !reach || story.keeps?.(ui).includes(key)) continue;
      const now = Number(ui[key] ?? spec.value);
      const r = this.vary(key);
      if (key === 'uPalette') {
        // Someone's own colors stay.
        if (visual === this.visual && now !== CUSTOM && this.vary('uPalette?') < this.differ * 1.6) {
          this.palette = reach[Math.floor(r * reach.length)];
          if (this.palette === now) this.palette = reach[(reach.indexOf(now) + 1) % reach.length];
        }
        if (this.palette !== null) add(key, this.palette - now);
      } else if (reach === 'any' || Array.isArray(reach)) {
        if (this.vary(`${key}?`) > this.differ * 1.4) continue;
        const list = Array.isArray(reach) ? reach : Array.from({ length: spec.max - spec.min + 1 }, (_, i) => spec.min + i);
        const pick = Math.floor(r * list.length);
        add(key, (list[pick] === now ? list[(pick + 1) % list.length] : list[pick]) - now);
      } else {
        const side = r < 0.5 ? -1 : 1;
        // At least a third of the way, or nobody would see it.
        let steps = side * (0.3 + 0.7 * Math.abs(r * 2 - 1)) * reach * differ;
        if (spec.kind === 'count') steps = side * Math.max(1, Math.round(Math.abs(steps)));
        // A palette that was picked for the story keeps its colors.
        if (key === 'uGlobalHue' && this.palette !== null) steps *= 0.12;
        // No room on this side: go the other way.
        if (!GO_ROUND.has(key) && (now + steps > spec.max || now + steps < spec.min) && now - steps >= spec.min && now - steps <= spec.max) steps = -steps;
        add(key, steps);
      }
    }
    return out;
  }
}

const CUSTOM = 25; // CUSTOM_PALETTE in uniformSpecs.js, which imports nothing from here

/** What every visual does. A story can put its own number in place of one of these. */
const SHARED = {
  small: {},
  bloom: { uBloom: 12, uSaturation: 6 },
  old: { uSaturation: -26, uBrightness: -9, uSpeed: -4 },
  genes: { uGlobalHue: 45, uColorPhase: 60 },
};
