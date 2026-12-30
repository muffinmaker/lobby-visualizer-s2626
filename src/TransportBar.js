import { ICONS } from './menuIcons.js';
import { showPlayPause } from './playPauseIcon.js';
import { createVisualPicker } from './visualPicker.js';

const FLASH_MS = 1000;

function refitTransportBar(titleEl) {
  const fitWrap = titleEl?.querySelector('.transport-fit');
  const cluster = fitWrap?.querySelector('.transport-cluster');
  if (!fitWrap || !cluster) return;

  cluster.style.transform = '';
  cluster.style.width = '';
  fitWrap.style.height = '';

  const available = fitWrap.clientWidth;
  const needed = cluster.scrollWidth;
  const scale = needed > 0 && available > 0 ? Math.min(1, available / needed) : 1;

  if (scale < 0.999) {
    const height = cluster.offsetHeight;
    cluster.style.width = `${needed}px`;
    cluster.style.transform = `scale(${scale})`;
    cluster.style.transformOrigin = 'left top';
    fitWrap.style.height = `${height * scale}px`;
  }
}

function attachTransportFit(guiElement, titleEl) {
  const fit = () => refitTransportBar(titleEl);

  const observer = new ResizeObserver(() => fit());
  observer.observe(guiElement);
  observer.observe(titleEl);
  // The menu arrow beside the bar can take some of its width after the first fit.
  observer.observe(titleEl.querySelector('.transport-fit'));

  guiElement.addEventListener('menubigmodechange', fit);
  window.addEventListener('resize', fit);
  requestAnimationFrame(fit);

  return fit;
}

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

function createBtn(label, title, className = 'transport-btn', { html = false } = {}) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = className;
  btn.setAttribute('aria-label', title);
  btn.setAttribute('title', title);
  if (html) btn.innerHTML = label;
  else btn.textContent = label;
  btn.addEventListener('click', (e) => e.stopPropagation());
  btn.addEventListener('pointerdown', (e) => e.stopPropagation());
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

export function mountTransportBar(guiElement, handlers) {
  const titleEl = guiElement.querySelector('.title');
  if (!titleEl) return null;

  titleEl.classList.add('gui-title-row');
  titleEl.textContent = '';

  const transport = document.createElement('div');
  transport.className = 'transport-cluster';

  const actions = document.createElement('div');
  actions.className = 'title-actions';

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
  driftAll.setAttribute('aria-pressed', 'false');
  bindBtn(driftAll, handlers.onDriftAllToggle);

  const smoothTransitions = createBtn(
    ICONS.smooth,
    'Smooth preset transitions — toggle cross-fade',
    'transport-btn smooth-btn',
    { html: true },
  );
  smoothTransitions.setAttribute('aria-pressed', 'false');
  bindBtn(smoothTransitions, handlers.onSmoothTransitionsToggle);

  const autocycle = createBtn(
    ICONS.autoplay,
    'Slideshow: change presets on a timer',
    'transport-btn autocycle-btn',
    { html: true },
  );
  autocycle.setAttribute('aria-pressed', 'false');
  bindBtn(autocycle, handlers.onAutoCycleToggle);

  const sound = createBtn(ICONS.soundOff, 'Sound: the visualizer plays its own music and answers clicks (S)', 'transport-btn sound-btn', { html: true });
  sound.setAttribute('aria-pressed', 'false');
  bindBtn(sound, handlers.onSoundToggle);

  const reset = createBtn(
    'Reset',
    'Reset to defaults: every setting of this picture back to normal (Ctrl+Z brings them back)',
    'transport-btn reset-btn',
  );
  bindBtn(reset, handlers.onResetDefaults);

  const undo = createBtn(ICONS.undo, 'Undo: the last change, random look, preset or visual (Ctrl+Z)', 'transport-btn undo-btn', { html: true });
  bindBtn(undo, handlers.onUndo);

  const save = createBtn(ICONS.save, 'Save preset', 'transport-btn save-btn', { html: true });
  const upload = createBtn(ICONS.upload, 'Load a preset file', 'transport-btn upload-btn', { html: true });
  const info = createBtn(ICONS.info, 'Tutorial', 'transport-btn info-btn', { html: true });
  const help = createBtn(ICONS.help, 'Help — hover a control to read what it does', 'transport-btn help-btn', { html: true });
  help.setAttribute('aria-pressed', 'false');

  bindBtn(save, handlers.onSave);
  bindBtn(upload, handlers.onUpload);
  bindBtn(info, handlers.onInfo);
  help.addEventListener('click', () => handlers.onHelpToggle?.());

  actions.append(save, upload, info, help);
  const rowBreak = document.createElement('div');
  rowBreak.className = 'toolbar-row-break';
  // Each sign has its word under it (index.html shows data-word).
  const words = [[undo, 'Undo'], [sound, 'Sound'], [autocycle, 'Slides'], [smoothTransitions, 'Smooth'], [save, 'Save'], [upload, 'Load'], [info, 'Tutorial'], [help, 'Help']];
  for (const [btn, word] of words) btn.dataset.word = word;
  transport.append(shaderNav.group, presetBtn, playPause, rowBreak, driftAll, reset, undo, sound, autocycle, rowBreak.cloneNode(), smoothTransitions, actions);
  transport.addEventListener('click', (e) => e.stopPropagation());
  transport.addEventListener('pointerdown', (e) => e.stopPropagation());
  actions.addEventListener('click', (e) => e.stopPropagation());
  actions.addEventListener('pointerdown', (e) => e.stopPropagation());

  const fitWrap = document.createElement('div');
  fitWrap.className = 'transport-fit';
  fitWrap.append(transport);
  titleEl.append(fitWrap);

  const refit = attachTransportFit(guiElement, titleEl);

  function setAutocycleActive(active) {
    autocycle.classList.toggle('is-active', active);
    autocycle.setAttribute('aria-pressed', String(active));
  }

  function setSmoothTransitionsActive(active) {
    smoothTransitions.classList.toggle('is-active', active);
    smoothTransitions.setAttribute('aria-pressed', String(active));
  }

  function setDriftAllActive(active) {
    driftAll.classList.toggle('is-active', active);
    driftAll.setAttribute('aria-pressed', String(active));
  }

  function setSoundActive(active) {
    sound.innerHTML = active ? ICONS.sound : ICONS.soundOff;
    sound.classList.toggle('is-active', active);
    sound.setAttribute('aria-pressed', String(active));
  }

  setAutocycleActive(Boolean(handlers.getAutoCycle?.()));
  setSmoothTransitionsActive(handlers.getSmoothTransitions?.() !== false);
  setDriftAllActive(Boolean(handlers.getDriftAll?.()));

  function setShaderLabel(name) {
    visualPicker.setLabel(name || 'Visual');
    refit();
  }

  function setPresetLabel(current, total) {
    const text = total > 0 ? `${current}/${total}` : '—';
    const title = total > 0 ? `Preset ${current} of ${total}. Click to cycle.` : 'No presets for this visual';
    presetBtn.textContent = text;
    presetBtn.title = title;
    presetBtn.setAttribute('aria-label', title);
    presetBtn.disabled = total <= 0;
    refit();
  }

  const controls = {
    shaderPrev: shaderNav.prev,
    shaderNext: shaderNav.next,
    presetNext: presetBtn,
    playPause,
    driftAll,
    smoothTransitions,
    autocycle,
    sound,
    reset,
    undo,
    save,
    upload,
    info,
    help,
  };

  function flashControl(id) {
    flashButton(controls[id]);
  }

  return {
    ...controls,
    flashControl,
    refit,
    setAutocycleActive,
    setSmoothTransitionsActive,
    setDriftAllActive,
    setSoundActive,
    setPaused: (paused) => showPlayPause(playPause, paused),
    setShaderLabel,
    setPresetLabel,
  };
}
