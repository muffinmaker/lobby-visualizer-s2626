// "Change on the beat" in Auto-play Presets: when the time for a preset is up while music plays,
// the change waits for the start of the next group of 8 beats. Without a rhythm it doesn't wait.

const STORAGE_KEY = 'lobby-cycle-on-beat';
/** Beats per group: two bars of ordinary dance or pop music. */
const GROUP = 8;
/** After this many seconds with no beat there is no rhythm to wait for. */
const LOST_BEAT = 2;
/** Never wait longer than this, in seconds. */
const LONGEST_WAIT = 8;

export function loadCycleOnBeat() {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveCycleOnBeat(on) {
  try {
    localStorage.setItem(STORAGE_KEY, on ? '1' : '0');
  } catch {
    /* private mode: just don't remember it */
  }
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
