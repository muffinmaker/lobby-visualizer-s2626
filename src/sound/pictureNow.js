// What the picture does at this moment, in the few words the sound needs (STILL_WORLD in SoundEngine.js).
import { calmValues } from '../calmMode.js';
import { GALAXIES, TAKING_TURNS, galaxyOf } from '../galaxies.js';
import { GALAXY } from '../particleSim.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const share = (percent, normal = 0) => clamp01((percent ?? normal) / 100);

/** Two galaxies are between 0.41 and 0.59 apart (middles() in src/galaxies.js). 0 is far, 1 is near. */
const nearness = ({ x, y, z, w }) => clamp01((0.59 - Math.hypot(x - z, y - w)) / 0.18);

/** The galaxy that Particles makes now, or null when they do something else. The tour and a new life change it without a slider. */
function galaxyNow(state, visualizer) {
  if (state.shader !== 'particles') return null;
  const sim = visualizer.sims.particles;
  const living = visualizer.life?.running && sim?.galaxy;
  if ((living ? sim.uniforms.uDance.value : Math.round(state.uDance)) !== GALAXY) return null;
  const choice = Math.round(state.uGalaxy);
  const kind = living || choice === TAKING_TURNS ? sim?.galaxy?.now ?? 0 : galaxyOf(choice);
  return { name: GALAXIES[kind].name, near: sim ? nearness(sim.mids) : 0.5 };
}

/** What a visual sounds like: nearly always itself, but Particles that make a galaxy sound like space. */
const soundOf = (visual, values) => (visual === 'particles' && Math.round(values?.uDance ?? 0) === GALAXY ? 'galaxy' : visual);

/** state: the menu's settings. label: the visual's name. words: the text on the picture. */
export function pictureNow({ state, visualizer, label, words }) {
  const { uSpeed, uBrightness, uFxRain, uFxSnow, uFxConfetti, uFxWind, uFxSparkle, uFxBokeh, uFxLeak, uWxGust, uWxStrength, uWxFly, uWxLand } = state;
  const shown = { uSpeed, uBrightness, uFxRain, uFxSnow, uFxConfetti, uFxWind, uFxSparkle, uFxBokeh, uFxLeak, uWxGust, uWxStrength };
  const now = visualizer.calm ? calmValues(shown) : shown;
  const seen = share(now.uWxStrength, 100);
  const rain = share(now.uFxRain) * seen;
  const snow = share(now.uFxSnow) * seen;
  const confetti = share(now.uFxConfetti) * seen;
  const falling = Math.max(rain, snow, confetti) > 0.02;
  const blows = Math.min(1, (Math.abs((now.uFxWind ?? 50) - 50) / 50) * 0.6 + share(now.uWxGust) * 0.7);
  const layers = (state.mixers ?? []).filter((slot) => slot.on && slot.mix > 4).map((slot) => ({ visual: soundOf(slot.shader, slot.values), level: slot.mix / 100 }));
  const main = state.mainLayer;
  // With its fader down the main visual is not on the screen: the layer that is seems to be the picture.
  const hidden = main && (!main.on || main.mix < 5) && layers.length;
  // When the visual grows and gets old (src/lifeCycle.js), the music does too.
  const living = visualizer.life?.running ? visualizer.life.numbers() : null;
  const grown = living && clamp01(living.uLifeGrow * (1 - 0.75 * living.uLifeOld) + 0.2 * living.uLifeBloom);
  const galaxy = hidden ? null : galaxyNow(state, visualizer);
  const visual = hidden ? layers[0].visual : state.shader;
  // Ribbons that melt, curl or go their own way: so does their music.
  const feel = visual === 'ribbons' ? { soft: share(state.uRibbonsSoft), swirl: share(state.uRibbonsSwirl), loose: share(state.uRibbonsRandom) } : {};
  return {
    grown,
    visual: galaxy ? 'galaxy' : visual, // the soundscape
    galaxy,
    feel,
    // Seed in Overall Look, and the number of this life: the same two that decide the shapes (uLifeKind).
    seed: (visualizer.seed ?? 0) + (living?.uLifeKind ?? 0),
    layers,
    weather: { rain, snow, confetti, wind: falling ? blows : 0, twinkle: share(now.uFxSparkle) * seen, lights: share(now.uFxBokeh) * seen, leak: share(now.uFxLeak) * seen, falls: ['down', 'toward', 'away'][Math.round(uWxFly ?? 0)] ?? 'down', lands: share(uWxLand, 50) },
    speed: share(now.uSpeed, 50),
    light: share(now.uBrightness, 50),
    calm: visualizer.calm,
    strike: visualizer.lastStrike,
    label,
    words,
  };
}
