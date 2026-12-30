// "Calm" switch for lobbies where people stand still for a long time: caps speed, turns off
// flashes (beat punch, glitch, zoom pulse, lightning, TV static, ripple glow) and slows camera motion. Your slider values stay as
// they are; Calm only changes what reaches the picture, so turning it off brings everything back.

import { TRAIL_OVERLAP_NAMES } from './uniformSpecs.js';

const STORAGE_KEY = 'lobby-visualizer-calm';

const INVERT_TRAILS = TRAIL_OVERLAP_NAMES.indexOf('Invert');
const COLOR_SHIFT_TRAILS = TRAIL_OVERLAP_NAMES.indexOf('Color shift');

/** Highest value each menu slider (0–100) may reach while Calm is on. */
export const CALM_CAPS = {
  uSpeed: 20,
  uBeatPunch: 0,
  uFxGlitch: 0,
  uViewPulse: 0,
  uViewOrbit: 30,
  uViewSway: 30,
  uViewRippleGlow: 0,
  uSway: 50,
  uIllusionsWave: 50,
  uViewRippleSpeed: 50,
  uViewRippleRings: 2,
  uViewRippleDrag: 30,
  uViewRippleRain: 50,
  uFxWarp: 40,
  uFxEchoColor: 30,
  uFx3dSway: 30,
  uFx3dCloth: 60,
  uFxLightning: 0,
  uFxStatic: 0,
  uFractalsWaves: 35,
  uMirrorsTwinkle: 60,
  uBlocksChase: 60,
  uFrostSparkle: 40,
  uAuroraMeteors: 30,
  uShells: 3, // a count: fewer bursts at a time
  uFireworksCrackle: 0,
  uBurstSpeed: 35,
  uClimbSpeed: 50,
  uFireworksSecond: 30,
  uFireworksThird: 0,
  uGrainForce: 55,
  uGrainSwirl: 50,
  uParticlesBursts: 0,
  uParticlesBeat: 0,
  uParticlesTwinkle: 50,
  uRidgeTravel: 40,
  uIslandDrift: 50,
  uWindPower: 45,
  uSunWander: 60,
  uTownFlight: 45,
  uSunwindowShimmer: 50,
  uSwimPulse: 60,
  uCityPace: 35,
  uCityTraffic: 60,
  uSwimUp: 50,
  uGearsTick: 0,
  uDeepSpeed: 25,
  uWxSpeed: 50,
  uWxGust: 40,
  uSnowSpeed: 50,
  uRainSpeed: 50,
  uConfSpeed: 50,
  uConfShine: 30,
  uTwinkleSpeed: 50,
  uLightsSpeed: 60,
  uLeakSpeed: 60,
  uMouseSpeed: 25,
  uMouseChange: 30,
  uMouseShake: 0,
  uMouseZoom: 30,
  uMouseTaps: 15,
};

/** And lower still in visuals where the whole picture keeps turning over. `scripts/flicker.mjs --calm` measures it. */
const CALM_VISUAL = {
  fractals: { uSpeed: 8, uDive: 60, uMorph: 20 },
  life: { uSpeed: 11 },
  particles: { uSpeed: 14 },
};

/** Centred sliders (50 = still): keep them within this distance of 50. */
const CALM_CENTRED = { uViewSpin: 6, uFx3dTravel: 6, uOrbSpinX: 6, uOrbSpinY: 6, uTurnSpinX: 10, uTurnSpinY: 10, uLookSpin: 16, uIllusionsSpin: 15, uDeepTwist: 25, uFxEchoZoom: 20, uFxEchoTurn: 15 };

/** The Drift button (src/rangeDrift.js): a slider takes at least this long from one side to the other. */
export const CALM_SWEEP_SECONDS = 20;

/** MIDI keys, pitch strip and joystick (src/midiPlay.js): weaker, slower, and none of the sudden ones. */
export const CALM_PLAY = { amount: 0.35, seconds: 1.5, spin: 0.1 };

/**
 * Text and logo on top of the picture: the sudden movements play as a gentle one, nothing follows
 * the music, and amount and speed stay under these.
 */
export const CALM_OVERLAY = {
  amount: 45,
  speed: 35,
  text: {
    shake: 'float', glitch: 'float', flicker: 'float', bounce: 'float', digital: 'float', punch: 'float', scramble: 'none',
    shatter: 'letterwave', jiggle: 'letterwave', equalizer: 'letterwave', dance: 'letterwave', flip: 'letterwave',
    whirl: 'letterwave', fall: 'letterwave', ripple: 'letterwave', nervous: 'letterwave',
  },
  logoMove: { hop: 'float', jiggle: 'float', jump: 'float', punch: 'float', nod: 'swing' },
  logoFx: { glitch: 'flag', shatter: 'flag', split: 'none', slices: 'flag', dance: 'flag', whirl: 'flag', jiggle: 'flag', nervous: 'flag', pixel: 'none', ripple: 'flag' },
};

/**
 * The visualizer's own sound (src/sound): soft notes instead of bangs, cracks and thunder, no steady beat,
 * and it never gets busier than this (0–1).
 */
export const CALM_SOUND = { life: 0.5, clickGap: 0.3 };

export function calmValues(values, visual) {
  const out = { ...values };
  for (const [key, cap] of [...Object.entries(CALM_CAPS), ...Object.entries(CALM_VISUAL[visual] ?? {})]) {
    if (typeof out[key] === 'number') out[key] = Math.min(out[key], cap);
  }
  for (const [key, reach] of Object.entries(CALM_CENTRED)) {
    if (typeof out[key] === 'number') out[key] = Math.max(50 - reach, Math.min(50 + reach, out[key]));
  }
  // Drops that fly at the viewer pass the whole screen, so they are slower than rain that falls down it.
  if (out.uWxFly > 0 && typeof out.uRainSpeed === 'number') out.uRainSpeed = Math.min(out.uRainSpeed, 32);
  // Ripples stay, but not the sudden kinds: no shockwaves (plain rings instead), none on the beat,
  // no rings of light (they bend the picture instead).
  if (out.uViewRippleStyle === 3) out.uViewRippleStyle = 0;
  if (out.uViewRippleAuto === 1 || out.uViewRippleAuto === 3) out.uViewRippleAuto = 0;
  if (out.uViewRippleLight === 1) out.uViewRippleLight = 0;
  // Cyclic's new squares may grow or fade in, but not pop or bounce.
  if (out.uCyclicNew === 1 || out.uCyclicNew === 2) out.uCyclicNew = 0;
  // Overlapping trails may change color, but not flip to the opposite.
  if (out.uTrailBlend === INVERT_TRAILS) out.uTrailBlend = COLOR_SHIFT_TRAILS;
  return out;
}

export function loadCalm() {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveCalm(on) {
  try {
    localStorage.setItem(STORAGE_KEY, on ? '1' : '0');
  } catch {
    /* private mode: just don't remember it */
  }
}
