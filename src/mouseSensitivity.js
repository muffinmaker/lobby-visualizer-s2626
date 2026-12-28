// How far the picture moves when you drag or scroll on it ("Mouse sensitivity" in Camera &
// Motion). It is about your hand, not the look, so it is remembered in this browser and is not
// part of presets, share links, Randomize or drift.
import { panPerScreen } from './autoMouse.js';
import { getSpecMap, uiToShader } from './uniformMap.js';

const STORAGE_KEY = 'lobby-visualizer-mouse-sensitivity';

/** 50 = the picture moves exactly as far as the mouse does. */
export const MOUSE_SENSITIVITY_DEFAULT = 50;

export function loadMouseSensitivity() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    const value = Number(stored);
    if (stored !== null && value >= 0 && value <= 100) return value;
  } catch {
    /* ignore */
  }
  return MOUSE_SENSITIVITY_DEFAULT;
}

export function saveMouseSensitivity(value) {
  try {
    localStorage.setItem(STORAGE_KEY, String(value));
  } catch {
    /* ignore */
  }
}

/** Slider (0-100) to speed: 0 is an eighth of the mouse's own speed, 50 the same, 100 eight times. */
export function sensitivityFactor(slider) {
  return 2 ** ((slider - 50) * 0.06);
}

/**
 * How many steps on the Pan sliders one screen pixel of dragging is worth, as [left/right, up/down].
 * Every visual reads its pan in different units, so this keeps the feel the same on all of them.
 * signed: negative where a higher Pan value moves that visual the other way.
 */
export function panStepsPerPixel(shaderId, shaderValues, slider, width, height, { signed = false } = {}) {
  const specs = getSpecMap(shaderId);
  const perScreen = panPerScreen(shaderId, shaderValues, width / Math.max(height, 1));
  return [specs.uPanX, specs.uPanY].map((spec, i) => {
    const uiPerUnit = (spec.max - spec.min) / (spec.shaderMax - spec.shaderMin);
    return ((signed ? perScreen[i] : Math.abs(perScreen[i])) * uiPerUnit * sensitivityFactor(slider)) / Math.max(height, 1);
  });
}

/** Pinching: spreading the fingers to twice the distance makes the picture 2 to this power bigger. */
const PINCH_POWER = 3;

/** One click of a scroll wheel (about 100) makes the picture a fifth bigger or smaller. */
const WHEEL_ZOOM = 0.0006;

/** A scroll (WheelEvent) as the same kind of ratio a pinch gives. Up zooms in. */
export function wheelRatio(event, slider) {
  const pixels = event.deltaY * [1, 16, 400][event.deltaMode];
  // Pinching on a trackpad arrives as a scroll with Control held, in much smaller amounts.
  if (event.ctrlKey || event.metaKey) return Math.exp(-Math.max(-25, Math.min(25, pixels)) / 100);
  return Math.exp(-Math.max(-300, Math.min(300, pixels)) * WHEEL_ZOOM * sensitivityFactor(slider));
}

/** How big a visual is drawn at this zoom value, as a logarithm. Each shader reads uZoom its own way. */
function logSize(shaderId, zoom) {
  if (shaderId === 'spocks') return -0.08 * zoom;
  const log = Math.log(Math.max(Math.abs(zoom), 1e-4));
  if (shaderId === 'spiro' || shaderId === 'starspin') return -0.65 * log;
  if (shaderId === 'flow') return -0.55 * log;
  return log;
}

/**
 * The Zoom slider value after a pinch. ratio is how much farther apart the fingers are than before:
 * above 1 zooms in, on every visual. Works on the size you see, so the feel is the same everywhere.
 */
export function zoomAfterPinch(shaderId, spec, ui, ratio) {
  const sizeAt = (value) => logSize(shaderId, uiToShader(value, spec));
  const target = sizeAt(ui) + PINCH_POWER * Math.log(ratio);
  // A higher slider value is always bigger, so halve the range until it fits.
  let low = ratio > 1 ? ui : spec.min;
  let high = ratio > 1 ? spec.max : ui;
  for (let i = 0; i < 24; i += 1) {
    const mid = (low + high) / 2;
    if (sizeAt(mid) < target) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}
