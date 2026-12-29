// Which notes the visualizer plays. Everything it makes (soundscapes, clicks, singing) uses only the
// seven white keys of a piano, so nothing can ever clash: not two visuals while one fades into the
// other, and not a click on top. Each soundscape only has another home note, which gives the mood:
// C is happy, D cool, E mysterious, F dreamy, G warm, A sad.
//
// A note is a "step": the number of a white key, counted from the lowest C (C4, the middle one, is 35).

const WHITE_KEYS = [0, 2, 4, 5, 7, 9, 11]; // in half tones above C
/** The five white keys that sound good together whatever the chord is: C D E G A. Tunes and clicks use these. */
const SAFE = [0, 1, 2, 4, 5];

export const HOMES = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5 };

export const noteToFreq = (step) => 440 * 2 ** ((12 * Math.floor(step / 7) + WHITE_KEYS[((step % 7) + 7) % 7] - 69) / 12);

/** The n-th safe note, counted from the lowest C. 25 is the middle C. */
export const safeStep = (n) => 7 * Math.floor(n / 5) + SAFE[((n % 5) + 5) % 5];

/** The place of a step in the row of safe notes (a note between two goes to the lower one). */
export function safeIndex(step) {
  const inOctave = ((step % 7) + 7) % 7;
  return 5 * Math.floor(step / 7) + SAFE.filter((key) => key <= inOctave).length - 1;
}

/** Where on the screen (y 0–1, up is high) gives which note: two and a half octaves from bottom to top. */
export const stepAt = (y) => safeStep(Math.round(20 + Math.max(0, Math.min(1, y)) * 12));

/**
 * The next chord with as little movement as possible, the way a choir would sing it: every voice goes
 * to the nearest note of the new chord that is still free.
 * root is 0–6 (C to B); voices are the steps sung now, or nothing for the first chord.
 */
export function nextChord(root, voices, { count = 4, low = 30, high = 45 } = {}) {
  const tones = [];
  for (let step = low; step <= high; step += 1) {
    if ([0, 2, 4, 1].includes((((step - root) % 7) + 7) % 7)) tones.push(step);
  }
  const from = voices?.length === count ? voices : Array.from({ length: count }, (_, i) => low + ((i + 0.5) / count) * (high - low));
  const free = new Set(tones);
  return from.map((voice, i) => {
    let best = null;
    for (const step of free) {
      // The lowest voice sings no ninth, so the chord stays clear.
      if (i === 0 && (((step - root) % 7) + 7) % 7 === 1) continue;
      if (best === null || Math.abs(step - voice) < Math.abs(best - voice)) best = step;
    }
    free.delete(best);
    free.delete(best - 1); // two neighbors at once would rub
    free.delete(best + 1);
    return best ?? Math.round(voice);
  });
}
