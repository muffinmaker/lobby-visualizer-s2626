// City, "Grow with music": which buildings stand and which are sinking. Every building belongs to one of
// 36 plots. Bass has 12 of them (the big towers at the back), voices and melody 12 (the middle row), and
// hi-hats 12 (the slim ones in front). When one of these is heard, its next free plot starts to rise.
// It comes up over seconds, stays a while and sinks again, so the skyline moves with the music and nothing blinks.
//
// Without music, plots take turns by the clock and fewer of them are up: a small, sleepy city.

export const PLOTS_EACH = 12;
export const CITY_PLOTS = PLOTS_EACH * 3;

/** From which band to which (src/spectrumBands.js): about 35-130 Hz, 240-1600 Hz and 4-16 kHz. */
const VOICES = [[0, 14], [20, 40], [50, 64]];
const HEARD = 0.1; // quieter than this on average, a voice is not there
const SUDDEN = 0.05; // this much above its average is a beat or a new note
/** Seconds to rise, at Growing speed 0 and 100. It stays up a little longer than that, and takes a bit longer to sink. */
const RISE = [10, 2.5];
const STAY = 1.2;
const SINK = 1.7;
const MOST_UP = 0.85; // of the plots, while the music goes on
const QUIET_PACE = 3.5; // without music, it takes so many times longer until the next one

/** Seconds that a building takes to rise, by Growing speed (0-1). */
export const riseSeconds = (pace) => RISE[0] * (RISE[1] / RISE[0]) ** pace;

const soft = (x) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

/** How far up a plot is, 0-1. age: counted in rising times since it started. */
export function plotHeight(age) {
  if (age < 1 + STAY) return soft(age);
  return 1 - soft((age - 1 - STAY) / SINK);
}
const LIFE = Math.fround(1 + STAY + SINK); // as the list of ages keeps it, or no plot would ever count as down

export class CityGrowth {
  constructor() {
    this.heights = new Float32Array(CITY_PLOTS);
    // A few stand already, each at another moment of its life.
    this.ages = Float32Array.from({ length: CITY_PLOTS }, (_, i) => (i % 3 === 0 ? 0.8 + ((i * 7) % 12) / 6 : LIFE));
    this.average = [0, 0, 0];
    this.loudness = [0.5, 0.5, 0.5];
    this.waited = [0, 1, 2];
    this.write();
  }

  /** bands: the 64 of the spectrum. live: 0-1, how much of them is real music. pace: Growing speed, 0-1. */
  update(dt, bands, live, pace) {
    const rise = riseSeconds(pace);
    for (let i = 0; i < CITY_PLOTS; i += 1) this.ages[i] = Math.min(LIFE, this.ages[i] + dt / rise);
    const gap = (rise * LIFE) / (PLOTS_EACH * MOST_UP);
    VOICES.forEach(([from, to], voice) => {
      let level = 0;
      for (let i = from; i < to; i += 1) level += bands[i] / (to - from);
      const sudden = level > this.average[voice] + SUDDEN;
      this.average[voice] += (level - this.average[voice]) * (1 - Math.exp(-dt / 1.2));
      const music = live > 0.3; // a lone bass fills few of the bands, so it never gets to 1
      const loud = music ? Math.min(1, this.average[voice] * 2) : 0.5;
      this.loudness[voice] += (loud - this.loudness[voice]) * (1 - Math.exp(-dt / 2.5));
      this.waited[voice] += dt;
      const { waited: { [voice]: waited } } = this;
      // On the beat. A voice without beats, such as a long note, gets its turn a little later.
      const start = music
        ? (sudden && waited >= gap) || (this.average[voice] > HEARD && waited >= gap * 1.5)
        : waited >= gap * QUIET_PACE;
      if (start && this.raise(voice)) this.waited[voice] = 0;
    });
    this.write();
  }

  /** The plot of this voice that has been down longest starts to rise. */
  raise(voice) {
    this.next ??= [1, 5, 9];
    for (let i = 0; i < PLOTS_EACH; i += 1) {
      const plot = voice * PLOTS_EACH + ((this.next[voice] + i * 5) % PLOTS_EACH);
      if (this.ages[plot] < LIFE) continue;
      this.ages[plot] = 0;
      this.next[voice] = (plot + 5) % PLOTS_EACH;
      return true;
    }
    return false;
  }

  write() {
    for (let i = 0; i < CITY_PLOTS; i += 1) {
      this.heights[i] = plotHeight(this.ages[i]) * (0.8 + 0.2 * this.loudness[Math.floor(i / PLOTS_EACH)]);
    }
  }
}
