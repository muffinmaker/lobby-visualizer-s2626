import { SHADERS, GLOBAL_UNIFORMS } from './shaders/index.js';
import { CAMERA_UNIFORMS, MOUSE_UNIFORMS, POST_UNIFORMS, SHADER_UNIFORM_TEMPLATES, SPIRO_COMPLEXITY } from './uniformSpecs.js';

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

function tToUi(t, spec) {
  t = clamp(t, 0, 1);
  if (spec.invert) t = 1 - t;
  return Math.round(spec.min + t * (spec.max - spec.min));
}

export function uiToShader(ui, spec) {
  if (spec.kind === 'rgb') return ui / 255;
  if (spec.kind === 'options') return Math.round(Number(ui));
  if (spec.kind === 'toggle') return ui > 0 ? 1 : 0;
  if (spec.kind === 'count' || spec.kind === 'palette' || spec.kind === 'shape' || spec.kind === 'trailShape' || spec.kind === 'stampShape' || spec.kind === 'pointShape' || spec.kind === 'symmetry' || spec.kind === 'spacingMode' || spec.kind === 'patternType' || spec.kind === 'fieldShape' || spec.kind === 'flowMotion' || spec.kind === 'starMotion' || spec.kind === 'spiroMotion' || spec.kind === 'chamberForm' || spec.kind === 'spectrumLayout' || spec.kind === 'rdPattern' || spec.kind === 'ribbonShape' || spec.kind === 'ribbonSpin' || spec.kind === 'colorMode') {
    return Math.round(Number(ui));
  }
  if (spec.kind === 'speed') {
    const t = uiToT(ui, spec);
    const eased = Math.pow(t, 1.75);
    return (spec.shaderMin ?? 0) + eased * ((spec.shaderMax ?? 1) - (spec.shaderMin ?? 0));
  }
  if (spec.kind === 'zoom') {
    const t = stretchNegative(uiToT(ui, spec), spec);
    const exp = spec.shaderMin + t * (spec.shaderMax - spec.shaderMin);
    return Math.pow(2, exp);
  }
  if (spec.kind === 'flowPoint') {
    return flowPointToShader(uiToT(ui, spec));
  }
  if (spec.kind === 'trailDecay') {
    const t = uiToT(ui, spec);
    const fade = (1 - t) * (1 - t) * (1 - t);
    return 1 - fade * 0.62;
  }
  if (spec.kind === 'particles') {
    const t = (ui - spec.min) / (spec.max - spec.min || 1);
    const raw = spec.shaderMin + clamp(t, 0, 1) * (spec.shaderMax - spec.shaderMin);
    return Math.round(raw / 1000) * 1000;
  }

  const t = stretchNegative(uiToT(ui, spec), spec);
  if (spec.shaderMin !== undefined && spec.shaderMax !== undefined) {
    return applyFar(t, spec) ?? spec.shaderMin + t * (spec.shaderMax - spec.shaderMin);
  }

  return ui / 100;
}

export function shaderToUi(shader, spec) {
  if (spec.kind === 'rgb') return Math.round(clamp(shader, 0, 1) * 255);
  if (spec.kind === 'options') return Math.round(clamp(shader, spec.min, spec.max));
  if (spec.kind === 'toggle') return shader > 0.5 ? 1 : 0;
  if (spec.kind === 'count' || spec.kind === 'palette' || spec.kind === 'shape' || spec.kind === 'trailShape' || spec.kind === 'stampShape' || spec.kind === 'pointShape' || spec.kind === 'symmetry' || spec.kind === 'spacingMode' || spec.kind === 'patternType' || spec.kind === 'fieldShape' || spec.kind === 'flowMotion' || spec.kind === 'starMotion' || spec.kind === 'spiroMotion' || spec.kind === 'chamberForm' || spec.kind === 'spectrumLayout' || spec.kind === 'rdPattern' || spec.kind === 'ribbonShape' || spec.kind === 'ribbonSpin' || spec.kind === 'colorMode') {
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
    const t = (exp - spec.shaderMin) / (spec.shaderMax - spec.shaderMin || 1);
    return tToUi(unstretchNegative(t, spec), spec);
  }
  if (spec.kind === 'flowPoint') {
    return tToUi(flowPointToT(shader), spec);
  }
  if (spec.kind === 'trailDecay') {
    const fade = Math.max(0, (1 - shader) / 0.62);
    const t = 1 - Math.cbrt(fade);
    return tToUi(t, spec);
  }

  if (spec.shaderMin !== undefined && spec.shaderMax !== undefined) {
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
