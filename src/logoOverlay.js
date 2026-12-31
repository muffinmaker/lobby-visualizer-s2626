import { keep, recall, recallJson, recallNumber } from './store.js';

const CUSTOM_LOGO_KEY = 'lobby-viz-custom-logo';
const LOGO_SCALE_KEY = 'lobby-viz-logo-scale';
const LOGO_OPACITY_KEY = 'lobby-viz-logo-opacity';
const LOGO_SELECTION_KEY = 'lobby-viz-logo-selection';
const CUSTOM_LOGO_VALUE = '__custom__';
const MAX_CUSTOM_LOGO_BYTES = 4 * 1024 * 1024;

export { CUSTOM_LOGO_VALUE };

export function loadStoredCustomLogo() {
  const stored = recallJson(CUSTOM_LOGO_KEY);
  if (!stored?.dataUrl) return null;
  return { label: stored.filename?.trim() || 'Custom', value: CUSTOM_LOGO_VALUE, dataUrl: stored.dataUrl };
}

export function saveCustomLogoToStorage(filename, dataUrl) {
  const approxBytes = Math.ceil((dataUrl.length * 3) / 4);
  if (approxBytes > MAX_CUSTOM_LOGO_BYTES) {
    return {
      error: 'too_large',
      message: `Image is too large to save (${Math.round(approxBytes / 1024)} KB). Use a file under ~3 MB.`,
    };
  }
  if (keep(CUSTOM_LOGO_KEY, { filename: filename || 'Custom', dataUrl })) return { ok: true };
  return { error: 'storage_failed', message: 'Could not save logo — browser storage may be full.' };
}

export const loadStoredLogoScale = () => recallNumber(LOGO_SCALE_KEY, 100, 10, 200);


export const loadStoredLogoOpacity = () => recallNumber(LOGO_OPACITY_KEY, 100);


export const loadStoredLogoSelection = () => recall(LOGO_SELECTION_KEY) || 'none';

export function saveLogoSelection(value) {
  keep(LOGO_SELECTION_KEY, value);
}

export function readImageFile(file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('No file selected'));
      return;
    }
    const type = (file.type || '').toLowerCase();
    const name = (file.name || '').toLowerCase();
    const isPng = type === 'image/png' || name.endsWith('.png');
    const isJpeg =
      type === 'image/jpeg' || type === 'image/jpg' || name.endsWith('.jpg') || name.endsWith('.jpeg');
    if (!isPng && !isJpeg) {
      reject(new Error('Please choose a PNG or JPG image.'));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => resolve({ filename: file.name || 'Custom', dataUrl: reader.result });
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.readAsDataURL(file);
  });
}

export function createLogoOverlayController() {
  const heroLogo = document.querySelector('.hero-logo-mark');
  let customDataUrl = loadStoredCustomLogo()?.dataUrl ?? null;
  let scale = loadStoredLogoScale();
  let opacity = loadStoredLogoOpacity();

  function applyScale() {
    if (!heroLogo) return;
    heroLogo.style.setProperty('--logo-scale', String(scale / 100));
  }

  function applyOpacity() {
    if (!heroLogo) return;
    heroLogo.style.setProperty('--logo-opacity', String(opacity / 100));
  }

  function resolveLogoUrl(value) {
    if (!value || value === 'none') return null;
    if (value === CUSTOM_LOGO_VALUE) return customDataUrl;
    return value;
  }

  function setLogo(value) {
    if (!heroLogo) return;
    const url = resolveLogoUrl(value);
    if (!url) {
      heroLogo.classList.add('is-hidden');
      heroLogo.removeAttribute('src');
      onImageLoad?.();
      return;
    }
    heroLogo.classList.remove('is-hidden');
    if (heroLogo.getAttribute('src') !== url) {
      heroLogo.src = url;
    } else if (heroLogo.complete && heroLogo.naturalWidth) {
      onImageLoad?.();
    }
  }

  function setScale(percent) {
    scale = Math.max(10, Math.min(200, percent));
    applyScale();
    keep(LOGO_SCALE_KEY, scale);
  }

  function setOpacity(percent) {
    opacity = Math.max(0, Math.min(100, percent));
    applyOpacity();
    keep(LOGO_OPACITY_KEY, opacity);
  }

  function setCustomLogo({ filename, dataUrl }) {
    customDataUrl = dataUrl;
    return { label: filename || 'Custom', value: CUSTOM_LOGO_VALUE, dataUrl };
  }

  function getCustomDataUrl() {
    return customDataUrl;
  }

  let onImageLoad = null;

  if (heroLogo) {
    heroLogo.addEventListener('load', () => onImageLoad?.());
  }

  function getImageSize() {
    if (!heroLogo || heroLogo.classList.contains('is-hidden')) return null;
    const w = heroLogo.naturalWidth;
    const h = heroLogo.naturalHeight;
    if (!w || !h) return null;
    return { w, h };
  }

  function getElement() {
    return heroLogo;
  }

  applyScale();
  applyOpacity();

  return {
    setLogo,
    setScale,
    setOpacity,
    setCustomLogo,
    getCustomDataUrl,
    getScale: () => scale,
    getOpacity: () => opacity,
    getImageSize,
    getElement,
    resolveLogoUrl,
    set onImageLoad(fn) {
      onImageLoad = fn;
    },
  };
}
