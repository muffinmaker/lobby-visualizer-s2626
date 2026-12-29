// What the picture does at this moment, in the few words the sound needs (STILL_WORLD in SoundEngine.js).
import { calmValues } from '../calmMode.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const share = (percent, normal = 0) => clamp01((percent ?? normal) / 100);

/** state: the menu's settings. label: the visual's name. words: the text on the picture. */
export function pictureNow({ state, visualizer, label, words }) {
  const { uSpeed, uBrightness, uFxRain, uFxSnow, uFxConfetti, uFxWind, uFxSparkle, uFxBokeh, uFxLeak, uWxGust, uWxStrength } = state;
  const shown = { uSpeed, uBrightness, uFxRain, uFxSnow, uFxConfetti, uFxWind, uFxSparkle, uFxBokeh, uFxLeak, uWxGust, uWxStrength };
  const now = visualizer.calm ? calmValues(shown) : shown;
  const seen = share(now.uWxStrength, 100);
  const rain = share(now.uFxRain) * seen;
  const snow = share(now.uFxSnow) * seen;
  const confetti = share(now.uFxConfetti) * seen;
  const falling = Math.max(rain, snow, confetti) > 0.02;
  const blows = Math.min(1, (Math.abs((now.uFxWind ?? 50) - 50) / 50) * 0.6 + share(now.uWxGust) * 0.7);
  const layers = (state.mixers ?? []).filter((slot) => slot.on && slot.mix > 4).map((slot) => ({ visual: slot.shader, level: slot.mix / 100 }));
  const main = state.mainLayer;
  // With its fader down the main visual is not on the screen: the layer that is seems to be the picture.
  const hidden = main && (!main.on || main.mix < 5) && layers.length;
  // When the visual grows and gets old (src/lifeCycle.js), the music does too.
  const living = visualizer.life?.running ? visualizer.life.numbers() : null;
  const grown = living && clamp01(living.uLifeGrow * (1 - 0.75 * living.uLifeOld) + 0.2 * living.uLifeBloom);
  return {
    grown,
    visual: hidden ? layers[0].visual : state.shader,
    layers,
    weather: { rain, snow, confetti, wind: falling ? blows : 0, twinkle: share(now.uFxSparkle) * seen, lights: share(now.uFxBokeh) * seen, leak: share(now.uFxLeak) * seen },
    speed: share(now.uSpeed, 50),
    light: share(now.uBrightness, 50),
    calm: visualizer.calm,
    strike: visualizer.lastStrike,
    label,
    words,
  };
}
