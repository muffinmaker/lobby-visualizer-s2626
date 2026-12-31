// The buttons that the toolbar of the menu (TransportBar.js) and the bar on a phone (MobileBar.js) share.
import { ICONS } from './menuIcons.js';
import { createVisualPicker } from './visualPicker.js';

const FLASH_MS = 1000;
const flashes = new WeakMap();

export function flashButton(btn) {
  if (!btn) return;
  clearTimeout(flashes.get(btn));
  btn.classList.remove('is-flash');
  void btn.offsetWidth;
  btn.classList.add('is-flash');
  flashes.set(btn, setTimeout(() => btn.classList.remove('is-flash'), FLASH_MS));
}

export function createBtn(label, title, className, { html = false } = {}) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = className;
  btn.title = title;
  btn.setAttribute('aria-label', title);
  btn[html ? 'innerHTML' : 'textContent'] = label;
  for (const event of ['click', 'pointerdown']) btn.addEventListener(event, (e) => e.stopPropagation());
  return btn;
}

export function bindBtn(btn, handler) {
  btn.addEventListener('click', () => {
    flashButton(btn);
    handler?.();
  });
}

/** ◀ the name of the visual ▶ */
export function createVisualNav({ getShaderChoices, getShaderId, getShaderLabel, onShaderPick, onShaderPrev, onShaderNext }) {
  const visualPicker = createVisualPicker({ choices: getShaderChoices(), getId: getShaderId, onNext: onShaderNext, onPick: onShaderPick });
  visualPicker.setLabel(getShaderLabel());
  const arrow = (icon, title, handler) => {
    const btn = createBtn(icon, title, 'transport-btn transport-btn--primary', { html: true });
    bindBtn(btn, handler);
    return btn;
  };
  const shaderPrev = arrow(ICONS.prev, 'Previous visual', onShaderPrev);
  const shaderNext = arrow(ICONS.next, 'Next visual', onShaderNext);
  const visualNav = document.createElement('div');
  visualNav.className = 'transport-group transport-group--primary';
  visualNav.append(shaderPrev, visualPicker.element, shaderNext);
  return { visualPicker, visualNav, shaderPrev, shaderNext };
}
