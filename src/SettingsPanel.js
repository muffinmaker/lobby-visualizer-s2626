import GUI from 'lil-gui';
import { defaultResolutionScale } from './Visualizer.js';
import {
  SHADERS,
  BACKGROUND_UNIFORMS,
  GLOBAL_UNIFORMS,
  POST_UNIFORMS,
  FILTER_UNIFORMS,
  MIRROR_UNIFORMS,
  DEPTH_UNIFORMS,
  CAMERA_UNIFORMS,
  SHADER_IDS,
  SHOW_IDS,
  getShaderChoices,
  groupVisualList,
  getShaderLabel,
} from './shaders/index.js';
import { getSpecMap, mergeShaderDefaults, normalizeUiValues, roundUiValue, upgradeSavedLook } from './uniformMap.js';
import {
  MIDI_LAYER_LABEL,
  MIDI_LAYER_TARGET,
  MIDI_MAP_NOTE,
  MIDI_NOTE_ACTIONS,
  MIDI_OTHER_ACTIONS,
  defaultMidiMap,
  loadMidiMap,
  midiChoiceLabel,
  midiNoteAction,
  saveMidiMap,
} from './midiInput.js';
import { BASE_PALETTE_OPTIONS, DEEP_UNIFORMS, LIFE_UNIFORMS, MOUSE_UNIFORMS, RETRO_UNIFORMS, SURFACE_UNIFORMS, SPIRO_PALETTE_OPTIONS, WEATHER_EFFECT_UNIFORMS, WEATHER_OWN_SECTIONS, WEATHER_SHARED_UNIFORMS, WEATHER_UNIFORMS } from './uniformSpecs.js';
import { RD_PATTERN_OPTIONS, SPECTRUM_LAYOUT_OPTIONS, COLOR_ALONG_OPTIONS, FIELD_SHAPE_OPTIONS, FLOW_MOTION_OPTIONS, PATTERN_OPTIONS, POINT_SHAPE_OPTIONS, RIBBON_SHAPE_OPTIONS, RIBBON_SPIN_OPTIONS, SHAPE_OPTIONS, SPACING_OPTIONS, SPIRO_MOTION_OPTIONS, STAMP_SHAPE_OPTIONS, STAR_MOTION_OPTIONS, SYMMETRY_OPTIONS, TRAIL_SHAPE_OPTIONS } from './shapeOptions.js';
import { TEXT_ALIGNS, TEXT_COLORS, TEXT_DEFAULTS, TEXT_DRIFT_DIRECTIONS, TEXT_EFFECTS, TEXT_FONTS, TEXT_OPTIONS, TEXT_SIZE_MAX, TEXT_SIZE_MIN } from './textOverlay.js';
import { CLICK_SOUNDS } from './sound/clickSounds.js';
import { MOOD_CHOICES } from './sound/soundscapes.js';
import { SOUND_DEFAULTS, SPEAK_CHOICES, WITH_MUSIC } from './sound/ownSound.js';
import { deviceVoices } from './sound/speaker.js';
import { AUDIO_FEATURES, MUSIC_ROUTES } from './MusicMode.js';
import { randomBetween, randomizeUniform } from './randomize.js';
import { canDrift, inDriftAll } from './driftUtils.js';
import { FADE_LENGTH } from './PresetManager.js';
import {
  changesInSteps, loadSmoothSections, saveSmoothSections, SMOOTH_SPEED_DEFAULT, sweepSeconds,
} from './smoothChanges.js';
import { DRIFT_MODES } from './DriftManager.js';
import { RangeDrift, SWEEP_SPEED_DEFAULT } from './rangeDrift.js';
import { addRangeRow } from './rangeDriftRows.js';
import { SliderCreeps, addSliderArrows } from './sliderArrows.js';
import { tipFor } from './helpTips.js';
import {
  applyLiteLimits,
  describeModeLoad,
  loadLiteMode,
  saveLiteMode,
  snapshotLiteRestoreFields,
} from './liteMode.js';
import { canRecord } from './clipRecorder.js';
import { loadPauseWhenInactive, savePauseWhenInactive } from './pauseWhenInactive.js';
import { loadCalm, saveCalm } from './calmMode.js';
import { loadAutoQuality, saveAutoQuality } from './autoQuality.js';
import { PHONE_MOTION_DEFAULTS, SHAKE_CHOICES, canUsePhoneMotion, loadPhoneMotion, savePhoneMotion } from './phoneMotion.js';
import { MOUSE_SENSITIVITY_DEFAULT, loadMouseSensitivity, saveMouseSensitivity } from './mouseSensitivity.js';
import { CLICK_COLORS, CLICK_DEFAULTS, CLICK_EFFECTS, createClickEffects, usesParticles } from './clickEffects.js';
import { showGamepadToast } from './GamepadController.js';
import { createMixerFaders } from './mixerFaders.js';
import {
  applyMenuPosition as setMenuPositionOnElement,
  loadMenuPosition,
  MENU_POSITION_LABELS,
  MENU_POSITIONS,
  nextMenuPosition,
  saveMenuPosition,
} from './menuPosition.js';
import { applyMenuScale, loadMenuScale, saveMenuScale, MENU_SCALE_MIN, MENU_SCALE_MAX } from './menuBigMode.js';
import {
  LOGO_PACK_CHOICES,
  LOGO_VARIANTS,
  getPackSymbolChoices,
} from './logoPacks.js';
import { TEXT_POSITIONS } from './textOverlay.js';
import { LOGO_FX_DEFAULTS, LOGO_OPTIONS } from './logoFx.js';
import { styleValues } from './textLooks.js';
import { MAX_MIXER_SLOTS, cleanScene } from './presetLayers.js';
import { createMenuSearch, lightUp } from './menuSearch.js';
import { addRowIcon } from './menuIcons.js';
import { markIdle } from './idleRows.js';
import { loadMenuMode, makeHeading, saveMenuMode, simpleKeys } from './menuModes.js';
import { createMenuFolding } from './menuFolding.js';
import { addColorRows } from './colorRows.js';
import { createHudHistory, watchControls } from './hudHistory.js';
import { loadCycleOnBeat, saveCycleOnBeat } from './beatWait.js';

const LIVES = '🌱'; // in front of presets with a life cycle
const TRAIL_SHADERS = new Set(['spocks', 'spiro', 'flow', 'starspin']);

/** Left to right on the Quality slider, which stands at 0, 50 or 100. */
const QUALITY_STEPS = ['lite', 'balanced', 'full'];
const QUALITY_LABELS = ['Lite', 'Balanced', 'Full'];
const QUALITY_BEST = 100;
const qualityIndex = (value) => Math.max(0, Math.min(2, Math.round((value ?? QUALITY_BEST) / 50)));

const DISPLAY_NORMAL = {
  qualityStep: QUALITY_BEST,
  resolutionScale: 100,
  motionTrails: 100,
  trailsNeverDecay: false,
  menuOpacity: 30,
  autoQuality: true,
};
const DRIFT_NORMAL = {
  driftInterval: 90, driftDuration: 55, driftSpeed: 30, driftSpeedAuto: true, driftLimit: 2,
};
/** What Reset all puts back, next to the look itself. Rows with their own normal value have it in _defaultValue. */
const RESET_ALL_NORMAL = {
  ...DISPLAY_NORMAL,
  ...DRIFT_NORMAL,
  ...TEXT_DEFAULTS,
  driftMode: 'Random',
  rangeDriftSpeed: SWEEP_SPEED_DEFAULT,
  fpsLock: false,
  fpsTarget: 30,
  easeSeconds: 0.8,
  mouseSensitivity: MOUSE_SENSITIVITY_DEFAULT,
  textEnabled: false,
  logoOverlay: 'none',
  logoScale: 100,
  logoOpacity: 100,
  logoPack: 'none',
  logoPackVariant: 'white',
  logoPackDrift: false,
  logoPackDriftSpeed: 50,
  logoPackTextVisible: false,
  ...LOGO_FX_DEFAULTS,
  uLogoCollider: SHADERS.flow.uniforms.uLogoCollider.value,
  uLogoColliderBounce: SHADERS.flow.uniforms.uLogoColliderBounce.value,
  musicSensitivity: 65,
  musicResponse: 55,
  musicDriveBpm: 0,
  performanceDay: false,
  autoFew: false,
};
const asSpecs = (values) => Object.fromEntries(Object.entries(values).map(([key, value]) => [key, { value }]));
/** Two clicks on a choice closer together than this count as a double-click (reset). */
const DOUBLE_CLICK_MS = 280;
/** Settings whose section gets a dot in the menu when they are not at their normal value: effects, camera, life. */
const FILTERS_IN_USE = {
  ...MIRROR_UNIFORMS, ...DEPTH_UNIFORMS, ...FILTER_UNIFORMS, ...WEATHER_UNIFORMS, ...RETRO_UNIFORMS, ...SURFACE_UNIFORMS,
  ...CAMERA_UNIFORMS, ...MOUSE_UNIFORMS, ...LIFE_UNIFORMS, ...DEEP_UNIFORMS,
};
const FLOW_LOGO_COLLIDER_KEYS = new Set(['uLogoCollider', 'uLogoColliderBounce']);

const COLOR_KEYS = new Set([
  'uPalette',
  'uWhiteness',
  'uBlackness',
  'uInvert',
  'uSaturation',
  'uHueShift',
  'uColorSpeed',
  'uColorSpread',
  'uTintRed',
  'uTintGreen',
  'uTintBlue',
  'uRed',
  'uGreen',
  'uBlue',
  'uBgRed',
  'uBgGreen',
  'uBgBlue',
]);

function isColorKey(key) {
  return COLOR_KEYS.has(key) || key.startsWith('uPal');
}

const MORE_LOOKS_KEY = 'lobby-more-looks';
const PRESET_OVERRIDE_KEY = 'lobby-preset-folder-overrides';

const DISPLAY_PRESET_KEYS = new Set(['motionTrails', 'trailsNeverDecay', 'resolutionScale']);

function loadPresetOverrides() {
  try {
    const raw = localStorage.getItem(PRESET_OVERRIDE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function savePresetOverrides(overrides) {
  try {
    localStorage.setItem(PRESET_OVERRIDE_KEY, JSON.stringify(overrides));
  } catch {
    /* ignore */
  }
}

const OVERLAY_KEY = 'lobby-overlay';


/** Blend choice -> its number in MIX_FRAG. 'Mix' is what See-through replaced: layers saved with it become See-through. */
const LAYER_BLENDS = { 'See-through': 3, Cover: 0, Add: 1, Multiply: 2 };
const DEFAULT_BLEND = 'See-through';
const knownBlend = (blend) => (blend in LAYER_BLENDS ? blend : DEFAULT_BLEND);

// A layer moves with the main visual, takes its colors, and has no trails of its own.
const NOT_A_LAYER_SETTING = new Set(['uTrailDecay', 'uTrailGhost', 'uTrailBlend', ...FLOW_LOGO_COLLIDER_KEYS]);

/** The settings a visual keeps for itself when it is a layer. */
function layerSpecs(shaderId) {
  return Object.entries(getSpecMap(shaderId)).filter(([key, spec]) => key in (SHADERS[shaderId]?.uniforms ?? {})
    && !(key in GLOBAL_UNIFORMS) && !isColorKey(key) && spec.kind !== 'palette' && !NOT_A_LAYER_SETTING.has(key));
}

const LAYER_CHOICES = {
  shape: SHAPE_OPTIONS, trailShape: TRAIL_SHAPE_OPTIONS, patternType: PATTERN_OPTIONS, spacingMode: SPACING_OPTIONS,
  symmetry: SYMMETRY_OPTIONS, fieldShape: FIELD_SHAPE_OPTIONS, colorMode: COLOR_ALONG_OPTIONS, starMotion: STAR_MOTION_OPTIONS,
  spiroMotion: SPIRO_MOTION_OPTIONS, ribbonShape: RIBBON_SHAPE_OPTIONS, ribbonSpin: RIBBON_SPIN_OPTIONS,
  spectrumLayout: SPECTRUM_LAYOUT_OPTIONS, rdPattern: RD_PATTERN_OPTIONS, flowMotion: FLOW_MOTION_OPTIONS,
  pointShape: POINT_SHAPE_OPTIONS, stampShape: STAMP_SHAPE_OPTIONS, toggle: { Off: 0, On: 1 },
};

function loadOverlayPrefs() {
  const fallback = {
    overlayOn: false,
    overlayShader: 'kaleido',
    overlayMix: 45,
    overlayBlend: DEFAULT_BLEND,
    overlayAudio: false,
    mixers: [],
  };
  try {
    const raw = JSON.parse(localStorage.getItem(OVERLAY_KEY) || 'null');
    const base = raw ? { ...fallback, ...raw, overlayOn: false } : fallback;
    // A layer may remember a visual that has been removed since.
    const known = (id) => (SHADERS[id] ? id : fallback.overlayShader);
    base.overlayShader = known(base.overlayShader);
    const mixers = Array.isArray(raw?.mixers) ? raw.mixers : [];
    // Start with only the main shader running: saved layers come back with their channel off.
    base.mixers = mixers.slice(0, MAX_MIXER_SLOTS).map((slot) => ({
      on: false,
      shader: known(slot?.shader),
      mix: Number.isFinite(slot?.mix) ? slot.mix : 45,
      blend: knownBlend(slot?.blend),
      audio: Boolean(slot?.audio),
      // Settings of a visual that has been removed since are no use to the one that took its place.
      values: SHADERS[slot?.shader] && slot.values && typeof slot.values === 'object' ? slot.values : undefined,
    }));
    return base;
  } catch {
    return fallback;
  }
}

const PERFORMANCE_KEY = 'lobby-performance';

function loadPerformancePrefs() {
  const fallback = {
    performanceInterval: 18,
    performanceIncludeOverlay: false,
    performanceSkipHeavy: true,
    performanceGrow: true,
    performanceDay: false,
  };
  try {
    const raw = localStorage.getItem(PERFORMANCE_KEY);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

function savePerformancePrefs(state) {
  try {
    localStorage.setItem(PERFORMANCE_KEY, JSON.stringify({
      performanceInterval: state.performanceInterval,
      performanceIncludeOverlay: state.performanceIncludeOverlay,
      performanceSkipHeavy: state.performanceSkipHeavy,
      performanceGrow: state.performanceGrow,
      performanceDay: state.performanceDay,
    }));
  } catch {
    /* ignore */
  }
}

function saveOverlayPrefs(state) {
  try {
    // The layers of a preset come with the preset: only your own are remembered.
    const mixers = state.ownMixers ?? state.mixers;
    const first = mixers?.[0];
    localStorage.setItem(OVERLAY_KEY, JSON.stringify({
      overlayOn: first ? first.on : state.overlayOn,
      overlayShader: first ? first.shader : state.overlayShader,
      overlayMix: first ? first.mix : state.overlayMix,
      overlayBlend: first ? first.blend : state.overlayBlend,
      overlayAudio: first ? first.audio : state.overlayAudio,
      mixers,
    }));
  } catch {
    /* ignore */
  }
}

function formatDisplayValue(value) {
  const rounded = Math.round(Number(value) * 10) / 10;
  if (!Number.isFinite(rounded)) return '';
  return rounded.toFixed(1);
}

function configureNumberController(controller) {
  if (!controller?.domElement?.classList?.contains('number') || controller._displayFormatted) {
    return controller;
  }

  const original = controller.updateDisplay.bind(controller);
  controller.updateDisplay = function updateDisplayWithFormat() {
    original();
    if (this.$input && !this._inputFocused) {
      this.$input.value = formatDisplayValue(this.getValue());
    }
    return this;
  };
  controller._displayFormatted = true;
  controller.updateDisplay();
  return controller;
}

/** A row that only tells something: as text that can wrap, instead of in a box that cuts it off. */
function showAsText(controller) {
  const text = document.createElement('div');
  text.className = 'row-text';
  controller.$input.hidden = true;
  controller.$input.after(text);
  const update = controller.updateDisplay.bind(controller);
  controller.updateDisplay = () => {
    update();
    text.textContent = controller.getValue();
    return controller;
  };
  controller.updateDisplay();
}

/** Header colors from the top of the menu: Visual & Presets (the last pad), then the pads of a Launchkey (SECTION_COLORS there). */
const SECTION_HUES = [325, 2, 28, 50, 130, 185, 218, 270];

export class SettingsPanel {
  constructor({
    presetManager,
    visualizer,
    driftManager,
    musicMode,
    ownSound,
    onChange,
    logoOptions = [{ label: 'None', value: 'none' }],
    initialLogo = 'none',
    initialLogoScale = 100,
    initialLogoOpacity = 100,
    onLogoChange,
    onLogoScaleChange,
    onLogoOpacityChange,
    onAddLogoRequest,
    initialLogoPack = 'none',
    initialLogoPackSymbol = 'rainbow',
    initialLogoPackVariant = 'white',
    initialLogoPackDrift = false,
    initialLogoPackDriftSpeed = 50,
    initialLogoPackTextVisible = false,
    onLogoPackChange,
    onLogoPackSymbolChange,
    onLogoPackVariantChange,
    onLogoPackDriftChange,
    onLogoPackDriftSpeedChange,
    onLogoPackTextVisibleChange,
    onLogoPackCycle,
    initialLogoOptions = {},
    onLogoOptionChange,
    initialTextEnabled = false,
    initialTextSize = 100,
    initialTextOpacity = 100,
    initialTextColor = 'white',
    initialTextPosition = 'center',
    initialTextAutoFit = true,
    initialTextLineHeight = 135,
    initialTextFont = 'System',
    initialTextEffect = 'none',
    initialTextEffectSpeed = 45,
    initialTextDrift = false,
    initialTextDriftSpeed = 30,
    initialTextDriftDirection = 'right',
    initialTextTracking = 40,
    initialTextStroke = 0,
    initialTextAlign = 'center',
    initialTextEffectAmount = 70,
    initialTextShadow = 0,
    initialTextCaps = false,
    initialTextOptions = {},
    onTextOptionChange,
    onTextEnabledChange,
    onTextSizeChange,
    onTextOpacityChange,
    onTextColorChange,
    onTextPositionChange,
    onTextAutoFitChange,
    onTextLineHeightChange,
    onTextFontChange,
    onTextEffectChange,
    onTextEffectSpeedChange,
    onTextDriftChange,
    onTextDriftSpeedChange,
    onTextDriftDirectionChange,
    onTextTrackingChange,
    onTextStrokeChange,
    onTextAlignChange,
    onTextEffectAmountChange,
    onTextShadowChange,
    onTextCapsChange,
    onOpenNotepad,
    hasText,
  }) {
    this.presetManager = presetManager;
    this.spareShown = localStorage.getItem(MORE_LOOKS_KEY) === 'true';
    this.leftPresets = new Map(); // visual -> the preset it was on when someone switched away
    this.visualizer = visualizer;
    this.driftManager = driftManager;
    this.musicMode = musicMode;
    this.ownSound = ownSound;
    this.onChange = onChange;
    this.logoOptions = logoOptions;
    this.onLogoChange = onLogoChange;
    this.onLogoScaleChange = onLogoScaleChange;
    this.onLogoOpacityChange = onLogoOpacityChange;
    this.onAddLogoRequest = onAddLogoRequest;
    this.onLogoPackChange = onLogoPackChange;
    this.onLogoPackSymbolChange = onLogoPackSymbolChange;
    this.onLogoPackVariantChange = onLogoPackVariantChange;
    this.onLogoPackDriftChange = onLogoPackDriftChange;
    this.onLogoPackDriftSpeedChange = onLogoPackDriftSpeedChange;
    this.onLogoPackTextVisibleChange = onLogoPackTextVisibleChange;
    this.onLogoPackCycle = onLogoPackCycle;
    this.onLogoOptionChange = onLogoOptionChange;
    this.onTextOptionChange = onTextOptionChange;
    this.onTextEnabledChange = onTextEnabledChange;
    this.onTextSizeChange = onTextSizeChange;
    this.onTextOpacityChange = onTextOpacityChange;
    this.onTextColorChange = onTextColorChange;
    this.onTextPositionChange = onTextPositionChange;
    this.onTextAutoFitChange = onTextAutoFitChange;
    this.onTextLineHeightChange = onTextLineHeightChange;
    this.onTextFontChange = onTextFontChange;
    this.onTextEffectChange = onTextEffectChange;
    this.onTextDriftChange = onTextDriftChange;
    this.onTextEffectSpeedChange = onTextEffectSpeedChange;
    this.onTextDriftSpeedChange = onTextDriftSpeedChange;
    this.onTextDriftDirectionChange = onTextDriftDirectionChange;
    this.onTextTrackingChange = onTextTrackingChange;
    this.onTextStrokeChange = onTextStrokeChange;
    this.onTextAlignChange = onTextAlignChange;
    this.onTextEffectAmountChange = onTextEffectAmountChange;
    this.onTextShadowChange = onTextShadowChange;
    this.onTextCapsChange = onTextCapsChange;
    this.onOpenNotepad = onOpenNotepad;
    this.hasText = hasText;
    this.visible = true;
    this.gamepadMenuActive = false;
    this.navigableItems = [];
    this.gamepadFocusIndex = 0;
    this.shaderFolder = null;
    this.uniformControllers = new Map();
    this.driftToggles = new Map();
    this.rangeDrift = new RangeDrift();
    this.rangeRows = new Map();
    this.creeps = new SliderCreeps();
    this.folderDriftActions = [];
    this.smoothSections = loadSmoothSections();
    this.liteRestore = null;

    this.state = {
      shader: presetManager.currentPreset.shader,
      preset: presetManager.currentPreset.name,
      logoOverlay: initialLogo,
      logoScale: initialLogoScale,
      logoOpacity: initialLogoOpacity,
      logoPack: initialLogoPack,
      logoPackSymbol: initialLogoPackSymbol,
      logoPackVariant: initialLogoPackVariant,
      logoPackDrift: initialLogoPackDrift,
      logoPackDriftSpeed: initialLogoPackDriftSpeed,
      logoPackTextVisible: initialLogoPackTextVisible,
      ...LOGO_FX_DEFAULTS,
      ...initialLogoOptions,
      ...initialTextOptions,
      textEnabled: initialTextEnabled,
      textSize: initialTextSize,
      textOpacity: initialTextOpacity,
      textColor: initialTextColor,
      textPosition: initialTextPosition,
      textAutoFit: initialTextAutoFit,
      textLineHeight: initialTextLineHeight,
      textFont: initialTextFont,
      textEffect: initialTextEffect,
      textEffectSpeed: initialTextEffectSpeed,
      textDrift: initialTextDrift,
      textDriftSpeed: initialTextDriftSpeed,
      textDriftDirection: initialTextDriftDirection,
      textTracking: initialTextTracking,
      textStroke: initialTextStroke,
      textAlign: initialTextAlign,
      textEffectAmount: initialTextEffectAmount,
      textShadow: initialTextShadow,
      textCaps: initialTextCaps,
      autoCycle: presetManager.autoCycle,
      cycleInterval: presetManager.cycleInterval,
      cycleOnBeat: loadCycleOnBeat(),
      transitionDuration: presetManager.transitionDuration,
      smoothTransitions: presetManager.smoothTransitions,
      randomizeOnCycle: presetManager.randomizeOnCycle,
      driftInterval: driftManager.interval,
      driftDuration: driftManager.duration,
      driftSpeed: driftManager.speed,
      driftSpeedAuto: driftManager.speedAuto,
      driftMode: 'Random',
      driftLimit: driftManager.limit,
      rangeDriftSpeed: this.rangeDrift.speed,
      motionTrails: 100,
      trailsNeverDecay: false,
      ...loadOverlayPrefs(),
      ...loadPerformancePrefs(),
      resolutionScale: visualizer.resolutionScale ?? defaultResolutionScale(),
      easeSeconds: 0.8,
      liteMode: loadLiteMode(),
      pauseWhenInactive: loadPauseWhenInactive(),
      calm: loadCalm(),
      mouseSensitivity: loadMouseSensitivity(),
      autoQuality: loadAutoQuality(),
      ...loadPhoneMotion(),
      qualityStep: loadLiteMode() ? 0 : QUALITY_BEST,
      qualityLabel: loadLiteMode() ? 'Lite' : 'Full',
      performancePreset: loadLiteMode() ? 'lite' : 'full',
      perfNote: 'Measuring…',
      menuOpacity: DISPLAY_NORMAL.menuOpacity,
      menuPosition: loadMenuPosition(),
      menuScale: loadMenuScale(),
      musicEnabled: false,
      musicSource: 'mic',
      musicSensitivity: 65,
      musicResponse: 55,
      musicDriveBpm: 0,
      musicLevel: 0,
      musicStatus: 'Off',
      musicKick: 0,
      musicHihat: 0,
      musicBass: 0,
      musicMid: 0,
      musicHigh: 0,
      musicBeat: 0,
      musicBpm: 0,
      ...this.flattenValues(presetManager.currentPreset),
    };
    mergeShaderDefaults(this.state, this.state.shader);

    this.clickEffects = createClickEffects({ isCalm: () => this.state.calm });
    this.gui = new GUI({ title: '', width: 360 });
    this.presetController = null;
    this.complexityByShader = { [this.state.shader]: this.state.uComplexity };
    this.build();
    this.setupUndo();
    this.history = createHudHistory();
    watchControls((controller, before) => this.noteChange(controller, before));

    this.presetManager.subscribe((event, detail) => {
      const look = event === 'preset' ? detail?.values : event === 'transitionStart' ? detail?.toState?.values : null;
      if (look) this.markSpareRows(look);
      if (event === 'activeShaderChanged') {
        this.refreshPresetDropdown();
      }
      if (event === 'presetsChanged') {
        this.refreshPresetDropdown();
        if (detail?.preset?.name) {
          this.state.preset = detail.preset.name;
          this.presetController?.updateDisplay();
        }
      }
      if (event === 'presetSaved' && detail?.preset?.name) {
        this.state.preset = detail.preset.name;
        this.presetController?.updateDisplay();
      }
      if (event === 'preset' && detail?.preset?.name) {
        this.state.preset = detail.preset.name;
        this.presetController?.updateDisplay();
      }
      if (event === 'transitionStart' && detail?.to?.name) {
        this.state.preset = detail.to.name;
        this.presetController?.updateDisplay();
      }
      if (event === 'autoCycleChanged') {
        this.state.autoCycle = detail.enabled;
        this.autoCycleCtrl?.updateDisplay();
      }
      if (event === 'smoothTransitionsChanged') {
        this.state.smoothTransitions = detail.enabled;
        this.smoothTransitionsCtrl?.updateDisplay();
      }
      if (
        event === 'preset' ||
        event === 'presetsChanged' ||
        event === 'presetSaved' ||
        event === 'transitionStart' ||
        event === 'transitionEnd' ||
        event === 'activeShaderChanged'
      ) {
        this.refreshResetPresetButton();
      }
    });
  }

  /**
   * Ctrl+Z / Cmd+Z undo for menu sliders. A press or key in the menu takes a cheap copy of the
   * current values; the first change to a control after that is remembered with its old value,
   * so one drag (or one run of arrow presses) is one undo step. Drift and MIDI are not recorded.
   */
  setupUndo() {
    this.undoStack = [];
    this.undoShadow = null;
    this.undoShadowAt = 0;
    this.undoGestureKeys = new Set();
    this.undoing = false;
    const snap = () => {
      const shadow = {};
      for (const key of this.uniformControllers.keys()) shadow[key] = this.state[key];
      this.undoShadow = shadow;
      this.undoShadowAt = window.performance.now();
      this.undoGestureKeys.clear();
    };
    this.gui.domElement.addEventListener('pointerdown', snap, true);
    window.addEventListener('keydown', (e) => {
      if (!e.repeat && !e.metaKey && !e.ctrlKey) snap();
    }, true);
    this.gui.onChange(({ property, controller }) => {
      if (this.undoing || !this.undoShadow || this.undoGestureKeys.has(property)) return;
      if (this.uniformControllers.get(property) !== controller) return;
      if (window.performance.now() - this.undoShadowAt > 5000) return;
      if (!Object.prototype.hasOwnProperty.call(this.undoShadow, property)) return;
      this.undoGestureKeys.add(property);
      const before = this.undoShadow[property];
      if (before === this.state[property]) return;
      this.undoStack.push({ shader: this.state.shader, key: property, before, label: controller._name });
      if (this.undoStack.length > 30) this.undoStack.shift();
    });
  }

  /** Put back the last slider change on this visual. Returns its name, or null when there is nothing to undo. */
  undoLastChange() {
    while (this.undoStack.length) {
      const step = this.undoStack.pop();
      if (step.look) {
        this.restoreLook(step);
        return step.label;
      }
      if (step.ranges) {
        this.setDriftRanges(step.ranges);
        return step.label;
      }
      if (step.creep) {
        if (!step.creep.controller.domElement.isConnected) continue;
        this.undoCreep(step.creep);
        return step.label;
      }
      if (step.all) {
        this.undoResetAll(step.all);
        return step.label;
      }
      if (step.values) {
        if (step.shader !== this.state.shader) continue;
        this.applyLookValues(step.values);
        this.undoGestureKeys.clear();
        return step.label;
      }
      const ctrl = this.uniformControllers.get(step.key);
      if (step.shader !== this.state.shader || !ctrl?.domElement.isConnected) continue;
      this.undoing = true;
      try {
        ctrl.setValue(step.before);
      } finally {
        this.undoing = false;
      }
      this.undoGestureKeys.clear();
      return step.label || step.key;
    }
    return null;
  }

  /**
   * The toolbar's Reset: every setting of the look goes to its normal value, on this visual.
   * It leaves alone what a preset leaves alone: locked sections, logo, text, display and so on.
   * One Ctrl+Z brings everything back. Returns how many settings changed.
   */
  resetToDefaults() {
    const normal = this.presetManager.defaultValues();
    // Landscape, City and Water have no sky at their normal values, for when they are a layer. As the main visual that is a black screen.
    if (normal.uOwnSky !== undefined) normal.uOwnSky = 100;
    const defaults = this.withoutLockedPresetValues(normal);
    const before = {};
    for (const [key, value] of Object.entries(defaults)) {
      if (this.state[key] !== undefined && this.state[key] !== value) before[key] = this.state[key];
    }
    const wasFading = this.presetManager.isTransitioning;
    const count = Object.keys(before).length;
    if (!count && !wasFading) return 0;
    if (count) {
      this.undoStack.push({ shader: this.state.shader, values: before, label: 'Reset to defaults' });
      if (this.undoStack.length > 30) this.undoStack.shift();
    }
    this.applyLookValues(defaults);
    if (!this.quiet) this.history.addNote('Reset');
    return count;
  }

  /**
   * Reset all: everything back to how the visualizer starts. The look, Auto, layers, display, drift
   * timing, music strength, logo, text style and click effects. Locked sections keep their values,
   * and saved presets, the words you typed, MIDI, Calm and the menu's own place and size stay.
   * One Ctrl+Z brings it all back. Returns false when there was nothing to do.
   */
  resetAll() {
    const locked = (folder) => Boolean(folder) && (this.isPresetFolderLocked(folder.lockId) || locked(folder.parent));
    const look = this.getValues();
    const rows = [];
    for (const row of this.gui.controllersRecursive()) {
      if (this.uniformControllers.has(row.property) || locked(row.parent)) continue;
      const normal = row._defaultValue ?? RESET_ALL_NORMAL[row.property];
      if (normal !== undefined && row.getValue() !== normal) rows.push({ row, before: row.getValue(), normal });
    }
    const drifting = [...this.driftManager.channels]
      .filter(([key, each]) => each.enabled && !this.isPresetFolderLocked(this.folderForPresetKey(key)))
      .map(([key]) => key);
    const mixers = this.isPresetFolderLocked('Overlay') ? [] : this.getMixerSnapshot();
    // The main visual's own fader counts too, also when there are no other layers.
    const layered = mixers.length > 0 || Boolean(mixers.main && (!mixers.main.on || mixers.main.mix < 100));
    const { on: ranged, ranges } = this.rangeDrift;
    const hasRanges = ranged || Object.keys(ranges).length > 0;
    const steps = this.undoStack.length;
    this.quiet = true;
    try {
      this.setDriftFor(drifting, false);
      this.setRangeDrift(false);
      this.setDriftRanges({});
      for (const { row, normal } of rows) row.setValue(normal);
      if (layered) this.restoreMixerSnapshot([]);
      const changed = this.resetToDefaults();
      if (!changed && !rows.length && !drifting.length && !layered && !hasRanges) return false;
    } finally {
      this.quiet = false;
    }
    this.undoStack.length = Math.min(steps, this.undoStack.length); // one step instead of the one Reset made
    this.undoStack.push({ all: { look, rows, drifting, ranged, ranges, mixers: layered ? mixers : null }, label: 'Reset all' });
    this.undoGestureKeys.clear();
    this.history.addNote('Reset all');
    return true;
  }

  undoResetAll({ look, rows, drifting, ranged, ranges, mixers }) {
    this.quiet = true;
    try {
      for (const { row, before } of rows) row.setValue(before);
      if (mixers) this.restoreMixerSnapshot(mixers);
      this.applyLookValues(look);
      this.setDriftFor(drifting, true);
      this.setDriftRanges(ranges);
      this.setRangeDrift(ranged);
    } finally {
      this.quiet = false;
    }
    this.undoGestureKeys.clear();
  }

  /** Switch drift on or off for these settings, with their boxes in the menu. */
  setDriftFor(keys, on) {
    for (const key of keys) {
      const spec = this.driftManager.channels.get(key)?.spec;
      if (!spec) continue;
      this.driftManager.setEnabled(key, spec, on, this.state[key]);
      const box = this.driftToggles.get(key);
      if (box) box.checked = on;
      box?.parentElement.classList.toggle('is-active', on);
    }
    for (const { specs } of this.folderDriftActions) this.syncFolderDriftToggles(specs);
    this.notifyDriftStateChange();
  }

  /** The history in the HUD: a control in the menu got a new value (also by a drag, a key or a MIDI knob). */
  noteChange(controller, before) {
    if (this.quiet || this.undoing || !this.gui.domElement.contains(controller.domElement)) return;
    if (controller === this.presetController || controller.property === 'shader') return; // see rememberLook
    this.history.addChange(controller, before);
  }

  /** Jump several look settings at once and bring the menu, drift and music in step. */
  applyLookValues(values) {
    this.presetManager.cancelTransition();
    this.visualizer.straighten();
    Object.assign(this.state, values);
    for (const [key, value] of Object.entries(values)) this.driftManager.resetFrom(key, value);
    this.gui.controllersRecursive().forEach((controller) => controller.updateDisplay());
    this.ensureInvertRow();
    if (!this.startSmoothChanges(this.getValues())) this.visualizer.clearTrailBuffers();
    this.handleValueChange(false, true);
    if (this.musicMode?.enabled) this.musicMode.captureBaseline(this.getValues());
  }

  flattenValues(preset) {
    return { ...preset.values };
  }

  build() {
    this.presetOverrides = loadPresetOverrides();
    mergeShaderDefaults(this.state, this.state.shader);
    this.driftManager.setShader(this.state.shader);

    const pm = this.presetManager;
    const dm = this.driftManager;

    this.buildMenuSection(pm);
    this.buildGroups();
    this.buildDisplaySection();
    this.buildDriftSection(dm);
    this.buildGlobalSection();
    this.buildOverlaySection();
    this.buildColorSection();
    this.rebuildShaderFolder(this.state.shader);

    this.refreshResetPresetButton();

    this.buildLogoSection();
    this.buildTextOverlaySection();

    if (this.musicMode) {
      const mm = this.musicMode;
      mm.sensitivity = this.state.musicSensitivity;
      mm.response = this.state.musicResponse;
      mm.manualBpm = this.state.musicDriveBpm;
      mm.source = this.state.musicSource;
      mm.onDisabled = () => {
        this.state.musicEnabled = false;
        this.state.musicStatus = mm.status;
        this.musicEnabledCtrl?.updateDisplay();
        this.musicStatusCtrl?.updateDisplay();
        this.syncValuesToVisualizer();
      };

      const music = this.gui.addFolder('Music & Sound');
      this.musicFolder = music;
      if (this.ownSound) this.buildSoundFolder(music);
      this.musicEnabledCtrl = music.add(this.state, 'musicEnabled').name('Listen to music').onChange(async (v) => {
        const ok = await mm.setEnabled(v, () => this.getValues());
        if (!ok) {
          this.state.musicEnabled = false;
          this.musicEnabledCtrl.updateDisplay();
        } else {
          mm.currentShader = this.state.shader;
          if (!v) this.syncValuesToVisualizer();
        }
        this.state.musicStatus = mm.status;
        this.musicStatusCtrl?.updateDisplay();
      });
      if (canRecord()) {
        this.mixVideoCtrl = music.add({ mix: () => fire('lobby-mix-video') }, 'mix').name('Make a mix video');
        this.mixVideoCtrl.domElement.dataset.help = tipFor('mixVideo');
      }
      const sourceCtrl = music
        .add(this.state, 'musicSource', { Microphone: 'mic', 'Tab / screen audio': 'tab', 'A beat you tap': 'tap', ...(this.ownSound ? { 'Its own sound': 'own' } : {}), ...(canRecord() ? { 'A mix you drop in': 'mix' } : {}) })
        .name('Source')
        .onChange(async (src) => {
          mm.source = src;
          if (this.state.musicEnabled) {
            await mm.setSource(src, () => this.getValues());
            mm.currentShader = this.state.shader;
          }
        });
      this.stepIfDropdown(music, sourceCtrl, 'source');
      // Feel: one pick sets Sensitivity and Response together. Moving either slider shows "Custom".
      const FEELS = { chill: [35, 30], normal: [65, 55], aggressive: [95, 85] };
      const feelFor = () =>
        Object.keys(FEELS).find(
          (k) => FEELS[k][0] === this.state.musicSensitivity && FEELS[k][1] === this.state.musicResponse,
        ) ?? 'custom';
      this.state.musicFeel = feelFor();
      const feelCtrl = music
        .add(this.state, 'musicFeel', { Chill: 'chill', Normal: 'normal', Aggressive: 'aggressive', Custom: 'custom' })
        .name('Feel')
        .onChange((feel) => {
          const pair = FEELS[feel];
          if (!pair) return;
          [this.state.musicSensitivity, this.state.musicResponse] = pair;
          mm.sensitivity = pair[0];
          mm.response = pair[1];
          sensitivityCtrl.updateDisplay();
          responseCtrl.updateDisplay();
        });
      this.stepIfDropdown(music, feelCtrl, 'feel');
      const sensitivityCtrl = music.add(this.state, 'musicSensitivity', 10, 100, 1).name('Sensitivity').onChange((v) => {
        mm.sensitivity = v;
        this.state.musicFeel = feelFor();
        feelCtrl.updateDisplay();
      });
      const responseCtrl = music.add(this.state, 'musicResponse', 10, 100, 1).name('Response').onChange((v) => {
        mm.response = v;
        this.state.musicFeel = feelFor();
        feelCtrl.updateDisplay();
      });
      const bpmCtrl = music.add(this.state, 'musicDriveBpm', 0, 200, 1).name('BPM').onChange((v) => {
        mm.manualBpm = v;
      });
      bpmCtrl.domElement.dataset.help =
        'Makes its own beat at this speed after about 4 seconds with no music. 0 (the default) turns it off and follows the music only. Music takes over again as soon as a beat is heard.';
      this.bpmCtrl = bpmCtrl;
      this.sourceCtrl = sourceCtrl;
      const tapCtrl = music.add({ tap: () => fire('lobby-tap-tempo') }, 'tap').name('Tap the beat (T)');
      tapCtrl.domElement.dataset.help = tipFor('tapTempo');
      this.musicLevelCtrl = music.add(this.state, 'musicLevel', 0, 100, 1).name('Level').listen(false);
      this.musicLevelCtrl.disable(true);
      this.musicStatusCtrl = music.add(this.state, 'musicStatus').name('Status');
      this.musicStatusCtrl.disable(true);

      const bands = music.addFolder('Live levels');
      this.musicMeters = {};
      for (const [key, label, max] of [
        ['musicKick', 'Kick', 100],
        ['musicHihat', 'Hi-hat', 100],
        ['musicBass', 'Bass', 100],
        ['musicMid', 'Mid', 100],
        ['musicHigh', 'High', 100],
        ['musicBeat', 'Beat', 100],
        ['musicBpm', 'BPM', 200],
      ]) {
        const ctrl = bands.add(this.state, key, 0, max, 1).name(label);
        ctrl.disable(true);
        this.musicMeters[key] = ctrl;
      }

      const routes = music.addFolder('Quick setups');
      for (const name of Object.keys(MUSIC_ROUTES)) {
        routes.add({ load: () => this.applyMusicRoute(name) }, 'load').name(name);
      }

      const channels = music.addFolder('Sound channels');
      for (let i = 0; i < 10; i++) {
        this.state[`musicCh${i}`] = mm.channels[i] || 'off';
        const channelCtrl = channels
          .add(this.state, `musicCh${i}`, AUDIO_FEATURES)
          .name(`Channel ${i}`)
          .onChange((value) => mm.setChannelFeature(i, value));
        this.stepIfDropdown(channels, channelCtrl, `channel ${i}`);
      }

      this.audioLinks = music.addFolder('What the music moves');
      this.rebuildAudioLinks();
    }

    const cycle = this.menuFolder.addFolder('Slideshow');
    this.cycleFolder = cycle;
    this.autoCycleCtrl = cycle.add(this.state, 'autoCycle').name('Run the slideshow').onChange((v) => {
      pm.setAutoCycle(v);
    });
    cycle.add(this.state, 'cycleInterval', 10, 180, 1).name('Seconds per preset').onChange((v) => {
      pm.cycleInterval = v;
    });
    cycle.add(this.state, 'cycleOnBeat').name('Change on the beat').onChange(saveCycleOnBeat);
    this.smoothTransitionsCtrl = cycle
      .add(this.state, 'smoothTransitions')
      .name('Smooth transitions')
      .onChange((v) => {
        pm.setSmoothTransitions(v);
      });
    this.addFadeLength(cycle, 'Fade length (s)');
    cycle.add(this.state, 'randomizeOnCycle').name('Randomize each preset').onChange((v) => {
      pm.randomizeOnCycle = v;
    });
    cycle.add({ next: () => pm.next() }, 'next').name('Next preset ▶');
    cycle.add({ random: () => pm.randomPreset() }, 'random').name('Random preset');

    this.applyMenuOpacity(this.state.menuOpacity);
    this.applyMenuPosition(this.state.menuPosition);
    this.applyMenuScale(this.state.menuScale);
    this.applyComplexityForShader(this.state.shader);
    this.placeMenuOrder();
    this.visualizer.setEaseSeconds(this.state.easeSeconds);
    this.patchNumberControllers();
    this.stepRemainingDropdowns();
    this.paintFolderHeaders();
    for (const row of [this.perfNoteCtrl, this.musicStatusCtrl, this.midiHeardCtrl]) if (row) showAsText(row);
    // Start tidy: every section closed except the sliders of the visual on screen.
    for (const folder of this.gui.foldersRecursive()) folder.close();
    this.overlayFolder?.open();
    this.shaderFolder?.open();
    this.attachAllPresetOverrides();
    this.startFolding();
    this.markSimpleRows();
    this.setMenuMode(loadMenuMode(), { remember: false });
    this.showCutTextOnHover();
    this.gui.close();
    // A section that someone opens at the bottom of the menu moves up, or what is inside stays out of sight.
    this.gui.$children.addEventListener('click', (event) => {
      const title = event.target.closest('.section-title');
      const section = title?.parentElement;
      if (!title || section.classList.contains('is-heading')) return;
      setTimeout(() => {
        if (section.classList.contains('closed') || this.beforeColumns) return;
        const list = this.gui.$children.scrollHeight > this.gui.$children.clientHeight + 1 ? this.gui.$children : this.gui.domElement;
        const room = list.getBoundingClientRect();
        const box = section.getBoundingClientRect();
        if (box.bottom > room.bottom && box.top > room.top + room.height * 0.25) title.scrollIntoView({ block: 'start', behavior: 'smooth' });
      }, 320); // after it has unfolded
    });
    this.gui.onOpenClose((changed) => {
      if (changed !== this.gui) return;
      if (changed._closed) this.setColumns(false, { menuToo: false });
      else this.refreshAllDisplays();
    });
  }

  /** Rows that wait for another setting are folded away in the shared sections (src/menuFolding.js). */
  startFolding() {
    this.folding = createMenuFolding({
      groups: () => [this.lookFolder, this.motionFolder, this.effectsFolder, this.wordsFolder],
      getState: () => this.state,
      showsAll: () => Boolean(this.beforeColumns),
      isInUse: (controller) => {
        const key = controller.property;
        if (key === 'textEnabled') return this.state.textEnabled;
        if (key === 'logoPack') return this.state.logoPack !== 'none';
        if (key === 'logoOverlay') return Boolean(this.state.logoOverlay) && this.state.logoOverlay !== 'none';
        const spec = FILTERS_IN_USE[key];
        return Boolean(spec) && this.state[key] !== spec.value;
      },
    });
    this.folding.arrange();
    this.gui.onChange(() => this.folding.later());
    // Choosing a pack, or opening the notepad, also changes these rows from outside the menu.
    for (const controller of this.wordsFolder.controllersRecursive()) {
      const redraw = controller.updateDisplay.bind(controller);
      controller.updateDisplay = () => {
        this.folding.later();
        return redraw();
      };
    }
  }

  /** A name, choice or header that is cut off with … shows its whole text as a tooltip. */
  showCutTextOnHover() {
    this.gui.domElement.addEventListener('pointerover', (event) => {
      const el = event.target.closest?.(
        '.controller > .name, .section-title, .option-field, .midi-field, .controller.function button',
      );
      if (!el) return;
      const shown = el.querySelector(':scope > .display') ?? el;
      el.dataset.ownTitle ??= el.title;
      // A header also holds the ↻ and 🔒 buttons: only its own words count.
      const text = el.classList.contains('section-title')
        ? [...el.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE).map((node) => node.data).join('')
        : shown.textContent;
      const cut = shown.scrollWidth > shown.clientWidth;
      const title = [cut ? text.trim() : '', el.dataset.ownTitle].filter(Boolean).join('\n');
      if (el.title !== title) el.title = title;
    });
  }

  attachAllPresetOverrides() {
    this.attachPresetOverride(this.menuFolder, 'Controls');
    this.attachPresetOverride(this.overlayFolder, 'Overlay');
    this.attachPresetOverride(this.displayFolder, 'Display');
    this.attachPresetOverride(this.globalFolder, 'Global');
    this.attachPresetOverride(this.colorFolder, 'Colors');
    this.attachPresetOverride(this.postFolder, 'Post Effects');
    this.attachPresetOverride(this.mirrorFolder, 'Mirroring');
    this.attachPresetOverride(this.depthFolder, '3D Effects');
    this.attachPresetOverride(this.weatherFolder, 'Weather');
    this.attachPresetOverride(this.retroFolder, 'Retro');
    this.attachPresetOverride(this.surfaceFolder, 'Surface');
    this.attachPresetOverride(this.cameraFolder, 'Camera');
    this.attachPresetOverride(this.mouseFolder, 'Auto mouse');
    this.attachPresetOverride(this.lifeFolder, 'Life cycle');
    this.attachPresetOverride(this.deepFolder, 'Endless zoom');
    this.attachPresetOverride(this.driftFolder, 'Drift Timing');
    this.attachPresetOverride(this.logoFolder, 'Logo');
    this.attachPresetOverride(this.textFolder, 'Text Overlay');
    this.attachPresetOverride(this.musicFolder, 'Music Mode');
    this.attachPresetOverride(this.cycleFolder, 'Auto Cycle');
    this.attachPresetOverride(this.shaderFolder, 'Mode');
  }

  attachPresetOverride(folder, id) {
    const title = folder?.domElement?.querySelector(':scope > .title');
    if (!title || title.querySelector('.preset-override')) return;
    folder.lockId = id;
    const label = document.createElement('label');
    label.className = 'preset-override';
    label.title = 'Lock: keep this section as it is when a preset loads';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = Boolean(this.presetOverrides[id]);
    const stop = (event) => event.stopPropagation();
    input.addEventListener('pointerdown', stop);
    input.addEventListener('click', stop);
    label.addEventListener('pointerdown', stop);
    label.addEventListener('click', stop);
    input.addEventListener('change', () => {
      this.presetOverrides[id] = input.checked;
      savePresetOverrides(this.presetOverrides);
    });
    label.append(input);
    title.append(label);
  }

  folderForPresetKey(key) {
    if (DISPLAY_PRESET_KEYS.has(key)) return 'Display';
    if (isColorKey(key)) return 'Colors';
    if (MIRROR_UNIFORMS[key]) return 'Mirroring';
    if (DEPTH_UNIFORMS[key]) return '3D Effects';
    if (WEATHER_UNIFORMS[key]) return 'Weather';
    if (RETRO_UNIFORMS[key]) return 'Retro';
    if (SURFACE_UNIFORMS[key]) return 'Surface';
    if (POST_UNIFORMS[key]) return 'Post Effects';
    if (CAMERA_UNIFORMS[key]) return 'Camera';
    if (MOUSE_UNIFORMS[key]) return 'Auto mouse';
    if (LIFE_UNIFORMS[key]) return 'Life cycle';
    if (DEEP_UNIFORMS[key]) return 'Endless zoom';
    if (key.startsWith('u') && (GLOBAL_UNIFORMS[key] || BACKGROUND_UNIFORMS[key])) return 'Global';
    if (key.startsWith('u')) return 'Mode';
    return null;
  }

  isPresetFolderLocked(id) {
    return Boolean(this.presetOverrides?.[id]);
  }

  withoutLockedPresetValues(values) {
    if (!values) return values;
    const next = { ...values };
    for (const key of Object.keys(next)) {
      const folder = this.folderForPresetKey(key);
      if (folder && this.isPresetFolderLocked(folder)) delete next[key];
    }
    return next;
  }

  buildLogoSection() {
    const logo = this.wordsFolder.addFolder('Logo Overlay');
    this.logoFolder = logo;
    const flowSpecs = SHADERS.flow?.uniforms ?? {};
    for (const key of FLOW_LOGO_COLLIDER_KEYS) {
      if (this.state[key] === undefined && flowSpecs[key]) {
        this.state[key] = flowSpecs[key].value;
      }
    }

    this.logoController = logo
      .add(this.state, 'logoOverlay', this.buildLogoChoices())
      .name('Image')
      .onChange((value) => {
        this.onLogoChange?.(value);
      });

    const logoActions = {
      addLogo: () => this.onAddLogoRequest?.(),
      prevPackLogo: () => this.onLogoPackCycle?.(-1),
      nextPackLogo: () => this.onLogoPackCycle?.(1),
    };
    logo.add(logoActions, 'addLogo').name('Add image');

    this.logoPackController = logo
      .add(this.state, 'logoPack', LOGO_PACK_CHOICES)
      .name('Pack')
      .onChange((value) => {
        this.refreshLogoPackSymbolDropdown();
        this.updateLogoPackSymbolCtrl();
        this.onLogoPackChange?.(value);
      });

    logo
      .add(this.state, 'logoScale', 10, 200, 1)
      .name('Scale %')
      .onChange((value) => {
        this.onLogoScaleChange?.(value);
      });

    logo
      .add(this.state, 'logoOpacity', 0, 100, 1)
      .name('Opacity %')
      .onChange((value) => {
        this.onLogoOpacityChange?.(value);
      });

    this.logoPackSymbolController = logo
      .add(this.state, 'logoPackSymbol', getPackSymbolChoices(this.state.logoPack))
      .name('Pack symbol')
      .onChange((value) => {
        this.onLogoPackSymbolChange?.(value);
      });
    this.stepIfDropdown(logo, this.logoPackSymbolController, 'pack symbol');

    this.logoPackVariantController = logo
      .add(this.state, 'logoPackVariant', LOGO_VARIANTS)
      .name('Pack variant')
      .onChange((value) => {
        this.onLogoPackVariantChange?.(value);
      });

    this.logoPackDriftController = logo
      .add(this.state, 'logoPackDrift')
      .name('Pack drift (auto)')
      .onChange((value) => {
        this.updateLogoPackSymbolCtrl();
        this.onLogoPackDriftChange?.(value);
      });

    this.logoPackDriftSpeedCtrl = logo
      .add(this.state, 'logoPackDriftSpeed', 1, 100, 1)
      .name('Pack drift speed')
      .onChange((value) => {
        this.onLogoPackDriftSpeedChange?.(value);
      });

    this.logoPackTextVisibleCtrl = logo
      .add(this.state, 'logoPackTextVisible')
      .name('Show pack text')
      .onChange((value) => {
        this.onLogoPackTextVisibleChange?.(value);
      });

    this.logoColliderCtrl = logo
      .add(this.state, 'uLogoCollider', 0, 1, 1)
      .name('Logo Collider')
      .onChange(() => this.handleValueChange());
    logo
      .add(this.state, 'uLogoColliderBounce', flowSpecs.uLogoColliderBounce?.min ?? 0.2, flowSpecs.uLogoColliderBounce?.max ?? 2.6, flowSpecs.uLogoColliderBounce?.step ?? 1)
      .name('Logo Bounce')
      .onChange(() => this.handleValueChange());

    const motion = logo.addFolder('Movement & Music');
    for (const [key, spec] of Object.entries(LOGO_OPTIONS)) this.addOverlayOption(motion, key, spec, 'onLogoOptionChange');
    this.attachResetButton(motion, () => {
      for (const ctrl of motion.controllers) if (LOGO_OPTIONS[ctrl.property]) ctrl.setValue(LOGO_OPTIONS[ctrl.property].value);
    });

    this.updateLogoPackSymbolCtrl();
  }

  /** One row of the text and logo tables (TEXT_OPTIONS, LOGO_OPTIONS): a slider, choice, switch or color. */
  addOverlayOption(folder, key, spec, handler) {
    let ctrl;
    if (spec.color) ctrl = folder.addColor(this.state, key);
    else if (spec.choices) ctrl = folder.add(this.state, key, spec.choices);
    else if (spec.min !== undefined) ctrl = folder.add(this.state, key, spec.min, spec.max, spec.step);
    else ctrl = folder.add(this.state, key);
    ctrl.name(spec.label).onChange((value) => this[handler]?.(key, value));
    if (spec.choices) ctrl._defaultValue = spec.value; // a double-click on a choice puts this back
    ctrl.domElement.dataset.help = spec.help;
    return ctrl;
  }

  /** A ready-made text style: sets every other look setting of the text in one go. */
  applyTextStyle(name) {
    if (this.quiet || this.resettingText) return; // Reset and undo put each row back themselves
    const values = styleValues(name, TEXT_DEFAULTS);
    this.quiet = true;
    try {
      for (const ctrl of this.textFolder.controllersRecursive()) {
        if (ctrl.property in values && ctrl.getValue() !== values[ctrl.property]) ctrl.setValue(values[ctrl.property]);
      }
    } finally {
      this.quiet = false;
    }
  }

  syncLogoPackSymbolDisplay(symbolId) {
    if (!symbolId) return;
    this.state.logoPackSymbol = symbolId;
    this.logoPackSymbolController?.updateDisplay();
  }

  refreshLogoPackSymbolDropdown() {
    if (!this.logoPackSymbolController) return;
    const choices = getPackSymbolChoices(this.state.logoPack);
    const values = Object.values(choices);
    if (values.length && !values.includes(this.state.logoPackSymbol)) {
      this.state.logoPackSymbol = values[0];
    }
    this.logoPackSymbolController.options(choices);
    this.logoPackSymbolController.updateDisplay();
  }

  updateLogoPackSymbolCtrl() {
    if (!this.logoPackSymbolController) return;
    const packActive = this.state.logoPack !== 'none';
    const drift = this.state.logoPackDrift;
    if (!packActive || drift) this.logoPackSymbolController.disable();
    else this.logoPackSymbolController.enable();
    this.logoPackDriftController?.disable(!packActive);
    this.logoPackDriftSpeedCtrl?.disable(!packActive || !drift);
    this.logoPackVariantController?.disable(!packActive);
    this.logoPackTextVisibleCtrl?.disable(!packActive);
    this.logoPackSymbolController.updateDisplay();
  }

  buildTextOverlaySection() {
    const text = this.wordsFolder.addFolder('Text Overlay');
    this.textFolder = text;
    this.textOverlayFolder = text;

    this.textEnabledCtrl = text.add(this.state, 'textEnabled').name('Show the text').onChange((value) => {
      this.onTextEnabledChange?.(value);
    });
    // Without any words nothing would appear: a person who switches the text on gets the place to type them.
    this.textEnabledCtrl.domElement.addEventListener('change', () => {
      if (this.state.textEnabled && !this.hasText?.()) this.onOpenNotepad?.();
    });
    text.add({ openNotepad: () => this.onOpenNotepad?.() }, 'openNotepad').name('Open notepad (type here)');

    const groups = { main: text, top: text };
    const add = (folder, key, label, handler, ...range) =>
      folder.add(this.state, key, ...range).name(label).onChange((value) => this[handler]?.(value));
    const addOptions = (group) => {
      for (const [key, spec] of Object.entries(TEXT_OPTIONS)) {
        if (spec.group !== group) continue;
        const ctrl = this.addOverlayOption(groups[group], key, spec, 'onTextOptionChange');
        if (key === 'textStyle') {
          ctrl.onChange((value) => {
            this.onTextOptionChange?.(key, value);
            this.applyTextStyle(value);
          });
        }
      }
    };

    addOptions('top');
    const fonts = Object.fromEntries(Object.keys(TEXT_FONTS).map((name) => [name, name]));
    add(text, 'textFont', 'Font', 'onTextFontChange', fonts);
    add(text, 'textSize', 'Text size %', 'onTextSizeChange', TEXT_SIZE_MIN, TEXT_SIZE_MAX, 1);
    add(text, 'textOpacity', 'Text opacity %', 'onTextOpacityChange', 0, 100, 1);
    add(text, 'textColor', 'Text color', 'onTextColorChange', TEXT_COLORS);
    addOptions('main');

    // The everyday settings stay in the main list; the rest is grouped one level down.
    const letters = text.addFolder('Letters');
    const style = text.addFolder('Outline, Glow & Box');
    const place = text.addFolder('Position & Fit');
    const motion = text.addFolder('Animation & Drift');
    const music = text.addFolder('Move with the Music');
    const messages = text.addFolder('Rotating Messages');
    Object.assign(groups, { letters, style, place, motion, music, messages });

    addOptions('letters');
    add(letters, 'textCaps', 'All caps', 'onTextCapsChange');
    add(letters, 'textTracking', 'Letter spacing', 'onTextTrackingChange', 0, 100, 1);
    add(letters, 'textLineHeight', 'Line spacing %', 'onTextLineHeightChange', 90, 220, 1);

    add(style, 'textStroke', 'Outline', 'onTextStrokeChange', 0, 100, 1);
    addOptions('style');
    add(style, 'textShadow', 'Shadow', 'onTextShadowChange', 0, 100, 1);

    add(place, 'textPosition', 'Position', 'onTextPositionChange', TEXT_POSITIONS);
    add(place, 'textAlign', 'Align', 'onTextAlignChange', TEXT_ALIGNS);
    add(place, 'textAutoFit', 'Auto-fit text', 'onTextAutoFitChange');
    addOptions('place');

    add(motion, 'textEffect', 'Animation', 'onTextEffectChange', TEXT_EFFECTS);
    add(motion, 'textEffectAmount', 'Animation amount', 'onTextEffectAmountChange', 0, 100, 1);
    add(motion, 'textEffectSpeed', 'Animation speed', 'onTextEffectSpeedChange', 0, 100, 1);
    add(motion, 'textDrift', 'Drift', 'onTextDriftChange');
    add(motion, 'textDriftSpeed', 'Drift speed', 'onTextDriftSpeedChange', 0, 100, 1);
    add(motion, 'textDriftDirection', 'Drift direction', 'onTextDriftDirectionChange', TEXT_DRIFT_DIRECTIONS);
    addOptions('music');

    addOptions('messages');

    // ↻ puts the look back to the start; your words and Show the text are kept.
    this.attachResetButton(text, () => {
      this.resettingText = true;
      for (const ctrl of text.controllersRecursive()) {
        if (ctrl.property in TEXT_DEFAULTS) ctrl.setValue(TEXT_DEFAULTS[ctrl.property]);
      }
      this.resettingText = false;
    });
  }

  /** How long a smooth preset change takes. In the menu twice, so the two sliders follow each other. */
  addFadeLength(folder, name) {
    const ctrl = folder
      .add(this.state, 'transitionDuration', FADE_LENGTH.min, FADE_LENGTH.max, 0.5)
      .name(name)
      .onChange((seconds) => {
        this.presetManager.setTransitionDuration(seconds);
        for (const other of this.fadeLengthCtrls) other.updateDisplay();
      });
    ctrl.domElement.dataset.help = 'How many seconds one preset takes to become the next while Smooth transitions is on. Small is quick, 30 is very slow.';
    (this.fadeLengthCtrls ??= []).push(ctrl);
  }

  /**
   * Sections that belong together share one fold-out, so the closed menu is eight rows (and fits
   * the eight pads of a Launchkey). Each inner section keeps its own ↻ and 🔒.
   */
  buildGroups() {
    const group = (title, holds) => {
      const folder = this.gui.addFolder(title);
      folder.$title.title = `Inside: ${holds}`;
      return folder;
    };
    this.lookFolder = group('Look & Colors', 'Overall Look, Colors');
    this.motionFolder = group('Movement', 'Camera & Motion, Endless zoom, Grow & change, Drift Timing');
    this.effectsFolder = group('Effects', 'Mirroring & Pattern, 3D Effects, Post Effects, Weather & Sparkle, Retro & TV, Surface & Texture');
    this.wordsFolder = group('Text & Logo', 'Text Overlay, Logo Overlay');
  }

  buildMenuSection(pm) {
    this.menuModeCtrl = this.gui
      .add({ menuMode: () => this.setMenuMode(this.menuMode === 'simple' ? 'pro' : 'simple') }, 'menuMode')
      .name('Pro menu');
    this.menuModeCtrl.domElement.classList.add('menu-mode');
    this.menuModeCtrl.domElement.dataset.help = tipFor('menuMode');
    this.collapseCtrl = this.gui
      .add({ collapseAll: () => this.closeAllFolders() }, 'collapseAll')
      .name('Close all sections');
    this.collapseCtrl.domElement.classList.add('collapse-all');
    this.resetAllCtrl = this.gui
      .add({ resetAll: () => document.dispatchEvent(new CustomEvent('lobby-reset-all')) }, 'resetAll')
      .name('Reset all');
    this.resetAllCtrl.domElement.classList.add('collapse-all', 'reset-all');
    this.resetAllCtrl.domElement.dataset.help = tipFor('resetAll');
    this.buildRangeDrift();
    this.search = createMenuSearch({ getItems: () => this.searchItems() });

    const menu = this.gui.addFolder('Visual & Presets');
    this.menuFolder = menu;
    const fire = (name) => document.dispatchEvent(new CustomEvent(name));

    const shaderCtrl = menu.add(this.state, 'shader', getShaderChoices()).name('Visual').onChange((id) => {
      this.rememberLook(`back from ${getShaderLabel(id)}`);
      this.openVisual(id);
      // Keep the transport / phone bar shader name in step with the dropdown and its ◀ ▶.
      fire('lobby-shader-changed');
    });
    groupVisualList(shaderCtrl.$select);
    this.stepIfDropdown(menu, shaderCtrl, 'shader');
    this.presetController = menu
      .add(this.state, 'preset', pm.getPresetNames(this.state.shader))
      .name('Preset')
      .onChange((name) => {
        this.rememberLook(`back from ${name}`);
        // goTo() does nothing for the preset that is on already, so don't mark this one as current first.
        pm.setActiveShader(this.state.shader);
        pm.goToByName(name, { randomize: false, shader: this.state.shader });
      });
    this.stepIfDropdown(menu, this.presetController, 'preset');
    this.resetPresetCtrl = menu
      .add({ resetPreset: () => pm.resetToOriginals() }, 'resetPreset')
      .name('Undo my changes to this preset');

    menu.add({ cyclePreset: () => fire('lobby-preset-next') }, 'cyclePreset').name('Next preset');
    const surpriseCtrl = menu.add({ surprise: () => fire('lobby-surprise') }, 'surprise').name('Surprise me');
    surpriseCtrl.domElement.dataset.help = tipFor('surprise');
    const saveCtrl = menu.add({ savePreset: () => fire('lobby-save-preset') }, 'savePreset').name('Save as my own preset');
    this.renamePresetCtrl = menu.add({ renamePreset: () => fire('lobby-rename-preset') }, 'renamePreset').name('Rename my preset…');
    this.deletePresetCtrl = menu.add({ deletePreset: () => fire('lobby-delete-preset') }, 'deletePreset').name('Delete my preset');
    const uploadCtrl = menu.add({ uploadPreset: () => fire('lobby-upload-preset') }, 'uploadPreset').name('Load a preset file…');
    const shareCtrl = menu.add({ shareLook: () => fire('lobby-share-look') }, 'shareLook').name('Copy link to this look');
    shareCtrl.domElement.dataset.help = tipFor('shareLook');
    const driftAllBtn = menu.add({ driftAll: () => fire('lobby-drift-all') }, 'driftAll').name('Auto');
    driftAllBtn.domElement.classList.add('drift-all-wide');
    driftAllBtn.domElement.dataset.help = tipFor('driftAll');
    this.state.autoFew = false; // off when a page starts, like Auto
    const autoFewCtrl = menu.add(this.state, 'autoFew').name('Auto, a few at a time').onChange(() => fire('lobby-auto-few'));
    autoFewCtrl.domElement.dataset.help = tipFor('autoFew');
    this.autoFewCtrl = autoFewCtrl;
    const smoothCtrl = menu.add({ smooth: () => fire('lobby-smooth') }, 'smooth').name('Smooth transitions');
    this.addFadeLength(menu, 'Fade length (s)');
    const autoplayCtrl = menu.add({ autoCycle: () => fire('lobby-autocycle') }, 'autoCycle').name('Slideshow');
    this.performanceCtrl = menu.add({ performance: () => fire('lobby-performance') }, 'performance').name('Performance (hands-free show)');
    this.performanceCtrl.domElement.classList.add('drift-all-wide');
    const fullscreenCtrl = menu.add({ fullscreen: () => fire('lobby-fullscreen') }, 'fullscreen').name('Full screen');
    fullscreenCtrl.domElement.dataset.help = tipFor('fullscreen');
    this.kioskCtrl = menu.add({ kiosk: () => fire('lobby-kiosk') }, 'kiosk').name('Kiosk (lobby screen)…');
    this.kioskCtrl.domElement.classList.add('drift-all-wide');
    this.kioskCtrl.domElement.dataset.help = tipFor('kiosk');
    // Fine-tuning for Performance and Kiosk lives one level down, so the main list stays short.
    const showOptions = menu.addFolder('Performance & kiosk options');
    this.showOptionsFolder = showOptions;
    showOptions.add(this.state, 'performanceInterval', 8, 60, 1).name('Seconds per preset').onChange((value) => {
      savePerformancePrefs(this.state);
      if (this.performanceLive) {
        this.presetManager.cycleInterval = value;
        this.state.cycleInterval = value;
      }
    });
    showOptions.add(this.state, 'performanceIncludeOverlay').name('Mix in a 2nd visual').onChange(() => {
      savePerformancePrefs(this.state);
      if (this.performanceLive) fire('lobby-performance-overlay');
    });
    showOptions.add(this.state, 'performanceSkipHeavy').name('Skip heavy on Lite').onChange(() => savePerformancePrefs(this.state));
    const growCtrl = showOptions.add(this.state, 'performanceGrow').name('Shows grow and change').onChange(() => {
      savePerformancePrefs(this.state);
      fire('lobby-performance-grow');
    });
    growCtrl.domElement.dataset.help = tipFor('performanceGrow');
    const dayCtrl = showOptions.add(this.state, 'performanceDay').name('Follow the time of day').onChange(() => {
      savePerformancePrefs(this.state);
      fire('lobby-performance-day');
    });
    dayCtrl.domElement.dataset.help = tipFor('performanceDay');
    this.dayPreviewCtrl = showOptions.add({ dayPreview: () => fire('lobby-day-preview') }, 'dayPreview').name('Preview a whole day');
    this.dayPreviewCtrl.domElement.classList.add('drift-all-wide');
    this.dayPreviewCtrl.domElement.dataset.help = tipFor('dayPreview');
    this.pauseWhenInactiveCtrl = showOptions
      .add(this.state, 'pauseWhenInactive')
      .name('Pause when not active')
      .onChange((enabled) => {
        savePauseWhenInactive(enabled);
        this.onPauseWhenInactiveChange?.(enabled);
      });
    this.pauseWhenInactiveCtrl.domElement.dataset.help = tipFor('pauseWhenInactive');
    this.calmCtrl = showOptions
      .add(this.state, 'calm')
      .name('Calm (slow, no flashes)')
      .onChange((on) => {
        saveCalm(on);
        this.setCalm(on);
      });
    this.calmCtrl.domElement.dataset.help = tipFor('calm');
    this.visualizer.calm = this.state.calm;
    this.midiCtrl = menu.add({ midi: () => fire('lobby-midi') }, 'midi').name('MIDI');
    this.midiCtrl.domElement.classList.add('drift-all-wide');
    this.midiCtrl.domElement.dataset.help = MIDI_MAP_NOTE;
    this.setMidiActive(false);
    this.buildMidiMapFolder(menu);
    this.instrumentCtrl = menu.add({ instrument: () => fire('lobby-instrument') }, 'instrument').name('Instrument mode (keys play presets)');
    this.instrumentCtrl.domElement.classList.add('drift-all-wide');
    this.instrumentCtrl.domElement.dataset.help = 'Press I or this button, then hit letters and numbers: each one jumps to a preset and sends a ripple. Lock Camera & Motion to keep your ripple style while you play. I or Esc stops it.';
    menu.add({ keysHelp: () => fire('lobby-keys-help') }, 'keysHelp').name('Keys & buttons list (/)');
    const tutorialCtrl = menu.add({ tutorial: () => fire('lobby-tutorial') }, 'tutorial').name('Tutorial: how it works');
    const helpCtrl = menu.add({ help: () => fire('lobby-help') }, 'help').name('Help: explain what I point at');
    // The same icons as the toolbar buttons that do the same.
    const icons = [
      [saveCtrl, 'save'], [uploadCtrl, 'upload'], [smoothCtrl, 'smooth'],
      [autoplayCtrl, 'autoplay'], [tutorialCtrl, 'info'], [helpCtrl, 'help'],
    ];
    for (const [ctrl, icon] of icons) addRowIcon(ctrl, icon);
  }

  buildOverlaySection() {
    const overlay = this.gui.addFolder('Visual Settings & Layers');
    this.overlayFolder = overlay;
    this.mixerFolders = [];
    if (!Array.isArray(this.state.mixers)) this.state.mixers = [];
    const collapseShaders = overlay.add({
      collapse: () => {
        this.shaderFolder?.close();
        for (const folder of this.mixerFolders ?? []) folder.close();
      },
    }, 'collapse').name('Close these sections');
    collapseShaders.domElement.classList.add('collapse-shaders');
    // The main visual's own fader. Not remembered: the page starts with only the main visual, in full.
    this.state.mainLayer = { on: true, mix: 100 };
    this.mixerFaders = createMixerFaders({
      getSlots: () => this.state.mixers,
      getMain: () => ({ ...this.state.mainLayer, shader: this.state.shader }),
      setMain: (change) => Object.assign(this.state.mainLayer, change),
      getLabel: (id) => getShaderLabel(id),
      choices: getShaderChoices(),
      groupList: groupVisualList,
      canAdd: () => this.state.mixers.length < MAX_MIXER_SLOTS,
      onAdd: (id) => this.addMixerSlot(id),
      onChange: (_index, final) => {
        this.pushOverlay();
        this.syncMixerFolders();
        if (final) saveOverlayPrefs(this.state);
      },
    });
    collapseShaders.domElement.after(this.mixerFaders.el);
    this.rebuildMixerSlots();
    this.pushOverlay();
  }

  /** What a visual's own settings start from as a layer: its first preset, so it looks its best at once. */
  layerStartValues(shaderId) {
    const preset = this.presetManager.getPresetsForShader(shaderId)[0]?.values ?? {};
    return Object.fromEntries(layerSpecs(shaderId).map(([key, spec]) => [key, spec.layerStart ?? preset[key] ?? spec.value]));
  }

  /** Give a layer every setting of its visual, keeping the ones it has. */
  fillLayerValues(slot) {
    slot.values = { ...this.layerStartValues(slot.shader), ...upgradeSavedLook(slot.values, slot.shader) };
  }

  /** The layer's own sliders, under its Visual and Blend rows. */
  buildLayerRows(folder, slot, sync) {
    for (const controller of folder.ownRows ?? []) controller.destroy();
    this.fillLayerValues(slot);
    const start = this.layerStartValues(slot.shader);
    folder.ownRows = layerSpecs(slot.shader).map(([key, spec]) => {
      const choices = spec.kind === 'options' ? spec.options : LAYER_CHOICES[spec.kind];
      const label = this.labelFor(key, spec);
      const controller = (choices
        ? folder.add(slot.values, key, { ...choices })
        : folder.add(slot.values, key, spec.min, spec.max, spec.step)
      ).name(label).onChange(() => {
        if (choices) this.visualizer.dissolve(0.5);
        sync();
      });
      controller._defaultValue = spec.value;
      // The main visual may have a setting of the same name: these belong to the layer.
      controller._layerSpec = spec;
      controller._layerStart = start[key];
      if (!choices) {
        configureNumberController(controller);
        addSliderArrows(controller, (way) => this.creep(controller, way));
      }
      controller.domElement.dataset.help = tipFor(key, label, spec);
      this.stepIfDropdown(folder, controller, label);
      return controller;
    });
  }

  /** shaderId: the visual to bring in. Without one: the first that is not in the picture yet. */
  addMixerSlot(shaderId) {
    if (this.state.mixers.length >= MAX_MIXER_SLOTS) return;
    const choices = Object.values(getShaderChoices());
    const used = new Set([this.state.shader, ...this.state.mixers.map((slot) => slot.shader)]);
    const shader = shaderId || choices.find((id) => !used.has(id)) || choices[0] || 'kaleido';
    this.state.mixers.push({ on: true, shader, mix: 100, blend: DEFAULT_BLEND, audio: false });
    this.overlayFolder?.open();
    this.rebuildMixerSlots();
    saveOverlayPrefs(this.state);
    this.pushOverlay();
    this.paintFolderHeaders();
  }

  removeMixerSlot(index) {
    if (!this.state.mixers?.[index]) return;
    this.state.mixers.splice(index, 1);
    // The last layer is gone: a faded main visual would leave the screen dark for no reason.
    if (!this.state.mixers.length) Object.assign(this.state.mainLayer, { on: true, mix: 100 });
    this.rebuildMixerSlots();
    saveOverlayPrefs(this.state);
    this.pushOverlay();
    this.paintFolderHeaders();
  }

  pinShaderRemove(folder, index) {
    const title = folder?.$title;
    if (!title) return;
    title.querySelector(':scope > .shader-remove')?.remove();
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'shader-remove';
    button.textContent = '−';
    button.title = 'Remove this layer';
    const stop = (event) => event.stopPropagation();
    button.addEventListener('pointerdown', stop);
    button.addEventListener('click', (event) => {
      stop(event);
      this.removeMixerSlot(index);
    });
    title.append(button);
  }

  rebuildMixerSlots() {
    for (const folder of this.mixerFolders ?? []) {
      try { folder.destroy(); } catch { /* ignore */ }
    }
    this.mixerFolders = [];
    const choices = getShaderChoices();
    const totalShaders = 1 + this.state.mixers.length;
    this.state.mixers.forEach((slot, index) => {
      const folder = this.overlayFolder.addFolder(getShaderLabel(slot.shader));
      this.mixerFolders.push(folder);
      const sync = () => {
        saveOverlayPrefs(this.state);
        this.pushOverlay();
      };
      const faderSync = () => {
        this.mixerFaders?.update();
        sync();
      };
      folder.add(slot, 'on').name('On').onChange(faderSync);
      const modeCtrl = folder.add(slot, 'shader', choices).name('Visual').onChange((id) => {
        folder.title(getShaderLabel(id));
        this.pinShaderRemove(folder, index);
        slot.values = undefined;
        this.buildLayerRows(folder, slot, sync);
        this.patchNumberControllers();
        faderSync();
        this.paintFolderHeaders();
      });
      groupVisualList(modeCtrl.$select);
      this.stepIfDropdown(folder, modeCtrl, 'mode');
      const blendCtrl = folder
        .add(slot, 'blend', Object.fromEntries(Object.keys(LAYER_BLENDS).map((name) => [name, name])))
        .name('Blend')
        .onChange(() => {
          this.visualizer.dissolve(0.5);
          sync();
        });
      blendCtrl._defaultValue = DEFAULT_BLEND;
      blendCtrl.domElement.dataset.help = 'How this layer lies on the ones below. See-through: its empty, dark background lets them show. Cover: hides them, background too. Add: adds its light. Multiply: darkens them.';
      this.stepIfDropdown(folder, blendCtrl, 'blend');
      folder.add(slot, 'audio').name('Audio mix').onChange(sync);
      this.buildLayerRows(folder, slot, sync);
      this.pinShaderRemove(folder, index);
      this.attachPresetOverride(folder, `Mixer ${index}`);
      slot.frozen = Boolean(this.presetOverrides?.[`Mixer ${index}`]);
      const freeze = folder.$title?.querySelector('.preset-override input');
      freeze?.addEventListener('change', () => {
        slot.frozen = Boolean(freeze.checked);
        saveOverlayPrefs(this.state);
      });
      folder.domElement.dataset.help = `${getShaderLabel(slot.shader)}. Mixer ${index + 2} of ${totalShaders}. Its opacity is the fader above. The lock keeps Music and Drift from changing this slot.`;
    });
    this.patchNumberControllers();
    this.mixerFaders?.refresh();
  }

  /** Keep the layer folders' On boxes in step after a fader or channel button changes a layer. */
  syncMixerFolders() {
    for (const folder of this.mixerFolders ?? []) {
      for (const controller of folder.controllers) controller.updateDisplay();
    }
  }

  /**
   * Set the first mixer layer from MIDI or Performance mode, creating it if there is none yet.
   * Pass only the fields to change.
   */
  setFirstLayer({ on, shader, mix } = {}) {
    let rebuild = false;
    if (!this.state.mixers.length) {
      const fallback = Object.values(getShaderChoices()).find((id) => id !== this.state.shader) || 'kaleido';
      this.state.mixers.push({ on: false, shader: shader || fallback, mix: 40, blend: DEFAULT_BLEND, audio: false });
      rebuild = true;
    }
    const slot = this.state.mixers[0];
    if (on !== undefined) slot.on = Boolean(on);
    if (shader && slot.shader !== shader) {
      slot.shader = shader;
      slot.values = undefined;
      rebuild = true;
    }
    if (mix !== undefined) slot.mix = Math.max(0, Math.min(100, Math.round(mix)));
    if (rebuild) {
      this.rebuildMixerSlots();
      this.paintFolderHeaders?.();
    } else {
      this.mixerFaders?.update();
      this.syncMixerFolders();
    }
    saveOverlayPrefs(this.state);
    this.pushOverlay();
  }

  /** Snapshot and restore of the layers, so Performance mode can put them back as they were. */
  getMixerSnapshot() {
    const snapshot = JSON.parse(JSON.stringify(this.state.mixers || []));
    snapshot.main = { ...this.state.mainLayer };
    return snapshot;
  }

  restoreMixerSnapshot(snapshot) {
    if (!Array.isArray(snapshot)) return;
    this.state.mixers = JSON.parse(JSON.stringify(snapshot.slice(0, MAX_MIXER_SLOTS)));
    for (const slot of this.state.mixers) slot.blend = knownBlend(slot.blend);
    // Without a note of it, and with no layers left, the main visual is back in full.
    if (snapshot.main) Object.assign(this.state.mainLayer, snapshot.main);
    else if (!snapshot.length) Object.assign(this.state.mainLayer, { on: true, mix: 100 });
    this.rebuildMixerSlots();
    this.paintFolderHeaders?.();
    saveOverlayPrefs(this.state);
    this.pushOverlay();
  }

  /** True while the layers on screen came with a preset. */
  get inScene() {
    return Boolean(this.state.ownMixers);
  }

  /** What a preset would have to remember of the layers: nothing when none is on. */
  sceneNow() {
    const { main, ...rest } = this.getMixerSnapshot();
    const layers = Object.values(rest).filter((layer) => layer.on && layer.mix > 0).map(({ frozen, ...layer }) => layer);
    return cleanScene({ layers, main });
  }

  /**
   * A preset came on: bring its layers in. When it has none, yours come back as they were before the
   * scene. A preset without layers after another one without leaves them alone.
   */
  applyScene(preset, { again = false } = {}) {
    if (!preset || (preset === this.scenePreset && !again)) return;
    this.scenePreset = preset;
    if (this.isPresetFolderLocked('Overlay')) return;
    const scene = cleanScene(preset);
    if (scene) {
      this.state.ownMixers ??= this.getMixerSnapshot();
      const layers = scene.layers;
      layers.main = scene.main;
      this.restoreMixerSnapshot(layers);
    } else if (this.inScene) {
      const own = this.state.ownMixers;
      this.state.ownMixers = undefined;
      this.restoreMixerSnapshot(own);
    }
  }

  /** A preset was just saved from what is on screen: from now on the layers belong to it. */
  adoptScene(preset) {
    if (preset?.layers) {
      this.state.ownMixers ??= [];
      saveOverlayPrefs(this.state);
    }
    this.scenePreset = preset;
    return preset;
  }

  /** The layers someone put there by hand, also while those of a preset are on screen. */
  getOwnLayers() {
    return this.state.ownMixers ?? this.getMixerSnapshot();
  }

  restoreOwnLayers(snapshot) {
    if (this.inScene) this.state.ownMixers = snapshot;
    else this.restoreMixerSnapshot(snapshot);
  }

  swapOverlayLayers() {
    const mainId = this.state.shader;
    const slot = this.state.mixers?.[0];
    const layerId = slot?.shader;
    if (!slot || !layerId || layerId === mainId) return;
    slot.on = true;
    slot.shader = mainId;
    slot.values = undefined;
    this.setShader(layerId);
    this.rebuildMixerSlots();
    saveOverlayPrefs(this.state);
    this.pushOverlay();
    this.mixerFaders?.update();
    this.gui.controllersRecursive().forEach((controller) => controller.updateDisplay());
  }

  pushOverlay(music = null) {
    const layers = (this.state.mixers || []).map((slot) => {
      let mix = (slot.mix ?? 0) / 100;
      if (slot.audio && music?.enabled && !slot.frozen) {
        const beat = music.smoothed?.beat || 0;
        const energy = music.smoothed?.energy || 0;
        mix = Math.max(0, Math.min(1, mix * 0.3 + beat * 0.8 + energy * 0.45));
      }
      return {
        // A closed fader means the layer is out, even with Audio mix on, and skips its render pass.
        enabled: Boolean(slot.on) && (slot.mix ?? 0) > 0 && mix > 0.001,
        shaderId: slot.shader,
        mix,
        mode: LAYER_BLENDS[slot.blend] ?? LAYER_BLENDS[DEFAULT_BLEND],
        audio: Boolean(slot.audio && music?.enabled && !slot.frozen),
        values: slot.values,
      };
    });
    const main = this.state.mainLayer;
    // Layers grow with zooming in on this look, so note the zoom it came with.
    const look = `${this.state.shader} ${this.state.preset}`;
    if (look !== this.zoomLook || this.presetManager.isTransitioning) {
      this.zoomLook = look;
      this.visualizer.zoomStart = this.state.uZoom;
    }
    this.visualizer.setMainMix(!main || main.on ? (main?.mix ?? 100) / 100 : 0);
    this.visualizer.setOverlayLayers(layers);
  }

  /** Someone tapped along: from the second tap on the picture follows that beat. */
  async followTap(bpm) {
    const mm = this.musicMode;
    mm.tapBeat(bpm);
    if (!bpm) return;
    this.state.musicDriveBpm = Math.round(bpm);
    this.bpmCtrl.updateDisplay();
    if (mm.source === 'tap' && mm.enabled) return;
    this.state.musicSource = 'tap';
    this.sourceCtrl.updateDisplay();
    await mm.setSource('tap', () => this.getValues());
    if (!mm.enabled) this.musicEnabledCtrl.setValue(true);
  }

  /** A mix plays on this page (src/mixVideo.js): the picture follows it. */
  async followMix() {
    const mm = this.musicMode;
    if (mm.source !== 'mix') this.beforeMix = { source: mm.source, on: mm.enabled };
    this.state.musicSource = 'mix';
    this.sourceCtrl.updateDisplay();
    await mm.setSource('mix', () => this.getValues());
    if (!mm.enabled) this.musicEnabledCtrl.setValue(true);
  }

  /** The mix is gone: what the picture listened to before comes back. */
  leaveMix() {
    const before = this.beforeMix;
    this.beforeMix = null;
    if (this.musicMode.source !== 'mix') return;
    const source = before?.source ?? 'mic';
    // A shared tab would ask again, so that one stays off.
    if (this.musicMode.enabled && (!before?.on || source === 'tab')) this.musicEnabledCtrl.setValue(false);
    this.sourceCtrl.setValue(source); // its onChange tells Music Mode
  }

  /** What the two buttons for a second screen and a clip say now. */
  setOutput({ screen, clip }) {
    if (screen !== undefined) {
      this.screenCtrl?.name(screen ? 'Close the second screen' : 'Picture on a second screen');
      this.setControlActive(this.screenCtrl, screen);
    }
    if (clip !== undefined) {
      this.clipCtrl?.name(clip ? `Stop and save the clip (${clip})` : 'Record a clip');
      this.setControlActive(this.clipCtrl, Boolean(clip));
    }
  }

  buildDisplaySection() {
    const display = this.gui.addFolder('Display & Quality');
    this.displayFolder = display;
    this.qualityCtrl = display
      .add(this.state, 'qualityStep', 0, QUALITY_BEST, 50)
      .name('Quality')
      .onChange((step) => {
        this.setPerformancePreset(QUALITY_STEPS[qualityIndex(step)]);
      });
    this.qualityCtrl.domElement.dataset.help = tipFor('performancePreset');
    this.qualityReadout = document.createElement('div');
    this.qualityReadout.className = 'quality-readout';
    this.qualityReadout.textContent = this.state.qualityLabel;
    this.qualityCtrl.domElement.insertAdjacentElement('afterend', this.qualityReadout);
    this.perfNoteCtrl = display.add(this.state, 'perfNote').name('GPU load');
    this.perfNoteCtrl.disable(true);
    display.add(this.state, 'autoQuality').name('Auto quality').onChange(saveAutoQuality);
    this.menuPositionCtrl = display
      .add(this.state, 'menuPosition', Object.fromEntries(
        MENU_POSITIONS.map((id) => [MENU_POSITION_LABELS[id], id]),
      ))
      .name('Menu position')
      .onChange((position) => {
        this.setMenuPosition(position);
      });
    this.menuScaleCtrl = display
      .add(this.state, 'menuScale', MENU_SCALE_MIN, MENU_SCALE_MAX, 5)
      .name('Menu size')
      .onChange((scale) => {
        this.setMenuScale(scale);
      });
    display
      .add(this.state, 'menuOpacity', 30, 100, 1)
      .name('Menu opacity')
      .onChange((v) => {
        this.applyMenuOpacity(v);
      });
    this.state.fpsLock = false;
    this.state.fpsTarget = 30;
    this.fpsCeiling = this.state.resolutionScale;
    this.fpsUnder = 0;
    this.fpsOver = 0;
    display.add(this.state, 'fpsLock').name('FPS lock').onChange((on) => {
      if (on) this.fpsCeiling = this.state.resolutionScale;
    });
    display.add(this.state, 'fpsTarget', 20, 60, 1).name('FPS target');
    display.add(this.state, 'easeSeconds', 0, 10, 0.1).name('Slider smoothing (s)').onChange((seconds) => {
      this.visualizer.setEaseSeconds(seconds);
    });
    const resolutionCtrl = display
      .add(this.state, 'resolutionScale', 25, 100, 1)
      .name('Resolution %')
      .onChange((v) => {
        if (this.state.liteMode) {
          v = Math.min(v, 50);
          this.state.resolutionScale = v;
        }
        this.fpsCeiling = v;
        this.visualizer.setResolutionScale(v);
      });
    this.attachLooseDrift(resolutionCtrl, 'resolutionScale', 25, 100, (value) => {
      this.visualizer.setResolutionScale(value);
    });
    this.motionTrailsCtrl = display
      .add(this.state, 'motionTrails', 0, 100, 1)
      .name('Motion trails')
      .onChange(() => {
        this.updateTrailsNeverDecayCtrl();
        this.handleValueChange();
      });
    this.motionTrailsCtrl.domElement.dataset.help = tipFor('motionTrails');
    this.trailsNeverDecayCtrl = display
      .add(this.state, 'trailsNeverDecay')
      .name('Trails always stay')
      .onChange(() => this.handleValueChange());
    this.trailsNeverDecayCtrl.domElement.dataset.help = tipFor('trailsNeverDecay');
    this.updateTrailsNeverDecayCtrl();
    if (!document.body.classList.contains('phone-ui')) {
      this.screenCtrl = display.add({ screen: () => fire('lobby-second-screen') }, 'screen').name('Picture on a second screen');
      this.screenCtrl.domElement.dataset.help = tipFor('secondScreen');
    }
    if (canRecord()) {
      this.clipCtrl = display.add({ clip: () => fire('lobby-record-clip') }, 'clip').name('Record a clip');
      this.clipCtrl.domElement.dataset.help = tipFor('recordClip');
    }
    this.buildClickEffectsFolder(display);
  }

  /**
   * The animation on whatever you press (src/clickEffects.js). These belong to the menu, not to a
   * look, so they sit outside this.state: presets, share links, Randomize and drift never see them.
   */
  buildClickEffectsFolder(parent) {
    const fx = this.clickEffects;
    const folder = parent.addFolder('Click effects');
    this.clickFolder = folder;
    const tryCtrl = folder.add({ tryIt: () => {} }, 'tryIt').name('Try it'); // the press itself plays it
    tryCtrl.domElement.dataset.help = 'Plays the effect on this button with the settings below.';
    const tryIt = () => {
      const button = tryCtrl.domElement.querySelector('button');
      fx.cancel(button);
      fx.play(button);
    };
    const rows = {};
    const refresh = () => {
      const { clickEffect, clickColor } = fx.settings;
      const off = clickEffect === 'off';
      for (const key of ['clickStrength', 'clickSize', 'clickBrightness', 'clickSeconds', 'clickColor']) rows[key].disable(off);
      rows.clickCount.disable(!usesParticles(clickEffect));
      rows.clickCustom.disable(off || clickColor !== 'custom');
      tryCtrl.disable(off);
    };
    const add = (key, label, help, ...range) => {
      const ctrl = key === 'clickCustom' ? folder.addColor(fx.settings, key) : folder.add(fx.settings, key, ...range);
      ctrl.name(label).onChange(() => {
        fx.save();
        refresh();
      });
      // Show the result on the Try it button once a choice is made or a slider is let go.
      ctrl.onFinishChange(tryIt);
      ctrl.domElement.dataset.help = help;
      ctrl._defaultValue = CLICK_DEFAULTS[key]; // a double-click on a choice puts this back
      rows[key] = ctrl;
    };
    add('clickEffect', 'Click effect', 'The little animation on anything you press in the menu, the toolbar or the phone bar. Calm swaps the lively ones for a soft glow.', CLICK_EFFECTS);
    add('clickStrength', 'Strength', 'How far the effect reaches from what you pressed. 10 stays close, 100 flies far across the menu. Calm keeps it close.', 10, 100, 1);
    add('clickSize', 'Size', 'How big the sparkles, dots and confetti are, and how thick the lines are.', 10, 100, 1);
    add('clickBrightness', 'Brightness', 'How bright or see-through the effect is.', 10, 100, 1);
    add('clickSeconds', 'Length (s)', 'How long the effect lasts. Shorter is quicker.', 0.2, 2, 0.05);
    add('clickCount', 'Particles', 'How many sparkles, dots or pieces of confetti fly. Only for those effects.', 4, 60, 1);
    add('clickColor', 'Effect color', 'Match the section uses the color of the stripe beside each section name.', CLICK_COLORS);
    add('clickCustom', 'My color', 'Your own color for the effect. Needs Effect color on My color.');
    refresh();
    this.attachResetButton(folder, () => {
      Object.assign(fx.settings, CLICK_DEFAULTS);
      for (const ctrl of Object.values(rows)) ctrl.updateDisplay();
      fx.save();
      refresh();
    });
  }

  /**
   * The sound the visualizer makes itself (src/sound). Like the click effects these belong to the
   * room it runs in, not to a look, so they sit outside this.state.
   */
  buildSoundFolder(parent) {
    const own = this.ownSound;
    const folder = parent.addFolder('Own sound & voices');
    this.soundFolder = folder;
    const rows = {};
    const add = (at, key, label, help, ...range) => {
      const ctrl = at.add(own.settings, key, ...range).name(label).onChange(() => own.save());
      ctrl.domElement.dataset.help = help;
      ctrl._defaultValue = SOUND_DEFAULTS[key];
      rows[key] = ctrl;
      return ctrl;
    };
    this.soundCtrl = folder.add(own, 'on').name('Sound');
    this.soundCtrl.domElement.dataset.help = 'The visualizer plays music of its own that fits the picture, and answers your clicks. Nothing is a recording: it makes everything up as it goes. A page always starts silent. S or the loudspeaker button does the same, and an address with ?sound starts with it on. Its volume, soundscape, mood, singing, clicks and spoken voice appear here once it is on.';
    this.soundCtrl._defaultValue = false;
    add(folder, 'soundVolume', 'Volume', 'How loud all of it is. Clicks, soundscape and weather have their own sliders below.', 0, 100, 1);
    add(folder, 'soundScape', 'Soundscape', 'The music and the sounds of the place that belong to each visual: waves at the lake, crickets under the fireworks, drops in the cave. It starts with one deep note and grows for a few minutes. Faster pictures play faster, brighter ones sound brighter. Text and logos that break, hop or type, and changes from one look to the next, go along with it. 0 leaves it out.', 0, 100, 1);
    add(folder, 'soundMood', 'Mood', 'Match the visual changes the music with the picture. Pick one to keep it whatever is on the screen.', MOOD_CHOICES);
    add(folder, 'soundFull', 'Liveliness', 'Low is a few long notes with a lot of room, high is full of little tunes. Calm keeps it low.', 0, 100, 1);
    add(folder, 'soundChoir', 'Singing', 'How often and how loudly voices join in with the music. 0 is no singing.', 0, 100, 1);
    add(folder, 'soundClicks', 'Clicks', 'How loud clicks and taps on the picture are. Higher on the screen is a higher note, so you can play it. The soundscape remembers what people play and works it into its tunes. 0 is silent.', 0, 100, 1);
    add(folder, 'soundClickKind', 'Clicks sound like', 'Match the visual sounds like what the click does: a rocket, a stone in the water, ice that cracks. The others are always the same instrument. Calm plays only soft notes.', CLICK_SOUNDS);
    add(folder, 'soundWeather', 'Weather', 'Rain, wind, thunder, snow, confetti, twinkles and floating lights, when Weather & Sparkle has them on the picture. 0 leaves them out.', 0, 100, 1);
    add(folder, 'soundWithMusic', 'While it listens', 'What its own sound does while Listen to music is on. Be silent is normal: the microphone would hear it, and the picture would move to that instead of to the music.', WITH_MUSIC);

    const voice = folder.addFolder('Spoken voice');
    add(voice, 'speakWhat', 'It says', 'A voice that speaks now and then, when Sound is on. Welcome & invitations tells visitors what they can do with the picture, and talks about what they see: a visual in full bloom, the first rain, a tune somebody played. What is happening is only the last part. My text on the picture reads the words of the Text Overlay. The lines are in English.', SPEAK_CHOICES);
    add(voice, 'speakEvery', 'Minutes apart', 'How long it waits before it speaks again. The name of the visual and new words come at once.', 1, 60, 1);
    add(voice, 'speakVolume', 'Voice volume', 'How loud the voice is next to the music. The music steps back while it speaks.', 0, 100, 1);
    add(voice, 'speakVoice', 'Voice', 'The voices of this computer or phone. Voices that send the words over the internet are left out.', { 'The best one here': 'auto' });
    const tryCtrl = voice.add({ sayNow: () => {
      if (!own.sayNow()) showGamepadToast('This browser has no voice of its own on this device');
    } }, 'sayNow').name('Say something now');
    tryCtrl.domElement.dataset.help = 'Lets you hear the voice right away.';
    // Browsers hand over their list of voices a little later.
    const listVoices = () => {
      const names = deviceVoices().map(({ name, lang }) => [`${name} (${lang})`, name]);
      rows.speakVoice.options({ 'The best one here': 'auto', ...Object.fromEntries(names) });
      if (names.length) this.stepIfDropdown(voice, rows.speakVoice, 'voice');
      rows.speakVoice.updateDisplay();
    };
    window.speechSynthesis?.addEventListener?.('voiceschanged', listVoices);
    listVoices();
    const reset = (keys) => () => {
      for (const key of keys) rows[key].setValue(SOUND_DEFAULTS[key]);
    };
    // While it is silent there is only the switch, so the menu stays short.
    this.soundChanged = () => {
      this.soundCtrl.updateDisplay();
      for (const ctrl of folder.children) if (ctrl !== this.soundCtrl) ctrl.show(own.on);
    };
    this.soundChanged();
    this.attachResetButton(folder, reset(Object.keys(rows)));
    this.attachResetButton(voice, reset(Object.keys(rows).filter((key) => key.startsWith('speak'))));
  }

  buildDriftSection(dm) {
    const drift = this.motionFolder.addFolder('Drift Timing (slow change)');
    this.driftFolder = drift;
    drift.add(this.state, 'driftInterval', 15, 240, 1).name('Wait between drifts (s)').onChange((v) => {
      dm.interval = v;
    });
    drift.add(this.state, 'driftDuration', 10, 180, 1).name('Each drift lasts (s)').onChange((v) => {
      dm.duration = v;
    });
    drift.add(this.state, 'driftSpeedAuto').name('Drift speed from the music').onChange((v) => {
      dm.speedAuto = v;
      this.driftSpeedCtrl.disable(v);
    });
    this.driftSpeedCtrl = drift
      .add(this.state, 'driftSpeed', 1, 100, 1)
      .name('Drift speed')
      .onChange((v) => {
        dm.speed = v;
      });
    this.driftSpeedCtrl.disable(this.state.driftSpeedAuto);
    drift
      .add(this.state, 'driftMode', Object.keys(DRIFT_MODES))
      .name('Drift mode')
      .onChange((mode) => {
        dm.setMode(DRIFT_MODES[mode] ?? 'random');
      });
    const limitCtrl = drift
      .add(this.state, 'driftLimit', 1, 5, 1)
      .name('Keep away from ends')
      .onChange((level) => {
        dm.setLimit(level);
      });
    limitCtrl.domElement.dataset.help = 'How far drift stays from the ends. 1 is a small margin. 5 keeps the motion near the middle.';
    drift.controllers[drift.controllers.length - 2].domElement.dataset.help = 'Random wanders. Left to right and right to left sweep the slider. Ping-pong goes back and forth.';
  }

  buildGlobalSection() {
    this.globalSpecs = Object.fromEntries(
      Object.entries(GLOBAL_UNIFORMS).filter(
        ([key]) => !isColorKey(key),
      ),
    );
    this.globalFolder = this.lookFolder.addFolder('Overall Look');
    this.addUniformControls(this.globalFolder, this.globalSpecs, 'global');
    this.buildCameraSection();
    this.buildDeepSection();
    this.buildLifeSection();
    this.mirrorFolder = this.buildFinalPassSection('Mirroring & Pattern', MIRROR_UNIFORMS);
    this.depthFolder = this.buildFinalPassSection('3D Effects', DEPTH_UNIFORMS);
    this.postFolder = this.buildFinalPassSection('Post Effects', FILTER_UNIFORMS);
    const { uWxFly, uWxLand, uWxDepth, ...shared } = WEATHER_SHARED_UNIFORMS;
    this.weatherFolder = this.buildFinalPassSection('Weather & Sparkle', { ...WEATHER_EFFECT_UNIFORMS, uWxFly, uWxLand, uWxDepth });
    const settingsFolder = (title, specs) => {
      const folder = this.weatherFolder.addFolder(title);
      for (const [key, spec] of Object.entries(specs)) this.addUniformRow(folder, key, spec);
      this.addColorRows(folder);
      return [folder, specs];
    };
    this.weatherSubfolders = [
      settingsFolder('Settings for all of them', shared),
      ...WEATHER_OWN_SECTIONS.map(({ title, specs }) => settingsFolder(title, specs)),
    ];
    this.retroFolder = this.buildFinalPassSection('Retro & TV', RETRO_UNIFORMS);
    this.surfaceFolder = this.buildFinalPassSection('Surface & Texture', SURFACE_UNIFORMS);
  }

  /**
   * Tilting, moving and shaking the phone (src/phoneMotion.js). Only on phones and tablets. Like
   * Mouse sensitivity this is about your hand, not the look: remembered here, not in presets.
   */
  buildPhoneMotionFolder(parent) {
    const folder = parent.addFolder('Phone motion (tilt and shake)');
    const save = () => savePhoneMotion(this.state);
    this.phoneMotionCtrl = folder.add(this.state, 'phoneMotion').name('Phone motion').onChange((on) => {
      save();
      this.onPhoneMotionChange?.(on);
    });
    const add = (key, label, ...range) => {
      const ctrl = folder.add(this.state, key, ...range).name(label).onChange(save);
      ctrl._defaultValue = PHONE_MOTION_DEFAULTS[key]; // a double-click on a choice puts this back
      ctrl.domElement.dataset.help = tipFor(key);
      return ctrl;
    };
    const rows = [
      add('phoneTilt', 'Tilt moves', 0, 100, 1),
      add('phoneLean', 'Tilt in 3D', 0, 100, 1),
      add('phoneKick', 'Swing', 0, 100, 1),
      add('phoneLevel', 'Stay level'),
      add('phoneShake', 'Shake', SHAKE_CHOICES),
    ];
    this.attachResetButton(folder, () => {
      const { phoneMotion, ...rest } = PHONE_MOTION_DEFAULTS;
      Object.assign(this.state, rest);
      for (const row of rows) row.updateDisplay();
      save();
    });
  }

  buildCameraSection() {
    const camera = this.motionFolder.addFolder('Camera & Motion');
    this.cameraFolder = camera;
    this.addSmoothControls(camera, 'camera');
    // What clicks do sits together in its own fold-out; the Camera lock and reset cover it too.
    const isRipple = (key) => key.startsWith('uViewRipple') || key === 'uViewTap';
    for (const [key, spec] of Object.entries(CAMERA_UNIFORMS)) {
      if (!isRipple(key)) this.addUniformRow(camera, key, spec);
    }
    camera
      .add(this.state, 'mouseSensitivity', 0, 100, 1)
      .name('Mouse sensitivity')
      .onChange(saveMouseSensitivity)
      .domElement.dataset.help = tipFor('mouseSensitivity');
    if (canUsePhoneMotion()) this.buildPhoneMotionFolder(camera);
    const ripples = camera.addFolder('Clicks & ripples');
    for (const [key, spec] of Object.entries(CAMERA_UNIFORMS)) {
      if (isRipple(key)) this.addUniformRow(ripples, key, spec);
    }
    this.mouseFolder = camera.addFolder('Invisible hand (moves the picture)');
    for (const [key, spec] of Object.entries(MOUSE_UNIFORMS)) {
      this.addUniformRow(this.mouseFolder, key, spec);
    }
  }

  /** Endless zoom (src/endlessZoom.js): the pictures of the mixer lie in each other, and the view sinks into them. */
  buildDeepSection() {
    this.deepFolder = this.motionFolder.addFolder('Endless zoom');
    this.addSmoothControls(this.deepFolder, 'deep');
    for (const [key, spec] of Object.entries(DEEP_UNIFORMS)) this.addUniformRow(this.deepFolder, key, spec);
  }

  /** The life cycle (src/lifeCycle.js): its settings, two buttons, and a line that says where the picture is in its life. */
  buildLifeSection() {
    const folder = this.motionFolder.addFolder('Grow & change');
    this.lifeFolder = folder;
    this.addSmoothControls(folder, 'life');
    for (const [key, spec] of Object.entries(LIFE_UNIFORMS)) this.addUniformRow(folder, key, spec);
    const { life } = this.visualizer;
    const wake = () => {
      if (life.running || this.state.uLifeAmount > 0) return;
      this.uniformControllers.get('uLifeAmount')?.setValue(100);
    };
    const button = (key, name, run) => {
      const row = folder.add({ [key]: () => { wake(); run(); } }, key).name(name);
      row.domElement.dataset.help = tipFor(key);
    };
    button('lifeNext', 'Go to the next stage', () => life.nextStage());
    button('lifeAnew', 'Start a new life', () => life.endNow());
    const now = document.createElement('p');
    now.className = 'life-now';
    now.setAttribute('aria-live', 'off');
    folder.$children.append(now);
    const show = () => {
      const text = life.describe(this.state.shader);
      if (now.textContent !== text) now.textContent = text;
    };
    show();
    // Only while someone can read it.
    setInterval(() => { if (now.offsetParent) show(); }, 500);
  }

  /** A section of settings that work on the finished picture, whichever visual is showing. */
  buildFinalPassSection(title, specs) {
    const folder = this.effectsFolder.addFolder(title);
    this.addSmoothControls(folder, title);
    for (const [key, spec] of Object.entries(specs)) {
      this.addUniformRow(folder, key, spec);
    }
    return folder;
  }

  buildColorSection() {
    this.colorFolder = this.lookFolder.addFolder('Colors');
    this.modeColorControllers = [];
    const shared = Object.fromEntries(
      Object.entries({ ...BACKGROUND_UNIFORMS, ...GLOBAL_UNIFORMS }).filter(([key]) => isColorKey(key)),
    );
    this.colorSpecs = shared;
    this.addUniformControls(this.colorFolder, shared, 'colors');
    const sharedOrder = ['uWhiteness', 'uBlackness', 'uSaturation', 'uBgRed', 'uBgGreen', 'uBgBlue'];
    for (const key of sharedOrder) {
      if (shared[key]) this.addUniformRow(this.colorFolder, key, shared[key]);
    }
    this.ensureInvertRow();

    const stops = [
      ['uPal0R', 'uPal0G', 'uPal0B', 'Stop 1'],
      ['uPal1R', 'uPal1G', 'uPal1B', 'Stop 2'],
      ['uPal2R', 'uPal2G', 'uPal2B', 'Stop 3'],
    ];
    for (const [r, g, b, name] of stops) {
      for (const [key, part] of [[r, 'red'], [g, 'green'], [b, 'blue']]) {
        const spec = { value: this.state[key] ?? 0, min: 0, max: 255, step: 1, kind: 'rgb', label: `${name} ${part}` };
        this.addUniformRow(this.colorFolder, key, spec);
      }
    }
    this.addColorRows();
  }

  /** One row with a color picker for every red, green, blue trio. */
  addColorRows(folder = this.colorFolder) {
    return addColorRows({
      folder,
      state: this.state,
      sliders: this.uniformControllers,
      onPick: (parts, name) => {
        // A drag through the color picker is one step to undo.
        const now = window.performance.now();
        if (!this.undoing && !(this.lastPick?.name === name && now - this.lastPick.at < 1500)) {
          const before = Object.fromEntries(Object.keys(parts).map((key) => [key, this.state[key]]));
          this.undoStack.push({ shader: this.state.shader, values: before, label: name });
          if (this.undoStack.length > 30) this.undoStack.shift();
        }
        this.lastPick = { name, at: now };
        Object.assign(this.state, parts);
        for (const [key, value] of Object.entries(parts)) {
          this.driftManager.resetFrom(key, value);
          this.uniformControllers.get(key)?.updateDisplay();
        }
        this.handleValueChange();
      },
    });
  }

  placeMenuOrder() {
    const anchor = this.displayFolder?.domElement;
    const parent = anchor?.parentElement;
    if (!parent) return;
    const collapseEl = this.resetAllCtrl.domElement;
    parent.prepend(this.menuModeCtrl.domElement, this.collapseCtrl.domElement, collapseEl);
    const order = [
      this.menuFolder,
      this.displayFolder,
      this.overlayFolder,
      this.lookFolder,
      this.motionFolder,
      this.effectsFolder,
      this.musicFolder,
      this.wordsFolder,
    ];
    // Inside the groups: what is used most comes first.
    this.motionFolder.$children.prepend(this.cameraFolder.domElement);
    if (this.textFolder) this.wordsFolder.$children.prepend(this.textFolder.domElement);
    const searchEl = this.search?.el;
    collapseEl.after(this.rangeDriftCtrl.domElement, this.rangeSpeedCtrl.domElement, this.rangeNote);
    if (searchEl) this.rangeNote.after(searchEl);
    let cursor = searchEl ?? this.rangeNote;
    for (const folder of order) {
      const el = folder?.domElement;
      if (!el) continue;
      if (!cursor) parent.insertBefore(el, parent.firstElementChild);
      else parent.insertBefore(el, cursor.nextSibling);
      cursor = el;
    }
  }

  /** The sections from the top, as they are on screen. */
  topSections() {
    const byElement = new Map(this.gui.folders.map((folder) => [folder.domElement, folder]));
    return [...this.gui.$children.children].map((el) => byElement.get(el)).filter(Boolean);
  }

  paintFolderHeaders() {
    // Each top section has its own color, the one its Launchkey pad has; what is inside gets a dark shade
    // of it. The look itself lives in index.html (.section-title).
    this.topSections().forEach((folder, index) => {
      folder.domElement.style.setProperty('--hue', SECTION_HUES[index % SECTION_HUES.length]);
      folder.domElement.classList.add('section-top');
    });
    // Two clicks at most: whatever sits deeper than a section in a section can't fold.
    for (const top of this.gui.folders) {
      for (const section of top.folders) section.foldersRecursive().forEach(makeHeading);
    }
    for (const folder of this.gui?.foldersRecursive?.() ?? []) {
      const title = folder.$title;
      if (!title || title.classList.contains('gui-title-row')) continue;
      title.classList.add('section-title');
      title.removeAttribute('style');
    }
    this.attachSectionResets();
    this.fillHelpTips();
  }

  attachSectionResets() {
    const sections = [
      [this.globalFolder, this.globalSpecs],
      [this.colorFolder, this.colorSpecs],
      [this.mirrorFolder, MIRROR_UNIFORMS],
      [this.depthFolder, DEPTH_UNIFORMS],
      [this.postFolder, FILTER_UNIFORMS],
      [this.weatherFolder, WEATHER_UNIFORMS],
      ...this.weatherSubfolders,
      [this.retroFolder, RETRO_UNIFORMS],
      [this.surfaceFolder, SURFACE_UNIFORMS],
      [this.cameraFolder, { ...CAMERA_UNIFORMS, mouseSensitivity: { value: MOUSE_SENSITIVITY_DEFAULT } }],
      [this.mouseFolder, MOUSE_UNIFORMS],
      [this.lifeFolder, LIFE_UNIFORMS],
      [this.deepFolder, DEEP_UNIFORMS],
      [this.effectsFolder, { ...MIRROR_UNIFORMS, ...DEPTH_UNIFORMS, ...FILTER_UNIFORMS, ...WEATHER_UNIFORMS, ...RETRO_UNIFORMS, ...SURFACE_UNIFORMS }],
      [this.shaderFolder, SHADERS[this.state.shader]?.uniforms],
      [this.displayFolder, asSpecs(DISPLAY_NORMAL)],
      [this.driftFolder, asSpecs(DRIFT_NORMAL)],
    ];
    for (const [folder, specs] of sections) {
      this.attachResetButton(folder, () => this.resetSpecGroup(specs));
    }
  }

  attachResetButton(folder, onReset) {
    const title = folder?.$title;
    if (!title || title.querySelector(':scope > .section-reset')) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'section-reset';
    button.textContent = '↻';
    button.setAttribute('aria-label', 'Reset this section to defaults');
    button.title = 'Reset this section to defaults';
    const stop = (event) => event.stopPropagation();
    button.addEventListener('pointerdown', stop);
    button.addEventListener('click', (event) => {
      stop(event);
      onReset?.();
    });
    title.append(button);
  }

  resetSpecGroup(specs) {
    if (!specs) return;
    for (const [key, spec] of Object.entries(specs)) {
      if (!spec || spec.value == null || this.state[key] === undefined) continue;
      this.state[key] = spec.value;
      this.uniformControllers.get(key)?.updateDisplay();
    }
    this.gui?.controllersRecursive?.().forEach((controller) => {
      if (controller.property && Object.prototype.hasOwnProperty.call(this.state, controller.property)) {
        controller.updateDisplay();
      }
    });
    if (specs.mouseSensitivity) saveMouseSensitivity(this.state.mouseSensitivity);
    if (specs.qualityStep) {
      saveAutoQuality(this.state.autoQuality);
      this.applyMenuOpacity(this.state.menuOpacity);
      this.setPerformancePreset('full');
    }
    this.handleValueChange(false, true);
  }

  fillHelpTips() {
    const named = {
      musicEnabled: 'Turn Music Mode on or off.',
      musicSource: 'Microphone hears the room. Tab audio uses a shared browser tab. A beat you tap listens to nothing: press T in time with the music. Its own sound lets the picture move to the soundscape and clicks it plays itself: no microphone needed, and it turns Sound on. A mix you drop in is a recording that plays on this page (Make a mix video).',
      musicFeel: 'Chill moves things gently and slowly, Aggressive hits hard and fast. Sets Sensitivity and Response for you.',
      musicSensitivity: 'How strongly the music moves linked controls.',
      musicResponse: 'How quickly the meters follow the sound.',
      musicDriveBpm: 'Beat used after about 4 seconds of quiet, or all the time with Source on A beat you tap. 0 is off and follows the music only.',
      musicLevel: 'Current loudness. Stays at 0 when the mic is silent.',
      musicStatus: 'Music Mode status.',
      autoCycle: 'Automatically advance presets.',
      cycleInterval: 'Seconds between automatic preset changes.',
      cycleOnBeat: 'While it listens to music, a change that is due waits up to 8 seconds for the start of the next 8 beats. Calm does not wait. Needs Slideshow or Performance.',
      smoothTransitions: 'Cross-fade between presets.',
      transitionDuration: 'How long a preset cross-fade takes.',
      randomizeOnCycle: 'Shuffle preset values when auto cycle advances.',
      shader: 'Main shader. The ◀ ▶ beside it (or ← → while hovering) step the list.',
      preset: 'Ready-made looks for this visual. 🌱 is one that lives: it grows from a seed, blooms, gets old and starts again as a new one (Movement → Grow & change). ★ is one you saved yourself.',
      textEnabled: 'Show or hide notepad text on the picture.',
      logoPack: 'Logo pack. None hides the pack.',
      fpsLock: 'Lower resolution when the frame rate drops.',
      fpsTarget: 'Frame rate the lock tries to hold.',
      easeSeconds: 'How long sliders take to glide to a new value.',
      driftInterval: 'Pause between drift moves.',
      driftDuration: 'How long a drift move takes.',
      driftSpeed: 'How fast values wander while Drift speed from the music is off.',
      driftSpeedAuto: 'Let Music Mode set the drift speed.',
      driftMode: 'Random, left to right, right to left, or ping-pong.',
      driftLimit: 'How far drift stays from the ends of a slider.',
      menuPosition: 'Corner of the screen for this menu. M cycles the corners.',
      menuScale: 'Size of this menu.',
      menuOpacity: 'How solid the menu background is.',
      qualityStep: 'Lite, Balanced or Full quality. Full is on the right.',
    };
    this.gui?.controllersRecursive?.().forEach((controller) => {
      const el = controller.domElement;
      if (!el || el.dataset.help) return;
      const key = controller.property;
      const label = controller._name || key || 'Control';
      el.dataset.help = named[key] || (key ? `${label}.` : `${label}.`);
    });
  }

  /** Everything the search box can find: sections, settings, visuals and presets. */
  searchItems() {
    const items = [];
    const pm = this.presetManager;
    const show = (folder, el) => {
      this.openMidiSection(folder, el);
      lightUp(el ?? folder.$title);
      this.pointKeysAt(folder, el);
    };
    const openVisual = (id) => {
      this.openVisual(id);
      document.dispatchEvent(new CustomEvent('lobby-shader-changed'));
    };
    for (const [name, id] of Object.entries(getShaderChoices())) {
      items.push({
        name,
        place: 'Visual',
        open: () => {
          this.rememberLook(`back from ${name}`);
          openVisual(id);
        },
      });
    }
    const walk = (folder, path) => {
      if (folder === this.midiMapFolder) return;
      for (const child of folder.children) {
        const el = child.domElement;
        if (child._hidden || el.style.display === 'none' || (el.classList.contains('is-hidden') && !el.classList.contains('is-spare'))) continue;
        if (folder.folders.includes(child)) {
          items.push({ name: child._title, place: ['Section', ...path].join(' › '), help: child.$title.title, open: () => show(child) });
          walk(child, [...path, child._title]);
        } else if (path.length && !el.classList.contains('drift-check') && el.dataset.knob !== 'off') {
          items.push({ name: child._name, place: path.join(' › '), help: el.dataset.help, open: () => show(folder, el) });
        }
      }
    };
    walk(this.gui, []);
    items.push({
      name: 'Drift (from one side to the other)',
      place: 'Top of the menu',
      help: tipFor('rangeDrift'),
      open: () => show(this.gui, this.rangeDriftCtrl.domElement),
    });
    for (const preset of pm.presets) {
      items.push({
        name: preset.name,
        place: `Preset of ${getShaderLabel(preset.shader)}${preset.values.uLifeAmount > 0 ? ` ${LIVES} it lives and grows` : ''}`,
        open: () => {
          this.rememberLook(`back from ${preset.name}`);
          if (preset.shader !== this.state.shader) openVisual(preset.shader);
          pm.goToByName(preset.name, { shader: preset.shader, randomize: false });
        },
      });
    }
    return items;
  }

  /** G: open the menu (also a hidden or folded one) with the cursor in the search box. */
  openSearch() {
    this.setMenuMode('pro', { remember: false });
    this.setVisible(true);
    this.openPanel();
    const { input } = this.search;
    input.focus({ preventScroll: true });
    input.select();
    this.gui.$children.scrollTop = 0;
  }

  /** After a search the arrow keys go on from the row it found: ← → change it, ↑ ↓ go to the rows around it. */
  pointKeysAt(folder, el) {
    this.refreshNavigableItems();
    const index = this.navigableItems.findIndex((item) =>
      (el ? item.controller?.domElement === el : item.kind === 'folder' && item.folder === folder));
    if (index >= 0) this.setGamepadFocusIndex(index, { scroll: false }); // openMidiSection is already on its way there
  }

  /**
   * Call this just before something replaces the whole look (another preset or visual, a random
   * look), so Ctrl+Z can bring this one back.
   */
  rememberLook(label) {
    this.undoPan = null;
    const pm = this.presetManager;
    // In the middle of a fade: the look it was going to.
    const goingTo = pm.isTransitioning ? pm.toState?.values : null;
    const values = {};
    for (const key of Object.keys(pm.defaultValues())) {
      const value = goingTo?.[key] ?? this.state[key];
      if (value !== undefined) values[key] = value;
    }
    // Settings of other visuals wait in the state until that visual is back; a preset can change those too.
    const others = Object.fromEntries(Object.entries(this.state).filter(([key]) => /^u[A-Z]/.test(key) && !(key in values)));
    const preset = pm.currentPreset;
    this.undoStack.push({
      look: values,
      others,
      shader: pm.activeShader,
      preset,
      // A preset keeps your slider changes until a reload; undo puts those back too.
      presetValues: { ...preset.values },
      motionTrails: this.state.motionTrails,
      layers: { mixers: this.getMixerSnapshot(), own: this.state.ownMixers, preset: this.scenePreset },
      label,
    });
    if (this.undoStack.length > 30) this.undoStack.shift();
    this.noteLook(label);
  }

  /** For the history in the HUD: what the look became, once it has been replaced. */
  noteLook(label) {
    const { shader, preset } = this.state;
    setTimeout(() => {
      if (this.state.shader !== shader) this.history.addNote('Visual', `${getShaderLabel(shader)} → ${getShaderLabel(this.state.shader)}`);
      else if (this.state.preset !== preset) this.history.addNote('Preset', `${preset} → ${this.state.preset}`);
      else if (!/^(back from|preset|visual)/.test(label)) this.history.addNote(label);
    });
  }

  /** Where the picture of an undone look was, for the one time it is put back (see applyPresetState). */
  takeUndoPan() {
    const pan = this.undoPan;
    this.undoPan = null;
    return pan;
  }

  restoreLook(step) {
    const pm = this.presetManager;
    const newVisual = step.shader !== this.state.shader;
    if (newVisual) this.setShader(step.shader);
    const index = pm.presets.indexOf(step.preset);
    if (index >= 0) pm.currentIndex = index;
    this.undoPan = { uPanX: step.look.uPanX ?? 50, uPanY: step.look.uPanY ?? 50 };
    // Layers that came or went with a preset go back too. Others are not part of a look.
    const { mixers, own, preset: scenePreset } = step.layers;
    const swapped = scenePreset !== this.scenePreset && (own || this.inScene);
    this.scenePreset = step.preset;
    pm.transitionToValues(step.look, {
      preset: step.preset,
      immediate: newVisual,
      display: { ...step.preset.display, motionTrails: step.motionTrails },
    });
    if (swapped) {
      this.state.ownMixers = own;
      this.restoreMixerSnapshot(mixers);
    }
    step.preset.values = { ...step.presetValues };
    Object.assign(this.state, step.others);
    this.undoGestureKeys.clear();
  }

  closeAllFolders() {
    // Also what is inside them, so a group opens as a short list again. The visual's own settings stay unfolded.
    for (const folder of this.gui.foldersRecursive()) if (folder !== this.shaderFolder) folder.close();
  }

  patchNumberControllers() {
    this.gui.controllersRecursive().forEach((controller) => {
      configureNumberController(controller);
      this.attachSliderClicks(controller);
      this.attachPresetMark(controller);
      this.attachNameReset(controller);
    });
  }

  presetDefaultFor(key) {
    const preset = this.presetManager?.currentPreset;
    if (!preset) return undefined;
    const original = this.presetManager.getBuiltinOriginal?.(preset.name, preset.shader);
    const source = original?.values ?? preset.values ?? {};
    if (Object.prototype.hasOwnProperty.call(source, key)) return source[key];
    return this.getSpecForKey(key)?.value;
  }

  attachPresetMark(controller) {
    const slider = controller?.domElement?.querySelector?.('.slider');
    if (!slider) return;
    let mark = slider.querySelector('.preset-mark');
    if (!mark) {
      mark = document.createElement('div');
      mark.className = 'preset-mark';
      slider.appendChild(mark);
    }
    const min = controller._min;
    const max = controller._max;
    const value = controller._layerStart ?? this.presetDefaultFor(controller.property);
    if (!Number.isFinite(min) || !Number.isFinite(max) || !Number.isFinite(Number(value)) || max === min) {
      mark.hidden = true;
      return;
    }
    const t = (Number(value) - min) / (max - min);
    mark.hidden = false;
    mark.style.left = `${Math.max(0, Math.min(1, t)) * 100}%`;
  }

  refreshPresetMarks() {
    this.gui.controllersRecursive().forEach((controller) => this.attachPresetMark(controller));
  }

  jumpToPresetDefault(controller) {
    const key = controller?.property;
    const spec = controller?._layerSpec ?? this.getSpecForKey(key);
    const min = spec?.min ?? controller?._min;
    const max = spec?.max ?? controller?._max;
    let next = controller?._layerStart ?? this.presetDefaultFor(key);
    if (!Number.isFinite(Number(next))) return;
    const step = spec?.step ?? controller?._step ?? 1;
    if (step) next = Math.round(next / step) * step;
    if (Number.isFinite(min) && Number.isFinite(max)) next = Math.min(max, Math.max(min, next));
    controller.setValue(next);
  }

  attachNameReset(controller) {
    const name = controller?.domElement?.querySelector?.(':scope > .name');
    if (!name || name.dataset.presetReset === '1') return;
    if (!controller.domElement.classList.contains('number')) return;
    name.dataset.presetReset = '1';
    name.addEventListener('dblclick', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.jumpToPresetDefault(controller);
    });
  }

  attachSliderClicks(controller) {
    const slider = controller?.domElement?.querySelector?.('.slider');
    if (!slider || slider.dataset.sliderClicks === '1') return;
    slider.dataset.sliderClicks = '1';
    let clicks = 0;
    let timer = 0;
    slider.addEventListener('click', () => {
      clicks += 1;
      clearTimeout(timer);
      timer = setTimeout(() => {
        const count = clicks;
        clicks = 0;
        if (count < 2) return;
        const key = controller.property;
        const spec = controller._layerSpec ?? this.getSpecForKey(key);
        const min = spec?.min ?? controller._min;
        const max = spec?.max ?? controller._max;
        if (!Number.isFinite(min) || !Number.isFinite(max)) return;
        const presetValues = this.presetManager.currentPreset?.values ?? {};
        let next;
        if (count >= 3) {
          next = (min + max) / 2;
        } else if (controller._layerStart !== undefined) {
          next = controller._layerStart;
        } else if (Object.prototype.hasOwnProperty.call(presetValues, key)) {
          next = presetValues[key];
        } else if (spec?.value != null) {
          next = spec.value;
        } else {
          next = (min + max) / 2;
        }
        const step = spec?.step ?? controller._step ?? 1;
        if (step) next = Math.round(next / step) * step;
        next = Math.min(max, Math.max(min, next));
        controller.setValue(next);
      }, 320);
    });
  }

  applyMenuOpacity(percent) {
    const alpha = Math.max(0, Math.min(100, percent)) / 100;
    document.documentElement.style.setProperty('--menu-bg-alpha', String(alpha));
  }

  applyMenuPosition(position) {
    setMenuPositionOnElement(this.gui.domElement, position);
  }

  setMenuPosition(position) {
    if (!MENU_POSITIONS.includes(position)) return null;
    this.state.menuPosition = position;
    this.applyMenuPosition(position);
    saveMenuPosition(position);
    this.menuPositionCtrl?.setValue(position);
    return MENU_POSITION_LABELS[position];
  }

  cycleMenuPosition() {
    return this.setMenuPosition(nextMenuPosition(this.state.menuPosition));
  }

  applyMenuScale(scale) {
    applyMenuScale(this.gui.domElement, scale);
  }

  setMenuScale(scale) {
    const next = Math.max(MENU_SCALE_MIN, Math.min(MENU_SCALE_MAX, Math.round(scale)));
    this.state.menuScale = next;
    this.applyMenuScale(next);
    saveMenuScale(next);
  }

  setMenuScaleAvailable(available) {
    if (!this.menuScaleCtrl) return;
    if (available) this.menuScaleCtrl.show();
    else this.menuScaleCtrl.hide();
    if (!available) {
      this.gui.domElement.classList.remove('menu-big-mode');
      this.gui.domElement.style.removeProperty('--menu-scale');
    } else {
      this.applyMenuScale(this.state.menuScale);
    }
  }

  updateTrailsNeverDecayCtrl() {
    if (!this.trailsNeverDecayCtrl) return;
    if (this.state.liteMode) {
      this.trailsNeverDecayCtrl.disable();
      return;
    }
    if (this.state.motionTrails > 0) this.trailsNeverDecayCtrl.enable();
    else this.trailsNeverDecayCtrl.disable();
  }

  updateLiteControls() {
    if (this.motionTrailsCtrl) {
      if (this.state.liteMode) this.motionTrailsCtrl.disable();
      else this.motionTrailsCtrl.enable();
    }
    this.updateTrailsNeverDecayCtrl();
  }

  valuesForLiteClamp() {
    return {
      ...this.getValues(),
      resolutionScale: this.state.resolutionScale,
    };
  }

  syncQualityLabel(preset) {
    const index = Math.max(0, QUALITY_STEPS.indexOf(preset));
    this.state.qualityStep = index * 50;
    this.state.qualityLabel = QUALITY_LABELS[index];
    this.qualityCtrl?.updateDisplay();
    if (this.qualityReadout) this.qualityReadout.textContent = this.state.qualityLabel;
  }

  setPerformancePreset(preset) {
    this.state.performancePreset = preset;
    this.syncQualityLabel(preset);
    if (preset === 'lite') {
      this.setLiteMode(true);
      return;
    }
    if (this.state.liteMode) this.setLiteMode(false);
    if (preset === 'balanced') {
      this.state.resolutionScale = Math.min(this.state.resolutionScale, 65);
      this.state.motionTrails = Math.min(this.state.motionTrails ?? 100, 30);
      if (this.state.uBloom != null) this.state.uBloom = Math.min(this.state.uBloom, 35);
      if (this.state.uOrbitCount != null) this.state.uOrbitCount = Math.min(this.state.uOrbitCount, 24);
      if (this.state.uParticleCount != null) this.state.uParticleCount = Math.min(this.state.uParticleCount, 18);
      if (this.state.uRingCount != null) this.state.uRingCount = Math.min(this.state.uRingCount, 6);
      if (this.state.uIterations != null) this.state.uIterations = Math.min(this.state.uIterations, 60);
      if (this.state.uRibbonCount != null) this.state.uRibbonCount = Math.min(this.state.uRibbonCount, 4);
    }
    if (preset === 'full') {
      this.state.resolutionScale = 100;
    }
    this.visualizer.setResolutionScale(this.state.resolutionScale);
    this.gui.controllersRecursive().forEach((controller) => controller.updateDisplay());
    this.updateTrailsNeverDecayCtrl();
    this.syncValuesToVisualizer();
  }

  notePerf(fps, frameMs) {
    const load = describeModeLoad(this.state.shader, this.state);
    const lock = this.state.fpsLock ? ` · lock ${this.state.fpsTarget || 30}` : '';
    const auto = this.visualizer.autoScale < 1 ? ` · auto quality ${Math.round(this.visualizer.autoScale * 100)}%` : '';
    const text = `${Number(fps).toFixed(1)} fps · ${Number(frameMs).toFixed(1)} ms · ${load}${auto}${lock}`;
    this.state.perfNote = text;
    this.perfNoteCtrl?.updateDisplay();
    this.showFpsLine();
    this.enforceFpsLock(fps);
  }

  /** Auto quality steps aside for FPS lock, which does the same with a speed you choose. */
  get autoQualityOn() {
    return Boolean(this.state.autoQuality) && !this.state.fpsLock;
  }

  /** The fps line at the top left. While a MIDI knob is turned, its setting and value come first. */
  showFpsLine() {
    const line = document.getElementById('perf-readout');
    if (!line) return;
    const text = this.state.perfNote ?? '';
    if (!this.midiNote) {
      line.textContent = text;
      return;
    }
    const note = document.createElement('strong');
    note.className = 'midi-note';
    note.textContent = this.midiNote;
    line.replaceChildren(note, ` · ${text}`);
  }

  enforceFpsLock(fps) {
    if (!this.state.fpsLock) return;
    const target = this.state.fpsTarget || 30;
    if (fps < target - 1) {
      this.fpsUnder = (this.fpsUnder || 0) + 1;
      this.fpsOver = 0;
    } else if (fps > target + 12) {
      this.fpsOver = (this.fpsOver || 0) + 1;
      this.fpsUnder = 0;
    } else {
      this.fpsUnder = 0;
      this.fpsOver = 0;
    }
    if (this.fpsUnder >= 2) {
      this.fpsUnder = 0;
      if (this.state.resolutionScale > 30) {
        this.state.resolutionScale = Math.max(30, this.state.resolutionScale - 10);
        this.visualizer.setResolutionScale(this.state.resolutionScale);
      } else if (qualityIndex(this.state.qualityStep) > 0) {
        this.setPerformancePreset(QUALITY_STEPS[qualityIndex(this.state.qualityStep) - 1]);
      }
      this.gui.controllersRecursive().forEach((controller) => controller.updateDisplay());
    } else if (this.fpsOver >= 4 && this.state.resolutionScale < (this.fpsCeiling ?? 100)) {
      this.fpsOver = 0;
      const cap = this.state.liteMode ? 50 : (this.fpsCeiling ?? 100);
      this.state.resolutionScale = Math.min(cap, this.state.resolutionScale + 5);
      this.visualizer.setResolutionScale(this.state.resolutionScale);
      this.gui.controllersRecursive().forEach((controller) => controller.updateDisplay());
    }
  }

  attachLooseDrift(controller, key, min, max, apply) {
    const spec = { min, max, step: 1, value: this.state[key] };
    this.driftManager.register(key, spec, this.state[key]);
    this.attachDriftToggle(controller, key, spec);
    if (!this.looseDriftApply) this.looseDriftApply = new Map();
    this.looseDriftApply.set(key, apply);
  }

  setLiteMode(enabled, { silent = false, skipSave = false, init = false } = {}) {
    const next = Boolean(enabled);
    if (next === this.state.liteMode) return;

    if (next && !this.liteRestore && !init) {
      this.liteRestore = snapshotLiteRestoreFields(this.valuesForLiteClamp());
    }

    this.state.liteMode = next;
    if (next) this.state.performancePreset = 'lite';
    else if (this.state.performancePreset === 'lite') this.state.performancePreset = 'full';
    this.syncQualityLabel(this.state.performancePreset);
    if (!skipSave) saveLiteMode(next);
    this.visualizer.setLiteMode(next);

    if (next) {
      const clamped = applyLiteLimits(this.state.shader, this.valuesForLiteClamp());
      Object.assign(this.state, clamped);
      this.visualizer.setResolutionScale(clamped.resolutionScale);
    } else if (this.liteRestore) {
      Object.assign(this.state, this.liteRestore);
      this.liteRestore = null;
      this.visualizer.setResolutionScale(this.state.resolutionScale);
    }

    this.updateLiteControls();
    this.gui.controllersRecursive().forEach((c) => c.updateDisplay());
    this.syncValuesToVisualizer();
    this.handleValueChange(true);

    if (!silent) {
      showGamepadToast(
        next
          ? 'Lite mode on — lower res, no trails, fewer elements'
          : 'Lite mode off — restored display settings',
      );
    }
  }

  buildLogoChoices() {
    return this.logoOptions.reduce((acc, option) => {
      acc[option.label] = option.value;
      return acc;
    }, {});
  }

  refreshLogoDropdown() {
    if (!this.logoController) return;
    this.logoController.options(this.buildLogoChoices());
    this.logoController.updateDisplay();
  }

  setLogoSelection(value) {
    this.state.logoOverlay = value;
    this.logoController?.updateDisplay();
    this.onLogoChange?.(value);
  }

  rememberComplexity(shaderId = this.state.shader) {
    this.complexityByShader[shaderId] = this.state.uComplexity;
  }

  fitComplexityControl(shaderId = this.state.shader) {
    const spec = getSpecMap(shaderId).uComplexity;
    if (!spec) return;
    if (this.state.uComplexity < spec.min || this.state.uComplexity > spec.max) {
      this.state.uComplexity = spec.value;
    }
    const ctrl = this.uniformControllers.get('uComplexity');
    ctrl?.min(spec.min).max(spec.max).step(spec.step ?? 1);
    ctrl?.updateDisplay();
    this.rememberComplexity(shaderId);
  }

  applyComplexityForShader(shaderId = this.state.shader) {
    if (this.complexityByShader[shaderId] !== undefined) {
      this.state.uComplexity = this.complexityByShader[shaderId];
    }
    this.fitComplexityControl(shaderId);
  }

  setShader(shaderId) {
    if (!shaderId || shaderId === this.state.shader) return shaderId;

    const pm = this.presetManager;
    this.rememberComplexity(this.state.shader);
    mergeShaderDefaults(this.state, shaderId);
    this.state.shader = shaderId;
    this.applyComplexityForShader(shaderId);
    this.driftManager.setShader(shaderId);
    if (!this.state.liteMode && TRAIL_SHADERS.has(shaderId)) {
      this.state.motionTrails = 100;
      this.motionTrailsCtrl?.updateDisplay();
    }
    const values = this.getValues();
    pm.setActiveShader(shaderId);
    this.onChange?.({ shader: shaderId, values, shaderSwitch: true });
    this.visualizer.setShader(shaderId, values);
    this.visualizer.applyValues(values);
    this.rebuildShaderFolder(shaderId);
    this.applyLiteIfEnabled();
    this.refreshPresetDropdown();
    this.rebuildAudioLinks();
    pm.syncCurrentIndexForShader(this.state.preset);
    this.gui.controllersRecursive().forEach((c) => c.updateDisplay());
    if (this.musicMode?.enabled) {
      this.musicMode.currentShader = shaderId;
      this.musicMode.captureBaseline(this.getValues());
    }
    return shaderId;
  }

  cycleShader(delta) {
    const idx = SHADER_IDS.indexOf(this.state.shader);
    if (idx < 0) return null;
    const nextIdx = (idx + delta + SHADER_IDS.length) % SHADER_IDS.length;
    return this.openVisual(SHADER_IDS[nextIdx]);
  }

  /**
   * Open a visual the way a person does: from the menu, the toolbar or ◀ ▶. It starts on its first
   * preset, or the one you were last on (a preset remembers slider changes until the page reloads, so
   * it comes back as you left it). To carry colors or a zoom along to the next visual, lock (🔒) that section.
   */
  openVisual(shaderId) {
    const pm = this.presetManager;
    const from = pm.activeShader;
    if (!shaderId || shaderId === from) return shaderId;
    this.leftPresets.set(from, pm.currentPreset);
    this.setShader(shaderId);
    const left = pm.presets.indexOf(this.leftPresets.get(shaderId));
    pm.goTo(left >= 0 ? left : pm.currentIndex, { immediate: true, randomize: false });
    return shaderId;
  }

  refreshPresetDropdown() {
    if (!this.presetController) return;
    const names = this.presetManager.getPresetNames(this.state.shader);
    // Your own saved presets show with a star and living ones with a seedling; the value stays the plain name.
    const labelled = {};
    const pm = this.presetManager;
    for (const name of names) labelled[`${pm.isSaved(name) ? '★ ' : ''}${pm.lives(name, this.state.shader) ? `${LIVES} ` : ''}${name}`] = name;
    this.presetController.options(labelled);
    if (names.length && !names.includes(this.state.preset)) {
      this.state.preset = names[0];
    }
    this.presetController.updateDisplay();
  }

  refreshResetPresetButton() {
    const saved = this.presetManager.isSaved(this.presetManager.currentPreset?.name);
    for (const ctrl of [this.renamePresetCtrl, this.deletePresetCtrl]) {
      if (ctrl) ctrl.domElement.style.display = saved ? '' : 'none';
    }
    if (!this.resetPresetCtrl) return;
    const canReset = this.presetManager.canResetToOriginals();
    if (canReset) this.resetPresetCtrl.enable();
    else this.resetPresetCtrl.disable();
  }

  addUniformControls(folder, specs, smoothId) {
    const rows = Object.entries(specs);
    for (const [key, spec] of rows.filter(([key, spec]) => spec.kind === 'palette' && !isColorKey(key))) {
      if (specs === SHADERS.flow?.uniforms && FLOW_LOGO_COLLIDER_KEYS.has(key)) continue;
      this.addUniformRow(folder, key, spec);
    }

    const driftAllKey = `driftAll_${this.folderDriftActions.length}`;
    const driftAllState = { [driftAllKey]: false };
    const driftAllCtrl = folder.add(driftAllState, driftAllKey).name('Auto for this section');
    driftAllCtrl.domElement.classList.add('drift-check', 'section-tool');
    // Side by side, with Change speed under them.
    for (const ctrl of [driftAllCtrl, this.addSmoothControls(folder, smoothId)]) ctrl.domElement.classList.add('half-row');
    this.folderDriftActions.push({ ctrl: driftAllCtrl, specs, stateKey: driftAllKey, state: driftAllState });

    driftAllCtrl.onChange((enabled) => {
      this.setFolderDrift(specs, enabled);
      for (const [key, spec] of Object.entries(specs)) {
        if (!inDriftAll(spec)) continue;
        const toggle = this.driftToggles.get(key);
        if (toggle) {
          toggle.checked = enabled;
          toggle.parentElement.classList.toggle('is-active', enabled);
        }
      }
    });

    for (const [key, spec] of rows.filter(([key, spec]) => spec.kind !== 'palette' && !isColorKey(key))) {
      if (specs === SHADERS.flow?.uniforms && FLOW_LOGO_COLLIDER_KEYS.has(key)) continue;
      this.addUniformRow(folder, key, spec);
    }
  }

  /**
   * A visual's extra looks that the preset doesn't use wait behind "Show … more looks", so the list
   * starts short. Search, a MIDI knob and the menu in columns (N) unfold them.
   */
  addSpareRowsButton(specs) {
    this.spareSpecs = Object.entries(specs).filter(([key, spec]) => spec.extra && this.uniformControllers.has(key));
    this.spareCtrl = null;
    if (!this.spareSpecs.length) return;
    this.spareCtrl = this.shaderFolder.add({ more: () => { this.setSpareRows(!this.spareShown); this.markSpareRows(this.state); } }, 'more');
    this.spareCtrl.domElement.dataset.help = 'Extra looks of this visual that the preset does not use. They do nothing extra until you move them.';
    this.markSpareRows(this.state);
  }

  /** Which extra looks does this look use? Those stay in sight. */
  markSpareRows(values) {
    this.spareKeys = (this.spareSpecs ?? [])
      .filter(([key, spec]) => !spec.inSight && (values[key] ?? spec.value) === spec.value && !this.driftManager.isEnabled(key) && !this.rangeDrift.moves(key))
      .map(([key]) => key);
    this.setSpareRows(this.spareShown, { remember: false });
  }

  setSpareRows(shown, { remember = true } = {}) {
    this.spareShown = shown;
    if (remember) localStorage.setItem(MORE_LOOKS_KEY, String(shown));
    const spare = new Set(this.spareKeys);
    for (const [key] of this.spareSpecs ?? []) {
      const row = this.uniformControllers.get(key)?.domElement;
      row?.classList.toggle('is-spare', spare.has(key));
      row?.classList.toggle('is-hidden', spare.has(key) && !shown && !this.beforeColumns);
    }
    if (!this.spareCtrl) return;
    this.spareCtrl.domElement.classList.toggle('is-hidden', !spare.size || Boolean(this.beforeColumns));
    this.spareCtrl.name(shown ? 'Show fewer looks' : `Show ${spare.size} more look${spare.size === 1 ? '' : 's'}`);
  }

  /** The Smooth changes switch and its Change speed slider, for one section of the menu. */
  addSmoothControls(folder, id) {
    folder.smoothId = id;
    const settings = (this.smoothSections[id] ??= { on: true, speed: SMOOTH_SPEED_DEFAULT });
    const toggle = folder.add(settings, 'on').name('Smooth changes');
    toggle.domElement.classList.add('drift-check', 'section-tool');
    toggle.domElement.dataset.help = 'When on, a change in this section happens little by little, as if you dragged the slider there slowly. Colors mix, and shapes blend into each other. Remembered in this browser.';
    const speed = folder.add(settings, 'speed', 0, 100, 1).name('Change speed');
    speed.domElement.dataset.help = 'How fast Smooth changes go. 0 is one step every 0.1 seconds (10 seconds for a whole slider), 85 takes 1.5 seconds, 100 is at once.';
    speed.domElement.classList.add('section-tool');
    speed.domElement.dataset.knob = 'off'; // Launchkey knobs start at the first setting of the look
    speed.disable(!settings.on);
    toggle.onChange((on) => {
      speed.disable(!on);
      saveSmoothSections(this.smoothSections);
    });
    speed.onChange(() => saveSmoothSections(this.smoothSections));
    return toggle;
  }

  /** Seconds for a whole slider when Smooth changes is on where this setting sits, else null. */
  smoothSecondsFor(key) {
    let folder = this.uniformControllers.get(key)?.parent ?? (key === 'uInvert' ? this.colorFolder : null);
    while (folder && !folder.smoothId) folder = folder.parent;
    const settings = folder && this.smoothSections[folder.smoothId];
    return settings?.on ? sweepSeconds(settings.speed) : null;
  }

  /**
   * Before new menu values go to the picture: those in a section with Smooth changes on get there
   * little by little. Returns the keys that must be there at once (Change speed 100), or null when
   * no changed setting is in such a section.
   */
  startSmoothChanges(values) {
    if (this.byHand) return null;
    const shown = this.visualizer.values;
    let atOnce = null;
    for (const [key, value] of Object.entries(values)) {
      const from = shown[key];
      if (from === undefined || from === value) continue;
      const seconds = this.smoothSecondsFor(key);
      const spec = seconds === null ? null : this.getSpecForKey(key) ?? GLOBAL_UNIFORMS[key];
      if (!spec) continue;
      atOnce ??= [];
      if (seconds > 0) this.visualizer.glideSetting(key, spec, from, value, seconds);
      else atOnce.push(key);
    }
    return atOnce;
  }

  /** The shapes, styles, switches and small counts that differ from the ones on screen (colors aside). */
  choiceChanges(values) {
    return Object.entries(getSpecMap(this.state.shader)).filter(([key, spec]) => changesInSteps(spec)
      && spec.kind !== 'palette' && values[key] !== undefined && values[key] !== this.visualizer.values[key]).map(([key]) => key);
  }

  addUniformRow(folder, key, spec) {
    const label = this.labelFor(key, spec);
    if (this.state[key] === undefined) {
      this.state[key] = spec.value;
    }
    this.driftManager.register(key, spec, this.state[key]);

    let controller;
    if (spec.kind === 'options' || spec.kind === 'toggle') {
      // On/off switches are a two-entry choice, so they click through like every other choice.
      const options = spec.kind === 'toggle' ? { Off: 0, On: 1 } : { ...spec.options };
      controller = folder
        .add(this.state, key, options)
        .name(label)
        .onChange(() => this.handleValueChange());
    } else if (spec.kind === 'palette') {
      const paletteOptions = spec.paletteOptions === 'spiro'
        ? SPIRO_PALETTE_OPTIONS
        : BASE_PALETTE_OPTIONS;
      controller = folder
        .add(this.state, key, { ...paletteOptions })
        .name(spec.label || 'Colors (palette)')
        .onChange(() => {
          if (this.driftManager.isEnabled(key)) {
            this.driftManager.resetFrom(key, this.state[key]);
          }
          this.handleValueChange();
        });
    } else if (spec.kind === 'shape') {
      controller = folder
        .add(this.state, key, { ...SHAPE_OPTIONS })
        .name(label)
        .onChange(() => {
          if (this.driftManager.isEnabled(key)) {
            this.driftManager.resetFrom(key, this.state[key]);
          }
          this.handleValueChange();
        });
    } else if (spec.kind === 'trailShape') {
      controller = folder
        .add(this.state, key, { ...TRAIL_SHAPE_OPTIONS })
        .name(label)
        .onChange(() => {
          if (this.driftManager.isEnabled(key)) {
            this.driftManager.resetFrom(key, this.state[key]);
          }
          this.handleValueChange();
        });
    } else if (spec.kind === 'patternType') {
      controller = folder
        .add(this.state, key, { ...PATTERN_OPTIONS })
        .name(label)
        .onChange(() => {
          if (this.driftManager.isEnabled(key)) {
            this.driftManager.resetFrom(key, this.state[key]);
          }
          this.handleValueChange();
        });
    } else if (spec.kind === 'spacingMode') {
      controller = folder
        .add(this.state, key, { ...SPACING_OPTIONS })
        .name(label)
        .onChange(() => {
          if (this.driftManager.isEnabled(key)) {
            this.driftManager.resetFrom(key, this.state[key]);
          }
          this.handleValueChange();
        });
    } else if (spec.kind === 'symmetry') {
      controller = folder
        .add(this.state, key, { ...SYMMETRY_OPTIONS })
        .name(label)
        .onChange(() => {
          if (this.driftManager.isEnabled(key)) {
            this.driftManager.resetFrom(key, this.state[key]);
          }
          this.handleValueChange();
        });
    } else if (spec.kind === 'fieldShape') {
      controller = folder
        .add(this.state, key, { ...FIELD_SHAPE_OPTIONS })
        .name(label)
        .onChange(() => {
          if (this.driftManager.isEnabled(key)) {
            this.driftManager.resetFrom(key, this.state[key]);
          }
          this.handleValueChange();
        });
    } else if (spec.kind === 'colorMode') {
      controller = folder
        .add(this.state, key, { ...COLOR_ALONG_OPTIONS })
        .name(label)
        .onChange(() => this.handleValueChange());
    } else if (spec.kind === 'starMotion') {
      controller = folder
        .add(this.state, key, { ...STAR_MOTION_OPTIONS })
        .name(label)
        .onChange(() => {
          if (this.driftManager.isEnabled(key)) {
            this.driftManager.resetFrom(key, this.state[key]);
          }
          this.handleValueChange();
        });
    } else if (spec.kind === 'spiroMotion') {
      controller = folder
        .add(this.state, key, { ...SPIRO_MOTION_OPTIONS })
        .name(label)
        .onChange(() => {
          if (this.driftManager.isEnabled(key)) {
            this.driftManager.resetFrom(key, this.state[key]);
          }
          this.handleValueChange();
        });
    } else if (spec.kind === 'ribbonShape') {
      controller = folder
        .add(this.state, key, { ...RIBBON_SHAPE_OPTIONS })
        .name(label)
        .onChange(() => this.handleValueChange());
    } else if (spec.kind === 'ribbonSpin') {
      controller = folder
        .add(this.state, key, { ...RIBBON_SPIN_OPTIONS })
        .name(label)
        .onChange(() => this.handleValueChange());
    } else if (spec.kind === 'spectrumLayout') {
      controller = folder
        .add(this.state, key, { ...SPECTRUM_LAYOUT_OPTIONS })
        .name(label)
        .onChange(() => this.handleValueChange());
    } else if (spec.kind === 'rdPattern') {
      controller = folder
        .add(this.state, key, { ...RD_PATTERN_OPTIONS })
        .name(label)
        .onChange(() => this.handleValueChange());
    } else if (spec.kind === 'flowMotion') {
      controller = folder
        .add(this.state, key, { ...FLOW_MOTION_OPTIONS })
        .name(label)
        .onChange(() => {
          if (this.driftManager.isEnabled(key)) {
            this.driftManager.resetFrom(key, this.state[key]);
          }
          this.handleValueChange();
        });
    } else if (spec.kind === 'pointShape') {
      controller = folder
        .add(this.state, key, { ...POINT_SHAPE_OPTIONS })
        .name(label)
        .onChange(() => {
          if (this.driftManager.isEnabled(key)) {
            this.driftManager.resetFrom(key, this.state[key]);
          }
          this.handleValueChange();
        });
    } else if (spec.kind === 'stampShape') {
      controller = folder
        .add(this.state, key, { ...STAMP_SHAPE_OPTIONS })
        .name('Stamp shape')
        .onChange(() => {
          if (this.driftManager.isEnabled(key)) {
            this.driftManager.resetFrom(key, this.state[key]);
          }
          this.handleValueChange();
        });
    } else if (spec.rebuild) {
      controller = folder
        .add(this.state, key, spec.min, spec.max, spec.step)
        .name(label)
        .onFinishChange(() => this.handleValueChange(true));
    } else {
      controller = folder
        .add(this.state, key, spec.min, spec.max, spec.step)
        .name(label)
        .onChange(() => {
          if (this.driftManager.isEnabled(key)) {
            this.driftManager.resetFrom(key, this.state[key]);
          }
          this.handleValueChange();
        });
    }

    this.uniformControllers.set(key, controller);
    // What a double-click on a choice puts back (see addOptionStepper).
    controller._defaultValue = spec.value;
    configureNumberController(controller);
    controller.domElement.dataset.help = tipFor(key, label, spec);
    // Presets, reset and undo redraw every row this way.
    const redraw = controller.updateDisplay.bind(controller);
    controller.updateDisplay = () => {
      markIdle(controller, this.state);
      this.folding?.later();
      return redraw();
    };
    markIdle(controller, this.state);

    if (canDrift(spec)) {
      this.attachDriftToggle(controller, key, spec);
      addSliderArrows(controller, (way) => this.creep(controller, way));
    }
    this.stepIfDropdown(folder, controller, label);
  }

  attachDriftToggle(controller, key, spec) {
    const row = controller.domElement;
    row.classList.add('param-row');

    const wrap = document.createElement('label');
    wrap.className = 'drift-toggle';
    wrap.title = 'Drift: let this setting wander slowly on its own (Drift Timing sets how fast)';
    wrap.setAttribute('aria-label', `Drift ${controller._name}`);

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.addEventListener('change', () => {
      const enabled = checkbox.checked;
      wrap.classList.toggle('is-active', enabled);
      this.driftManager.setEnabled(key, spec, enabled, this.state[key]);
      this.syncFolderDriftToggles(spec);
      this.notifyDriftStateChange();
    });

    wrap.append(checkbox);
    const widget = row.querySelector('.widget');
    if (widget) widget.prepend(wrap);
    else row.prepend(wrap);
    this.driftToggles.set(key, checkbox);
  }

  /**
   * The Drift button at the top of the menu (src/rangeDrift.js), its speed, and a line that says what
   * to do. While it is on, every slider has two handles (src/rangeDriftRows.js).
   */
  buildRangeDrift() {
    this.rangeDriftCtrl = this.gui
      .add({ rangeDrift: () => {
        this.setRangeDrift(!this.rangeDrift.on);
        this.history.addNote('Drift', this.rangeDrift.on ? 'Off → On' : 'On → Off');
      } }, 'rangeDrift')
      .name('Drift');
    this.rangeDriftCtrl.domElement.classList.add('range-button');
    this.rangeDriftCtrl.domElement.dataset.help = tipFor('rangeDrift');
    this.rangeDriftCtrl.$button.setAttribute('aria-pressed', 'false');
    this.rangeDriftCtrl.$button.addEventListener('mousedown', (event) => event.preventDefault()); // the keys go on working
    addRowIcon(this.rangeDriftCtrl, 'drift');
    this.rangeSpeedCtrl = this.gui.add(this.state, 'rangeDriftSpeed', 0, 100, 1).name('Drift speed').onChange((speed) => {
      this.rangeDrift.speed = speed;
      this.rangeDrift.save();
    });
    this.rangeSpeedCtrl.domElement.dataset.help = tipFor('rangeDriftSpeed');
    this.rangeNote = document.createElement('p');
    this.rangeNote.className = 'range-note';
    this.rangeNote.hidden = true;
  }

  setRangeDrift(on) {
    const drift = this.rangeDrift;
    if (on === drift.on) return;
    drift.setOn(on);
    this.setControlActive(this.rangeDriftCtrl, on);
    this.rangeDriftCtrl.$button.setAttribute('aria-pressed', String(on));
    this.rangeNote.hidden = !on;
    // A drift square on the same slider goes on from where it is now, and doesn't jump back.
    for (const key of Object.keys(drift.ranges)) {
      this.driftManager.resetFrom(key, this.state[key]);
      this.uniformControllers.get(key)?.updateDisplay();
    }
    this.showRangeRows();
    this.markSpareRows(this.state);
    this.refreshNavigableItems();
  }

  /** The handles under the sliders: there while Drift is on, for every row that is in the menu now. */
  showRangeRows() {
    for (const { remove } of this.rangeRows.values()) remove();
    this.rangeRows.clear();
    this.gui.domElement.classList.toggle('has-ranges', this.rangeDrift.on);
    if (!this.rangeDrift.on) return;
    const specs = getSpecMap(this.state.shader);
    for (const [key, controller] of this.uniformControllers) {
      const spec = specs[key];
      if (!canDrift(spec) || !controller._hasSlider) continue;
      this.rangeRows.set(key, addRangeRow({
        controller,
        key,
        spec,
        name: controller._name,
        drift: this.rangeDrift,
        onMove: () => this.noteRanges(),
        onChange: (name, before) => {
          this.undoStack.push({ ranges: before, label: `${name}, drift` });
          if (this.undoStack.length > 30) this.undoStack.shift();
          const { from, to, on } = this.rangeDrift.ranges[key];
          this.history.addNote(`${name}, drift`, on ? `${from} ↔ ${to}` : 'Off');
          if (!on) this.driftManager.resetFrom(key, this.state[key]);
          this.rangeDrift.save();
        },
      }));
    }
    this.noteRanges();
  }

  setDriftRanges(ranges) {
    this.rangeDrift.setRanges(ranges);
    this.rangeDrift.save();
    for (const { draw } of this.rangeRows.values()) draw();
    this.noteRanges();
  }

  noteRanges() {
    const moving = [...this.rangeRows.keys()].filter((key) => this.rangeDrift.moves(key)).length;
    const text = moving
      ? `${moving} slider${moving === 1 ? ' moves' : 's move'} between ${moving === 1 ? 'its' : 'their'} two handles.`
      : 'Drag the two handles under a slider: it then moves from one to the other and back.';
    if (this.rangeNote.textContent !== text) this.rangeNote.textContent = text;
  }

  /** Every frame: where the sliders with two handles are now, or null. */
  moveRanges(dt) {
    if (!this.rangeDrift.on) return null;
    return this.rangeDrift.update(dt, this.state, getSpecMap(this.state.shader), this.visualizer.calm);
  }

  /** An arrow beside a slider was clicked (src/sliderArrows.js): creep that way, or stop. */
  creep(controller, way) {
    if (this.creeps.way(controller) === way) {
      this.creeps.stop(controller);
      return;
    }
    const key = controller.property;
    const main = !controller._layerSpec;
    // While Drift is on, the two handles are the ends. It stays there, so Drift lets go of this slider.
    const range = main && this.rangeDrift.on ? this.rangeDrift.ranges[key] : null;
    const { _min: min, _max: max } = controller;
    const end = way < 0 ? range?.from ?? min : range?.to ?? max;
    const before = controller.getValue();
    const ranges = range?.on ? this.rangeDrift.ranges : null;
    const drifting = main && this.driftManager.isEnabled(key);
    if (ranges) this.setDriftRanges({ ...ranges, [key]: { ...range, on: false } });
    if (drifting) this.setDriftFor([key], false);
    this.creeps.start(controller, way, Math.max(min, Math.min(max, end)), main || controller._layerSpec.kind === 'count');
    if (!this.creeps.way(controller) && !ranges && !drifting) return; // it was there already
    const label = controller._name;
    this.undoStack.push({ creep: { controller, key, before, ranges, drifting }, label });
    if (this.undoStack.length > 30) this.undoStack.shift();
    this.history.addNote(label, `${way < 0 ? '◀' : '▶'} ${Math.round(end)}`);
  }

  undoCreep({ controller, key, before, ranges, drifting }) {
    this.creeps.stop(controller);
    this.undoing = true;
    try {
      controller.setValue(before);
    } finally {
      this.undoing = false;
    }
    if (ranges) this.setDriftRanges(ranges);
    if (drifting) this.setDriftFor([key], true);
    this.undoGestureKeys.clear();
  }

  /** Every frame: the main visual's sliders that creep, or null. A layer's own ones are put in place here. */
  /** Does Auto, a drift square, Drift or an arrow move this slider right now? */
  movesByItself(key) {
    const row = this.uniformControllers.get(key);
    return this.driftManager.isEnabled(key) || this.rangeDrift.moves(key) || Boolean(row && this.creeps.way(row));
  }

  moveCreeps(dt, newLook) {
    if (!this.creeps.size) return null;
    if (newLook) {
      this.creeps.stopAll();
      return null;
    }
    let values = null;
    const redraw = this.guiRefreshDue('creep');
    this.creeps.update(dt, this.rangeDrift.speed, this.visualizer.calm, (controller, value, done) => {
      if (controller._layerSpec) controller.object[controller.property] = value; // pushOverlay takes it along
      else (values ??= {})[controller.property] = value;
      if (done) queueMicrotask(() => controller.updateDisplay()); // after the value is in place
      else if (redraw) controller.updateDisplay();
      if (done && controller._layerSpec) saveOverlayPrefs(this.state);
    });
    return values;
  }

  setFolderDrift(specs, enabled) {
    const entries = Object.entries(specs).filter(([, spec]) => inDriftAll(spec));
    this.driftManager.setEnabledMany(entries, enabled, this.getValues());
    this.notifyDriftStateChange();
  }

  getDriftableEntries() {
    const specs = {
      ...BACKGROUND_UNIFORMS,
      ...this.globalSpecs,
      ...(SHADERS[this.state.shader]?.uniforms ?? {}),
    };
    return Object.entries(specs).filter(([, spec]) => inDriftAll(spec));
  }

  isDriftAllEnabled() {
    const entries = this.getDriftableEntries();
    if (!entries.length) return false;
    return entries.every(([key]) => this.driftManager.isEnabled(key));
  }

  toggleDriftAll() {
    const next = !this.isDriftAllEnabled();
    this.setDriftAll(next);
    this.history.addNote('Auto', next ? 'Off → On' : 'On → Off');
    return next;
  }

  setPerformanceDrift(enabled, onlyKeys = null) {
    const specs = getSpecMap(this.state.shader);
    const keys = onlyKeys ?? ['uSpeed', 'uBloom', 'uBrightness', 'uHueShift', 'uColorSpeed', 'uColorSpread', 'uTwist', 'uPulse', 'uWarp', 'uSwirl', 'uTwistAmount', 'uMix', 'uFieldScale'];
    const changed = [];
    for (const key of keys) {
      const spec = specs[key];
      if (!spec || !canDrift(spec)) continue;
      const was = this.driftManager.isEnabled(key);
      if (enabled && !was) {
        this.driftManager.setEnabled(key, spec, true, this.state[key] ?? spec.value);
        changed.push(key);
      }
      if (!enabled && was) {
        this.driftManager.setEnabled(key, spec, false, this.state[key] ?? spec.value);
      }
      const toggle = this.driftToggles.get(key);
      if (toggle) {
        toggle.checked = this.driftManager.isEnabled(key);
        toggle.parentElement?.classList.toggle('is-active', toggle.checked);
      }
    }
    return changed;
  }

  setControlActive(ctrl, active) {
    ctrl?.domElement?.classList.toggle('is-active', active);
  }

  setDriftAll(enabled) {
    const entries = this.getDriftableEntries();
    this.driftManager.setEnabledMany(entries, enabled, this.getValues());

    for (const [key] of entries) {
      const toggle = this.driftToggles.get(key);
      if (!toggle) continue;
      toggle.checked = enabled;
      toggle.parentElement?.classList.toggle('is-active', enabled);
    }

    for (const { ctrl, specs, stateKey, state } of this.folderDriftActions) {
      const keys = Object.keys(specs).filter((key) => inDriftAll(specs[key]));
      const allOn = enabled && keys.length > 0;
      const anyOn = enabled && keys.length > 0;
      state[stateKey] = allOn;
      ctrl.updateDisplay();
      ctrl.domElement.classList.toggle('partial-drift', anyOn && !allOn);
    }

    this.notifyDriftStateChange();
  }

  notifyDriftStateChange() {
    this.onDriftStateChange?.();
  }

  syncFolderDriftToggles(specs) {
    for (const { ctrl, specs: folderSpecs, stateKey, state } of this.folderDriftActions) {
      if (folderSpecs !== specs) continue;
      const keys = Object.keys(specs).filter((key) => inDriftAll(specs[key]));
      const allOn = keys.length > 0 && keys.every((key) => this.driftManager.isEnabled(key));
      const anyOn = keys.some((key) => this.driftManager.isEnabled(key));
      state[stateKey] = allOn;
      ctrl.updateDisplay();
      ctrl.domElement.classList.toggle('partial-drift', anyOn && !allOn);
    }
    this.notifyDriftStateChange();
  }

  addModeColorControls(specs) {
    if (!this.colorFolder) return;
    const entries = Object.entries(specs).filter(([key]) => isColorKey(key));
    const ordered = [
      ...entries.filter(([, spec]) => spec.kind === 'palette'),
      ...entries.filter(([, spec]) => spec.kind !== 'palette'),
    ];
    const parent = this.colorFolder.domElement.querySelector('.children') ?? this.colorFolder.domElement;
    const anchor = parent.firstElementChild;
    for (const [key, spec] of ordered) {
      this.addUniformRow(this.colorFolder, key, spec);
      const ctrl = this.uniformControllers.get(key);
      if (!ctrl) continue;
      this.modeColorControllers.push(ctrl);
      if (anchor) parent.insertBefore(ctrl.domElement, anchor);
    }
    this.modeColorControllers.push(...this.addColorRows());
    this.ensureInvertRow();
  }

  ensureInvertRow() {
    const parent = this.colorFolder?.domElement?.querySelector(':scope > .children');
    if (!parent) return;
    if (this.state.uInvert === undefined) this.state.uInvert = 0;

    let row = parent.querySelector(':scope > .invert-row');
    if (!row) {
      row = document.createElement('div');
      row.className = 'controller boolean invert-row';
      const name = document.createElement('div');
      name.className = 'name';
      name.textContent = 'Invert';
      const widget = document.createElement('div');
      widget.className = 'widget';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.setAttribute('aria-label', 'Invert');
      input.addEventListener('change', () => {
        this.state.uInvert = input.checked ? 1 : 0;
        this.history.addNote('Invert', input.checked ? 'Off → On' : 'On → Off');
        this.handleValueChange();
      });
      widget.append(input);
      row.append(name, widget);
      this.invertInput = input;
      row.dataset.help = tipFor('uInvert');
    }

    // After the everyday colors: the palette comes first, with its three own colors right under it.
    const saturation = this.uniformControllers.get('uSaturation')?.domElement;
    if (saturation) saturation.after(row);
    else parent.append(row);
    const palette = this.uniformControllers.get('uPalette')?.domElement;
    if (palette?.parentElement === parent) {
      const stops = [...parent.querySelectorAll(':scope > .controller')].filter((el) => /^Stop \d/.test(el.querySelector('.name')?.textContent));
      parent.prepend(palette, ...stops);
    }
    if (this.invertInput) this.invertInput.checked = Number(this.state.uInvert) > 0.5;
  }

  rebuildShaderFolder(shaderId) {
    const savedDrift = new Map();
    if (this.shaderFolder) {
      for (const key of [...this.uniformControllers.keys()]) {
        // Only the old visual's own settings go; Global, Post Effects and Camera rows stay.
        if (!GLOBAL_UNIFORMS[key] && !POST_UNIFORMS[key] && !CAMERA_UNIFORMS[key] && !MOUSE_UNIFORMS[key] && !LIFE_UNIFORMS[key] && !DEEP_UNIFORMS[key]) {
          if (this.driftManager.isEnabled(key)) savedDrift.set(key, true);
          this.uniformControllers.delete(key);
          this.driftToggles.delete(key);
          this.driftManager.unregister(key);
        }
      }
      this.shaderFolder.destroy();
      this.folderDriftActions = this.folderDriftActions.filter(
        (entry) => entry.specs === this.globalSpecs || entry.specs === this.colorSpecs,
      );
    }
    for (const ctrl of this.modeColorControllers ?? []) {
      this.uniformControllers.delete(ctrl.property);
      this.driftToggles.delete(ctrl.property);
      this.driftManager.unregister(ctrl.property);
      ctrl.destroy();
    }
    this.modeColorControllers = [];

    const shader = SHADERS[shaderId];
    const shaderFolderWasOpen = this.shaderFolder ? !this.shaderFolder._closed : true;
    mergeShaderDefaults(this.state, shaderId);
    this.shaderFolder = (this.overlayFolder ?? this.gui).addFolder(`${shader.label} settings`);
    // The active visual comes first in the mixer: before the layers' folders, right under the faders.
    this.mixerFaders?.el.after(this.shaderFolder.domElement);
    this.mixerFaders?.update();
    this.addUniformControls(this.shaderFolder, shader.uniforms, 'visual');
    this.addSpareRowsButton(shader.uniforms);
    this.addModeColorControls(shader.uniforms);

    for (const [key] of savedDrift) {
      const spec = shader.uniforms[key];
      if (!canDrift(spec)) continue;
      this.driftManager.setEnabled(key, spec, true, this.state[key]);
      const toggle = this.driftToggles.get(key);
      if (toggle) {
        toggle.checked = true;
        toggle.parentElement?.classList.toggle('is-active', true);
      }
    }

    this.placeMenuOrder();
    // Keep the visual's own section as open or closed as it was before the switch.
    if (shaderFolderWasOpen) this.shaderFolder?.open();
    else this.shaderFolder?.close();
    this.attachPresetOverride(this.shaderFolder, 'Mode');
    this.patchNumberControllers();
    this.stepRemainingDropdowns();
    this.paintFolderHeaders();
    this.folding?.arrange();
    this.markSimpleRows();
    const focusKey = this.navigableItems[this.gamepadFocusIndex]?.key;
    this.refreshGamepadMenuAfterRebuild(focusKey);
    this.refreshMidiTargets();
    this.notifyDriftStateChange();
    this.showRangeRows();
  }

  labelFor(key, spec) {
    if (spec?.label) return spec.label;
    const names = {
      uSegments: 'Mirrors',
      uCenterShape: 'Center Shape',
      uCenterSize: 'Center Size',
      uCenterStrength: 'Center Strength',
      uShapeCount: 'Shape Count',
      uShape2: 'Shape 2',
      uShape3: 'Shape 3',
      uShape4: 'Shape 4',
      uShapeMorph: 'Shape Morph',
      uHueShift: 'Hue Shift',
      uColorSpeed: 'Color Speed',
      uColorSpread: 'Color Spread',
      uUp: 'Offset X',
      uDown: 'Offset Y',
      uPanX: 'Pan left / right',
      uPanY: 'Pan up / down',
      uScaleY: 'Scale Y',
      uScaleZ: 'Scale Z',
      uWidth: 'Square Width',
      uHeight: 'Square Height',
      uStampShape: 'Stamp shape',
      uPolygonSides: 'Polygon sides',
      uRotate: 'Rotate',
      uMyTime: 'Time Scale',
      uLineWidth: 'Line Width',
      uIterations: 'Number of shapes',
      uWidthRand: 'Random widths',
      uHeightRand: 'Random heights',
      // Plain names for first-time users (the keys stay the same, so presets are unaffected).
      uParticleCount: 'Number of dots',
      uFieldScale: 'Flow size',
      uNoiseScale: 'Flow detail',
      uDepthPulse: 'Depth Pulse',
      uTintRed: 'Tint Red',
      uTintGreen: 'Tint Green',
      uTintBlue: 'Tint Blue',
      uLogoCollider: 'Logo Collider',
      uLogoColliderBounce: 'Logo Bounce',
      uLogoColliderRadius: 'Logo Radius',
      uBgRed: 'Background Red',
      uBgGreen: 'Background Green',
      uBgBlue: 'Background Blue',
      uRed: 'Square Red',
      uGreen: 'Square Green',
      uBlue: 'Square Blue',
      uZoom: 'Zoom',
      uChevrons: 'Wall Ribs',
      uRingSize: 'Tunnel Stretch',
      uRingWidth: 'Wall Detail',
      uTunnelDepth: 'Travel Speed',
      uSwirl: 'Twist',
      uHorizonGlow: 'Vanishing Light',
      uChevronGlow: 'Rib Glow',
      uTrailShape: 'Trail Shape',
      uColorSpeed: 'Color Speed',
    };
    if (names[key]) return names[key];
    return key.replace(/^u/, '').replace(/([A-Z])/g, ' $1').trim();
  }

  applyLiteIfEnabled() {
    if (!this.state.liteMode) return;
    const clamped = applyLiteLimits(this.state.shader, this.valuesForLiteClamp());
    Object.assign(this.state, clamped);
    this.visualizer.setResolutionScale(clamped.resolutionScale);
    this.gui.controllersRecursive().forEach((c) => c.updateDisplay());
    this.syncValuesToVisualizer();
  }

  getValues() {
    const values = {
      motionTrails: this.state.motionTrails,
      trailsNeverDecay: this.state.trailsNeverDecay,
    };
    for (const key of Object.keys(this.state)) {
      if (key.startsWith('u')) values[key] = this.state[key];
    }
    return values;
  }

  syncGuiValues(values) {
    if (!values) return;
    const allowed = this.withoutLockedPresetValues(values);
    for (const [key, value] of Object.entries(allowed)) {
      if (key.startsWith('u') || this.looseDriftApply?.has(key)) this.state[key] = value;
    }
    for (const [key, apply] of this.looseDriftApply ?? []) {
      if (Object.prototype.hasOwnProperty.call(allowed, key)) apply(this.state[key]);
    }
    this.gui.controllersRecursive().forEach((c) => c.updateDisplay());
  }

  /** A new look is here: whatever drifts goes on from its values, not back to where it was. */
  driftFromHere() {
    for (const key of this.driftManager.channels.keys()) {
      if (this.state[key] !== undefined) this.driftManager.resetFrom(key, this.state[key]);
    }
  }

  applyDrift(driftValues) {
    if (!driftValues) return;
    const specs = getSpecMap(this.state.shader);
    for (const [key, value] of Object.entries(driftValues)) {
      const spec = specs[key];
      if (!spec) continue;
      this.state[key] = roundUiValue(Math.max(spec.min, Math.min(spec.max, value)), spec);
    }
    if (this.guiRefreshDue('drift')) {
      for (const key of Object.keys(driftValues)) this.uniformControllers.get(key)?.updateDisplay();
    }
    if (this.choiceChanges(driftValues).length) this.visualizer.dissolve(0.6);
    this.visualizer.applyValues(this.getValues());
  }

  handleValueChange(rebuild = false, syncSmooth = false) {
    const values = this.getValues();
    const atOnce = this.startSmoothChanges(values);
    this.visualizer.applyValues(values, { syncSmooth });
    for (const key of atOnce ?? []) this.visualizer.jumpTo(key);
    this.pushOverlay();
    for (const controller of this.uniformControllers.values()) markIdle(controller, this.state);
    this.folding.later();
    for (const row of this.colorFolder?.controllers ?? []) row.repaint?.();
    this.onChange?.({ shader: this.state.shader, values, rebuild });
  }

  /** Turn Calm on or off for the picture (does not save; the menu switch saves). */
  setCalm(on) {
    this.state.calm = Boolean(on);
    this.calmCtrl?.updateDisplay();
    this.visualizer.calm = this.state.calm;
    this.syncValuesToVisualizer();
  }

  syncValuesToVisualizer() {
    this.visualizer.applyValues(this.getValues());
  }

  applyDisplaySettings(display) {
    if (!display || this.isPresetFolderLocked('Display')) return;
    if (display.motionTrails !== undefined) {
      this.state.motionTrails = Math.max(0, Math.min(100, Math.round(display.motionTrails)));
    } else if (
      !this.state.liteMode &&
      TRAIL_SHADERS.has(this.state.shader) &&
      this.state.motionTrails === 0
    ) {
      this.state.motionTrails = 100;
    }
    if (display.resolutionScale !== undefined) {
      this.state.resolutionScale = Math.max(25, Math.min(100, Math.round(display.resolutionScale)));
      this.visualizer.setResolutionScale(this.state.resolutionScale);
    }
    this.updateTrailsNeverDecayCtrl();
    this.gui.controllersRecursive().forEach((c) => c.updateDisplay());
    this.syncValuesToVisualizer();
  }

  applyExternalState({ shader, values, presetName, display }) {
    if (shader && shader !== this.state.shader) {
      this.state.shader = shader;
      this.driftManager.setShader(shader);
      mergeShaderDefaults(this.state, shader);
      this.visualizer.setShader(shader, this.getValues());
      this.syncValuesToVisualizer();
      this.rebuildShaderFolder(shader);
      this.refreshPresetDropdown();
      this.gui.controllersRecursive().forEach((c) => c.updateDisplay());
    }

    if (presetName) {
      this.state.preset = presetName;
      this.presetController?.updateDisplay();
    }

    if (values) {
      Object.assign(this.state, this.withoutLockedPresetValues(values));
      this.gui.controllersRecursive().forEach((c) => c.updateDisplay());
      this.ensureInvertRow();
    }
    this.fitComplexityControl(this.state.shader);

    if (display) {
      this.applyDisplaySettings(display);
    } else if (
      !this.state.liteMode &&
      TRAIL_SHADERS.has(this.state.shader) &&
      this.state.motionTrails === 0
    ) {
      this.state.motionTrails = 100;
      this.motionTrailsCtrl?.updateDisplay();
      this.syncValuesToVisualizer();
    } else {
      this.syncValuesToVisualizer();
    }
    this.applyLiteIfEnabled();
    if (this.musicMode?.enabled) {
      this.musicMode.currentShader = this.state.shader;
      this.musicMode.captureBaseline(this.getValues());
    }
  }

  applyMusicRoute(name) {
    if (!this.musicMode) return;
    this.musicMode.applyRoute(name);
    for (let i = 0; i < 10; i++) {
      this.state[`musicCh${i}`] = this.musicMode.channels[i] || 'off';
    }
    this.rebuildAudioLinks();
    this.gui.controllersRecursive().forEach((controller) => controller.updateDisplay());
  }

  stepIfDropdown(folder, controller, label) {
    if (Array.isArray(controller?._values) && controller._values.length > 1) {
      this.addOptionStepper(folder, controller, label);
    }
  }

  stepRemainingDropdowns() {
    const pending = [];
    this.gui.controllersRecursive().forEach((controller) => {
      if (controller.domElement?.dataset?.stepped) return;
      if (!Array.isArray(controller._values) || controller._values.length < 2) return;
      pending.push(controller);
    });
    for (const controller of pending) {
      controller.domElement.dataset.stepped = '1';
      if (controller.parent) this.addOptionStepper(controller.parent, controller, controller._name || 'option');
    }
  }

  /** Inline ◀ [dropdown] ▶ on one row so options can be stepped without opening the list. */
  addOptionStepper(folder, controller, label) {
    const el = controller?.domElement;
    if (!el) return;
    el.dataset.stepped = '1';
    if (el.dataset.inlineStepper) return;
    // Rows that already rearranged their own widget (e.g. MIDI map rows) keep their layout.
    if (controller.$select?.parentElement !== controller.$widget) return;
    el.dataset.inlineStepper = '1';
    el.classList.add('has-option-stepper');
    const field = document.createElement('div');
    field.className = 'option-field';
    field.append(controller.$select, controller.$display);
    // Click the value: next choice. Double-click: back to the default (on settings that have
    // one). The list itself still opens from the ↕ at the right end, where the select sits.
    const hasDefault = controller._defaultValue !== undefined;
    field.title = hasDefault
      ? 'Click: next choice · Double-click: back to default · ↕: pick from the list'
      : 'Click: next choice · ↕: pick from the list';
    field.addEventListener('click', (event) => {
      if (event.target === controller.$select) return;
      event.stopPropagation();
      if (!hasDefault) {
        this.stepOption(controller, 1);
        return;
      }
      // Wait a moment before stepping: a second click in that time makes it a double-click,
      // which resets instead. Clicking at a steady pace still steps once per click.
      if (controller._pendingStep) {
        window.clearTimeout(controller._pendingStep);
        controller._pendingStep = 0;
        this.resetOption(controller);
        return;
      }
      controller._pendingStep = window.setTimeout(() => {
        controller._pendingStep = 0;
        // The row may be gone by now (another visual was picked in the meantime).
        if (controller.domElement.isConnected) this.stepOption(controller, 1);
      }, DOUBLE_CLICK_MS);
    });
    const makeBtn = (text, delta, title) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'option-step';
      btn.textContent = text;
      btn.title = title;
      btn.setAttribute('aria-label', title);
      btn.addEventListener('click', (event) => {
        event.stopPropagation();
        this.stepOption(controller, delta);
      });
      return btn;
    };
    controller.$widget.replaceChildren(
      makeBtn('◀', -1, `Previous ${label}`),
      field,
      makeBtn('▶', 1, `Next ${label}`),
    );
    // lil-gui stops keydown at each controller, so keys pressed while the dropdown or its
    // arrows have focus never reach the window handler: step here instead.
    controller.$widget.addEventListener('keydown', (event) => {
      if (event.code !== 'ArrowLeft' && event.code !== 'ArrowRight') return;
      event.preventDefault();
      this.stepOption(controller, event.code === 'ArrowRight' ? 1 : -1);
    });
    el.addEventListener('pointerenter', () => {
      this.hoveredOptionController = controller;
    });
    el.addEventListener('pointerleave', () => {
      if (this.hoveredOptionController === controller) this.hoveredOptionController = null;
    });
  }

  /** Put a choice back to its default value, with a short flash on the row so the jump is seen. */
  resetOption(controller) {
    if (!controller || controller._disabled) return false;
    const value = controller._defaultValue;
    if (value === undefined) return false;
    if (String(controller.getValue()) !== String(value)) {
      controller.setValue(value);
      controller._callOnFinishChange?.();
    }
    const el = controller.domElement;
    el.classList.remove('just-reset');
    void el.offsetWidth;
    el.classList.add('just-reset');
    window.setTimeout(() => el.classList.remove('just-reset'), 600);
    this.clickEffects.cancel(el); // the reset has its own flash
    return true;
  }

  stepOption(controller, delta) {
    if (!controller || controller._disabled) return false;
    const values = controller._values;
    if (!Array.isArray(values) || values.length < 2) return false;
    const current = controller.getValue();
    let index = values.findIndex((value) => String(value) === String(current));
    if (index < 0) index = 0;
    controller.setValue(values[(index + delta + values.length) % values.length]);
    controller._callOnFinishChange?.();
    return true;
  }

  /**
   * Left/Right arrow keys step the dropdown that has keyboard focus, or the one under the pointer.
   * Returns false when no visible stepped dropdown is targeted, so the caller keeps its own arrow action.
   */
  stepActiveOption(delta) {
    const focused = document.activeElement;
    if (focused instanceof HTMLInputElement || focused instanceof HTMLTextAreaElement) return false;
    let controller = null;
    if (focused instanceof HTMLSelectElement) {
      controller = this.gui.controllersRecursive().find((c) => c.$select === focused) ?? null;
    }
    if (!controller) controller = this.hoveredOptionController;
    const el = controller?.domElement;
    if (!el?.dataset.inlineStepper || !el.isConnected || el.offsetParent === null) return false;
    return this.stepOption(controller, delta);
  }

  /** Show MIDI on or off on its menu button. */
  setMidiActive(active) {
    this.midiActive = Boolean(active);
    this.setControlActive(this.midiCtrl, this.midiActive);
    this.midiCtrl?.name(this.midiActive ? 'MIDI · on' : 'MIDI · off');
  }

  /**
   * Called for every MIDI message. Shows it in "Last heard" and, while a row is learning,
   * assigns it to that row. Returns true when the message was used for learning, so the
   * caller skips its normal action.
   */
  noteIncomingMidi({ cc, note } = {}) {
    const kind = cc != null ? 'cc' : note != null ? 'note' : null;
    if (!kind) return false;
    const number = Number(kind === 'cc' ? cc : note);
    if (kind === 'cc') this.lastHeardCc = number;
    else this.lastHeardNote = number;
    const learn = this.midiLearn;
    const learned = Boolean(learn && learn.kind === kind);
    if (learned) this.assignMidiLearn(learn, number);
    this.state.midiHeard = this.describeMidi(kind, number);
    this.midiHeardCtrl?.updateDisplay();
    return learned;
  }

  /** "CC 21 → Zoom", "Note 36 → Invert", or what an unmapped one does. */
  describeMidi(kind, number) {
    if (kind === 'cc') {
      const row = this.midiMap?.cc.find((entry) => entry.cc != null && Number(entry.cc) === number);
      return `CC ${number} → ${row?.target ? this.midiTargetLabel(row.target) : 'not mapped'}`;
    }
    return `Note ${number} → ${midiChoiceLabel(MIDI_NOTE_ACTIONS, midiNoteAction(this.midiMap, number))}`;
  }

  /** Every setting on screen a knob can move: { 'Zoom': 'uZoom', ... }, in alphabetical order. */
  midiTargets() {
    const found = new Map([[MIDI_LAYER_LABEL, MIDI_LAYER_TARGET]]);
    for (const [key, controller] of this.uniformControllers) {
      // The number of dots rebuilds the whole picture, which is too slow to do while turning a knob.
      if (this.getSpecForKey(key)?.rebuild) continue;
      const name = controller._name;
      found.set(found.has(name) ? `${name} (${key.replace(/^u/, '')})` : name, key);
    }
    return Object.fromEntries([...found].sort(([a], [b]) => a.localeCompare(b)));
  }

  midiTargetLabel(key) {
    const targets = this.midiTargets();
    if (Object.values(targets).includes(key)) return midiChoiceLabel(targets, key);
    const spec = Object.values(SHADERS).map((shader) => shader.uniforms?.[key]).find(Boolean);
    return `${this.labelFor(key, spec)} (other visual)`;
  }

  /** The choices of one knob row. A setting that only another visual has stays on its row. */
  midiRowTargets(target, targets = this.midiTargets()) {
    const choices = { Nothing: '', ...targets };
    if (target && !Object.values(targets).includes(target)) choices[this.midiTargetLabel(target)] = target;
    return choices;
  }

  /** Another visual has other sliders, so the knob rows get a new list. */
  refreshMidiTargets() {
    if (!this.midiRows?.length) return;
    const targets = this.midiTargets();
    for (const row of this.midiRows) {
      if (row.kind === 'cc') row.controller.options(this.midiRowTargets(this.midiMap.cc[row.index].target, targets));
    }
  }

  /** Move a setting to where the knob stands: 0 is its lowest value or first choice, 1 the last. */
  setFromMidi(key, amount, { stay = false } = {}) {
    const controller = this.uniformControllers.get(key);
    const spec = this.getSpecForKey(key);
    if (!controller || !spec || spec.rebuild) {
      this.showMidiChange(this.midiTargetLabel(key));
      return;
    }
    const choices = controller._values;
    const min = spec.min ?? 0;
    const next = Array.isArray(choices)
      ? choices[Math.min(choices.length - 1, Math.floor(amount * choices.length))]
      : Math.round(min + amount * ((spec.max ?? 100) - min));
    if (next !== this.state[key]) controller.setValue(next);
    const shown = Array.isArray(choices) ? controller._names[choices.indexOf(next)] : next;
    this.showMidiChange(`${controller._name}: ${shown}`, controller.domElement, stay ? null : controller.parent);
  }

  /** Show what a knob just did: in the fps line, and lit up on its row in the menu. Both go after a moment. */
  showMidiChange(note, row = null, folder = null) {
    this.midiNote = note;
    this.showFpsLine();
    if (row !== this.midiRow) {
      this.midiRow?.classList.remove('midi-moved');
      this.midiRow = row;
      if (row && folder) this.goToMidiRow(row, folder);
    }
    row?.classList.add('midi-moved');
    clearTimeout(this.midiNoteTimer);
    this.midiNoteTimer = setTimeout(() => {
      this.midiNote = '';
      this.midiRow?.classList.remove('midi-moved');
      this.midiRow = null;
      this.showFpsLine();
    }, 3000);
  }

  /**
   * Open the sections around a row and scroll to it. A closed or hidden menu stays that way, and so
   * does the place in the menu while someone is mapping knobs in MIDI controller setup.
   */
  goToMidiRow(row, folder) {
    if (this.visible === false || this.gui._closed) return;
    if (this.showsSimple) {
      if (row.classList.contains('simple-row')) row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      return;
    }
    if (this.midiMapFolder.$title.getClientRects().length && !this.midiMapFolder._closed) return;
    this.openMidiSection(folder, row);
  }

  /** Go to a section, also when the menu is folded up (a Launchkey pad asked for it), but not when it is hidden. */
  openMidiSection(folder, row = null) {
    if (this.visible === false) return;
    this.setMenuMode('pro', { remember: false }); // Simple has no sections
    if (this.gui._closed) this.gui.open();
    const around = [];
    for (let each = folder; each && each !== this.gui; each = each.parent) around.push(each);
    // Sections the last knob opened close again, so the menu does not fill up.
    for (const opened of this.midiOpened ?? []) if (!around.includes(opened)) opened.close();
    this.midiOpened = [
      ...(this.midiOpened ?? []).filter((each) => around.includes(each)),
      ...around.filter((each) => each._closed),
    ];
    around.forEach((each) => each.open());
    if (row?.classList.contains('is-spare')) this.setSpareRows(true, { remember: false });
    this.folding.reveal(row, folder.domElement);
    if (row) row.scrollIntoView({ block: 'center', behavior: 'smooth' });
    else folder.$title.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  buildMidiMapFolder(menu) {
    this.midiMap = loadMidiMap();
    this.midiMap.launchkey ??= true;
    this.midiMap.minilogue ??= true;
    this.midiRows = [];
    this.midiLearn = null;
    const folder = menu.addFolder('MIDI controller setup');
    folder.close();
    this.midiMapFolder = folder;
    folder.domElement.classList.add('midi-map');
    folder.domElement.dataset.help =
      'Each row is one knob or pad on your controller. The left side is the knob or pad, the list is what it does. To move a row to another knob or pad, press Learn and then touch that knob or pad.';

    this.state.midiHeard = 'Nothing yet';
    this.midiHeardCtrl = folder.add(this.state, 'midiHeard').name('Last heard');
    this.midiHeardCtrl.disable();
    this.midiHeardCtrl.domElement.classList.add('midi-readout');
    this.midiHeardCtrl.domElement.dataset.help = 'The last knob (CC) or pad (note) your controller sent, and what it does now.';

    this.midiLayoutCtrls = [
      ['launchkey', 'Launchkey layout', 'Ready-made layout for a Launchkey Mini MK3: pads open menu sections, knobs move the sliders of the open section, keys play effects. The whole list is in Keys & buttons (/). Off: the two lists below decide what everything does.'],
      ['minilogue', 'Minilogue xd layout', 'Ready-made layout for a Korg minilogue xd: its knobs and switches move the look, the joystick and keys play the picture. The whole list is in Keys & buttons (/). A knob you put in the list below yourself does that instead. Off: the two lists decide what everything does.'],
    ].map(([key, name, help]) => {
      const layout = folder.add(this.midiMap, key).name(name).onChange(() => {
        saveMidiMap(this.midiMap);
        document.dispatchEvent(new CustomEvent('lobby-midi-layout'));
      });
      layout.domElement.dataset.help = help;
      return layout;
    });

    this.midiKnobFolder = folder.addFolder('Knobs & faders');
    this.midiKnobFolder.domElement.dataset.help = 'Knobs and faders send CC numbers. Pick which setting each one moves.';
    this.midiPadFolder = folder.addFolder('Pads & keys');
    this.midiPadFolder.domElement.dataset.help = 'Pads and keys send note numbers. Pick what each one does. The last line is for every pad and key that is not listed.';
    this.buildMidiRows();
    for (const [folder, kind, name, help] of [
      [this.midiKnobFolder, 'cc', '+ Add a knob', 'Adds a row and waits for you to turn the knob you want on it. Then pick what it moves.'],
      [this.midiPadFolder, 'note', '+ Add a pad or key', 'Adds a row and waits for you to hit the pad or key you want on it. Then pick what it does.'],
    ]) {
      const add = folder.add({ add: () => this.addMidiMapping(kind) }, 'add').name(name);
      add.domElement.classList.add('drift-all-wide');
      add.domElement.dataset.help = help;
    }

    const reset = folder.add({ reset: () => this.resetMidiMap() }, 'reset').name('Reset to defaults');
    reset.domElement.classList.add('drift-all-wide');
    reset.domElement.dataset.help = 'Back to the built-in layouts for a Launchkey Mini, a minilogue xd and a DDJ-FLX4.';
  }

  resetMidiMap() {
    this.midiMap = defaultMidiMap();
    saveMidiMap(this.midiMap);
    for (const layout of this.midiLayoutCtrls) {
      layout.object = this.midiMap;
      layout.updateDisplay();
    }
    document.dispatchEvent(new CustomEvent('lobby-midi-layout'));
    this.buildMidiRows();
    showGamepadToast('MIDI mapping reset');
  }

  addMidiMapping(kind) {
    if (kind === 'cc') this.midiMap.cc.push({ cc: null, target: '' });
    else this.midiMap.notes.push({ note: null, action: 'next' });
    saveMidiMap(this.midiMap);
    this.buildMidiRows();
    this.toggleMidiLearn(this.midiRows.findLast((row) => row.kind === kind));
  }

  removeMidiMapping({ kind, index }) {
    (kind === 'cc' ? this.midiMap.cc : this.midiMap.notes).splice(index, 1);
    saveMidiMap(this.midiMap);
    this.buildMidiRows();
  }

  buildMidiRows() {
    this.midiLearn = null;
    for (const row of this.midiRows ?? []) row.controller.destroy();
    this.midiOtherPadsCtrl?.destroy();
    this.midiRows = [];
    const targets = this.midiTargets();
    this.midiMap.cc.forEach((entry, index) => this.addMidiRow(this.midiKnobFolder, 'cc', index, this.midiRowTargets(entry.target, targets)));
    this.midiMap.notes.forEach((_entry, index) => this.addMidiRow(this.midiPadFolder, 'note', index, MIDI_NOTE_ACTIONS));
    this.midiMap.other ??= 'next';
    this.midiOtherPadsCtrl = this.midiPadFolder
      .add(this.midiMap, 'other', MIDI_OTHER_ACTIONS)
      .name('Any other pad')
      .onChange(() => saveMidiMap(this.midiMap));
    this.midiOtherPadsCtrl.domElement.dataset.help = 'What every pad and key without a row of its own does.';
    this.stepIfDropdown(this.midiPadFolder, this.midiOtherPadsCtrl, 'action for other pads');
    // The Add button was made once and stays; new rows go above it.
    for (const folder of [this.midiKnobFolder, this.midiPadFolder]) {
      const add = folder.$children.querySelector(':scope > .controller.function');
      if (add) folder.$children.append(add);
    }
  }

  /** One mapping row: [CC 21] [What it does ▾] [Learn]. */
  addMidiRow(folder, kind, index, choices) {
    const list = kind === 'cc' ? this.midiMap.cc : this.midiMap.notes;
    const field = kind === 'cc' ? 'target' : 'action';
    const holder = { value: list[index][field] ?? '' };
    const controller = folder.add(holder, 'value', choices).onChange((value) => {
      list[index][field] = value;
      saveMidiMap(this.midiMap);
    });
    const learn = document.createElement('button');
    learn.type = 'button';
    learn.className = 'midi-learn';
    const row = { kind, index, controller, learn };
    learn.addEventListener('click', (event) => {
      event.stopPropagation();
      this.toggleMidiLearn(row);
    });
    const dropdown = document.createElement('div');
    dropdown.className = 'midi-field';
    dropdown.append(controller.$select, controller.$display);
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'midi-remove';
    remove.textContent = '×';
    remove.title = 'Remove this row';
    remove.setAttribute('aria-label', 'Remove this row');
    remove.addEventListener('click', (event) => {
      event.stopPropagation();
      this.removeMidiMapping(row);
    });
    controller.$widget.replaceChildren(dropdown, learn, remove);
    controller.domElement.classList.add('midi-row');
    // The row has its own Learn button, so it skips the ◀ ▶ steppers other dropdowns get.
    controller.domElement.dataset.stepped = '1';
    controller.domElement.dataset.help =
      kind === 'cc'
        ? 'Pick what this knob or fader moves. Learn, then turn a knob, to put a different knob on this row.'
        : 'Pick what this pad does. Learn, then hit a pad, to put a different pad on this row.';
    this.midiRows.push(row);
    this.labelMidiRow(row);
  }

  labelMidiRow(row) {
    const entry = (row.kind === 'cc' ? this.midiMap.cc : this.midiMap.notes)[row.index];
    const number = row.kind === 'cc' ? entry?.cc : entry?.note;
    const learning = this.midiLearn === row;
    let label;
    if (learning) label = row.kind === 'cc' ? 'Move a knob…' : 'Hit a pad…';
    else if (number == null || number === '') label = 'Not set';
    else label = `${row.kind === 'cc' ? 'CC' : 'Note'} ${number}`;
    row.controller.name(label);
    row.learn.textContent = learning ? 'Cancel' : 'Learn';
    row.learn.title = learning ? 'Stop learning' : `Learn: press, then ${row.kind === 'cc' ? 'move a knob or fader' : 'hit a pad'}`;
    row.controller.domElement.classList.toggle('is-learning', learning);
  }

  toggleMidiLearn(row) {
    const previous = this.midiLearn;
    this.midiLearn = previous === row ? null : row;
    if (previous) this.labelMidiRow(previous);
    if (!this.midiLearn) return;
    this.labelMidiRow(row);
    // Learning needs MIDI listening; turn it on if it is off.
    if (!this.midiActive) document.dispatchEvent(new CustomEvent('lobby-midi-on'));
  }

  assignMidiLearn(row, number) {
    const list = row.kind === 'cc' ? this.midiMap.cc : this.midiMap.notes;
    const key = row.kind === 'cc' ? 'cc' : 'note';
    // One knob or pad belongs to one row: a row that had it before becomes "Not set".
    list.forEach((entry, index) => {
      if (index !== row.index && entry[key] != null && Number(entry[key]) === number) entry[key] = null;
    });
    list[row.index][key] = number;
    saveMidiMap(this.midiMap);
    this.midiLearn = null;
    this.midiRows.forEach((each) => this.labelMidiRow(each));
    showGamepadToast(this.describeMidi(row.kind, number));
  }

  /** "What the music moves": one row for every link there is, and a list to add another. */
  rebuildAudioLinks() {
    const folder = this.audioLinks;
    const mm = this.musicMode;
    if (!folder || !mm) return;
    [...folder.controllers].forEach((controller) => controller.destroy());
    const sounds = Object.fromEntries(Object.entries(AUDIO_FEATURES).map(([name, id]) => [id, name]));
    const choices = { Off: 'off' };
    mm.channels.forEach((id, i) => { choices[id && id !== 'off' ? `${sounds[id]} (${i})` : `Channel ${i}`] = String(i); });

    const free = { 'Pick a setting…': '' };
    // The visual's own settings come first in the list.
    const all = { ...SHADERS[this.state.shader].uniforms, ...getSpecMap(this.state.shader) };
    for (const [key, spec] of Object.entries(all)) {
      if (!canDrift(spec) || spec.max == null) continue;
      const label = this.labelFor(key, spec);
      const stored = mm.assignments[key];
      if (stored == null) {
        free[label in free ? `${label} (${this.folderForPresetKey(key) ?? key})` : label] = key;
        continue;
      }
      this.state[`audioLink_${key}`] = String(stored);
      const link = folder.add(this.state, `audioLink_${key}`, choices).name(label).onChange((value) => {
        mm.setAssignment(key, value);
        // Off takes the row away, once this click is done with it.
        if (value === 'off') queueMicrotask(() => this.rebuildAudioLinks());
      });
      link.domElement.dataset.help = `Which sound moves ${label}. Off removes this link.`;
      this.stepIfDropdown(folder, link, label);
    }

    this.state.audioLinkNew = '';
    const add = folder.add(this.state, 'audioLinkNew', free).name('Add a link').onChange((key) => {
      if (!key) return;
      const bass = Math.max(0, mm.channels.indexOf('bass'));
      mm.setAssignment(key, String(bass));
      queueMicrotask(() => this.rebuildAudioLinks());
    });
    add.domElement.dataset.help = 'Pick a setting that should move with the music. It starts on the bass; its new row above chooses another sound.';
  }

  refreshMusicMeters() {
    if (!this.musicMode) return;
    const mm = this.musicMode;
    this.state.musicLevel = mm.level;
    this.state.musicStatus = mm.status;
    this.state.musicKick = Math.round((mm.smoothed.kick || 0) * 100);
    this.state.musicHihat = Math.round((mm.smoothed.hihat || 0) * 100);
    this.state.musicBass = Math.round((mm.smoothed.bass || 0) * 100);
    this.state.musicMid = Math.round((mm.smoothed.mid || 0) * 100);
    this.state.musicHigh = Math.round((mm.smoothed.high || mm.smoothed.treble || 0) * 100);
    this.state.musicBeat = Math.round((mm.smoothed.beat || 0) * 100);
    this.state.musicBpm = Math.round(mm.bpm || 0);
    // The meters only need redrawing when someone can see them, and ~15 times a second is plenty.
    if (!this.guiRefreshDue('music')) return;
    this.musicLevelCtrl?.updateDisplay();
    this.musicStatusCtrl?.updateDisplay();
    Object.values(this.musicMeters || {}).forEach((ctrl) => ctrl.updateDisplay());
  }

  /**
   * True at most every `ms` (per channel) and only while the full menu is on screen.
   * Per-frame value changes (drift, music) use it so they don't rewrite the menu's DOM 60 times a second.
   */
  guiRefreshDue(channel, ms = 66) {
    if (!this.visible || this.gui._closed) return false;
    const now = performance.now();
    this._guiRefreshAt ??= {};
    if (now - (this._guiRefreshAt[channel] ?? 0) < ms) return false;
    this._guiRefreshAt[channel] = now;
    return true;
  }

  setVisible(visible) {
    this.visible = visible;
    this.gui.domElement.style.display = visible ? '' : 'none';
    if (visible) this.refreshAllDisplays();
    if (!visible) this.exitGamepadMenu();
    this.emitSheetState();
  }

  emitSheetState() {
    if (!document.body.classList.contains('phone-ui')) return;
    document.dispatchEvent(
      new CustomEvent('lobby-sheet', { detail: { open: this.visible } }),
    );
  }

  openPanel() {
    this.gui.open();
    this.refreshAllDisplays();
  }

  /** Bring every row up to date (drift and music skip redraws while the menu is hidden). */
  refreshAllDisplays() {
    for (const controller of this.gui.controllersRecursive()) {
      if (controller.property && Object.prototype.hasOwnProperty.call(this.state, controller.property)) {
        controller.updateDisplay();
      }
    }
  }

  /** Simple (ten controls) is on screen: chosen, and not in columns, which always show everything. */
  get showsSimple() {
    return this.menuMode === 'simple' && !this.beforeColumns;
  }

  /** 'simple' or 'pro' (src/menuModes.js). remember: false is for this visit, such as when a search needs the sections. */
  setMenuMode(mode, { remember = true } = {}) {
    if (remember) saveMenuMode(mode);
    if (mode === this.menuMode) return;
    this.menuMode = mode;
    if (mode === 'simple') this.setColumns(false);
    this.showMenuMode();
    this.gui.$children.scrollTop = 0;
    this.gui.domElement.scrollTop = 0;
    this.refreshNavigableItems();
    // The arrow keys start on the first setting: → on the Pro button would leave Simple at once.
    if (this.showsSimple && this.navigableItems[this.gamepadFocusIndex]?.controller === this.menuModeCtrl) this.setGamepadFocusIndex(1, { scroll: false });
  }

  showMenuMode() {
    const simple = this.menuMode === 'simple';
    this.gui.domElement.classList.toggle('menu-simple', this.showsSimple);
    this.menuModeCtrl.name(simple ? 'Pro menu: show everything ▸' : '◂ Simple menu');
  }

  /** Which rows Simple shows, and in what order. Again after the visual, and its rows, changed. */
  markSimpleRows() {
    for (const row of this.simpleRows ?? []) {
      row.domElement.classList.remove('simple-row');
      row.domElement.style.order = '';
    }
    const others = new Map([...this.menuFolder.controllers, this.musicEnabledCtrl].filter(Boolean).map((row) => [row.property, row]));
    const rowOf = (key) => this.uniformControllers.get(key) ?? others.get(key);
    // A setting picked for this visual (SIMPLE_OWN) is there too when the look doesn't use it yet (.is-spare).
    const has = (key, picked = false) => Boolean(rowOf(key))
      && !rowOf(key).domElement.matches(picked ? '.is-idle, .is-hidden:not(.is-spare)' : '.is-idle, .is-hidden');
    this.simpleRows = simpleKeys(this.state.shader, SHADERS[this.state.shader].uniforms, has).map(rowOf);
    this.simpleRows.forEach((row, index) => {
      row.domElement.classList.add('simple-row');
      row.domElement.style.order = index + 1;
    });
  }

  /**
   * N: the whole menu side by side in columns with every section unfolded, so as much as possible
   * is on screen. Off folds the sections that were closed before, and puts the menu itself back too
   * unless it was just closed (menuToo: false).
   */
  setColumns(on, { menuToo = true } = {}) {
    if (on === Boolean(this.beforeColumns)) return;
    if (on) {
      this.beforeColumns = {
        folded: this.gui.foldersRecursive().filter((folder) => folder._closed),
        menuClosed: this.gui._closed,
        visible: this.visible !== false,
      };
      for (const folder of this.beforeColumns.folded) folder.open();
      this.setVisible(true);
      this.openPanel();
    } else {
      const { folded, menuClosed, visible } = this.beforeColumns;
      this.beforeColumns = null;
      for (const folder of folded) folder.close();
      if (menuToo && menuClosed) this.gui.close();
      if (menuToo && !visible) this.setVisible(false);
    }
    this.gui.domElement.classList.toggle('menu-columns', on);
    this.showMenuMode();
    this.setSpareRows(this.spareShown, { remember: false });
    this.folding.refresh();
    this.gui.$children.scrollTop = 0;
    this.refreshNavigableItems();
  }

  /** Hidden → toolbar → full options → hidden. On a phone, hidden ↔ full sliders. */
  toggleSettingsPanel() {
    if (document.body.classList.contains('phone-ui')) {
      if (this.visible) {
        this.exitGamepadMenu();
        this.setVisible(false);
        return;
      }
      this.setVisible(true);
      this.openPanel();
      return;
    }
    if (!this.visible) {
      this.setVisible(true);
      this.gui.close();
      this.exitGamepadMenu();
      return;
    }
    if (this.gui._closed) {
      this.openPanel();
      this.refreshNavigableItems();
      this.setGamepadFocusIndex(0);
      return;
    }
    this.exitGamepadMenu();
    this.gui.close();
    this.setVisible(false);
  }

  toggleVisible() {
    this.toggleSettingsPanel();
  }

  isGamepadMenuActive() {
    return this.visible && !this.gui._closed;
  }

  isNavigableController(controller) {
    if (!controller?.domElement || controller._disabled || controller._hidden) return false;
    const el = controller.domElement;
    if (el.classList.contains('string') || el.matches('.is-hidden, .is-folded')) return false;
    if (el.style.display === 'none') return false;
    return el.classList.contains('number')
      || el.classList.contains('boolean')
      || el.classList.contains('option')
      || el.classList.contains('function');
  }

  /**
   * Arrow-key control of the open menu (also used by the gamepad's d-pad).
   * ↑ ↓ move between rows, ← → change the value (Shift = bigger steps), open or close a
   * section, Enter presses a button or flips a switch, Home / End jump, Esc folds the menu.
   * Returns true when the key was used, so the picture shortcuts don't also run.
   */
  handleMenuKey(event) {
    if (!this.isGamepadMenuActive()) return false;
    const target = event.target;
    if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) {
      if (target.type !== 'checkbox' && event.key !== 'Escape') return false;
      target.blur();
    }
    if (target?.isContentEditable) return false;
    const big = event.shiftKey ? 10 : 1;
    switch (event.key) {
      case 'ArrowUp':
        this.gamepadNavigate(-1);
        break;
      case 'ArrowDown':
        this.gamepadNavigate(1);
        break;
      case 'Home':
        this.refreshNavigableItems();
        this.setGamepadFocusIndex(0);
        break;
      case 'End':
        this.refreshNavigableItems();
        this.setGamepadFocusIndex(this.navigableItems.length - 1);
        break;
      case 'ArrowLeft':
      case 'ArrowRight': {
        const delta = event.key === 'ArrowRight' ? 1 : -1;
        const item = this.navigableItems[this.gamepadFocusIndex];
        if (item?.kind === 'folder') {
          this.keyboardFolder(item.folder, delta);
        } else if (item?.kind === 'fader') {
          item.fader.nudge(delta * big);
        } else if (item?.controller?.domElement.classList.contains('function')) {
          if (delta > 0 && !event.repeat) this.pressFocused();
        } else {
          for (let i = 0; i < big; i += 1) this.gamepadAdjust(delta, event.repeat || i > 0);
        }
        break;
      }
      case 'Enter':
        if (!event.repeat) this.pressFocused();
        break;
      case 'Escape':
        this.exitGamepadMenu();
        this.gui.close();
        break;
      default:
        return false;
    }
    event.preventDefault();
    return true;
  }

  /** → opens a closed section (or steps into it); ← closes an open one (or jumps to its parent). */
  keyboardFolder(folder, delta) {
    if (delta > 0) {
      if (folder._closed) this.toggleGamepadFolder(folder);
      else this.gamepadNavigate(1);
      return;
    }
    if (!folder._closed) {
      this.toggleGamepadFolder(folder);
      return;
    }
    const parent = folder.parent;
    if (parent && parent !== this.gui) {
      this.refreshNavigableItems();
      const idx = this.navigableItems.findIndex((it) => it.kind === 'folder' && it.folder === parent);
      if (idx >= 0) this.setGamepadFocusIndex(idx);
    }
  }

  /** Enter: press the focused button, flip a switch, or open / close a section. */
  pressFocused() {
    const item = this.navigableItems[this.gamepadFocusIndex];
    if (!item) return;
    if (item.kind === 'folder') {
      this.toggleGamepadFolder(item.folder);
      return;
    }
    if (item.kind === 'fader') {
      item.fader.toggle();
      return;
    }
    const el = item.controller.domElement;
    if (el.classList.contains('function')) {
      const focusKey = item.key;
      el.querySelector('button')?.click();
      this.refreshGamepadMenuAfterRebuild(focusKey);
      return;
    }
    if (el.classList.contains('boolean')) {
      this.clickEffects.play(el);
      item.controller.setValue(!item.controller.getValue());
    } else this.gamepadAdjust(1);
  }

  getSpecForKey(key) {
    return getSpecMap(this.state.shader)[key] ?? null;
  }

  collectNavigableItems(gui = this.gui) {
    const items = [];
    if (gui === this.gui && this.showsSimple) {
      return [this.menuModeCtrl, ...this.simpleRows].filter((row) => this.isNavigableController(row)).map((controller) => {
        const key = controller === this.menuModeCtrl ? `button:${controller._name}` : controller.property;
        return { kind: 'controller', controller, key, spec: this.getSpecForKey(key) };
      });
    }
    // Walk in on-screen order: placeMenuOrder moves sections around in the page, so the
    // order they were created in (gui.children) is not the order you see.
    const byElement = new Map(gui.children.map((child) => [child.domElement, child]));
    // The mixer's faders are not lil-gui rows, but they sit between them.
    const faders = this.mixerFaders;
    if (faders && gui === this.overlayFolder) byElement.set(faders.el, faders);
    const ordered = [...(gui.$children?.children ?? [])].map((el) => byElement.get(el)).filter(Boolean);
    for (const child of ordered.length ? ordered : gui.children) {
      if (child === faders) {
        faders.menuItems().forEach((fader, index) => items.push({ kind: 'fader', fader, key: `fader:${index}` }));
        continue;
      }
      if (gui.folders.includes(child)) {
        if (child.isHeading) { // nothing to press: straight on to its rows
          if (!child._hidden && !child.domElement.classList.contains('is-folded')) items.push(...this.collectNavigableItems(child));
          continue;
        }
        items.push({
          kind: 'folder',
          folder: child,
          key: `folder:${child._title}`,
        });
        if (!child._closed) {
          items.push(...this.collectNavigableItems(child));
        }
        continue;
      }
      if (gui.controllers.includes(child) && this.isNavigableController(child)) {
        const key = child.domElement.classList.contains('function') ? `button:${child._name}` : child.property;
        items.push({
          kind: 'controller',
          controller: child,
          key,
          spec: this.getSpecForKey(key),
        });
      }
    }
    return items;
  }

  clearGamepadFocusItem(item) {
    if (!item) return;
    if (item.kind === 'folder') {
      item.folder.$title.classList.remove('gamepad-menu-focus');
      return;
    }
    if (item.kind === 'fader') {
      item.fader.el.classList.remove('gamepad-menu-focus');
      return;
    }
    item.controller?.domElement?.classList.remove('gamepad-menu-focus');
  }

  /** Rows come and go (sections open, idle rows fold away), so the lit row is followed by itself, not by its number. */
  refreshNavigableItems() {
    const row = (item) => item && (item.folder ?? item.fader?.el ?? item.controller);
    const was = this.navigableItems[this.gamepadFocusIndex];
    this.navigableItems = this.collectNavigableItems();
    const index = was ? this.navigableItems.findIndex((item) => row(item) === row(was)) : -1;
    if (index >= 0) this.gamepadFocusIndex = index;
    else this.clearGamepadFocusItem(was); // it is gone: don't leave it lit for when it comes back
    if (this.gamepadFocusIndex >= this.navigableItems.length) {
      this.gamepadFocusIndex = Math.max(0, this.navigableItems.length - 1);
    }
  }

  toggleGamepadFolder(folder, { refresh = true } = {}) {
    if (!folder) return;
    const focusKey = `folder:${folder._title}`;
    if (folder._closed) {
      folder.open();
    } else {
      folder.close();
    }
    this.clickEffects.play(folder.$title);
    if (!refresh) return focusKey;
    this.refreshNavigableItems();
    // By folder, not by title: two layers can show the same visual.
    const idx = this.navigableItems.findIndex((item) => item.folder === folder);
    this.setGamepadFocusIndex(idx >= 0 ? idx : this.gamepadFocusIndex);
    return focusKey;
  }

  setGamepadFocusIndex(index, { scroll = true } = {}) {
    this.clearGamepadFocusItem(this.navigableItems[this.gamepadFocusIndex]);

    if (!this.navigableItems.length) {
      this.gamepadFocusIndex = 0;
      return;
    }

    this.gamepadFocusIndex = ((index % this.navigableItems.length) + this.navigableItems.length) % this.navigableItems.length;
    const item = this.navigableItems[this.gamepadFocusIndex];
    if (item.kind === 'folder') {
      item.folder.$title.classList.add('gamepad-menu-focus');
      if (scroll) item.folder.$title.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      return;
    }
    if (item.kind === 'fader') {
      item.fader.el.classList.add('gamepad-menu-focus');
      if (scroll) item.fader.el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
      return;
    }
    item.controller.domElement.classList.add('gamepad-menu-focus');
    if (scroll) item.controller.domElement.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  openGuiForGamepadMenu() {
    this.gui.open();
  }

  enterGamepadMenu() {
    this.setVisible(true);
    this.openGuiForGamepadMenu();
    this.gamepadMenuActive = true;
    this.refreshNavigableItems();
    this.setGamepadFocusIndex(0);
  }

  exitGamepadMenu() {
    this.clearGamepadFocusItem(this.navigableItems[this.gamepadFocusIndex]);
    this.gamepadMenuActive = false;
  }

  toggleGamepadMenu() {
    if (this.gamepadMenuActive) {
      this.exitGamepadMenu();
      return false;
    }
    this.enterGamepadMenu();
    return true;
  }

  gamepadNavigate(delta) {
    if (!this.isGamepadMenuActive()) return;
    this.refreshNavigableItems();
    if (!this.navigableItems.length) return;
    this.setGamepadFocusIndex(this.gamepadFocusIndex + delta);
  }

  gamepadAdjust(delta, repeating = false) {
    if (!this.isGamepadMenuActive()) return;
    const item = this.navigableItems[this.gamepadFocusIndex];
    if (!item) return;

    if (item.kind === 'folder') {
      if (repeating) return;
      this.toggleGamepadFolder(item.folder);
      return;
    }
    if (item.kind === 'fader') {
      item.fader.nudge(delta);
      return;
    }

    const { controller, key, spec } = item;
    const el = controller.domElement;

    if (el.classList.contains('function')) {
      if (!repeating && delta > 0) this.pressFocused();
      return;
    }

    if (el.classList.contains('boolean')) {
      if (repeating) return;
      this.clickEffects.play(el);
      controller.setValue(!controller.getValue());
      return;
    }

    if (el.classList.contains('option')) {
      const values = controller._values ?? [];
      if (!values.length) return;
      if (!repeating) this.clickEffects.play(el.querySelector('.option-field') ?? el);
      const idx = values.indexOf(controller.getValue());
      const next = (idx + delta + values.length) % values.length;
      controller.setValue(values[next]);
      return;
    }

    if (!el.classList.contains('number')) return;

    const step = controller._step ?? 1;
    const min = controller._hasMin ? controller._min : -Infinity;
    const max = controller._hasMax ? controller._max : Infinity;
    let value = controller.getValue() + delta * step;
    value = Math.max(min, Math.min(max, value));
    if (controller._hasMin || controller._hasMax) {
      controller._snapClampSetValue(value);
    } else {
      controller.setValue(value);
    }

    if (spec?.rebuild) {
      this.handleValueChange(true);
    }
  }

  gamepadRandomizeFocused() {
    if (!this.isGamepadMenuActive()) return;
    const item = this.navigableItems[this.gamepadFocusIndex];
    if (!item) return;

    if (item.kind === 'folder') {
      this.toggleGamepadFolder(item.folder);
      return;
    }
    if (item.kind === 'fader') {
      item.fader.toggle();
      return;
    }

    const { controller, key, spec } = item;
    const el = controller.domElement;

    if (el.classList.contains('boolean')) {
      controller.setValue(Math.random() > 0.5);
      return;
    }

    if (el.classList.contains('option')) {
      const values = controller._values ?? [];
      if (!values.length) return;
      if (key === 'preset') {
        this.presetManager.randomPreset();
        return;
      }
      if (key === 'shader') {
        const pool = SHOW_IDS();
        this.openVisual(pool[Math.floor(Math.random() * pool.length)]);
        this.refreshNavigableItems();
        this.setGamepadFocusIndex(this.gamepadFocusIndex);
        return;
      }
      const idx = Math.floor(Math.random() * values.length);
      controller.setValue(values[idx]);
      return;
    }

    if (!el.classList.contains('number')) return;

    let value;
    if (spec) {
      value = randomizeUniform(key, spec);
      if (value === null) return;
      if (this.driftManager.isEnabled(key)) {
        this.driftManager.resetFrom(key, value);
      }
      controller.setValue(value);
      this.handleValueChange(Boolean(spec.rebuild));
      return;
    }

    const min = controller._hasMin ? controller._min : 0;
    const max = controller._hasMax ? controller._max : 100;
    value = Math.round(randomBetween(min, max));
    controller.setValue(value);
  }

  refreshGamepadMenuAfterRebuild(focusKey) {
    if (!this.isGamepadMenuActive()) return;
    this.refreshNavigableItems();
    if (!this.navigableItems.length) return;
    const idx = focusKey ? this.navigableItems.findIndex((item) => item.key === focusKey) : -1;
    this.setGamepadFocusIndex(idx >= 0 ? idx : this.gamepadFocusIndex);
  }

  destroy() {
    this.clickEffects.destroy();
    this.gui.destroy();
  }
}
