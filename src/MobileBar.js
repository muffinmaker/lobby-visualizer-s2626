import { ICONS } from './menuIcons.js';
import { showPlayPause } from './playPauseIcon.js';
import { createVisualPicker } from './visualPicker.js';

const FLASH_MS = 1000;

function flashButton(btn) {
  if (!btn) return;
  clearTimeout(flashButton._timers?.get(btn));
  btn.classList.remove('is-flash');
  void btn.offsetWidth;
  btn.classList.add('is-flash');
  const timer = setTimeout(() => btn.classList.remove('is-flash'), FLASH_MS);
  flashButton._timers ??= new WeakMap();
  flashButton._timers.set(btn, timer);
}

function createBtn(label, title, className, { html = false } = {}) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = className;
  if (html) btn.innerHTML = label;
  else btn.textContent = label;
  btn.setAttribute('aria-label', title);
  btn.title = title;
  btn.addEventListener('click', (event) => event.stopPropagation());
  btn.addEventListener('pointerdown', (event) => event.stopPropagation());
  return btn;
}

function bindBtn(btn, handler) {
  btn.addEventListener('click', () => {
    flashButton(btn);
    handler?.();
  });
}

function createNavGroup({
  label,
  prevTitle,
  nextTitle,
  onPrev,
  onNext,
  labelElement = null,
  size = 'secondary',
  labelPosition = 'before',
  orientation = 'horizontal',
}) {
  const group = document.createElement('div');
  group.className = `transport-group transport-group--${size}`;
  if (orientation === 'vertical') {
    group.classList.add('transport-group--vertical');
  }

  const groupLabel = labelElement ?? document.createElement('span');
  if (!labelElement) {
    groupLabel.className = 'transport-group-label';
    groupLabel.textContent = label;
  }

  const btnClass =
    size === 'primary' ? 'transport-btn transport-btn--primary' : 'transport-btn transport-btn--secondary';
  const isVertical = orientation === 'vertical';
  const prev = createBtn(ICONS.prev, prevTitle, btnClass, { html: true });
  const next = createBtn(ICONS.next, nextTitle, btnClass, { html: true });
  bindBtn(prev, onPrev);
  bindBtn(next, onNext);

  if (isVertical) {
    const stack = document.createElement('div');
    stack.className = 'transport-nav-stack';
    stack.append(prev, next);
    group.append(groupLabel, stack);
  } else if (labelPosition === 'between') {
    group.append(prev, groupLabel, next);
  } else {
    group.append(groupLabel, prev, next);
  }

  return { group, groupLabel, prev, next };
}

export function mountMobileBar(handlers) {
  const bar = document.createElement('nav');
  bar.className = 'phone-bar lil-gui root';
  bar.hidden = true;
  bar.setAttribute('aria-label', 'Phone controls');

  const title = document.createElement('div');
  title.className = 'title gui-title-row phone-bar-title';

  const transport = document.createElement('div');
  transport.className = 'transport-cluster';

  const visualPicker = createVisualPicker({
    choices: handlers.getShaderChoices?.(),
    getId: handlers.getShaderId,
    onNext: handlers.onShaderNext,
    onPick: handlers.onShaderPick,
  });
  visualPicker.setLabel(handlers.getShaderLabel?.() ?? 'Visual');
  const shaderNav = createNavGroup({
    label: handlers.getShaderLabel?.() ?? 'Visual',
    prevTitle: 'Previous visual',
    nextTitle: 'Next visual',
    onPrev: handlers.onShaderPrev,
    onNext: handlers.onShaderNext,
    labelElement: visualPicker.element,
    size: 'primary',
    labelPosition: 'between',
  });

  const presetBtn = createBtn(
    handlers.getPresetLabel?.() ?? '—',
    'Cycle preset',
    'transport-btn transport-preset-btn',
  );
  bindBtn(presetBtn, handlers.onPresetNext);

  const playPause = createBtn('', 'Pause', 'transport-btn play-pause-btn');
  showPlayPause(playPause, false);
  bindBtn(playPause, handlers.onPlayPauseToggle);

  const driftAll = createBtn(
    'Auto',
    'Auto: every slider slowly wanders on its own',
    'transport-btn drift-all-btn',
  );
  const smooth = createBtn(
    ICONS.smooth,
    'Smooth preset transitions — toggle cross-fade',
    'transport-btn smooth-btn',
    { html: true },
  );
  const autocycle = createBtn(
    ICONS.autoplay,
    'Slideshow: change presets on a timer',
    'transport-btn autocycle-btn',
    { html: true },
  );
  const undo = createBtn(ICONS.undo, 'Undo: the last change, random look, preset or visual', 'transport-btn undo-btn', { html: true });
  // Only on devices with motion sensors.
  const motion = handlers.onMotionToggle
    ? createBtn(ICONS.tilt, 'Phone motion: tilt, move and shake the phone', 'transport-btn motion-btn', { html: true })
    : null;
  const sound = createBtn(ICONS.soundOff, 'Sound: the visualizer plays its own music and answers taps', 'transport-btn sound-btn', { html: true });
  sound.setAttribute('aria-pressed', 'false');
  bindBtn(sound, handlers.onSoundToggle);
  const save = createBtn(ICONS.save, 'Save preset', 'transport-btn save-btn', { html: true });
  const upload = createBtn(ICONS.upload, 'Load a preset file', 'transport-btn upload-btn', { html: true });
  const info = createBtn(ICONS.info, 'Tutorial', 'transport-btn info-btn', { html: true });
  const help = createBtn(ICONS.help, 'Help: tap a control to read what it does', 'transport-btn help-btn', { html: true });
  help.setAttribute('aria-pressed', 'false');
  const hideBtn = createBtn('Hide', 'Hide the bar (tap Menu to bring it back)', 'transport-btn phone-hide-btn');
  // Opens the full list of settings as a sheet above the bar (same as a double-tap on the picture).
  const settingsBtn = createBtn('Settings', 'Open all settings', 'transport-btn phone-settings-btn');
  settingsBtn.setAttribute('aria-pressed', 'false');

  driftAll.setAttribute('aria-pressed', 'false');
  smooth.setAttribute('aria-pressed', 'false');
  autocycle.setAttribute('aria-pressed', 'false');

  bindBtn(driftAll, handlers.onDriftAllToggle);
  bindBtn(smooth, handlers.onSmoothTransitionsToggle);
  bindBtn(autocycle, handlers.onAutoCycleToggle);
  bindBtn(undo, handlers.onUndo);
  bindBtn(save, handlers.onSave);
  bindBtn(upload, handlers.onUpload);
  bindBtn(info, handlers.onInfo);
  help.addEventListener('click', () => handlers.onHelpToggle?.());
  bindBtn(hideBtn, handlers.onHide);
  bindBtn(settingsBtn, handlers.onSettingsToggle);
  if (motion) bindBtn(motion, handlers.onMotionToggle);
  for (const btn of [settingsBtn, driftAll, smooth, autocycle, sound, motion, undo, save, upload, info, help, playPause, hideBtn]) {
    if (!btn) continue;
    btn.classList.add('phone-action');
  }

  // Each sign has its word under it, as in the toolbar.
  const words = [[smooth, 'Smooth'], [autocycle, 'Slides'], [sound, 'Sound'], [motion, 'Motion'], [undo, 'Undo'], [save, 'Save'],
    [upload, 'Load'], [info, 'Tutorial'], [help, 'Help'], [playPause, 'Pause']];
  for (const [btn, word] of words) if (btn) btn.dataset.word = word;

  const actions = document.createElement('div');
  actions.className = 'title-actions';
  actions.append(undo, save, upload, info, help, playPause, hideBtn);

  const rowBreak = document.createElement('span');
  rowBreak.className = 'phone-row-break';
  rowBreak.setAttribute('aria-hidden', 'true');
  transport.append(shaderNav.group, presetBtn, settingsBtn, rowBreak, driftAll, smooth, autocycle, sound, ...(motion ? [motion] : []), actions);
  transport.addEventListener('click', (event) => event.stopPropagation());
  transport.addEventListener('pointerdown', (event) => event.stopPropagation());

  const fitWrap = document.createElement('div');
  fitWrap.className = 'transport-fit';
  fitWrap.append(transport);
  title.append(fitWrap);
  bar.append(title);

  const showBtn = createBtn('Menu', 'Show menu', 'phone-show-btn');
  showBtn.hidden = true;
  bindBtn(showBtn, handlers.onShow);

  document.body.append(bar, showBtn);

  function setPressed(btn, active) {
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  }

  setPressed(driftAll, Boolean(handlers.getDriftAll?.()));
  setPressed(smooth, handlers.getSmoothTransitions?.() !== false);
  setPressed(autocycle, Boolean(handlers.getAutoCycle?.()));
  if (motion) setPressed(motion, false);

  const controls = {
    shaderPrev: shaderNav.prev,
    shaderNext: shaderNav.next,
    presetNext: presetBtn,
    playPause,
    driftAll,
    smoothTransitions: smooth,
    autocycle,
    sound,
    undo,
    save,
    upload,
    info,
    help,
    hide: hideBtn,
    settings: settingsBtn,
    show: showBtn,
  };

  function setSettingsOpen(open) {
    document.body.classList.toggle('phone-sheet', open);
    setPressed(settingsBtn, Boolean(open));
  }

  function setBarVisible(visible) {
    // The bar itself is hidden via body.ui-hidden CSS; this only manages the reveal control.
    showBtn.hidden = Boolean(visible) || bar.hidden;
  }

  document.addEventListener('lobby-sheet', (event) => {
    setSettingsOpen(Boolean(event.detail?.open));
  });

  return {
    element: bar,
    showButton: showBtn,
    ...controls,
    setShaderLabel(name) {
      visualPicker.setLabel(name || 'Visual');
    },
    setPresetLabel(current, total) {
      const text = total > 0 ? `${current}/${total}` : '—';
      const titleText = total > 0 ? `Preset ${current} of ${total}. Click to cycle.` : 'No presets for this visual';
      presetBtn.textContent = text;
      presetBtn.title = titleText;
      presetBtn.setAttribute('aria-label', titleText);
      presetBtn.disabled = total <= 0;
    },
    setDriftAllActive(active) {
      setPressed(driftAll, active);
    },
    setSmoothTransitionsActive(active) {
      setPressed(smooth, active);
    },
    setAutocycleActive(active) {
      setPressed(autocycle, active);
    },
    setSoundActive(active) {
      sound.innerHTML = active ? ICONS.sound : ICONS.soundOff;
      setPressed(sound, active);
    },
    setMotionActive(active) {
      if (motion) setPressed(motion, active);
    },
    setPaused: (paused) => showPlayPause(playPause, paused),
    setSettingsOpen,
    setBarVisible,
    flashControl(id) {
      flashButton(controls[id]);
    },
  };
}
