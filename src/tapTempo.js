// Tap a tempo: press T (or the button) along with the music, and the picture gets that beat, without a microphone.

const FORGET = 2.5; // seconds without a tap: the next one starts counting again
const COUNTS = 8; // the last taps that count
const SLOWEST = 40;
const FASTEST = 200;

export function createTapTempo(clock = () => performance.now() / 1000) {
  let taps = [];
  return {
    /** A tap. Gives the beats per minute from the second one on, or 0. */
    tap() {
      const now = clock();
      if (taps.length && now - taps[taps.length - 1] > FORGET) taps = [];
      taps = [...taps.slice(1 - COUNTS), now];
      if (taps.length < 2) return 0;
      let bpm = (60 * (taps.length - 1)) / (now - taps[0]);
      while (bpm > FASTEST) bpm /= 2;
      return Math.max(SLOWEST, Math.round(bpm * 10) / 10);
    },
    get count() {
      return taps.length;
    },
  };
}
