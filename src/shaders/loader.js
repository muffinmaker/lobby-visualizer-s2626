import { SHADERS, SHADER_IDS, sortShaderIds } from './index.js';
import { SHADER_UNIFORM_TEMPLATES, tagModeExtras } from '../uniformSpecs.js';

/**
 * Load additional shader modules from src/shaders/custom/*.js
 * Each module should export: { id, label, uniforms, vertex, fragment }
 */
export async function loadCustomShaders() {
  // eager: the visuals ship inside the main file. Loading them one by one cost a network
  // round trip each (12 in a row, about 0.8 s on Wi-Fi) before the first picture.
  const modules = import.meta.glob('./custom/*.js', { eager: true });
  const loaded = [];

  for (const path of Object.keys(modules).sort()) {
    try {
      const mod = modules[path];
      const shader = mod.default ?? mod.shader;
      if (!shader?.vertex || !shader?.fragment || !shader?.id) {
        console.warn(`Skipping ${path}: missing id, vertex, or fragment`);
        continue;
      }

      SHADERS[shader.id] = {
        label: shader.label ?? shader.id,
        points: Boolean(shader.points),
        audio: Boolean(shader.audio),
        simulation: shader.simulation ?? null,
        fed: shader.fed ?? null,
        // The picture's alpha says where it is solid (see MIX_FRAG in Visualizer.js).
        ownAlpha: Boolean(shader.ownAlpha),
        // It puts Surface & Texture on its own shapes (src/surface.js).
        surface: Boolean(shader.surface),
        particles: shader.particles ?? null,
        frame: shader.frame ?? null,
        hear: shader.hear ?? null,
        uniforms: tagModeExtras(shader.id, {
          ...(SHADER_UNIFORM_TEMPLATES[shader.id] ?? {}),
          ...(shader.uniforms ?? {}),
        }),
        vertex: shader.vertex,
        fragment: shader.fragment,
      };

      if (!SHADER_IDS.includes(shader.id)) {
        SHADER_IDS.push(shader.id);
      }

      loaded.push(shader.id);
    } catch (err) {
      console.error(`Failed to load shader ${path}`, err);
    }
  }

  sortShaderIds();
  return loaded;
}
