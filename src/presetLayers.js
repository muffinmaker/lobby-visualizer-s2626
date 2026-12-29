// A preset can hold the layers that lie on top of its visual, and the main visual's own fader: a scene,
// such as Aurora with a city and water. A preset without them leaves the layers alone.
//
//   layers: [{ shader: 'city', mix: 100, values: { uSkylineLevel: 25 } }, …], main: { on: true, mix: 80 }
//
// Settings a layer does not name start from the first preset of its visual (layerStartValues in
// SettingsPanel.js). Saved presets, preset files and shared links all go through cleanScene.

import { SHADERS } from './shaders/index.js';

export const MAX_MIXER_SLOTS = 4;

/** Read layers from a file or a link: only what is known, and nothing that isn't a number. Null when there are none. */
export function cleanScene({ layers, main } = {}) {
  if (!Array.isArray(layers)) return null;
  const list = layers.filter((layer) => SHADERS[layer?.shader]).slice(0, MAX_MIXER_SLOTS).map((layer) => {
    const mix = Number(layer.mix ?? 100);
    const clean = {
      on: layer.on !== false,
      shader: layer.shader,
      mix: Number.isFinite(mix) ? Math.max(0, Math.min(100, Math.round(mix))) : 100,
      audio: Boolean(layer.audio),
      values: Object.fromEntries(Object.entries(layer.values ?? {}).filter(([key, value]) => /^u[A-Z]/.test(key) && Number.isFinite(value))),
    };
    if (typeof layer.blend === 'string') clean.blend = layer.blend;
    return clean;
  });
  if (!list.length) return null;
  const mainMix = Number(main?.mix ?? 100);
  return { layers: list, main: { on: main?.on !== false, mix: Number.isFinite(mainMix) ? Math.max(0, Math.min(100, mainMix)) : 100 } };
}
