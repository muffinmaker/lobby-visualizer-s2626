// How far the picture moves when you drag or scroll on it ("Mouse sensitivity" in Camera &
// Motion). It is about your hand, not the look, so it is remembered in this browser and is not
// part of presets, share links, Randomize or drift.
import { panPerScreen } from './autoMouse.js';
import { getSpecMap } from './uniformMap.js';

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
 */
export function panStepsPerPixel(shaderId, shaderValues, slider, width, height) {
  const specs = getSpecMap(shaderId);
  const perScreen = panPerScreen(shaderId, shaderValues, width / Math.max(height, 1));
  return [specs.uPanX, specs.uPanY].map((spec, i) => {
    const uiPerUnit = (spec.max - spec.min) / (spec.shaderMax - spec.shaderMin);
    return (Math.abs(perScreen[i]) * uiPerUnit * sensitivityFactor(slider)) / Math.max(height, 1);
  });
}
