// "Change on the beat" in Slideshow: when the time for a preset is up while music plays,
// the change waits for the start of the next group of 8 beats. Without a rhythm it doesn't wait.
import { keep, recallSwitch } from './store.js';

const STORAGE_KEY = 'lobby-cycle-on-beat';
/** Beats per group: two bars of ordinary dance or pop music. */
const GROUP = 8;
/** After this many seconds with no beat there is no rhythm to wait for. */
const LOST_BEAT = 2;
/** Never wait longer than this, in seconds. */
const LONGEST_WAIT = 8;

export const loadCycleOnBeat = () => recallSwitch(STORAGE_KEY);

export function saveCycleOnBeat(on) {
  keep(STORAGE_KEY, on ? '1' : '0');
}

/**
 * Should the change wait a little longer?
 * @param {number} overdue seconds since the preset's time was up
 * @param {{beatNow: boolean, beatCount: number, sinceBeat: number}} rhythm from Music Mode, this frame
 */
export function waitForBeat(overdue, { beatNow, beatCount, sinceBeat }) {
  if (sinceBeat > LOST_BEAT || overdue >= LONGEST_WAIT) return false;
  return !(beatNow && beatCount % GROUP === 0);
}
