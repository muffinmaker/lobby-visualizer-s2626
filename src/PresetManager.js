import { randomizeSpecs, randomBetween } from './randomize.js';
import { getKeysForChaosMode } from './chaosModes.js';
import { getSpecMap, upgradeSavedLook, upgradeTrailValues } from './uniformMap.js';
import { BACKGROUND_UNIFORMS } from './uniformSpecs.js';
import { SHADERS, SHADER_IDS, SHOW_IDS, GLOBAL_UNIFORMS } from './shaders/index.js';
import { takePresetName } from './presetNames.js';
import { changesInSteps } from './smoothChanges.js';
import {
  loadSavedPresets,
  writeSavedPresets,
  toStoredPreset,
  CAN_SAVE_TO_PROJECT,
  projectFileIsBehind,
} from './SavedPresetStore.js';
import { cleanScene } from './presetLayers.js';
import { keep, recallNumber, recallSwitch } from './store.js';
import { PRESET_LIST } from './presetList.js';

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
// Extra-gentle easing for motion-driving sliders during preset cross-fades.
const easeInOutQuint = (t) =>
  t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2;

const MOTION_BLEND_KEYS = new Set([
  'uSpeed',
  'uComplexity',
  'uWarp',
  'uTwist',
  'uTwistAmount',
  'uSwirl',
  'uTunnelDepth',
  'uRingSize',
]);

// The -3: the normal setting used to be off. Everyone starts once from the new one, on.
const SMOOTH_TRANSITIONS_KEY = 'lobby-smooth-transitions-3';
const FADE_LENGTH_KEY = 'lobby-smooth-transition-seconds';
export const FADE_LENGTH = { min: 0.5, max: 30, normal: 6 };




function pickRandom(arr, exclude) {
  let choices = exclude ? arr.filter((x) => x !== exclude) : arr;
  if (!choices.length) choices = arr;
  return choices[Math.floor(Math.random() * choices.length)];
}

function randomizeUniforms(shaderId, target = {}) {
  const result = randomizeSpecs(GLOBAL_UNIFORMS, target);
  const shader = SHADERS[shaderId];
  if (shader) randomizeSpecs(shader.uniforms, result);
  result.uSpeed = clamp(Math.round(result.uSpeed * 0.7), GLOBAL_UNIFORMS.uSpeed.min, 9);
  result.uBrightness = clamp(result.uBrightness, 25, 80);
  return result;
}

/** Built-in presets that got another name: old name -> new name. Shared links still have the old one. */
export const RENAMED_PRESETS = { Nursery: 'Tiny Jellyfish' };

export const PRESETS = PRESET_LIST.map((preset) => ({ ...preset, values: upgradeTrailValues({ ...preset.values }) }));

export class PresetManager {
  constructor() {
    // Copies: a preset remembers slider changes, and PRESETS must stay as they were made.
    this.presets = PRESETS.map((preset) => ({ ...preset, values: { ...preset.values } }));
    this.loadSavedPresets();
    const flowIndex = this.presets.findIndex((preset) => preset.shader === 'flow');
    this.currentIndex = flowIndex >= 0 ? flowIndex : 0;
    this.activeShader = this.presets[this.currentIndex]?.shader ?? 'flow';
    this.getLiveValues = null;
    this.autoCycle = false;
    this.cycleInterval = 45;
    /** Set by main.js: true while a change that is due should wait for the beat. */
    this.holdChange = null;
    /** Changes the values of the next preset on its way to the picture (src/dayShow.js), else null. */
    this.dress = null;
    this.transitionDuration = recallNumber(FADE_LENGTH_KEY, FADE_LENGTH.normal, FADE_LENGTH.min, FADE_LENGTH.max);
    this.smoothTransitions = recallSwitch(SMOOTH_TRANSITIONS_KEY, true);
    this.randomizeOnCycle = true;
    this.elapsed = 0;
    this.transitionElapsed = 0;
    this.isTransitioning = false;
    this.fromState = null;
    this.toState = null;
    this.listeners = new Set();
  }

  loadSavedPresets() {
    const saved = loadSavedPresets();
    // Saved looks of a visual that no longer exists (Chamber) can't be shown, but stay in the file.
    this.retiredPresets = [];
    for (const entry of saved) {
      if (!entry?.name || !entry.shader) continue;
      if (!SHADERS[entry.shader]) {
        this.retiredPresets.push(entry);
        continue;
      }
      if (this.presets.some((p) => p.name === entry.name)) continue;
      this.presets.push({
        id: entry.id ?? `saved-${entry.name}`,
        name: entry.name,
        shader: entry.shader,
        values: upgradeSavedLook({ ...entry.values }, entry.shader),
        ...cleanScene(entry),
        custom: true,
        saved: true,
        savedAt: entry.savedAt,
      });
    }
    // Under `npm run dev`, copy presets that only this browser had into the project file.
    if (CAN_SAVE_TO_PROJECT && projectFileIsBehind(this.savedPresetList())) {
      this.persistSavedPresets();
    }
  }

  setLiveValuesGetter(fn) {
    this.getLiveValues = fn;
  }

  setActiveShader(shaderId) {
    if (shaderId && shaderId !== this.activeShader) {
      this.activeShader = shaderId;
      this.notify('activeShaderChanged', { shader: shaderId });
    }
  }

  getPresetsForShader(shaderId = this.activeShader) {
    return this.presets.filter((p) => p.shader === shaderId);
  }

  getShaderPresetIndices(shaderId = this.activeShader) {
    return this.presets
      .map((p, i) => (p.shader === shaderId ? i : -1))
      .filter((i) => i >= 0);
  }

  getPresetNames(shaderId = this.activeShader) {
    return this.getPresetsForShader(shaderId).map((p) => p.name);
  }

  getPresetPosition(shaderId = this.activeShader) {
    const indices = this.getShaderPresetIndices(shaderId);
    if (!indices.length) return { current: 0, total: 0 };
    const pos = indices.indexOf(this.currentIndex);
    return {
      current: pos >= 0 ? pos + 1 : 1,
      total: indices.length,
    };
  }

  allNames() {
    return new Set(this.presets.map((p) => p.name));
  }

  findIndexByName(name) {
    return this.presets.findIndex((p) => p.name === name);
  }

  isBuiltin(name) {
    return PRESETS.some((p) => p.name === name);
  }

  getBuiltinOriginal(name, shaderId = this.activeShader) {
    return PRESETS.find((p) => p.name === name && p.shader === shaderId);
  }

  canResetToOriginals() {
    const preset = this.currentPreset;
    return Boolean(this.getBuiltinOriginal(preset.name, preset.shader));
  }

  resetToOriginals({ immediate = false } = {}) {
    immediate = this.resolveImmediate(immediate);
    const preset = this.currentPreset;
    const original = this.getBuiltinOriginal(preset.name, preset.shader);
    if (!original) return false;

    const originalValues = this.mergePresetValues(original.values, {});
    Object.assign(preset.values, originalValues);
    preset.display = original.display ? { ...original.display } : undefined;

    const live = this.getLiveValues?.() ?? { ...preset.values };
    const toState = {
      shader: this.activeShader,
      values: originalValues,
      display: preset.display,
    };

    if (immediate) {
      this.isTransitioning = false;
      this.fromState = null;
      this.toState = null;
      this.transitionElapsed = 0;
      this.notify('preset', {
        preset,
        values: originalValues,
        display: preset.display,
        shader: this.activeShader,
        reset: true,
      });
      return true;
    }

    this.fromState = { shader: this.activeShader, values: { ...live } };
    this.toState = toState;
    this.isTransitioning = true;
    this.transitionElapsed = 0;
    this.elapsed = 0;
    this.notify('transitionStart', {
      from: preset,
      to: preset,
      toState,
      reset: true,
    });
    return true;
  }

  mergePresetValues(presetValues, baseValues = {}) {
    const specs = getSpecMap(this.activeShader);
    const merged = { ...baseValues };
    for (const key of Object.keys(specs)) {
      if (key in presetValues) merged[key] = presetValues[key];
    }
    for (const [key, spec] of Object.entries(BACKGROUND_UNIFORMS)) {
      if (key in presetValues) merged[key] = presetValues[key];
      else if (!(key in merged)) merged[key] = spec.value;
    }
    return merged;
  }

  createRandomPreset(options = {}) {
    const shader = options.shader ?? this.activeShader;
    const name = takePresetName(this.allNames());
    const values = randomizeUniforms(shader, {});
    const preset = {
      id: `session-${crypto.randomUUID()}`,
      name,
      shader,
      values,
      custom: true,
      saved: false,
    };
    this.presets.push(preset);
    this.notify('presetsChanged', { preset });
    this.goTo(this.presets.length - 1, {
      immediate: options.immediate ?? false,
      randomize: false,
    });
    return preset;
  }

  suggestSaveName() {
    const current = this.currentPreset;
    if (current?.custom && current.saved) return current.name;
    return takePresetName(this.allNames());
  }

  /** scene: the layers that belong to it, from cleanScene, or null. */
  saveCurrent({ name, shader, values, scene = null, overwrite = false }) {
    const presetName = (name ?? '').trim();
    if (!presetName) return null;

    if (this.isBuiltin(presetName)) {
      return { error: 'builtin', name: presetName };
    }

    const existingIndex = this.findIndexByName(presetName);
    const existing = existingIndex >= 0 ? this.presets[existingIndex] : null;

    if (existing?.custom && existing.saved && !overwrite) {
      return { conflict: true, existing };
    }

    if (existing && !existing.custom) {
      return { conflict: true, existing };
    }

    const preset = {
      id: existing?.id ?? `saved-${crypto.randomUUID()}`,
      name: presetName,
      shader,
      values: { ...values },
      ...scene,
      custom: true,
      saved: true,
      savedAt: Date.now(),
    };

    if (existingIndex >= 0) {
      this.presets[existingIndex] = preset;
      this.currentIndex = existingIndex;
    } else {
      this.presets.push(preset);
      this.currentIndex = this.presets.length - 1;
    }

    this.persistSavedPresets();
    this.notify('presetsChanged', { preset });
    this.notify('presetSaved', { preset });
    return preset;
  }

  /** True for a preset you saved yourself (only those can be renamed or deleted). */
  isSaved(name) {
    return this.presets.some((p) => p.name === name && p.custom && p.saved);
  }

  /** Does this preset of the visual on screen live: grow, bloom, get old (src/lifeCycle.js)? */
  lives(name, shader = this.activeShader) {
    return this.presets.some((p) => p.name === name && p.shader === shader && p.values.uLifeAmount > 0);
  }

  /** Rename one of your saved presets. Returns { error } with a reason the menu can show, or { preset }. */
  renameSaved(oldName, newName) {
    const name = (newName ?? '').trim();
    const index = this.presets.findIndex((p) => p.name === oldName && p.custom && p.saved);
    if (index < 0) return { error: 'Only presets you saved yourself can be renamed.' };
    if (!name || name === oldName) return { error: null };
    if (this.isBuiltin(name)) return { error: `"${name}" is a built-in preset. Choose a different name.` };
    if (this.findIndexByName(name) >= 0) return { error: `"${name}" already exists. Choose a different name.` };
    const preset = { ...this.presets[index], name };
    this.presets[index] = preset;
    this.persistSavedPresets();
    this.notify('presetsChanged', { preset: this.currentPreset });
    return { preset };
  }

  /** Delete one of your saved presets. If it is on screen, the mode's first preset takes its place. */
  deleteSaved(name) {
    const index = this.presets.findIndex((p) => p.name === name && p.custom && p.saved);
    if (index < 0) return false;
    const { shader } = this.presets[index];
    const wasCurrent = index === this.currentIndex;
    this.presets.splice(index, 1);
    if (this.currentIndex > index) this.currentIndex -= 1;
    this.persistSavedPresets();
    if (wasCurrent) {
      const fallback = this.getShaderPresetIndices(shader)[0] ?? 0;
      this.currentIndex = Math.min(this.currentIndex, this.presets.length - 1);
      this.goTo(fallback, { immediate: true, randomize: false });
    }
    this.notify('presetsChanged', { preset: this.currentPreset });
    return true;
  }

  savedPresetList() {
    const list = this.presets.filter((p) => p.custom && p.saved).map((p) => toStoredPreset(p));
    const names = new Set(list.map((p) => p.name));
    return [...list, ...this.retiredPresets.filter((p) => !names.has(p.name))];
  }

  /** Resolves to true when presets/saved-presets.json was written (only under `npm run dev`). */
  persistSavedPresets() {
    this.lastPersist = writeSavedPresets(this.savedPresetList());
    return this.lastPersist;
  }

  /**
   * Every slider's starting value for the active mode. Picking a preset starts from
   * these, so nothing (mirroring, 3D, filters, camera...) carries over from the last look.
   */
  defaultValues() {
    const defaults = {};
    for (const [key, spec] of Object.entries(getSpecMap(this.activeShader))) {
      if (spec?.value !== undefined) defaults[key] = spec.value;
    }
    for (const [key, spec] of Object.entries(BACKGROUND_UNIFORMS)) {
      if (spec?.value !== undefined) defaults[key] = spec.value;
    }
    return defaults;
  }

  get currentPreset() {
    return this.presets[this.currentIndex];
  }

  get currentShader() {
    return this.activeShader;
  }

  /** Stop a cross-fade where it is, so it can't write over values that are set next. */
  cancelTransition() {
    this.isTransitioning = false;
    this.fromState = null;
    this.toState = null;
    this.transitionElapsed = 0;
  }

  setAutoCycle(enabled) {
    const next = Boolean(enabled);
    if (this.autoCycle === next) return;
    this.autoCycle = next;
    if (next) this.elapsed = 0;
    this.notify('autoCycleChanged', { enabled: next });
  }

  /** remember: false is for Performance mode, which only borrows the setting while it runs. */
  setSmoothTransitions(enabled, { remember = true } = {}) {
    const next = Boolean(enabled);
    if (this.smoothTransitions === next) return;
    this.smoothTransitions = next;
    if (remember) keep(SMOOTH_TRANSITIONS_KEY, next);
    if (!next && this.isTransitioning && this.toState) {
      const preset = this.currentPreset;
      const values = this.toState.values;
      this.isTransitioning = false;
      this.fromState = null;
      this.toState = null;
      this.transitionElapsed = 0;
      this.notify('preset', {
        preset,
        values,
        shader: this.activeShader,
      });
    }
    this.notify('smoothTransitionsChanged', { enabled: next });
  }

  /** Seconds one look takes to become the next. */
  setTransitionDuration(seconds) {
    this.transitionDuration = seconds;
    keep(FADE_LENGTH_KEY, seconds);
  }

  resolveImmediate(immediate = false) {
    // Calm never jumps from one look to the next, whatever this switch says.
    return immediate || !(this.smoothTransitions || this.isCalm?.());
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify(event, detail = {}) {
    for (const fn of this.listeners) {
      fn(event, detail);
    }
  }

  buildState(preset, randomize = false) {
    const live = this.getLiveValues?.() ?? {};
    // Reset everything to defaults first, then lay the preset on top.
    // A hands-free show plays the presets as they were made, without anyone's half-finished changes.
    const source = (this.playOriginals && this.getBuiltinOriginal(preset.name, preset.shader)) || preset;
    let values = this.mergePresetValues(source.values, { ...live, ...this.defaultValues() });
    if (randomize) {
      values = randomizeUniforms(this.activeShader, values);
    }
    if (this.dress) values = this.dress(values);
    values.uPanX = 50;
    values.uPanY = 50;
    return {
      shader: this.activeShader,
      values,
      display: source.display ? { ...source.display } : undefined,
    };
  }

  transitionToValues(values, { immediate = false, preset = this.currentPreset, display } = {}) {
    immediate = this.resolveImmediate(immediate);
    const live = this.getLiveValues?.() ?? {};
    const toState = {
      shader: this.activeShader,
      values,
      display: display ?? (preset.display ? { ...preset.display } : undefined),
    };

    for (const [key, value] of Object.entries(values)) {
      if (key.startsWith('u')) preset.values[key] = value;
    }

    if (immediate) {
      this.isTransitioning = false;
      this.fromState = null;
      this.toState = null;
      this.transitionElapsed = 0;
      this.notify('preset', {
        preset,
        values,
        display: toState.display,
        shader: this.activeShader,
      });
      return true;
    }

    this.fromState = { shader: this.activeShader, values: { ...live } };
    this.toState = toState;
    this.isTransitioning = true;
    this.transitionElapsed = 0;
    this.elapsed = 0;
    this.notify('transitionStart', {
      from: preset,
      to: preset,
      toState,
    });
    return true;
  }

  randomizeMode(modeId, { immediate, shader, presetName: syncPreset } = {}) {
    const presetName = this.currentPreset?.name ?? '';

    if (shader && shader !== this.activeShader) {
      this.setActiveShader(shader);
    }
    if (syncPreset) {
      this.syncCurrentIndexForShader(syncPreset);
    }

    if (modeId === 'preset') {
      const jumped = this.jumpRandomPreset({ randomize: false, immediate });
      if (!jumped) return { ok: false, mode: modeId };
      return {
        ok: true,
        mode: modeId,
        presetName: jumped.name,
        reRolled: jumped.reRolled,
        previousPreset: presetName,
      };
    }

    const keys = getKeysForChaosMode(modeId, this.activeShader);
    if (!keys.length) return { ok: false, mode: modeId, presetName };

    const specs = getSpecMap(this.activeShader);
    const live = this.getLiveValues?.() ?? {};
    const allowRebuild = modeId === 'party';
    const values = randomizeSpecs(specs, live, keys, { allowRebuild });

    if (modeId === 'motion' || modeId === 'party') {
      values.motionTrails = Math.round(randomBetween(0, 100));
    }

    const ok = this.transitionToValues(values, { immediate });
    return { ok, mode: modeId, presetName, keyCount: keys.length };
  }

  jumpRandomPreset({ randomize = true, immediate } = {}) {
    this.syncCurrentIndexForShader(this.currentPreset?.name);

    const indices = this.getShaderPresetIndices(this.activeShader);
    if (!indices.length) {
      const created = this.createRandomPreset({ immediate });
      return created?.name ?? null;
    }

    const others = indices.filter((i) => i !== this.currentIndex);
    const pool = others.length ? others : indices;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    const targetPreset = this.presets[pick];
    const reRolled = pick === this.currentIndex && !randomize;
    const changed = this.goTo(pick, {
      randomize: reRolled || randomize,
      immediate: immediate ?? false,
    });
    if (!changed) return null;
    return { name: targetPreset?.name ?? null, reRolled };
  }

  chaosFullShuffle({ immediate } = {}) {
    const shader = pickRandom(SHOW_IDS(), null);
    this.setActiveShader(shader);
    const indices = this.getShaderPresetIndices(shader);
    if (indices.length) {
      const pick = indices[Math.floor(Math.random() * indices.length)];
      this.goTo(pick, { randomize: true, immediate: immediate ?? false });
    } else {
      this.createRandomPreset({ shader, immediate });
    }
    return true;
  }

  goTo(index, { immediate = false, randomize = this.randomizeOnCycle, blend = false } = {}) {
    immediate = this.resolveImmediate(immediate);
    // Calm: gliding from one look to the next sends sizes and patterns racing past. There the new look
    // is there from the start, under a still of the old one that fades out over the whole change.
    // blend asks for the same without Calm.
    const fade = !immediate && (blend || this.isCalm?.()) ? this.transitionDuration : undefined;
    const nextIndex = ((index % this.presets.length) + this.presets.length) % this.presets.length;
    if (nextIndex === this.currentIndex && !immediate && !randomize) return false;

    const targetPreset = this.presets[nextIndex];
    const toState = this.buildState(targetPreset, randomize);
    const live = this.getLiveValues?.() ?? { ...this.currentPreset.values };

    if (immediate || fade) {
      this.currentIndex = nextIndex;
      this.isTransitioning = false;
      this.fromState = null;
      this.toState = null;
      this.elapsed = 0;
      this.notify('preset', {
        preset: targetPreset,
        values: toState.values,
        display: toState.display,
        shader: this.activeShader,
        fade,
      });
      return true;
    }

    this.fromState = { shader: this.activeShader, values: { ...live } };
    this.toState = toState;
    this.currentIndex = nextIndex;
    this.isTransitioning = true;
    this.transitionElapsed = 0;
    this.elapsed = 0;
    this.notify('transitionStart', {
      from: this.currentPreset,
      to: targetPreset,
      toState,
    });
    return true;
  }

  syncCurrentIndexForShader(presetName) {
    const indices = this.getShaderPresetIndices();
    if (!indices.length) return;

    if (presetName) {
      const byName = this.presets.findIndex(
        (p) => p.name === presetName && p.shader === this.activeShader,
      );
      if (byName >= 0) {
        this.currentIndex = byName;
        return;
      }
    }

    if (indices.includes(this.currentIndex)) return;

    const resolved = this.resolvePresetIndexForShader(this.activeShader);
    this.currentIndex = indices.includes(resolved) ? resolved : indices[0];
  }

  goToRelative(delta, options = {}) {
    const indices = this.getShaderPresetIndices();
    if (!indices.length) return;
    this.syncCurrentIndexForShader(options.presetName);

    const pos = indices.indexOf(this.currentIndex);
    if (pos < 0) return;

    const nextPos = (pos + delta + indices.length) % indices.length;
    this.goTo(indices[nextPos], options);
  }

  next(options) {
    this.goToRelative(1, options);
  }

  prev(options) {
    this.goToRelative(-1, options);
  }

  randomPreset(options = {}) {
    this.createRandomPreset(options);
  }

  goToByName(name, options = {}) {
    const shader = options.shader ?? this.activeShader;
    if (shader && shader !== this.activeShader) {
      this.setActiveShader(shader);
    }
    const index = this.presets.findIndex((p) => p.name === name && p.shader === shader);
    if (index >= 0) this.goTo(index, options);
  }

  resolvePresetIndexForShader(shaderId) {
    const currentName = this.currentPreset.name;
    const byName = this.presets.findIndex((p) => p.name === currentName && p.shader === shaderId);
    if (byName >= 0) return byName;
    const indices = this.getShaderPresetIndices(shaderId);
    return indices[0] ?? this.currentIndex;
  }

  switchToShader(shaderId, { immediate = true } = {}) {
    if (!shaderId || !SHADER_IDS.includes(shaderId)) return;
    this.setActiveShader(shaderId);
    const targetIndex = this.resolvePresetIndexForShader(shaderId);
    this.goTo(targetIndex, { immediate, randomize: false });
  }

  cycleShader(delta, options = {}) {
    const idx = SHADER_IDS.indexOf(this.activeShader);
    if (idx < 0) return;
    const nextIdx = (idx + delta + SHADER_IDS.length) % SHADER_IDS.length;
    this.switchToShader(SHADER_IDS[nextIdx], options);
  }

  /** values are only there while a fade is running. */
  update(dt) {
    if (this.autoCycle) {
      this.elapsed += dt;
      if (!this.isTransitioning && this.elapsed >= this.cycleInterval
        && !this.holdChange?.(this.elapsed - this.cycleInterval)) {
        // A show goes on to another visual now and then (main.js).
        if (!this.nextInCycle?.()) this.next();
      }
    }

    if (!this.isTransitioning) {
      return {
        shader: this.activeShader,
        blend: 1,
      };
    }

    this.transitionElapsed += dt;
    const t = clamp(this.transitionElapsed / this.transitionDuration, 0, 1);
    const eased = easeInOutCubic(t);

    const blended = {};
    const fromValues = this.fromState.values;
    const toValues = this.toState.values;
    const keys = new Set([...Object.keys(fromValues), ...Object.keys(toValues)]);
    const specs = getSpecMap(this.activeShader);

    for (const key of keys) {
      const a = fromValues[key] ?? toValues[key];
      const b = toValues[key] ?? fromValues[key];
      const spec = specs[key];
      if (spec?.kind === 'palette') {
        // The new palette from the start: the picture mixes the old colors into it (Visualizer.fadePalette).
        blended[key] = b;
      } else if (changesInSteps(spec)) {
        // Nothing in between: the new one from the start, while the picture blends over from a still
        // of the old look (transitionStart in main.js). Going through the steps would flicker.
        blended[key] = b;
      } else if (MOTION_BLEND_KEYS.has(key)) {
        blended[key] = lerp(a, b, easeInOutQuint(eased));
      } else {
        blended[key] = lerp(a, b, eased);
      }
    }

    if (t >= 1) {
      this.isTransitioning = false;
      this.fromState = null;
      this.notify('transitionEnd', {
        preset: this.currentPreset,
        values: toValues,
        shader: this.activeShader,
      });
      this.toState = null;
    }

    return { shader: this.activeShader, values: blended, blend: eased };
  }
}

export { SHADER_IDS, SHADERS, GLOBAL_UNIFORMS, randomizeUniforms };
