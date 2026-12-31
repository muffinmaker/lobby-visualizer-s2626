import { keep, recallSwitch } from './store.js';

export const PAUSE_WHEN_INACTIVE_KEY = 'lobby-visualizer-pause-when-inactive';

/**
 * Default: ON while developing (npm run dev), OFF on the deployed site,
 * so a lobby screen or second window keeps animating.
 */
export const PAUSE_WHEN_INACTIVE_DEFAULT = Boolean(import.meta.env.DEV);

export const loadPauseWhenInactive = () => recallSwitch(PAUSE_WHEN_INACTIVE_KEY, PAUSE_WHEN_INACTIVE_DEFAULT);

export function savePauseWhenInactive(enabled) {
  keep(PAUSE_WHEN_INACTIVE_KEY, Boolean(enabled));
}
