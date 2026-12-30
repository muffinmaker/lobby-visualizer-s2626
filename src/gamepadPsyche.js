import { GLOBAL_UNIFORMS } from './shaders/index.js';
import { panStepsPerPixel, sensitivityFactor, zoomAfterPinch } from './mouseSensitivity.js';
import { LOOK_UP_MOST, PLACES, splitDrag, turning, turnPerScreen } from './turning.js';
import { getSpecMap, toShaderValues } from './uniformMap.js';

/** Per-shader D-pad: ▲▼ zoom, ◀▶ element counts. */
const PSYCHE_PROFILES = {
  spocks: {
    horizontal: { key: 'uRotate', label: 'Rotate' },
  },
  spiro: {
    horizontal: { key: 'uOrbitCount', label: 'Orbits' },
  },
  kaleido: {
    horizontal: { key: 'uSegments', label: 'Mirrors' },
  },
  flow: {
    horizontal: { key: 'uParticleCount', label: 'Particles' },
  },
  metaballs: {
    horizontal: { key: 'uBallCount', label: 'Blobs' },
  },
  wormhole: {
    horizontal: { key: 'uChevrons', label: 'Ribs' },
  },
  ribbons: {
    horizontal: { key: 'uRibbonCount', label: 'Ribbons' },
  },
  layers: {
    horizontal: { key: 'uLayerCount', label: 'Layers' },
  },
  aurora: { horizontal: { key: 'uCurtains', label: 'Curtains' } },
  fireworks: { horizontal: { key: 'uShells', label: 'Rockets' } },
  particles: { horizontal: { key: 'uGrains', label: 'Particles' } },
  skygarden: { horizontal: { key: 'uIslands', label: 'Islands' } },
  sunwindow: { horizontal: { key: 'uSunPetals', label: 'Petals' } },
  gardentown: { horizontal: { key: 'uPlotSize', label: 'Plot size' } },
  landscape: { horizontal: { key: 'uRidges', label: 'Ridges' } },
  city: { horizontal: { key: 'uSkylineHeight', label: 'Building height' } },
  water: { horizontal: { key: 'uShoreLevel', label: 'Water level' } },
  rain: { horizontal: { key: 'uDropCount', label: 'Drops' } },
  jelly: { horizontal: { key: 'uSwarm', label: 'Jellyfish' } },
  gears: { horizontal: { key: 'uGearLayers', label: 'Layers' } },
  coderain: { horizontal: { key: 'uRainLayers', label: 'Layers' } },
  smoke: { horizontal: { key: 'uThickness', label: 'Thickness' } },
};

/** A stick pushed all the way, per second: screens moved, and steps of the Camera zoom and Camera angle sliders. */
const STICK_PAN = 0.6;
const STICK_ZOOM = 28;
const STICK_TURN = 14;

const clampRange = (value, min, max) => Math.max(min, Math.min(max, value));

function getZoomEntry(shaderId) {
  const specs = getSpecMap(shaderId);
  if (specs.uZoom) {
    return { key: 'uZoom', label: 'Zoom' };
  }
  return { key: 'uScale', label: 'Zoom', global: true };
}

function getSlideHorizontalEntry(shaderId) {
  const specs = getSpecMap(shaderId);
  if (specs.uRotate) {
    return { key: 'uRotate', label: 'Rotate' };
  }
  return { key: 'uSpeed', label: 'Speed', global: true };
}

function getSlideVerticalEntry() {
  return { key: 'uSpeed', label: 'Speed', global: true };
}

function getSpec(settings, key, global) {
  if (global || GLOBAL_UNIFORMS[key]) return GLOBAL_UNIFORMS[key];
  return settings.getSpecForKey(key) ?? getSpecMap(settings.state.shader)[key];
}

function clampValue(value, spec) {
  const min = spec.min ?? 0;
  const max = spec.max ?? 100;
  let next = value;
  if (spec.step && spec.step >= 1) {
    next = Math.round(value);
  } else if (spec.step && spec.step > 0 && spec.step < 1) {
    next = Math.round(value / spec.step) * spec.step;
    next = parseFloat(next.toPrecision(12));
  } else {
    next = Math.round(value);
  }
  return Math.max(min, Math.min(max, next));
}

/** Visuals that are one thing with empty space around it: dragging them all the way out would leave a black screen. */
const ONE_THING = new Set(['orb', 'knot', 'mandala', 'gem', 'lace']);

export function createGamepadPsyche({ settings, onToast }) {
  const dragCarryX = { value: 0 };
  const dragCarryY = { value: 0 };
  const rotateCarry = { value: 0 };
  let lastGestureLabel = '';

  function getProfile(shaderId = settings.state.shader) {
    return PSYCHE_PROFILES[shaderId] ?? { horizontal: null };
  }

  function setControllerValue(entry, next) {
    const controller = entry.global
      ? settings.gui.controllersRecursive().find((c) => c.property === entry.key)
      : settings.uniformControllers.get(entry.key);
    if (!controller) return;
    controller.setValue(next);
    controller.updateDisplay();
  }

  function nudgeEntry(entry, delta) {
    const spec = getSpec(settings, entry.key, entry.global);
    if (!spec) return null;

    const stepScale = entry.stepScale ?? 1;
    const step = (spec.step ?? 1) * stepScale;
    const current = settings.state[entry.key] ?? spec.value;
    const next = clampValue(current + delta * step, spec);
    if (next === current) return null;

    settings.state[entry.key] = next;
    setControllerValue(entry, next);
    return { key: entry.key, label: entry.label, value: next };
  }

  function applyChanges(changes, rebuild) {
    if (!changes.length) return false;
    settings.handleValueChange(rebuild);
    return true;
  }

  function adjustVertical(delta, { silent = false } = {}) {
    const entry = getZoomEntry(settings.state.shader);
    const spec = getSpec(settings, entry.key, entry.global);
    // Pinch apart and Arrow Up zoom in. Inverted sliders store zoom-out at the high end.
    const signed = spec?.invert ? -delta : delta;
    const result = nudgeEntry(entry, signed);
    if (!result) return null;

    applyChanges([result], Boolean(spec?.rebuild));
    if (!silent) onToast?.(`${result.label} ${result.value}`);
    return [result];
  }

  function adjustHorizontal(delta) {
    const profile = getProfile();
    const entry = profile.horizontal;
    if (!entry) {
      onToast?.('Nothing to add or take away on this visual');
      return null;
    }

    const result = nudgeEntry(entry, delta);
    if (!result) return null;

    const spec = getSpec(settings, entry.key, entry.global);
    applyChanges([result], Boolean(spec?.rebuild));
    onToast?.(`${result.label} ${result.value}`);
    return [result];
  }

  function consumeAxis(carry, amount, pixelsPerStep) {
    carry.value += amount / pixelsPerStep;
    const steps = Math.trunc(carry.value);
    carry.value -= steps;
    return steps;
  }

  function adjustSlideDrag(dx, dy) {
    const horizontal = getSlideHorizontalEntry(settings.state.shader);
    const vertical = getSlideVerticalEntry();
    const changes = [];
    let rebuild = false;

    const xSteps = consumeAxis(dragCarryX, dx, horizontal.key === 'uRotate' ? 10 : 14);
    const ySteps = consumeAxis(dragCarryY, -dy, 16);

    if (xSteps) {
      const result = nudgeEntry(horizontal, xSteps);
      if (result) {
        changes.push(result);
        rebuild = rebuild || Boolean(getSpec(settings, horizontal.key, horizontal.global)?.rebuild);
        lastGestureLabel = `${result.label} ${result.value}`;
      }
    }

    if (ySteps && vertical.key !== horizontal.key) {
      const result = nudgeEntry(vertical, ySteps);
      if (result) {
        changes.push(result);
        rebuild = rebuild || Boolean(getSpec(settings, vertical.key, vertical.global)?.rebuild);
        lastGestureLabel = `${result.label} ${result.value}`;
      }
    } else if (ySteps && vertical.key === horizontal.key && !xSteps) {
      const result = nudgeEntry(vertical, ySteps);
      if (result) {
        changes.push(result);
        lastGestureLabel = `${result.label} ${result.value}`;
      }
    }

    applyChanges(changes, rebuild);
    return changes;
  }

  /**
   * Move the picture: dx and dy are pixels of dragging. Unlike the other gestures this keeps the
   * fractions instead of moving in whole slider steps, so the picture glides. It goes where the
   * hand goes on every visual, and keeps up with it.
   */
  function adjustPan(dx, dy) {
    const { state } = settings;
    const [stepX, stepY] = panStepsPerPixel(
      state.shader,
      toShaderValues(state, state.shader),
      state.mouseSensitivity,
      window.innerWidth,
      window.innerHeight,
      { signed: true },
    );
    // Where dragging ends doesn't depend on Mouse sensitivity.
    const [evenX, evenY] = panStepsPerPixel(state.shader, toShaderValues(state, state.shader), 50, window.innerWidth, window.innerHeight);
    settings.visualizer.followClosely(['uPanX', 'uPanY']);
    // The camera may have turned and zoomed the finished picture: do the same to the drag.
    const { angle = 0, zoom = 1 } = settings.visualizer.camera ?? {};
    const scale = 1 / Math.max(zoom, 0.05);
    const right = (dx * Math.cos(angle) + dy * Math.sin(angle)) * scale;
    const up = (dx * Math.sin(angle) - dy * Math.cos(angle)) * scale;
    let moved = false;
    for (const [key, delta] of [['uPanX', right * stepX], ['uPanY', up * stepY]]) {
      const spec = GLOBAL_UNIFORMS[key];
      const current = state[key] ?? spec.value;
      let next = Math.max(spec.min, Math.min(spec.max, current + delta));
      if (ONE_THING.has(state.shader)) {
        // Stop where a part of it still shows. Closer up it is bigger, so it may go further.
        const pixels = (key === 'uPanX' ? window.innerWidth : window.innerHeight) * 0.45;
        const closer = 2 ** (Math.max(0, (state.uZoom ?? 50) - 60) / 12);
        const most = pixels * closer * scale * Math.abs(key === 'uPanX' ? evenX : evenY);
        if (Math.abs(next - spec.value) > Math.max(most, Math.abs(current - spec.value))) {
          next = spec.value + Math.sign(next - spec.value) * Math.max(most, Math.abs(current - spec.value));
        }
      }
      if (key === 'uPanY' && PLACES.has(state.shader)) {
        // Straight up or down is as far as you can look: don't let the slider run on behind it.
        const most = (LOOK_UP_MOST * (spec.max - spec.min)) / (spec.shaderMax - spec.shaderMin);
        next = Math.max(spec.value - most, Math.min(spec.value + most, next));
      }
      if (next === current) continue;
      settings.byHand = true; // Smooth changes would lag behind the hand
      settings.uniformControllers.get(key)?.setValue(next); // also redraws and updates the menu
      settings.byHand = false;
      moved = true;
    }
    if (moved) lastGestureLabel = `Look ${Math.round(state.uPanX)},${Math.round(state.uPanY)}`;
  }

  /** Drag with the scroll wheel pressed: turn the Orb and the illusions themselves, the others as a whole picture. */
  function adjustTurn(dx, dy) {
    const { state } = settings;
    const { turn: keys, turnWay = 1 } = turning(state);
    const specs = getSpecMap(state.shader);
    const perPixel = (turnPerScreen(state, toShaderValues(state, state.shader).uZoom)
      * sensitivityFactor(state.mouseSensitivity)) / Math.max(window.innerHeight, 1);
    settings.visualizer.followClosely(Object.values(keys));
    for (const [key, pixels] of splitDrag(keys, dx, dy)) {
      if (!pixels) continue;
      const spec = specs[key];
      const range = spec.max - spec.min;
      const next = (state[key] ?? spec.value) + (pixels * turnWay * perPixel * range) / (Math.PI * 2);
      // The two ends of the slider are the same angle, so go round from one to the other.
      const rounds = Math.floor((next - spec.min) / range);
      if (rounds) settings.visualizer.shiftAngle(key, -rounds * Math.PI * 2);
      settings.uniformControllers.get(key)?.setValue(next - rounds * range);
    }
    lastGestureLabel = `Turn ${Object.values(keys).map((key) => Math.round(state[key])).join(',')}`;
  }

  function spinLabel(keys) {
    const amounts = Object.values(keys).map((key) => Math.round((settings.state[key] - 50) * 2));
    if (amounts.every((amount) => amount === 0)) return 'Turning: still';
    if (keys.y) return `Turning ${Math.min(100, Math.round(Math.hypot(...amounts)))}%`;
    return `Turning ${amounts[0] > 0 ? '↻' : '↺'} ${Math.abs(amounts[0])}%`;
  }

  /** One-finger swipe: how fast and which way the picture keeps turning. A swipe across the screen is full speed. */
  function adjustSpin(dx, dy) {
    const { state } = settings;
    const { spin: keys, spinWay = 1, swipeUp } = turning(state);
    // Up and down: look up, or turn as far as the finger goes. Nothing keeps rolling head over heels there.
    if (swipeUp && dy) {
      if (swipeUp === 'pan') adjustPan(0, dy);
      else adjustTurn(0, dy);
      dy = 0;
    }
    const specs = getSpecMap(state.shader);
    const perPixel = (50 * sensitivityFactor(state.mouseSensitivity))
      / Math.max(Math.min(window.innerWidth, window.innerHeight), 1);
    settings.visualizer.followClosely(Object.values(keys));
    for (const [key, pixels] of splitDrag(keys, dx, dy)) {
      const spec = specs[key];
      const current = state[key] ?? spec.value;
      const next = Math.max(spec.min, Math.min(spec.max, current + pixels * spinWay * perPixel));
      if (next !== current) settings.uniformControllers.get(key)?.setValue(next);
    }
    lastGestureLabel = spinLabel(keys);
  }

  /** The finger let go: almost still becomes really still, or it would creep forever. */
  function settleSpin() {
    const keys = turning(settings.state).spin;
    for (const key of Object.values(keys)) {
      const value = settings.state[key];
      if (value !== 50 && Math.abs(value - 50) < 3) settings.uniformControllers.get(key)?.setValue(50);
    }
    lastGestureLabel = spinLabel(keys);
  }

  /** Two fingers moving apart (ratio above 1) zoom in, moving together zoom out. seconds: how gently. */
  function adjustPinch(ratio, seconds) {
    const entry = getZoomEntry(settings.state.shader);
    const spec = getSpec(settings, entry.key, entry.global);
    const current = settings.state[entry.key] ?? spec.value;
    const next = zoomAfterPinch(settings.state.shader, spec, current, ratio);
    settings.visualizer.followClosely([entry.key], seconds);
    if (Math.abs(next - current) > 1e-4) setControllerValue(entry, next);
    return Math.round(next);
  }

  function adjustRotate(deltaDegrees) {
    const shaderId = settings.state.shader;
    const specs = getSpecMap(shaderId);
    const choice = ['uRotate', 'uTwistAmount', 'uTwist', 'uSpin'].find((key) => specs[key]);
    if (!choice) return null;
    const labels = { uRotate: 'Rotate', uTwistAmount: 'Twist', uTwist: 'Twist', uSpin: 'Spin' };
    const steps = consumeAxis(rotateCarry, deltaDegrees, 6);
    if (!steps) return null;
    const result = nudgeEntry({ key: choice, label: labels[choice] }, steps);
    if (!result) return null;
    applyChanges([result], false);
    lastGestureLabel = `${result.label} ${result.value}`;
    return [result];
  }

  /** Gamepad sticks: the left one moves the picture, the right one zooms (up, down) and turns the camera. */
  function adjustSticks([leftX, leftY], [rightX, rightY], seconds) {
    const { state } = settings;
    if (leftX || leftY) {
      const pixels = STICK_PAN * Math.min(window.innerWidth, window.innerHeight) * seconds;
      adjustPan(leftX * pixels, leftY * pixels, { hand: true });
    }
    settings.byHand = true; // Smooth changes would lag behind the stick
    settings.visualizer.followClosely(['uViewZoom', 'uViewRotate']);
    if (rightY) {
      const zoom = clampRange((state.uViewZoom ?? 50) - rightY * STICK_ZOOM * seconds, 0, 100);
      settings.uniformControllers.get('uViewZoom')?.setValue(zoom);
    }
    if (rightX) {
      const angle = (state.uViewRotate ?? 50) + rightX * STICK_TURN * seconds;
      // The two ends of the slider are the same angle, so go round from one to the other.
      const rounds = Math.floor(angle / 100);
      if (rounds) settings.visualizer.shiftAngle('uViewRotate', -rounds * Math.PI * 2);
      settings.uniformControllers.get('uViewRotate')?.setValue(angle - rounds * 100);
    }
    settings.byHand = false;
  }

  function resetGestureCarry() {
    dragCarryX.value = 0;
    dragCarryY.value = 0;
    rotateCarry.value = 0;
  }

  function toastLastGesture() {
    if (lastGestureLabel) onToast?.(lastGestureLabel);
    lastGestureLabel = '';
  }

  return {
    adjustVertical,
    adjustHorizontal,
    adjustSlideDrag,
    adjustPan,
    adjustTurn,
    adjustSpin,
    settleSpin,
    adjustPinch,
    adjustSticks,
    adjustRotate,
    resetGestureCarry,
    toastLastGesture,
    getProfile,
  };
}
