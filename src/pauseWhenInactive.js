export const PAUSE_WHEN_INACTIVE_KEY = 'lobby-visualizer-pause-when-inactive';

/**
 * Default: ON while developing (npm run dev), OFF on the deployed site,
 * so a lobby screen or second window keeps animating.
 */
export const PAUSE_WHEN_INACTIVE_DEFAULT = Boolean(import.meta.env.DEV);

export function loadPauseWhenInactive() {
  try {
    const stored = localStorage.getItem(PAUSE_WHEN_INACTIVE_KEY);
    if (stored === 'true') return true;
    if (stored === 'false') return false;
  } catch {
    /* ignore */
  }
  return PAUSE_WHEN_INACTIVE_DEFAULT;
}

export function savePauseWhenInactive(enabled) {
  try {
    localStorage.setItem(PAUSE_WHEN_INACTIVE_KEY, String(Boolean(enabled)));
  } catch {
    /* ignore */
  }
}
