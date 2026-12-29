import { seededRandom } from './seed.js';

/**
 * Turns Music Mode's analyser data into a small set of log-spaced bands for
 * the Spectrum shader. When there is no live audio it makes a gentle idle
 * spectrum so lobby screens still move.
 */
export const SPECTRUM_BANDS = 64;

const MIN_HZ = 35;
const MAX_HZ = 16000;

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

export class SpectrumBands {
  constructor() {
    this.bands = new Float32Array(SPECTRUM_BANDS);
    this.peaks = new Float32Array(SPECTRUM_BANDS);
    this.peakHold = new Float32Array(SPECTRUM_BANDS);
    this.raw = new Float32Array(SPECTRUM_BANDS);
    this.time = 0;
    this.kick = 0;
    this.liveMix = 0;
    this.lastStamp = -1;
    this.binStart = null;
    this.binEnd = null;
    this.binKey = '';
    this.plant(0);
  }

  /**
   * The Seed slider (src/seed.js): which bands stand tall and which stay low, and how the bars roll
   * without music. 0 is all bands alike.
   */
  plant(seed) {
    const random = seededRandom(seed);
    const waves = seed ? [2, 3.7, 6.3].map((n) => ({ n: n * (0.7 + 0.6 * random()), at: random() * 6.28 })) : [];
    this.voice = Float32Array.from({ length: SPECTRUM_BANDS }, (_, i) => {
      const x = (i / SPECTRUM_BANDS) * 6.28;
      return 1 + waves.reduce((sum, { n, at }) => sum + 0.17 * Math.sin(x * n * 0.5 + at), 0);
    });
    this.idleAt = seed ? random() * 60 : 0;
  }

  buildBins(binCount, sampleRate) {
    const key = `${binCount}:${sampleRate}`;
    if (key === this.binKey) return;
    this.binKey = key;
    this.binStart = new Uint16Array(SPECTRUM_BANDS);
    this.binEnd = new Uint16Array(SPECTRUM_BANDS);
    const binHz = sampleRate / 2 / binCount;
    const ratio = MAX_HZ / MIN_HZ;
    for (let i = 0; i < SPECTRUM_BANDS; i++) {
      const lo = MIN_HZ * Math.pow(ratio, i / SPECTRUM_BANDS);
      const hi = MIN_HZ * Math.pow(ratio, (i + 1) / SPECTRUM_BANDS);
      const a = Math.min(binCount - 1, Math.floor(lo / binHz));
      const b = Math.min(binCount, Math.max(a + 1, Math.ceil(hi / binHz)));
      this.binStart[i] = a;
      this.binEnd[i] = b;
    }
  }

  /** Fill this.raw from the analyser. Returns the mean level, or -1 with no audio. */
  readLive(music) {
    const analyser = music?.enabled ? music.analyser : null;
    const data = music?.freqData;
    if (!analyser || !data) return -1;
    // Music Mode reads the analyser in its own update. Only read it here when
    // that did not happen this frame (for example during a preset transition),
    // so the analyser's own smoothing is not applied twice.
    if (music.freqStamp === this.lastStamp) analyser.getByteFrequencyData(data);
    this.lastStamp = music.freqStamp;
    this.buildBins(data.length, music.audioContext?.sampleRate || 48000);
    const gain = 0.55 + (music.sensitivity ?? 65) / 100;
    let sum = 0;
    for (let i = 0; i < SPECTRUM_BANDS; i++) {
      let peak = 0;
      for (let b = this.binStart[i]; b < this.binEnd[i]; b++) {
        if (data[b] > peak) peak = data[b];
      }
      // Highs carry less energy: tilt them up a little, then drop the noise floor.
      const tilt = 1 + (i / SPECTRUM_BANDS) * 0.55;
      const v = clamp01(((peak / 255) * tilt - 0.2) / 0.8) * gain;
      this.raw[i] = clamp01(v);
      sum += this.raw[i];
    }
    return sum / SPECTRUM_BANDS;
  }

  idleValue(i, beat) {
    const x = i / SPECTRUM_BANDS;
    const t = this.time + this.idleAt;
    const slope = 0.62 - x * 0.38;
    const wave = 0.5 + 0.5 * Math.sin(t * 1.3 + x * 9.0) * Math.sin(t * 0.47 - x * 4.0 + 1.7);
    const ripple = 0.5 + 0.5 * Math.sin(t * 3.1 + i * 0.9);
    const thump = this.kick * Math.max(0, 1 - x * 4.5);
    return clamp01(slope * (0.35 + 0.45 * wave) + ripple * 0.08 + thump * 0.45 + beat * 0.04);
  }

  update(dt, music, beat = 0) {
    this.time += dt;
    // Idle bars thump on beats (BPM drive) or on a slow lobby pulse.
    const pulse = Math.max(beat, Math.sin(this.time * 2.2) > 0.985 ? 1 : 0);
    this.kick = Math.max(this.kick * Math.exp(-dt * 5), pulse);

    const level = this.readLive(music);
    // Live audio wins when it moves; silent or no audio falls back to idle bars.
    const target = level < 0 ? 0 : clamp01((level - 0.01) / 0.05);
    this.liveMix += (target - this.liveMix) * (1 - Math.exp(-dt * 4));
    const live = this.liveMix;

    const release = Math.exp(-dt * 4.2);
    const peakFall = dt * 0.55;
    for (let i = 0; i < SPECTRUM_BANDS; i++) {
      const idle = this.idleValue(i, beat);
      const want = clamp01((live > 0.001 ? idle * (1 - live) * 0.45 + this.raw[i] * live : idle) * this.voice[i]);
      const cur = this.bands[i];
      // Fast attack, slow release, like a hardware meter.
      this.bands[i] = want > cur ? cur + (want - cur) * 0.65 : want + (cur - want) * release;
      if (this.bands[i] >= this.peaks[i]) {
        this.peaks[i] = this.bands[i];
        this.peakHold[i] = 0.35;
      } else if (this.peakHold[i] > 0) {
        this.peakHold[i] -= dt;
      } else {
        this.peaks[i] = Math.max(this.bands[i], this.peaks[i] - peakFall);
      }
    }
  }
}
