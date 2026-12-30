import { dissolveSeconds } from './smoothChanges.js';
import { loadCustomShaders } from './shaders/loader.js';
import { Visualizer } from './Visualizer.js';
import { RENAMED_PRESETS, PresetManager, SHADER_IDS } from './PresetManager.js';
import { downloadPresetFile, presetsFromImport, CAN_SAVE_TO_PROJECT } from './SavedPresetStore.js';
import { buildShareUrl, copyText, readShareHash } from './shareLink.js';
import { SettingsPanel } from './SettingsPanel.js';
import { DriftManager } from './DriftManager.js';
import { MusicMode } from './MusicMode.js';
import { createTutorial } from './Tutorial.js';
import { createKeyboardHelp } from './keyboardHelp.js';
import { createInstrumentMode } from './instrumentMode.js';
import { mountTransportBar } from './TransportBar.js';
import { mountHelpMode } from './helpMode.js';
import { mountMobileBar } from './MobileBar.js';
import { mountTouchGestures } from './touchGestures.js';
import { createLaunchkey } from './launchkey.js';
import { createMidiPlayer } from './midiPlay.js';
import { createMinilogue, XD_KNOBS, XD_SWITCHES, XD_VISUAL_KNOBS } from './minilogue.js';
import { createMidiInput, midiCcTarget, midiNoteAction } from './midiInput.js';
import { applyMenuScale, loadMenuScale } from './menuBigMode.js';
import { createGamepadController, showGamepadToast } from './GamepadController.js';
import { createGamepadChaos } from './gamepadChaos.js';
import { canGoFullscreen, isHomeScreenApp, showFullscreenHelp } from './fullscreenHelp.js';
import { createGamepadPsyche } from './gamepadPsyche.js';
import { SHADERS, SHOW_IDS, getShaderChoices, getShaderLabel } from './shaders/index.js';
import { createSurprise } from './surprise.js';
import { DayPlan, PREVIEW_SECONDS, createDayLabel, dress } from './dayShow.js';
import { wheelRatio } from './mouseSensitivity.js';
import { WHEEL_SECONDS } from './UniformSmoother.js';
import { waitForBeat } from './beatWait.js';
import {
  CUSTOM_LOGO_VALUE,
  createLogoOverlayController,
  loadStoredCustomLogo,
  loadStoredLogoScale,
  loadStoredLogoOpacity,
  loadStoredLogoSelection,
  readImageFile,
  saveCustomLogoToStorage,
  saveLogoSelection,
} from './logoOverlay.js';
import {
  colliderShapeId,
  computeLogoColliderHalfExtents,
} from './logoCollider.js';
import { createLogoFx } from './logoFx.js';
import {
  createLogoPackController,
  loadStoredLogoPack,
  loadStoredLogoPackDrift,
  loadStoredLogoPackDriftSpeed,
  loadStoredLogoPackTextVisible,
  loadStoredLogoPackSymbol,
  loadStoredLogoPackVariant,
  saveLogoPackTextVisible,
} from './logoPacks.js';
import {
  createTextOverlayController,
  loadStoredTextColor,
  loadStoredTextContent,
  loadStoredTextEnabled,
  loadStoredTextAutoFit,
  loadStoredTextOpacity,
  loadStoredTextLineHeight,
  loadStoredTextPosition,
  loadStoredTextSize,
  loadStoredTextFont,
  loadStoredTextEffect,
  loadStoredTextEffectSpeed,
  loadStoredTextDrift,
  loadStoredTextDriftSpeed,
  loadStoredTextDriftDirection,
  loadStoredTextTracking,
  loadStoredTextStroke,
  loadStoredTextAlign,
  loadStoredTextEffectAmount,
  loadStoredTextShadow,
  loadStoredTextCaps,
} from './textOverlay.js';
import { LITE_MODE_KEY } from './liteMode.js';
import { createWakeLock } from './wakeLock.js';
import { AutoQuality } from './autoQuality.js';
import { PhoneMotion, canUsePhoneMotion, savePhoneMotion } from './phoneMotion.js';
import { BACKGROUND_RESOLUTION, isBackgroundMode, prepareBackgroundPage } from './backgroundMode.js';
import { createKioskExit } from './kioskExit.js';
import { createKioskSetup } from './kioskSetup.js';
import { getSpecMap } from './uniformMap.js';
import { FewAtATime } from './fewAtATime.js';
import { AUTOS, BY_DAY, ENERGIES, MOODS, VibePlan, answer, dressVibe, loadVibe } from './vibes.js';
import { createIdleCursor } from './idleCursor.js';
import { showWelcomeOnce } from './welcome.js';
import { createSecondScreen } from './secondScreen.js';
import { clipTime, createClipRecorder } from './clipRecorder.js';
import { createMixVideo, readMixLink } from './mixVideo.js';
import { createTapTempo } from './tapTempo.js';
import { createOwnSound } from './sound/ownSound.js';
import { pictureNow } from './sound/pictureNow.js';

const hint = document.getElementById('hint');

const LOGO_LABELS = {
  'Space21_logo_WEB_small': 'Space21',
  'Space21_logo_WEB_small_nega': 'Space21 Light',
  'TiLA Logo Wide': 'TiLA',
};

function loadOverlayLogos() {
  const resources = import.meta.glob('../reference/*.png', {
    eager: true,
    import: 'default',
  });
  return Object.entries(resources)
    .map(([path, url]) => {
      const file = path.split('/').pop() ?? path;
      const stem = file.replace(/\.png$/i, '');
      const label = LOGO_LABELS[stem] ?? stem.replace(/_/g, ' ').replace(/ logo.*$/i, '');
      return { label, value: url };
    })
    .sort((a, b) => a.label.localeCompare(b.label));
}

function mountLogoOverlayAboveCanvas(visualizer) {
  const overlay = document.getElementById('overlay');
  const canvas = visualizer?.renderer?.domElement;
  if (!overlay || !canvas) return;

  canvas.style.position = 'fixed';
  canvas.style.inset = '0';
  canvas.style.zIndex = '0';
  canvas.style.pointerEvents = 'auto';

  overlay.style.zIndex = '15';
  document.body.appendChild(overlay);
}

function createLogoFileInput(onFile) {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/png,image/jpeg,.jpg,.png';
  input.hidden = true;
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      await onFile(file);
    } catch (err) {
      window.alert(err?.message ?? 'Could not load image.');
    }
  });
  document.body.appendChild(input);
  return input;
}

async function start() {
  if (isBackgroundMode()) prepareBackgroundPage();
  const logoOverlay = createLogoOverlayController();
  const logoPack = createLogoPackController();
  const logoFx = createLogoFx({
    img: logoOverlay.getElement(),
    getLook: () => (logoPack.isActive()
      ? { urls: logoPack.getAllUrls(), play: logoPack.getPlay() }
      : { urls: [logoOverlay.getElement().getAttribute('src')].filter(Boolean), play: null }),
  });
  logoPack.setColors(logoFx.getOptions().logoColor1, logoFx.getOptions().logoColor2);
  const textOverlay = createTextOverlayController();
  const logoOptions = [{ label: 'None', value: 'none' }, ...loadOverlayLogos()];
  const storedCustom = loadStoredCustomLogo();
  if (storedCustom) {
    logoOverlay.setCustomLogo(storedCustom);
    const existing = logoOptions.find((o) => o.value === CUSTOM_LOGO_VALUE);
    if (existing) {
      existing.label = storedCustom.label;
    } else {
      logoOptions.push({ label: storedCustom.label, value: CUSTOM_LOGO_VALUE });
    }
  }

  const initialLogoScale = loadStoredLogoScale();
  const initialLogoOpacity = loadStoredLogoOpacity();
  logoOverlay.setScale(initialLogoScale);
  logoOverlay.setOpacity(initialLogoOpacity);

  let initialLogo = loadStoredLogoSelection();
  if (initialLogo !== 'none' && !logoOptions.some((o) => o.value === initialLogo)) {
    initialLogo = 'none';
  }
  if (initialLogo === CUSTOM_LOGO_VALUE && !storedCustom) {
    initialLogo = 'none';
  }

  const logoFileInput = createLogoFileInput(async (file) => {
    const { filename, dataUrl } = await readImageFile(file);
    const saved = saveCustomLogoToStorage(filename, dataUrl);
    if (saved.error) {
      window.alert(saved.message);
      return;
    }

    const customOption = logoOverlay.setCustomLogo({ filename, dataUrl });
    const existing = logoOptions.find((o) => o.value === CUSTOM_LOGO_VALUE);
    if (existing) {
      existing.label = customOption.label;
    } else {
      logoOptions.push(customOption);
    }

    settings.refreshLogoDropdown();
    settings.setLogoSelection(CUSTOM_LOGO_VALUE);
    saveLogoSelection(CUSTOM_LOGO_VALUE);
    if (logoPack.isActive()) {
      logoPack.setPack('none');
      settings.state.logoPack = 'none';
      settings.refreshLogoPackSymbolDropdown();
      settings.updateLogoPackSymbolCtrl();
    }
    applyLogoDisplay();
  });

  let settings;
  let visualizer;
  let packTextModeActive = false;
  let manualTextSnapshot = null;

  function applyLogoDisplay() {
    if (logoPack.isActive()) {
      logoOverlay.setLogo(logoPack.getCurrentUrl());
      updateFlowLogoColliderUniforms();
      return;
    }
    logoOverlay.setLogo(settings?.state?.logoOverlay ?? initialLogo);
    updateFlowLogoColliderUniforms();
  }

  function updateFlowLogoColliderUniforms() {
    const flowUniforms = visualizer?.materials?.flow?.uniforms;
    if (!flowUniforms) return;
    const hasLogo =
      logoPack.isActive() || (settings?.state?.logoOverlay && settings.state.logoOverlay !== 'none');
    flowUniforms.uLogoColliderVisible.value = hasLogo ? 1 : 0;

    if (!hasLogo) return;

    const imageSize = logoOverlay.getImageSize?.() ?? { w: 100, h: 100 };
    const { halfX, halfY } = computeLogoColliderHalfExtents({
      camera: visualizer.pointCamera,
      viewportW: window.innerWidth,
      viewportH: window.innerHeight,
      imageW: imageSize.w,
      imageH: imageSize.h,
      logoScalePercent: logoOverlay.getScale?.() ?? 100,
    });
    flowUniforms.uLogoColliderHalfExtents.value.set(halfX, halfY);

    const colliderKind = logoPack.isActive()
      ? logoPack.getColliderKind?.() ?? 'ellipse'
      : 'ellipse';
    flowUniforms.uLogoColliderShape.value = colliderShapeId(colliderKind);
  }

  function syncPackTextOverlay() {
    const shouldShowPackText = Boolean(settings?.state?.logoPackTextVisible) && logoPack.isActive();
    if (shouldShowPackText) {
      if (!packTextModeActive) {
        manualTextSnapshot = {
          enabled: textOverlay.getEnabled(),
          content: textOverlay.getContent(),
        };
        packTextModeActive = true;
      }
      textOverlay.setContent(logoPack.getCurrentText());
      textOverlay.setEnabled(true);
      if (settings && !settings.state.textEnabled) {
        settings.state.textEnabled = true;
        settings.textEnabledCtrl?.updateDisplay();
      }
      return;
    }

    if (!packTextModeActive) return;
    packTextModeActive = false;
    const restore = manualTextSnapshot;
    manualTextSnapshot = null;
    if (!restore) return;

    textOverlay.setContent(restore.content);
    textOverlay.setEnabled(restore.enabled);
    if (settings) {
      settings.state.textEnabled = restore.enabled;
      settings.textEnabledCtrl?.updateDisplay();
    }
  }

  logoPack.onChange = () => {
    if (settings) {
      settings.syncLogoPackSymbolDisplay(logoPack.getSymbolId());
      if (logoPack.isActive() && !logoPack.isDriftEnabled() && settings.state.logoPackDrift) {
        settings.state.logoPackDrift = false;
        settings.logoPackDriftController?.updateDisplay();
        settings.updateLogoPackSymbolCtrl();
      }
    }
    applyLogoDisplay();
    syncPackTextOverlay();
  };

  function cycleLogoPack(delta) {
    if (!logoPack.isActive()) return;
    const symbolId = logoPack.cycleSymbol(delta);
    if (!symbolId || !settings) return;
    settings.state.logoPackDrift = false;
    settings.logoPackDriftController?.updateDisplay();
    settings.syncLogoPackSymbolDisplay(symbolId);
    settings.updateLogoPackSymbolCtrl();
    applyLogoDisplay();
  }

  const custom = await loadCustomShaders();
  if (custom.length) {
    console.info('Loaded custom shaders:', custom.join(', '));
  }

  const presetManager = new PresetManager();
  presetManager.isCalm = () => Boolean(visualizer?.calm);
  const driftManager = new DriftManager();
  const musicMode = new MusicMode();
  visualizer = new Visualizer(document.body);
  // Another visual or layer blends in whenever presets do (Smooth transitions, Calm, Performance).
  visualizer.fadeSeconds = () => (presetManager.resolveImmediate() ? 0 : dissolveSeconds(presetManager.transitionDuration / 3));
  visualizer.onViewportResize = () => updateFlowLogoColliderUniforms();
  mountLogoOverlayAboveCanvas(visualizer);
  visualizer.renderer.debug.checkShaderErrors = import.meta.env.DEV;

  for (const id of custom) {
    visualizer.registerShader(id);
  }

  // The sound it makes itself. Behind another website it stays silent.
  const ownSound = isBackgroundMode() ? null : createOwnSound({
    getWorld: () => pictureNow({
      state: settings.state,
      visualizer,
      label: getShaderLabel(settings.state.shader),
      words: textOverlay.getShownText(),
    }),
    getListening: () => (musicMode.enabled && musicMode.source !== 'tap' ? (musicMode.source === 'own' ? 'own' : 'music') : 'off'),
    onChange: (on) => {
      settings.soundChanged?.();
      transport?.setSoundActive(on);
      phoneBar?.setSoundActive(on);
    },
  });
  musicMode.openEar = () => ownSound?.openEar();
  visualizer.life?.on((event) => ownSound?.lived(event));
  presetManager.subscribe((event, detail) => {
    // Another visual is heard by itself, however it was picked. This is a new look of the same one.
    const same = event === 'preset' && (detail.shader ?? detail.preset.shader) === settings.state.shader;
    if (event === 'transitionStart' || same) ownSound?.changed();
  });
  for (const words of [textOverlay, logoFx]) words.setOnMove((kind, count) => ownSound?.moved(kind, count));
  visualizer.onTap = (x, y, answered) => ownSound?.click({ x, y, ...answered });

  /** S and the loudspeaker button. */
  function toggleSound() {
    if (!ownSound) return;
    settings.soundCtrl.setValue(!ownSound.on);
    showGamepadToast(ownSound.on ? `Sound on · ${ownSound.moodName()}` : 'Sound off');
  }

  settings = new SettingsPanel({
    presetManager,
    driftManager,
    musicMode,
    ownSound,
    visualizer,
    logoOptions,
    initialLogo,
    initialLogoScale,
    initialLogoOpacity,
    onLogoChange: (value) => {
      saveLogoSelection(value);
      if (logoPack.isActive()) {
        logoPack.setPack('none');
        settings.state.logoPack = 'none';
        settings.refreshLogoPackSymbolDropdown();
        settings.updateLogoPackSymbolCtrl();
      }
      applyLogoDisplay();
    },
    onLogoScaleChange: (value) => {
      logoOverlay.setScale(value);
      updateFlowLogoColliderUniforms();
    },
    onLogoOpacityChange: (value) => {
      logoOverlay.setOpacity(value);
    },
    onAddLogoRequest: () => {
      logoFileInput.click();
    },
    initialLogoPack: loadStoredLogoPack(),
    initialLogoPackSymbol: loadStoredLogoPackSymbol(),
    initialLogoPackVariant: loadStoredLogoPackVariant(),
    initialLogoPackDrift: loadStoredLogoPackDrift(),
    initialLogoPackDriftSpeed: loadStoredLogoPackDriftSpeed(),
    initialLogoPackTextVisible: loadStoredLogoPackTextVisible(),
    onLogoPackChange: (value) => {
      logoPack.setPack(value);
      if (value !== 'none' && settings.state.logoOverlay !== 'none') {
        settings.state.logoOverlay = 'none';
        settings.logoController?.updateDisplay();
        saveLogoSelection('none');
      }
      settings.updateLogoPackSymbolCtrl();
      applyLogoDisplay();
    },
    onLogoPackSymbolChange: (value) => {
      logoPack.setSymbol(value);
      applyLogoDisplay();
    },
    onLogoPackVariantChange: (value) => {
      logoPack.setVariant(value);
      applyLogoDisplay();
    },
    onLogoPackDriftChange: (value) => {
      logoPack.setDrift(value);
      settings.updateLogoPackSymbolCtrl();
      applyLogoDisplay();
    },
    onLogoPackDriftSpeedChange: (value) => {
      logoPack.setDriftSpeed(value);
    },
    onLogoPackTextVisibleChange: (value) => {
      saveLogoPackTextVisible(value);
      syncPackTextOverlay();
    },
    initialLogoOptions: logoFx.getOptions(),
    onLogoOptionChange: (key, value) => {
      logoFx.setOption(key, value);
      if (key.startsWith('logoColor')) logoPack.setColors(logoFx.getOptions().logoColor1, logoFx.getOptions().logoColor2);
    },
    onLogoPackCycle: (delta) => {
      cycleLogoPack(delta);
    },
    initialTextEnabled: loadStoredTextEnabled(),
    initialTextSize: loadStoredTextSize(),
    initialTextOpacity: loadStoredTextOpacity(),
    initialTextColor: loadStoredTextColor(),
    initialTextPosition: loadStoredTextPosition(),
    initialTextAutoFit: loadStoredTextAutoFit(),
    initialTextLineHeight: loadStoredTextLineHeight(),
    initialTextFont: loadStoredTextFont(),
    initialTextEffect: loadStoredTextEffect(),
    initialTextEffectSpeed: loadStoredTextEffectSpeed(),
    initialTextDrift: loadStoredTextDrift(),
    initialTextDriftSpeed: loadStoredTextDriftSpeed(),
    initialTextDriftDirection: loadStoredTextDriftDirection(),
    initialTextTracking: loadStoredTextTracking(),
    initialTextStroke: loadStoredTextStroke(),
    initialTextAlign: loadStoredTextAlign(),
    initialTextEffectAmount: loadStoredTextEffectAmount(),
    initialTextShadow: loadStoredTextShadow(),
    initialTextCaps: loadStoredTextCaps(),
    onTextEnabledChange: (value) => {
      textOverlay.setEnabled(value);
    },
    onTextSizeChange: (value) => {
      textOverlay.setSize(value);
    },
    onTextOpacityChange: (value) => {
      textOverlay.setOpacity(value);
    },
    onTextColorChange: (value) => {
      textOverlay.setColor(value);
    },
    onTextPositionChange: (value) => {
      textOverlay.setPosition(value);
    },
    onTextAutoFitChange: (value) => {
      textOverlay.setAutoFit(value);
    },
    onTextLineHeightChange: (value) => {
      textOverlay.setLineHeight(value);
    },
    onTextFontChange: (value) => {
      textOverlay.setFont(value);
    },
    onTextEffectChange: (value) => {
      textOverlay.setEffect(value);
    },
    onTextEffectSpeedChange: (value) => {
      textOverlay.setEffectSpeed(value);
    },
    onTextDriftChange: (value) => {
      textOverlay.setDrift(value);
    },
    onTextDriftSpeedChange: (value) => {
      textOverlay.setDriftSpeed(value);
    },
    onTextDriftDirectionChange: (value) => {
      textOverlay.setDriftDirection(value);
    },
    onTextTrackingChange: (value) => textOverlay.setTracking(value),
    onTextStrokeChange: (value) => textOverlay.setStroke(value),
    onTextAlignChange: (value) => textOverlay.setAlign(value),
    onTextEffectAmountChange: (value) => textOverlay.setEffectAmount(value),
    onTextShadowChange: (value) => textOverlay.setShadow(value),
    onTextCapsChange: (value) => textOverlay.setCaps(value),
    initialTextOptions: textOverlay.getOptions(),
    onTextOptionChange: (key, value) => textOverlay.setOption(key, value),
    hasText: () => Boolean(textOverlay.getContent()?.trim()),
    onOpenNotepad: () => {
      textOverlay.openNotepad();
    },
    onChange: ({ shader, values, shaderSwitch }) => {
      presetManager.setActiveShader(shader);
      // A shader switch carries the old shader's values over; don't save them into the new shader's preset.
      if (!shaderSwitch) {
        const uniforms = {};
        for (const [key, value] of Object.entries(values)) {
          if (key.startsWith('u')) uniforms[key] = value;
        }
        Object.assign(presetManager.currentPreset.values, uniforms);
      }
      if (shader === 'flow') updateFlowLogoColliderUniforms();
    },
  });

  logoPack.setPack(loadStoredLogoPack());
  logoPack.setSymbol(loadStoredLogoPackSymbol());
  logoPack.setVariant(loadStoredLogoPackVariant());
  logoPack.setDrift(loadStoredLogoPackDrift());
  logoPack.setDriftSpeed(loadStoredLogoPackDriftSpeed());
  logoOverlay.onImageLoad = () => updateFlowLogoColliderUniforms();
  applyLogoDisplay();
  updateFlowLogoColliderUniforms();

  textOverlay.setContent(loadStoredTextContent());
  syncPackTextOverlay();

  presetManager.setLiveValuesGetter(() => settings.getValues());

  const tutorial = createTutorial();

  function onUndo() {
    const undone = settings.undoLastChange();
    if (undone) settings.history.addNote(`Undo: ${undone}`);
    showGamepadToast(undone ? `Undo: ${undone}` : 'Nothing to undo');
    refreshShaderTransportLabel();
    refreshPresetTransportLabel();
  }

  function onPresetPrev() {
    settings.rememberLook('preset');
    presetManager.setActiveShader(settings.state.shader);
    presetManager.syncCurrentIndexForShader(settings.state.preset);
    presetManager.prev({ randomize: false });
    refreshPresetTransportLabel();
  }

  function onPresetNext() {
    settings.rememberLook('preset');
    presetManager.setActiveShader(settings.state.shader);
    presetManager.syncCurrentIndexForShader(settings.state.preset);
    presetManager.next({ randomize: false });
    refreshPresetTransportLabel();
  }

  function onShaderPrev() {
    settings.rememberLook('visual');
    settings.cycleShader(-1);
    refreshShaderTransportLabel();
  }

  function onShaderPick(id) {
    settings.rememberLook('visual');
    settings.openVisual(id);
    refreshShaderTransportLabel();
  }

  function onResetDefaults() {
    const changed = settings.resetToDefaults();
    showGamepadToast(changed ? 'Settings reset to defaults' : 'Settings are already at their defaults');
  }

  function onResetAll() {
    showGamepadToast(settings.resetAll() ? 'Everything reset · Ctrl+Z (⌘Z) brings it back' : 'Everything is already at its start value');
  }

  function onShaderNext() {
    settings.rememberLook('visual');
    settings.cycleShader(1);
    refreshShaderTransportLabel();
  }

  function onSavePreset() {
    const allValues = settings.getValues();
    const values = {};
    for (const [key, value] of Object.entries(allValues)) {
      if (key.startsWith('u')) values[key] = value;
    }

    const defaultName = presetManager.suggestSaveName();
    const input = window.prompt('Save preset as:', defaultName);
    if (input === null) return;

    let name = input.trim();
    if (!name) return;

    if (presetManager.isBuiltin(name)) {
      window.alert(`"${name}" is a built-in preset. Choose a different name.`);
      return;
    }

    let result = presetManager.saveCurrent({
      name,
      shader: settings.state.shader,
      values,
      scene: settings.sceneNow(),
      overwrite: false,
    });

    if (result?.error === 'builtin') return;

    if (result?.conflict) {
      const overwrite = window.confirm(
        `"${name}" already exists. Overwrite with current settings?`,
      );
      if (!overwrite) return;
      result = presetManager.saveCurrent({
        name,
        shader: settings.state.shader,
        values,
        scene: settings.sceneNow(),
        overwrite: true,
      });
    }

    if (!result || result.conflict || result.error) return;
    settings.adoptScene(result);

    settings.applyExternalState({
      values: result.values,
      presetName: result.name,
    });
    if (CAN_SAVE_TO_PROJECT) {
      // Running `npm run dev`: the preset went into presets/saved-presets.json.
      presetManager.lastPersist?.then((ok) => {
        if (ok) showGamepadToast(`Saved ${result.name} to the project's presets file`);
        else downloadPresetFile(result);
      });
    } else {
      downloadPresetFile(result);
    }
    settings.refreshPresetDropdown?.();
    refreshPresetTransportLabel();
  }

  const presetFileInput = document.createElement('input');
  presetFileInput.type = 'file';
  presetFileInput.accept = 'application/json,.json';
  presetFileInput.hidden = true;
  document.body.append(presetFileInput);

  function openPresetFile() {
    presetFileInput.value = '';
    presetFileInput.click();
  }

  function importPresetEntries(entries) {
    const imported = [];
    for (const entry of entries) {
      if (!SHADER_IDS.includes(entry.shader)) continue;
      let name = entry.name;
      if (presetManager.isBuiltin(name)) {
        const base = `${name} copy`;
        name = base;
        let n = 2;
        while (presetManager.isBuiltin(name) || presetManager.findIndexByName(name) >= 0) {
          name = `${base} ${n}`;
          n += 1;
        }
      }
      const saved = presetManager.saveCurrent({
        name,
        shader: entry.shader,
        values: entry.values,
        scene: entry.scene,
        overwrite: true,
      });
      if (saved && !saved.error && !saved.conflict) imported.push(saved);
    }
    return imported;
  }

  async function onUploadPresetFile(file) {
    if (!file) return;
    let entries = [];
    try {
      entries = presetsFromImport(JSON.parse(await file.text()));
    } catch {
      window.alert('That is not a preset file. Use one that was saved from this visualizer (it ends in .json).');
      return;
    }
    if (!entries.length) {
      window.alert('No presets found. Use a file saved from this visualizer.');
      return;
    }
    const imported = importPresetEntries(entries);
    if (!imported.length) {
      window.alert('None of those presets match a mode in this visualizer.');
      return;
    }
    const last = imported[imported.length - 1];
    presetManager.goToByName(last.name, {
      shader: last.shader,
      immediate: true,
      randomize: false,
    });
    settings.refreshPresetDropdown?.();
    refreshPresetTransportLabel();
    showGamepadToast(imported.length === 1 ? `Loaded ${last.name}` : `Loaded ${imported.length} presets`);
  }

  presetFileInput.addEventListener('change', () => {
    onUploadPresetFile(presetFileInput.files?.[0]);
  });
  document.addEventListener('lobby-upload-preset', openPresetFile);

  async function onShareLook() {
    const url = buildShareUrl({
      shader: settings.state.shader,
      presetName: settings.state.preset,
      values: settings.getValues(),
      scene: settings.sceneNow(),
    });
    // Phones have their own share sheet: straight to a message, AirDrop and so on.
    if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ title: 'Lobby Visualizer', url });
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return; // closed without sharing
      }
    }
    if (await copyText(url)) showGamepadToast('Link copied: open it anywhere to get this look');
  }

  /** Open a look shared with "Copy link to this look" (…/#look=…). */
  function applySharedLook(look) {
    if (!look || !SHADER_IDS.includes(look.shader)) return false;
    const known = presetManager.getPresetNames(look.shader);
    const presetName = known.includes(look.presetName) ? look.presetName : RENAMED_PRESETS[look.presetName];
    if (known.includes(presetName)) {
      presetManager.goToByName(presetName, { shader: look.shader, immediate: true, randomize: false });
    } else {
      presetManager.switchToShader(look.shader);
    }
    settings.applyExternalState({ shader: look.shader, values: look.values });
    // A link carries the layers of its look. One without any leaves the layers alone, as links always did.
    if (look.scene) settings.applyScene({ ...look.scene });
    settings.scenePreset = presetManager.currentPreset;
    refreshShaderTransportLabel();
    refreshPresetTransportLabel();
    return true;
  }
  document.addEventListener('lobby-share-look', onShareLook);

  function onRenamePreset() {
    const current = presetManager.currentPreset?.name;
    if (!presetManager.isSaved(current)) return;
    const input = window.prompt('Rename preset to:', current);
    if (input === null) return;
    const result = presetManager.renameSaved(current, input);
    if (result.error) window.alert(result.error);
    else if (result.preset) showGamepadToast(`Renamed to ${result.preset.name}`);
    refreshPresetTransportLabel();
  }

  function onDeletePreset() {
    const current = presetManager.currentPreset?.name;
    if (!presetManager.isSaved(current)) return;
    if (!window.confirm(`Delete your preset "${current}"? This can't be undone (a downloaded .json copy still works).`)) return;
    if (presetManager.deleteSaved(current)) showGamepadToast(`Deleted ${current}`);
    refreshPresetTransportLabel();
  }
  document.addEventListener('lobby-rename-preset', onRenamePreset);
  document.addEventListener('lobby-delete-preset', onDeletePreset);
  window.addEventListener('hashchange', () => applySharedLook(readShareHash()));
  document.addEventListener('lobby-shader-prev', onShaderPrev);
  document.addEventListener('lobby-shader-next', onShaderNext);
  document.addEventListener('lobby-shader-changed', () => refreshShaderTransportLabel());
  document.addEventListener('lobby-preset-next', onPresetNext);
  document.addEventListener('lobby-surprise', onSurprise);
  document.addEventListener('lobby-save-preset', onSavePreset);
  document.addEventListener('lobby-reset-all', onResetAll);
  document.addEventListener('lobby-drift-all', () => {
    const enabled = settings.toggleDriftAll();
    transport?.setDriftAllActive?.(enabled);
    phoneBar?.setDriftAllActive?.(enabled);
    if (enabled && settings.state.autoFew) settings.autoFewCtrl.setValue(false);
  });

  // ---- Auto, a few at a time (src/fewAtATime.js): on by its row in the menu, or for a Kiosk show ----
  const fewAtATime = new FewAtATime({
    specs: () => getSpecMap(settings.state.shader),
    own: () => SHADERS[settings.state.shader]?.uniforms ?? {},
    values: () => settings.state,
    visual: () => settings.state.shader,
    taken: (key) => settings.movesByItself(key) || settings.isPresetFolderLocked(settings.folderForPresetKey(key)),
    warm: (values) => visualizer.prepareLook(settings.state.shader, values, { glide: true }),
  });
  /** options: how many and how fast. When it stops, the sliders go back to where the preset had them. */
  function setFewAtATime(on, options) {
    if (fewAtATime.on) settings.applyDrift(fewAtATime.home());
    fewAtATime.setOn(on, options);
  }
  document.addEventListener('lobby-auto-few', () => {
    const on = Boolean(settings.state.autoFew);
    if (on && settings.isDriftAllEnabled()) document.dispatchEvent(new CustomEvent('lobby-drift-all')); // one or the other
    if (!show.vibe) setFewAtATime(on);
  });
  document.addEventListener('lobby-smooth', () => {
    presetManager.setSmoothTransitions(!presetManager.smoothTransitions);
  });
  presetManager.holdChange = (overdue) => settings.state.cycleOnBeat && musicMode.enabled && !visualizer.calm
    && waitForBeat(overdue, musicMode);
  document.addEventListener('lobby-autocycle', () => presetManager.setAutoCycle(!presetManager.autoCycle));

  const SHOW_PRESETS = 3; // of each visual, in a show
  const performance = {
    on: false,
    autoCycle: false,
    smooth: false,
    interval: 45,
    randomize: true,
    driftKeys: [],
    shown: 1, // how many presets of this visual have been on
    visual: null,
    left: new Map(), // the last preset it showed of each visual: the next round goes on from there
  };

  /** Bring the Performance overlay layer in, or put the layers back as they were before Performance mode. */
  function applyPerformanceOverlay(on) {
    if (!on) {
      if (performance.mixers) settings.restoreOwnLayers(performance.mixers);
      return;
    }
    if (settings.inScene) return; // this preset brings its own layers
    const first = settings.state.mixers?.[0];
    const shader = !first || first.shader === settings.state.shader
      ? SHADER_IDS.find((id) => id !== settings.state.shader)
      : undefined;
    settings.setFirstLayer({ on: true, shader, mix: (first?.mix ?? 0) < 5 ? 40 : undefined });
  }

  // Ticking or unticking "Performance overlay" while Performance mode is running takes effect at once.
  document.addEventListener('lobby-performance-overlay', () => {
    if (performance.on) applyPerformanceOverlay(Boolean(settings.state.performanceIncludeOverlay));
  });

  /**
   * In a show every visual lives one life (src/lifeCycle.js) while its three presets are on: it grows,
   * blooms, and is fading when the next visual comes. Looks people saved stay as they were saved.
   */
  function updateLifeShow() {
    const grows = performance.on && settings.state.performanceGrow !== false && !presetManager.currentPreset?.saved;
    // By the time of day a visual has as many looks as its line says (src/dayShow.js), and one life
    // for all of them, also in a look with a life of its own. A preview shows it grown.
    const item = followsVibe() ? vibePlan.item : dayPlan.item;
    const looks = item && !dayPlan.preview ? item.presets.length : SHOW_PRESETS;
    const seconds = looks * presetManager.cycleInterval; // a fade counts in this time
    const day = dayPlan.preview ? { whole: true, from: 0.36, minutes: 0.6 } : { whole: Boolean(item) };
    visualizer.lifeShow = grows ? { minutes: (seconds * 1.2) / 60, ...day } : null;
  }
  document.addEventListener('lobby-performance-grow', updateLifeShow);

  // ---- A show that follows the time of day (src/dayShow.js) ----
  const HEAVY = new Set(['spocks', 'flow', 'orb', 'tunnel', 'mirrors', 'blocks', 'cave', 'starspin', 'knot', 'gem', 'rain']);
  const skipsHeavy = () => (settings.state.liteMode || settings.state.performancePreset === 'lite')
    && settings.state.performanceSkipHeavy !== false;
  const builtinIndex = (visual, name) => presetManager.presets
    .findIndex((preset) => preset.shader === visual && preset.name === name && !preset.saved);
  const dayPlan = new DayPlan({
    playable: (visual, name) => !(skipsHeavy() && HEAVY.has(visual)) && builtinIndex(visual, name) >= 0,
  });
  const followsDay = () => Boolean(dayPlan.preview || (show.vibe ? show.vibe.moods.includes(BY_DAY) : settings.state.performanceDay));

  // ---- A Kiosk show with a vibe: a playlist from a few questions (src/vibes.js) ----
  const show = { vibe: null }; // null: nobody answered them, and the show goes as Performance does
  const presetIndex = (visual, name, saved) => presetManager.presets
    .findIndex((preset) => preset.shader === visual && preset.name === name && Boolean(preset.saved) === Boolean(saved));
  const vibePlan = new VibePlan({
    presetsOf: (visual, saved) => presetManager.getPresetsForShader(visual)
      .filter((preset) => Boolean(preset.saved) === saved && (saved || !preset.custom)).map(({ name }) => name),
    savedVisuals: () => [...new Set(presetManager.presets.filter(({ saved }) => saved).map(({ shader }) => shader))],
    playable: (visual, name, saved) => !(skipsHeavy() && HEAVY.has(visual)) && presetIndex(visual, name, saved) >= 0,
  });
  const followsVibe = () => Boolean(show.vibe) && !followsDay();
  const vibeSeconds = (vibe) => (settings.state.performanceInterval ?? 18) * answer(ENERGIES, vibe.energy).seconds;

  /** On to the next look of the playlist. False when there is nothing in it. */
  function nextVibeLook() {
    const next = vibePlan.next(presetManager.activeShader);
    if (!next) return false;
    if (next.visual !== presetManager.activeShader) presetManager.setActiveShader(next.visual);
    presetManager.dress = (values) => dressVibe(values, next);
    try {
      presetManager.goTo(presetIndex(next.visual, next.preset, next.saved), { immediate: next.first, randomize: false });
    } finally {
      presetManager.dress = null;
    }
    if (settings.state.performanceIncludeOverlay && !settings.inScene) applyPerformanceOverlay(true);
    return true;
  }

  /** Kiosk starts or stops: the answers of the questions, or null. Before Performance goes on, after it goes off. */
  function setVibe(vibe) {
    show.vibe = vibe;
    vibePlan.stop();
    if (!vibe) {
      setFewAtATime(Boolean(settings.state.autoFew));
      return;
    }
    vibePlan.start(vibe);
    const { voices } = answer(AUTOS, vibe.auto);
    setFewAtATime(voices > 0, { most: voices, phrase: answer(ENERGIES, vibe.energy).phrase });
  }

  /** On to the next look of this time of day. False when there is none: the show then goes on as usual. */
  function nextDayLook() {
    const next = dayPlan.next(presetManager.activeShader);
    if (!next) return false;
    const interval = dayPlan.preview ? PREVIEW_SECONDS : (settings.state.performanceInterval ?? 18) * next.part.pace;
    presetManager.cycleInterval = interval;
    settings.state.cycleInterval = interval;
    presetManager.dress = (values) => dress(values, next);
    if (next.visual !== presetManager.activeShader) presetManager.setActiveShader(next.visual);
    try {
      presetManager.goTo(builtinIndex(next.visual, next.preset), { immediate: next.first, randomize: false });
    } finally {
      presetManager.dress = null;
    }
    if (settings.state.performanceIncludeOverlay && !settings.inScene) applyPerformanceOverlay(true);
    return true;
  }

  /** Someone turned the switch while a show is running: it takes effect at once. */
  document.addEventListener('lobby-performance-day', () => {
    if (!performance.on || dayPlan.preview) return;
    dayPlan.stop();
    if (settings.state.performanceDay) {
      nextDayLook();
      return;
    }
    presetManager.cycleInterval = settings.state.performanceInterval ?? 18;
    settings.state.cycleInterval = presetManager.cycleInterval;
    performance.shown = 1;
    updateLifeShow();
  });

  const dayLabel = createDayLabel();
  let preview = null;

  /** A whole day in about two and a half minutes. Afterwards everything is as it was. */
  function setDayPreview(on) {
    if (on === Boolean(preview)) return;
    if (on) {
      preview = { wasOn: performance.on, undo: null };
      if (!performance.on) {
        settings.rememberLook('day preview');
        preview.undo = settings.undoStack.at(-1);
      }
      dayPlan.startPreview();
      if (performance.on) nextDayLook();
      else setPerformanceMode(true);
      preview.timer = setInterval(() => dayLabel.show(dayPlan.previewTime(presetManager.elapsed / PREVIEW_SECONDS)), 200);
    } else {
      const { wasOn, undo, timer } = preview;
      preview = null;
      clearInterval(timer);
      dayLabel.hide();
      dayPlan.stop();
      if (wasOn && performance.on) {
        if (!settings.state.performanceDay || !nextDayLook()) {
          presetManager.cycleInterval = settings.state.performanceInterval ?? 18;
          settings.state.cycleInterval = presetManager.cycleInterval;
          updateLifeShow();
        }
      } else {
        setPerformanceMode(false);
        // Not when they did something else meanwhile that they may want to keep.
        if (undo && settings.undoStack.at(-1) === undo) settings.undoLastChange();
      }
    }
    settings.setControlActive(settings.dayPreviewCtrl, on);
  }
  document.addEventListener('lobby-day-preview', () => setDayPreview(!preview));

  function setPerformanceMode(on) {
    if (!on && preview) setDayPreview(false);
    if (on === performance.on) return;
    performance.on = on;
    queueMicrotask(updateLifeShow); // when the interval below is set
    settings.performanceLive = on;
    presetManager.playOriginals = on;
    if (on) {
      setUserPaused(false);
      performance.autoCycle = presetManager.autoCycle;
      performance.smooth = presetManager.smoothTransitions;
      performance.interval = presetManager.cycleInterval;
      performance.randomize = presetManager.randomizeOnCycle;
      performance.shown = 1;
      performance.visual = presetManager.activeShader;
      performance.left.clear();
      performance.left.set(performance.visual, presetManager.currentPreset);
      presetManager.randomizeOnCycle = false;
      performance.mixers = settings.getOwnLayers();
      presetManager.cycleInterval = followsVibe() ? vibeSeconds(show.vibe) : settings.state.performanceInterval ?? 18;
      settings.state.cycleInterval = presetManager.cycleInterval;
      presetManager.setSmoothTransitions(true, { remember: false });
      if (settings.state.performanceIncludeOverlay) applyPerformanceOverlay(true);
      presetManager.setAutoCycle(true);
      // With a vibe, the sliders that move are chosen by src/fewAtATime.js.
      performance.driftKeys = show.vibe ? [] : settings.setPerformanceDrift(true);
      if (followsDay()) nextDayLook();
      else if (followsVibe()) nextVibeLook();
      if (!dayPlan.preview) showGamepadToast('Performance on');
    } else {
      dayPlan.stop();
      presetManager.randomizeOnCycle = performance.randomize;
      presetManager.cycleInterval = performance.interval;
      settings.state.cycleInterval = performance.interval;
      if (performance.mixers) {
        settings.restoreOwnLayers(performance.mixers);
        performance.mixers = null;
      }
      settings.setPerformanceDrift(false, performance.driftKeys);
      performance.driftKeys = [];
      presetManager.setSmoothTransitions(performance.smooth, { remember: false });
      presetManager.setAutoCycle(performance.autoCycle);
      showGamepadToast('Performance off');
    }
    settings.setControlActive(settings.performanceCtrl, on);
    settings.gui?.controllersRecursive?.().forEach((controller) => controller.updateDisplay());
  }

  let midi = null;
  function setInvert(on) {
    settings.state.uInvert = on ? 1 : 0;
    settings.ensureInvertRow();
    settings.handleValueChange();
    showGamepadToast(on ? 'Invert on' : 'Invert off');
  }

  const midiPlayer = createMidiPlayer({ settings, visualizer });
  const layoutParts = {
    settings,
    visualizer,
    player: midiPlayer,
    actions: {
      prevPreset: () => onPresetPrev(),
      nextPreset: () => onPresetNext(),
      prevVisual: () => onShaderPrev(),
      nextVisual: () => onShaderNext(),
      playPause: () => setUserPaused(!paused),
      invert: setInvert,
      performance: (on) => on !== performance.on && setPerformanceMode(on),
    },
  };
  const midiLayouts = [createLaunchkey(layoutParts), createMinilogue(layoutParts)];
  let lastMidiNoteAt = 0;

  function setMidiEnabled(on) {
    if (!midi) {
      midi = createMidiInput({
        layouts: midiLayouts,
        onNote(note, _velocity, down) {
          // While a mapping row is learning, the pad is assigned instead of acting.
          if (down && settings.noteIncomingMidi({ note })) return;
          const action = midiNoteAction(settings.midiMap, note);
          if (action === 'invert') {
            if (!down) return;
            setInvert(!(Number(settings.state.uInvert) > 0.5));
            return;
          }
          if (action === 'blackout') {
            visualizer.blackout = down;
            return;
          }
          if (action === 'strobe') {
            visualizer.strobe = down;
            return;
          }
          if (action === 'performance') {
            if (down) setPerformanceMode(!performance.on);
            return;
          }
          if (action === 'swap') {
            if (down) settings.swapOverlayLayers();
            return;
          }
          if (!down || action === 'none') return;
          if (action === 'pause') {
            setUserPaused(!paused);
            return;
          }
          const now = window.performance.now();
          if (now - lastMidiNoteAt < 120) return;
          lastMidiNoteAt = now;
          if (action === 'prev') onPresetPrev();
          else if (action === 'nextVisual') onShaderNext();
          else if (action === 'prevVisual') onShaderPrev();
          else onPresetNext();
        },
        onCc(cc, value) {
          if (settings.noteIncomingMidi({ cc })) return;
          const key = midiCcTarget(settings.midiMap, cc);
          if (key === 'overlayMix') {
            // MIDI fader drives layer 1's opacity fader.
            const mix = Math.round((value / 127) * 100);
            settings.setFirstLayer({ mix, ...(mix > 0 ? { on: true } : {}) });
            settings.showMidiChange(`Overlay mix: ${mix}`, settings.mixerFaders?.layerItems()[0]?.el, settings.overlayFolder);
            return;
          }
          if (key) settings.setFromMidi(key, value / 127);
          else settings.showMidiChange(`Knob CC ${cc}: not mapped`);
        },
        onStatus(message) {
          showGamepadToast(message);
        },
      });
    }
    if (on && !midi.enabled) {
      // start() waits for the browser's MIDI permission, so show the state once it settles.
      midi.start().then(() => settings.setMidiActive(midi.enabled));
    } else if (!on && midi.enabled) midi.stop();
    settings.setMidiActive(midi.enabled);
  }

  document.addEventListener('lobby-performance', () => setPerformanceMode(!performance.on));
  document.addEventListener('lobby-fullscreen', () => toggleFullscreen());

  // ---- For someone who plays it live: tap the beat, a second screen, a clip ----
  const tempo = createTapTempo();
  function tapTempo() {
    const bpm = tempo.tap();
    settings.followTap(bpm);
    showGamepadToast(bpm ? `Beat: ${Math.round(bpm)} a minute${tempo.count < 4 ? ' · keep tapping' : ''}` : 'Keep tapping in time with the music');
  }
  document.addEventListener('lobby-tap-tempo', tapTempo);

  const secondScreen = createSecondScreen({
    canvas: visualizer.renderer.domElement,
    overlay: document.getElementById('overlay'),
    onChange: (on) => {
      settings.setOutput({ screen: on });
      updateRunState();
    },
  });
  document.addEventListener('lobby-second-screen', () => {
    if (!secondScreen.toggle()) showGamepadToast('The browser blocked the window. Allow pop-ups for this page and press again');
  });

  const clipBadge = document.createElement('button');
  clipBadge.id = 'clip-badge';
  clipBadge.type = 'button';
  clipBadge.hidden = true;
  clipBadge.title = 'Stop and save the clip';
  document.body.appendChild(clipBadge);
  const clipRecorder = createClipRecorder({
    canvas: visualizer.renderer.domElement,
    getName: () => `${getShaderLabel(settings.state.shader)} ${new Date().toLocaleString('sv').replaceAll(':', '.')}`,
    onChange: ({ on, seconds, saved, failed }) => {
      const time = clipTime(seconds ?? 0);
      settings.setOutput({ clip: on ? time : null });
      clipBadge.hidden = !on;
      clipBadge.textContent = `● ${time}`;
      if (saved) showGamepadToast(`Clip saved in Downloads: ${saved}`);
      if (failed) showGamepadToast('This browser could not record the clip');
    },
  });
  const toggleClip = () => clipRecorder.toggle();

  // ---- Make a mix video: a recorded mix, the picture that follows it, and the names of the songs ----
  const mixVideo = isBackgroundMode() ? null : createMixVideo({
    canvas: visualizer.renderer.domElement,
    overlay: document.getElementById('overlay'),
    onListen: () => settings.followMix(),
    onLeave: () => settings.leaveMix(),
    onShape: (size) => visualizer.setVideoSize(size),
    onRecording: () => updateRunState(),
    play: () => setUserPaused(false),
    toast: (words) => showGamepadToast(words),
  });
  musicMode.openMixEar = () => {
    const ear = mixVideo?.openEar();
    if (!ear) mixVideo?.open();
    return ear;
  };
  document.addEventListener('lobby-mix-video', () => mixVideo?.open());
  document.addEventListener('lobby-record-clip', toggleClip);
  clipBadge.addEventListener('click', toggleClip);
  document.addEventListener('lobby-kiosk', () => toggleKiosk());
  document.addEventListener('lobby-midi', () => setMidiEnabled(!midi?.enabled));
  document.addEventListener('lobby-midi-layout', () => midi?.refresh());
  document.addEventListener('lobby-midi-on', () => setMidiEnabled(true));
  document.addEventListener('lobby-tutorial', () => toggleTutorial());
  document.addEventListener('lobby-help', () => helpMode?.toggle());

  // ---- Instrument mode (I) and the key list (/) ----
  const instrument = createInstrumentMode({
    getPresetNames: () => presetManager.getPresetNames(settings.state.shader),
    playPreset: (name) => {
      presetManager.setActiveShader(settings.state.shader);
      presetManager.goToByName(name, { shader: settings.state.shader, immediate: true, randomize: false });
      refreshPresetTransportLabel();
    },
    onRipple: (x, y) => {
      visualizer.addRipple(x, y);
      ownSound?.click({ x, y: 0.5 * y + 0.45 * x }); // up the keyboard and to the right is higher
    },
    onToast: showGamepadToast,
    onChange: (on) => {
      settings.setControlActive(settings.instrumentCtrl, on);
      keysHelp.refresh();
    },
  });
  const keysHelp = createKeyboardHelp({
    getInstrument: () => ({
      on: instrument.on,
      map: instrument.keyMap(),
      visual: getShaderLabel(settings.state.shader),
    }),
  });
  // One help screen at a time: opening the key list closes the tutorial, and the other way round.
  function toggleKeysHelp() {
    tutorial.close();
    keysHelp.toggle();
  }
  function toggleTutorial() {
    keysHelp.close();
    tutorial.toggle();
  }
  document.addEventListener('lobby-keys-help', toggleKeysHelp);
  document.addEventListener('lobby-instrument', () => instrument.toggle());

  function refreshPresetTransportLabel() {
    presetManager.setActiveShader(settings.state.shader);
    presetManager.syncCurrentIndexForShader(settings.state.preset);
    const { current, total } = presetManager.getPresetPosition(settings.state.shader);
    transport?.setPresetLabel?.(current, total);
    phoneBar?.setPresetLabel?.(current, total);
  }

  let phoneBar = null;

  const transport = mountTransportBar(settings.gui.domElement, {
    getShaderLabel: () => getShaderLabel(settings.state.shader),
    getShaderChoices,
    getShaderId: () => settings.state.shader,
    onShaderPick,
    getPresetLabel: () => {
      const { current, total } = presetManager.getPresetPosition(settings.state.shader);
      return total > 0 ? `${current}/${total}` : '—';
    },
    getDriftAll: () => settings.isDriftAllEnabled(),
    onDriftAllToggle: () => {
      const enabled = settings.toggleDriftAll();
      transport?.setDriftAllActive?.(enabled);
      phoneBar?.setDriftAllActive?.(enabled);
    },
    getAutoCycle: () => presetManager.autoCycle,
    onAutoCycleToggle: () => presetManager.setAutoCycle(!presetManager.autoCycle),
    getSmoothTransitions: () => presetManager.smoothTransitions,
    onSmoothTransitionsToggle: () =>
      presetManager.setSmoothTransitions(!presetManager.smoothTransitions),
    onShaderPrev,
    onShaderNext,
    onPresetPrev,
    onPresetNext,
    onPlayPauseToggle: () => setUserPaused(!userPaused),
    onSoundToggle: toggleSound,
    onResetDefaults,
    onUndo,
    onSave: onSavePreset,
    onUpload: openPresetFile,
    onInfo: () => toggleTutorial(),
    onHelpToggle: () => helpMode?.toggle(),
  });

  // ---- Phone motion: tilt, move and shake (src/phoneMotion.js) ----
  // Not behind another website: there it would ask that site's visitors for their sensors.
  const phoneMotion = canUsePhoneMotion() && !isBackgroundMode()
    ? new PhoneMotion(settings.state, { onShake })
    : null;
  visualizer.phoneMotion = phoneMotion;

  function onShake(choice) {
    if (visualizer.calm || choice === 'nothing' || document.hidden) return;
    navigator.vibrate?.(30);
    if (choice === 'preset') onPresetNext();
    else if (choice === 'colors') chaos.color();
    else for (let i = 0; i < 5; i += 1) visualizer.addRipple(0.1 + Math.random() * 0.8, 0.1 + Math.random() * 0.8);
  }

  function showPhoneMotion(on) {
    settings.state.phoneMotion = on;
    settings.phoneMotionCtrl?.updateDisplay();
    phoneBar?.setMotionActive?.(on);
  }

  /** remembered: turned on at an earlier visit, so say nothing and, on an iPhone, wait for the first tap. */
  async function setPhoneMotion(on, { remembered = false } = {}) {
    if (!phoneMotion) return;
    showPhoneMotion(on);
    if (!remembered) savePhoneMotion(settings.state);
    if (!on) {
      phoneMotion.stop();
      if (!remembered) showGamepadToast('Phone motion off');
      return;
    }
    const answer = await phoneMotion.start();
    if (!settings.state.phoneMotion) {
      phoneMotion.stop(); // turned off again while the phone was asking
      return;
    }
    if (answer === 'later' && remembered) {
      document.addEventListener('click', () => {
        if (settings.state.phoneMotion) setPhoneMotion(true, { remembered: true });
      }, { once: true, capture: true });
      return;
    }
    if (answer !== 'on') {
      showPhoneMotion(false);
      savePhoneMotion(settings.state);
      showGamepadToast('No access to the motion sensors. Close this page, open it again and choose Allow');
      return;
    }
    if (!remembered) showGamepadToast('Tilt the phone to look around, shake it for something new');
    setTimeout(() => {
      if (!phoneMotion.listening || phoneMotion.heard || document.hidden) return;
      phoneMotion.stop();
      showPhoneMotion(false);
      if (!remembered) showGamepadToast('This device sends no motion to web pages');
    }, 2500);
  }
  settings.onPhoneMotionChange = (on) => setPhoneMotion(on);

  phoneBar = mountMobileBar({
    onMotionToggle: phoneMotion ? () => setPhoneMotion(!settings.state.phoneMotion) : null,
    getShaderLabel: () => getShaderLabel(settings.state.shader),
    getShaderChoices,
    getShaderId: () => settings.state.shader,
    onShaderPick,
    getPresetLabel: () => {
      const { current, total } = presetManager.getPresetPosition(settings.state.shader);
      return total > 0 ? `${current}/${total}` : '—';
    },
    getDriftAll: () => settings.isDriftAllEnabled(),
    onDriftAllToggle: () => {
      const enabled = settings.toggleDriftAll();
      transport?.setDriftAllActive?.(enabled);
      phoneBar?.setDriftAllActive?.(enabled);
    },
    getAutoCycle: () => presetManager.autoCycle,
    onAutoCycleToggle: () => presetManager.setAutoCycle(!presetManager.autoCycle),
    getSmoothTransitions: () => presetManager.smoothTransitions,
    onSmoothTransitionsToggle: () =>
      presetManager.setSmoothTransitions(!presetManager.smoothTransitions),
    onShaderPrev,
    onShaderNext,
    onPresetPrev,
    onPresetNext,
    onPlayPauseToggle: () => setUserPaused(!userPaused),
    onSoundToggle: toggleSound,
    onUndo,
    onSave: onSavePreset,
    onUpload: openPresetFile,
    onInfo: () => toggleTutorial(),
    onHide: () => setUiHidden(true),
    onShow: () => setUiHidden(false),
    onSettingsToggle: () => {
      if (settings.visible) settings.setVisible(false);
      else showMenu();
    },
    onHelpToggle: () => helpMode?.toggle(),
  });

  const helpMode = mountHelpMode(
    [settings.gui.domElement, phoneBar?.element].filter(Boolean),
    [transport?.help, phoneBar?.help],
  );

  function setUiHidden(hidden) {
    uiHidden = Boolean(hidden);
    document.body.classList.toggle('ui-hidden', uiHidden);
    if (document.body.classList.contains('phone-ui')) {
      if (uiHidden) settings.setVisible(false);
      phoneBar?.setBarVisible?.(!uiHidden);
    } else {
      settings.setVisible(!uiHidden);
      phoneBar?.setBarVisible?.(true);
    }
    if (!hintHidden) {
      hint.classList.toggle('hidden', uiHidden);
    }
    measurePhoneBar();
  }

  settings.onDriftStateChange = () => {
    const enabled = settings.isDriftAllEnabled();
    transport?.setDriftAllActive?.(enabled);
    phoneBar?.setDriftAllActive?.(enabled);
  };

  function flashTransport(id) {
    transport?.flashControl?.(id);
    phoneBar?.flashControl?.(id);
    // Whichever bar is on screen shows the click effect (a hidden button plays nothing).
    settings.clickEffects.play(transport?.[id]);
    settings.clickEffects.play(phoneBar?.[id]);
  }

  function refreshGamepadLabels() {
    refreshShaderTransportLabel();
    refreshPresetTransportLabel();
  }

  const chaos = createGamepadChaos({
    presetManager,
    settings,
    onRefreshLabels: refreshGamepadLabels,
    onToast: showGamepadToast,
  });

  const psyche = createGamepadPsyche({
    settings,
    onToast: showGamepadToast,
  });

  const gamepad = createGamepadController(
    {
      shaderPrev: () => {
        flashTransport('shaderPrev');
        onShaderPrev();
      },
      shaderNext: () => {
        flashTransport('shaderNext');
        onShaderNext();
      },
      psycheUp: () => psyche.adjustVertical(1),
      psycheDown: () => psyche.adjustVertical(-1),
      psycheLess: () => psyche.adjustHorizontal(-1),
      psycheMore: () => psyche.adjustHorizontal(1),
      sticks: (left, right, seconds) => psyche.adjustSticks(left, right, seconds),
      presetNext: () => {
        flashTransport('presetNext');
        onPresetNext();
      },
      toggleSettings: () => settings.toggleVisible(),
      toggleFullscreen,
      menuNavigateUp: () => settings.gamepadNavigate(-1),
      menuNavigateDown: () => settings.gamepadNavigate(1),
      menuAdjustLeft: (repeating) => settings.gamepadAdjust(-1, repeating),
      menuAdjustRight: (repeating) => settings.gamepadAdjust(1, repeating),
      menuRandom: () => settings.gamepadRandomizeFocused(),
      chaosNewPreset: () => chaos.motion(),
      chaosFullShuffle: () => chaos.preset(),
      chaosJumpPreset: () => chaos.structure(),
      chaosPartyBurst: () => chaos.party(),
      chaosRandomizeSliders: () => chaos.color(),
    },
    { isMenuMode: () => settings.isGamepadMenuActive() },
  );

  function refreshShaderTransportLabel(shaderId = settings.state.shader) {
    const label = getShaderLabel(shaderId);
    transport?.setShaderLabel?.(label);
    phoneBar?.setShaderLabel?.(label);
  }

  const surprise = createSurprise();

  /** Surprise me: another visual, one of its presets and other colors. One undo brings the old look back. */
  function onSurprise() {
    const skipHeavy = skipsHeavy();
    const next = surprise({
      visuals: SHOW_IDS().filter((id) => !(skipHeavy && HEAVY.has(id))),
      now: presetManager.activeShader,
      presetsOf: (id) => presetManager.getShaderPresetIndices(id).map((index) => presetManager.presets[index]),
    });
    if (!next) return;
    settings.rememberLook('surprise');
    settings.openVisual(next.visual);
    if (next.palette !== null) presetManager.dress = (values) => ({ ...values, uPalette: next.palette });
    try {
      presetManager.goTo(presetManager.presets.indexOf(next.preset), { immediate: true, randomize: false });
    } finally {
      presetManager.dress = null;
    }
    refreshGamepadLabels();
    showGamepadToast(`${getShaderLabel(next.visual)} · ${next.preset.name}`);
  }

  /** The next visual of the show and which of its presets: { nextId, index, list }. Null when there is no other one. */
  function afterThisVisual() {
    const skipHeavy = skipsHeavy();
    const pool = SHOW_IDS().filter((id) => !(skipHeavy && HEAVY.has(id)));
    const list = pool.length ? pool : SHADER_IDS;
    const idx = Math.max(0, list.indexOf(presetManager.activeShader));
    const nextId = list[(idx + 1) % list.length];
    if (nextId === presetManager.activeShader) return null;
    // Its first presets the first time, and the ones after those when it comes round again: whoever
    // sits in a lobby all day sees them all.
    const own = presetManager.getShaderPresetIndices(nextId);
    const last = own.indexOf(presetManager.presets.indexOf(performance.left.get(nextId)));
    return { nextId, index: own[(last + 1) % own.length], list };
  }

  /** Goes on to the next visual of the show. False when there is no other one. */
  function nextPerformanceVisual() {
    const next = afterThisVisual();
    if (!next) return false;
    const { nextId, index, list } = next;
    presetManager.setActiveShader(nextId);
    presetManager.goTo(index, { immediate: true, randomize: false });
    if (settings.state.performanceIncludeOverlay && !settings.inScene) {
      const layer = list.find((id) => id !== nextId) || nextId;
      settings.setFirstLayer({ shader: layer });
    }
    return true;
  }
  // Three presets, each for its full time, and on to the next visual instead of a fourth.
  presetManager.nextInCycle = () => {
    if (!performance.on) return false;
    if (followsVibe() && nextVibeLook()) return true;
    if (followsDay()) {
      if (nextDayLook()) return true;
      if (preview) {
        setDayPreview(false); // the day is over
        return true;
      }
    }
    return performance.shown >= SHOW_PRESETS && nextPerformanceVisual();
  };

  /** Shortly before the show goes to another look: have that look built already, so it starts without a hitch. */
  let warmedFor = null;
  function warmUpNext() {
    const early = Math.min(4, presetManager.cycleInterval / 2);
    if (!performance.on || presetManager.cycleInterval - presetManager.elapsed > early) return;
    if (warmedFor === presetManager.currentPreset) return;
    warmedFor = presetManager.currentPreset;
    if (followsVibe()) {
      const coming = vibePlan.peek(presetManager.activeShader);
      const preset = coming && presetManager.presets[presetIndex(coming.visual, coming.preset, coming.saved)];
      if (preset) visualizer.prepareLook(coming.visual, dressVibe(presetManager.buildState(preset, false).values, coming), { glide: !coming.first });
      return;
    }
    const next = followsDay() ? dayPlan.peek(presetManager.activeShader) : null;
    if (next) {
      const preset = presetManager.presets[builtinIndex(next.visual, next.preset)];
      if (preset) visualizer.prepareLook(next.visual, dress(presetManager.buildState(preset, false).values, next), { glide: !next.first });
      return;
    }
    const other = performance.shown >= SHOW_PRESETS ? afterThisVisual() : null;
    if (other) visualizer.prepareLook(other.nextId, presetManager.buildState(presetManager.presets[other.index], false).values);
    if (performance.shown >= SHOW_PRESETS) return;
    const own = presetManager.getShaderPresetIndices(presetManager.activeShader);
    const after = own[(own.indexOf(presetManager.currentIndex) + 1) % own.length];
    if (after !== undefined) visualizer.prepareLook(presetManager.activeShader, presetManager.buildState(presetManager.presets[after], false).values, { glide: true });
  }

  presetManager.subscribe((event, detail) => {
    if (event === 'autoCycleChanged') {
      transport?.setAutocycleActive?.(detail.enabled);
      phoneBar?.setAutocycleActive?.(detail.enabled);
    }
    if (event === 'smoothTransitionsChanged') {
      transport?.setSmoothTransitionsActive?.(detail.enabled);
      phoneBar?.setSmoothTransitionsActive?.(detail.enabled);
    }
    if (event === 'activeShaderChanged') {
      refreshShaderTransportLabel(detail.shader);
      // On the way to another visual the menu is still on the old one, and this label goes by the
      // menu: it would turn the switch back. The preset that follows updates it.
      if (detail.shader === settings.state.shader) refreshPresetTransportLabel();
      if (performance.on && !show.vibe) {
        performance.driftKeys.push(...settings.setPerformanceDrift(true));
      }
    }
    if (performance.on && (event === 'transitionStart' || event === 'preset')) {
      const visual = presetManager.activeShader;
      performance.shown = visual === performance.visual ? performance.shown + 1 : 1;
      performance.visual = visual;
      performance.left.set(visual, detail.to ?? detail.preset);
    }
    if (
      event === 'preset' ||
      event === 'transitionStart' ||
      event === 'transitionEnd' ||
      event === 'presetsChanged' ||
      event === 'presetSaved'
    ) {
      // On the way to another visual the menu is still on the old one, and the label goes by the menu:
      // it would put the old preset back.
      if (presetManager.activeShader === settings.state.shader) refreshPresetTransportLabel();
      else queueMicrotask(refreshPresetTransportLabel);
      updateLifeShow();
    }
  });

  refreshShaderTransportLabel();
  refreshPresetTransportLabel();

  let uiHidden = false;
  let hintHidden = false;
  const notepadPanel = document.getElementById('notepad-panel');

  function applyPresetState(
    { shader, values, display },
    presetName,
    { updateGui = true, changeShader = false, syncSmooth = false, clearTrails = true, fade = 0 } = {},
  ) {
    // A preset starts in the middle; an undone look goes back to where it was dragged.
    values = settings.withoutLockedPresetValues({ ...values, uPanX: 50, uPanY: 50, ...settings.takeUndoPan() });
    if (settings.isPresetFolderLocked('Global')) {
      values.uPanX = settings.state.uPanX;
      values.uPanY = settings.state.uPanY;
    }
    visualizer.dissolve(fade);
    visualizer.endSmoothChanges({ pictureToo: clearTrails && !fade });
    visualizer.straighten();
    const trailSettings = {
      motionTrails: settings.state.motionTrails,
      trailsNeverDecay: settings.state.trailsNeverDecay,
    };
    if (changeShader && shader) {
      visualizer.setShader(shader, { ...values, ...trailSettings });
      presetManager.setActiveShader(shader);
    }
    visualizer.applyValues({ ...values, ...trailSettings }, { syncSmooth });
    if (clearTrails) {
      visualizer.clearTrailBuffers();
      visualizer.deep.home();
    }
    if (updateGui) {
      settings.applyExternalState({
        ...(changeShader && shader ? { shader } : {}),
        values,
        presetName,
        display,
      });
    } else if (display) {
      settings.applyDisplaySettings(display);
    }
  }

  // The first picture. Any visual's id will do here. A phone gets something with a clear shape that is light
  // to draw. The background of a website still starts on Flow Field, so those sites stay as they are.
  const PHONE_STARTS_ON = 'mandala';
  const COMPUTER_STARTS_ON = 'skygarden';
  if (!isBackgroundMode()) {
    const startsOn = isPhoneLayout() ? PHONE_STARTS_ON : COMPUTER_STARTS_ON;
    presetManager.setActiveShader(startsOn);
    [presetManager.currentIndex] = presetManager.getShaderPresetIndices(startsOn);
  }
  applyPresetState(
    {
      shader: presetManager.currentPreset.shader,
      values: { ...presetManager.currentPreset.values },
    },
    presetManager.currentPreset.name,
    { changeShader: true },
  );
  refreshPresetTransportLabel(); // the toolbar was made before this visual was picked

  if (settings.state.liteMode) {
    settings.setLiteMode(true, { silent: true, skipSave: true, init: true });
  }

  window.addEventListener('storage', (event) => {
    if (event.key !== LITE_MODE_KEY || event.newValue == null) return;
    settings.setLiteMode(event.newValue === 'true', { silent: true, skipSave: true });
  });

  presetManager.subscribe((event, detail) => {
    if (event === 'transitionStart' || event === 'preset') fewAtATime.forget();
    if (event === 'transitionStart') {
      const values = settings.withoutLockedPresetValues(detail.toState.values);
      // Shapes and other choices change right away: blend them over instead of a jump.
      const choices = settings.choiceChanges(values);
      visualizer.dissolve(dissolveSeconds(presetManager.transitionDuration / 2));
      visualizer.restartClock();
      if (choices.length) {
        visualizer.applyValues({ ...visualizer.values, ...Object.fromEntries(choices.map((key) => [key, values[key]])) });
        for (const key of choices) visualizer.jumpTo(key);
      }
      // The colors mix during the whole change (unless the Colors section is locked).
      const { uPalette } = values;
      if (uPalette !== undefined) visualizer.fadePalette(settings.state.uPalette, uPalette, presetManager.transitionDuration);
      settings.applyScene(detail.to, { again: Boolean(detail.reset) });
    }
    if (event === 'transitionEnd') {
      // No syncSmooth: the picture is still a little behind the sliders, and glides the last bit.
      applyPresetState(
        { values: detail.values, display: detail.preset?.display },
        detail.preset.name,
        { clearTrails: false },
      );
      settings.driftFromHere();
    }
    if (event === 'preset') {
      const shader = detail.shader ?? detail.preset.shader;
      const changeShader = Boolean(shader && shader !== settings.state.shader);
      // Presets played at once (Instrument mode, undo) get a short blend.
      const fade = detail.fade ?? (changeShader ? visualizer.fadeSeconds() : Math.min(0.6, visualizer.fadeSeconds()));
      if (detail.fade) visualizer.restartClock();
      applyPresetState(
        { shader, values: detail.values, display: detail.display },
        detail.preset.name,
        {
          syncSmooth: true,
          changeShader,
          fade,
        },
      );
      settings.applyScene(detail.preset, { again: Boolean(detail.reset) });
      settings.driftFromHere();
      if (musicMode.enabled) {
        musicMode.captureBaseline(settings.getValues());
        musicMode.currentShader = settings.state.shader;
      }
    }
    if (event === 'transitionEnd' && musicMode.enabled) {
      musicMode.captureBaseline(settings.getValues());
      musicMode.currentShader = settings.state.shader;
    }
  });

  // ---- Pause when not active ----
  // The loop always stops when the tab is hidden (browsers throttle it anyway).
  // With "Pause when not active" on, it also stops when the window loses focus,
  // e.g. you clicked into your code editor. Off = keeps running on a second screen.
  let rafId = 0;
  let paused = false;
  let userPaused = false; // the pause button in the menu bar
  // Keep the lobby screen from sleeping while it runs. A website's visitors keep their own sleep setting.
  const wakeLock = isBackgroundMode() ? { held: false, setActive() {} } : createWakeLock();
  const pausedBadge = document.createElement('div');
  pausedBadge.id = 'paused-badge';
  pausedBadge.addEventListener('click', () => setUserPaused(false));
  pausedBadge.hidden = true;
  document.body.appendChild(pausedBadge);

  function shouldRun() {
    if (userPaused || document.hidden) return false;
    if (settings.state.pauseWhenInactive && !document.hasFocus() && !secondScreen.on && !mixVideo?.recording) return false;
    return true;
  }

  function updateRunState() {
    const run = shouldRun();
    if (run && paused) {
      paused = false;
      musicMode.setPaused(false);
      mixVideo?.setPaused(false);
      ownSound?.setPaused(false);
      wakeLock.setActive(true);
      visualizer.clock.getDelta(); // skip the time that passed while paused
      if (!rafId) rafId = requestAnimationFrame(tick);
    } else if (!run && !paused) {
      paused = true;
      musicMode.setPaused(true);
      mixVideo?.setPaused(true);
      ownSound?.setPaused(true);
      wakeLock.setActive(false); // a paused picture doesn't need to keep the screen on
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    pausedBadge.hidden = !paused || document.hidden;
    pausedBadge.textContent = userPaused ? 'Paused · press here to play' : 'Paused · click to resume';
    // At the bottom and clickable when you pressed pause, so it doesn't cover the frozen picture.
    pausedBadge.classList.toggle('is-user', userPaused);
  }

  // ---- Pause / play button ----
  // Nothing is drawn while paused, so a change (slider, preset, visual, MIDI...) could not be
  // seen. A light check a few times a second notices one and starts playing again.
  let pauseWatch = 0;
  const lookNow = () => JSON.stringify([settings.state, settings.isDriftAllEnabled(), settings.rangeDrift.on, settings.rangeDrift.ranges, settings.creeps.size]);

  function setUserPaused(on) {
    if (on === userPaused) return;
    userPaused = on;
    clearInterval(pauseWatch);
    if (on) {
      const look = lookNow();
      pauseWatch = setInterval(() => {
        if (lookNow() !== look) setUserPaused(false);
      }, 200);
    }
    transport?.setPaused(on);
    phoneBar?.setPaused(on);
    updateRunState();
  }

  // Presets that fade in, and auto-play, only change the settings once drawing restarts.
  presetManager.subscribe((event, detail) => {
    if (event === 'transitionStart' || event === 'preset' || (event === 'autoCycleChanged' && detail.enabled)) {
      setUserPaused(false);
    }
  });
  // Resizing the window wipes the canvas: draw the frozen picture once at the new size.
  visualizer.onLateResize = () => {
    if (userPaused && !document.hidden) visualizer.render();
  };

  document.addEventListener('visibilitychange', updateRunState);
  window.addEventListener('blur', updateRunState);
  window.addEventListener('focus', updateRunState);
  settings.onPauseWhenInactiveChange = updateRunState;

  let perfFrames = 0;
  let perfAccum = 0;
  const autoQuality = new AutoQuality();
  // The quality check measures the plain speed, so there it is only on when a test asks for it.
  let autoQualityAllowed = !new URLSearchParams(window.location.search).has('qa');

  /** Draw as many pixels as this device can keep up with (src/autoQuality.js). */
  function updateAutoQuality() {
    autoQuality.enabled = autoQualityAllowed && settings.autoQualityOn;
    const layers = visualizer.overlayLayers.filter((layer) => layer.enabled).map((layer) => layer.shaderId);
    const scale = autoQuality.frame([visualizer.currentShaderId, ...layers].join('+'), visualizer.frameSeconds);
    if (scale === visualizer.autoScale) return;
    visualizer.setAutoScale(scale);
    document.body.classList.toggle('save-power', scale < 1); // see index.html
  }

  // Phones with a 120 Hz screen would draw 120 pictures a second: twice the heat and battery for
  // a difference nobody sees here. Every other one is enough. (90 Hz screens draw them all.)
  const touchDevice = window.matchMedia('(pointer: coarse)').matches;
  const SHORTEST_FRAME = 10.5; // ms
  let lastTick = 0;
  const overlayMusic = { on: false, values: {}, bands: null }; // what moving text and logos hear
  const backgroundOnly = isBackgroundMode();

  function tick(now = window.performance.now()) {
    rafId = 0;
    if (paused) return;
    if (touchDevice && now - lastTick < SHORTEST_FRAME) {
      rafId = requestAnimationFrame(tick);
      return;
    }
    lastTick = now;
    settings.pushOverlay(musicMode);
    const dt = visualizer.render();
    mixVideo?.update();
    updateAutoQuality();
    midiPlayer.update(Math.min(visualizer.frameSeconds, 0.2)); // real time: on a slow screen a pad's effect must not hang on
    perfFrames += 1;
    // The real time: dt stops at 0.05, which would show a very slow picture as 20 fps.
    perfAccum += visualizer.frameSeconds;
    if (perfAccum >= 0.5) {
      const fps = perfFrames / perfAccum;
      settings.notePerf(fps, 1000 / Math.max(fps, 0.01));
      perfFrames = 0;
      perfAccum = 0;
    }

    const shader = settings.state.shader;
    const shaderChanged = shader !== visualizer.currentShaderId;

    visualizer.audioBeat = musicMode.enabled ? (musicMode.smoothed.beat || 0) : 0;
    textOverlay.setBeat(visualizer.calm ? 0 : visualizer.audioBeat);

    if (musicMode.enabled && !presetManager.isTransitioning) {
      musicMode.currentShader = shader;
      musicMode.driftManager = driftManager;
      musicMode.getLiveValues = () => settings.getValues();
      musicMode.update(dt);
      settings.refreshMusicMeters();
    }
    visualizer.updateSpectrum(dt, musicMode.enabled ? musicMode : null);

    const driftValues = !presetManager.isTransitioning && driftManager.active
      ? driftManager.update(dt, settings.getValues())
      : null;
    const rangeValues = presetManager.isTransitioning ? null : settings.moveRanges(dt);
    const creepValues = settings.moveCreeps(dt, presetManager.isTransitioning);
    const fewValues = presetManager.isTransitioning ? null : fewAtATime.update(dt, { calm: visualizer.calm });
    if (driftValues || rangeValues || creepValues || fewValues) {
      // The two handles win from a drift square, and an arrow that someone clicked wins from both.
      settings.applyDrift({ ...fewValues, ...driftValues, ...rangeValues, ...creepValues });
    }

    logoPack.update(dt);
    if (!backgroundOnly) {
      overlayMusic.on = musicMode.enabled;
      Object.assign(overlayMusic.values, musicMode.smoothed, { beat: musicMode.beatEnv }); // the beat itself, not its smooth meter
      overlayMusic.bands = visualizer.spectrum.bands;
      textOverlay.setMusic(overlayMusic, visualizer.calm);
      logoFx.update(visualizer.frameSeconds, {
        music: overlayMusic, calmNow: visualizer.calm, scale: logoOverlay.getScale(), opacity: logoOverlay.getOpacity(),
      });
    }

    warmUpNext();
    const transition = presetManager.update(dt);

    // Collecting every setting takes a while on a slow phone, so only when something needs them.
    if (shaderChanged) {
      const values = presetManager.isTransitioning ? transition.values : settings.getValues();
      visualizer.setShader(shader, values);
      visualizer.applyValues(values);
    } else if (presetManager.isTransitioning) {
      visualizer.applyValues(settings.withoutLockedPresetValues(transition.values));
    }

    if (presetManager.isTransitioning) {
      settings.syncGuiValues(transition.values);
      settings.state.preset = presetManager.currentPreset.name;
      settings.presetController?.updateDisplay();
      refreshPresetTransportLabel();
    }

    gamepad.update();
    secondScreen.update();

    rafId = requestAnimationFrame(tick);
  }

  // What a first-time visitor needs most: how to open the menu and get help. (M moves the
  // menu, H hides the menu and the frame-rate line, K starts the lobby show.)
  const desktopHint = 'Space · menu  |  ? · help  |  / · all keys  |  F · full screen  |  K · lobby show';
  const phoneHint = 'Swipe to turn  ·  two fingers to move, pinch to zoom  ·  tap Settings (or double-tap) for every option';

  function isPhoneLayout() {
    const narrow = window.matchMedia('(max-width: 768px)').matches;
    const veryNarrow = window.matchMedia('(max-width: 560px)').matches;
    const touchPrimary = window.matchMedia('(hover: none), (pointer: coarse)').matches;
    const mouseDesktop = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    // Mouse / trackpad browsers keep the lobby menu unless the window is phone-narrow.
    if (mouseDesktop && !veryNarrow) return false;
    // Phones and tablets get the phone bar, also a big tablet held sideways (1376 px wide):
    // the computer toolbar's buttons are too small for fingers.
    if (touchPrimary && window.matchMedia('(max-width: 1400px)').matches) return true;
    return narrow;
  }

  function syncVisualHeight() {
    const height = window.visualViewport?.height || window.innerHeight;
    document.documentElement.style.setProperty('--app-height', `${Math.round(height)}px`);
  }

  function measurePhoneBar() {
    const visible =
      phoneBar?.element &&
      !phoneBar.element.hidden &&
      !document.body.classList.contains('ui-hidden');
    const height = visible ? phoneBar.element.offsetHeight : 0;
    document.documentElement.style.setProperty('--phone-bar-h', `${height}px`);
  }

  function applyPhoneLayout(matches) {
    document.body.classList.toggle('phone-ui', matches);
    const landscape = window.matchMedia('(orientation: landscape)').matches;
    document.body.classList.toggle('phone-landscape', matches && landscape);
    try {
      if (matches && !localStorage.getItem('lobby-phone-perf')) {
        localStorage.setItem('lobby-phone-perf', '1');
        if (!settings.state.liteMode && settings.state.performancePreset !== 'balanced') {
          settings.setPerformancePreset('balanced');
        }
      }
    } catch {
      /* private mode */
    }
    phoneBar.element.hidden = !matches;
    if (matches) {
      settings.setMenuScaleAvailable(false);
      hint.textContent = phoneHint;
      if (!uiHidden) settings.setVisible(false);
      phoneBar?.setBarVisible?.(!uiHidden);
    } else {
      document.body.classList.remove('phone-sheet');
      settings.setMenuScaleAvailable(true);
      applyMenuScale(settings.gui.domElement, loadMenuScale());
      hint.textContent = desktopHint;
      phoneBar?.setBarVisible?.(true);
      if (!uiHidden) {
        settings.setVisible(true);
        settings.gui.close();
      }
    }
    measurePhoneBar();
  }

  function syncPhoneLayout() {
    applyPhoneLayout(isPhoneLayout());
  }

  syncPhoneLayout();
  syncVisualHeight();
  window.addEventListener('resize', () => {
    syncPhoneLayout();
    syncVisualHeight();
  });
  window.visualViewport?.addEventListener('resize', syncVisualHeight);
  window.addEventListener('orientationchange', syncPhoneLayout);
  window.matchMedia('(hover: hover) and (pointer: fine)').addEventListener('change', syncPhoneLayout);
  window.matchMedia('(pointer: coarse)').addEventListener('change', syncPhoneLayout);
  if (typeof ResizeObserver !== 'undefined') {
    const barObserver = new ResizeObserver(() => measurePhoneBar());
    barObserver.observe(phoneBar.element);
  }

  let closeWelcome = () => {};
  function showMenu() {
    if (kiosk.on) return; // a double-click on a lobby screen shows the way out, not the menu
    closeWelcome(); // on a phone the card would lie over half of the menu
    if (uiHidden) setUiHidden(false);
    settings.setVisible(true);
    settings.openPanel();
  }

  function isMenuGestureTarget(target) {
    if (document.querySelector('.tutorial:not(.hidden)')) return false;
    if (document.getElementById('notepad-panel')?.classList.contains('is-open')) return false;
    return !target?.closest?.(
      '.phone-bar, .lil-gui, .tutorial, .notepad-card, button, a, input, textarea, select, label, .phone-show-btn',
    );
  }

  let pinchZoomLabel = '';

  // Phones report finger moves more often than the screen draws, so add them up and move the
  // picture once per frame.
  // One finger sets how the picture keeps turning (swipeX, swipeY), two fingers move it (dx, dy).
  const finger = { dx: 0, dy: 0, swipeX: 0, swipeY: 0, ratio: 1, frame: 0 };
  function moveByFinger() {
    cancelAnimationFrame(finger.frame);
    const { dx, dy, swipeX, swipeY, ratio } = finger;
    Object.assign(finger, { dx: 0, dy: 0, swipeX: 0, swipeY: 0, ratio: 1, frame: 0 });
    if (ratio !== 1) pinchZoomLabel = `Zoom ${psyche.adjustPinch(ratio)}`;
    if (dx || dy) psyche.adjustPan(dx, dy);
    if (swipeX || swipeY) psyche.adjustSpin(swipeX, swipeY);
  }
  function onFinger({ dx = 0, dy = 0, swipeX = 0, swipeY = 0, ratio = 1 }) {
    finger.dx += dx;
    finger.dy += dy;
    finger.swipeX += swipeX;
    finger.swipeY += swipeY;
    finger.ratio *= ratio;
    finger.frame ||= requestAnimationFrame(moveByFinger);
  }

  const touch = mountTouchGestures({
    onDoubleTap() {
      showMenu();
    },
    onDrag(dx, dy, pointerType, turn) {
      if (pointerType && pointerType !== 'mouse') onFinger({ swipeX: dx, swipeY: dy });
      else if (turn) psyche.adjustTurn(dx, dy);
      else psyche.adjustPan(dx, dy);
    },
    onPan(dx, dy) {
      onFinger({ dx, dy });
    },
    onRotate(degrees) {
      psyche.adjustRotate(degrees);
    },
    onPinch(ratio) {
      onFinger({ ratio });
    },
    onFrame() {
      if (finger.frame) moveByFinger();
    },
    onGestureEnd(kind, pointerType) {
      if (finger.frame) moveByFinger();
      if (kind === 'drag' && pointerType && pointerType !== 'mouse') psyche.settleSpin();
      psyche.resetGestureCarry();
      if (kind === 'duo') {
        if (pinchZoomLabel) showGamepadToast(pinchZoomLabel);
        else psyche.toastLastGesture();
        pinchZoomLabel = '';
        return;
      }
      pinchZoomLabel = '';
      psyche.toastLastGesture();
    },
  });

  /** A scroll wheel, or a pinch on a trackpad. */
  function zoomBy(ratio, seconds) {
    showGamepadToast(`Zoom ${psyche.adjustPinch(ratio, seconds)}`);
  }

  window.addEventListener('wheel', (event) => {
    if (!isMenuGestureTarget(event.target)) return;
    event.preventDefault();
    if (event.deltaY) zoomBy(wheelRatio(event, settings.state.mouseSensitivity), WHEEL_SECONDS);
  }, { passive: false });

  let gestureScale = 1;
  window.addEventListener('gesturestart', (event) => {
    if (!isMenuGestureTarget(event.target)) return;
    event.preventDefault();
    gestureScale = event.scale || 1;
  }, { passive: false });

  window.addEventListener('gesturechange', (event) => {
    if (!isMenuGestureTarget(event.target)) return;
    event.preventDefault();
    // iPhones send this next to the finger moves that already zoom. It is for Mac trackpads.
    if (touch.isDown()) return;
    const next = event.scale || 1;
    zoomBy(next / gestureScale);
    gestureScale = next;
  }, { passive: false });

  function toggleFullscreen() {
    if (!canGoFullscreen()) {
      showFullscreenHelp();
    } else if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen?.();
    }
  }

  function toggleUI() {
    setUiHidden(!uiHidden);
  }

  let perfHidden = false;

  function togglePerfReadout() {
    perfHidden = !perfHidden;
    document.getElementById('perf-readout')?.classList.toggle('is-hidden', perfHidden);
  }

  // The fps line is for whoever is at the controls: it fades after a while without a move, touch or key.
  const PERF_LINE_SECONDS = 6;
  let perfQuietTimer = 0;
  const wakePerfLine = () => {
    const line = document.getElementById('perf-readout');
    line?.classList.remove('is-quiet');
    clearTimeout(perfQuietTimer);
    perfQuietTimer = setTimeout(() => line?.classList.add('is-quiet'), PERF_LINE_SECONDS * 1000);
  };
  for (const type of ['pointermove', 'pointerdown', 'keydown', 'wheel']) {
    window.addEventListener(type, wakePerfLine, { capture: true, passive: true });
  }
  wakePerfLine();

  // ---- Kiosk mode: one switch for a lobby screen ----
  // On: fullscreen, Performance mode, menu and hint hidden, "Pause when not active"
  // turned off (so the wake lock stays on), mouse pointer hides when still.
  // Off: puts each of those back the way it was before.
  const idleCursor = createIdleCursor({ isUiTarget: (target) => !isMenuGestureTarget(target) });
  const kiosk = { on: false, performanceWas: false, pauseWas: false };
  createKioskExit(() => setKioskMode(false));

  // Browsers only allow fullscreen right after a click or key press. If the first
  // try is refused (e.g. the page was opened with ?kiosk), try again on the next one.
  function enterFullscreenSoon() {
    if (document.fullscreenElement || !document.documentElement.requestFullscreen) return;
    const retry = () => {
      window.removeEventListener('pointerdown', retry, true);
      window.removeEventListener('keydown', retry, true);
      if (kiosk.on && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
    };
    document.documentElement.requestFullscreen().catch(() => {
      window.addEventListener('pointerdown', retry, true);
      window.addEventListener('keydown', retry, true);
    });
  }

  function setPauseWhenInactiveLive(enabled) {
    settings.state.pauseWhenInactive = enabled; // not saved: your own choice comes back after kiosk
    settings.pauseWhenInactiveCtrl?.updateDisplay();
    settings.onPauseWhenInactiveChange?.(enabled);
  }

  const kioskSetup = createKioskSetup({
    onStart: (vibe) => setKioskMode(true, vibe),
    measure: (vibe) => {
      if (vibe.moods.includes(BY_DAY)) return null;
      const looks = vibePlan.playlist(vibe).reduce((sum, line) => sum + line.presets.length, 0);
      return { looks, minutes: (looks * vibeSeconds(vibe)) / 60 };
    },
    hasOwn: () => presetManager.presets.some(({ saved }) => saved),
    followsDay: () => Boolean(settings.state.performanceDay),
  });

  /** K and the menu: leave the show, or first ask what it should feel like (src/kioskSetup.js). */
  function toggleKiosk() {
    if (kiosk.on) {
      setKioskMode(false);
      return;
    }
    closeWelcome();
    tutorial.close();
    keysHelp.close();
    kioskSetup.open();
  }

  /** vibe: the answers of the questions; null plays all visuals in turn, or by the time of day. */
  function setKioskMode(on, vibe = null) {
    if (on === kiosk.on) return;
    kiosk.on = on;
    document.body.classList.toggle('kiosk', on);
    if (on) {
      setDayPreview(false);
      kiosk.performanceWas = performance.on;
      kiosk.pauseWas = Boolean(settings.state.pauseWhenInactive);
      setUserPaused(false);
      setPauseWhenInactiveLive(false);
      if (vibe && performance.on) setPerformanceMode(false); // it starts anew, with the playlist
      setVibe(vibe);
      setPerformanceMode(true);
      if (instrument.on) instrument.setOn(false); // its badge and keys don't belong on a lobby screen
      tutorial.close();
      keysHelp.close();
      setUiHidden(true);
      hintHidden = true;
      hint.classList.add('hidden');
      enterFullscreenSoon();
      if (canGoFullscreen() || isHomeScreenApp()) showGamepadToast('Kiosk on · to leave, press K or hold the button at the top right');
      else showFullscreenHelp();
    } else {
      setPauseWhenInactiveLive(kiosk.pauseWas);
      const hadVibe = Boolean(show.vibe);
      if (hadVibe || !kiosk.performanceWas) setPerformanceMode(false);
      if (hadVibe) {
        setVibe(null);
        if (kiosk.performanceWas) setPerformanceMode(true); // the show from before, in its own way
      }
      setUiHidden(false);
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
      showGamepadToast('Kiosk off');
    }
    settings.setControlActive(settings.kioskCtrl, on);
  }

  const DOUBLE_SPACE_MS = 400;
  let lastSpacePressAt = 0;

  // ---- Pointer for the camera: Follow pointer, and clicks on the picture ----
  // A click or tap on the picture (not a drag, not on the menu) sends a ripple out from that spot, and
  // many visuals do something of their own there (src/taps.js).
  let rippleDown = null;
  /** Where on the picture, 0-1 from its bottom left. It fills the page, except while a mix video is made. */
  const onPicture = (event) => {
    const { left, top, width, height } = visualizer.renderer.domElement.getBoundingClientRect();
    return { x: (event.clientX - left) / width, y: 1 - (event.clientY - top) / height };
  };
  window.addEventListener('pointermove', (event) => {
    const at = onPicture(event);
    visualizer.setPointer(at.x - 0.5, at.y - 0.5);
    // Ripples while dragging, once the mouse or finger has really moved. A second finger means
    // zooming or turning, so that leaves no trail.
    if (!rippleDown?.first || event.pointerId !== rippleDown.id || !event.buttons) return;
    rippleDown.moved ||= Math.hypot(event.clientX - rippleDown.x, event.clientY - rippleDown.y) > 12;
    if (rippleDown.moved) visualizer.dragRipple(onPicture(event).x, onPicture(event).y);
  }, { passive: true });
  window.addEventListener('pointerdown', (event) => {
    rippleDown = isMenuGestureTarget(event.target)
      ? { x: event.clientX, y: event.clientY, t: event.timeStamp, id: event.pointerId, first: event.isPrimary } : null;
    visualizer.endDragRipples();
  }, { passive: true });
  window.addEventListener('pointercancel', () => { rippleDown = null; }, { passive: true });
  window.addEventListener('pointerup', (event) => {
    const down = rippleDown;
    rippleDown = null;
    if (!down || paused || event.timeStamp - down.t > 400) return;
    if (event.button !== 0 || event.ctrlKey) return; // the scroll wheel turns, the right button does nothing
    if (Math.hypot(event.clientX - down.x, event.clientY - down.y) > 12) return;
    visualizer.tap(onPicture(event).x, onPicture(event).y);
  }, { passive: true });

  window.addEventListener('dblclick', (event) => {
    if (document.body.classList.contains('phone-ui')) return;
    if (!isMenuGestureTarget(event.target)) return;
    showMenu();
  });

  window.addEventListener('keydown', (e) => {
    const notepadOpen = notepadPanel?.classList.contains('is-open');

    if (e.code === 'Escape' && tutorial.isOpen()) {
      tutorial.close();
      return;
    }
    if (e.code === 'Escape' && notepadOpen) {
      textOverlay.closeNotepad();
      return;
    }
    if (notepadOpen) {
      return;
    }
    // Ctrl+Z / Cmd+Z: undo the last menu slider change (text boxes keep their own undo).
    if (e.code === 'KeyZ' && (e.metaKey || e.ctrlKey) && !e.shiftKey) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      e.preventDefault();
      onUndo();
      return;
    }
    if (e.code === 'Escape' && keysHelp.isOpen()) {
      keysHelp.close();
      return;
    }
    // / opens the list of every key and button. / and ? go by the character typed, not the key's
    // place, because they sit on other keys outside US keyboards (Finnish: Shift+7 and Shift++).
    if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey
      && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLTextAreaElement)) {
      e.preventDefault();
      toggleKeysHelp();
      return;
    }
    // Instrument mode: I turns it on and off; while on, letters and numbers play presets.
    if (instrument.handleKey(e)) return;
    if (e.key === '?' && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLTextAreaElement)) {
      e.preventDefault();
      toggleTutorial();
      return;
    }
    // With the full menu open, the arrow keys, Enter and Esc drive the menu.
    if (settings.handleMenuKey(e)) return;
    if (e.code === 'Space' || e.key === ' ') {
      if (e.repeat) return;
      if (e.target instanceof HTMLTextAreaElement) return;
      e.preventDefault();
      const now = window.performance.now();
      if (now - lastSpacePressAt < DOUBLE_SPACE_MS) {
        lastSpacePressAt = 0;
        const label = settings.cycleMenuPosition();
        if (label) showGamepadToast(`Menu: ${label}`);
        return;
      }
      lastSpacePressAt = now;
      if (uiHidden) setUiHidden(false);
      settings.toggleVisible();
    }
    if (e.code === 'KeyF') toggleFullscreen();
    if (e.code === 'KeyH' && !e.repeat && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLTextAreaElement)) {
      // Three steps: hide the menu and the HUD, bring them back with the history, hide the history.
      const shown = settings.visible !== false;
      if (shown && settings.history.shown) {
        settings.history.setShown(false);
      } else {
        settings.setVisible(!shown);
        settings.history.setShown(!shown);
        perfHidden = shown;
        document.getElementById('perf-readout')?.classList.toggle('is-hidden', shown);
      }
    }
    // N: the whole menu in columns, everything unfolded. Not on a phone: there is room for one column.
    if (e.code === 'KeyN' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && !kiosk.on
      && !document.body.classList.contains('phone-ui')
      && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLTextAreaElement)) {
      if (uiHidden) setUiHidden(false);
      settings.setColumns(!settings.beforeColumns);
    }
    // G: go to a setting. Opens the menu with the cursor in its search box.
    if (e.code === 'KeyG' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && !kiosk.on
      && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLTextAreaElement)) {
      e.preventDefault(); // or the box starts with a g in it
      keysHelp.close();
      tutorial.close();
      if (uiHidden) setUiHidden(false);
      settings.openSearch();
    }
    // T: tap the beat along with the music.
    if (e.code === 'KeyT' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey
      && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLTextAreaElement)) tapTempo();
    if (e.code === 'KeyP') setPerformanceMode(!performance.on);
    if (e.code === 'KeyS' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey
      && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLTextAreaElement)) toggleSound();
    if (e.code === 'KeyK' && !e.repeat && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLTextAreaElement)) {
      toggleKiosk();
    }
    if (e.code === 'KeyM' && !e.repeat && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLTextAreaElement)) {
      const label = settings.cycleMenuPosition();
      if (label) showGamepadToast(`Menu: ${label}`);
    }
    if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') {
      const delta = e.code === 'ArrowRight' ? 1 : -1;
      if (settings.stepActiveOption?.(delta)) {
        e.preventDefault();
      } else {
        psyche.adjustHorizontal(delta);
      }
    }
    if (e.code === 'ArrowUp') psyche.adjustVertical(1);
    if (e.code === 'ArrowDown') psyche.adjustVertical(-1);
    if (e.code === 'KeyZ') chaos.motion();
    if (e.code === 'KeyC') chaos.color();
    if (e.code === 'KeyX') chaos.structure();
    if (e.code === 'KeyB') chaos.party();
    if (e.code === 'KeyV' || e.code === 'KeyY') chaos.preset();
    if (e.code === 'KeyR') chaos.preset();
    if (!(e.target instanceof HTMLTextAreaElement) && !(e.target instanceof HTMLInputElement)) {
      if (e.code === 'BracketRight') cycleLogoPack(1);
      if (e.code === 'BracketLeft') cycleLogoPack(-1);
    }
  });

  setTimeout(() => {
    hintHidden = true;
    hint.classList.add('hidden');
  }, 8000);

  // Read-only test hook for scripts/qa.mjs. Only exists when the page is opened with ?qa.
  if (new URLSearchParams(window.location.search).has('qa')) {
    window.__lobbyQA = {
      shaderIds: SHADER_IDS,
      visualizer, // for scripts/frame-time.mjs, which draws the frames itself
      presetManager,
      settings,
      setShader: (id) => settings.setShader(id),
      openVisual: (id) => settings.openVisual(id),
      label: (id) => getShaderLabel(id),
      mixerSnapshot: () => settings.getMixerSnapshot(),
      addLayer: (id) => settings.addMixerSlot(id),
      setMainLayer: (change) => {
        Object.assign(settings.state.mainLayer, change);
        settings.mixerFaders.update();
        settings.pushOverlay();
      },
      restoreMixer: (layers) => settings.restoreMixerSnapshot(layers),
      values: () => settings.getValues(),
      setValue: (key, value) => {
        settings.state[key] = value;
        settings.handleValueChange();
      },
      nextPreset: () => presetManager.next({ immediate: true, randomize: false }),
      savedPresetNames: () => presetManager.presets.filter((p) => p.saved).map((p) => p.name),
      get presetName() {
        return presetManager.currentPreset?.name;
      },
      savePreset: (name) =>
        settings.adoptScene(presetManager.saveCurrent({ name, shader: settings.state.shader, values: settings.getValues(), scene: settings.sceneNow() })),
      get shader() {
        return settings.state.shader;
      },
      get performanceOn() {
        return performance.on;
      },
      dayPlan,
      MOODS,
      vibePlan,
      fewAtATime,
      show,
      kioskSetup,
      startKiosk: (vibe) => setKioskMode(true, vibe),
      get midiEnabled() {
        return Boolean(midi?.enabled);
      },
      minilogue: { XD_KNOBS, XD_SWITCHES, XD_VISUAL_KNOBS },
      history: settings.history,
      ownSound,
      musicMode,
      secondScreen,
      clipRecorder,
      mixVideo,
      logoFx,
      resetAll: () => settings.resetAll(),
      get columnsOn() {
        return Boolean(settings.beforeColumns);
      },
      get menuVisible() {
        return settings.visible !== false;
      },
      get wakeLockHeld() {
        return wakeLock.held;
      },
      get calmOn() {
        return visualizer.calm;
      },
      setCalm: (on) => settings.setCalm(on),
      // What reaches the picture for one setting, after Calm.
      // The clicks that are still going on in the visual (src/taps.js).
      get taps() {
        return visualizer.taps.list;
      },
      get windCarried() {
        return visualizer.camera?.weatherTimes[0].y;
      },
      sent: (key) => visualizer.uniformSmoother?.targets?.[key],
      straighten: () => visualizer.straighten(),
      calmSpeedSent: () => visualizer.uniformSmoother?.targets?.uSpeed,
      get paused() {
        return paused;
      },
      autoQuality,
      phoneMotion,
      set autoQualityAllowed(on) {
        autoQualityAllowed = on;
      },
      get camera() {
        return visualizer.camera;
      },
      get autoScale() {
        return visualizer.autoScale;
      },
      sims: visualizer.sims,
      canvas: visualizer.renderer.domElement,
      get clock() {
        return visualizer.animPhase;
      },
      set clock(phase) {
        visualizer.animPhase = phase;
      },
      get framesDrawn() {
        return visualizer.frameId;
      },
      get kioskOn() {
        return kiosk.on;
      },
      get cursorHidden() {
        return idleCursor.hidden;
      },
      get tutorialOpen() {
        return tutorial.isOpen();
      },
      state: settings.state,
      presetNames: (shader) => presetManager.getPresetNames(shader),
      lives: (name, shader) => presetManager.lives(name, shader),
      defaultValues: () => presetManager.defaultValues(),
      // Set one menu value the way a slider or dropdown would.
      setValue: (key, value) => {
        const ctrl = settings.uniformControllers.get(key);
        if (!ctrl) return false;
        ctrl.setValue(value);
        return true;
      },
      get presetName() {
        return presetManager.currentPreset?.name;
      },
      // For the menu check in scripts/qa.mjs: every lil-gui control, and what the main buttons change.
      controllers: () => settings.gui.controllersRecursive(),
      openAllFolders: () => settings.gui.foldersRecursive().forEach((folder) => folder.open()),
      openMenu: () => showMenu(),
      get autoCycle() {
        return presetManager.autoCycle;
      },
      get smoothTransitions() {
        return presetManager.smoothTransitions;
      },
      // What is on its way to the picture, for the Smooth changes check.
      get smoothNow() {
        const { glides, paletteFade, pictureDissolve } = visualizer;
        return { gliding: [...glides.glides.keys()], palette: Boolean(paletteFade), blending: pictureDissolve.active };
      },
      get driftAll() {
        return settings.isDriftAllEnabled();
      },
      rangeDrift: settings.rangeDrift,
      get mixerCount() {
        return settings.state.mixers?.length ?? 0;
      },
      clickEffects: settings.clickEffects,
      get openFolderCount() {
        return settings.gui.foldersRecursive().filter((folder) => !folder._closed).length;
      },
      shareUrl: () =>
        buildShareUrl({ shader: settings.state.shader, presetName: settings.state.preset, values: settings.getValues() }),
      goToPreset: (name) => presetManager.goToByName(name, { immediate: true, randomize: false }),
      get instrumentOn() {
        return instrument.on;
      },
      get keysHelpOpen() {
        return keysHelp.isOpen();
      },
    };
  }

  // Draw the first frame even if the window starts in the background,
  // then let updateRunState decide whether to keep going.
  rafId = requestAnimationFrame(() => {
    tick();
    updateRunState();
  });

  // Bookmark the site with ?kiosk (e.g. .../?kiosk) and it starts straight in Kiosk mode, with the
  // answers of last time (src/kioskSetup.js).
  // Fullscreen then kicks in on the first click or key press (a browser rule).
  // DJsON opened this page with a mix. The key works once, so it leaves the address.
  const openMixLink = () => {
    const link = readMixLink();
    if (!link || !mixVideo) return;
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    mixVideo.useLink(link);
  };
  openMixLink();
  window.addEventListener('hashchange', openMixLink);

  if (new URLSearchParams(window.location.search).has('kiosk')) setKioskMode(true, new URLSearchParams(window.location.search).has('day') ? null : loadVibe());
  // …/?calm starts with Calm on (for this visit; the menu switch is what remembers it).
  if (new URLSearchParams(window.location.search).has('calm')) settings.setCalm(true);
  // …/?sound starts with sound (a page is silent otherwise). Most browsers wait for the first click or key.
  if (new URLSearchParams(window.location.search).has('sound')) ownSound?.setOn(true);

  // A shared link (…/#look=…) opens straight on that look.
  const openedShared = applySharedLook(readShareHash());

  // …/?day (also ?kiosk&day and ?background&day): shows follow the time of day.
  if (new URLSearchParams(window.location.search).has('day')) {
    settings.state.performanceDay = true;
    settings.gui?.controllersRecursive?.().find((row) => row.property === 'performanceDay')?.updateDisplay();
  }

  // …/?background is the picture alone, for behind another website. It plays the hands-free show,
  // or stays on one look when the address also has a shared look.
  if (isBackgroundMode()) {
    setPauseWhenInactiveLive(false); // the website on top has the focus, not this page
    settings.state.resolutionScale = BACKGROUND_RESOLUTION;
    visualizer.setResolutionScale(BACKGROUND_RESOLUTION);
    if (!openedShared) setPerformanceMode(true);
  }

  if (settings.state.phoneMotion) setPhoneMotion(true, { remembered: true });

  // First visit only: a small card with the three things most people came to do.
  const params = new URLSearchParams(window.location.search);
  if (!params.has('kiosk') && !params.has('qa') && !isBackgroundMode()) {
    closeWelcome = showWelcomeOnce({
      kiosk: () => toggleKiosk(),
      tour: () => tutorial.open(),
      // Same path as the phone bar's Settings button, so phones get their settings sheet.
      menu: () => showMenu(),
      phone: isPhoneLayout(),
    });
  }

  console.info(
    '%cLobby Visualizer',
    'font-weight:bold;font-size:14px',
    `\nShaders: ${SHADER_IDS.join(', ')}`,
    '\nSpace: settings | Space×2: move menu | ?: tutorial | /: all keys & buttons | I: instrument mode | F: fullscreen | S: sound | K: kiosk | H: show/hide menu, fps and history | N: menu in columns | G: find a setting | [ ]: prev/next pack logo | ↑/↓: zoom | ←/→: element counts (or step the hovered menu dropdown) | Z/C/X/B/V: motion/colors/shapes/party/preset | USB gamepad: see tutorial',
    '\nDouble-click (desktop) or double-tap (phone) opens the menu. Phone: one-finger swipe to turn, two-finger drag to move, pinch to zoom',
  );
}

start().catch(console.error);
