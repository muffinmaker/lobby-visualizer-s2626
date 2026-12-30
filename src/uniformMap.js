import { SHADERS, GLOBAL_UNIFORMS } from './shaders/index.js';
import { CAMERA_UNIFORMS, DEEP_UNIFORMS, LIFE_UNIFORMS, MOUSE_UNIFORMS, POST_UNIFORMS, SHADER_UNIFORM_TEMPLATES, SPIRO_COMPLEXITY } from './uniformSpecs.js';

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

// Flow points used to clamp at 48px from UI ~28 upward. Keep that size through the
// default, then open the rest of the slider up to about 10× (480px).
const FLOW_POINT_ANCHOR_T = 0.28;
const FLOW_POINT_ANCHOR = 1.85;
const FLOW_POINT_MAX = 18.5;

function flowPointToShader(t) {
  if (t <= FLOW_POINT_ANCHOR_T) {
    return 0.5 + (t / FLOW_POINT_ANCHOR_T) * (FLOW_POINT_ANCHOR - 0.5);
  }
  const u = (t - FLOW_POINT_ANCHOR_T) / (1 - FLOW_POINT_ANCHOR_T);
  return FLOW_POINT_ANCHOR + u * u * (FLOW_POINT_MAX - FLOW_POINT_ANCHOR);
}

function flowPointToT(shader) {
  if (shader <= FLOW_POINT_ANCHOR) {
    return ((shader - 0.5) / (FLOW_POINT_ANCHOR - 0.5)) * FLOW_POINT_ANCHOR_T;
  }
  const u = Math.sqrt((shader - FLOW_POINT_ANCHOR) / (FLOW_POINT_MAX - FLOW_POINT_ANCHOR));
  return FLOW_POINT_ANCHOR_T + u * (1 - FLOW_POINT_ANCHOR_T);
}

/**
 * Trails stay for: the part of a mark that fades each frame (at 60 a second). Up to 80 the marks are
 * gone within seconds; from 80 to 99 the time grows to about 5 minutes; 100 never fades.
 */
const TRAIL_LONG_T = 0.8;
const TRAIL_LAST_T = 0.99;
const TRAIL_LONG_FADE = 0.62 * (1 - TRAIL_LONG_T) ** 3;
const TRAIL_LAST_FADE = 0.000118;

function trailFade(t) {
  if (t <= TRAIL_LONG_T) return 0.62 * (1 - t) ** 3;
  if (t > TRAIL_LAST_T + 0.005) return 0;
  const u = Math.min(1, (t - TRAIL_LONG_T) / (TRAIL_LAST_T - TRAIL_LONG_T));
  return TRAIL_LONG_FADE * (TRAIL_LAST_FADE / TRAIL_LONG_FADE) ** u;
}

function trailFadeToT(fade) {
  if (fade >= TRAIL_LONG_FADE) return 1 - Math.cbrt(fade / 0.62);
  if (fade < TRAIL_LAST_FADE * 0.5) return 1;
  const u = Math.log(fade / TRAIL_LONG_FADE) / Math.log(TRAIL_LAST_FADE / TRAIL_LONG_FADE);
  return TRAIL_LONG_T + Math.min(1, u) * (TRAIL_LAST_T - TRAIL_LONG_T);
}

/**
 * Looks saved before "When trails overlap" existed: Trail decay 80 and up all meant "forever" then,
 * and only 100 does now; and faster fades always left a faint shadow, which is now a switch.
 * A look without uTrailBlend is an old one, so it gets the settings that look the same as before.
 */
export function upgradeTrailValues(values) {
  if (!values || values.uTrailDecay === undefined || values.uTrailBlend !== undefined) return values;
  const forever = values.uTrailDecay >= 80;
  return { ...values, uTrailBlend: 0, uTrailGhost: forever ? 0 : 1, uTrailDecay: forever ? 100 : values.uTrailDecay };
}

/**
 * Looks saved before a visual was drawn differently keep what their maker saw. Each visual has one setting
 * that such a look doesn't know yet; without it, the look gets the settings that draw the old picture.
 * `scripts/saved-looks.mjs` compares old looks in two versions.
 */
const OLD_LOOKS = {
  // Shapes were squeezed sideways on wide screens, Color Spread did nothing, and Spiro Flow's third motion was the first one again.
  spiro: { without: 'uRoundShapes', now: (v) => ({ uRoundShapes: 0, uColorSpread: 72, ...(v.uMotion === 2 ? { uMotion: 0 } : {}) }) },
  // Star was a splash, and seven of the ten shapes were circles.
  starspin: { without: 'uRoundShapes', now: (v) => ({ uRoundShapes: 0, uColorSpread: 70, uPointShape: { 0: 0, 1: 1, 4: 10 }[v.uPointShape ?? 4] ?? 0 }) },
  // The field shape was squeezed sideways. The triangle, diamond, star and heart were drawn wrong as well: those are new.
  flow: { without: 'uRoundShapes', now: (v) => ({ uRoundShapes: [2, 3, 5, 7].includes(v.uFieldShape) ? 100 : 0 }) },
  // Only houses, until the towers of the future came. A layer must not take them from today's first preset either.
  city: { without: 'uCityStyle', now: (v) => ({
    uSkylineHeight: 40, uSkylineWidth: 40, uSkylineLevel: 25, uSkylineWindows: 40, uSkylineTint: 35, uSkylineHaze: 35, uCityTowers: 0, uCityPanes: 50, uCityLamps: 0, uCityTraffic: 0, uCityMusic: 0, uCityPace: 35, ...v, uCityStyle: 0,
  }) },
  metaballs: { without: 'uMetaballsFine', now: () => ({ uMetaballsFine: 1 }) },
  // All jellyfish were of one kind and stayed in the picture.
  jelly: { without: 'uSwimUp', now: () => ({ uSwimUp: 0, uSwarmKinds: 0 }) },
  // All gears in a layer were round and of one size, and bigger at the normal value.
  gears: { without: 'uGearMix', now: (v) => ({ uGearMix: 0, uGearPlanets: 0, uGearOvals: 0, uGearRacks: 0, uGearSize: v.uGearSize ?? 50 }) },
  // Center Strength did nothing, except that 0 and 1 were a little weaker.
  kaleido: { without: 'uKaleidoHeavyInk', now: (v) => ({ uKaleidoHeavyInk: 1, uCenterStrength: v.uCenterStrength < 1.85 ? 54 : 65 }) },
};

/** Settings that are gone. A look that was saved with one gets what draws the same picture without it. */
function dropRetired(values) {
  if (!values || !('uTrailAlpha' in values || 'uTrailPersist' in values)) return values;
  // Trail strength (Flow Field) had stopped doing anything: Trails stay for does its work.
  // Keep trail color (Spirograph) was the same as Trails stay for at 100.
  const { uTrailAlpha, uTrailPersist, ...rest } = values;
  return uTrailPersist > 0.5 ? { ...rest, uTrailDecay: 100 } : rest;
}

export function upgradeSavedLook(values, shaderId) {
  const upgraded = dropRetired(upgradeTrailValues(values));
  const old = OLD_LOOKS[shaderId];
  if (!old || !upgraded || !Object.keys(upgraded).length || upgraded[old.without] !== undefined) return upgraded;
  return { ...upgraded, ...old.now(upgraded) };
}

function uiToT(ui, spec) {
  let t = (ui - spec.min) / (spec.max - spec.min || 1);
  t = clamp(t, 0, 1);
  if (spec.invert) t = 1 - t;
  return t;
}

function zoomOutFloorT(spec) {
  if (!(spec.shaderMin > 0) || spec.shaderMax == null) return -Infinity;
  const span = spec.shaderMax - spec.shaderMin || 1;
  return ((spec.shaderMin / 3) - spec.shaderMin) / span;
}

function stretchNegative(t, spec) {
  const scale = spec.negativeScale;
  if (!scale || t >= 0.5) return t;
  return Math.max(0.5 - (0.5 - t) * scale, zoomOutFloorT(spec));
}

function unstretchNegative(t, spec) {
  const scale = spec.negativeScale;
  if (!scale || t >= 0.5) return t;
  return 0.5 - (0.5 - t) / scale;
}

/** Keep the lower part of the slider near the old range, then open the top end. */
function applyFar(t, spec) {
  const far = spec.shaderFar;
  if (far == null || spec.kind === 'zoom') return null;
  const knee = 0.62;
  const span = spec.shaderMax - spec.shaderMin;
  if (t <= knee) return spec.shaderMin + t * span;
  const atKnee = spec.shaderMin + knee * span;
  const u = (t - knee) / (1 - knee);
  return atKnee + Math.pow(u, 0.8) * (far - atKnee);
}

function undoFar(shader, spec) {
  const far = spec.shaderFar;
  if (far == null || spec.kind === 'zoom') return null;
  const knee = 0.62;
  const span = spec.shaderMax - spec.shaderMin;
  const atKnee = spec.shaderMin + knee * span;
  if (shader <= atKnee) return span === 0 ? 0 : (shader - spec.shaderMin) / span;
  const u = Math.max(0, Math.min(1, (shader - atKnee) / (far - atKnee || 1)));
  return knee + Math.pow(u, 1 / 0.8) * (1 - knee);
}

/** closeUp: { from, to }: from this slider value on, grow by the same factor each step, up to `to` at the end. */
function closeUpStart(spec) {
  return applyFar(uiToT(spec.closeUp.from, spec), spec);
}

function applyCloseUp(ui, spec) {
  if (!spec.closeUp || ui <= spec.closeUp.from) return null;
  const start = closeUpStart(spec);
  const f = clamp((ui - spec.closeUp.from) / (spec.max - spec.closeUp.from), 0, 1);
  return start * (spec.closeUp.to / start) ** f;
}

function undoCloseUp(shader, spec) {
  if (!spec.closeUp) return null;
  const start = closeUpStart(spec);
  if (shader <= start) return null;
  const f = Math.log(shader / start) / Math.log(spec.closeUp.to / start);
  return Math.round(spec.closeUp.from + clamp(f, 0, 1) * (spec.max - spec.closeUp.from));
}

/** The zoom exponent from the plain slider mapping, before any zoomEnds. */
function zoomExp(ui, spec) {
  const t = stretchNegative(uiToT(ui, spec), spec);
  return spec.shaderMin + t * (spec.shaderMax - spec.shaderMin);
}

/**
 * zoomEnds: { low: [ui, exp], high: [ui, exp] }. Past that UI value the zoom used to hit the
 * shader's limit and stop changing. Instead, ease on to the given exponent at the slider's end,
 * so the whole slider does something. Values between the two stay exactly as before.
 */
function zoomExpWithEnds(ui, spec) {
  const ends = spec.zoomEnds;
  if (ends?.high && ui > ends.high[0]) {
    const from = zoomExp(ends.high[0], spec);
    const f = (ui - ends.high[0]) / (spec.max - ends.high[0] || 1);
    return from + clamp(f, 0, 1) * (ends.high[1] - from);
  }
  if (ends?.low && ui < ends.low[0]) {
    const from = zoomExp(ends.low[0], spec);
    const f = (ends.low[0] - ui) / (ends.low[0] - spec.min || 1);
    return from + clamp(f, 0, 1) * (ends.low[1] - from);
  }
  return zoomExp(ui, spec);
}

function zoomEndsToUi(exp, spec) {
  const ends = spec.zoomEnds;
  for (const side of ['high', 'low']) {
    const end = ends?.[side];
    if (!end) continue;
    const from = zoomExp(end[0], spec);
    const span = end[1] - from;
    const f = span ? (exp - from) / span : 0;
    if (f > 0) {
      const edge = side === 'high' ? spec.max : spec.min;
      return Math.round(end[0] + clamp(f, 0, 1) * (edge - end[0]));
    }
  }
  return null;
}

function tToUi(t, spec) {
  t = clamp(t, 0, 1);
  if (spec.invert) t = 1 - t;
  return Math.round(spec.min + t * (spec.max - spec.min));
}

export function uiToShader(ui, spec) {
  if (spec.kind === 'rgb') return ui / 255;
  if (spec.kind === 'options') return Math.round(Number(ui));
  if (spec.kind === 'toggle') return ui > 0 ? 1 : 0;
  if (spec.kind === 'count' || spec.kind === 'palette' || spec.kind === 'shape' || spec.kind === 'trailShape' || spec.kind === 'stampShape' || spec.kind === 'pointShape' || spec.kind === 'symmetry' || spec.kind === 'spacingMode' || spec.kind === 'patternType' || spec.kind === 'fieldShape' || spec.kind === 'flowMotion' || spec.kind === 'starMotion' || spec.kind === 'spiroMotion' || spec.kind === 'spectrumLayout' || spec.kind === 'rdPattern' || spec.kind === 'ribbonShape' || spec.kind === 'ribbonSpin' || spec.kind === 'colorMode' || spec.kind === 'seed') {
    return Math.round(Number(ui));
  }
  if (spec.kind === 'speed') {
    const t = uiToT(ui, spec);
    const eased = Math.pow(t, 1.75);
    return (spec.shaderMin ?? 0) + eased * ((spec.shaderMax ?? 1) - (spec.shaderMin ?? 0));
  }
  if (spec.kind === 'zoom') {
    return Math.pow(2, zoomExpWithEnds(ui, spec));
  }
  if (spec.kind === 'flowPoint') {
    return flowPointToShader(uiToT(ui, spec));
  }
  if (spec.kind === 'trailDecay') {
    return 1 - trailFade(uiToT(ui, spec));
  }
  if (spec.kind === 'particles') {
    const t = (ui - spec.min) / (spec.max - spec.min || 1);
    const raw = spec.shaderMin + clamp(t, 0, 1) * (spec.shaderMax - spec.shaderMin);
    return Math.round(raw / 1000) * 1000;
  }

  const t = stretchNegative(uiToT(ui, spec), spec);
  if (spec.shaderMin !== undefined && spec.shaderMax !== undefined) {
    return applyCloseUp(ui, spec) ?? applyFar(t, spec) ?? spec.shaderMin + t * (spec.shaderMax - spec.shaderMin);
  }

  return ui / 100;
}

export function shaderToUi(shader, spec) {
  if (spec.kind === 'rgb') return Math.round(clamp(shader, 0, 1) * 255);
  if (spec.kind === 'options') return Math.round(clamp(shader, spec.min, spec.max));
  if (spec.kind === 'toggle') return shader > 0.5 ? 1 : 0;
  if (spec.kind === 'count' || spec.kind === 'palette' || spec.kind === 'shape' || spec.kind === 'trailShape' || spec.kind === 'stampShape' || spec.kind === 'pointShape' || spec.kind === 'symmetry' || spec.kind === 'spacingMode' || spec.kind === 'patternType' || spec.kind === 'fieldShape' || spec.kind === 'flowMotion' || spec.kind === 'starMotion' || spec.kind === 'spiroMotion' || spec.kind === 'spectrumLayout' || spec.kind === 'rdPattern' || spec.kind === 'ribbonShape' || spec.kind === 'ribbonSpin' || spec.kind === 'colorMode' || spec.kind === 'seed') {
    return Math.round(clamp(shader, spec.min, spec.max));
  }
  if (spec.kind === 'particles') {
    const t = (shader - spec.shaderMin) / (spec.shaderMax - spec.shaderMin || 1);
    return Math.round(spec.min + clamp(t, 0, 1) * (spec.max - spec.min));
  }
  if (spec.kind === 'speed') {
    const span = (spec.shaderMax ?? 1) - (spec.shaderMin ?? 0) || 1;
    const eased = Math.max(0, (shader - (spec.shaderMin ?? 0)) / span);
    const t = Math.pow(eased, 1 / 1.75);
    return tToUi(t, spec);
  }
  if (spec.kind === 'zoom') {
    const exp = Math.log2(Math.max(shader, 1e-6));
    const end = zoomEndsToUi(exp, spec);
    if (end != null) return end;
    const t = (exp - spec.shaderMin) / (spec.shaderMax - spec.shaderMin || 1);
    return tToUi(unstretchNegative(t, spec), spec);
  }
  if (spec.kind === 'flowPoint') {
    return tToUi(flowPointToT(shader), spec);
  }
  if (spec.kind === 'trailDecay') {
    return tToUi(trailFadeToT(Math.max(0, 1 - shader)), spec);
  }

  if (spec.shaderMin !== undefined && spec.shaderMax !== undefined) {
    const close = undoCloseUp(shader, spec);
    if (close != null) return close;
    const undone = undoFar(shader, spec);
    const t = undone ?? (shader - spec.shaderMin) / (spec.shaderMax - spec.shaderMin || 1);
    return tToUi(unstretchNegative(t, spec), spec);
  }

  return Math.round(clamp(shader, 0, 1) * 100);
}

// getSpecMap runs many times a frame (drift, music, smoothing), so each visual's merged
// spec table is built once and reused. Keyed on the visual's own uniforms object, so a
// visual registered later (custom shaders) still gets a fresh table. Callers only read it.
const specCache = new Map();

export function getSpecMap(shaderId) {
  const own = SHADERS[shaderId]?.uniforms ?? SHADER_UNIFORM_TEMPLATES[shaderId] ?? null;
  const hit = specCache.get(shaderId);
  if (hit && hit.own === own) return hit.specs;
  const specs = buildSpecMap(shaderId);
  specCache.set(shaderId, { own, specs });
  return specs;
}

function buildSpecMap(shaderId) {
  const specs = {
    ...GLOBAL_UNIFORMS,
    ...POST_UNIFORMS,
    ...CAMERA_UNIFORMS,
    ...MOUSE_UNIFORMS,
    ...LIFE_UNIFORMS,
    ...DEEP_UNIFORMS,
    ...(SHADERS[shaderId]?.uniforms ?? SHADER_UNIFORM_TEMPLATES[shaderId] ?? {}),
  };
  if (shaderId === 'spiro') specs.uComplexity = SPIRO_COMPLEXITY;
  if (specs.uZoom && (specs.uZoom.shaderMin ?? 0) < 0) {
    specs.uZoom = { ...specs.uZoom, negativeScale: 3 };
  }
  return specs;
}

export function mergeShaderDefaults(state, shaderId) {
  const specs = getSpecMap(shaderId);
  for (const [key, spec] of Object.entries(specs)) {
    if (state[key] === undefined) {
      state[key] = spec.value;
    }
  }
  return state;
}

export function toShaderValues(uiValues, shaderId) {
  const specs = getSpecMap(shaderId);
  const out = {};

  for (const [key, spec] of Object.entries(specs)) {
    const ui = key in uiValues ? uiValues[key] : spec.value;
    out[key] = uiToShader(ui, spec);
  }

  return out;
}

export function roundUiValue(value, spec) {
  if (spec.step >= 1) return Math.round(value);
  return Math.round(value);
}

export function normalizeUiValues(values, shaderId) {
  const specs = getSpecMap(shaderId);
  const out = { ...values };

  for (const [key, spec] of Object.entries(specs)) {
    if (key in out) {
      out[key] = roundUiValue(clamp(out[key], spec.min, spec.max), spec);
    }
  }

  return out;
}
